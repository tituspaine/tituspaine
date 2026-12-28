import {progress} from './studio/eligibility.js';
import {icon} from './icons.js';
import {standalone,approved,validate,licenses,collections,isCollection,matching} from './listing.js';
const $=s=>document.querySelector(s);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const repo='https://github.com/tituspaine/tituspaine', base=repo+'/tree/og-games/og-games';
const external=' target="_blank" rel="noopener noreferrer"';
const builtins=[
 {id:'biker-lite',title:'Biker Lite',genre:'Racing',players:'Multiplayer',art:'biker',tile:'ride',desc:'Cut off rivals with your light trail. Race solo or battle friends in a neon arena.',play:'https://bikerlite.com/',source:'https://github.com/tituspaine/LiteBike',credits:'https://bikerlite.com/licenses.txt',collaborators:'Three.js, Space Grotesk and Oxanium',controls:'Turn your phone sideways. Hold the steering side to boost through a turn. On a keyboard, steer with A and D, brake with S and boost with Shift.',tags:'arena bikes racing relay team bots action solo arcade space war'},
 {id:'cow-mobile',title:'COW Mobile',genre:'Shooter',players:'Multiplayer',art:'cow',desc:'Capture the waterfront sector by sector. Join a team or practice against bots. Ages 18+.',play:'https://cow-mobile.tituspainework.workers.dev/',source:'https://github.com/tituspaine/COW',credits:'https://github.com/tituspaine/COW/blob/main/third-party/ASSETS.md',collaborators:'Poly Haven artists Amal Kumar, Benny Weimer, GurJas Studios and Charlotte Baglioni. Three.js and Barlow Condensed',controls:'Use landscape mode in a WebGL 2 browser. Pick a callsign and choose a match. Offline practice is available after the first download.',mature:true,tags:'fps tactical action team bots solo practice offline alpha'},
 {id:'star-skipper',title:'Star Skipper',genre:'Arcade',players:'Single player',art:'star',desc:'Slip between asteroids and scoop up stars. Fly close to the rocks for a score bonus.',play:'/star-skipper/',source:base+'/star-skipper',creator:'OG Games',credits:base+'/LICENSE',controls:'Drag left or right to steer. On desktop, use the arrow keys or A and D. Press P to pause and Space to restart.',tags:'space pixel remix endless survival retro solo starter'}].map(g=>({creator:'Titus Paine',license:'Apache-2.0',collection:'originals',...g,hero:'/assets/'+g.art+'.webp',image:'/assets/'+(g.tile||g.art)+'.webp'}));
