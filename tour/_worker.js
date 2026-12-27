const pub={"kty":"EC","x":"Wxtq-KDI3P94m7LE3TKPpXbrtYrtrjNdVokWWwzo9Dc","y":"HW9XKvXugNJtxPMA1xD7UeZtyocZuk_HMoQ32mBEBLI","crv":"P-256"};
const ROOT='st:catalog:v1', host='tours.spacetwinz.com';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(data,status=200,extra={})=>Response.json(data,{status,headers:{...headers,...extra}});
const enc=new TextEncoder();
async function authorized(req,bytes){
 try{
 const t=req.headers.get('X-ST-Time');
 if(!/^\d{13}$/.test(t)||Math.abs(Date.now()-Number(t))>120000)return false;
 const key=await crypto.subtle.importKey('jwk',pub,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 const sig=Uint8Array.from(atob(req.headers.get('X-ST-Signature')),c=>c.charCodeAt(0));
 const sum=await crypto.subtle.digest('SHA-256',bytes);
 return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,sig,enc.encode(['SpaceTwinz-v1',new URL(req.url).pathname,t,btoa(String.fromCharCode(...new Uint8Array(sum)))].join('|')));
 }catch{return false}
}
const siteOrigin='https://'+host;
const sessionCookie='__Host-stSession';
const safeHeaders={...headers,'X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Cross-Origin-Opener-Policy':'same-origin-allow-popups'};
const randomID=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
function getCookie(req,name){
 const raw=(req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1);
 return /^[0-9a-f]{64}$/.test(raw)?raw:null;
}
const cookie=(name,v,age)=>name+'='+v+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+age;
async function session(req,db){
 if(new URL(req.url).origin!==siteOrigin)return false;
 const sid=getCookie(req,sessionCookie);
 if(!sid)return false;
 const row=await db.get(ROOT+':session:'+sid,'json');
 return !!row && row.expires>Date.now() && row.role==='admin';
}
async function login(db){
 const sid=randomID(),age=28800;
 await db.put(ROOT+':session:'+sid,JSON.stringify({role:'admin',expires:Date.now()+age*1000}),{expirationTtl:age});
 return json({ok:true},200,{'Set-Cookie':cookie(sessionCookie,sid,age)});
}
async function auth(req,db,path){
 if(!db||new URL(req.url).origin!==siteOrigin)return json({error:'Unavailable'},404);
 if(path==='/api/auth/session'&&req.method==='GET')return json({authenticated:await session(req,db)});
 if(req.method!=='POST'||req.headers.get('Origin')!==siteOrigin||req.headers.get('Content-Type')!=='application/json')return json({error:'Access denied'},403);
 if(path==='/api/auth/logout'){
 const sid=getCookie(req,sessionCookie);
 if(sid)await db.delete(ROOT+':session:'+sid);
 return json({ok:true},200,{'Set-Cookie':cookie(sessionCookie,'',0)});
 }
 if(Number(req.headers.get('Content-Length'))>16384)return json({error:'Request too large'},413);
 if(path==='/api/auth/key'){
 const bytes=await req.arrayBuffer();
 if(bytes.byteLength>16384||await db.get(activeKey)||!await authorized(req,bytes))return denied();
 return login(db);
 }
 try{return await authenticate(req,db,path)}catch{return json({error:'Sign-in unsuccessful. Please try again.'},403)}
}
const configKey=ROOT+':google:client',activeKey=ROOT+':google:active';

