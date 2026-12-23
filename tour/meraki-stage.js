import * as T from 'three';
import {Robot} from './meraki-aqua.js?v=pinned1';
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
 camera.position.z=1200;scene.add(robot.group,new T.HemisphereLight(0xf4ffff,0xdeb797,.55));
 for(const [x,y,z,p]of [[-4,6,5,1.66],[4,1,2,.45],[2,4,-4,3.1]]){
 const l=new T.DirectionalLight(0xffffff,p);l.position.set(x,y,z);scene.add(l)}
 function draw(dt,active){
 if(!active)return;
 const w=innerWidth,h=innerHeight;
 const size=Math.min(w<530?40:55,h*.115,w*.115);
 Object.assign(camera,{left:0,right:w,top:h,bottom:0});
 camera.updateProjectionMatrix();camera.updateMatrixWorld();
 robot.group.position.set(w-size*1.65-12,h-size*1.42-24,0);
 robot.group.scale.setScalar(size);
 robot.update(dt);
 const auto=renderer.autoClear;renderer.autoClear=false;renderer.clearDepth();renderer.render(scene,camera);renderer.autoClear=auto
 }
 return {robot,camera,draw}
}
