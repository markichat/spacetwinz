import {PROPERTY as P} from './property.js';
import * as THREE from 'three';

// Contact details already supplied in this tour's property settings.
export class ContactThought {
  constructor(robot,camera,{propertyName='Matwale Airbnb'}={}){
    this.robot=robot;this.camera=camera;this.open=false;
    this.el=document.createElement('aside');this.el.id='owner-thought';this.el.hidden=true;
    this.el.setAttribute('aria-label','Owner contact');this.el.setAttribute('aria-live','polite');
    // Tapping Meraki fans out three animated buttons: Call (voice), Video, Direct (phone/WhatsApp).
    this.el.className='call-fan';
    this.el.innerHTML='<button class="thought-close" aria-label="Close">×</button><p class="fan-title">Talk to the owner</p><div class="fan-row">'
      +'<button type="button" class="fan-btn fan-call" style="--i:0"><span class="fan-ic" aria-hidden="true">📞</span><span class="fan-lb">Call</span></button>'
      +'<button type="button" class="fan-btn fan-video" style="--i:1"><span class="fan-ic" aria-hidden="true">📹</span><span class="fan-lb">Video</span></button>'
      +'<a class="fan-btn fan-direct" style="--i:2" target="_blank" rel="noopener noreferrer"><span class="fan-ic" aria-hidden="true">↗</span><span class="fan-lb">Direct</span></a>'
      +'</div><p class="fan-note" aria-live="polite"></p>';
    this.el.querySelector('.thought-close').onclick=()=>this.hide();
    this.video=new TourVideoCall(this.robot,{space:propertyName});
    this.el.querySelector('.fan-call').onclick=()=>{this.hide();this.video.start({voice:true})};
    this.el.querySelector('.fan-video').onclick=()=>{this.hide();this.video.start()};
    this.setDirect('');
    this.availability=new TourAvailability(()=>this.show());
    // Which owner to dial: ?call=… in the link, else the dashboard's published list, else property.js.
    const fromLink=String(new URLSearchParams(location.search).get('call')||'').replace(/\D/g,'');
    if(fromLink)this.setOwner(fromLink);
    else fetch('https://markichat.github.io/spacetwinz/call/spaces.json?t='+Math.floor(Date.now()/60000),{cache:'no-store'})
      .then(r=>r.json()).then(d=>{const m=(d.spaces||[]).find(x=>x.tourId===P.tourId);this.setOwner(m?m.number:P.ownerCallNumber);
        if(m?.name&&P.propertyName==='Virtual tour'){const st=document.getElementById('space-sticker');if(st)st.textContent=m.name;document.title=m.name+' · Meraki';const t=document.getElementById('startTitle');if(t)t.textContent=m.name;this.video.space=m.name}})
      .catch(()=>this.setOwner(P.ownerCallNumber));
    document.body.append(this.el);
    this.dots=[document.createElement('span'),document.createElement('span')];
    this.dots.forEach((dot,i)=>{dot.className='thought-dot thought-dot-'+i;dot.hidden=true;dot.setAttribute('aria-hidden','true');document.body.append(dot);});
    window.addEventListener('keydown',event=>{if(event.key==='Escape')this.hide();});
  }
  setOwner(n){
    n=String(n||'').replace(/\D/g,'').slice(0,12);this.video.number=n;this.availability.setNumber(n);
    this.el.querySelectorAll('.fan-call,.fan-video').forEach(b=>b.hidden=!n);this.setDirect(n);
    this.el.querySelector('.fan-note').textContent=n?'':'Calls aren\'t set up for this space yet';
  }
  // Direct: the owner's own phone if their call number is a phone number, else the tour's WhatsApp contact.
  setDirect(n){
    const a=this.el.querySelector('.fan-direct'),wa=String(P.contact||'').replace(/\D/g,'');
    const phone=/^0\d{9}$/.test(n)?'+256'+n.slice(1):/^256\d{9}$/.test(n)?'+'+n:'';
    if(phone){a.href='tel:'+phone;a.removeAttribute('target');a.setAttribute('aria-label','Phone the owner directly');a.querySelector('.fan-ic').textContent='☎'}
    else if(wa){a.href='https://wa.me/'+wa;a.target='_blank';a.setAttribute('aria-label','WhatsApp the owner');a.querySelector('.fan-ic').textContent='↗'}
    a.hidden=!phone&&!wa;
  }
  show(){this.open=true;this.el.hidden=false;this.dots.forEach(dot=>dot.hidden=false);this.robot.gesture('think',1.8);}
  hide(){this.open=false;this.el.hidden=true;this.dots.forEach(dot=>dot.hidden=true);}
  toggle(){this.open?this.hide():this.show();}
  update(active){
    if(!this.open)return;
    if(!active){this.el.hidden=true;this.dots.forEach(dot=>dot.hidden=true);return;}
    const center=this.robot.group.position.clone().add(new THREE.Vector3(0,this.robot.rig.position.y*this.robot.baseScale,0));
    const point=center.clone().project(this.camera);
    const visible=point.z>-1&&point.z<1&&Math.abs(point.x)<1.25&&Math.abs(point.y)<1.25;
    // If Meraki can't be placed in 3D (basic mode), show the buttons beside the corner emoji instead.
    if(!visible||document.body.classList.contains('basic-mode')){this.el.hidden=false;this.dots.forEach(dot=>dot.hidden=true);this.el.style.left=Math.max(14,innerWidth-this.el.offsetWidth-(innerWidth<500?150:175))+'px';this.el.style.top=(innerWidth<500?70:80)+'px';return;}
    const x=(point.x+1)*innerWidth/2,y=(1-point.y)*innerHeight/2;
    const up=new THREE.Vector3(0,1,0).applyQuaternion(this.camera.quaternion);
    const edge=center.clone().addScaledVector(up,this.robot.group.scale.x).project(this.camera);
    const radius=Math.max(25,Math.abs(edge.y-point.y)*innerHeight/2);
    const width=this.el.offsetWidth,height=this.el.offsetHeight,leftSide=x>innerWidth*.48;
    let left=leftSide?x-radius-width-26:x+radius+26;
    left=THREE.MathUtils.clamp(left,14,Math.max(14,innerWidth-width-14));
    const top=THREE.MathUtils.clamp(y-height*.66,82,Math.max(82,innerHeight-height-26));
    this.el.style.left=left+'px';this.el.style.top=top+'px';
    const bubbleX=leftSide?left+width-5:left+5,bubbleY=THREE.MathUtils.clamp(y-radius*.18,top+35,top+height-25);
    const botX=x+(leftSide?-1:1)*radius*.65,botY=y-radius*.25;
    this.dots.forEach((dot,i)=>{const t=i===0?.36:.74;dot.style.left=(bubbleX+(botX-bubbleX)*t)+'px';dot.style.top=(bubbleY+(botY-bubbleY)*t)+'px';});
  }
}

