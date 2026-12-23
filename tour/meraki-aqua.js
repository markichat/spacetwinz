import * as T from 'three';
const {sin,cos,PI}=Math, clamp=T.MathUtils.clamp;
const paint=(color,r=.34,m=.12)=>new T.MeshStandardMaterial({color,roughness:r,metalness:m});
const light=color=>new T.MeshBasicMaterial({color,toneMapped:false});
const shell=paint(0x60bfc2),trim=paint(0x14717d),silver=paint(0xe5f6fa,.21,.73),dark=paint(0x123c48),mint=light(0x94ffdc);
const ball=new T.SphereGeometry(1,32,22);
function add(parent,obj,x=0,y=0,z=0){parent.add(obj);obj.position.set(x,y,z);return obj}
function node(p,...a){return add(p,new T.Group(),...a)}
function orb(p,m,x,y,z,w,h=w,d=w){
 const o=add(p,new T.Mesh(ball,m),x,y,z);o.scale.set(w,h,d);return o
}
function round(p,m,x,y,z,w,h,d,n=.62){
 const geo=new T.SphereGeometry(1,64,48),v=geo.attributes.position;
 const pow=a=>Math.sign(a)*Math.pow(Math.abs(a)<1e-7?0:Math.abs(a),n);
 for(let i=0;i<v.count;i++)v.setXYZ(i,w*pow(v.getX(i)),h*pow(v.getY(i)),d*pow(v.getZ(i)));
 geo.computeVertexNormals();return add(p,new T.Mesh(geo,m),x,y,z)
}
function ring(p,m,y,r,t){const o=add(p,new T.Mesh(new T.TorusGeometry(r,t,12,64),m),0,y);o.rotation.x=PI/2;return o}
function arc(p,m,x,y,z,w,h,t){
 const pts=Array.from({length:19},(_,i)=>new T.Vector3(w*(i/9-1),h*sin(i*PI/18),0));
 return add(p,new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,t,10,false),m),x,y,z)
}
function halo(p,color,size){
 const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
 g.addColorStop(0,'#fff');g.addColorStop(.48,'#ffffff66');g.addColorStop(1,'#ffffff00');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 const o=add(p,new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),color,transparent:true,depthWrite:false,blending:T.AdditiveBlending})));
 o.scale.set(size,size,1);return o
}
export class Robot{
 constructor(){
 const root=this.group=new T.Group(),body=this.rig=node(root),head=this.head=node(body);
 this.baseScale=1;this.t=0;this.end=0;this.ax=this.ay=0;this.lift=0;
 root.name='Meraki';head.name='Helmet';body.name='Expression rig';
 round(head,shell,0,0,0,.79,.582,.51,.72);
 round(head,silver,0,-.012,.177,.763,.55,.416,.68);
 round(head,trim,0,-.018,.215,.739,.526,.405,.68);
 round(head,new T.MeshPhysicalMaterial({color:0x03151f,roughness:.17,metalness:.33,clearcoat:1,clearcoatRoughness:.115,envMapIntensity:.43}),0,-.02,.25,.705,.493,.403,.68);
 this.parts=[];
 for(const side of [-1,1]){
  const seam=ring(head,silver,.526,.071,.013);seam.position.x=.45*side;
  const pad=orb(head,trim,side*.892,-.03,0,.013,.092,.083);
  orb(head,silver,side*.902,-.03,0,.009,.067,.062);
 }

 for(const s of [-1,1]){
 orb(head,silver,s*.783,-.03,0,.09,.211,.195);
 orb(head,trim,s*.846,-.03,0,.045,.17,.157);
 orb(head,mint,s*.873,-.03,0,.023,.126,.116);
 orb(head,silver,s*.45,.52,0,.085,.05,.08);
 orb(head,trim,s*.45,.578,0,.059,.075,.059);
 const eye=orb(head,mint,s*.26,.033,.64,.103,.138,.029);
 const happy=arc(head,mint,s*.26,.005,.653,.108,.097,.028);
 const shine=halo(head,0x49ffd8,.46);shine.position.set(s*.26,.04,.665);shine.material.opacity=.19;
 const hand=node(body,s*1.08,-.31,.1);
 hand.name=s<0?'Left palm':'Right palm';
 hand.scale.setScalar(1.34);
 // The thumb faces the head when an open palm waves.
 orb(hand,trim,0,0,0,.137,.128,.084);
 for(let i=-1;i<=1;i++)orb(hand,trim,i*.087,-.1+.02*Math.abs(i),0,.047,.105-.013*Math.abs(i),.052).rotation.z=i*.23;
 orb(hand,trim,s*.134,-.004,.025,.057,.093,.055).rotation.z=s*.62;
 this.parts.push({s,eye,happy,hand});
 }
 const path=new T.Shape();path.moveTo(-.135,0);path.quadraticCurveTo(0,-.026,.135,0);path.bezierCurveTo(.117,-.2,-.117,-.2,-.135,0);
 this.mouth=add(head,new T.Mesh(new T.ShapeGeometry(path),mint),0,-.104,.662);
 this.dock=new T.Group();this.dock.name='Light dock';
 const d=this.dock;d.rotation.x=.22;
 for(const [y,r,h,m] of [[-.09,.78,.14,silver],[.002,.79,.055,mint],[.059,.79,.07,silver],[.095,.694,.018,trim]])
 add(d,new T.Mesh(new T.CylinderGeometry(r,r,h,64),m),0,y);
 ring(d,silver,.079,.752,.041);ring(d,mint,.109,.58,.018);
 this.glow=halo(d,0x60ffdc,2.7);this.glow.scale.y=1.05;this.glow.position.set(0,-.09,.82);
 this.ripple=ring(d,light(0x93ffed),.1,.78,.014);this.ripple.material.transparent=true;
 this.gesture('wave',2.4);
 }
 gesture(name,seconds=2){this.mode=name;this.end=this.t+seconds}
 react(){this.gesture('wave');return 'wave'}
 setAttention(x,y){this.ax=clamp(x,-1,1);this.ay=clamp(y,-1,1)}
 update(dt,flying=false,reduced=false,travel=0){
 this.t+=dt;const t=this.t,a=this.t<this.end?this.mode:'',wave=travel<.22&&(a==='wave'||a==='excited'),listen=travel<.22&&a==='think',rest=!flying&&!a;
 const k=reduced?1:1-Math.exp(-dt*10),lerp=(x,y)=>x+k*(y-x);
 if(this.wasFlying&&!flying)this.land=t;this.wasFlying=flying;
 const pulse=Math.min(1,(t-(this.land??-2))/1.2);
 this.ripple.visible=!reduced&&pulse<1;this.ripple.scale.setScalar(1+pulse*.6);this.ripple.material.opacity=1-pulse;
 this.glow.material.opacity=flying?.06:.4+.48*(1-pulse)+(reduced?0:.09*sin(t*3));
 this.lift=lerp(this.lift,+flying);const f=this.lift,b=this.rig;
 b.position.y=.043*(f-1)+(reduced?0:.012*sin(t*3)+f*.045*sin(t*4));
 const bank=flying&&(!a||a==="balance")&&!reduced?(a==="balance"?.14:.075)*sin(t*2.5):0; b.rotation.z=lerp(b.rotation.z,bank+(wave?.042:0));
 this.head.rotation.z=lerp(this.head.rotation.z,listen?-.245:wave?.13:reduced?0:.038*sin(t*1.7));
 this.head.rotation.y=lerp(this.head.rotation.y,0);
 this.head.rotation.x=lerp(this.head.rotation.x,listen?.08:0);
 this.mouth.scale.y=listen?.29:this.talking?.67+.32*sin(t*19):.91;
 for(const {s,eye,happy,hand} of this.parts){
 happy.visible=a==='happy'||a==='excited'||(rest&&t%9>7.5);
 eye.visible=!happy.visible;eye.scale.y=.138*(1-.94*Math.pow(Math.max(0,cos(t*1.655)),160));
 const raised=wave&&s<0||listen&&s>0;
 const open=wave||listen||a==='shrug'||a==='happy'||a==='excited';
 const sway=reduced?0:.024*sin(t*3);
 const height=raised?(listen?-.06:.14):open?-.27:-.39;
 const angle=raised?2.86:open?1.98:1.08;
 const flick=raised&&wave&&!reduced?.49*sin(t*9):0;
 hand.position.x=lerp(hand.position.x,s*(raised?1.21:1.065-.19*travel));
 hand.position.y=lerp(hand.position.y,height+sway-s*bank-.11*travel);
 hand.position.z=lerp(hand.position.z,.12-.54*travel);
 hand.rotation.z=lerp(hand.rotation.z,s*angle-bank+flick);
 hand.rotation.x=lerp(hand.rotation.x,raised?-.06:-.26+.77*travel);
 hand.rotation.y=lerp(hand.rotation.y,raised?0:-s*.18);

 }
 }
}
