const version='og-games-20261228-4';
const shell=['/','/assets/cover-freefall.webp','/store.css','/store.js','/icons.js','/listing.js','/assets/dm4.woff','/assets/dm7.woff','/assets/mark.svg','/assets/biker.svg','/assets/biker.webp','/assets/cow.webp','/assets/star.webp','/assets/ride.webp','/app.webmanifest','/star-skipper/','/star-skipper/app.webmanifest'];
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(c=>c.addAll(shell)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('og-games-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url);
 if(event.request.method!=='GET'||u.origin!==location.origin||u.search||!shell.includes(u.pathname))return;
 event.respondWith((async()=>{
  const cache=await caches.open(version);
  if(u.pathname.startsWith('/assets/')){const hit=await cache.match(event.request);if(hit)return hit;}
  try{
   const res=await fetch(event.request);
   if(res.ok&&!res.redirected)await cache.put(event.request,res.clone()).catch(()=>{});
   return res;
  }catch{return (await cache.match(event.request))||Response.error()}
 })());
});
