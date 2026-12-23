// =============================================================
//  PROPERTY INFORMATION  –  edit this file for each tour
//  (Open it with Notepad. Only change the text inside the quotes.)
// =============================================================
const matwale = {
  tourId: 'Qvn1JgRygFw',
  sdkKey: 'yuqz3ki5r4uhgmerz7im9rwka',

  guideName: 'Meraki',

  // Meraki's look: 'cartoon', 'hologram', 'neon' or 'solid' (glossy 3D)
  amaniStyle: 'cartoon',
  propertyName: 'Matwale Airbnb',

  greeting: "Hello and welcome to Matwale Airbnb! I'm Meraki, your SpaceTwinz guide. Walk around and I'll come with you. You can ask me anything about this place.",

  // Short descriptions the guide says when the visitor enters a room.
  // The left side must match the room name in your Matterport tour (not case-sensitive).
  rooms: {
    'living room': "This is the living room. A big, comfortable sectional sofa with warm mustard cushions, high ceilings, and original African artwork on the walls.",
    'kitchen':     "Here is the kitchen, ready for you to cook your own meals during your stay.",
    'bedroom':     "This is a bedroom: quiet, clean and ready for a good night's sleep.",
    'bathroom':    "Here's the bathroom, with a modern tiled finish.",
    'dining room': "This is the dining area, perfect for sharing meals.",
    'hallway':     "This hallway connects the rooms of the apartment.",
    'balcony':     "Step out onto the balcony for some fresh air."
  },

  // Things the guide says when the room has no name in the tour.
  genericLines: [
    "Take a look around this space.",
    "Notice the clean finishes and the natural light.",
    "Follow me, there's more to see.",
    "This is one of my favourite spots in the apartment."
  ],

  // FACTS the guide can use to answer questions. Add or change freely.
  // Anything marked [ADD] is a placeholder: replace it with the real detail.
  facts: [
    "Name: Matwale Airbnb, a furnished short-stay apartment in Uganda.",
    "Living room: large grey sectional sofa with mustard, white and grey cushions, coffee table, rug, high ceiling with decorative cornice, original African paintings.",
    "Floors are tiled; doors are solid wood.",
    "Bedrooms: [ADD number of bedrooms and bed sizes]",
    "Bathrooms: [ADD number of bathrooms, hot shower?]",
    "Price per night: [ADD price in UGX/USD]",
    "Location / neighbourhood: [ADD area, nearby landmarks]",
    "Wi-Fi: [ADD yes/no and speed]",
    "Parking: [ADD details]",
    "Security: [ADD e.g. gated compound, guard, CCTV]",
    "Check-in / check-out: [ADD times]",
    "Booking: on Airbnb or directly via WhatsApp +256 731 518 731, phone 0771 405 271, email matwalehub@gmail.com."
  ],

  // Simple question → answer pairs (used when no AI key is set).
  // 'words' = any of these words in the question triggers the answer.
  faq: [
    { words: ['book', 'booking', 'reserve', 'contact', 'whatsapp', 'call', 'phone'],
      answer: "You can book on Airbnb, or message us directly on WhatsApp at +256 731 518 731. You can also call 0771 405 271." },
    { words: ['price', 'cost', 'how much', 'rate', 'night', 'charge'],
      answer: "For current prices and availability, please message us on WhatsApp at +256 731 518 731 and we'll reply quickly." },
    { words: ['wifi', 'wi-fi', 'internet'],
      answer: "Please ask our team on WhatsApp for the Wi-Fi details for your dates." },
    { words: ['where', 'location', 'located', 'address', 'area'],
      answer: "The apartment is in Uganda. Message us on WhatsApp at +256 731 518 731 for the exact location and directions." },
    { words: ['sofa', 'seat', 'living', 'lounge'],
      answer: "The living room has a large grey sectional sofa with mustard cushions. There's plenty of space to relax with family or friends." },
    { words: ['art', 'painting', 'picture'],
      answer: "The paintings are original African art pieces. They give the apartment a warm, local character." },
    { words: ['who are you', 'your name', 'spacetwinz'],
      answer: "I'm Meraki, the virtual guide from SpaceTwinz. We create 3D virtual tours of buildings across East Africa." }
  ],

  // Voice: the first name found on the computer is used. "Asilia" is a natural Kenyan-English
  // female voice (Microsoft Edge). Open the tour in Microsoft Edge for the most natural voices.
  voicePreference: [
    'Asilia', 'Imani', 'Ezinne', 'Leah',          // East / West / South African English (Edge)
    'Ava', 'Emma', 'Jenny', 'Aria', 'Sonia', 'Libby', 'Natasha', 'Clara', // other natural voices (Edge)
    'Google UK English Female', 'Google US English', // Chrome
    'Zira', 'Hazel', 'Susan'                        // built-in Windows voices
  ],

  // OPTIONAL: paste a Claude API key here to let the guide answer ANY question
  // intelligently using the facts above. Keep it empty ('') to use the simple FAQ.
  // Only use this on your own computer: never put a key on a public website.
  claudeApiKey: ''
};