// In-tour call: the visitor talks through the browser and the owner's phone rings as a normal call.
// Real calls go through Twilio via the Meraki brain (outputs/meraki-brain, /voice/token).
// Until Twilio is set up, the bar runs a clearly marked demo and places no call.
const BRAIN='http://localhost:8082';
const SDK='https://cdn.jsdelivr.net/npm/@twilio/voice-sdk@2/dist/twilio.min.js';
class TourCall{
  constructor(robot){
    this.robot=robot;this.active=null;this.timer=null;this.demo=false;
    this.el=document.createElement('section');this.el.id='tour-call';this.el.hidden=true;this.el.setAttribute('aria-label','Call with the owner');this.el.setAttribute('aria-live','polite');
    this.el.innerHTML='<span class="call-dot" aria-hidden="true"></span><div class="call-text"><b>Calling the owner…</b><small></small></div><button class="call-mute" type="button" aria-pressed="false">Mute</button><button class="call-end" type="button">Hang up</button>';
    document.body.append(this.el);
    this.title=this.el.querySelector('b');this.note=this.el.querySelector('small');this.muteBtn=this.el.querySelector('.call-mute');
    this.el.querySelector('.call-end').onclick=()=>this.end();
    this.muteBtn.onclick=()=>{if(!this.active?.mute)return;const m=!this.active.isMuted();this.active.mute(m);this.muteBtn.textContent=m?'Unmute':'Mute';this.muteBtn.setAttribute('aria-pressed',String(m))};
  }
  show(title,note,state){this.el.hidden=false;this.el.dataset.state=state;this.title.textContent=title;this.note.textContent=note||''}
  load(){return window.Twilio?.Device?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement('script');s.src=SDK;s.onload=res;s.onerror=rej;document.head.append(s)})}
  async start(){
    if(this.active||this.demo)return;
    this.show('Connecting…','Getting the line ready','connecting');this.robot.gesture('think',3);
    let token=null;
    try{const r=await fetch(BRAIN+'/voice/token');const d=await r.json();if(r.ok&&d.token)token=d.token}catch{}
    if(!token)return this.runDemo();
    try{
      await this.load();
      this.device=new Twilio.Device(token,{logLevel:'error'});
      this.show('Calling the owner…','Allow the microphone if your browser asks','ringing');
      this.active=await this.device.connect();
      this.active.on('accept',()=>{this.robot.gesture('happy',2.5);let t=0;this.show('Connected with the owner','0:00 · you can keep exploring','live');this.timer=setInterval(()=>{t++;this.note.textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+' · you can keep exploring'},1000)});
      this.active.on('disconnect',()=>this.finish('Call ended'));
      this.active.on('cancel',()=>this.finish('No answer'));
      this.active.on('error',e=>this.finish('Call failed: '+(e.message||'please try again')));
    }catch(e){this.finish('Call could not start: '+(e.message||'check the microphone'))}
  }
  runDemo(){
    this.demo=true;this.muteBtn.hidden=true;
    this.show('Demo call (not real)','Twilio isn’t connected yet, so no call is placed','demo');
    this.demoTimer=setTimeout(()=>{if(this.demo)this.show('Demo: owner would answer here','Connect Twilio to make real calls to the owner’s phone','demo')},2500);
  }
  end(){if(this.demo){clearTimeout(this.demoTimer);this.demo=false;this.muteBtn.hidden=false;this.el.hidden=true;return}try{this.active?.disconnect()}catch{}this.finish('Call ended')}
  finish(msg){clearInterval(this.timer);this.active=null;try{this.device?.destroy()}catch{}this.device=null;this.muteBtn.textContent='Mute';this.muteBtn.setAttribute('aria-pressed','false');this.show(msg,'','ended');setTimeout(()=>{if(!this.active&&!this.demo)this.el.hidden=true},2500)}
}

