export default {async fetch(request,env){
 if(new URL(request.url).pathname==='/api/publish/status'){
  const ready=!!env.CATALOG;
  if(ready)await env.CATALOG.get('st:catalog:v1');
  return Response.json({ready},{headers:{'Cache-Control':'no-store'}});
 }
 return env.ASSETS.fetch(request);
}}