const freshGames=new Set(["lunar-cradle", "windlass", "parcel-parade", "mossbound", "lantern-fox", "arc-court", "wordloom", "ember-court", "rail-sentinel", "moss-links", "firefly-waltz", "night-wires", "saltwing", "icehouse", "coral-market", "reef-relief", "copper-current", "moonwell", "bastion-bell", "dusk-crossing", "sable-sprint", "northern-glass", "tin-scout", "patchwork-port", "candlewatch", "slipvault", "atlas-bloom", "brassbound"]);
const featured=[...builtins];
let recent=[];
try{recent=JSON.parse(readRecent()).filter(x=>typeof x==='string').slice(0,6)}catch{}
function readRecent(){return localStorage.getItem('og-recent')||'[]'}
let games=[...builtins], slide=0, me=null, timer, pendingInstall, activeTab='discover', collection='', catalog='loading';
const read=k=>{try{return localStorage.getItem('og-'+k)}catch{return null}};
const write=(k,v)=>{try{localStorage.setItem('og-'+k,v)}catch{}};
let guest=[];try{const data=JSON.parse(read('saved'));if(Array.isArray(data))guest=data.filter(i=>typeof i==='string').slice(0,100)}catch{}
let saved=new Set(guest);
const collectionLinks=[...document.querySelectorAll('#collections a')];
const overview={
 originals:'New games by the OG Games team.',
 classics:'Free, open-source editions of older games, with their original creators credited.',
 reimagined:'New games that bring a different twist to familiar arcade mechanics.',
 community:'Games that independent creators build and maintain in public.'
};
const dialog=$('#modal'), query=$('#query'),genre=$('#genre');
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
function toast(msg){clearTimeout(timer);$('#toast').textContent=msg;$('#toast').classList.add('show');timer=setTimeout(()=>$('#toast').classList.remove('show'),2400)}
async function api(path,body){
 const res=await fetch('/api/'+path,{method:body?'POST':'GET',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
 if(!res.ok)throw Error((await res.json().catch(()=>({})))?.error||'Please try again when you are online.');
 return res.json();
}
function sync(user){
 me=user;saved=new Set(me?me.saved:guest);
 $('#avatar').innerHTML=me?esc(Array.from(me.name)[0].toUpperCase()):icon('user');
 $('#avatar').setAttribute('aria-label',me?'Player profile for '+me.name:'Sign in or create a player profile');
 render();
}
const session=api('me').then(sync).catch(()=>{});
let busy=false;
async function toggle(id){
 if(busy)return;
 busy=true;await session;
 const add=!saved.has(id);
 try{
 if(me)sync(await api('save',{id,saved:add}));
 else{
 if(add&&saved.size>=100)throw Error('Your library has reached 100 games.');
 if(add)saved.add(id);else saved.delete(id);guest=[...saved];write('saved',JSON.stringify(guest));render();
 }
 toast(add?'Added to Saved':'Removed from Saved');
 }catch(e){toast(e.message)}finally{busy=false}
}
function saveState(el,g){
 el.dataset.save=g.id;const on=saved.has(g.id);el.setAttribute('aria-pressed',String(on));
 el.title=(on?'Remove from Saved — ':'Save ')+g.title;el.setAttribute('aria-label',el.title);
}
function feature(i){
 slide=(i+featured.length)%featured.length;const g=featured[slide];
 $('#ribbon').innerHTML='<i></i>'+(freshGames.has(g.id)?'New release':g.mature?'Featured game · 18+':'Featured game');
 $('#feature').dataset.slide=slide;$('#featureArt').src=g.hero;
 $('#headline').innerHTML=g.id==='freefall'?'Free<span>fall</span>':slide?esc(g.title.split(' ')[0])+' <span>'+esc(g.title.split(' ')[1]||'')+'</span>':'<img src="/assets/biker.svg" alt="Biker Lite">';
 $('#hook').textContent=g.id==='twin-tides'?'One swipe moves two fish. Bring them home together across 48 reefs.':g.id==='freefall'?'Carry medicine across a rain-soaked skyline. Three clinics are waiting.':g.desc;$('#launch').href=g.play;$('#source').href=g.source;
 $('#source').setAttribute('aria-label',g.title+' on GitHub');saveState($('#heroSave'),g);
 document.querySelectorAll('#dots button').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===slide)));
}
function drawDots(){ $('#dots').replaceChildren();featured.forEach((g,j)=>{const b=document.createElement('button');b.setAttribute('aria-label','Feature '+g.title);b.onclick=()=>feature(j);$('#dots').append(b)})}drawDots();
$('#prev').onclick=()=>feature(slide-1);$('#next').onclick=()=>feature(slide+1);feature(0);
let drag;
$('#feature').addEventListener('touchstart',e=>{drag=e.touches.length===1?e.touches[0]:null},{passive:true});
$('#feature').addEventListener('touchend',e=>{if(!drag)return;let d=drag.clientX-e.changedTouches[0].clientX;if(Math.abs(d)>60&&Math.abs(d)>Math.abs(drag.clientY-e.changedTouches[0].clientY)*1.5)feature(slide+Math.sign(d));drag=null},{passive:true});
const remixable=g=>standalone(g)||g.id==='star-skipper'||(g.source==='https://github.com/tituspaine/og-'+g.id&&g.play==='https://og-'+g.id+'.tituspainework.workers.dev/');
function logPlay(link){
 if(!link)return;
 const g=games.find(v=>v.play===link.getAttribute('href'));
 if(!g)return;
 recent=[g.id,...recent.filter(id=>id!==g.id)].slice(0,6);write('recent',JSON.stringify(recent));
}
document.addEventListener('click',e=>logPlay(e.target.closest('a[href]')),true);
window.addEventListener('pageshow',()=>{try{recent=JSON.parse(readRecent()).filter(id=>typeof id==='string').slice(0,6)}catch{}render()});
function showRecent(visible){
 const box=$('#recent');
 const list=recent.map(id=>games.find(g=>g.id===id)).filter(Boolean);
 box.hidden=!list.length||!visible;
 if(box.hidden)return;
 box.innerHTML='<div class="row"><h2>Play again</h2><button id="clearRecent">Clear history</button></div><div class="recentRow">'+list.map(g=>'<a href="'+esc(g.play)+'" rel="noreferrer"><img src="'+esc(g.image)+'" alt=""><span>'+esc(g.title)+'</span>'+icon('play')+'</a>').join('')+'</div>';
 $('#clearRecent').onclick=()=>{recent=[];write('recent','[]');box.hidden=true;box.replaceChildren()};
}
function card(g){
 return `<article class="card">
 <a href="${esc(g.play)}" rel="noreferrer" aria-label="Open ${esc(g.title)}" class="cover ${g.art||''}${g.image==='/assets/mark.svg'?' noCover':''}"><img src="${esc(g.image)}" alt="" loading="lazy">${g.mature?'<span class="rating">18+</span>':''}</a>
 <button class="save" data-save="${g.id}">${icon('bookmark')}</button>
 <div class="gameInfo"><div><h3><a href="#game/${g.id}">${esc(g.title)}</a></h3><div class="meta">${esc(g.genre)} <span></span> ${esc(g.players)}</div></div>
 <div class="cardActions"><a class="mini" href="${esc(g.source)}" aria-label="${esc(g.title)} ${standalone(g)?'source code':'on GitHub'}" ${external}>${icon(standalone(g)?'code':'github')}</a><a class="btn" href="${esc(g.play)}" rel="noreferrer" aria-label="Play ${esc(g.title)}">Play</a></div></div>
 <div class="by"><a href="#game/${g.id}">By ${esc(g.creator)} · Credits</a><a class="installGame" aria-label="Add ${esc(g.title)} to Home Screen" href="#install/${g.id}">${icon('share')} Add to Home Screen</a><small>Free</small></div></article>`;
}
function emptyState(only,filtered){
 if(catalog==='loading')return '<div class="empty">Loading games…</div>';
 let heading='No games found',body='Try another genre or search term.',action='<button id="reset" class="btn">Clear filters</button>';
 if(only&&!saved.size){
  heading='Save your first game';body='Tap the bookmark on a game to keep it here.';
  action='<a href="#discover" class="btn">Discover games</a>';
 }else if(catalog==='offline'&&!filtered){
  heading='The full catalog is unavailable';body='Check your connection or try Star Skipper if you’ve opened it before.';
  action='<a href="#discover" class="btn">Browse available games</a>';
 }else if(only&&!filtered){
  heading='Saved games unavailable';body='Some of your saved games may have left the store.';
  action='<a href="#discover" class="btn">Discover games</a>';
 }else if(collection&&!games.some(g=>g.collection===collection)){
  heading='No releases here yet';body=overview[collection];
  action=collection==='community'?'<a href="#submit" class="btn primary">Submit a game</a>':'<a href="#discover" class="btn">Explore all games</a>';
 }
 return `<div class="empty"><h3>${heading}</h3><p>${body}</p>${action}</div>`;
}
function render(){
 const q=query.value.trim(),only=activeTab==='saved',filtered=!!(q||genre.value),latest=activeTab==='new',canEdit=activeTab==='remix';
 $('#quick').hidden=!!(collection||only||catalog==='loading');
 for(const link of document.querySelectorAll('#quick a')){
  if(link.hash==='#'+activeTab)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
 }
 $('#feature').hidden=!!(only||filtered||collection||latest||canEdit);
 $('#collections').hidden=only||latest||canEdit;
 $('#allGames').hidden=!collection;
 for(const link of collectionLinks){
  if(link.dataset.collection===collection)link.setAttribute('aria-current','page');
  else link.removeAttribute('aria-current');
 }
 const heading=latest?'Just added':canEdit?'Remixable':only?'Saved':collections[collection]||(q?'Results':'All games');
 $('#sectionTitle').textContent=heading;
 showRecent(!collection&&!only&&!filtered&&!latest&&!canEdit);
 const pool=latest?games.filter(g=>freshGames.has(g.id)&&remixable(g)):canEdit?games.filter(remixable):games;
 const found=matching(pool,{saved:only?saved:null,genre:genre.value,query:q,collection});
 const playable=found.filter(g=>!g.mature);
 $('#shuffle').disabled=!playable.length;
 $('#shuffle').onclick=()=>{
  const unplayed=playable.filter(g=>!recent.includes(g.id)), choices=unplayed.length?unplayed:playable;
  const pick=choices[Math.floor(Math.random()*choices.length)];
  if(pick)location.hash='#game/'+pick.id;
 };
 $('#count').textContent=saved.size||'';
 $('#summary').textContent=found.length&&collection&&!filtered?overview[collection]:filtered?found.length+(found.length===1?' game':' games')+(q?' matching “'+q+'”':''):'';
 $('#catalogWarning').hidden=!['offline','saved'].includes(catalog);
 $('#catalogWarning').firstChild.textContent=catalog==='saved'?'Showing the last catalog saved on this device. Games opened before may work offline. ':'Some games couldn’t load. ';
 $('.band').hidden=collection==='community'&&!found.length&&catalog==='ready'&&!games.some(g=>g.collection===collection);
 $('#sectionTitle').setAttribute('data-count',catalog==='ready'&&!filtered&&found.length?String(found.length):'');
 $('#games').innerHTML=found.length?found.map(card).join(''):emptyState(only,filtered);
 if(canEdit)for(const link of document.querySelectorAll('.cardActions .btn')){
   const game=found.find(g=>g.play===link.getAttribute('href'));
   if(game){link.href='/studio/#remix/'+game.id;link.textContent='Remix';link.setAttribute('aria-label','Remix '+game.title)}
 }
 const lookup=new Map(games.map(g=>[g.id,g]));
 document.querySelectorAll('[data-save]').forEach(b=>saveState(b,lookup.get(b.dataset.save)));
 if($('#reset'))$('#reset').onclick=()=>{genre.value=query.value='';render()};
}
function filters(){
 for(const g of games)if(![...genre.options].some(o=>o.value===g.genre))genre.add(new Option(g.genre,g.genre));
}
function layout(list){
 $('#games').classList.toggle('list',list);$('#grid').setAttribute('aria-pressed',String(!list));$('#list').setAttribute('aria-pressed',String(list));write('layout',list?'list':'grid');
}
$('#grid').onclick=()=>layout(false);$('#list').onclick=()=>layout(true);layout(read('layout')==='list');
query.oninput=()=>{if(!$('#hub').hidden){history.replaceState(null,'',location.pathname);route()}else render()};genre.onchange=render;
function find(){document.body.classList.add('searching');query.focus();query.select()}
$('#find').onclick=find;
query.onblur=()=>document.body.classList.remove('searching');
document.addEventListener('keydown',e=>{if(dialog.open)return;if(e.key==='/'&&document.activeElement!==query&&!e.ctrlKey&&!e.metaKey){e.preventDefault();find()}if(e.key==='Escape'){query.value='';query.blur();render()}if(e.key==='Enter'&&document.activeElement===query)query.blur()});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-save]');if(b)toggle(b.dataset.save);
 const nav=e.target.closest('nav a, #quick a');if(nav&&['#discover','#saved','#new','#remix'].includes(nav.hash)){query.value=genre.value='';if(location.hash===nav.hash)route()}
});
function show(html){
 $('#content').innerHTML=html;if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
 $('#close').focus({preventScroll:true});
}
function close(){
 dialog.close();
 history.replaceState(null,'',location.pathname+location.search+(!$('#hub').hidden?'#creator':collection?'#collection/'+collection:activeTab!=='discover'?'#'+activeTab:''));
 route(true);
}
$('#close').onclick=close;dialog.oncancel=e=>{e.preventDefault();close()};dialog.onclick=e=>{if(e.target===dialog)close()};
const title=(tag,name,desc)=>`<div class="eyebrow">${tag}</div><h2 id="mt">${name}</h2>${desc?'<p>'+desc+'</p>':''}`;
const row=(url,img,name,desc='')=>`<a class="linkRow" href="${esc(url)}" ${url.startsWith('https:')?external:''}>${icon(img)}<span>${name}${desc?'<small>'+desc+'</small>':''}</span>${icon(url.startsWith('https:')?'external':'right')}</a>`;
function details(g){
 const star=g.id==='star-skipper',bundle=standalone(g);
 show(`<div class="banner ${g.art||''}${g.image==='/assets/mark.svg'?' noCover':''}"><img src="${esc(g.image)}" alt=""></div>${title(collections[g.collection]+' · '+esc(g.genre),esc(g.title),esc(g.desc))}
 ${g.mature?'<p class="warn">18+ · '+(g.art==='cow'?'Gunfire, blood effects, flashes and optional unmoderated chat.':'Adult content.')+'</p>':''}
 <div class="actions"><a class="btn primary" href="${esc(g.play)}" rel="noreferrer">${icon('play')}Play now</a><a class="btn" href="${esc(g.source)}" ${external}>${icon(bundle?'code':'github')}${bundle?'Source':'GitHub'}</a></div>
 ${g.controls?'<h3>How to play</h3><p>'+esc(g.controls)+'</p>':''}
 <h3>Credits</h3><p>Created by ${esc(g.creator)} · ${esc(g.license)}</p>${g.collaborators?'<p>'+esc(g.collaborators)+'</p>':''}
 ${g.credits?'<p><a href="'+esc(g.credits)+'" '+external+'>License &amp; asset credits ↗</a></p>':''}
 ${row('#install/'+g.id,'share','Add to Home Screen')}
 ${remixable(g)?row('/studio/#remix/'+g.id,'code','Remix in Creator Studio','Open an independent draft in your browser.'):''}
 ${bundle?row(g.play+'source.bundle','fork','Download Git repository','Clone this release from the downloaded bundle.'):star?'':row(g.source+'/fork','fork','Fork on GitHub','Edit a copy and propose your changes in a pull request.')}
 ${star||bundle?'':row(g.source+'/graphs/contributors','people','Code contributors','See public contributions on GitHub.')}
 ${star||bundle?'':row(g.source.replace('https://github.com/','https://github.dev/'),'code','Edit in GitHub’s web editor')}
 ${row(star||bundle?repo+'/issues':g.source+'/issues','people','Contribute or report an issue')}
 <button class="linkRow" id="copyGame">${icon('share')}Share this game</button>`);
 $('#copyGame').onclick=async()=>{const info={title:g.title,url:location.href};try{if(navigator.share)await navigator.share(info);else{await navigator.clipboard.writeText(info.url);$('#copyGame').textContent='Link copied'}}catch{if(!navigator.share)$('#copyGame').textContent=info.url}};
}
function install(g){
 show(title('Home Screen',esc(g?.title||'OG Games'),g?'Open the game first, then add it from its own page so the icon goes straight to play.':'Keep the full store one tap away.')+
 `${g?'<div class="actions"><a class="btn primary" href="'+esc(g.play)+'" rel="noreferrer">Open game '+icon('external')+'</a></div>':''}
 <h3>iPhone or iPad</h3><p>In Safari, tap Share, then Add to Home Screen. If shown, turn on Open as Web App and tap Add. Look under More if the option is hidden.</p>
 <h3>Android or desktop</h3><p>In Chrome, open the menu and select Add to Home screen or Install app. Some games support shortcuts only.</p>
 ${!g&&pendingInstall?'<div class="actions"><button class="btn primary" id="installNow">Install OG Games</button></div>':''}`);
 if($('#installNow'))$('#installNow').onclick=async()=>{await pendingInstall.prompt();pendingInstall=null;close()};
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();pendingInstall=e});
const og='https://signup.orendrix.com/network/';
function creator(scroll=true){
 const hub=$('#hub');
 document.title='Creator hub — OG Games';
 $('#shop').hidden=true;hub.hidden=false;
 if(scroll){window.scrollTo(0,0);query.value=genre.value=''}
 const examples=games.filter(remixable);
 hub.innerHTML=`
 <div class="intro"><div class="introCopy"><div class="eyebrow"><i></i>Creator hub</div>
 <h2>Make a game<br>of your <em>own.</em></h2>
 <p>Start with a working game or bring your own HTML. Edit and play in your browser, free and without an account.</p>
 <div class="actions"><a href="/studio/" class="btn primary">${icon('code')}Open Studio</a><a href="#submit" class="btn glass">Submit a game</a></div></div>
 <div class="introArt" aria-hidden="true"><div class="designStack">${['tidebreak','driftwing','coil-garden'].map(k=>'<img alt="" src="/assets/cover-'+k+'.webp">').join('')}</div></div></div>
 <div class="buildPlatform">${icon('fork')}<div><h2>Build OG Games with us</h2><p>Improve five games and publish one of your own to contribute to the platform.</p></div><a class="btn" href="#platform">Check credits ${icon('right')}</a></div>
 <div class="sectionHead"><div><h2>Pick a game to remix</h2><p>You’ll get your own local copy. The public game stays intact.</p></div>
 <label class="hubSearch">${icon('search')}<input type="search" autocomplete="off" placeholder="Find a starter" aria-label="Find a starter" id="templateQuery"></label></div>
 <div class="templates">${examples.map(g=>`<a href="/studio/#remix/${g.id}"><img src="${esc(g.image)}" alt="" loading="lazy"><span>${esc(g.title)}<small>${g.id==='star-skipper'?'No-code controls':esc(g.genre)+' · HTML'}</small></span>${icon('right')}</a>`).join('')}</div>
 <button class="btn" id="moreTemplates">Show more starters</button>
 <p id="none" hidden>No matching starter. <a href="/studio/">Open Studio</a> to import HTML.</p>
 <div class="hubFoot">
 <div><h2>Connect your tools</h2><p>${anchor(og+'auth/build/create','Create an Orendrix account')} or ${anchor(og+'auth/build/signin','sign in')} to connect your own services.</p>
 ${row(og+'open/github','github','GitHub','Connect a repository you own or fork.')}
 ${row(og+'open/hosting','cloud','Cloudflare','Set up hosting for your project.')}
 ${row(og+'open/ai','spark','Your AI','Choose an assistant in Orendrix.')}
 ${row(og+'open/build','code','Workspace','Review your connected project.')}</div>
 <div><h2>Get your game listed</h2><ol><li><strong>Test a complete round</strong>Check touch, keyboard, sound and restart in Studio’s preview, then test on your phone.</li>
 <li><strong>Publish the source</strong>Give your game a public GitHub repository. Keep the license and name everyone who contributed.</li>
 <li><strong>Share a free play link</strong>Host the game on its own site. Send the play link and source for review.</li></ol>
 <a class="btn primary" href="#submit">Submit a game ${icon('right')}</a> <a class="guideLink" href="${base}/CONTRIBUTING.md" ${external}>Contributor guide ↗</a></div>
 </div>`;
 function anchor(u,t){return '<a href="'+u+'" '+external+'>'+t+'</a>'}
 const filter=$('#templateQuery');
 let limit=9;
 filter.oninput=()=>{limit=9;draw()};
 $('#moreTemplates').onclick=()=>{limit+=18;draw()};
 draw();
 function draw(){
  let count=0;
  hub.querySelectorAll('.templates a').forEach(a=>{
   const hit=a.textContent.toLowerCase().includes(filter.value.trim().toLowerCase());
   a.hidden=!hit||count>=limit;
   if(hit)count++;
  });
  $('#none').hidden=count>0;
  $('#moreTemplates').hidden=count<=limit;
  $('#moreTemplates').textContent='More starters · '+Math.max(0,count-limit)+' left';
 };
}