// SpaceTwinz Calls: the visitor dials the owner's personal 7-digit call number.
// The owner receives it in the SpaceTwinz Calls app (https://markichat.github.io/spacetwinz/call/).
// Video goes phone to phone, end-to-end encrypted; PeerJS only introduces the two sides.
// Set the number per tour with PROPERTY.ownerCallNumber, or add ?call=1234567 to the tour link.
// Our ringing server: wakes an owner's phone when their SpaceTwinz Calls app is closed.
const RING_URL='https://spacetwinz-ring.matwalehub.workers.dev';
class TourVideoCall{
  constructor(robot,{space=''}={}){
    this.robot=robot;this.space=space;
    this.number=String(new URLSearchParams(location.search).get('call')||P.ownerCallNumber||'').replace(/\D/g,'').slice(0,12);
    this.el=document.createElement('section');this.el.id='tour-video';this.el.hidden=true;this.el.setAttribute('aria-label','Video call with the owner');
    this.el.innerHTML='<div class="tv-stage"><video class="tv-remote" autoplay playsinline></video><div class="tv-wait"><span class="tv-ring" aria-hidden="true">📹</span><b>Calling the owner…</b><small></small></div><video class="tv-local" autoplay playsinline muted></video></div><div class="tv-bar"><span class="tv-status" aria-live="polite">Calling…</span><button type="button" class="tv-mute" aria-pressed="false">Mute</button><button type="button" class="tv-cam" aria-pressed="false">Camera off</button><button type="button" class="tv-end">End</button></div>';
    document.body.append(this.el);
    const q=c=>this.el.querySelector(c);this.q=q;
    q('.tv-end').onclick=()=>this.finish('Call ended');
    q('.tv-mute').onclick=()=>this.toggle('audio','.tv-mute','Mute','Unmute');
    q('.tv-cam').onclick=()=>this.toggle('video','.tv-cam','Camera off','Camera on');
  }
  status(t,sub){this.q('.tv-status').textContent=t;if(sub!==undefined)this.q('.tv-wait small').textContent=sub}
  toggle(kind,sel,on,off){const t=kind==='audio'?this.local?.getAudioTracks()[0]:this.local?.getVideoTracks()[0];if(!t)return;t.enabled=!t.enabled;const b=this.q(sel);b.textContent=t.enabled?on:off;b.setAttribute('aria-pressed',String(!t.enabled))}
  loadPeer(){
    if(window.Peer)return Promise.resolve(window.Peer);
    return TourVideoCall.loading||=new Promise((ok,fail)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';s.onload=()=>ok(window.Peer);s.onerror=()=>{TourVideoCall.loading=null;fail(Error('load'))};document.head.append(s)});
  }
  async start({voice=false}={}){
    if(!this.el.hidden)return;this.voice=voice;
    this.el.hidden=false;this.el.className='calling';delete this.el.dataset.cam;this.el.dataset.voice=voice?'1':'';this.live=false;
    if(!this.number){this.robot?.gesture?.('shrug',3);return this.finish('Video calls aren\'t set up for this tour yet. Use WhatsApp instead')}
    this.q('.tv-wait b').textContent=voice?'Voice call to the owner…':'Calling the owner…';this.status(voice?'Starting microphone…':'Starting camera…',voice?'Allow your microphone':'Allow your camera and microphone');this.q('.tv-ring').textContent=voice?'📞':'📹';this.robot?.gesture?.('think',3);
    try{if(voice)throw 0;this.local=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},facingMode:'user'},audio:true});this.el.dataset.cam='1';this.q('.tv-local').srcObject=this.local}
    catch{try{this.local=await navigator.mediaDevices.getUserMedia({audio:true})}catch{const c=Object.assign(document.createElement('canvas'),{width:2,height:2});this.local=c.captureStream(1)}}
    if(this.el.hidden)return this.stop();
    let Peer;try{Peer=await this.loadPeer()}catch{return this.finish('No internet connection for calls')}
    this.peer=new Peer({debug:0});
    // If the owner's app is closed, our ringing server wakes their phone; keep trying for 60 seconds.
    let rang=false;const deadline=Date.now()+60000;
    const dial=()=>{
      if(!this.peer||this.peer.destroyed||this.el.hidden)return;
      const c=this.call=this.peer.call('spacetwinz-call-'+this.number,this.local,{metadata:{space:this.space,from:'tour',kind:this.voice?'voice':'video'}});
      c.on('stream',s=>{if(c!==this.call)return;this.live=true;clearTimeout(this.timeout);this.q('.tv-remote').srcObject=s;this.el.className='live';if(this.voice)this.q('.tv-wait b').textContent='Talking with the owner';this.robot?.gesture?.('happy',3);
        const t0=performance.now();this.tick=setInterval(()=>{const x=Math.floor((performance.now()-t0)/1000);this.status('Live with the owner · '+Math.floor(x/60)+':'+String(x%60).padStart(2,'0'))},1000)});
      c.on('close',()=>setTimeout(()=>{if(c!==this.call)return;this.finish(this.live?'The owner ended the call':'The owner can\'t answer right now')},400));
    };
    this.peer.on('error',async e=>{
      if(e.type!=='peer-unavailable')return this.finish('Could not connect the call');
      this.call=null;
      if(Date.now()>deadline)return this.finish('The owner didn\'t answer. Try WhatsApp instead');
      if(!rang){
        rang=true;let ok=false;
        try{ok=(await fetch(RING_URL+'/api/ring',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({number:this.number,space:this.space,kind:this.voice?'voice':'video'})})).ok}catch{}
        if(!ok)return this.finish('The owner is offline right now');
        this.status('Ringing the owner\'s phone…','The owner is opening the app');
      }
      setTimeout(dial,4000);
    });
    this.peer.on('open',()=>{
      if(this.el.hidden)return this.stop();
      this.el.className='ringing';this.status('Ringing…','Waiting for the owner to answer');dial();
      this.timeout=setTimeout(()=>{if(!this.live)this.finish('No answer. Try WhatsApp instead')},65000);
    });
  }
  stop(){
    clearTimeout(this.timeout);clearInterval(this.tick);
    const c=this.call;this.call=null;try{c?.close()}catch{}
    const p=this.peer;this.peer=null;try{p?.destroy()}catch{}
    this.local?.getTracks().forEach(t=>t.stop());this.local=null;this.q('.tv-remote').srcObject=null;this.q('.tv-local').srcObject=null;
  }
  finish(msg){
    if(this.el.hidden)return;
    this.stop();this.live=false;
    this.el.className='ended';this.q('.tv-wait b').textContent=msg;this.status(msg,'');
    ['.tv-mute','.tv-cam'].forEach((c,i)=>{const b=this.q(c);b.textContent=i?'Camera off':'Mute';b.setAttribute('aria-pressed','false')});
    setTimeout(()=>{if(this.el.className==='ended')this.el.hidden=true},2400);
  }
}

