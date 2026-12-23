import {FREE,usedMb,meter,cleanCaption,MAX_LINES} from './free.mjs'
// Group rooms, paid and free. The roster exposes public member IDs, never device credentials.
// D1 admission and speaker changes are atomic; all media mutations are member-scoped.
export async function group(path,body,env){
 const reply=(json,status=200)=>Response.json(json,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}})
 const fail=(message,status=400)=>reply({error:message},status)
 const stmt=(sql,...v)=>env.DB.prepare(sql).bind(...v)
 const first=(...args)=>stmt(...args).first()
 const run=(...args)=>stmt(...args).run()
 const rows=async(...args)=>(await stmt(...args).all()).results
 const now=Date.now(),cut=now-55000,uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v)
 if(typeof body?.token!=='string'||!/^[a-f0-9]{64}$/.test(body.token)||!uuid(body.device))return fail('Use the complete invitation.',403)
 const call=await first("SELECT id,title,start,end,capacity,host,free,transcribe FROM calls WHERE (guest=? OR host=?) AND status='confirmed' AND capacity>2",body.token,body.token)
 if(!call)return fail('This room is unavailable.',403)
 if(now<call.start-900000)return fail('The room opens 15 minutes before the meeting.',403)
 if(now>=call.end)return fail('This meeting has ended.',410)
 const room=call.id,host=call.host===body.token,role=host?'host':'guest'
 const action=path.slice('group/'.length),id=body.id,device=role+':'+body.device
 if(action==='join'){
  // Each person's post-quantum public key, used by the host's browser to seal the room key for them.
  const pq=typeof body.pq==='string'&&/^[A-Za-z0-9+/]{1500,1700}={0,2}$/.test(body.pq)?body.pq:null
  // Hard stop for free video: once the month's free allowance is nearly used, nobody new can enter a free group room.
  if(call.free&&await usedMb(env,now)>=FREE.hardStopMb)return fail('Free group rooms are paused for the rest of this month. Ask the host to use a one-on-one call or a paid room.',403)
  const name=typeof body.name==='string'?body.name.replace(/[\x00-\x1f\x7f]/g,' ').trim():''
  if(!name||name.length>50)return fail('Enter a display name up to 50 characters.')
  const person=crypto.randomUUID()
  // Reserve one place for the host even when guests arrive first.
  const ops=[
   stmt('DELETE FROM audience WHERE room=? AND (seen<? OR device=? OR (role=? AND ?=1))',room,cut,device,'host',host?1:0),
   stmt("INSERT INTO audience(id,room,device,name,role,seen,pq) SELECT ?,?,?,?,?,?,? WHERE ?=1 OR (SELECT count(*) FROM audience WHERE room=? AND role='guest')<?",person,room,device,name,role,now,pq,host?1:0,room,call.capacity-1),
   stmt('DELETE FROM speakers WHERE room=? AND speaker NOT IN(SELECT id FROM audience WHERE room=?)',room,room)
  ]
  if(host){
   ops.push(stmt('DELETE FROM messages WHERE created<?',now-86400000),stmt('DELETE FROM rtc WHERE created<?',now-86400000),stmt('DELETE FROM audience WHERE seen<?',cut))
  }
  const result=await env.DB.batch(ops)
  if(!result[1].meta.changes)return fail('The room is at capacity. Please try again later.',409)
  return reply({id:person,role,title:call.title,start:call.start,end:call.end,capacity:call.capacity,transcribing:!!call.transcribe})
 }
 if(!uuid(id))return fail('Rejoin this room.',403)
 const member=await first('SELECT a.name,a.seen,a.sessionId,a.env,a.envKey,s.speaker FROM audience a LEFT JOIN speakers s ON s.room=a.room WHERE a.id=? AND a.room=? AND a.role=? AND a.device=? AND a.seen>=?',id,room,role,device,cut)
 if(!member)return fail('Your seat has expired or was opened on another device. Please rejoin.',409)
 const speaker=member.speaker||null,allowed=host||speaker===id
 if(action==='leave'){
  await env.DB.batch([
   stmt('DELETE FROM audience WHERE id=? AND room=?',id,room),
   stmt('DELETE FROM speakers WHERE room=? AND (speaker=? OR ?=1)',room,id,host?1:0),
   stmt('DELETE FROM rtc WHERE member=? AND room=?',id,room)
  ])
  return reply({ok:true})
 }
 if(action==='state'){
  if(member.seen<now-10000){
   const seen=stmt('UPDATE audience SET seen=? WHERE id=? AND room=?',now,id,room)
   if(call.free)await env.DB.batch([seen,meter(env,(now-member.seen)/1000,FREE.groupMbPerSecond,now)])
   else await seen.run()
  }
  const people=await rows('SELECT id,name,role,hand,sessionId,tracks FROM audience WHERE room=? AND seen>=? ORDER BY id',room,cut)
  const chat=await rows('SELECT id,name,text FROM messages WHERE room=? ORDER BY id DESC LIMIT 50',room)
  const activeSpeaker=people.some(p=>p.role==='host')&&people.some(p=>p.id===speaker)?speaker:null
  for(const p of people){
   p.hand=Boolean(p.hand)
   if(p.role==='host'||p.id===activeSpeaker)p.tracks=JSON.parse(p.tracks)
   else{p.sessionId=null;p.tracks=[]}
  }
  const keys=host&&Number.isInteger(body.keyId)?{needKey:await rows("SELECT id,pq FROM audience WHERE room=? AND role='guest' AND seen>=? AND pq IS NOT NULL AND (envKey IS NULL OR envKey<>?) LIMIT 10",room,cut,body.keyId)}
   :!host&&member.env?{envelope:{keyId:member.envKey,env:member.env}}:{}
  const sealed=!!(await first("SELECT 1 AS s FROM audience WHERE room=? AND role='host' AND seen>=? AND pq IS NOT NULL",room,cut))
  return reply({people,chat:chat.reverse(),speaker:activeSpeaker,transcribing:!!call.transcribe,sealed,...keys})
 }
 if(action==='envelope'&&host){
  const keyId=body.keyId,env=body.env
  if(!uuid(body.member)||!Number.isInteger(keyId)||keyId<1||keyId>255||typeof env!=='string'||env.length>3000||!/^[A-Za-z0-9+/=.]+$/.test(env))return fail('Invalid key envelope.')
  await run("UPDATE audience SET env=?,envKey=? WHERE id=? AND room=? AND role='guest'",env,keyId,body.member,room)
  return reply({ok:true})
 }
 if(action==='caption'){
  if(!call.transcribe)return fail('Transcription is off.',409)
  if(!allowed)return fail('Only people on stage are transcribed.',403)
  const text=cleanCaption(body.text)
  if(!text)return fail('Nothing to add.')
  await run('INSERT INTO captions(room,name,text,created) SELECT ?,?,?,? WHERE (SELECT count(*) FROM captions WHERE room=?)<?',room,member.name,text,now,room,MAX_LINES)
  return reply({ok:true})
 }
 if(action==='transcribe'&&host){
  await run('UPDATE calls SET transcribe=?,updated=? WHERE id=?',body.on===true?1:0,now,room)
  return reply({ok:true,transcribing:body.on===true})
 }
 if(action==='transcript'&&host){
  return reply({title:call.title,start:call.start,lines:await rows('SELECT name,text,created FROM captions WHERE room=? ORDER BY id',room)})
 }
 if(action==='hand'&&!host){
  await run('UPDATE audience SET hand=? WHERE id=? AND room=?',body.hand===true?1:0,id,room)
  return reply({ok:true})
 }
 if(action==='speaker'&&host){
  const target=body.speaker
  if(target!==null&&(!uuid(target)||!await first("SELECT id FROM audience WHERE id=? AND room=? AND role='guest' AND seen>=?",target,room,cut)))return fail('That guest has left the room.')
  await env.DB.batch([
   stmt("UPDATE audience SET sessionId=NULL,tracks='[]' WHERE room=? AND role='guest' AND id IS NOT ?",room,target),
   stmt('INSERT OR REPLACE INTO speakers(room,speaker) VALUES(?,?)',room,target),
   stmt('UPDATE audience SET hand=0 WHERE room=? AND id=?',room,target)
  ])
  return reply({ok:true})
 }
 if(action==='chat'){
  const text=typeof body.text==='string'?body.text.trim():''
  // Chat is sealed in the browser with the room key ('e1:' prefix); the server stores only sealed text.
  if(!text||text.length>(text.startsWith('e1:')?2400:400))return fail('Messages must contain 1 to 400 characters.')
  const inserted=await run('INSERT INTO messages(room,name,text,created) SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM messages WHERE room=? AND name=? AND created>?)',room,member.name,text,now,room,member.name,now-900)
  if(!inserted.meta.changes)return fail('Please wait a moment between messages.',429)
  return reply({ok:true})
 }
 const sessionOk=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(v)
 const owns=(sid)=>first('SELECT id FROM rtc WHERE id=? AND room=? AND member=?',sid,room,id)
 if(action==='publish'){
  const {sessionId,tracks}=body
  if(!sessionOk(sessionId)||!Array.isArray(tracks)||tracks.length>(host?2:1))return fail('Invalid media selection.')
  if(!tracks.length){
   await run("UPDATE audience SET tracks='[]',sessionId=NULL WHERE id=? AND room=? AND sessionId=?",id,room,sessionId)
   return reply({ok:true})
  }
  if(!allowed||!await owns('tx:'+sessionId))return fail('Presentation access is required.',403)
  const approved=[]
  for(const t of tracks){
   if(approved.some(a=>a.kind===t?.kind||a.trackName===t?.trackName)||!uuid(t?.trackName)||!['audio','video'].includes(t.kind)||(!host&&t.kind!=='audio')||!await owns('track:'+sessionId+':'+t.trackName))return fail('Invalid publication.',403)
   approved.push({trackName:t.trackName,kind:t.kind})
  }
  await run('UPDATE audience SET sessionId=?,tracks=? WHERE id=? AND room=? AND (role=? OR id=(SELECT speaker FROM speakers WHERE room=?))',sessionId,JSON.stringify(approved),id,room,'host',room)
  return reply({ok:true})
 }
 if(action!=='sfu')return fail('Action unavailable.',403)
 if(!env.SFU_ID||!env.SFU_SECRET)return fail('Video service is not configured.',503)
 const {method,path:route,body:data}=body
 const relay=async(payload)=>{
  // Only a fresh, empty media session can be retried before returning a session ID.
  const fresh=route==='/sessions/new'
  for(let attempt=0;attempt<(fresh?2:1);attempt++){
   try{
    const response=await fetch('https://rtc.live.cloudflare.com/v1/apps/'+env.SFU_ID+route,{
     method,headers:{Authorization:'Bearer '+env.SFU_SECRET,'Content-Type':'application/json'},
     ...(payload?{body:JSON.stringify(payload)}:{}),signal:AbortSignal.timeout(fresh?6500:13500),redirect:'manual'})
    if(!response.ok){
     if(fresh&&response.status>=500&&attempt===0)continue
     return null
    }
    const raw=await response.text()
    const r=raw?JSON.parse(raw):{}
    if(r.errorCode||r.tracks?.some(t=>t.errorCode))return null
    return r
   }catch{if(!fresh||attempt)return null}
  }
  return null
 }
 const unavailable=()=>fail('Media service is unavailable. Please retry.',502)
 if(method==='POST'&&route==='/sessions/new'){
  const recent=await first("SELECT count(*) AS n FROM rtc WHERE member=? AND room=? AND created>? AND id NOT LIKE 'track:%'",id,room,now-60000)
  if(recent.n>=16)return fail('Too many media changes. Try again in one minute.',429)
  const s=await relay()
  if(!sessionOk(s?.sessionId))return unavailable()
  await run('INSERT INTO rtc(id,member,room,created) VALUES(?,?,?,?)',s.sessionId,id,room,now)
  return reply({sessionId:s.sessionId})
 }
 const match=typeof route==='string'&&route.match(/^\/sessions\/([A-Za-z0-9_-]{8,128})\/(tracks\/new|renegotiate)$/)
 if(!match||match[0]!==route)return fail('Invalid media route.',403)
 const sid=match[1],desc=data?.sessionDescription
 const sdp=type=>desc?.type===type&&typeof desc.sdp==='string'&&desc.sdp.length<63000
 if(method==='PUT'&&match[2]==='renegotiate'){
  if(!sdp('answer')||!await owns('rx:'+sid))return fail('Invalid media answer.',403)
  const r=await relay({sessionDescription:{type:'answer',sdp:desc.sdp}})
  return r?reply({ok:true}):unavailable()
 }
 const tracks=data?.tracks
 if(method!=='POST'||match[2]!=='tracks/new'||!Array.isArray(tracks)||tracks.length<1||tracks.length>2||!await owns(sid))return fail('Invalid media request.',403)
 const push=tracks[0]?.location==='local'
 const payload={tracks:[]}
 if(push){
  if(!allowed||!sdp('offer')||(!host&&(tracks.length!==1||/^m=video/m.test(desc.sdp))))return fail('Presentation access is required.',403)
  payload.sessionDescription={type:'offer',sdp:desc.sdp}
  for(const t of tracks){
   if(t?.location!=='local'||!uuid(t.trackName)||typeof t.mid!=='string'||!/^\d{1,5}$/.test(t.mid))return fail('Invalid local track.')
   payload.tracks.push({location:'local',trackName:t.trackName,mid:t.mid})
  }
 }else{
  const sessionId=tracks[0]?.sessionId
  if(!sessionOk(sessionId))return fail('Invalid session.')
  const target=await first("SELECT tracks FROM audience WHERE room=? AND sessionId=? AND id<>? AND seen>=? AND (role='host' OR id=?)",room,sessionId,id,cut,speaker)
  if(!target)return fail('This speaker is no longer on stage.',403)
  const permitted=new Set(JSON.parse(target.tracks).map(t=>t.trackName))
  for(const t of tracks){
   if(t?.location!=='remote'||t.sessionId!==sessionId||!permitted.delete(t.trackName))return fail('Track unavailable.',403)
   payload.tracks.push({location:'remote',sessionId,trackName:t.trackName})
  }
 }
 // A session can negotiate a single, immutable track set.
 const claimed=await run('UPDATE rtc SET id=? WHERE id=? AND member=? AND room=?',(push?'tx:':'rx:')+sid,sid,id,room)
 if(!claimed.meta.changes)return fail('This media session is already in use.',409)
 const result=await relay(payload)
 if(!result?.sessionDescription||result.tracks?.length!==tracks.length)return unavailable()
 if(push)await env.DB.batch(payload.tracks.map(t=>stmt('INSERT INTO rtc(id,member,room,created) VALUES(?,?,?,?)','track:'+sid+':'+t.trackName,id,room,now)))
 return reply({sessionDescription:result.sessionDescription,tracks:result.tracks.map(t=>({mid:t.mid,trackName:t.trackName}))})
}
