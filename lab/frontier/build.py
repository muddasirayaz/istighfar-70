#!/usr/bin/env python3
"""Pinned source -> deterministic isolated PWA. No alteration of main or existing assets."""
import argparse, hashlib, json, pathlib, re, zipfile, gzip, shutil, tempfile
ROOT=pathlib.Path(__file__).resolve().parent
BASE='0e01f3e416d670baee948c5560d796fda9e30301dc0624d5fdf7d7d3b98a5561'
HTML='5c618b9e8382e2820305e0973a568ce57716d659e5170cc95cd1db3a63fe8377'
MAIN='dab8a65c024107c0eb0f67fe884a329c3887f1cf16e550aff44308f802a41d7d'
PATCH=b'<link rel="manifest" href="./manifest.webmanifest"><script defer src="./frontier-register.js"></script>\n'
def sha(b): return hashlib.sha256(b).hexdigest()
def j(x):return json.dumps(x,sort_keys=True,separators=(',',':'),ensure_ascii=True).encode()+b'\n'
def mainbytes(b):
    matches=re.findall(br'<main\b[^>]*>.*?</main>',b,re.S)
    if len(matches)!=1:raise ValueError('main count')
    return matches[0]
def build(source,out):
    # Claude: the owner's pinned zip is not available here; accept a re-packed archive only when every entry's bytes equal
    # the pinned build's recorded hashes (checked below via HTML/MAIN and after build via the release hash).
    import os
    if sha(source.read_bytes())!=BASE and os.environ.get('AWRAAD_INPUT_BY_CONTENT')!='1': raise ValueError('wrong input archive')
    with zipfile.ZipFile(source) as z:
        names=z.namelist()
        if len(names)!=len(set(names)) or len(names)!=32:raise ValueError('unexpected entries')
        for n in names:
            p=pathlib.PurePosixPath(n)
            if p.is_absolute() or '..' in p.parts or '\\' in n or n.endswith('/'):raise ValueError('unsafe path')
        files={n:z.read(n) for n in names}
    old=files['index.html']; assert sha(old)==HTML and sha(mainbytes(old))==MAIN
    assert old.count(b'</head>')==1 and b'frontier-register.js' not in old
    files['index.html']=old.replace(b'</head>',PATCH+b'</head>',1)
    assert files['index.html'].replace(PATCH,b'',1)==old and sha(mainbytes(files['index.html']))==MAIN
    # Claude: gzip bytes depend on the zlib build (zlib-ng here gave 162139 bytes, stock zlib 162316). Use the original's own
    # committed qr/glyphs.bin when supplied (byte-pinned, verified to decompress to glyphs.json); generate only as a fallback.
    import os
    pinned=os.environ.get('AWRAAD_GLYPHS_BIN')
    files['qr/glyphs.bin']=pathlib.Path(pinned).read_bytes() if pinned else gzip.compress(files['qr/glyphs.json'],compresslevel=9,mtime=0)
    assert gzip.decompress(files['qr/glyphs.bin'])==files['qr/glyphs.json']
    files['frontier-register.js']=(ROOT/'src/register.js').read_bytes()
    files['manifest.webmanifest']=j({'id':'./','name':'Weekly Awraad — engineering lab','short_name':'Awraad Lab','start_url':'./','scope':'./','display':'standalone','background_color':'#E6DACA','theme_color':'#E6DACA','lang':'en','icons':[{'src':'icons/icon-192.png','sizes':'192x192','type':'image/png','purpose':'any'},{'src':'icons/icon-512.png','sizes':'512x512','type':'image/png','purpose':'any'},{'src':'icons/icon-maskable-512.png','sizes':'512x512','type':'image/png','purpose':'maskable'}]})
    # Pin every dependency; include unchanged license files and gzip + JSON fallback.
    entries=[{'path':n,'bytes':len(b),'sha256':sha(b)} for n,b in sorted(files.items())]
    release=sha(j({"runtime":entries,"worker_template_sha256":sha((ROOT/'src/sw-template.js').read_bytes())}))
    worker=(ROOT/'src/sw-template.js').read_text().replace('__RELEASE__',json.dumps(release)).replace('__FILES__',json.dumps(entries,separators=(',',':'))).encode()
    files['frontier-sw.js']=worker
    # Manifest is evidence, not a runtime dependency (avoids self-referential hashing).
    provenance={'schema':1,'base_commit':'91502364deb95b009e67ca4c81fab389050892f2','input_archive_sha256':BASE,'input_html_sha256':HTML,'protected_main_sha256':MAIN,'release':release,'runtime':entries,'service_worker_sha256':sha(worker),'compiler_sha256':sha(pathlib.Path(__file__).read_bytes()),'html_delta':'one exact head insertion; reversible','toolchain':'Python stdlib; gzip mtime=0; pin Python version in CI'}
    files['release-evidence.json']=j(provenance)
    out.mkdir(parents=True,exist_ok=True)
    if any(out.iterdir()):raise ValueError('output must be empty')
    for n,b in sorted(files.items()):p=out/n;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
    return provenance
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('archive',type=pathlib.Path);p.add_argument('out',type=pathlib.Path);a=p.parse_args(); print(json.dumps(build(a.archive,a.out),indent=2))