// Booked / Available badge. The owner sets it in the SpaceTwinz Calls app; while that app is online
// it sends the status straight to every visitor in the tour (and updates it live).
class TourAvailability{
  constructor(onTap){
    this.el=document.createElement('button');this.el.type='button';this.el.id='availability';this.el.className='checking';this.el.hidden=true;
    this.el.innerHTML='<span class="av-dot" aria-hidden="true"></span><span class="av-text">Checking availability…</span>';
    this.el.onclick=onTap;document.body.append(this.el);
  }
  setNumber(n){
    if(n===this.number)return;this.number=n;clearTimeout(this.retry);try{this.peer?.destroy()}catch{}
    this.el.hidden=!n;if(!n)return;this.set('checking','Checking availability…');this.connect();
  }
  set(cls,text,label){this.el.className=cls;this.el.querySelector('.av-text').textContent=text;this.el.setAttribute('aria-label',(label||text)+'. Tap to contact the owner')}
  async connect(){
    clearTimeout(this.retry);
    try{
      const Peer=await TourVideoCall.prototype.loadPeer.call({});
      this.peer?.destroy();const peer=this.peer=new Peer({debug:0});
      peer.on('open',()=>{
        const c=peer.connect('spacetwinz-call-'+this.number,{reliable:true});
        c.on('data',d=>{if(d?.type!=='status')return;
          if(d.status==='booked'){const u=d.until?new Date(d.until+'T00:00:00'):null;const when=u&&!isNaN(u)?' · free from '+u.toLocaleDateString(undefined,{day:'numeric',month:'short'}):'';this.set('booked','Booked'+when)}
          else this.set('available','Available now')});
        c.on('close',()=>{this.set('unknown','Ask the owner about availability');this.later(5000)});
        setTimeout(()=>{if(this.el.className==='checking')this.offline()},8000);
      });
      peer.on('error',e=>{if(e.type==='peer-unavailable')this.offline();else this.later()});
    }catch{this.offline()}
  }
  offline(){if(this.el.className==='checking'||this.el.className==='unknown')this.set('unknown','Ask the owner about availability');this.later()}
  later(ms=15000){clearTimeout(this.retry);this.retry=setTimeout(()=>this.connect(),ms)}
}
