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
// Pay as you go: the price is one payment for one room, worked out the same way as on the server.
const paidPick=()=>$('#kind').value==='paid'
function price(){
 const paid=paidPick(),cents=(500+Number($('#size').value)*5)*(Number($('#length').value)/60)
 $('#size').hidden=$('#length').hidden=$('#price').hidden=!paid
 $('#go').textContent=paid?'Pay $'+cents/100+' and start':'Start'
 $('#price').textContent=paid?'$'+cents/100+' for this one room, tax included, paid once through Stripe. No account and no subscription. The room opens as soon as the payment goes through.':''
}
for(const id of ['#kind','#size','#length'])$(id).onchange=price
price()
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
  const res=await fetch('/api/coach/start',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({hostName,kind:$('#kind').value,capacity:Number($('#size').value),duration:Number($('#length').value)})})
  const r=await res.json().catch(()=>({error:'Could not start the meeting. Please try again.'}))
  if(!res.ok||r.error)throw Error(r.error||'Could not start the meeting. Please try again.')
  try{localStorage.setItem('m4b-name',hostName)}catch{}
  if(r.url){location.assign(r.url);return}
  hostForm.hidden=true;$('nav').hidden=true
  $('#readyText').textContent=r.group?'Your group room is ready for up to 25 people for the next hour. Send this link to your guests.':'Your meeting is ready. Send this link to your guest.'
  $('#guestLink').value=r.guest
  // The host opens the room in a new tab so this page, with the guest link, stays open. Group rooms get the host's name filled in.
  $('#enter').href=r.group?r.host.replace('#','?n='+encodeURIComponent(hostName)+'#'):r.host
  $('#hostKeep').textContent='Join as host opens the room in a new tab. Keep this page or bookmark Join as host to get back in as the host.'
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
// Back from Stripe after paying for a room: show its links once the payment is confirmed.
const paidId=new URLSearchParams(location.search).get('paid')
async function claim(id,count=0){
 $('nav').hidden=true;if(!count){$('#readyText').textContent='Checking the payment with Stripe…';$('#ready').hidden=false;$('.share').hidden=$('#enter').hidden=true}
 const r=await fetch('/api/coach/claim?id='+encodeURIComponent(id),{cache:'no-store'}).then(x=>x.json()).catch(()=>({}))
 if(r.state==='account'){location.replace('/host/?paid='+encodeURIComponent(id));return}
 if(r.state==='paid'){
  history.replaceState(null,'','/');error.textContent=''
  $('#readyText').textContent='Payment received. Your room for up to '+r.capacity+' people is open until '+new Date(r.end).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+'. Send this link to your guests.'
  $('.share').hidden=$('#enter').hidden=false
  $('#guestLink').value=r.guest
  let name='';try{name=localStorage.getItem('m4b-name')||''}catch{}
  $('#enter').href=name?r.host.replace('#','?n='+encodeURIComponent(name)+'#'):r.host
  $('#hostKeep').textContent='We also emailed both links to the address you paid with.'
  $('#ready').hidden=false;return
 }
 if(r.state==='review'){$('#ready').hidden=true;error.textContent='The payment went through but needs a manual check. Email contact@tituspaine.com before paying again.';return}
 if(count<20)setTimeout(()=>claim(id,count+1),3000)
 else{$('#ready').hidden=true;error.textContent='The payment hasn’t been confirmed yet. Reload this page in a minute, and don’t pay again.'}
}
if(paidId)claim(paidId)
})()
