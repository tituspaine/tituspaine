'use strict'
// Installs the studio as a phone app and turns on booking, payment and note notifications for this device.
;(()=>{
 const KEY='BAE3ONE8Jg309fJiO9U3_dlq00TunHNUdVjVNpyREUaiBf3KYC9fI3kLUU2nOFNNUsRBbRGLOnbzLwpWTytZKJo'
 const bar=document.getElementById('alerts'),text=document.getElementById('alerts-text'),act=document.getElementById('alerts-button')
 if(!bar||!('serviceWorker' in navigator))return
 const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const key=()=>{const s=KEY.replaceAll('-','+').replaceAll('_','/');return Uint8Array.from(atob(s+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))}
 let timer
 const show=(message,label,handler,linger=0)=>{clearTimeout(timer);text.textContent=message;act.hidden=!label;act.textContent=label||'';act.onclick=handler||null;bar.hidden=false;if(linger)timer=setTimeout(()=>{bar.hidden=true},linger)}
 const post=body=>fetch('/api/coach/push',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(async r=>({status:r.status,body:await r.json().catch(()=>({}))}))
 let registration
 async function enable(){
  act.disabled=true
  try{
   if(await Notification.requestPermission()!=='granted'){show('Notifications are blocked for this site. Allow them in your browser or phone settings, then try again.');return}
   const sub=await registration.pushManager.getSubscription()||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key()})
   const saved=await post({action:'subscribe',subscription:sub.toJSON()})
   if(saved.status===401){show('Sign in to the studio first, then turn on notifications.','Try again',enable);return}
   if(saved.status!==200){show(saved.body.error||'This device could not be registered. Please try again.','Try again',enable);return}
   const test=await post({action:'test'})
   show(test.body.sent?'Notifications are on for this device. A test notification was just sent.':'Notifications are on for this device.','',null,5000)
  }catch{show('Notifications could not be turned on here. Please try again.','Try again',enable)}
  finally{act.disabled=false}
 }
 async function disable(){
  act.disabled=true
  try{const sub=await registration.pushManager.getSubscription();if(sub){await post({action:'unsubscribe',endpoint:sub.endpoint});await sub.unsubscribe()}
   show('Notifications are off for this device.','Turn on',enable,8000)}
  finally{act.disabled=false}
 }
 navigator.serviceWorker.register('/studio/sw.js',{scope:'/studio/'}).then(async r=>{
  registration=r
  if(!('PushManager' in window)||!('Notification' in window)){
   if(ios&&!standalone)show('To get booking notifications on iPhone, tap Share, then Add to Home Screen, and open Studio from your Home Screen.')
   return
  }
  const sub=await r.pushManager.getSubscription()
  // Already on: stay out of the way. Notifications can be turned off in the phone's settings.
  if(sub&&Notification.permission==='granted'){await post({action:'subscribe',subscription:sub.toJSON()}).catch(()=>{});return}
  else show('Get a notification on this device for every booking, payment and new note.','Turn on notifications',enable)
 }).catch(()=>{})
})()
