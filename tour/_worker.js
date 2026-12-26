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
 const read=async()=>await db.get(ROOT,'json')||await (await asset('/spaces.json')).json();
 if(p==='/api/publish/status')return json({ready:!!db,version:1});
 if(p.startsWith('/api/publish/')){
 if(!db||url.hostname!==host||req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Not authorized'},403);
 const isReel=p.startsWith('/api/publish/reel/');
 const limit=isReel?24*1024*1024:1024*1024;
 if(Number(req.headers.get('Content-Length'))>limit)return json({error:'File too large'},413);
 const bytes=await req.arrayBuffer();
 if(bytes.byteLength>limit)return json({error:'File too large'},413);
 if(!await authorized(req,bytes))return json({error:'Use the Space Twinz publishing key and check your clock.'},403);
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
