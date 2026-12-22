import * as THREE from 'three';
// Only actual connected scan points are exposed, so markers never invent destinations.
export class TourNavigation {
 constructor(sdk,scene,camera,onError){this.sdk=sdk;this.scene=scene;this.camera=camera;this.onError=onError;this.sweeps=new Map();this.current=null;this.markers=[];this.busy=false;this.layer=document.createElement('div');this.layer.id='navigation-points';document.body.append(this.layer);const put=(_,s)=>{this.sweeps.set(s.sid,s);if(s.id)this.sweeps.set(s.id,s);if(s.uuid)this.sweeps.set(s.uuid,s);this.rebuild();};sdk.Sweep.data.subscribe({onAdded:put,onUpdated:put,onRemoved:(_,s)=>{for(const [k,v]of this.sweeps)if(v.sid===s.sid)this.sweeps.delete(k);this.rebuild();}});sdk.Sweep.current.subscribe(s=>{this.current=s.sid?s:null;this.rebuild();});}
 rebuild(){for(const m of this.markers){this.scene.remove(m.mesh);m.mesh.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});m.button.remove();}this.markers=[];const current=this.current;if(!current)return;const candidates=[...new Set((current.neighbors||[]).map(id=>this.sweeps.get(id)).filter(s=>s&&s.sid!==current.sid&&s.enabled!==false&&s.puckPosition))].filter(s=>!current.floorInfo?.id||s.floorInfo?.id===current.floorInfo.id).sort((a,b)=>this.distance(a,current)-this.distance(b,current)).slice(0,6);
 for(const s of candidates){const mesh=new THREE.Group();mesh.position.set(s.puckPosition.x,s.puckPosition.y+.018,s.puckPosition.z);const radius=.23;
 const ring=new THREE.Mesh(new THREE.RingGeometry(radius-.014,radius,80),new THREE.MeshBasicMaterial({color:0xc3ffff,side:THREE.DoubleSide,transparent:true,opacity:.98,depthWrite:false}));ring.rotation.x=-Math.PI/2;mesh.add(ring);
 const halo=new THREE.Mesh(new THREE.RingGeometry(radius-.035,radius+.055,80),new THREE.MeshBasicMaterial({color:0x56dce3,side:THREE.DoubleSide,transparent:true,opacity:.18,depthWrite:false}));halo.rotation.x=-Math.PI/2;mesh.add(halo);
 const disc=new THREE.Mesh(new THREE.CircleGeometry(radius-.015,64),new THREE.MeshBasicMaterial({color:0x3c777b,side:THREE.DoubleSide,transparent:true,opacity:.45,depthWrite:false}));disc.rotation.x=-Math.PI/2;disc.position.y=-.001;mesh.add(disc);
 const arrowShape=new THREE.Shape();arrowShape.moveTo(-.085,-.038);arrowShape.lineTo(0,.045);arrowShape.lineTo(.085,-.038);arrowShape.lineTo(.067,-.058);arrowShape.lineTo(0,.006);arrowShape.lineTo(-.067,-.058);arrowShape.closePath();const arrow=new THREE.Mesh(new THREE.ShapeGeometry(arrowShape),new THREE.MeshBasicMaterial({color:0xe4ffff,side:THREE.DoubleSide}));arrow.rotation.x=-Math.PI/2;arrow.position.y=.003;mesh.add(arrow);this.scene.add(mesh);
 const button=document.createElement('button');button.className='move-point';button.setAttribute('aria-label','Move to nearby viewpoint '+(this.markers.length+1));button.title='Move here';button.onclick=async()=>{if(this.busy)return;this.busy=true;this.layer.setAttribute('aria-busy','true');try{await this.walkTo(s.sid,undefined,true);}catch{this.onError('That point is unavailable right now. Try another ring.');}finally{this.busy=false;this.layer.removeAttribute("aria-busy");}};this.layer.append(button);this.markers.push({mesh,button,halo,sweep:s});}}
 walkTo(id,rotation,manual=false){
   const target=this.sweeps.get(id);
   const meters=target&&this.current?.position?this.distance(target,this.current):2;
   // Keep even the closest floor rings slow, then scale with distance.
   // One steady walking pace for every move, whether the visitor taps a ring or Meraki guides.
   const transitionTime=Math.round(Math.max(2070,400+meters*867));
   window.dispatchEvent(new CustomEvent('meraki:walk',{detail:{ms:transitionTime}}));
   return this.sdk.Sweep.moveTo(id,{transition:this.sdk.Sweep.Transition.FLY,transitionTime,...(rotation?{rotation}:{})});
 }
 distance(a,b){return Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z);}
 update(visible,t){this.camera.updateMatrixWorld();const w=innerWidth,h=innerHeight;for(const m of this.markers){const p=m.mesh.position.clone().project(this.camera);const valid=visible&&p.z>=-1&&p.z<=1&&Math.abs(p.x)<1.1&&Math.abs(p.y)<1.1; m.mesh.visible=valid;m.button.hidden=!valid;if(!valid)continue;const x=(p.x+1)*w/2,y=(1-p.y)*h/2;
 // Project the outer edge at maximum pulse, including perspective and camera tilt.
 // The old fixed pixel limit allowed taps on the ring to reach the iframe.
 const center=m.mesh.position;
 let rx=0,ry=0;
 const edge=new THREE.Vector3();
 for(let i=0;i<16;i++){
   const a=i*Math.PI/8;
   edge.set(center.x+.34*Math.cos(a),center.y,center.z+.34*Math.sin(a)).project(this.camera);
   if(edge.z < -1 || edge.z > 1)continue;
   rx=Math.max(rx,Math.abs(edge.x-p.x)*w/2);
   ry=Math.max(ry,Math.abs(edge.y-p.y)*h/2);
 }
 m.button.style.left=x+'px';m.button.style.top=y+'px';
 m.button.style.width=Math.max(56,2*rx+28)+'px';
 m.button.style.height=Math.max(48,2*ry+28)+'px';
 m.button.style.zIndex=String(1000-Math.min(999,Math.round(this.camera.position.distanceTo(center)*20)));
 const pulse=matchMedia("(prefers-reduced-motion: reduce)").matches?0:(1-Math.cos(t*3.35))/2;m.mesh.scale.setScalar(1+.085*pulse);m.halo.scale.setScalar(1+.10*pulse);m.halo.material.opacity=.15+.18*pulse;m.mesh.rotation.y=this.camera.rotation.y;}}
}