const denied=()=>json({error:'Use the authorised Space Twinz Google account.'},403);
function unpack(s){
 if(!/^[a-zA-Z0-9_-]+$/.test(s))throw Error('Invalid encoding');
 return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
}
const decodePart=s=>JSON.parse(new TextDecoder().decode(unpack(s)));
async function verifyGoogle(jwt,client,nonce,adminEmail){
 const parts=jwt.split('.');
 if(parts.length!==3)return null;
 const [head,payload,signature]=parts,h=decodePart(head);
 if(h.alg!=='RS256'||typeof h.kid!=='string'||h.crit)return null;
 const res=await fetch('https://www.googleapis.com/oauth2/v3/certs',{redirect:'error',cf:{cacheTtl:1800,cacheEverything:true}});
 if(!res.ok)return null;
 const jwk=(await res.json()).keys.find(k=>k.kid===h.kid&&k.kty==='RSA'&&k.use==='sig'&&k.alg==='RS256');
 if(!jwk)return null;
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,unpack(signature),enc.encode(head+'.'+payload)))return null;
 const c=decodePart(payload),now=Date.now()/1000;
 if(!['accounts.google.com','https://accounts.google.com'].includes(c.iss)||c.aud!==client||(c.azp&&c.azp!==client)||!nonce||c.nonce!==nonce)return null;
 if(!Number.isFinite(c.exp)||!Number.isFinite(c.iat)||now>=c.exp||c.iat>now+60||c.iat<now-600)return null;
 if(c.email_verified!==true||c.email?.toLowerCase()!==adminEmail||typeof c.sub!=='string'||!c.sub)return null;
 return c.sub;
}
async function authenticate(req,db,path){
 const {client,adminEmail}=await db.get(configKey,'json')||{};
 if(!client)return json({error:'Google sign-in is awaiting the web client ID.'},503);
 if(path==='/api/auth/challenge'){
 const nonce=randomID();
 return json({client,nonce},200,{'Set-Cookie':cookie('__Host-stNonce',nonce,600)});
 }
 if(path!=='/api/auth/google')return denied();
 const nonce=getCookie(req,'__Host-stNonce');
 if(!nonce)return denied();
 const {credential}=await req.json();
 const sub=await verifyGoogle(credential,client,nonce,adminEmail);
 if(!sub)return denied();
 const active=await db.get(activeKey);
 if(active&&active!==sub)return denied();
 const result=await login(db);
 if(!active)await db.put(activeKey,sub);
 result.headers.append('Set-Cookie',cookie('__Host-stNonce','',0));
 return result;
}
function keyPage(){return new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>Space Twinz · Sign in</title>
<style>@font-face{font-family:Outfit;src:url(/discover/outfit.ttf)}body{margin:0;background:#f4faf7;color:#00372d;font:16px Outfit,system-ui,sans-serif;display:grid;place-items:center;min-height:100svh}main{background:white;border-radius:28px;text-align:center;padding:44px 20px;width:min(390px,82vw);box-shadow:0 16px 68px #04332610}h1{font:32px Outfit,system-ui;margin:32px 0 14px}#google{display:flex;justify-content:center;margin:26px 0}p{color:#386158}a{color:#005c4d}img{max-width:80%}button{cursor:pointer;font:600 16px Outfit,system-ui,sans-serif;border:0;border-radius:30px;background:#003d35;color:white;padding:15px;width:100%;margin:6px 0}button.secondary{background:#e4f8f0;color:#003d35}button:disabled{opacity:.55}p{line-height:1.5}footer{margin-top:26px;font-size:14px}label{display:block;margin:10px;font-size:14px}small{display:block;margin:14px 0;color:#47645f}</style>
<main><img width="210" alt="Space Twinz" src="/discover/logo.webp"><h1>Control dashboard</h1><p role="status" id="msg">Sign in with your Space Twinz publishing key.</p>
<button id="saved" hidden>Sign in with saved key</button>
<button id="choose">Choose key file to sign in</button>
<input type="file" hidden id="file" accept=".json,application/json">
<label id="rememberRow"><input type="checkbox" id="remember"> Remember key on this private device</label>
<button class="secondary" hidden id="forget">Forget saved key</button>
<small>Use SpaceTwinz-Publisher.json. Your key stays on this device.</small>
<footer><a href="/discover/">View website</a></footer></main>
<script>
const $=id=>document.getElementById(id),encoder=new TextEncoder();
async function keyStorage(mode,key){
 const d=await new Promise((ok,no)=>{const req=indexedDB.open('st-publishing',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('keys');
 req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)});
 try{return await new Promise((ok,no)=>{
 const tx=d.transaction('keys',mode==='read'?'readonly':'readwrite'),store=tx.objectStore('keys');
 const req=mode==='read'?store.get('publisher'):mode==='save'?store.put(key,'publisher'):store.delete('publisher');
 tx.oncomplete=()=>ok(req.result);tx.onabort=()=>no(tx.error);
 })}finally{d.close()}
}

async function signed(path,body,key){
 const t=String(Date.now()),buf=typeof body==='string'?encoder.encode(body):await body.arrayBuffer();
 const sum=await crypto.subtle.digest('SHA-256',buf);
 const to64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
 const stamp=encoder.encode(['SpaceTwinz-v1',path,t,to64(sum)].join('|'));
 const signature=to64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,stamp));
 const r=await fetch(path,{method:'POST',redirect:'error',headers:{'X-ST-Time':t,'X-ST-Signature':signature,'Content-Type':typeof body==='string'?'application/json':body.type},body});
 const data=await r.json();
 if(!r.ok){const err=Error(data.error||'Publish failed');err.publicMessage=err.message;throw err}
 return data;
}

