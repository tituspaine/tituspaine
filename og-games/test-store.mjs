import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {approved,validate,collections,isCollection,matching} from './listing.js';
import worker from './worker.mjs';
const sample={id:'asteroid-test',source:'https://github.com/test/project',play:'https://demo.pages.dev/',title:'Example',genre:'Arcade',creator:'A',collaborators:'B',players:'Single player',license:'MIT',controls:'Tap',desc:'Simple',mature:false};
test('validates every approved listing and retains the bundled games',()=>{
 const arr=JSON.parse(readFileSync(new URL('./community.json',import.meta.url)));
 const base=['biker-lite','cow-mobile','star-skipper'].map(id=>({id}));
 assert.ok(Array.isArray(arr));for(const game of arr)assert.equal(validate(game),'');
 assert.equal(approved(arr,base).length,arr.length);
 assert.equal(approved([sample,sample],base).length,1);
 assert.equal(approved([sample],[sample]).length,0);
});
test('rejects invalid licenses, script schemes, untrusted artwork and same-origin hosting',()=>{
 for(const [field,value] of [['play','javascript:alert(1)'],['play','https://oggames.orendrix.com/x'],['image','data:text/html,bad'],['license','Proprietary'],['source','https://github.com.attacker.example/a/b'],['id','"'],['creator','']])assert.ok(validate({...sample,[field]:value}));
});
test('allows only dedicated local WebP covers or existing raw GitHub image URLs',()=>{
 for(const image of ['/assets/cover-a-game-1.webp','https://raw.githubusercontent.com/person/repo/main/img.png'])assert.equal(approved([{...sample,image}],[])[0].image,image);
 for(const image of ['/assets/cover-.webp','/assets/cover-bad.svg','/assets/cover-../elsewhere.webp','//assets/cover-a.webp','/assets/cover-a.webp?x','/assets/cover-a%2fescape.webp','/assets/icon.webp','/assets/cover-a.webp#x'])assert.ok(validate({...sample,image}));
});
test('collection links stay stable and imported games default to the community',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 assert.deepEqual(Object.keys(collections),['originals','classics','reimagined','community']);
 assert.equal(approved([sample],[])[0].collection,'community');
 for(const [collection,label] of Object.entries(collections)){
  assert.ok(html.includes('href="#collection/'+collection+'" data-collection="'+collection+'"'));
  assert.ok(html.includes('>'+label+'<'));
  assert.equal(approved([{...sample,collection}],[])[0].collection,collection);
 }
 for(const collection of [0,null,{},['originals'],'__proto__','constructor','Originals','unknown','<script>']){
  assert.equal(isCollection(collection),false);
  assert.equal(approved([{...sample,collection}],[]).length,0);
 }
});
test('collections, genre, search and saved filters compose without dropping source or credits',()=>{
 const games=approved([sample,{...sample,id:'b',collection:'classics'}, {...sample,id:'c',collection:'classics',genre:'Puzzle'}],[]);
 const results=filters=>matching(games,filters).map(g=>g.id);
 assert.deepEqual(results({collection:'community'}),['asteroid-test']);
 assert.deepEqual(results({collection:'classics'}),['b','c']);
 assert.deepEqual(results({query:'OG CLASSICS',genre:'Puzzle'}),['c']);
 assert.deepEqual(results({collection:'classics',saved:new Set(['b']),query:'example'}),['b']);
 assert.deepEqual(results({collection:'originals'}),[]);
 assert.deepEqual(results({collection:'reimagined'}),[]);
 assert.equal(games[1].source,sample.source);
 assert.equal(games[1].collaborators,sample.collaborators);
});
const url='https://oggames.orendrix.com';
const env={ASSETS:{fetch:async r=>new Response(new URL(r.url).pathname)}};
test('starter hash matches the game and preview is isolated',async()=>{
 const game=readFileSync(new URL('./star-skipper/index.html',import.meta.url),'utf8');
 const hash=createHash('sha256').update(game.split('<script>')[1].split('</script>')[0]).digest('base64');
 const get=p=>worker.fetch(new Request(url+p),env);
 const starter=await get('/star-skipper/');
 assert.ok(starter.headers.get('content-security-policy').includes('sha256-'+hash));
 assert.equal(await starter.text(),'/star-skipper/index.html');
 const preview=await get('/studio/preview.html');
 assert.ok(preview.headers.get('content-security-policy').includes('sandbox allow-scripts'));
 assert.equal(preview.headers.get('x-frame-options'),null);
 const home=await get('/');
 assert.equal(await home.text(),'/index.html');
 assert.ok(!home.headers.get('content-security-policy').includes('unsafe-inline'));
});

