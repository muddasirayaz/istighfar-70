/* Retires the Dec 7 offline worker. Weekly Awraad V3.3 keeps itself on the device with frontier-sw.js.
   This worker deletes the old edition's caches and unregisters itself; the next visit loads V3.3. */
'use strict';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys()) if(/^awraad-[0-9a-f]{12}$/.test(k)) await caches.delete(k);
  await self.registration.unregister();
})()));
