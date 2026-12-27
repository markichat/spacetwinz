import {PROPERTY as P} from './property.js';
import {money} from './rooms.js?v=3';
import * as THREE from 'three';

// Contact details already supplied in this tour's property settings.
const GLASS_CSS=`
#owner-thought.call-fan{position:fixed;inset:auto;width:0;height:0;max-width:none;overflow:visible;background:none;box-shadow:none;border:none;padding:0;margin:0;animation:none;pointer-events:none;backdrop-filter:none;z-index:12}
#owner-thought.call-fan .fan-title,#owner-thought.call-fan .thought-close{display:none}
#owner-thought.call-fan .fan-row{display:contents}
#owner-thought.call-fan .fan-btn{position:absolute;left:-35px;top:-42px;width:70px;height:84px;margin:0;padding:0;box-sizing:border-box;border:none;background:transparent;align-items:center;justify-content:center;gap:4px;opacity:0;animation:none;transform:translate3d(0,0,0) scale(.35) rotate(0deg);pointer-events:none;touch-action:manipulation;transition:transform .28s ease-in,opacity .21s ease-in;transition-delay:calc((3 - var(--i))*16ms)}
#owner-thought.call-fan.unfold .fan-btn{transform:translate3d(var(--fan-x),var(--fan-y),0) scale(var(--fan-scale,1));opacity:1;pointer-events:auto;transition:transform .36s cubic-bezier(.2,.85,.32,1),opacity .16s;transition-delay:calc(var(--i)*58ms)}
#owner-thought.call-fan .fan-ic{flex:none;animation:none}
#owner-thought.call-fan .fan-lb{box-sizing:border-box;border-radius:999px;white-space:nowrap}
#owner-thought.call-fan .fan-note:not(:empty){position:absolute;left:var(--note-x);top:var(--note-y);transform:translate(-50%,-50%);width:max-content;max-width:166px;padding:7px 11px;margin:0;background:#ffffffed;border-radius:14px;color:#143432;font:600 12px system-ui;text-align:center}
#owner-thought.call-fan .fan-btn:hover .fan-ic{transform:scale(1.055)}
#owner-thought.call-fan .fan-btn:focus-visible .fan-ic{outline:3px solid #fff;box-shadow:0 0 0 6px #096556}

#owner-thought.call-fan .orbit{display:none}
#owner-thought.call-fan .fan-call{--tint:0,91,98;--rim:121,255,245}
#owner-thought.call-fan .fan-video{--tint:49,73,171;--rim:181,210,255}
#owner-thought.call-fan .fan-direct{--tint:7,123,74;--rim:162,255,193}
#owner-thought.call-fan .fan-book{--tint:176,92,14;--rim:255,214,160}
#owner-thought.call-fan .fan-btn{gap:4px}
#owner-thought.call-fan .fan-btn .fan-ic{position:relative;width:58px;height:58px;border-radius:50%;isolation:isolate;overflow:hidden;box-sizing:border-box;
border:1px solid #fffc;color:#fff;
-webkit-backdrop-filter:blur(7px) saturate(1.48);backdrop-filter:blur(7px) saturate(1.48);
background:radial-gradient(circle at 50% 50%,rgba(var(--tint),.58) 0%,rgba(var(--tint),.71) 54%,rgba(var(--rim),.28) 60%,#fff7 63%,#25424460 65%,#fff9 70%,#fff2 72%);
box-shadow:0 6px 11px #25191136,0 1px 2px #00161e45,inset 1px 2px 2px #ffffffd9,inset -1px -2px 2px #fff9,inset 0 0 0 2px #24454644;
transition:transform .21s cubic-bezier(.19,1.35,.42,1),filter .22s}
#owner-thought.call-fan .fan-ic:before,.fan-ic:after{content:"";position:absolute;inset:4px;border-radius:50%;pointer-events:none}
#owner-thought.call-fan .fan-ic:before{background:radial-gradient(ellipse at 25% 12%,#fff9,transparent 31%),radial-gradient(ellipse at 72% 91%,rgba(var(--rim),.85),transparent 40%),linear-gradient(130deg,#fff3,transparent 43%,#ffffff15);box-shadow:inset 0 1px 3px #fff9,inset 0 -2px 4px #ffffff77,inset 0 0 8px rgba(var(--tint),.65);border:1px solid #fffb}
#owner-thought.call-fan .fan-ic:after{inset:0;background:conic-gradient(from 294deg,transparent 0deg,#ffff 17deg,transparent 40deg,transparent 82deg,#ffffffaa 110deg,transparent 125deg,transparent 170deg,#ffff 198deg,transparent 220deg,transparent 325deg,#fff9 343deg,transparent);-webkit-mask:radial-gradient(circle,transparent 61%,#000 65%,#000 68%,transparent 70%);mask:radial-gradient(circle,transparent 61%,#000 65%,#000 68%,transparent 70%);transition:transform .52s}
#owner-thought.call-fan .fan-ic svg{width:25px;height:25px;position:relative;filter:drop-shadow(0 1px 2px rgba(var(--tint),.72))}
#owner-thought.call-fan .fan-btn:hover .fan-ic:after{transform:rotate(68deg)}
#owner-thought.call-fan .fan-btn:hover .fan-ic{filter:saturate(1.2) brightness(1.09)}
#owner-thought.call-fan .fan-btn:active .fan-ic{transform:scale(.91)!important;filter:brightness(.91);transition-duration:.09s}
#owner-thought.call-fan .fan-lb{color:#0d2829;background:linear-gradient(155deg,#fffef9ed,#f7f6efd1 58%,#fff9);backdrop-filter:blur(13px) saturate(1.35);-webkit-backdrop-filter:blur(13px) saturate(1.35);border:1px solid #fffe;box-shadow:inset 0 1px 1px white,0 2px 6px #17242725;font:700 13px/1.15 system-ui,sans-serif;letter-spacing:-.24px;padding:3px 10px}
@media(prefers-reduced-motion:reduce){.fan-ic:after{transition:none}}

@media(max-width:620px){body:has(#owner-thought.call-fan:not([hidden])) #availability{visibility:hidden}#availability{max-width:calc(100vw - 175px);font-size:12px}}
@media(prefers-reduced-motion:reduce){#owner-thought.call-fan .fan-btn,#owner-thought.call-fan .fan-ic,#owner-thought.call-fan .fan-ic:after{transition:none!important}}
`;
const glassGlyphs=[
'<path d="M4 14v-3a8 8 0 1 1 16 0v3M4 12h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 1-2Zm16 0h-2a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-1-2ZM19 19q0 3-7 3"/>',
'<rect x="2" y="5" width="13" height="14" rx="3"/><path d="m15 10 5.5-3.5q1-.6 1 .6v9.8q0 1.2-1 .6L15 14z"/>',
'<path fill="currentColor" stroke="none" d="M6.5 2.6c.8-.4 1.6-.1 2 .7l2.1 4.5c.3.6.1 1.2-.3 1.7L8.6 11q1.3 3.2 4.5 4.6l1.6-1.8c.4-.5 1.1-.6 1.7-.3l4.4 2.1c.8.4 1.1 1.1.8 2-1.2 3.1-3.1 4.4-5.8 3.8C9.3 20 4 14.5 2.6 8.2 2 5.6 3.3 3.6 6.5 2.6Z"/>',
'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M9 14.8l2 2 4-4"/>'];
function paintGlass(element,index){
 const icon=element.querySelector('.fan-ic');
 icon.setAttribute('aria-hidden','true');
 icon.innerHTML='<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">'+glassGlyphs[index]+'</svg>';
}