function platform(){
 show(title('Contribute to OG Games','Build the platform','Everyone can play, publish and improve games. To work on the store, player tools or Studio, earn both credits below.')+`
 <div class="qualify">
 <a href="#remix"><b>05</b><span>Games improved<small>Get a meaningful change accepted in five different games by other creators.</small></span>${icon('right')}</a>
 <a href="#submit"><b>01</b><span>Your own game<small>Publish a free, playable game in the library. A reviewer tests it and confirms your creator credit.</small></span>${icon('right')}</a></div>
 <form id="lookup"><label for="handle">Check public credits</label><div class="handle"><input required type="text" id="handle" placeholder="GitHub username" maxlength="40" autocapitalize="none" autocomplete="off" spellcheck="false"><button class="btn primary">Check</button></div></form>
 <div id="record" role="status" aria-live="polite"></div>
 <p class="fine">This lookup stays on your device. GitHub identifies the author on each pull request. Maintainers review all changes before release.</p>
 ${row(repo+'/issues/new?title='+encodeURIComponent('[OG Games] Review my game credits')+'&body='+encodeURIComponent('My game on OG Games and its source link\n\nMy accepted improvements (one game link and merged pull request per line)\n\nWhat changed and how I tested it\n'), 'people','Request credit review','Share public proof of your work on GitHub.')}
 ${row(repo,'github','Explore platform source','Store, Creator Studio and player services')}
 ${row(base+'/CONTRIBUTING.md','code','How to contribute')}`);
 const form=$('#lookup'),out=$('#record');
 form.onsubmit=async e=>{
  e.preventDefault();
  const handle=$('#handle').value.trim().replace(/^@/,'').toLowerCase();
  if(!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/.test(handle)){out.textContent='Enter a GitHub username without the URL.';return}
  out.textContent='Checking reviewed credits…';
  try{
   const response=await fetch('/studio/credits.json',{cache:'no-cache'});
   if(!response.ok||!['ready','saved'].includes(catalog))throw Error();
   const ledger=await response.json();
   const ids=new Set(ledger.filter(x=>x.reviewed&&x.login.toLowerCase()===handle).map(x=>x.githubId));
   if(ids.size>1)throw Error();
   const {edits,titles,eligible}=progress([...ids][0],ledger,games);
   const list=[...titles,...edits].map(x=>games.find(g=>g.id===x.game));
   out.innerHTML=`<h3>@${esc(handle)} · ${eligible?'Ready for platform review':list.length?'In progress':'No reviewed credits yet'}</h3>
   <div class="tally"><span>Games improved <b>${edits.length} / 5</b></span><span>Published <b>${titles.length} / 1</b></span></div>
   ${list.map(g=>'<a class="creditTitle" href="#game/'+g.id+'">'+esc(g.title)+' ↗</a>').join('')}
   ${eligible?row(repo+'/compare','fork','Propose a platform change'):''}`;
  }catch{out.textContent='Credits are unavailable. Check your connection or request a review.'}
 };
}