// Aerial fly-in: opens on satellite imagery of the property, flies down to the building,
// then fades away to reveal the Matterport tour underneath. Imagery: Esri World Imagery.
const LIB='https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl';
function load(tag,attrs){return new Promise((res,rej)=>{const el=document.createElement(tag);Object.assign(el,attrs);el.onload=res;el.onerror=rej;document.head.append(el);});}
export function playAerial({lat,lng,name}){
  return new Promise(async done=>{
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wrap=document.createElement('div');wrap.id='aerial';
    wrap.innerHTML=`<div id="aerial-map"></div><div class="aerial-shade"></div>
      <div class="aerial-label"><small>Welcome to</small><strong></strong></div>
      <button id="aerial-skip" type="button">Skip intro</button>
      <div class="aerial-credit">Imagery © Esri, Maxar, Earthstar Geographics</div>`;
    wrap.querySelector('strong').textContent=name;
    document.body.append(wrap);
    let finished=false;
    const finish=()=>{if(finished)return;finished=true;wrap.classList.add('leaving');setTimeout(()=>{wrap.remove();done();},reduced?150:1300);};
    wrap.querySelector('#aerial-skip').onclick=finish;
    setTimeout(finish,16000); // never block the tour if imagery is slow
    try{
      if(!window.maplibregl){await load('link',{rel:'stylesheet',href:LIB+'.css'});await load('script',{src:LIB+'.js'});}
      const map=new maplibregl.Map({
        container:'aerial-map',interactive:false,attributionControl:false,fadeDuration:0,
        center:[lng,lat],zoom:reduced?17:12.5,pitch:0,bearing:0,maxZoom:19.5,
        style:{version:8,sources:{sat:{type:'raster',tileSize:256,maxzoom:18,
          tiles:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}']}},
          layers:[{id:'sat',type:'raster',source:'sat',paint:{'raster-contrast':.12,'raster-saturation':.18,'raster-brightness-min':.02}}]}
      });
      const pin=document.createElement('div');pin.className='aerial-pin';pin.innerHTML='<span></span>';
      new maplibregl.Marker({element:pin}).setLngLat([lng,lat]).addTo(map);
      map.once('load',()=>{
        wrap.classList.add('ready');
        if(reduced){setTimeout(finish,1500);return;}
        map.flyTo({center:[lng,lat],zoom:17.4,pitch:52,bearing:-25,duration:6500,curve:1.3,essential:true});
        map.once('moveend',()=>{
          if(finished)return;
          map.easeTo({zoom:18.6,pitch:62,bearing:15,duration:3200,easing:t=>t*(2-t)});
          map.once('moveend',()=>{pin.classList.add('arrive');setTimeout(finish,500);});
        });
      });
    }catch(e){console.warn('[aerial] intro unavailable',e);finish();}
  });
}

// ---------------------------------------------------------------------------
// Perch: Meraki vanishes from the corner and reappears standing on a table, counter
// or other flat surface near the visitor, with a teal shimmer; she vanishes again when
// the visitor moves on. Surfaces are marked once per tour in setup mode (?spots=1).
// Until some are marked she uses open floor at nearby walking points.
class Shimmer{
  constructor(scene){
    this.n=48;this.p=[];const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(this.n*3),3));g.setDrawRange(0,0);
    const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),r=x.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.4,'rgba(143,243,240,.8)');r.addColorStop(1,'rgba(24,198,201,0)');x.fillStyle=r;x.fillRect(0,0,64,64);
    this.points=new THREE.Points(g,new THREE.PointsMaterial({map:new THREE.CanvasTexture(c),size:.05,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:0xbffcff}));this.points.frustumCulled=false;scene.add(this.points);
  }
  burst(at,height=.5){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;this.p=[];for(let i=0;i<this.n;i++){const a=i/this.n*Math.PI*2,r=.12+Math.random()*.1;this.p.push({x:at.x+Math.cos(a)*r,y:at.y+Math.random()*height*.3,z:at.z+Math.sin(a)*r,vx:Math.cos(a)*.05,vy:.25+Math.random()*.45,vz:Math.sin(a)*.05,life:.8+Math.random()*.6})}}
  update(dt){const a=this.points.geometry.attributes.position;this.p=this.p.filter(q=>(q.life-=dt)>0);this.p.forEach((q,i)=>{q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;a.setXYZ(i,q.x,q.y,q.z)});a.needsUpdate=true;this.points.geometry.setDrawRange(0,this.p.length);this.points.material.opacity=this.p.length?Math.min(1,Math.max(...this.p.map(q=>q.life))):0}
}

