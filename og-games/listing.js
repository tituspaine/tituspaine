export const licenses=['Apache-2.0','MIT','BSD-2-Clause','BSD-3-Clause','MPL-2.0','GPL-2.0-only','GPL-3.0-only','GPL-3.0-or-later','AGPL-3.0-only','ISC','Unlicense','Zlib'];
function site(s){
 try{
  const u=new URL(s), h=u.hostname.toLowerCase().replace(/\.+$/,'');
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^[a-z0-9.-]+\.[a-z]{2,}$/.test(h)&&!/(^|\.)(orendrix\.com|localhost|local|test|internal|invalid|example)$/.test(h);
 }catch{return false}
}
export function validate(x){
 if(!x||typeof x!=='object')return 'Check your submission.';
 for(const [k,max] of Object.entries({title:55,creator:64,genre:24,desc:180,source:160,play:320,controls:300})){
  if(typeof x[k]!=='string'||!x[k].trim()||x[k].length>max||/[\u0000-\u001F\u202a-\u202e\u2066-\u2069]/.test(x[k]))return 'Check the '+k+' field.';
 }
 if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(x.id)||x.id.length>64||typeof x.id!=='string')return 'Use a short title with at least one Latin letter or number.';
 if(!/^https:\/\/github\.com\/[a-zA-Z0-9-]+\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(x.source))return 'Use the public GitHub repository URL, like https://github.com/owner/game.';
 if(!site(x.play))return 'Use a public HTTPS game link hosted outside Orendrix.';
 if(!licenses.includes(x.license)||!['Single player','Multiplayer','Local co-op'].includes(x.players)||typeof x.mature!=='boolean')return 'Check license, audience and player mode.';
 if(typeof x.collaborators!=='string'||x.collaborators.length>300)return 'Check the credits.';
 if(x.image&&!(typeof x.image==='string'&&x.image.length<340&&/^https:\/\/raw\.githubusercontent\.com\/[a-zA-Z0-9_.\/-]+\.(png|webp|jpg|jpeg)$/i.test(x.image)))return 'Use a raw.githubusercontent.com cover image link or leave it empty.';
 return '';
}
export function approved(entries,originals){
 if(!Array.isArray(entries))return [];
 const seen=new Set(originals.map(g=>g.id)),out=[];
 for(const entry of entries.slice(0,300)){
  if(validate(entry)||seen.has(entry.id))continue;
  const {id,title,desc,genre,creator,collaborators,players,mature,controls,source,play,license,image}=entry;
  out.push({id,title,desc,genre,creator,collaborators,players,mature,controls,source,play,license,image:image||'/assets/mark.svg'});seen.add(id);
 }
 return out;
}