function community(){
 show(title('Community','Build together','Suggest a level, test a release or fix a bug. To contribute code, fork the game and send a pull request to its original project.')+
 row('#collection/community','people','OG Community','Explore games by independent creators.')+
 row('#submit','plus','Submit a game','Free, playable browser games with public source.')+
 row('#platform','fork','Build the platform','Check your game credits and explore the code.')+
 row('#creator','code','Creator tools','Edit locally or connect your developer accounts.')+
 row(repo+'/blob/og-games/og-games/CONTRIBUTING.md','github','Contributor guide','How reviews, publishing and credits work.')+
 games.map(g=>row(g.source,standalone(g)?'code':'github',esc(g.title),esc(g.creator))).join('')+
 (reddit?row(reddit,'people','OG Games on Reddit','r/OrendrixGames'):''));
}
let reddit='';
$('#donate').onclick=()=>{location.hash='donate'};
function donate(){
 show(title('Optional tip','Support OG Games','Enjoyed a game? Leave a one-time tip for the free games provided by Orendrix Group LLC. Pick your amount on Stripe.')+
 `<div class="actions"><a class="btn primary" href="https://buy.stripe.com/dRm8wPayc85F989eOzeUU0b" ${external}>Continue to Stripe ${icon('external')}</a></div>
 <p class="fine">Payments go to Orendrix Group LLC. This is a tip, not a charitable contribution or a payment to individual contributors. All games stay free.</p>`);
}

