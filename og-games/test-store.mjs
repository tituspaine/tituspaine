import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {approved,validate} from './listing.js';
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
