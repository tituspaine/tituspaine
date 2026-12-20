'use strict'
const el=id=>document.getElementById(id)
const picker=el('picker'), form=document.querySelector('form'), notice=el('notice')
const send=form.querySelector('[type=submit]'), change=el('change')
const zone=Intl.DateTimeFormat().resolvedOptions().timeZone
const fmt=(date,settings)=>new Intl.DateTimeFormat('en-US',{timeZone:zone,...settings}).format(date)
const dayLabel=d=>fmt(d,{dateStyle:'full'})
const monthLabel=d=>fmt(d,{month:'long', year:'numeric'})
const time=d=>fmt(d,{hour:'numeric',minute:'2-digit',timeZoneName:'short'})
const money=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:0}).format(cents/100)
const minutes=s=>Math.round((s.end-s.start)/60000)+' min'
const dates=new Map()
let months=[],selected,canPay=false
function display(view){
 for(const panel of [picker,form,notice])panel.hidden=panel!==view
}
function status(title,message,retry,ask=false){
 display(notice)
 el('headline').textContent=title
 el('message').textContent=message
 el('retry').hidden=!retry
 el('retry').onclick=retry||null
 el('ask').hidden=!ask
}
async function api(path,body){
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),18000)
 try{
  const options={cache:'no-store',signal:controller.signal}
  if(body)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const response=await fetch('/api/coach/'+path,options)
  const result=await response.json()
  if(result.error||!response.ok)throw Object.assign(new Error(),{publicError:result.error})
  return result
 }finally{clearTimeout(timer)}
}
function makeButton(text,action){
 const b=document.createElement('button')
 b.type='button'
 b.textContent=text
 b.onclick=action
 return b
}
function times(label){
 el('date').textContent=label
 for(const b of el('calendar').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.getAttribute('aria-label')===label))
 const choices=el('times')
 choices.replaceChildren()
 const slots=dates.get(label)
 const multiple=new Set(slots.map(s=>s.title)).size>1
 for(const s of slots){
  const b=makeButton('',s.booked?null:()=>details(s))
  const line=document.createElement('span'), rate=document.createElement('span')
  line.textContent=time(s.start)
  rate.textContent=s.booked?'Booked':(multiple?s.title+' · ':'')+minutes(s)+' · '+money(s.price)
  if(s.booked){b.disabled=true;b.className='booked';b.setAttribute('aria-label',time(s.start)+', booked')}
  b.append(line,rate)
  choices.append(b)
 }
}
function calendar(index){
 const first=months[index]
 const year=first.getFullYear(), month=first.getMonth()
 el('month').textContent=monthLabel(first)
 el('previous').disabled=index===0
 el('next').disabled=index===months.length-1
 el('previous').onclick=()=>calendar(index-1)
 el('next').onclick=()=>calendar(index+1)
 const grid=el('calendar')
 grid.replaceChildren()
 const offset=new Date(year,month,1).getDay()
 for(let i=0;i<offset;i++)grid.append(document.createElement('span'))
 const last=new Date(year,month+1,0).getDate()
 for(let n=1;n<=last;n++){
  const label=dayLabel(new Date(year,month,n,12))
  if(dates.has(label)){
   const b=makeButton(n,()=>times(label))
   b.setAttribute('aria-label',label)
   if(dates.get(label).every(s=>s.booked)){b.className='full';b.title='Booked'}
   grid.append(b)
  }else{
   const unavailable=document.createElement('span')
   unavailable.textContent=n
   unavailable.setAttribute('aria-hidden','true')
   grid.append(unavailable)
  }
 }
 const open=[...dates.keys()].find(label=>dates.get(label).some(s=>!s.booked)&&monthLabel(dates.get(label)[0].start)===monthLabel(first))
 times(open||[...dates.keys()].find(label=>monthLabel(dates.get(label)[0].start)===monthLabel(first))||dayLabel(first))
}
async function availability(focus=false){
 status('Checking availability…','')
 try{
  const result=await api('slots')
  canPay=result.payments===true
  dates.clear()
  months=[]
  const slots=result.slots.filter(s=>s.start>Date.now()&&s.end>s.start&&Number.isFinite(s.price)).sort((a,b)=>a.start-b.start)
  if(!slots.length){
   status('No open times right now.','The calendar is full at the moment. Send me a note and I’ll find a time with you by email.',null,true)
   return
  }
  for(const slot of slots){
   const label=dayLabel(slot.start)
   if(!dates.has(label))dates.set(label,[])
   dates.get(label).push(slot)
   if(!months.length||monthLabel(months[months.length-1])!==monthLabel(slot.start))months.push(new Date(slot.start))
  }
  el('timezone').textContent=new Intl.DateTimeFormat('en-US',{timeZone:zone,timeZoneName:'longGeneric'}).formatToParts(slots[0].start).find(p=>p.type==='timeZoneName')?.value||zone.replaceAll('_',' ')
  calendar(0)
  display(picker)
  if(focus)el('choose').focus()
 }catch{
  status('Calendar unavailable.','Please try again or request a time directly.',()=>availability(true),true)
 }
}
function details(s){
 selected=s
 display(form)
 el('issue').textContent=''
 el('summary').textContent=s.title+' · '+minutes(s)+' · '+money(s.price)+' USD'
 const through=dayLabel(s.start)===dayLabel(s.end)?'':dayLabel(s.end)+' '
 el('when').textContent=dayLabel(s.start)+' · '+time(s.start)+' – '+through+time(s.end)
 el('terms').textContent=canPay?'This online session includes applicable tax. Complete payment within 20 minutes using the same email. You’ll get the meeting link by email once it’s confirmed.':'No payment is due here. I’ll follow up by email to confirm the time and arrange payment.'
 send.textContent=canPay?'Continue to payment · '+money(s.price):'Request this time'
 el('details').focus()
}
change.onclick=()=>{display(picker);el('choose').focus()}
form.elements.topic.oninput=()=>form.elements.topic.setCustomValidity('')
form.onsubmit=async event=>{
 event.preventDefault()
 if(send.disabled)return
 const data=Object.fromEntries(new FormData(form))
 for(const key of Object.keys(data))data[key]=data[key].trim()
 if(!data.topic){
  form.elements.topic.setCustomValidity('Please include a question or task.')
  form.elements.topic.reportValidity()
  return
 }
 const original=send.textContent
 send.disabled=change.disabled=true
 send.textContent='Checking availability…'
 el('issue').textContent=''
 try{
  const result=await api('book',{...data,id:selected.id})
  if(result.requested===true){
   status('Request received.','I’ll follow up by email to confirm the time. No payment has been taken.')
   form.reset()
   return
  }
  const destination=new URL(result.url)
  if(!canPay||!['https://buy.stripe.com','https://checkout.stripe.com'].includes(destination.origin))throw Error()
  location.assign(destination.href)
 }catch(error){
  el('issue').textContent=error.publicError||'The request could not be confirmed. Please check your email before trying again.'
  if(error.publicError){
   const refresh=makeButton('Refresh availability',()=>availability(true))
   refresh.className='text-link'
   el('issue').append(refresh)
  }
 }finally{
  send.disabled=change.disabled=false
  send.textContent=original
 }
}
async function receipt(id){
 status('Verifying payment…','Please keep this page open. There is no need to pay again.')
 for(let i=0;i<6;i++){
  if(i)await new Promise(resolve=>setTimeout(resolve,2500))
  try{
   const r=await api('receipt?id='+encodeURIComponent(id))
   if(r.review===true){
    status('A review is needed.','The meeting time has not been confirmed. Please email me from the original booking address before making another payment.')
    return
   }
   if(r.confirmed===true){
    status('Session confirmed.','Check the booking email for the private meeting link. If it doesn’t arrive, email contact@tituspaine.com.')
    return
   }
  }catch{break}
 }
 status('Awaiting confirmation.','Please check the booking email or retry verification. If payment has already gone through, email contact@tituspaine.com before trying to pay again.',()=>receipt(id))
 el('retry').textContent='Check again'
}
const paid=new URLSearchParams(location.search).get('paid')
if(paid!==null)receipt(paid)
else availability()
