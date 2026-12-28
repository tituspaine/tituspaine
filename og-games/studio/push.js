// Direct browser-to-GitHub upload. No credential is sent to the store or saved.
const element=id=>document.getElementById(id);
const repoField=element('targetRepo'), tokenField=element('githubKey'), modal=element('upload');
const status=element('pushStatus'),send=element('pushBranch'),review=element('review');
function clear(){tokenField.value='';}
modal.addEventListener('close',clear);
window.addEventListener('pagehide',clear);
function update(){
 review.hidden=true;status.textContent='';clear();
 const repo=repoField.value.trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'').replace(/\.git$/i,'');
 const ok=/^[a-z\d][a-z\d-]{0,38}\/[a-z\d_-][a-z\d._-]{0,99}$/i.test(repo);
 element('target').textContent=ok?'Create a review branch with index.html in '+repo+'.':'Enter owner/repository to continue.';
 send.disabled=!ok;return ok?repo:'';
}
repoField.addEventListener('input',update);
element('direct').onclick=()=>{
 if(tokenField.disabled)return;
 element('stop').click();
 element('guide').close();
 repoField.value=element('repo').value;
 update();modal.showModal();
};
function encoded(content){
 const bytes=new TextEncoder().encode(content);
 if(bytes.length>1500000)throw Error('Download larger files and upload them through GitHub.');
 let s='';
 for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(s);
}
send.onclick=async()=>{
 const token=tokenField.value.trim(), repo=update(), source=element('html').value;
 if(!repo)return;
 if(!source.trim()){status.textContent='Open a game before pushing.';return}
 if(!/^github_pat_[A-Za-z0-9_]{16,}$/.test(token)){status.textContent='Use a fine-grained token limited to this repository.';return}
 if(source.includes(token)||/github_pat_[a-zA-Z0-9_]{16,}/.test(source)){status.textContent='Remove all keys from the game before publishing.';return}
 const api=async(path,method='GET',payload=null,missing=false)=>{
  const res=await fetch('https://api.github.com/repos/'+repo+path,{
   method,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',
   headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,...(payload?{'Content-Type':'application/json'}:{})},
   body:payload?JSON.stringify(payload):undefined,signal:AbortSignal.timeout(20000)
  });
  if(missing&&res.status===404)return null;
  if(!res.ok)throw Error(({401:'Check your fine-grained token and expiry.',403:'Check Contents write access and branch rules.',404:'Check the repository name and token access. Initialize the repository with a README and license first.',409:'Initialize your repository with a README and license or refresh stale changes.',422:'GitHub declined this change. Check branch rules and permissions.'})[res.status]||'GitHub could not accept the request. Check the repository before retrying.');
  return res.json();
 };
 let branch='',made=false;
 send.disabled=repoField.disabled=tokenField.disabled=true;
 status.textContent='Checking repository and license…';
 try{
  const content=encoded(source);
  const target=await api('');
  if(target.private||target.visibility!=='public'||target.archived||target.disabled||target.full_name.toLowerCase()!==repo.toLowerCase())throw Error('Choose an active public repository.');
  if(!target.license||!target.license.spdx_id||['NOASSERTION','NONE'].includes(target.license.spdx_id))throw Error('Add a recognized open-source license to the repository first.');
  if((source.includes('Star Skipper | Copyright 2026')||source.includes('OG remix of '))&&target.license.spdx_id!=='Apache-2.0')throw Error('Use the Apache 2.0 license for this OG remix in the guided flow.');
  const base=target.default_branch;
  if(!/^[A-Za-z0-9_.-]+$/.test(base))throw Error('For this project, use the GitHub website to propose changes.');
  const ref=await api('/git/ref/heads/'+encodeURIComponent(base));
  const sha=ref.object.sha;
  if(!/^[a-f0-9]{40}$/.test(sha))throw Error('Could not confirm the default branch.');
  const file=await api('/contents/index.html?ref='+sha,'GET',null,true);
  if(file&&file.type!=='file')throw Error('index.html is not a regular file.');
  if(file?.content?.replace(/\s/g,'')===content)throw Error('The current game already matches index.html.');
  branch='og-game-'+crypto.randomUUID().slice(0,12);
  status.textContent='Creating review branch…';
  await api('/git/refs','POST',{ref:'refs/heads/'+branch,sha});made=true;
  status.textContent='Uploading index.html to the review branch…';
  await api('/contents/index.html','PUT',{branch,content,message:'Propose browser game changes from OG Games Studio',...(file?{sha:file.sha}:{})});
  status.textContent='Pushed to '+branch+'. Review the diff on GitHub and open a pull request when ready.';
  review.href='https://github.com/'+repo+'/compare/'+encodeURIComponent(base)+'...'+branch+'?expand=1';review.hidden=false;
 }catch(e){status.textContent=(made?'Branch '+branch+' was created. Verify its contents before retrying. ':'')+(e.name==='Error'?e.message:'Check GitHub for any new branch or commit before retrying.')}
 finally{send.disabled=repoField.disabled=tokenField.disabled=false;clear()}
};