// Verified against the six Matwale panoramas. The bedroom and bathroom share a landing.
const stops=[
 ['Living room','2tg0mp8biw6tbh3thnt31prqd',0,/living|lounge|sofa|couch|seating|artwork|paintings?|window|start/,'The grey sectional wraps around the corner by the window. Look above the mustard cushions for three small paintings.'],
 ['TV corner','psp2bmbb6i8es78fyu5dcwsyb',178,/tv|television|guitar|entertainment|music/,'The television sits on a low wooden console opposite the sofa. There’s a guitar beside the dining chairs.'],
 ['Dining area','b0hez73c4q5ip3c3xwitkwzsb',130,/dining|dinner|table|eat|breakfast/,'The wooden dining table sits between the kitchen and lounge. From here you can see across to the bright living room window.'],
 ['Kitchen','x3a869ffh6t4tt2k6ysyu4gsc',155,/kitchen|cook|sink|fridge|refrigerator|counter/,'The kitchen has a sink by the window, overhead wooden cupboards and a refrigerator alongside the counter.'],
 ['Hallway','p6aw2m9e4pqwer9wyuyyp3gub',0,/hall|corridor|passage/,'The short passage beside the sofa leads to the bathroom and bedroom doors.'],
 ['Bathroom','ap7tqnbw6u36u3wmr3x9mrk3d',0,/bath|shower|toilet|washroom|restroom/,'From the doorway you can see the patterned tiles, a mirror above the basin and a high window.'],
 ['Bedroom door','ap7tqnbw6u36u3wmr3x9mrk3d',-119,/bed|sleep/,'You can see the bed through this door. The scan stops at the threshold, so this is the closest view.']
];

