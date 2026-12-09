/* Isolated lab only. Generated manifest is embedded, not remotely trusted. */
'use strict';
const RELEASE = __RELEASE__;
const FILES = __FILES__;
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'awraad-frontier:' + SCOPE.href + ':';
const CACHE = PREFIX + RELEASE;
const expected = new Map(FILES.map(f => [new URL(f.path,SCOPE).href,f]));
const home = new URL('index.html',SCOPE).href;
const key = f => new URL(f.path,SCOPE).href;
async function verified(response, f) {
  if (!response.ok || response.redirected || response.type === 'opaque') throw Error('Bad response: '+f.path);
  const bytes = await response.clone().arrayBuffer();
  if (bytes.byteLength !== f.bytes) throw Error('Size mismatch: '+f.path);
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)), b=>b.toString(16).padStart(2,'0')).join('');
  if (hash !== f.sha256) throw Error('Hash mismatch: '+f.path);
  return response;
}
self.addEventListener('install', e => e.waitUntil((async()=>{
  // Same-release retry can fill missing entries; do not delete an active cache on error.
  const c = await caches.open(CACHE);
  for (const f of FILES) {
    const u = key(f);
    const r = await verified(await fetch(u,{cache:'reload',redirect:'error',credentials:'same-origin'}),f);
    await c.put(u,r);
  }
  // No skipWaiting: existing controlled pages retain their original version.
})()));
self.addEventListener('activate', e => e.waitUntil(Promise.resolve())); // no claim, no automatic deletion; rollback cache retained
self.addEventListener('fetch', e => {
  const r=e.request;
  if (r.method!=='GET') return;
  const u=new URL(r.url);
  if (u.origin!==SCOPE.origin) return;
  let k=u.href;
  if (r.mode==='navigate' && (u.pathname===SCOPE.pathname || u.pathname===new URL(home).pathname)) k=home;
  // Exact assets only; never cache arbitrary requests or silently mix versions.
  const f=expected.get(k); if(!f) return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE), hit=await c.match(k);
    if(hit) return hit;
    try { const r=await verified(await fetch(k,{cache:'reload',redirect:'error',credentials:'same-origin'}),f); await c.put(k,r.clone()); return r; }
    catch(err) { return new Response('This verified edition is incomplete. Reconnect or restore the matching edition.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}}); }
  })());
});
self.addEventListener('message',e=>{
  if(!e.data || e.data.type!=='AWRAAD_FRONTIER_STATUS' || !e.ports[0])return;
  e.waitUntil((async()=>{
    const c=await caches.open(CACHE), missing=[];
    for(const f of FILES){ const r=await c.match(key(f)); if(!r){missing.push(f.path);continue;} try{await verified(r,f);}catch(err){missing.push(f.path);} }
    e.ports[0].postMessage({release:RELEASE,ready:missing.length===0,missing});
  })().catch(()=>e.ports[0].postMessage({release:RELEASE,ready:false,error:'cache inspection failed'})));
});
