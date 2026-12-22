import * as THREE from 'three';
export class KioInteraction {
  constructor(robot,camera,{active=()=>true,onReact=()=>{}}={}){
    this.robot=robot;this.camera=camera;this.active=active;this.onReact=onReact;
    this.button=document.createElement('button');this.button.id='kio-action';this.button.className='kio-action';this.button.type='button';
    this.button.setAttribute('aria-label','Play with Kio');this.button.title='Tap Kio for a reaction';
    this.button.innerHTML='<span>Tap Kio</span>';this.button.hidden=true;document.body.append(this.button);
    this.button.addEventListener('click',event=>{event.stopPropagation();const reaction=robot.react();this.onReact(reaction);this.button.dataset.reaction=reaction;});
    window.addEventListener('pointermove',event=>{if(this.button.hidden||!robot.setAttention)return;const bounds=this.button.getBoundingClientRect();robot.setAttention((event.clientX-bounds.left-bounds.width/2)/Math.max(180,bounds.width*2),(bounds.top+bounds.height/2-event.clientY)/Math.max(180,bounds.height*2));},{passive:true});
  }
  update(){
    const r=this.robot,button=this.button;
    if(!this.active()||!r.group.visible){button.hidden=true;return;}
    const center=r.group.position.clone();center.y+=r.rig.position.y*r.baseScale;
    const p=center.clone().project(this.camera),scale=r.group.scale.x;
    if(p.z< -1||p.z>1){button.hidden=true;return;}
    const up=new THREE.Vector3(0,1,0).applyQuaternion(this.camera.quaternion);
    const edge=center.clone().addScaledVector(up,1.1*scale).project(this.camera);
    const size=Math.max(32,Math.min(innerHeight*.75,Math.abs(edge.y-p.y)*innerHeight));
    button.hidden=false;button.style.width=button.style.height=size+'px';
    button.style.left=(p.x+1)*innerWidth/2+'px';button.style.top=(1-p.y)*innerHeight/2+'px';
  }
}
