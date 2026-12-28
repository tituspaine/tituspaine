import {player} from './player.mjs';
// Refresh the branch cache when shipping a catalog change with the Worker.
// Routine catalog-only merges still flow through the branch URL.
const config='https://raw.githubusercontent.com/tituspaine/tituspaine/og-games/og-games/community.json?release=07be5045cb80682a';
const starScript="'sha256-4nAOcHwd6/asp65Bc9sf8KKyltE1Jyo4MXIrf1Sm+fw='";
const common="default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; connect-src 'self'; ";
async function catalog(){
 try{
  const r=await fetch(config,{cf:{cacheEverything:true,cacheTtl:90},signal:AbortSignal.timeout(3500)});
  if(!r.ok||Number(r.headers.get('content-length'))>512000)throw Error();
  const body=await r.text();
  if(body.length>512000||!Array.isArray(JSON.parse(body)))throw Error();
  return Response.json(JSON.parse(body),{headers:{'Cache-Control':'public, max-age=0, must-revalidate','X-Content-Type-Options':'nosniff','X-OG-Catalog':'github'}});
 }catch{return Response.json([],{headers:{'Cache-Control':'no-store','X-OG-Catalog':'fallback'}})}
}
export default {
 async fetch(request,env){
  const u=new URL(request.url),p=u.pathname;
  const release=p.match(/^\/api\/releases\/(wildroot|relic|twin-tides|cinderline|orbit-salvage|honeyfield|switchyard|glassworks|harbor-kitchen|summit-siege|deep-drill|cloudcap)$/);
  if(release){
    if(request.method!=='GET')return new Response(null,{status:405});
    try{
      const upstream=await fetch('https://og-'+release[1]+'.tituspainework.workers.dev/source/index.html',
        {redirect:'error',signal:AbortSignal.timeout(8000)});
      if(!upstream.ok||!upstream.headers.get('Content-Type')?.startsWith('text/plain'))throw Error();
      const html=await upstream.text();
      if(html.length>1000000||!html.startsWith('<!doctype html>'))throw Error();
      return new Response(html,{headers:{'Content-Type':'text/plain;charset=utf-8','Content-Security-Policy':"default-src 'none'; sandbox",'X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=180'}});
    }catch{return new Response('Unavailable',{status:503})}
  }
  if(p.startsWith('/api/'))return player(request,env);
  if(!['HEAD','GET'].includes(request.method))return new Response(null,{status:405});
  if(p==='/community.json')return catalog();
  if(['/studio','/star-skipper'].includes(p))return Response.redirect(u.origin+p+'/',308);
  if(!/^\/[a-zA-Z0-9.\-\/]*$/.test(p)||p.includes('//'))return new Response('Not found',{status:404});
  const original=p.endsWith('/')?p+'index.html':p;
  const asset=await env.ASSETS.fetch(new Request(u.origin+original,{method:request.method}));
  const response=new Response(asset.body,asset),h=response.headers;
  h.set('X-Content-Type-Options','nosniff');
  h.set('Referrer-Policy','no-referrer');
  h.set('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=()');
  h.set('Cache-Control',p.startsWith('/assets/')?'public, max-age=86400':'no-cache');
  h.set('X-Frame-Options','DENY');
  let policy=common+"script-src 'self'; style-src 'self'; frame-src 'self'; img-src 'self' data: https://raw.githubusercontent.com";
  if(original==='/studio/preview.html'){
    h.delete('X-Frame-Options');
    policy="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; img-src data: blob:; media-src data: blob:; font-src data:; frame-ancestors 'self'; sandbox allow-scripts";
  }else if(original==='/star-skipper/index.html'){
    policy=common+"script-src "+starScript+"; worker-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:";
  }
  if(original==='/studio/index.html')policy=policy.replace("connect-src 'self';","connect-src 'self' https://api.github.com;");
  h.set('Content-Security-Policy',policy);
  return response;
 }
};
