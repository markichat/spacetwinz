import {PROPERTY as P,spaceMap} from './property.js';
export function startGuide(sdk,nav,contact){
 const refresh=spaceMap(sdk,nav),stops=refresh();
 const box=document.createElement('section');
 box.id='meraki';box.setAttribute('aria-label','Meraki tour guide');
 box.innerHTML=`<header><button id="expand" aria-expanded="true">Ask Meraki</button><span id="place"></span><button id="sound">Voice on</button><button id="fold" aria-label="Minimize guide">−</button></header>
 <div class="body"><p role="status"></p><div class="route"><button id="walk">Guide me</button><select aria-label="Take me to"><option value="">Take me to…</option></select><button id="next">Next ›</button></div>
 <form><input aria-label="Ask Meraki" placeholder="Ask about this space…" autocomplete="off" maxlength="220" required><button id="listen" type="button">Mic</button><button type="submit" aria-label="Send request">↑</button></form></div>`;
 document.body.append(box);
 const $=s=>box.querySelector(s), list=$('select'),walk=$('#walk'),sound=$('#sound'),input=$('input');
 const voice=window.speechSynthesis, mic=window.SpeechRecognition||window.webkitSpeechRecognition;
 let audio=!!voice,auto=false,timer,version=0,index=0,expected=null,reading;
 const current=()=>nav.current?.sid;
 const available=i=>nav.sweeps.get(stops[i][1])?.enabled!==false&&nav.sweeps.has(stops[i][1]);

 function sync(){
   refresh();list.length=1;
   stops.forEach(([name],i)=>list.add(new Option(name,i)));
   walk.disabled=list.disabled=$('#next').disabled=!stops.length;
   const i=facing(current());index=i<0?0:i;
   $('#place').textContent=i<0?'':stops[i][0];
 }

 function fold(v){if(!v)sync();else{stop();$('p').textContent=''}box.classList.toggle('small',v);$('#expand').setAttribute('aria-expanded',String(!v))}
 $('#fold').onclick=()=>fold(true);$('#expand').onclick=()=>fold(!box.classList.contains('small'));
 function stop(){lead(null);version++;clearTimeout(timer);auto=false;walk.textContent='Guide me';if(reading)voice?.cancel();reading=null}
 function speak(line){
   voice?.cancel();reading=null;
   if(!audio||!line)return;
   const u=new SpeechSynthesisUtterance(line);u.lang='en-US';
   const voices=voice.getVoices(), preferred=P.voicePreference.map(n=>voices.find(v=>v.name.includes(n))).find(Boolean);
   if(preferred){u.voice=preferred;u.lang=preferred.lang}
   reading=u;u.onend=u.onerror=()=>{if(reading===u)reading=null};voice.speak(u);
 }
 function say(line){$('p').textContent=line;speak(line)}
 function label(i){index=i;$('#place').textContent=stops[i][0]}
 function describe(i){label(i);say(stops[i][4])}
 sound.hidden=!voice;sound.onclick=()=>{audio=!audio;sound.textContent=audio?'Voice on':'Muted';speak($('p').textContent)};
 function schedule(){
   const token=version,deadline=Date.now()+16000;
   function advance(){
     if(token!==version||!auto)return;
     if(reading&&Date.now()<deadline){timer=setTimeout(advance,400);return}
     if(index===stops.length-1){stop();say('That’s the full tour. Choose a view to revisit.');return}
     go(index+1,true)
   }
   timer=setTimeout(advance,7200)
 }
 async function go(i,continuous=false){
   if(!continuous)stop();
   const token=version,[name,id,y]=stops[i];
   if(!available(i)){stop();say('That view is unavailable in this scan. Choose another stop.');return}
   if(nav.busy){stop();say('Please let this move finish, then choose your next stop.');return}
   contact.hide();nav.busy=true;expected=id;
   $('p').textContent='Heading to the '+name.toLowerCase()+'…';
   try{
     // Meraki flies ahead to the next walking point first, then the visitor follows.
     const here=nav.current,there=nav.sweeps.get(id);
     if(current()!==id&&here?.position&&there?.position){
       // Turn to face the next room first, so the visitor sees where Meraki is flying.
       const dx=there.position.x-here.position.x,dz=there.position.z-here.position.z;
       try{await sdk.Camera.setRotation({x:-12,y:Math.atan2(-dx,-dz)*180/Math.PI},{speed:70})}catch{}
       if(token!==version)return;
     }
     lead(id);
     if(current()!==id&&!matchMedia('(prefers-reduced-motion: reduce)').matches)await new Promise(r=>setTimeout(r,1600));
     if(token!==version)return;
     const rotation={x:-9,y};
     if(current()!==id)await nav.walkTo(id,rotation);
     if(token!==version)return;
     await sdk.Camera.setRotation(rotation,{speed:48});
     if(token!==version)return;
     last=id;describe(i);if(auto)schedule()
   }catch(e){if(token===version){stop();say('I couldn’t reach that view. Try a floor ring or choose another stop.')}}
   finally{nav.busy=false;expected=null}
 }
 function lead(id){window.merakiLead={sid:id||null}}
 function full(){stop();auto=true;walk.textContent='Stop tour';go(0,true)}
 walk.onclick=()=>{if(auto){stop();$('p').textContent='Tour stopped.'}else full()};
 list.onchange=()=>{if(list.value!=='')go(+list.value);list.value=''};
 $('#next').onclick=()=>go((index+1)%stops.length);
  let last=current(),yaw=0;
 sdk.Camera.pose.subscribe(p=>{yaw=p.rotation.y});
 function facing(id){
   const angle=i=>Math.abs(((yaw-stops[i][2]+540)%360)-180);
   return stops.reduce((best,a,i)=>a[1]===id&&(best<0||angle(i)<angle(best))?i:best,-1)
 }
 sdk.Sweep.current.subscribe(s=>{
   if(!s.sid||s.sid===last)return;last=s.sid;
   if(expected)return;
   stop();$('p').textContent='';sync();
 });
 nav.layer.addEventListener('click',()=>{if(!nav.busy)stop()},true);
 function ask(raw){
   let q=raw.toLowerCase().trim();if(!q)return;
   stop();fold(false);input.value='';if(!stops.length)return say('The walking points are still loading. Please try again.');
   if(/^(stop|pause|quiet)\b/.test(q)){$('p').textContent='Tour paused.';return}
   if(/\b(reel|record|video|clip)\b/.test(q)&&new URLSearchParams(location.search).has('record')){$('p').textContent='Let\'s make a reel of this space.';window.dispatchEvent(new Event('meraki:reel'));return}
   if(/guide me to/.test(q))q=q.replace("guide me to","take me to");
   if(/guide me|show me around|whole|full tour|all rooms|start tour|tour the|walk me through/.test(q))return full();
   if(/next|forward/.test(q))return go((index+1)%stops.length);
   if(/go back|previous|^back$/.test(q))return go((index+stops.length-1)%stops.length);
   askBrain(raw.trim(),q);
 }
 // Meraki's brain (ChatGPT, outputs/meraki-brain) answers everything else; the local answers are the fallback.
 // Meraki's ChatGPT brain runs on the laptop for now; online, Meraki uses its built-in answers.
 const BRAIN=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?'http://localhost:8082':'';
 const chat=[];
 function mood(m){window.dispatchEvent(new CustomEvent('meraki:mood',{detail:m}))}
 async function askBrain(raw,q){
   if(!BRAIN){localAnswer(q);return}
   const asked=version;
   $('p').textContent='Thinking…';mood('thinking');
   try{
     let image=null;
     if(/\b(this|that|these|those|what is|what's|whats|identify|which one|what are)\b/.test(q)&&sdk.Renderer?.takeScreenShot){
       try{image=await sdk.Renderer.takeScreenShot({width:1024,height:768},{mattertags:false,sweeps:false})}catch{}
     }
     const here=facing(current());
     const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),25000);
     const r=await fetch(BRAIN+'/ask',{method:'POST',headers:{'content-type':'application/json'},signal:ctrl.signal,
       body:JSON.stringify({tourId:P.tourId,question:raw,place:here<0?'':stops[here][0],history:chat.slice(-6),image})});
     clearTimeout(timer);
     const d=await r.json();
     if(asked!==version)return;
     if(!r.ok||d.error)throw Error(d.error||'brain error');
     chat.push({role:'user',text:raw},{role:'assistant',text:d.answer});
     say(d.answer);mood(d.mood||'happy');
     if(d.show_contact&&P.contact)contact.show();
     const target=d.go_to?stops.findIndex(a=>a[0]===d.go_to):-1;
     if(target>=0)setTimeout(()=>{if(asked===version)go(target)},1200);
   }catch(e){
     if(asked!==version)return;
     console.warn('[meraki] brain unavailable, using local answers',e);
     mood('happy');localAnswer(q);
   }
 }
 function localAnswer(q){
   if(/where am i|this room|what.*here|describe this|look around/.test(q))return describe(facing(current())<0?index:facing(current()));
   if(/how many|price|cost|wi-?fi|parking|security|hot water|check.in|available|per night|rate|internet/.test(q))return say('That detail hasn’t been confirmed for this space.');
   if(/contact|phone|whatsapp|book|reserve|owner/.test(q)){if(!P.contact)return say('No owner contact has been added to this tour.');contact.show();return say('I’ve opened the owner’s contact details.')}
   const exact=stops.map((a,i)=>({name:a[0].toLowerCase(),i})).filter(a=>q.includes(a.name)).sort((a,b)=>b.name.length-a.name.length)[0];
   const i=exact?.i??stops.findIndex(a=>a[3].test(q));
   if(i>=0){
     if(/tell|describe|what|does|is there|about/.test(q)&&!/take me|show me|go to/.test(q))return say(stops[i][4]);
     return go(i)
   }
   if(/here|there|take me|go to|show me/.test(q)){list.focus();return say('Choose a destination under Take me to, or tap the pulsing ring where you want to go.')}
   if(/space|apartment|overview|rooms|property|about this place/.test(q))return say(P.overview||'You can explore '+stops.map(a=>a[0]).join(', ')+'.');
   const faq=P.faq.find(f=>f.words.some(w=>q.split(/[^a-z-]+/).includes(w)||q===w));
   say(faq?.answer||'I can describe the scanned spaces or take you to one. Choose a name from Take me to.')
 }
 $('form').onsubmit=e=>{e.preventDefault();ask(input.value);input.blur()};
 const listen=$('#listen');listen.hidden=!mic;listen.title='Speak a request';
 if(mic)listen.onclick=()=>{
   stop();const r=new mic();r.lang='en-US';listen.disabled=true;listen.textContent='…';
   r.onresult=e=>ask(e.results[0][0].transcript);
   r.onend=()=>{listen.disabled=false;listen.textContent='Mic'};
   r.onerror=()=>{$('p').textContent='Microphone unavailable. Type your request below.';r.onend()};
   try{r.start()}catch{r.onerror()}
 };
 sync();fold(true);
 return {toggle(){fold(!box.classList.contains('small'))}}
}
