import * as T from 'three';
import {Robot} from './meraki-aqua.js';
export function stage(renderer){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,3000),robot=new Robot();
 // Soft window reflections, prefiltered once for the enamel and curved face.
 const cards=new T.Scene();cards.background=new T.Color(.17,.215,.245);
 for(const [x,y,z,w,h,v] of [[-4,3,3,2,4,4],[4,2,2,1,5,2.7],[0,4,-3,6,2,3],[-2,1,-4,1,5,3],[0,5,1,3,2,2]]){
  const card=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(v,v*.97,v*.94),side:T.DoubleSide}));
  card.position.set(x,y,z);card.lookAt(0,0,0);cards.add(card);
 }
 const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(cards,0.035).texture;pm.dispose();
 cards.children.forEach(c=>{c.geometry.dispose();c.material.dispose()});
 const shadow=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{density:{value:.44}},vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;uniform float density;void main(){vec2 p=(v-.5)*2.;gl_FragColor=vec4(.01,.06,.08, density*pow(max(0.,1.-dot(p,p)),2.));}'}));
 scene.add(shadow);
 camera.position.z=1200;scene.add(robot.group,robot.dock,new T.HemisphereLight(0xf4ffff,0xdeb797,.55));
 for(const [x,y,z,p]of [[-4,6,5,1.66],[4,1,2,.45],[2,4,-4,3.1]]){
 const l=new T.DirectionalLight(0xffffff,p);l.position.set(x,y,z);scene.add(l)}
 const pos=new T.Vector3(),target=new T.Vector3();
 let init=false,last=0;
 function draw(dt,{x,y,size,homeX,homeY,homeSize,fly=false,turn=0,active=true}){
 const w=innerWidth,h=innerHeight,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 Object.assign(camera,{left:0,right:w,top:h,bottom:0});camera.updateProjectionMatrix();camera.updateMatrixWorld();
 const r=robot.group,d=robot.dock;
 d.position.set(homeX,h-homeY-1.06*homeSize,-homeSize*.15);d.scale.setScalar(homeSize);
 shadow.position.set(homeX,d.position.y-.142*homeSize,-homeSize*1.4);
 shadow.scale.set(1.14*homeSize,.32*homeSize,1);
 target.set(x,h-y,size);
 if(!init||reduce||last!==w)pos.copy(target);
 else pos.lerp(target,1-Math.exp(-dt*(fly?5:7)));
 last=w;init=active;
 r.position.set(pos.x,pos.y,0);r.scale.setScalar(pos.z);r.rotation.y=turn;
 robot.update(dt,fly||pos.distanceTo(target)>size*.12,reduce);
 if(!active)return;
 const auto=renderer.autoClear;renderer.autoClear=false;renderer.clearDepth();renderer.render(scene,camera);renderer.autoClear=auto
 }
 return {robot,camera,draw}
}
