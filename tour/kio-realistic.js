import * as THREE from 'three';

// Higgsfield reference-based expression atlas. Movement stays in tour world space.
const POSES={smile:0,happy:0,wave:1,hello:1,welcome:1,think:2,idea:2,laugh:3,wink:4,okay:5,point:5,cool:6,love:7,heart:7,excited:7,surprise:8,shrug:8,speak:8};
export class Robot {
  constructor(height=.34){
    this.group=new THREE.Group();this.rig=new THREE.Group();this.group.add(this.rig);
    this.baseScale=height/2.15;this.group.scale.setScalar(this.baseScale);
    this.t=0;this.expression='happy';this.talking=false;this.boosting=false;this.g=null;
    this.particles=[];this.lastPosition=null;this.currentCell=0;this.blend=1;this.reactionIndex=0;this.pulse=0;
    this.weights=new Float32Array(9);this.weights[0]=1;this.startWeights=this.weights.slice();
    this.flight=0;this.waveAmount=0;this.hoverY=0;this.bank=0;this.particleClock=0;this.floorY=null;
    this.reachAmount=0;this.look={x:0,y:0,targetX:0,targetY:0,until:0};
    this.video=document.createElement('video');this.video.src='./bots/kio-motion-reference.mp4';this.video.muted=true;this.video.loop=true;this.video.playsInline=true;this.video.preload='auto';this.video.autoplay=false;this.videoReady=false;
    this.video.addEventListener('loadeddata',()=>{this.videoReady=true;});
    this.videoTexture=new THREE.VideoTexture(this.video);this.videoTexture.colorSpace=THREE.SRGBColorSpace;
    this.uniforms={kioWeights:{value:this.weights},kioGreen:{value:.68},kioTime:{value:0},kioWave:{value:0},kioMotion:{value:this.videoTexture},kioMotionMix:{value:0},kioReach:{value:0}};
    const texture=new THREE.TextureLoader().load('./bots/kio-realistic-atlas.png');texture.colorSpace=THREE.SRGBColorSpace;
    texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
    const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide});
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,this.uniforms);
      shader.vertexShader='uniform float kioTime;uniform float kioWave;uniform float kioReach;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float hand=(1.0-smoothstep(.18,.34,uv.x))*smoothstep(.38,.50,uv.y)*(1.0-smoothstep(.78,.88,uv.y));
        transformed.y+=sin(kioTime*9.0)*kioWave*hand*.045;
        transformed.x+=cos(kioTime*9.0)*kioWave*hand*.014;
        float reachHand=(1.0-smoothstep(.18,.30,uv.x)+smoothstep(.70,.82,uv.x))*smoothstep(.12,.23,uv.y)*(1.0-smoothstep(.51,.65,uv.y));
        float side=uv.x<.5?-1.0:1.0;
        transformed.x+=side*kioReach*reachHand*.10;
        transformed.y+=kioReach*reachHand*.18;
        transformed.xy+=(transformed.xy-vec2(side*.95,-.63))*kioReach*reachHand*.12;
      `);
      shader.fragmentShader=`uniform float kioWeights[9];uniform float kioGreen;uniform sampler2D kioMotion;uniform float kioMotionMix;\n`+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('void main() {',`
        vec4 kioVideo(vec2 uv){
          vec2 videoUV=(uv-.5)/1.06+.5;
          vec4 sampleColor=texture2D(kioMotion,videoUV);
          // Remove the supplied clip's blue stage while retaining dark eyes/mouth.
          float blue=sampleColor.b-max(sampleColor.r,sampleColor.g);
          float alpha=1.0-smoothstep(.035,.43,blue);
          sampleColor.b=min(sampleColor.b,max(sampleColor.r,sampleColor.g)*.80);
          sampleColor.rgb=mix(pow((sampleColor.rgb+.055)/1.055,vec3(2.4)),sampleColor.rgb/12.92,vec3(lessThanEqual(sampleColor.rgb,vec3(.04045))));
          return vec4(sampleColor.rgb,alpha);
        }
        vec4 kioSample(vec2 uv){
          if(kioMotionMix>.999)return kioVideo(uv);
          vec4 combined=vec4(0.0);
          for(int i=0;i<9;i++){
            if(kioWeights[i]>.0001){
              float cell=float(i);
              vec4 pose=texture2D(map,(uv+vec2(mod(cell,3.0),2.0-floor(cell/3.0)))/3.0);
              combined+=vec4(pose.rgb*pose.a,pose.a)*kioWeights[i];
            }
          }
          vec4 motion=kioVideo(uv);
          combined=mix(combined,vec4(motion.rgb*motion.a,motion.a),kioMotionMix);
          return vec4(combined.rgb/max(combined.a,.00001),combined.a);
        }
        void main() {
      `);
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 localUV=clamp(vMapUv,vec2(.004),vec2(.996));
        // Native eyelids and fur animation come directly from the supplied clip.
        vec4 sampled=kioSample(localUV);
        float opacity=sampled.a;
        vec3 color=sampled.rgb;
        // A restrained sage tint affects warm fur, preserving eyes, mouth and accessories.
        float luminance=dot(color,vec3(.2126,.7152,.0722));
        float fur=smoothstep(.005,.03,color.r-color.b)*smoothstep(.005,.03,color.g-color.b)*smoothstep(.025,.09,luminance);
        vec3 sage=vec3(.65,1.12,.89)*luminance;
        color=mix(color,sage,fur*kioGreen);
        diffuseColor*=vec4(color,opacity);
      `);
    };
    material.customProgramCacheKey=()=> 'kio-reference-video-blink-reach-v3';
    this.character=new THREE.Mesh(new THREE.PlaneGeometry(2.9,2.9,64,64),material);this.rig.add(this.character);
    const q=new THREE.Quaternion(),cq=new THREE.Quaternion();this.viewForward=new THREE.Vector3(0,0,-1);
    this.character.onBeforeRender=(_,__,camera)=>{
      this.rig.getWorldQuaternion(q);camera.getWorldQuaternion(cq);camera.getWorldDirection(this.viewForward);this.character.quaternion.copy(q.invert().multiply(cq));
      this.character.rotateZ(this.bank||0);this.character.updateMatrixWorld(true);
    };
    const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const ctx=canvas.getContext('2d');
    const glow=ctx.createRadialGradient(32,32,0,32,32,32);glow.addColorStop(0,'#eaffed');glow.addColorStop(.2,'#aaf8dc');glow.addColorStop(1,'rgba(65,201,160,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,64,64);
    const glowMap=new THREE.CanvasTexture(canvas);
    this.jet=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));this.jet.position.y=-1.15;this.group.add(this.jet);
    this.trailGeometry=new THREE.BufferGeometry();this.trailGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(48*3),3));this.trailGeometry.setDrawRange(0,0);
    this.trail=new THREE.Points(this.trailGeometry,new THREE.PointsMaterial({map:glowMap,color:0xb9f4cf,size:.022,transparent:true,opacity:.65,depthWrite:false,blending:THREE.AdditiveBlending}));this.trail.frustumCulled=false;
    const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
    const sc=shadowCanvas.getContext('2d'),shade=sc.createRadialGradient(64,64,0,64,64,64);
    shade.addColorStop(0,'rgba(18,30,23,.43)');shade.addColorStop(.38,'rgba(18,30,23,.23)');shade.addColorStop(.72,'rgba(18,30,23,.06)');shade.addColorStop(1,'rgba(18,30,23,0)');sc.fillStyle=shade;sc.fillRect(0,0,128,128);
    this.shadow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,opacity:.3,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}));
    this.shadow.rotation.x=-Math.PI/2;this.shadow.renderOrder=-1;
  }
  wave(){this.gesture('wave');}
  blink(){if(this.videoReady){this.video.currentTime=.72;this.video.play().catch(()=>{});}}
  reach(){this.gesture('reach',2.8);}
  nod(){this.gesture('nod',.8);}
  setExpression(value){this.expression=value;}
  setGreen(value){this.uniforms.kioGreen.value=THREE.MathUtils.clamp(value,0,1);}
  speakPulse(){this.pulse=Math.min(1,this.pulse+.35);}
  setFloorY(value){this.floorY=Number.isFinite(value)?value:null;}
  setAttention(x,y){this.look.targetX=THREE.MathUtils.clamp(x,-1,1);this.look.targetY=THREE.MathUtils.clamp(y,-1,1);this.look.until=this.t+2.5;}
  boost(value){this.boosting=value;}
  get pointing(){return this.g?.name==='point';}
  stopGesture(){this.g=null;}
  gesture(name,duration){if(name==='blink'){this.g=null;this.expression='happy';this.blink();return;}if(this.g?.name===name){this.g.dur=this.g.t+(duration??2.8);return;}this.g={name,t:0,dur:duration??(name==='think'?30:2.8)};}
  react(){const reactions=['reach','wave','blink','laugh','wink','okay','love','cool','think'];const reaction=reactions[this.reactionIndex++%reactions.length];this.gesture(reaction,reaction==='reach'?2.8:3.6);return reaction;}
  update(dt,speed=0){
    this.t+=dt;this.pulse*=Math.exp(-10*dt);
    if(this.g){this.g.t+=dt;if(this.g.t>this.g.dur)this.g=null;}
    const reduce=(!this.g&&!this.talking)||matchMedia('(prefers-reduced-motion: reduce)').matches;
    let name=this.g?.name||this.expression;
    if(this.talking&&!this.g)name='speak';
    const cell=POSES[name]??0;
    // Interrupted transitions begin at the exact currently displayed mixture.
    if(cell!==this.currentCell){this.startWeights.set(this.weights);this.currentCell=cell;this.blend=0;}
    this.blend=Math.min(1,this.blend+dt/(reduce?.001:.38));
    const u=this.blend,ease=u*u*u*(u*(u*6-15)+10);
    for(let i=0;i<9;i++)this.weights[i]=this.startWeights[i]*(1-ease)+(i===cell?ease:0);
    const damp=1-Math.exp(-9*dt);
    const neutral=cell===0&&(!this.g||['reach','nod','spin'].includes(this.g.name));
    const motionTarget=this.videoReady&&neutral&&!reduce?1:0;
    this.uniforms.kioMotionMix.value+=(motionTarget-this.uniforms.kioMotionMix.value)*damp;
    if(reduce&&!this.video.paused)this.video.pause();else if(!reduce&&this.videoReady&&this.video.paused)this.video.play().catch(()=>{});
    const gazeIdle=this.t>this.look.until;
    this.look.x+=((gazeIdle?Math.sin(this.t*.6)*.12:this.look.targetX)-this.look.x)*damp;
    this.look.y+=((gazeIdle?0:this.look.targetY)-this.look.y)*damp;
    const reachPhase=this.g?.name==='reach'?Math.min(1,this.g.t/this.g.dur):0;
    const reachTarget=reduce?0:Math.sin(reachPhase*Math.PI)**2;
    this.reachAmount+=(reachTarget-this.reachAmount)*damp;this.uniforms.kioReach.value=this.reachAmount;
    this.flight+=(Number(this.boosting||speed>.15)-this.flight)*damp;
    this.waveAmount+=((reduce?0:this.weights[1])-this.waveAmount)*damp;
    this.uniforms.kioTime.value=this.t;this.uniforms.kioWave.value=this.waveAmount;
    const nod=!reduce&&this.g?.name==='nod'?Math.sin(this.g.t/this.g.dur*Math.PI)**2*Math.sin(this.g.t*14)*.04:0;
    this.hoverY+=((reduce?0:Math.sin(this.t*2)*.045)+nod-this.hoverY)*damp;this.rig.position.y=this.hoverY;
    const spin=!reduce&&this.g?.name==='spin'?Math.sin(this.g.t/this.g.dur*Math.PI)**2*Math.sin(this.g.t/this.g.dur*Math.PI*2)*.12:0;
    this.bank+=((reduce?0:-this.flight*.10+Math.sin(this.t*1.7)*.018+this.look.x*.008+spin)-this.bank)*damp;
    this.character.scale.setScalar(1+(reduce?0:Math.sin(this.t*2)*.006)+this.pulse*.008);
    this.jet.scale.set(.30+this.flight*.22,.42+this.flight*.8,1);this.jet.material.opacity=reduce?.05:.08+this.flight*.35;
    const p=this.group.position.clone(),delta=this.lastPosition?p.clone().sub(this.lastPosition):new THREE.Vector3();this.lastPosition=p;
    if(this.group.parent&&!this.trail.parent)this.group.parent.add(this.trail,this.shadow);this.trail.visible=this.group.visible&&!reduce;
    this.shadow.visible=this.group.visible;
    const ground=this.floorY??p.y-.36;
    const altitude=Math.max(.05,p.y+this.hoverY*this.baseScale-ground),sizeFactor=this.baseScale/(.34/2.15),spread=(.30+Math.min(2,altitude)*.12)*sizeFactor;
    // A soft key light near the viewer casts the floor shadow slightly behind Kio.
    const lightOffset=altitude*.35;
    this.shadow.position.set(p.x+this.viewForward.x*lightOffset,ground+.018,p.z+this.viewForward.z*lightOffset);
    this.shadow.scale.set(spread,spread*.76,1);this.shadow.material.opacity=.48/(1+altitude*.65)*Math.min(1,this.group.scale.x/this.baseScale);
    this.particleClock+=dt*this.flight*45;
    if(!reduce&&this.group.visible)while(this.particleClock>=1){this.particleClock--;this.particles.unshift({p:p.clone().add(new THREE.Vector3((Math.random()-.5)*.025,-.18,(Math.random()-.5)*.025)),v:delta.clone().multiplyScalar(-.08/Math.max(.001,dt)).add(new THREE.Vector3(0,-.05,0)),life:1});}
    else this.particleClock=0;
    this.particles=this.particles.slice(0,48).filter(x=>(x.life-=dt*1.4)>0);
    const positions=this.trailGeometry.attributes.position;this.particles.forEach((x,j)=>{x.p.addScaledVector(x.v,dt);positions.setXYZ(j,x.p.x,x.p.y,x.p.z);});positions.needsUpdate=true;this.trailGeometry.setDrawRange(0,this.particles.length);
  }
}