export class ContactThought {
  constructor(robot,camera,{propertyName='Matwale Airbnb'}={}){
    this.robot=robot;this.camera=camera;this.open=false;
    this.el=document.createElement('aside');this.el.id='owner-thought';this.el.hidden=true;
    this.el.setAttribute('aria-label','Owner contact');this.el.setAttribute('aria-live','polite');
    // Contact actions rise above the stationary lower-left trigger.
    this.el.className='call-fan';
    this.el.innerHTML='<button class="thought-close" aria-label="Close">×</button><p class="fan-title">Talk to the owner</p><div class="fan-row">'
      +'<button type="button" class="fan-btn fan-call" style="--i:0"><span class="fan-ic" aria-hidden="true">📞</span><span class="fan-lb">Call</span></button>'
      +'<button type="button" class="fan-btn fan-video" style="--i:1"><span class="fan-ic" aria-hidden="true">📹</span><span class="fan-lb">Video</span></button>'
      +'<a class="fan-btn fan-direct" style="--i:2" target="_blank" rel="noopener noreferrer"><span class="fan-ic" aria-hidden="true">↗</span><span class="fan-lb">Direct</span></a>'
      +'<button type="button" class="fan-btn fan-book" style="--i:3"><span class="fan-ic" aria-hidden="true">📅</span><span class="fan-lb">Book</span></button>'
      +'</div><p class="fan-note" aria-live="polite"></p>';
    this.el.querySelector('.thought-close').onclick=()=>this.hide();
    this.video=new TourVideoCall(this.robot,{space:propertyName});
    this.el.querySelector('.fan-call').onclick=()=>{this.hide();this.video.start({voice:true})};
    this.el.querySelector('.fan-video').onclick=()=>{this.hide();this.video.start()};
    this.chat=new TourChat({space:propertyName});
    this.el.querySelector('.fan-book').onclick=()=>{this.hide();this.chat.open('book')};
    this.setDirect('');
    this.availability=new TourAvailability(()=>this.show());
    this.chat.availability=this.availability;
    // Which owner to dial: ?call=… in the link, else the dashboard's published list, else property.js.
    const fromLink=String(new URLSearchParams(location.search).get('call')||'').replace(/\D/g,'');
    if(fromLink)this.setOwner(fromLink);
    else fetch((/(^|\.)spacetwinz\.com$/.test(location.hostname)?'/spaces.json':'https://markichat.github.io/spacetwinz/call/spaces.json')+'?t='+Math.floor(Date.now()/60000),{cache:'no-store'})
      .then(r=>r.json()).then(d=>{const m=(d.spaces||[]).find(x=>x.tourId===P.tourId);this.setOwner(m?m.number:P.ownerCallNumber);
        if(m?.name&&P.propertyName==='Virtual tour'){const st=document.getElementById('space-sticker');if(st)st.textContent=m.name;document.title=m.name+' · Meraki';const t=document.getElementById('startTitle');if(t)t.textContent=m.name;this.video.space=m.name;this.chat.space=m.name}})
      .catch(()=>this.setOwner(P.ownerCallNumber));
    document.body.append(this.el);
    const sheet=document.createElement('style');sheet.textContent=GLASS_CSS;document.head.append(sheet);
    this.glassButtons=Array.from(this.el.querySelectorAll('.fan-btn'));
    this.glassButtons.forEach((button,index)=>paintGlass(button,index));
    document.addEventListener('pointerdown',e=>{if(this.open&&!this.el.contains(e.target)&&!e.target.closest?.('#tour-contact,#availability'))this.hide()},true);
    window.addEventListener('blur',()=>this.hide());
    this.el.querySelector('.fan-direct').addEventListener('click',()=>setTimeout(()=>this.hide(),0));
    this.el.addEventListener('keydown',e=>{
      if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();
      const buttons=this.glassButtons.filter(b=>!b.hidden);
      if(buttons.length)buttons[(buttons.indexOf(e.target)+buttons.length+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1))%buttons.length].focus()
    });
    window.addEventListener('keydown',event=>{if(event.key==='Escape'&&this.open){this.hide();document.getElementById('tour-contact')?.focus({preventScroll:true})}});
  }
  setOwner(n){
    n=String(n||'').replace(/\D/g,'').slice(0,12);this.video.number=n;this.availability.setNumber(n);
    this.el.querySelectorAll('.fan-call,.fan-video,.fan-book').forEach(b=>b.hidden=!n);this.setDirect(n);this.chat.setNumber(n);
    this.el.querySelector('.fan-note').textContent=n?'':'Calls aren\'t set up for this space yet';
  }
  // Direct: the owner's own phone if their call number is a phone number, else the tour's WhatsApp contact.
  setDirect(n){
    const a=this.el.querySelector('.fan-direct'),wa=String(P.contact||'').replace(/\D/g,'');
    const phone=/^0\d{9}$/.test(n)?'+256'+n.slice(1):/^256\d{9}$/.test(n)?'+'+n:'';
    if(phone){a.href='tel:'+phone;a.removeAttribute('target');a.setAttribute('aria-label','Phone the owner directly');a.querySelector('.fan-ic').textContent='☎'}
    else if(wa){a.href='https://wa.me/'+wa;a.target='_blank';a.setAttribute('aria-label','WhatsApp the owner');a.querySelector('.fan-ic').textContent='↗'}
    a.hidden=!phone&&!wa;paintGlass(a,2);
  }
  show(){
    if(this.open)return;
    this.open=true;document.body.classList.add('contacts-open');clearTimeout(this.hideTimer);
    this.el.hidden=false;this.el.inert=false;
    this.positionFan();
    this.el.getBoundingClientRect();
    this.el.classList.add('unfold');
    this.glassButtons.find(b=>!b.hidden)?.focus({preventScroll:true});

    document.getElementById('tour-contact')?.setAttribute('aria-expanded','true');
  }
  hide(){
    if(!this.open)return;
    this.open=false;document.body.classList.remove('contacts-open');this.el.classList.remove('unfold');this.el.inert=true;
    const trigger=document.getElementById('tour-contact');
    trigger?.setAttribute('aria-expanded','false');
    this.hideTimer=setTimeout(()=>{if(!this.open)this.el.hidden=true},matchMedia('(prefers-reduced-motion: reduce)').matches?0:360);
  }
  toggle(){this.open?this.hide():this.show()}
  update(active){if(!active){if(this.open)this.hide();return}if(this.open)this.positionFan()}
  positionFan(){
    const rect=document.getElementById('tour-contact')?.getBoundingClientRect();
    if(!rect?.width)return;
    const buttons=this.glassButtons.filter(b=>!b.hidden);
    const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
    const key=[x,y,innerWidth,innerHeight,buttons.length].join(':');
    if(this.lastFrame===key)return;
    this.lastFrame=key;
    const space=Math.max(90,rect.top-78);
    // Stack upward, adding columns only on short displays.
    const rows=Math.max(1,Math.min(buttons.length,Math.floor(space/72)));
    const cols=Math.ceil(buttons.length/rows);
    const scale=Math.min(1,space/(rows*94),(innerWidth-x-6)/(Math.max(1,cols)*82));
    this.el.style.left=x+'px';this.el.style.top=y+'px';
    this.el.style.setProperty('--fan-scale',scale);
    buttons.forEach((btn,i)=>{
      btn.style.setProperty('--i',i);
      btn.style.setProperty('--fan-x',Math.floor(i/rows)*82*scale+'px');
      btn.style.setProperty('--fan-y',-(rect.height/2+10+(i%rows+.5)*94*scale)+'px');
    });
    this.el.style.setProperty('--note-x','38px');
    this.el.style.setProperty('--note-y',-(rect.height/2+40+Math.min(rows,buttons.length)*94*scale)+'px');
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
// The owner receives it in the SpaceTwinz Calls app (https://tours.spacetwinz.com/call/).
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
    // Wake the owner's phone via the ringing server (app closed, or asleep in the background).
    const wake=async()=>{
      if(rang)return true;rang=true;let ok=false;
      try{ok=(await fetch(RING_URL+'/api/ring',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({number:this.number,space:this.space,kind:this.voice?'voice':'video'})})).ok}catch{}
      if(ok)this.status('Ringing the owner\'s phone…','The owner is opening the app');
      return ok;
    };
    setTimeout(()=>{if(!this.live&&this.peer&&!this.peer.destroyed&&!this.el.hidden)wake()},6000);
    this.peer.on('error',async e=>{
      if(e.type!=='peer-unavailable')return this.finish('Could not connect the call');
      this.call=null;
      if(Date.now()>deadline)return this.finish('The owner didn\'t answer. Try WhatsApp instead');
      if(!rang&&!(await wake()))return this.finish('The owner is offline right now');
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
          this.show(d)});
        c.on('close',()=>{this.set('unknown','Ask the owner about availability');this.later(5000)});
        setTimeout(()=>{if(this.el.className==='checking')this.offline()},8000);
      });
      peer.on('error',e=>{if(e.type==='peer-unavailable')this.offline();else this.later()});
    }catch{this.offline()}
  }
  show(d){
    this.state={status:d.status,until:d.status==='booked'?d.until||'':''};
    if(d.status==='booked'){const u=d.until?new Date(d.until+'T00:00:00'):null;const when=u&&!isNaN(u)?' · free from '+u.toLocaleDateString(undefined,{day:'numeric',month:'short'}):'';this.set('booked','Booked'+when)}
    else this.set('available','Available now');
  }
  // Owner's app is closed: use the last Booked / Available choice kept by our server.
  async offline(){
    if(this.el.className==='checking'||this.el.className==='unknown'){
      try{const d=await (await fetch(RING_URL+'/api/status?number='+this.number,{cache:'no-store'})).json();if(d.status==='booked'||d.status==='available'){this.show(d);return this.later(30000)}}catch{}
      this.set('unknown','Ask the owner about availability');
    }
    this.later();
  }
  later(ms=15000){clearTimeout(this.retry);this.retry=setTimeout(()=>this.connect(),ms)}
}