import {plan,create} from './new-game.mjs';
test('new games get a standalone public repository and never push the storefront',()=>{
 const spec=plan('High Tide!');
 assert.equal(spec.repo,'tituspaine/og-high-tide');
 assert.throws(()=>plan(' ! '));
 assert.deepEqual(spec.args.slice(0,7),['repo','create',spec.repo,'--public','--add-readme','--license','apache-2.0']);
 assert.ok(!spec.args.includes('--source')&&!spec.args.includes('--push'));
 let calls=0;
 assert.throws(()=>create('High Tide',()=>{calls++;return 'other'}));
 assert.equal(calls,1);
 const responses=['tituspaine','',JSON.stringify({html_url:spec.url,private:false,fork:false})];
 assert.equal(create('High Tide',()=>responses.shift()),spec.url);
 assert.equal(responses.length,0);
});

test('source bundles are restricted to each exact OG release',async()=>{
 const x={...sample,id:'relic',play:'https://og-relic.tituspainework.workers.dev/'};
 x.source=x.play+'source/';
 assert.equal(validate(x),'');
 for(const override of [{id:'other'},{play:'https://other.host/'},{source:x.play+'source/?target=x'}])assert.ok(validate({...x,...override}));
 const w=await worker.fetch(new Request('https://oggames.orendrix.com/api/releases/relic',{method:'POST'}),{});
 assert.equal(w.status,405);
});

test('each OG release has a real cover and a scoped remix path',async()=>{
 const data=JSON.parse(readFileSync(new URL('./community.json',import.meta.url)));
 const studio=readFileSync(new URL('./studio/studio.js',import.meta.url),'utf8');
 const paths=new Set();
 for(const g of data.filter(x=>x.creator==='OG Games')){
  assert.equal(g.play,'https://og-'+g.id+'.tituspainework.workers.dev/');
  assert.ok(!paths.has(g.play)); paths.add(g.play);
  const cover=readFileSync(new URL('.'+g.image,import.meta.url));
  assert.equal(cover.toString('ascii',8,12),'WEBP');
  assert.ok(studio.includes("'"+g.id+"'")||studio.includes('"'+g.id+'"'));
  assert.ok(g.source==='https://github.com/tituspaine/og-'+g.id||g.source===g.play+'source/');
  if(g.source===g.play+'source/'){
    const res=await worker.fetch(new Request('https://oggames.orendrix.com/api/releases/'+g.id,{method:'POST'}),{});
    assert.equal(res.status,405);
  }
 }
});

test('catalog can survive a failed upstream while honoring newer edits',async()=>{
 const old=globalThis.fetch,url='https://oggames.orendrix.com/community.json';
 const local=JSON.parse(readFileSync(new URL('./community.json',import.meta.url)));
 const env={ASSETS:{fetch:async req=>{assert.equal(req.url,url);return Response.json(local)}}};
 try{
  globalThis.fetch=async()=>new Response('',{status:503});
  const release=await worker.fetch(new Request(url+'?release=latest'),env);
  assert.equal(release.headers.get('X-OG-Catalog'),'release');
  assert.deepEqual(await release.json(),local);
  globalThis.fetch=async()=>Response.json([sample]);
  const edited=await worker.fetch(new Request(url),env);
  assert.deepEqual(await edited.json(),[sample]);
 }finally{globalThis.fetch=old}
});

test('catalog release queries agree across the app, editor and offline cache',()=>{
 const version=readFileSync(new URL('./worker.mjs',import.meta.url),'utf8').match(/release=([a-f0-9]{16})/)[1];
 for(const f of ['worker.mjs','store.js','sw.js','studio/studio.js']){
  const file=readFileSync(new URL('./'+f,import.meta.url),'utf8');
  assert.ok(file.includes('?release='+version),'Refresh the release query in '+f);
 }
});
