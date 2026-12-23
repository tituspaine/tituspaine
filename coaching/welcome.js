'use strict';
// Meet4Biz home page. No account: the host gives the name people will see, and guests pick a nickname when they join.
(()=>{
const $=s=>document.querySelector(s)
const joinForm=$('#joinForm'),hostForm=$('#host'),error=$('#error')
function show(form){
 for(const [f,b] of [[joinForm,$('#join')],[hostForm,$('#start')]]){
  const open=f===form&&f.hidden
  f.hidden=!open;b.setAttribute('aria-expanded',String(open))
 }
 error.textContent=''
 if(!form.hidden)form.querySelector('input').focus()
}
$('#join').onclick=()=>show(joinForm)
$('#start').onclick=()=>show(hostForm)
try{$('#hostName').value=localStorage.getItem('m4b-name')||''}catch{}
joinForm.onsubmit=e=>{
 e.preventDefault()
 try{
  const u=new URL(joinForm.querySelector('input').value.trim())
  if(u.origin==='https://livecall.meet4biz.com'&&['/live/','/meet/'].includes(u.pathname)&&/^#[a-f0-9]{64}$/.test(u.hash)){
   location.assign(u.origin+u.pathname+(u.search==='?open'?'?open':'')+u.hash)
   return
  }
 }catch{}
 error.textContent='Paste the complete Meet4Biz invitation link.'
}
hostForm.onsubmit=async e=>{
 e.preventDefault()
 const button=hostForm.querySelector('button'),hostName=$('#hostName').value.trim()
 if(!hostName){error.textContent='Enter the name people will see.';return}
 button.disabled=true;error.textContent=''
 try{
  const res=await fetch('/api/coach/start',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({hostName,kind:$('#kind').value})})
  const r=await res.json().catch(()=>({error:'Could not start the meeting. Please try again.'}))
  if(!res.ok||r.error)throw Error(r.error||'Could not start the meeting. Please try again.')
  try{localStorage.setItem('m4b-name',hostName)}catch{}
  hostForm.hidden=true;$('nav').hidden=true
  $('#readyText').textContent=r.group?'Your group room is ready for up to 25 people for the next hour. Send this link to your guests.':'Your meeting is ready. Send this link to your guest.'
  $('#guestLink').value=r.guest
  $('#enter').href=r.host
  $('#hostKeep').textContent='Keep this page open, or bookmark Join as host, to come back in as the host.'
  $('#ready').hidden=false
 }catch(err){error.textContent=err.message}
 finally{button.disabled=false}
}
$('#copy').onclick=async()=>{
 const link=$('#guestLink')
 try{await navigator.clipboard.writeText(link.value);$('#copy').textContent='Copied'}
 catch{link.select();$('#copy').textContent='Select and copy the link'}
 setTimeout(()=>$('#copy').textContent='Copy guest link',2500)
}
$('#guestLink').onclick=e=>e.target.select()
})()