let stored;
function refresh(key){
 stored=key;$('saved').hidden=$('forget').hidden=!stored;
 $('choose').className=key?'secondary':'';
 $('choose').textContent=key?'Use another key file':'Choose key file to sign in';
}
async function enter(file){
 const buttons=document.querySelectorAll('button');
 buttons.forEach(b=>b.disabled=true);
 $('msg').textContent='Checking your key…';
 try{
 let key=stored;
 if(file){
 if(file.size>16384)throw Error();
 key=await crypto.subtle.importKey('jwk',JSON.parse(await file.text()),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 }
 await signed('/api/auth/key',JSON.stringify({nonce:crypto.randomUUID()}),key);
 if(file&&$('remember').checked)await keyStorage('save',key).catch(()=>{});
 location.replace('/call/admin?v=access');
 }catch{
 $('msg').textContent='Could not sign in. Check your key and internet connection.';
 buttons.forEach(b=>b.disabled=false);
 }
}
$('saved').onclick=()=>enter();
$('choose').onclick=()=>$('file').click();
$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)enter(f)};
$('forget').onclick=async()=>{try{await keyStorage('remove');refresh(null);$('msg').textContent='Saved key removed.'}catch{$('msg').textContent='Unable to remove key. Clear site data on this device.'}};
keyStorage('read').then(refresh).catch(()=>refresh(null));
</script></html>`,{headers:{...safeHeaders,'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}})}
function loginPage(){return new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>Space Twinz · Sign in</title>
<style>@font-face{font-family:Outfit;src:url(/discover/outfit.ttf)}body{margin:0;background:#f4faf7;color:#00372d;font:16px Outfit,system-ui,sans-serif;display:grid;place-items:center;min-height:100svh}main{background:white;border-radius:28px;text-align:center;padding:44px 20px;width:min(390px,82vw);box-shadow:0 16px 68px #04332610}h1{font:32px Outfit,system-ui;margin:32px 0 14px}#google{display:flex;justify-content:center;margin:26px 0}p{color:#386158}a{color:#005c4d}img{max-width:80%}</style>
<main><img width="210" alt="Space Twinz" src="/discover/logo.webp"><h1>Control dashboard</h1><p id="msg" role="status">Sign in with your administrator account.</p><div id="google"></div><a href="/discover/">View website</a></main>
<script>
const msg=document.querySelector('#msg');
async function post(path,data={}){
 const r=await fetch('/api/auth/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const value=await r.json();if(!r.ok)throw Error(value.error);return value;
}
async function start(){
 try{
 const {client,nonce}=await post('challenge');
 google.accounts.id.initialize({client_id:client,nonce,auto_select:false,callback:async res=>{
   try{await post('google',{credential:res.credential});location.replace('/call/admin?v=online')}
   catch(e){msg.textContent=e.message}
 }});
 google.accounts.id.renderButton(document.querySelector('#google'),{theme:'outline',size:'large',shape:'pill',text:'signin_with'});
 }catch(e){msg.textContent=e.message}
}
</script><script src="https://accounts.google.com/gsi/client" async onload="start()" onerror="msg.textContent='Unable to load Google. Please reopen in Safari or Chrome.'"></script></html>`,{headers:{...safeHeaders,'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/client; frame-src https://accounts.google.com; style-src 'self' 'unsafe-inline' https://accounts.google.com; connect-src 'self' https://accounts.google.com; img-src 'self' data: https://*.googleusercontent.com; frame-ancestors 'none'; base-uri 'none'"}})}
const validSlug=s=>/^[a-z0-9-]{2,40}$/.test(s)&&!['call','api','tour','bots','spaces','sample-house','reels','assets','explore','heritage','discover'].includes(s);
function valid(spaces){
 if(!Array.isArray(spaces)||spaces.length>2000)return false;
 const ids=new Set(),slugs=new Set();
 for(const s of spaces){
 if(!s||typeof s.name!=='string'||!s.name.trim()||s.name.length>80||typeof s.slug!=='string'||!validSlug(s.slug)||typeof s.tourId!=='string'||!/^[a-zA-Z0-9]{6,20}$/.test(s.tourId)||ids.has(s.tourId)||slugs.has(s.slug))return false;
 if(s.includeOnWebsite!=null&&typeof s.includeOnWebsite!=='boolean')return false;
 if(s.websitePoint&&(!Array.isArray(s.websitePoint)||s.websitePoint.length!==2||!s.websitePoint.every(Number.isFinite)||Math.abs(s.websitePoint[0])>85||Math.abs(s.websitePoint[1])>180))return false;
 ids.add(s.tourId);slugs.add(s.slug);
 }
 return true;
}
async function run(req,env){
 const url=new URL(req.url),p=url.pathname,db=env.CATALOG;
 const asset=path=>env.ASSETS.fetch(new URL(path,url.origin));
 if(url.hostname==='spacetwinz.com'){
   url.protocol='https:';
   url.hostname='www.spacetwinz.com';
   return Response.redirect(url.href,301);
 }
 if(url.hostname==='www.spacetwinz.com'){
   if(p==='/'||p==='/index.html'){
     const home=await asset('/discover/');
     if(!home.ok)return home;
     const html=(await home.text()).replace('<html lang="en">','<html lang="en"><base href="/discover/">').replace('href="./"','href="/"');
     return new Response(req.method==='HEAD'?null:html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
   }
   if(p.startsWith('/discover/'))return env.ASSETS.fetch(req);
   url.hostname=host;
   return Response.redirect(url.href,302);
 }
 const read=async()=>await db.get(ROOT,'json')||await (await asset('/spaces.json')).json();
 if(p.startsWith('/api/auth/'))return auth(req,db,p);
 if(p==='/admin/login' || p==='/admin/login/'){
   if(url.origin!==siteOrigin||!db)return json({error:'Unavailable'},404);
   if(await session(req,db))return Response.redirect(siteOrigin+'/call/admin?v=online',302);
   return await db.get(activeKey)||(await db.get(configKey)&&url.searchParams.get('login')!=='key')?loginPage():keyPage();
 }
 if(/^\/call\/admin(?:\.html|\/)?$/i.test(decodeURIComponent(p).replace(/\/{2,}/g,'/'))){
   if(!db||url.origin!==siteOrigin)return Response.redirect(siteOrigin+'/admin/login',302);
   if(p!=='/call/admin')return Response.redirect(siteOrigin+'/call/admin',302);
   if(await session(req,db)){
    const page=await asset('/call/admin');
    return new Response((await page.text()).replace('<head>','<head><meta name="st-session" content="active">'),{headers:{...safeHeaders,'Content-Type':'text/html; charset=utf-8'}});
   }
   return Response.redirect(siteOrigin+'/admin/login',302);
 }
 if(p==='/api/publish/status')return json({ready:!!db,version:1});
 if(p.startsWith('/api/publish/')){
 if(!db||url.hostname!==host||req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Not authorized'},403);
 const isReel=p.startsWith('/api/publish/reel/');
 const limit=isReel?24*1024*1024:1024*1024;
 if(Number(req.headers.get('Content-Length'))>limit)return json({error:'File too large'},413);
 const bytes=await req.arrayBuffer();
 if(bytes.byteLength>limit)return json({error:'File too large'},413);
 const live=await db.get(activeKey);
 const signedIn=await session(req,db);
 if(!signedIn&&(live||!await authorized(req,bytes)))return json({error:'Sign in to Space Twinz to publish.'},403);
 if(p==='/api/publish/google-config'){
  if(live||signedIn)return json({error:'Already activated'},403);
  const {client,adminEmail}=JSON.parse(new TextDecoder().decode(bytes));
  if(!/^[0-9]+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(client)||!/^[-.a-z0-9_]+@gmail\.com$/.test(adminEmail))return json({error:'Invalid configuration'},400);
  await db.put(configKey,JSON.stringify({client,adminEmail}));return json({ok:true});
 }
 if(p==='/api/publish/check')return json({ok:true});
 if(isReel){
 const m=p.match(/^\/api\/publish\/reel\/([a-zA-Z0-9]{6,20})-(vertical|square|landscape)\.(mp4|webm)$/);
 if(!m)return json({error:'Invalid reel'},400);
 const file=p.split('/').pop(),idx=await db.get(ROOT+':videos','json')||{};
 await db.put(ROOT+':video:'+file,bytes);
 idx[m[1]+':'+m[2]]={path:file,file,at:Date.now()};
 await db.put(ROOT+':videos',JSON.stringify(idx));return json({ok:true});
 }
 if(p!=='/api/publish/tours')return json({error:'Unknown request'},404);
 let data;try{data=JSON.parse(new TextDecoder().decode(bytes))}catch{return json({error:'Invalid data'},400)}
 if(!valid(data?.spaces))return json({error:'Check tour names, IDs, short addresses and pins.'},400);
 const prev=await read();
 if(!data.base||prev.updated!==data.base)return json({error:'Catalogue changed. Reload and review before publishing.'},409);
 const next={updated:new Date().toISOString(),spaces:data.spaces};
 await db.put(ROOT,JSON.stringify(next));return json({updated:next.updated});
 }
 if(!db)return env.ASSETS.fetch(req);
 if(['/spaces.json','/call/spaces.json','/website.json'].includes(p)){
 const data=await read();
 if(p!=='/website.json')return json(data);
 return json({spaces:data.spaces.filter(s=>s.includeOnWebsite===true).map(({name,where,tourId,slug,websiteCategory,websitePoint,includeOnWebsite})=>({name,where,tourId,slug,websiteCategory,websitePoint,includeOnWebsite}))},200,{'Access-Control-Allow-Origin':'*'});
 }
 if(p==='/call/reels/index.json'){
 const orig=await asset(p);const base=orig.ok?await orig.json():{};
 return json({reels:{...base.reels,...await db.get(ROOT+':videos','json')}});
 }
 if(/^\/call\/reels\/[a-zA-Z0-9]{6,20}-(vertical|square|landscape)\.(mp4|webm)$/.test(p)){
 const v=await db.get(ROOT+':video:'+p.split('/').pop(),'stream');
 if(v)return new Response(v,{headers:{...headers,'Content-Type':p.endsWith('.mp4')?'video/mp4':'video/webm'}});
 }
 const slug=p.split('/')[1];
 if(validSlug(slug)&&/^\/[a-z0-9-]+(?:\/(?:index\.html)?)?$/.test(p)){
 const s=(await read()).spaces.find(t=>t.slug===slug);
 if(s){
 if(p!=='/'+slug+'/'){url.pathname='/'+slug+'/';return Response.redirect(url.href,302)}
 const page=await asset('/');
 const tag='<script>window.ST_TOUR='+JSON.stringify(s.tourId)+';window.ST_NAME='+JSON.stringify(s.name).replaceAll('<','\\u003c')+';window.ST_SLUG='+JSON.stringify(slug)+'</script>';
 return new Response((await page.text()).replace('<base href="/">',()=>'<base href="/">'+tag),{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
 }
 }
 return env.ASSETS.fetch(req);
}
export default {async fetch(req,env){try{return await run(req,env)}catch{return json({error:'Space Twinz storage is temporarily unavailable.'},503)}}};
