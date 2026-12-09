import json,hashlib,pathlib,re,gzip,sys,zipfile,tempfile,subprocess
R=pathlib.Path(__file__).resolve().parents[1]; D=R/'dist'; E=json.loads((D/'release-evidence.json').read_text())
def h(x):return hashlib.sha256(x).hexdigest()
def check():
 for f in E['runtime']:
  p=D/f['path']; assert p.is_file() and p.stat().st_size==f['bytes'] and h(p.read_bytes())==f['sha256'],f['path']
 assert h((D/'frontier-sw.js').read_bytes())==E['service_worker_sha256']
 b=(D/'index.html').read_bytes(); assert h(re.search(br'<main\b[^>]*>.*?</main>',b,re.S).group())==E['protected_main_sha256']
 assert gzip.decompress((D/'qr/glyphs.bin').read_bytes())==(D/'qr/glyphs.json').read_bytes()
 # literal runtime asset paths referenced by HTML / CSS / JS, including both outline transports
 for a in set(re.findall(r'(?:fonts|icons|qr|lane)/[A-Za-z0-9_.-]+',b.decode())):
  if a.endswith(('.woff2','.ttf','.png','.svg','.json','.bin')):assert (D/a).is_file(),a
 assert {p.relative_to(D).as_posix() for p in D.rglob('*') if p.is_file()}=={f['path'] for f in E['runtime']}|{'frontier-sw.js','release-evidence.json'}
check();print('PASS: all artifact hashes, exact main hash, gzip roundtrip, local asset references, file allowlist')
for n in ['index.html','fonts/KFGQPC-Uthmanic-Script-HAFS.woff2','qr/glyphs.json','frontier-sw.js']:
 p=D/n; old=p.read_bytes()
 try:
  p.write_bytes(old+b'!')
  try:check()
  except AssertionError:print('REJECTED mutation:',n)
  else:raise RuntimeError('negative control accepted '+n)
 finally:p.write_bytes(old)
check();print('PASS: restored original candidate after 4 negative controls')
