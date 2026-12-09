#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ $# != 1 ]]; then echo 'usage: ./check.sh /path/to/pinned-upload.zip' >&2; exit 2; fi
archive=$(realpath "$1")
# Refuse existing outputs; never overwrite a previous release.
python3 build.py "$archive" dist
python3 build.py "$archive" repeat
diff -r dist repeat
rm -r repeat
python3 tests/verify.py
node --test tests/state.test.cjs tests/sw.test.cjs
node --check src/state.js
node --check dist/frontier-sw.js
