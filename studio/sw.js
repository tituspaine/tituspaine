// Studio service worker: shows notifications only. Nothing is cached, so the studio is always current.
self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('push',e=>{
 let data={}
 try{data=e.data?e.data.json():{}}catch{data={body:e.data&&e.data.text()}}
 e.waitUntil(self.registration.showNotification(data.title||'Titus Paine Studio',{
  body:data.body||'',icon:'/studio/icon-192.png',badge:'/studio/icon-192.png',
  data:{url:typeof data.url==='string'&&data.url.startsWith('/studio/')?data.url:'/studio/'},tag:data.tag||undefined
 }))
})
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 const url=new URL(e.notification.data?.url||'/studio/',self.location.origin).href
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
  for(const c of list)if(c.url.startsWith(self.location.origin+'/studio/')&&'focus' in c){c.navigate(url);return c.focus()}
  return self.clients.openWindow(url)
 }))
})