// Text the owner and send booking requests, without leaving the tour.
// Messages are kept by our server (RING_URL) and alert the owner's SpaceTwinz Calls app, even when it is closed.
// This browser keeps its own conversation id, so the visitor sees the owner's replies when they come back.
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mem={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
const niceDate=d=>{const x=new Date(d+'T00:00:00');return isNaN(x)?d:x.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'})};
class TourChat{
  constructor({space=''}={}){
    this.space=space;this.number='';this.thread=null;this.mode='text';this.onUnread=()=>{};this.rooms=[];this.whatsapp='';this.pick='';
    const me=JSON.parse(mem.get('st-chat-me')||'{}');
    this.el=document.createElement('section');this.el.id='tour-chat';this.el.hidden=true;this.el.setAttribute('role','dialog');this.el.setAttribute('aria-label','Message the owner');
    this.el.innerHTML=`<header><div><b class="tc-title">Message the owner</b><small class="tc-sub"></small></div><button type="button" class="tc-close" aria-label="Close">×</button></header>
<div class="tc-log" aria-live="polite"></div>
<form class="tc-book" hidden>
 <p class="tc-avail" hidden></p>
 <label class="tc-roomsel" hidden>Room<select name="room"></select></label>
 <div class="tc-two"><label>From<input type="date" name="from" required></label><label>Until <i>(optional)</i><input type="date" name="to"></label></div>
 <div class="tc-two"><label>Guests<input type="number" name="guests" min="1" max="999" inputmode="numeric" placeholder="2"></label><label>Your name<input name="name" maxlength="40" autocomplete="name" required></label></div>
 <label>Phone or WhatsApp<input name="contact" maxlength="30" inputmode="tel" autocomplete="tel" placeholder="e.g. 0772 000 000" required></label>
 <label>Anything the owner should know <i>(optional)</i><textarea name="note" maxlength="600" rows="2"></textarea></label>
 <p class="tc-est" hidden></p>
 <button type="submit" class="tc-primary">Send booking request</button>
 <p class="tc-fine">The owner confirms or declines in their SpaceTwinz app. You pay nothing until they accept.</p>
</form>
<form class="tc-pay" hidden>
 <b class="tc-paytitle"></b><p class="tc-paynote" aria-live="polite"></p>
 <div class="tc-payrow"><input name="phone" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="0772 000 000" aria-label="MTN MoMo number that will pay" required><button type="submit">Pay with MoMo</button></div>
</form>
<form class="tc-send">
 <div class="tc-me" hidden><input name="name" maxlength="40" autocomplete="name" placeholder="Your name"><input name="contact" maxlength="30" inputmode="tel" autocomplete="tel" placeholder="Phone (optional)"></div>
 <div class="tc-row"><textarea name="text" rows="1" maxlength="1000" placeholder="Write a message…" aria-label="Message" required></textarea><button type="submit" class="tc-go" aria-label="Send">➤</button></div>
</form>
<p class="tc-err" role="alert" hidden></p>
<a class="tc-wa" hidden target="_blank" rel="noopener">Also send it on WhatsApp ↗</a>`;
    document.body.append(this.el);
    const q=c=>this.el.querySelector(c);this.q=q;
    this.log=q('.tc-log');this.book=q('.tc-book');this.send=q('.tc-send');this.payBox=q('.tc-pay');
    this.payBox.onsubmit=e=>{e.preventDefault();this.payNow()};
    q('.tc-close').onclick=()=>this.close();
    this.el.addEventListener('keydown',e=>{if(e.key==='Escape')this.close()});
    for(const f of [this.book,this.send]){f.name.value=me.name||'';f.contact.value=me.contact||''}
    const ta=this.send.text;
    ta.addEventListener('input',()=>{ta.style.height='auto';ta.style.height=Math.min(110,ta.scrollHeight)+'px'});
    ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();this.send.requestSubmit()}});
    this.send.onsubmit=e=>{e.preventDefault();const t=ta.value.trim();if(!t)return;this.post({text:t,name:this.send.name.value,contact:this.send.contact.value}).then(ok=>{if(ok){ta.value='';ta.style.height='auto'}})};
    for(const n of ['from','to','room'])this.book[n].addEventListener('change',()=>this.estimate());
    this.book.onsubmit=e=>{e.preventDefault();const f=this.book;
      if(f.to.value&&f.to.value<=f.from.value)return this.error('“Until” must be after the “From” date');
      const booking={from:f.from.value,to:f.to.value,guests:f.guests.value,room:this.rooms.length?f.room.value:''};
      this.post({text:f.note.value.trim(),name:f.name.value,contact:f.contact.value,booking}).then(ok=>{if(ok){f.note.value='';this.show('text');this.handoff(booking,f.name.value)}})};
    this.toast=document.createElement('button');this.toast.type='button';this.toast.id='tc-toast';this.toast.hidden=true;this.toast.onclick=()=>this.open('text');document.body.append(this.toast);
  }
  key(){return 'st-chat-'+this.number}
  setNumber(n){
    if(n===this.number)return;this.number=n;this.thread=null;clearTimeout(this.timer);
    this.convo=mem.get(this.key())||'';if(this.convo)this.poll(true);
  }
  set space(v){this._space=v;if(this.q)this.q('.tc-sub').textContent=v||''}get space(){return this._space}
  open(mode='text',opts={}){
    if(!this.number)return;this.pick=opts.room||'';this.q('.tc-wa').hidden=true;this.el.hidden=false;this.toast.hidden=true;this.onUnread(false);this.q('.tc-sub').textContent=this.space||'';
    this.show(mode==='book'&&!(this.thread?.booking?.state==='pending')?'book':'text');
    if(mode==='book'&&this.thread?.booking?.state==='pending')this.error('Your booking request is waiting for the owner. You can add a message below.',true);
    this.poll(true);
  }
  close(){this.el.hidden=true;this.error('');this.schedule()}
  show(mode){
    this.mode=mode;const book=mode==='book';
    this.q('.tc-title').textContent=book?(this.rooms.length?'Book a room':'Book this space'):'Message the owner';
    this.book.hidden=!book;this.send.hidden=book;this.log.hidden=book&&!this.thread?.msgs?.length;this.error('');
    const f=this.book;
    if(book){
      const today=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);f.from.min=today;f.to.min=today;
      const st=this.availability?.state,av=this.q('.tc-avail');
      const sel=f.room,rs=this.rooms;this.q('.tc-roomsel').hidden=!rs.length;
      if(rs.length){sel.innerHTML=rs.map(r=>`<option value="${esc(r.name)}">${esc(r.name)}${r.price?' · '+esc(money(r.price,r.currency))+' / night':''}</option>`).join('')+'<option value="">Any room / not sure</option>';
        sel.value=rs.some(r=>r.name===this.pick)?this.pick:(rs.length===1?rs[0].name:'')}
      this.estimate();
      av.hidden=st?.status!=='booked';if(st?.status==='booked')av.textContent='Currently booked'+(st.until?' until '+niceDate(st.until)+'. Pick dates after that, or ask the owner.':'. Ask the owner for free dates.');
      setTimeout(()=>(f.from.value?f.name.value?f.contact:f.name:f.from).focus(),50);
    }else{
      this.q('.tc-me').hidden=!!(this.thread?.msgs?.length&&this.send.name.value.trim());
      setTimeout(()=>this.send.text.focus(),50);
    }
    this.render();
  }
  // Price estimate for the picked room and dates.
  estimate(){
    const f=this.book,e=this.q('.tc-est'),r=this.rooms.find(x=>x.name===f.room.value);
    const n=f.from.value&&f.to.value>f.from.value?Math.round((new Date(f.to.value)-new Date(f.from.value))/864e5):0;
    e.hidden=!(r&&r.price);if(e.hidden)return;
    const momo=(r.currency||'UGX')==='UGX'?' Pay after the owner accepts.':'';
    e.textContent=n?`${n} night${n>1?'s':''} × ${money(r.price,r.currency)} = ${money(r.price*n,r.currency)}.${momo}`:`${money(r.price,r.currency)} per night. Pick your dates to see the total.`;
  }
  // After a booking request: offer to send the same request on WhatsApp too.
  handoff(b,name){
    const n=this.whatsapp||(/^0\d{9}$/.test(this.number)?'256'+this.number.slice(1):/^256\d{9}$/.test(this.number)?this.number:'');
    const a=this.q('.tc-wa');if(!n){a.hidden=true;return}
    const t=`Hello, I'm ${name||'a guest'}. I saw ${this.space||'your place'} on SpaceTwinz and sent a booking request:${b.room?'\nRoom: '+b.room:''}\nDates: ${niceDate(b.from)}${b.to?' to '+niceDate(b.to):''}${b.guests?'\nGuests: '+b.guests:''}`;
    a.href='https://wa.me/'+n+'?text='+encodeURIComponent(t);a.hidden=false;
  }
  error(t,info){const e=this.q('.tc-err');e.hidden=!t;e.textContent=t||'';e.classList.toggle('info',!!info)}
  async post(body){
    if(this.busy)return false;this.busy=true;this.error('');
    const btn=(body.booking?this.book:this.send).querySelector('[type=submit]');btn.disabled=true;
    if(!this.convo){const a=crypto.getRandomValues(new Uint8Array(12));this.convo=Array.from(a,x=>x.toString(36).padStart(2,'0')).join('').slice(0,24);mem.set(this.key(),this.convo)}
    mem.set('st-chat-me',JSON.stringify({name:body.name?.trim()||'',contact:body.contact?.trim()||''}));
    let ok=false;
    try{
      const r=await fetch(RING_URL+'/api/send',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({number:this.number,convo:this.convo,space:this.space,...body})});
      const d=await r.json().catch(()=>({}));
      if(r.ok){ok=true;this.thread=d.thread;this.seenCount=this.ownerCount();this.render(true);this.schedule()}else this.error(d.error||'Couldn’t send. Please try again.');
    }catch{this.error('No internet connection. Please try again.')}
    btn.disabled=false;this.busy=false;return ok;
  }
  // MTN MoMo: shown once the owner accepts with a price. The visitor approves with their PIN on their own phone, never here.
  async payNow(){
    if(this.paying)return;this.paying=true;this.error('');const btn=this.payBox.querySelector('button');btn.disabled=true;
    try{
      const r=await fetch(RING_URL+'/api/pay',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({number:this.number,convo:this.convo,phone:this.payBox.phone.value})});
      const d=await r.json().catch(()=>({}));
      if(r.ok){this.thread=d.thread;this.render(true);this.schedule()}else this.error(d.error||'Couldn’t start the payment. Please try again.');
    }catch{this.error('Connection lost. Wait a moment before trying again: if a MoMo prompt appears on your phone, it is this booking.')}
    btn.disabled=false;this.paying=false;
  }
  drawPay(){
    const p=this.thread?.pay,box=this.payBox;box.hidden=!p||this.mode==='book';if(!p)return;
    box.className='tc-pay '+p.state;const amt=money(p.amount,p.currency),q=c=>box.querySelector(c);
    q('.tc-paytitle').textContent=(p.test?'TEST, no real money · ':'')+(p.state==='paid'?'✓ Paid '+amt:p.state==='pending'?'Check your phone':'Pay '+amt+' with MTN MoMo');
    q('.tc-paynote').textContent=p.state==='paid'?(p.receipt?'MTN reference '+p.receipt:'Payment received.'):p.state==='pending'?'Enter your MoMo PIN on your phone to approve '+amt+'. This updates by itself.':p.state==='failed'?p.reason+' You can try again.':'You’ll get a prompt on your phone. Never type your PIN here.';
    q('.tc-payrow').hidden=p.state==='paid'||p.state==='pending';
    if(!box.phone.value&&document.activeElement!==box.phone)box.phone.value=this.book.contact.value||this.send.contact.value||'';
  }
  ownerCount(){return (this.thread?.msgs||[]).filter(m=>m.from==='owner').length}
  async poll(now){
    clearTimeout(this.timer);if(!this.convo||!this.number)return;
    try{
      const r=await fetch(RING_URL+'/api/thread?number='+this.number+'&convo='+this.convo,{cache:'no-store'});
      if(r.status===404){if(!this.thread){this.convo='';mem.set(this.key(),'')}}
      else if(r.ok){const d=await r.json();const before=JSON.stringify([this.thread?.msgs||[],this.thread?.pay]);this.thread=d;
        if(JSON.stringify([d.msgs,d.pay])!==before)this.render(true);
        const n=this.ownerCount();if(this.seenCount===undefined)this.seenCount=Number(mem.get(this.key()+'-seen')||0);
        if(n>this.seenCount){if(this.el.hidden){this.onUnread(true);this.toast.textContent='💬 The owner replied · tap to read';this.toast.hidden=false}else{this.seenCount=n;mem.set(this.key()+'-seen',n)}}}
    }catch{}
    this.schedule();
  }
  schedule(){clearTimeout(this.timer);if(!this.convo)return;const fresh=Date.now()-(this.thread?.msgs?.slice(-1)[0]?.at||0)<36e5;
    this.timer=setTimeout(()=>this.poll(),this.el.hidden?(fresh?15000:60000):4000)}
  render(scroll){
    this.drawPay();
    const msgs=this.thread?.msgs||[];
    if(!msgs.length){this.log.innerHTML='<p class="tc-empty">Ask about prices, dates or anything you see in the tour. The owner gets your message on their phone.</p>';if(this.mode==='book')this.log.hidden=true;return}
    if(this.mode!=='book')this.log.hidden=false;
    const bk=this.thread.booking;
    this.log.innerHTML=msgs.map(m=>{
      const time=new Date(m.at).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'});
      let card='';
      if(m.booking){const b=m.booking,state=bk&&bk.from===b.from?bk.state:'pending';
        card=`<div class="tc-card ${state}"><b>📅 Booking request</b><span>${b.room?esc(b.room)+' · ':''}${esc(niceDate(b.from))}${b.to?' → '+esc(niceDate(b.to)):''}${b.guests?' · '+b.guests+' guest'+(b.guests>1?'s':''):''}</span><em>${state==='accepted'?(this.thread.pay&&this.thread.pay.state!=='paid'?'✓ Accepted · payment due':this.thread.pay?'✓ Confirmed and paid':'✓ Confirmed by the owner'):state==='declined'?'✕ Not available':'Waiting for the owner…'}</em></div>`}
      return `<div class="tc-msg ${m.from==='owner'?'them':'me'}${m.system?' sys':''}">${card}${m.text?'<p>'+esc(m.text)+'</p>':''}<small>${m.from==='owner'?'Owner · ':''}${time}</small></div>`;
    }).join('')+(this.thread.seen&&msgs[msgs.length-1].from==='visitor'?'<small class="tc-seen">Seen by the owner</small>':'');
    if(scroll)this.log.scrollTop=this.log.scrollHeight;
  }
}

