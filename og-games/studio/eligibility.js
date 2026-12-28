// Trusted maintainer records only. Public display names never authorize a change.
export const thresholds = Object.freeze({improved:5, published:1});
export function progress(id, ledger, listings) {
 const live=new Map(listings.map(x=>[x.id,x]));
 const improved=new Map(),published=new Map();
 if(Number.isSafeInteger(id)&&id>0)for(const item of ledger) {
  if(item?.githubId!==id || item.reviewed!==true || !item.login)continue;
  const game=live.get(item.game);
  if(!game || game.source!==item.source || !/^https:\/\/github\.com\/[\w-]+\/[\w.-]+$/.test(game.source))continue;
  const repo=game.source.toLowerCase().replace(/\.git$/,'');
  if(item.type==='publication' && game.play===item.play && /^https:\/\//.test(game.play) && item.playtested===true && item.creator===true)published.set(repo,item);
  if(item.type==='improvement' && Number.isSafeInteger(item.pull) && item.pull>0 && item.merged===true)improved.set(repo,item);
 }
 for(const repo of published.keys())improved.delete(repo);
 const distinct=values=>Array.from(new Map(Array.from(values,v=>[v.game,v])).values());
 const edits=distinct(improved.values()),titles=distinct(published.values());
 return {edits,titles,eligible:edits.length>=thresholds.improved&&titles.length>=thresholds.published};
}
export function classify(files,total){
 if(!Array.isArray(files)||total!==files.length||total<1)return 'platform';
 const paths=files.flatMap(f=>[f.filename,...(f.previous_filename?[f.previous_filename]:[])]);
 if(paths.some(p=>typeof p!=='string'||p.includes('..')))return 'platform';
 if(paths.some(p=>p==='studio/credits.json'||p.startsWith('.github/')||p==='studio/eligibility.js'||p==='check-platform.mjs'))return 'maintainer';
 return paths.every(p=>p==='community.json'||p.startsWith('star-skipper/'))?'games':'platform';
}