export class Perch{
  constructor(sdk,scene,tourId){
    this.key='meraki:spots:v1:'+tourId;this.spots=[];try{this.spots=JSON.parse(localStorage.getItem(this.key)||'[]')}catch{}
    this.place='corner';this.want='corner';this.opacity=1;this.spot=null;this.sid=null;this.settle=0;this.shimmer=new Shimmer(scene);this.hit=null;
    try{sdk.Pointer.intersection.subscribe(i=>{this.hit=i})}catch(e){console.warn('Pointer unavailable',e)}
    if(new URLSearchParams(location.search).get('spots')==='1')this.editor();
  }
  save(){try{localStorage.setItem(this.key,JSON.stringify(this.spots))}catch{}this.count&&(this.count.textContent=this.spots.length+' surface'+(this.spots.length===1?'':'s')+' marked')}
  editor(){
    const box=document.createElement('section');box.id='spot-setup';box.setAttribute('aria-label','Surface setup');
    box.style.cssText='position:fixed;left:16px;top:70px;z-index:40;background:#0b2e33f0;color:#e9fbfb;padding:14px 16px;border-radius:16px;font:14px/1.45 Segoe UI,system-ui,sans-serif;max-width:300px;display:flex;flex-direction:column;gap:8px';
    box.innerHTML='<strong style="font-size:16px">Mark surfaces for Meraki</strong><span>Point at a table, counter or other flat top, then click Add spot. She will appear there.</span><span id="spot-live" style="color:#f2b33d">Point at a surface…</span><span id="spot-count"></span><div style="display:flex;gap:8px;flex-wrap:wrap"><button id="spot-add" type="button">Add spot</button><button id="spot-undo" type="button">Undo</button><button id="spot-copy" type="button">Copy list</button></div>';
    for(const b of box.querySelectorAll('button'))b.style.cssText='background:#18c6c9;color:#06222e;border:0;border-radius:18px;padding:8px 14px;font-weight:700;cursor:pointer;min-height:36px';
    document.body.append(box);this.count=box.querySelector('#spot-count');this.save();
    const live=box.querySelector('#spot-live'),flat=()=>this.hit&&this.hit.normal&&this.hit.normal.y>.85;
    setInterval(()=>{live.textContent=!this.hit?'Point at a surface…':flat()?'Flat surface: ready to add':'Not flat here (walls and sides can’t hold her)';live.style.color=flat()?'#8ff3f0':'#f2b33d'},250);
    box.querySelector('#spot-add').onclick=()=>{if(!flat()){live.textContent='Point at a flat top first.';return}const p=this.hit.position;this.spots.push({x:+p.x.toFixed(3),y:+p.y.toFixed(3),z:+p.z.toFixed(3)});this.save();this.shimmer.burst(p)};
    box.querySelector('#spot-undo').onclick=()=>{this.spots.pop();this.save()};
    box.querySelector('#spot-copy').onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(this.spots));live.textContent='Copied '+this.spots.length+' spots.'}catch{live.textContent='Copy failed; spots are still saved in this browser.'}};
  }
  choose(camera,nav){
    const cur=nav?.current;if(!cur)return null;const cam=camera.position,list=[];
    for(const s of this.spots)list.push({x:s.x,y:s.y,z:s.z,marked:true});
    for(const id of cur.neighbors||[]){const w=nav.sweeps.get(id);if(w&&w.sid!==cur.sid&&w.enabled!==false&&w.puckPosition)list.push({x:w.puckPosition.x,y:w.puckPosition.y,z:w.puckPosition.z,marked:false})}
    let best=null,bestScore=-1e9;const v=new THREE.Vector3();
    for(const c of list){v.set(c.x,c.y+.3,c.z);const d=v.distanceTo(cam);if(d<1.1||d>(c.marked?5.5:4))continue;const n=v.clone().project(camera);if(n.z>1||Math.abs(n.x)>.7||n.y<-.85||n.y>.6)continue;
      const score=(c.marked?3:0)-Math.abs(d-2.3)-Math.abs(n.x)*.8;if(score>bestScore){bestScore=score;best=c}}
    return best;
  }
  update(dt,{camera,navigation,leading,moving,active}){
    const sid=navigation?.current?.sid;
    if(!active||leading||moving){this.want='corner';this.settle=0;if(moving)this.spot=null}
    else{if(sid!==this.sid){this.sid=sid;this.spot=null;this.settle=0}
      this.settle+=dt;if(!this.spot&&this.settle>.8&&this.settle<1.2)this.spot=this.choose(camera,navigation);
      this.want=this.spot?'perch':'corner'}
    let appeared=false;
    if(this.want!==this.place){this.opacity=Math.max(0,this.opacity-dt/.3);if(this.opacity===0){this.place=this.want;if(this.place==='perch'){this.shimmer.burst(this.spot);appeared=true}}}
    else this.opacity=Math.min(1,this.opacity+dt/.45);
    this.shimmer.update(dt);
    return {place:this.place,spot:this.spot,opacity:this.opacity,appeared};
  }
}
