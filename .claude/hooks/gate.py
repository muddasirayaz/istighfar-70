#!/usr/bin/env python3
"""Claude Code gate hook. Runs this repo's checks and blocks on failure.

  post  PostToolUse on Edit/Write: syntax-check the file just written.
  pre   PreToolUse on Bash: before `git commit` / `git push`, run the gates for
        what is about to be committed or pushed. Exit 2 blocks the command and
        hands the failure to Claude.

Wired in .claude/settings.json. Needs python3 and node on PATH.
"""
import json, os, re, shlex, subprocess, sys
from html.parser import HTMLParser
from shutil import which as shutil_which
from pathlib import Path

ROOT = Path(os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()).resolve()


class _Scripts(HTMLParser):
    """Collect (type, body, has_src) for each top-level <script>. A real parser, so
    markup inside attribute values (e.g. an iframe srcdoc) is never read as a script."""

    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.found, self._cur = [], None

    def handle_starttag(self, tag, attrs):
        if tag == "script":
            a = dict(attrs)
            self._cur = [(a.get("type") or "").strip().lower(), "", "src" in a]

    def handle_data(self, data):
        if self._cur is not None:
            self._cur[1] += data

    def handle_endtag(self, tag):
        if tag == "script" and self._cur is not None:
            self.found.append(tuple(self._cur))
            self._cur = None


def sh(cmd, cwd=ROOT, stdin=None, timeout=None):
    if not shutil_which(cmd[0]):
        return 127, f"{cmd[0]} not found on PATH (the gate needs it)"
    r = subprocess.run(cmd, cwd=cwd, input=stdin, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                       text=True, timeout=timeout)
    return r.returncode, r.stdout.strip()


def node_check(src, module=False):
    args = ["node", "--check"] + (["--input-type=module"] if module else []) + ["-"]
    rc, out = sh(args, stdin=src)
    if rc == 0:
        return None
    lines = out.splitlines()
    err = next((l for l in lines if re.search(r"\w*Error\b", l)), "node --check failed")
    where = next((l for l in lines if re.match(r"\[stdin\]:\d+", l)), "")
    return f"{err} ({where.replace('[stdin]', 'script line')})" if where else err


def syntax(path):
    """Return an error string for one file, or None. Unknown types pass."""
    p = ROOT / path
    if not p.is_file():
        return None
    ext = p.suffix.lower()
    try:
        if ext in (".js", ".cjs", ".mjs"):
            rc, out = sh(["node", "--check", str(p)])
            return None if rc == 0 else out
        if ext in (".json", ".webmanifest"):
            json.loads(p.read_text(encoding="utf-8"))
        elif ext == ".jsonl":
            for n, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1):
                if line.strip():
                    try:
                        json.loads(line)
                    except ValueError as e:
                        return f"line {n}: {e}"
        elif ext == ".py":
            compile(p.read_text(encoding="utf-8"), str(p), "exec")
        elif ext == ".sh":
            rc, out = sh(["bash", "-n", str(p)])
            return None if rc == 0 else out
        elif ext in (".html", ".htm"):
            parser = _Scripts()
            parser.feed(p.read_text(encoding="utf-8"))
            parser.close()
            for n, (t, body, has_src) in enumerate(parser.found, 1):
                if has_src or not body.strip() or re.fullmatch(r"\s*(\{\{\s*[\w.]+\s*\}\}|__[A-Z0-9_]+__)\s*", body):
                    continue  # external, empty, or a template placeholder like {{JSONLD}} or __DATA__
                if t in ("application/ld+json", "application/json", "importmap", "speculationrules"):
                    json.loads(body)
                elif t in ("", "text/javascript", "application/javascript", "module"):
                    err = node_check(body, module=(t == "module"))
                    if err:
                        return f"inline <script> #{n}: {err}"
    except (ValueError, SyntaxError, UnicodeDecodeError) as e:
        return str(e)
    return None


def syntax_all(files):
    return [f"{f}: {e}" for f in files for e in [syntax(f)] if e]


def git_lines(*args):
    rc, out = sh(["git", *args])
    return [l for l in out.splitlines() if l] if rc == 0 else []


def changed_for_commit():
    # Staged, tracked working-tree and untracked files: the hook runs before any
    # `git add` in the same command, so take everything that could be committed.
    files = set(git_lines("diff", "--name-only", "--diff-filter=ACMR", "HEAD"))
    files |= set(git_lines("diff", "--cached", "--name-only", "--diff-filter=ACMR"))
    files |= set(git_lines("ls-files", "--others", "--exclude-standard"))
    return sorted(files)


def push_base():
    for ref in ("@{u}", "origin/HEAD"):
        base = git_lines("merge-base", ref, "HEAD")
        if base:
            return base[0]
    return None


def changed_for_push():
    base = push_base()
    if not base:
        return None  # no upstream to compare with: run everything
    return git_lines("diff", "--name-only", "--diff-filter=ACMR", base, "HEAD")


