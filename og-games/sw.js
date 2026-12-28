const version='og-games-20261228-r98f4bf018b-3';
const shell=['/','/studio/eligibility.js','/studio/','/studio/studio.js','/studio/push.js','/studio/studio.css','/studio/preview.html','/star-skipper/index.html','/assets/cover-twin-tides.webp','/assets/cover-freefall.webp','/store.css','/store.js','/icons.js','/listing.js','/assets/dm4.woff','/assets/dm7.woff','/assets/mark.svg','/assets/biker.svg','/assets/biker.webp','/assets/cow.webp','/assets/star.webp','/assets/ride.webp','/app.webmanifest','/star-skipper/','/star-skipper/app.webmanifest'];
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(c=>c.addAll(shell)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('og-games-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// Only the public catalog and static release files are eligible. Never save
// player requests, imported drafts, authentication data or external responses.
self.addEventListener('fetch',event=>{
 const request=event.request,u=new URL(request.url);
 if(request.method!=='GET'||u.origin!==location.origin||(u.search&&!(u.pathname==='/community.json'&&u.search==='?release=98f4bf018b5c0b03'))||request.headers.has('Authorization'))return;
 const catalog=u.pathname==='/community.json';
 const cover=/^\/assets\/cover-[a-z0-9-]+\.webp$/.test(u.pathname);
 if(!shell.includes(u.pathname)&&!catalog&&!cover)return;
 event.respondWith((async()=>{
  const cache=await caches.open(version);
  const hit=await cache.match(request);
  if(hit&&u.pathname.startsWith('/assets/'))return hit;
  try{
   const res=catalog?await fetch(request,{cache:'no-store'}):await fetch(request);
   if(catalog&&(!res.ok||res.headers.get('X-OG-Catalog')==='fallback'))throw Error('Catalog unavailable');
   if(res.ok&&!res.redirected&&(!catalog||['github','release'].includes(res.headers.get('X-OG-Catalog')))){
    await cache.put(request,res.clone()).catch(()=>{});
   }
   return res;
  }catch{
   if(!hit)return Response.error();
   if(!catalog)return hit;
   return new Response(hit.body,{headers:{'Content-Type':'application/json','X-OG-Catalog':'saved','Cache-Control':'no-store'}});
  }
 })());
});
