// Keeps the app working without internet: always the newest file when online, the saved one when not.
// the receipt reader is big and never changes, so it stays when the rest gets a new version
const BIG='chommik-ocr-1',NAME='chommik-15',FILES=['./','css/fonts.css','css/app.css','css/pages.css','css/fresh.css','js/move.js','js/theme.js','js/app.js','js/core.js','js/ui.js','js/art.js','js/pages.js','js/anim.js','js/sync.js','js/lang.js','js/words.js','js/receipt.js','fonts/karla.woff2','fonts/karla-ext.woff2','fonts/lato.woff2','fonts/lato-ext.woff2','fonts/lato-bold.woff2','fonts/lato-bold-ext.woff2','img/chomik-mark.svg','img/icon-192.png','manifest.webmanifest','manifest-sk.webmanifest','manifest-cs.webmanifest','manifest-pl.webmanifest'];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(NAME).then(c=>c.addAll(FILES)))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(n=>n!=NAME&&n!=BIG).map(n=>caches.delete(n)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!='GET'||u.origin!=location.origin||u.pathname.includes('/api/'))return;
  if(u.pathname.includes('/ocr/'))return e.respondWith(caches.open(BIG).then(async c=>await c.match(e.request)||fetch(e.request).then(r=>{if(r.ok)e.waitUntil(c.put(e.request,r.clone()));return r})));
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(NAME).then(x=>x.put(e.request,c)))}return r}).catch(async()=>await caches.match(e.request,{ignoreSearch:true})||Response.error()));
});
addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window'}).then(l=>l[0]?l[0].focus():clients.openWindow('./')))});
