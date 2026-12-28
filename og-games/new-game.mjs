// Maintainer tool. Preview by default. Run with --create to make a public repository.
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

export function plan(title) {
  title=String(title??'').trim();
  if(!title || title.length>80 || /[\u0000-\u001f]/.test(title))throw Error('Provide one game title under 81 characters.');
  const slug=title.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  if(!slug)throw Error('Include at least one Latin letter or number in the repository title.');
  const repo='tituspaine/og-'+slug;
  return {repo,url:'https://github.com/'+repo,args:['repo','create',repo,'--public','--add-readme','--license','apache-2.0','--description',title+' | Free, open-source browser game for OG Games']};
}

export function create(title,run=(...args)=>execFileSync('gh',args,{encoding:'utf8',timeout:45000}).trim()){
  const {repo,url,args}=plan(title);
  const login=run('api','--hostname','github.com','user','--jq','.login');
  if(login.toLowerCase()!=='tituspaine')throw Error('Select the tituspaine GitHub account first.');
  // Creation fails on collision. Never upload an existing checkout or change a namesake.
  run(...args);
  const r=JSON.parse(run('api','--hostname','github.com','repos/'+repo));
  if(r.html_url?.toLowerCase()!==url || r.private!==false || r.fork!==false)throw Error('Check the new repository on GitHub before continuing.');
  return r.html_url;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const [title,mode,...rest]=process.argv.slice(2);
  if(!title||title.startsWith('-')||rest.length||(mode&&mode!=='--create'))throw Error('Usage: node new-game.mjs "Game Title" [--create]');
  if(mode==='--create'){
    process.env.GH_HOST='github.com';
    console.log(create(title));
  }else console.log('Preview only. Public Apache-2.0 repository at '+plan(title).url);
}
