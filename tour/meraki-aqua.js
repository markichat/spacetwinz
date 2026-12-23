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
 const root=this.group=new T.Group(),body=this.rig=node(root),head=this.head=node(body,0,.29);
 this.baseScale=1;this.t=0;this.end=0;this.ax=this.ay=0;this.lift=0;
 root.name='Meraki';head.name='Helmet';body.name='Body';
 orb(body,shell,0,-.42,0,.37,.445,.31);
 ring(body,trim,-.16,.26,.04);
 orb(body,trim,0,-.43,.297,.085,.085,.018);
 orb(body,mint,0,-.43,.315,.046,.046,.01);
 round(head,shell,0,0,0,.79,.582,.51,.72);
 round(head,silver,0,-.012,.177,.763,.55,.416,.68);
 round(head,trim,0,-.018,.215,.739,.526,.405,.68);
 round(head,new T.MeshPhysicalMaterial({color:0x03151f,roughness:.17,metalness:.33,clearcoat:1,clearcoatRoughness:.115,envMapIntensity:.43}),0,-.02,.25,.705,.493,.403,.68);
 // The pack sits on the back of the torso and follows its banking motion.
 const pack=node(body,0,-.53,-.395);pack.name="Flight backpack";
 round(pack,trim,0,0,0,.286,.238,.17,.63);
 round(pack,shell,0,0,-.054,.269,.219,.163,.62);
 round(pack,dark,0,-.022,-.207,.218,.14,.031);
 round(pack,silver,0,.048,-.229,.218,.081,.028);
 round(pack,mint,0,-.025,-.258,.052,.032,.01);
 arc(pack,silver,0,.199,-.11,.087,.056,.017);
 this.jets=[];
 for(const side of [-1,1]){
  const pod=node(pack,side*.285,-.024,-.023);
  round(pod,silver,0,0,0,.082,.196,.099,.79);
  ring(pod,trim,-.134,.077,.018);
  ring(pod,mint,-.165,.065,.014);
  const plume=node(pod,0,-.18,0);
  orb(plume,mint,0,-.089,0,.047,.123,.047);
  const glow=halo(plume,0x43ffda,.48);glow.position.y=-.09;
  this.jets.push(plume);
 }
 this.parts=[];
 // A flush acoustic grille and polished power indicator.
 for(let i=-2;i<=2;i++)orb(body,dark,.025*i,-.563,.291-.004*Math.abs(i),.006,.009,.007);
 ring(body,silver,-.662,.247,.012);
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
 const foot=node(body,s*.185,-.658,.012);foot.name='Boot'+s;
 round(foot,trim,0,-.155,.02,.165,.197,.195,.8);
 orb(foot,silver,0,-.315,.026,.143,.045,.165);
 orb(foot,dark,0,-.34,.026,.112,.031,.13);
 const arm=node(body,s*.72,-.42,.04);arm.name='Floating arm '+s;
 round(arm,shell,0,-.025,0,.131,.218,.139,.87);
 ring(arm,silver,-.12,.114,.012);ring(arm,trim,-.15,.112,.024);ring(arm,mint,-.185,.108,.023);
 const hand=node(arm,0,-.31,0);
 orb(hand,trim,0,0,0,.137,.128,.084);
 for(let i=-1;i<=1;i++)orb(hand,trim,i*.087,-.1+.02*Math.abs(i),0,.047,.105-.013*Math.abs(i),.052).rotation.z=i*.23;
 orb(hand,trim,-s*.134,-.004,.025,.057,.093,.055).rotation.z=-s*.62;
 this.parts.push({s,eye,happy,foot,arm,hand});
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
 b.position.y=.106*(f-1)+(reduced?0:.012*sin(t*3)+f*.045*sin(t*4));
 this.jets.forEach((jet,i)=>{
  jet.visible=f>.03&&!reduced;
  jet.scale.y=f*(.4+travel*.93)*(.94+.06*sin(18*t+i));
 });
 const bank=flying&&(!a||a==="balance")&&!reduced?(a==="balance"?.14:.075)*sin(t*2.5):0; b.rotation.z=lerp(b.rotation.z,bank+(wave?.042:0));
 this.head.rotation.z=lerp(this.head.rotation.z,listen?-.245:wave?.13:reduced?0:.038*sin(t*1.7));
 this.head.rotation.y=lerp(this.head.rotation.y,0);
 this.head.rotation.x=lerp(this.head.rotation.x,listen?.08:0);
 this.mouth.scale.y=listen?.29:this.talking?.67+.32*sin(t*19):.91;
 for(const {s,arm,eye,happy,foot,hand} of this.parts){
 happy.visible=a==='happy'||a==='excited'||(rest&&t%9>7.5);
 eye.visible=!happy.visible;eye.scale.y=.138*(1-.94*Math.pow(Math.max(0,cos(t*1.655)),160));
 foot.rotation.x=lerp(foot.rotation.x,-1.48+f*1.83);
 // Mirror the forearms about the centreline. Counter-roll keeps the hands level.
 const up=wave&&s<0||listen&&s>0;
 const spread=up?1.19:wave||listen?.86:.768+f*.072-.22*travel;
 const baseY=-.435+(reduced?0:.019*sin(t*3));
 const angle=up?2.86:wave||listen?1.22:a==='shrug'?1.47:.67+f*.35;
 arm.position.x=lerp(arm.position.x,s*spread);
 arm.position.y=lerp(arm.position.y,up?.061:baseY-s*bank*1.16);
 arm.rotation.z=lerp(arm.rotation.z,s*angle-bank);
 hand.rotation.z=lerp(hand.rotation.z,wave&&up&&!reduced?.58*sin(t*9):0);
 arm.rotation.x=lerp(arm.rotation.x,up?-.14:-.31+travel*1.25);

 }
 }
}
