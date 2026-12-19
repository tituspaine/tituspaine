const form=document.querySelector('form'),join=document.querySelector('#join')
join.onclick=()=>{form.hidden=!form.hidden;join.setAttribute('aria-expanded',String(!form.hidden));if(!form.hidden)form.querySelector('input').focus()}
form.onsubmit=e=>{
 e.preventDefault()
 try{
  const u=new URL(form.querySelector('input').value.trim())
  if(u.origin==='https://livecall.meet4biz.com'&&['/live/','/meet/'].includes(u.pathname)&&/^#[a-f0-9]{64}$/.test(u.hash)){
   location.assign(u.origin+u.pathname+u.hash)
   return
  }
 }catch{}
 document.querySelector('#error').textContent='Paste the complete Meet4Biz invitation link.'
}