const params=new URLSearchParams(location.search);
// Tours with a short address on tours.spacetwinz.com (e.g. tours.spacetwinz.com/matwale/).
const catalog=[{"tourId": "Qvn1JgRygFw", "name": "Matwale Airbnb", "number": "0771405271", "slug": "matwale"}, {"tourId": "AXGWGTXQXgP", "name": "Uganda Martyrs University", "number": "", "slug": "umu"}, {"tourId": "ynEeWje4BpL", "name": "Sierra Café · Reception & Hall", "number": "0771405271", "slug": "sierra-reception"}, {"tourId": "zd9mKnrW6T7", "name": "Sierra Café · Double Room", "number": "", "slug": "sierra-double"}];
const ourDomain=/(^|\.)spacetwinz\.com$/.test(location.hostname);
const selected=ourDomain?catalog.find(t=>location.pathname.split('/')[1]===t.slug):null;
const id=params.get('m')||selected?.tourId||(ourDomain&&window.ST_TOUR)||matwale.tourId;
const listing=catalog.find(t=>t.tourId===id);
// The link to share for this tour: the short address on our domain, otherwise this page with ?m=.
export function tourLink(){
 if(ourDomain){const slug=listing?.slug||(window.ST_TOUR===id&&window.ST_SLUG);return location.origin+(slug?'/'+slug+'/':'/?m='+encodeURIComponent(id));}
 return location.origin+location.pathname.replace(/[^/]*$/,'')+'?m='+encodeURIComponent(id);
}
if(!/^[a-zA-Z0-9_-]{5,64}$/.test(id)){
 document.getElementById('startTitle').textContent='Invalid Matterport model ID';
 throw Error('Invalid model ID');
}
export const editing=params.get('edit')==='1';
const key='meraki:space:v1:'+id;
let notes={};
try{notes=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
const isHome=id===matwale.tourId;
export const PROPERTY={
 sdkKey:matwale.sdkKey,voicePreference:matwale.voicePreference,tourId:id,
 faq:isHome&&notes.contact===undefined?matwale.faq:[],propertyName:notes.name||listing?.name||(window.ST_TOUR===id&&window.ST_NAME)||(isHome?matwale.propertyName:'Virtual tour'),
 overview:notes.overview||(isHome?'Matwale Airbnb has a lounge, dining area and kitchen. The hallway gives you a view into the bathroom and bedroom.':''),
 contact:notes.contact??(isHome?'+256731518731':''),
 customContact:notes.contact!==undefined||!isHome,
 stops:isHome?stops:[],
 ownerCallNumber:isHome?'0771405271':'',
  location:isHome?{lat:0.383501,lng:32.769633}:null,
  // The aerial fly-in is turned off for the Matwale Airbnb (Mark's choice, Dec 2026).
  aerialIntro:isHome?false:true
};
export function spaceMap(sdk,nav){
 const rooms=new Map(),map=[],P=PROPERTY;
 let yaw=0;
 sdk.Camera.pose.subscribe(p=>yaw=p.rotation.y);
 function rebuild(){
   const scans=[...new Set(nav.sweeps.values())].filter(s=>s.enabled!==false&&s.sid);
   const byId=new Map(scans.map(s=>[s.sid,s]));
   map.length=0;
   for(const a of P.stops)if(byId.has(a[1]))map.push(a);
   const count=new Map();
   for(const s of scans){
     const room=rooms.get(s.roomInfo?.id)||'View';
     const n=(count.get(room)||0)+1;count.set(room,n);
     const saved=notes.views?.[s.sid];
     const match=map.findIndex(a=>a[1]===s.sid);
     if(!saved&&match>=0)continue;
     const name=saved?.name||(room==='View'||n>1?room+' '+n:room);
     const line=saved?.description||'This is '+name+'. Drag to look around or choose another view.';
     const entry=[name,s.sid,saved?.yaw??s.rotation?.y??0,{test:q=>q.includes(name.toLowerCase())},line];
     if(match>=0)map[match]=entry;else map.push(entry)
   }
   return map
 }
 const put=(k,r)=>{if(r.name)rooms.set(k,r.name)};
 sdk.Room?.data?.subscribe({onAdded:put,onUpdated:put});
 if(editing){
   const form=document.createElement('form');form.id='teach';
   form.innerHTML='<strong>Teach Meraki</strong><label>Space name<input name="space" maxlength="70" required></label><label>Overview<textarea name="overview" maxlength="600"></textarea></label><label>Owner WhatsApp (international)<input name="phone" type="tel" pattern="[+]?[0-9]{7,15}"></label><label>Current viewpoint<input name="view" maxlength="60" required></label><label>What Meraki should say<textarea name="description" maxlength="600" required></textarea></label><button>Save view and direction</button><output></output><a>Open visitor tour</a>';

   const jump=document.createElement('form');
   jump.innerHTML='<label>Open another Matterport tour<input required placeholder="Paste a tour link or model ID"></label><button>Load space</button>';
   jump.onsubmit=e=>{
     e.preventDefault();const field=jump.querySelector('input');let next=field.value.trim();
     try{next=new URL(next).searchParams.get('m')||''}catch{}
     if(!/^[a-zA-Z0-9_-]{5,64}$/.test(next)){field.setCustomValidity('Enter a Matterport link with m= or a model ID.');field.reportValidity();return}
     location.search='?edit=1&m='+next
   };
   jump.oninput=e=>e.target.setCustomValidity('');
   const panel=document.createElement('aside');panel.id='teach';form.removeAttribute('id');
   panel.append(form,jump);document.body.append(panel);
   const fields=form.elements;
   fields.space.value=P.propertyName;fields.overview.value=P.overview;fields.phone.value=P.contact;
   form.querySelector('a').href='?m='+id;
   let active='';
   sdk.Sweep.current.subscribe(s=>{
     if(!s.sid||s.sid===active)return;active=s.sid;
     const a=rebuild().find(a=>a[1]===active);
     fields.view.value=a?.[0]||'';fields.description.value=notes.views?.[active]?.description||P.stops.find(a=>a[1]===active)?.[4]||'';
     form.querySelector('output').textContent=''
   });
   form.onsubmit=e=>{
     e.preventDefault();if(!active||active!==nav.current?.sid)return;
     notes.name=fields.space.value.trim();notes.overview=fields.overview.value.trim();
     if(fields.phone.value!==P.contact)notes.contact=fields.phone.value;else if(!P.customContact)delete notes.contact;
     notes.views??={};notes.views[active]={name:fields.view.value.trim(),description:fields.description.value.trim(),yaw};
     const out=form.querySelector('output');
     try{localStorage.setItem(key,JSON.stringify(notes));rebuild();out.textContent='Saved in this browser.'}catch{out.textContent='Could not save. Check browser storage.'}
   }
 }
 return rebuild
}