function submit(){
 show(title('Creator tools','Submit a game','Send a playable build for review. The last step opens a public GitHub issue. Leave out private details and keys.')+
 `<form id="submission">
 <label>Game title<input name="title" required maxlength="55"></label>
 <label>Creator or studio<input name="creator" maxlength="64" required></label>
 <label>Collaborators and asset credits<input name="collaborators" placeholder="Names and roles, if applicable" maxlength="300"></label>
 <label>Play URL<input name="play" type="url" required placeholder="https://your-game.pages.dev" maxlength="320"></label>
 <label>Public GitHub repository<input name="source" type="url" required placeholder="https://github.com/owner/game" maxlength="160"></label>
 <label>License<select name="license" required><option value="">Choose a license</option>${licenses.map(l=>'<option>'+l+'</option>').join('')}</select></label>
 <p class="fine">For another open-source license, <a href="${repo}/issues/new?title=%5BOG%20Games%5D%20License%20review" ${external}>request review</a>.</p>
 <label>Genre<input name="genre" placeholder="Arcade, Puzzle, Racing…" required maxlength="24"></label>
 <label>Mode<select name="players"><option>Single player</option><option>Multiplayer</option><option>Local co-op</option><option>Local multiplayer</option></select></label>
 <label>About the game<input name="desc" required placeholder="What does the player do?" maxlength="180"></label>
 <label>Controls<input name="controls" required placeholder="How to move, jump or restart" maxlength="300"></label>
 <label>Cover image (optional)<input name="image" type="url" maxlength="335" placeholder="https://raw.githubusercontent.com/…"></label>
 <label><input type="checkbox" name="mature"> Contains mature content (18+)</label>
 <label><input type="checkbox" required> Free to play, open source and properly credited</label>
 <p class="error" role="alert"></p>
 <button class="btn primary">Prepare listing ${icon('right')}</button></form><div id="proposal" hidden></div>`);
 const form=$('#submission');
 form.onsubmit=e=>{
  e.preventDefault();const x=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
  x.mature=!!x.mature;x.id=x.title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  x.source=x.source.replace(/\/$/,'').replace(/\.git$/,'');
  const msg=(standalone(x)&&"Submit your public GitHub repository.")||validate(x)||(games.some(g=>g.id===x.id||g.source===x.source)?'This title or repository is already listed. Open a change request on its GitHub page instead.':'');
  if(msg){$('#submission .error').textContent=msg;return}
  const json=JSON.stringify(x,null,2),url=new URL(repo+'/issues/new');
  url.searchParams.set('title','[OG Games] '+x.title);url.searchParams.set('body','Please review this free, open-source game for the catalog.\n\n~~~json\n'+json.replaceAll('~','\\u007e').replaceAll('@','\\u0040')+'\n~~~');
  form.hidden=true;const out=$('#proposal');out.hidden=false;dialog.scrollTop=0;
  out.innerHTML=`<h3>${esc(x.title)} · ${esc(x.creator)}</h3><p>${esc(x.desc)}</p><p>${esc(x.genre)} · ${esc(x.license)} · ${esc(x.players)}</p>
  <div class="actions"><a class="btn primary" href="${esc(url.href)}" ${external}>${icon('github')}Continue on GitHub</a><button class="btn" id="revise">Edit</button></div>
  <p>Review and create the issue on GitHub to submit. Approved listings go live after a maintainer merges them.</p>
  <h3>Prefer a pull request?</h3><p>Copy your entry into the array in <a href="${repo}/edit/og-games/og-games/community.json" ${external}>community.json</a>. Target the og-games branch.</p><textarea readonly rows="5" aria-label="Catalog entry">${esc(json)}</textarea>`;
  $('#revise').onclick=()=>{out.hidden=true;form.hidden=false};out.querySelector('textarea').onclick=e=>e.target.select();
 };
}
function formAction(sel,fn){
 const form=$(sel);
 form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('button');button.disabled=true;
 try{await fn(new FormData(form))}catch(e){form.querySelector('.error').textContent=e.message||'Please try again.'}finally{button.disabled=false}};
}
async function profile(){
 await session;if(location.hash!=='#profile')return;
 if(me){
 show(title('Player profile',esc(me.name),'Your saved games sync across devices. Scores and game progress stay with each game.')+
 `<div class="actions"><a class="btn primary" href="#saved">Saved games (${saved.size})</a><button class="btn" id="out">Sign out</button></div>
 ${row('#creator','code','Create or contribute','Manage projects through Orendrix.')}
 <p class="fine">Sessions last 30 days. Keep your player key to sign in again.</p>
 <details><summary>Delete profile</summary><p>This permanently removes the profile and its saved list from all devices.</p><button id="delete" class="btn">Delete permanently</button></details><p class="error"></p>`);
 for(const [id,op] of [['out','logout'],['delete','delete']])$('#'+id).onclick=async()=>{
  try{await api(op,{});sync(null);close();toast(op==='logout'?'Signed out':'Profile deleted')}catch(e){$('#content .error').textContent=e.message}
 };return;
 }
 show(title('Player profile','Save across devices','Choose a private nickname. You’ll get a player key to sign in again. No email needed.')+
 `<form id="join"><label>Nickname<input name="name" required maxlength="32" placeholder="Your player name" autocomplete="nickname"></label><p role="alert" class="error"></p><button class="btn primary">Create free profile</button></form>
 <h3>Already have a player key?</h3><form id="restore"><label>Player key<input name="key" type="password" placeholder="OG-…" required maxlength="64" autocomplete="current-password"></label><p role="alert" class="error"></p><button class="btn">Sign in</button></form>
 ${row('#creator','code','Creator sign-in','Connect GitHub, Cloudflare or your AI in Orendrix.')}`);
 formAction('#join',async fd=>{
 const {key,...profile}=await api('profile',{name:fd.get('name'),saved:[...saved]});
 guest=[];write('saved','[]');sync(profile);
 show(title('Profile created','Save your player key','Keep this in a password manager. It’s shown only once and gives access to your saved list. You’ll need it again in 30 days.')+
 `<code>${esc(key)}</code><div class="actions"><button id="copy" class="btn primary">Copy key</button><a href="#saved" class="btn">Done</a></div>`);
 $('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(key);$('#copy').textContent='Copied'}catch{$('#copy').textContent='Select the key above'}};
 });
 formAction('#restore',async fd=>{sync(await api('login',{key:fd.get('key')}));close();toast('Signed in')});
}
function privacy(){
 show(title('OG Games','Privacy','Play without signing up. Recent games, guest bookmarks, layout choices and game drafts stay in this browser.')+
 '<h3>Player profiles</h3><p>Optional profiles store a nickname, game bookmarks and hashed sign-in keys on Cloudflare. Sign-in uses a 30-day cookie. Delete your profile at any time in the profile menu. Games manage their own data and progress.</p><h3>Other services</h3><p>Creator connections use a separate Orendrix account. Optional direct pushes send a short-lived token from your browser to GitHub only. GitHub submissions are public. Stripe processes optional tips. Game links open their own sites, where the developer’s terms apply. The store uses Cloudflare hosting and operational logs.</p><p><a href="mailto:contact@tituspaine.com">Contact the maintainer</a></p>');
}
function route(restoring=false){
 const [tab,id]=location.hash.slice(1).split('/'),g=games.find(g=>g.id===id);
 if(tab==='game'&&g)details(g);
 else if(tab==='game'&&catalog!=='loading')show(title('Catalog','Game unavailable','This link may be out of date. Browse the current catalog to find another game.')+row('#discover','left','Browse games'));
 else if(tab==='install')install(g);
 else if(tab==='profile')profile();
 else if(tab==='community')community();
 else if(tab==='creator'){if(dialog.open)dialog.close();creator(!restoring)}
 else if(tab==='platform')platform();
 else if(tab==='privacy')privacy();
 else if(tab==='submit')submit();
 else if(tab==='donate')donate();
 else{
 if(dialog.open)dialog.close();
 $('#hub').hidden=true;$('#shop').hidden=false;
 activeTab=['saved','new','remix'].includes(tab)?tab:'discover';
 collection=tab==='collection'&&isCollection(id)?id:'';
 document.title=collection?collections[collection]+' — OG Games':'OG Games — Free, open-source browser games';
 if(!restoring){
  if(['saved','discover','new','remix'].includes(tab))query.value=genre.value='';
  if(collection||['saved','discover','new','remix'].includes(tab))window.scrollTo(0,0);
 }
 render();
 }
 document.querySelectorAll('nav a').forEach(a=>{if(a.hash==='#'+(['community','creator'].includes(tab)?tab:activeTab==='saved'?'saved':'discover'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
}
dialog.addEventListener('close',()=>{if(!dialog.open)$('#content').replaceChildren()});
window.onhashchange=()=>route();
async function loadCatalog(){
 catalog='loading';render();
 try{
  const response=await fetch('/community.json?release=98f4bf018b5c0b03');
  if(!response.ok||response.headers.get('X-OG-Catalog')==='fallback')throw Error();
  const list=await response.json();
  if(!Array.isArray(list))throw Error();
  const entries=approved(list,builtins);games=[...entries.filter(g=>freshGames.has(g.id)),...builtins,...entries.filter(g=>!freshGames.has(g.id))];
  catalog=response.headers.get('X-OG-Catalog')==='saved'?'saved':'ready';filters();
  const lead=games.find(g=>g.id==='twin-tides'&&g.source==='https://github.com/tituspaine/og-twin-tides'&&remixable(g));
  if(lead&&!featured.includes(lead)){
   const fresh=featured.length===3;
   featured[3]={...lead,hero:lead.image};drawDots();feature(fresh&&!slide?3:slide);
  }
  if(!$('#hub').hidden)creator(false);
 }catch{catalog='offline'}
 render();
 if((location.hash.startsWith('#game/')&&!dialog.open)||location.hash==='#community'||location.hash.startsWith('#install/'))route();
}
$('#retry').onclick=loadCatalog;
filters();route();loadCatalog();
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
