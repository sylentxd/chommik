// Takes the place of the old app's helper, clears what it kept, and goes.
addEventListener('install',()=>skipWaiting());
addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.map(n=>caches.delete(n)))).then(()=>registration.unregister())));