def git_subcommands(cmd):
    """The git subcommands a shell command runs, e.g. {"commit"} for `cd x && git -C y commit -am m`."""
    subs = set()
    for seg in re.split(r"&&|\|\||[;|\n()]", cmd):
        try:
            toks = shlex.split(seg)
        except ValueError:
            toks = seg.split()
        for i, t in enumerate(toks):
            if t != "git" and not t.endswith("/git"):
                continue
            j = i + 1
            while j < len(toks) and toks[j].startswith("-"):
                j += 2 if toks[j] in ("-C", "-c", "--git-dir", "--work-tree", "--namespace") else 1
            if j < len(toks):
                subs.add(toks[j])
            break
    return subs


def block(title, problems):
    sys.stderr.write(f"BLOCKED by repo gate ({title}). Fix these, then retry:\n")
    for p in problems:
        sys.stderr.write(f"- {p}\n")
    sys.exit(2)


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    try:
        event = json.load(sys.stdin)
    except ValueError:
        return
    tin = event.get("tool_input") or {}
    if mode == "post":
        f = tin.get("file_path") or tin.get("notebook_path") or ""
        try:
            rel = Path(f).resolve().relative_to(ROOT).as_posix()
        except ValueError:
            return  # file outside this repo
        problems = syntax_all([rel]) + on_edit(rel)
        if problems:
            block("edit check", problems)
        return
    if mode == "pre":
        subs = git_subcommands(tin.get("command") or "")
        if "push" in subs:
            files = changed_for_push()
            problems = (syntax_all(files) if files is not None else []) + on_push(files)
            if problems:
                block("push gate", problems)
        if "commit" in subs:
            files = changed_for_commit()
            problems = syntax_all(files) + on_commit(files)
            if problems:
                block("commit gate", problems)


def run_gate(name, cmd, cwd=ROOT, timeout=None):
    """Run one existing gate; return [] on pass or [problem] on fail."""
    try:
        rc, out = sh(cmd, cwd=cwd, timeout=timeout)
    except subprocess.TimeoutExpired:
        return [f"{name}: timed out"]
    if rc == 0:
        return []
    tail = "\n  ".join(out.splitlines()[-15:])
    return [f"{name} failed (exit {rc}):\n  {tail}"]


# ---------------------------------------------------------------- this repo
# Weekly Awraad (weekly-awraad/): the offline release must match the folder, or
# phones keep serving a stale or broken copy. These are the repo-local release
# gates from the V3.3 release checks; the pinned-rebuild gates need the source
# kit, which is not in this repo, so they stay manual.
import hashlib

AWRAAD = "weekly-awraad"
AWRAAD_EXTRAS = {"frontier-sw.js", "release-evidence.json", ".gitignore", ".nojekyll"}


def awraad_gate():
    D = ROOT / AWRAAD
    folder = [f[len(AWRAAD) + 1:] for f in git_lines("ls-files", "--cached", "--others", "--exclude-standard", AWRAAD)]
    problems = syntax_all([f"{AWRAAD}/{f}" for f in folder])
    sw = (D / "frontier-sw.js").read_text(encoding="utf-8")
    m_files = re.search(r"const FILES = (\[.*?\]);", sw)
    m_rel = re.search(r'const RELEASE = "([0-9a-f]{64})";', sw)
    if not (m_files and m_rel):
        return problems + ["frontier-sw.js: FILES or RELEASE line not found"]
    files = json.loads(m_files.group(1))
    for f in files:
        p = D / f["path"]
        if not p.is_file():
            problems.append(f"offline worker lists {f['path']}, which is missing")
            continue
        b = p.read_bytes()
        if len(b) != f["bytes"] or hashlib.sha256(b).hexdigest() != f["sha256"]:
            problems.append(f"{f['path']} changed but the offline worker still lists the old size/hash: recompile the release")
    extra = set(folder) - {f["path"] for f in files} - AWRAAD_EXTRAS
    if extra:
        problems.append(f"files in {AWRAAD}/ the offline worker does not list: {sorted(extra)}")
    ev = json.loads((D / "release-evidence.json").read_text(encoding="utf-8"))
    if ev.get("release") != m_rel.group(1):
        problems.append("release-evidence.json release id differs from frontier-sw.js RELEASE")
    if ev.get("service_worker_sha256") != hashlib.sha256(sw.encode("utf-8")).hexdigest():
        problems.append("release-evidence.json service_worker_sha256 does not match frontier-sw.js")
    if ev.get("runtime") != files:
        problems.append("release-evidence.json runtime list differs from the offline worker's FILES")
    return problems


def touches_awraad(files):
    return files is None or any(f.startswith(AWRAAD + "/") for f in files)


def on_edit(rel):
    return []  # hashes are expected to drift mid-edit; checked at commit


def on_commit(files):
    return awraad_gate() if touches_awraad(files) else []


def on_push(files):
    return awraad_gate() if touches_awraad(files) else []


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except Exception as e:  # fail closed: a broken gate must not wave changes through
        sys.stderr.write(f"BLOCKED: gate hook error: {e!r}\n")
        sys.exit(2)
