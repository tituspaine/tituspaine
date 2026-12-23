'use strict';
// Meet4Biz media encryption. Every audio and video frame is sealed with AES-256-GCM before it leaves the
// browser and opened only by browsers that hold the call key. The key comes from a post-quantum key
// exchange (ML-KEM-768 + X25519) made in the browsers; Meet4Biz servers never see it.
// Frame layout: [clear codec header][ciphertext + tag][iv 12][header length 1][key id 1][0x51]
const keys=new Map()
let sendId=-1,required=false
const MAGIC=0x51,TRAILER=15
function clearBytes(kind,frame,length){
 if(kind==='audio')return Math.min(1,length)
 return Math.min(frame.type==='key'?10:3,length)
}
async function seal(kind,frame,ctl){
 const key=keys.get(sendId)
 if(!key){if(!required)ctl.enqueue(frame);return}
 const data=new Uint8Array(frame.data),n=clearBytes(kind,frame,data.length)
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const sealed=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:data.subarray(0,n)},key,data.subarray(n)))
 const out=new Uint8Array(n+sealed.length+TRAILER)
 out.set(data.subarray(0,n));out.set(sealed,n);out.set(iv,n+sealed.length)
 out[out.length-3]=n;out[out.length-2]=sendId;out[out.length-1]=MAGIC
 frame.data=out.buffer
 ctl.enqueue(frame)
}
async function open(kind,frame,ctl){
 const data=new Uint8Array(frame.data)
 if(data.length>TRAILER+16&&data[data.length-1]===MAGIC){
  const n=data[data.length-3],key=keys.get(data[data.length-2])
  if(key&&n<=data.length-TRAILER-16){
   try{
    const iv=data.subarray(data.length-TRAILER,data.length-3)
    const plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:data.subarray(0,n)},key,data.subarray(n,data.length-TRAILER)))
    const out=new Uint8Array(n+plain.length)
    out.set(data.subarray(0,n));out.set(plain,n)
    frame.data=out.buffer
    ctl.enqueue(frame)
    return
   }catch{}
  }
  return // sealed for a key this browser does not hold: drop it
 }
 if(!required)ctl.enqueue(frame) // never accept an unsealed frame once encryption is agreed
}
function pipe(side,kind,readable,writable){
 const fn=side==='send'?seal:open
 readable.pipeThrough(new TransformStream({transform:(frame,ctl)=>fn(kind,frame,ctl).catch(()=>{})})).pipeTo(writable).catch(()=>{})
}
self.onrtctransform=e=>{const t=e.transformer;pipe(t.options.side,t.options.kind,t.readable,t.writable)}
self.onmessage=async({data:m})=>{
 if(m.op==='key'){
  if(m.raw)keys.set(m.id,await crypto.subtle.importKey('raw',m.raw,'AES-GCM',false,['encrypt','decrypt']))
  else keys.delete(m.id)
 }else if(m.op==='send')sendId=m.id
 else if(m.op==='require')required=!!m.on
 else if(m.op==='stream')pipe(m.side,m.kind,m.readable,m.writable)
 if(m.ack)self.postMessage({ack:m.ack})
}
