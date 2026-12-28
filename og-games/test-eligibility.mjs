import {test} from 'node:test';
import assert from 'node:assert/strict';
import {progress,classify} from './studio/eligibility.js';
import {assess} from './check-platform.mjs';
const games=Array.from({length:6},(_,i)=>({id:'g'+i,source:'https://github.com/game/repo'+i,play:'https://game.example/'+i}));
const credits=games.map(({id:game,source,play},i)=>({game,source,login:'player',reviewed:true,githubId:82,...(i?{type:'improvement',pull:i,merged:true}:{type:'publication',creator:true,playtested:true,play})}));
const edit=[{filename:'store.js'}],pr={user:{id:82},changed_files:1};
test('both milestones are required and repeated contributions count once',()=>{
 assert.ok(progress(82,credits,games).eligible);
 for(const c of [credits.slice(1),credits.slice(0,5).concat(credits[1]),[...credits.slice(1),{...credits[0],playtested:false}],[...credits.slice(1),{...credits[0],play:'https://new.example'}],[...credits.slice(0,5),{...credits[5],reviewed:false}],[...credits.slice(0,5),{...credits[5],merged:false}]])assert.ok(!progress(82,c,games).eligible);
 assert.ok(!progress(82,credits,games.slice(1)).eligible);
 assert.ok(!progress(6,credits,games).eligible);
 assert.ok(!progress(82,[...credits.slice(0,5),{...credits[5],game:'g0',source:games[0].source}],games).eligible);
});
test('scope covers mixed changes and file renames',()=>{
 assert.equal(classify([{filename:'community.json'}],1),'games');
 assert.equal(classify([{filename:'star-skipper/index.html'}],1),'games');
 assert.equal(classify([{filename:'community.json',previous_filename:'worker.mjs'}],1),'platform');
 assert.equal(classify([{filename:'community.json'},...edit],2),'platform');
 assert.equal(classify([{filename:'community.json'}],2),'platform');
 assert.equal(classify([{filename:'studio/credits.json'}],1),'maintainer');
});
test('PR author must also own five confirmed merged improvements',async()=>{
 const proof=async repo=>({user:{id:82},merged:true,base:{repo:{full_name:repo}}});
 assert.equal(await assess(pr,edit,credits,games,1,proof),'qualified');
 assert.equal(await assess(pr,edit,credits,games,1,async repo=>({...await proof(repo),user:{id:81}})),'ineligible');
 assert.equal(await assess(pr,edit,credits,games,1,async repo=>({...await proof(repo),merged:false})),'ineligible');
 assert.equal(await assess(pr,edit,[],games,1,proof),'ineligible');
 assert.equal(await assess(pr,edit,[],games,82,proof),'owner');
 assert.equal(await assess(pr,[{filename:'studio/credits.json'}],credits,games,1,proof),'reserved');
});
