const $=s=>document.querySelector(s), buttons=[...document.querySelectorAll('nav button')], dlg=$('dialog'), search=$('input');
const host='https://tours.spacetwinz.com/', coords={Qvn1JgRygFw:[.383501,32.769633],AXGWGTXQXgP:[-.004,32.018],ynEeWje4BpL:[.695,34.179],zd9mKnrW6T7:[.69,34.185]};
const esc=s=>String(s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let places=[],filtered=[],map,markers,failed=false,loading=true,previous='';
const url=s=>host+s.slug+'/';
const photo=s=>'<img alt="" src="https://my.matterport.com/api/v1/player/models/'+s.tourId+'/thumb" onerror="this.onerror=null;this.src=\'welcome.webp\'">';
const walk=s=>'<a class="pill mint" href="'+url(s)+'">Walk inside</a>';
const whats='https://wa.me/256771405271?text=';
function modal(html){$('#body').innerHTML=html;dlg.showModal()}
function add(){modal('<h2>List your space</h2><p>Tell Space Twinz about your property and its location.</p><a class="pill mint" target="_blank" rel="noopener" href="'+whats+encodeURIComponent('Hello Space Twinz, I’d like to list my space. Name and location: ')+'">Continue on WhatsApp</a><a class="pill dark" href="mailto:matwalehub@gmail.com?subject=List%20my%20space">Email Space Twinz</a>')}
$('.plus').onclick=add;$('#close').onclick=()=>dlg.close();
$('#guide').onclick=()=>{modal('<h2>Hi, I’m Meraki!</h2><p>Where would you like to go?</p>'+buttons.map((b,i)=>'<button data-cat="'+i+'">'+(i?b.textContent:'All spaces')+'</button>').join('')+'<button class="dark" id="toggle">'+(onMap()?'View list':'View map')+'</button><a href="'+whats+'Hello%20Space%20Twinz" target="_blank" rel="noopener" class="pill mint">Contact Space Twinz</a>');
dlg.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{dlg.close();buttons[b.dataset.cat].click();scrollTo(0,0)});$('#toggle').onclick=()=>{dlg.close();toggle()}}
function share(s){const link=url(s);if(navigator.share){navigator.share({title:s.name,url:link}).catch(e=>{if(e.name!=='AbortError')copy()})}else copy();
function copy(){modal('<h2>Share this tour</h2><p>'+esc(s.name)+'</p><input readonly aria-label="Tour link" style="width:100%;font-size:1rem" value="'+link+'"><button class="mint">Copy link</button><a class="pill dark" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent(link)+'">WhatsApp</a>');$('#body button').onclick=async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(link);b.textContent='Copied'}catch{$('#body input').select();b.textContent='Select and copy the link'}}}}
const onMap=()=>location.hash.startsWith('#map');
const category=()=>buttons.find(b=>b.textContent===location.hash.split('/')[1])?.textContent||'All';
function go(m,c){search.value='';const hash='#'+(m?'map':'list')+'/'+c;if(hash===location.hash)render();else location.hash=hash}
function toggle(){go(!onMap(),category())}
buttons.forEach(b=>b.onclick=()=>go(onMap(),b.textContent));document.querySelectorAll('.switch').forEach(b=>b.onclick=toggle);
window.onhashchange=()=>{render();scrollTo(0,0)};
function render(){
 const cat=category();buttons.forEach(b=>b.setAttribute('aria-pressed',b.textContent===cat));
 filtered=places.filter(s=>cat==='All'||s.websiteCategory===cat);
 $('#list').hidden=onMap();$('#geo').hidden=!onMap();
 const featured=filtered.find(s=>s.slug==='sierra-double')||filtered[0];
 const hero=$('#hero');hero.className=featured?'':'welcome';
 const title=featured?.name.split(' · ')[0]||'';
 hero.innerHTML=featured?photo(featured)+'<div><span><svg viewBox="0 0 24 24"><path d="M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13Z"/><circle cx="12" cy="9" r="2.6"/></svg>'+esc(featured.where||'Uganda')+'</span><h1 class="'+(title.length>16?'long':'')+'">'+esc(title)+'</h1>'+walk(featured)+'</div>':
 '<div><h1>Walk through<br>your next <span>'+(cat==='Venues'?'venue.':cat==='Stays'?'stay.':'stay or venue.')+'</span></h1><button id="host" class="mint">List your space</button></div>';
 if(!featured)$('#host').onclick=add;
 $('#cards').innerHTML=filtered.map(s=>'<article><a href="'+url(s)+'">'+photo(s)+'<h3>'+esc(s.name)+'</h3></a><button class="share" aria-label="Share '+esc(s.name)+'"><svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="M9 11l6-4m-6 6 6 4"/></svg></button></article>').join('');
 document.querySelectorAll('.share').forEach((b,i)=>b.onclick=()=>share(filtered[i]));
 if(!filtered.length){$('#cards').innerHTML='<div style="grid-column:1/-1;padding:0 1vw">'+(failed?'Listings unavailable. <button onclick="refresh()">Retry</button>':loading?'Loading…':places.length?'No '+cat.toLowerCase()+' listed yet. <button id="all">View all</button>':'New spaces coming soon.')+'</div>';if($('#all'))$('#all').onclick=()=>go(false,'All')}
 if(onMap())drawMap();else if(map){map.closePopup();markers.clearLayers();$('#results').replaceChildren()}
}
function size(){document.documentElement.style.setProperty('--bar',$('header').offsetHeight+'px')}
new ResizeObserver(size).observe($('header'));
function drawMap(){
 size();if(!map){map=L.map('map',{zoomControl:false,scrollWheelZoom:true}).setView([1.3,32.5],7);L.control.zoom({position:'topright'}).addTo(map);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);markers=L.layerGroup().addTo(map)}
 map.invalidateSize();map.closePopup();markers.clearLayers();
 const q=search.value.trim().toLowerCase(), list=filtered.filter(s=>(s.name+' '+s.where).toLowerCase().includes(q));
 let points=[],rest=[],groups=new Map();
 for(const s of list){const p=s.websitePoint||coords[s.tourId];if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)){rest.push(s);continue}
 const key=list.length>1&&s.where==='Kenya Road, Tororo'&&!s.websitePoint?'sierra':p.join();if(!groups.has(key))groups.set(key,[]);groups.get(key).push(s);points.push(p)}
 for(const group of groups.values()){
 const s=group[0],stay=s.websiteCategory==='Stays';
 const icon=L.divIcon({className:'pin '+(stay?'stay':''),html:group.length>1?String(group.length):buttons[stay?1:2].innerHTML.split('</svg>')[0]+'</svg>',iconSize:[44,44]});
 const mark=L.marker(s.websitePoint||coords[s.tourId],{icon,title:s.name}).addTo(markers);
 mark.bindPopup('<div style="max-height:38vh;overflow:auto">'+group.map(t=>photo(t)+esc(t.name)+'<br>'+esc(t.where)+(t.websitePoint?'':' · Approximate')+walk(t)).join('<hr>')+'</div>',{autoPanPaddingTopLeft:[12,96]});
 }
 if(points.length)map.fitBounds(points,{padding:[55,100],maxZoom:14});else map.setView([1.3,32.5],7);
 $('#results').innerHTML=list.length?(q?list:rest).map(s=>'<a href="'+url(s)+'">'+esc(s.name)+' · '+esc(s.where)+'</a>').join(''):'<span>'+(failed?'Listings unavailable':loading?'Loading…':q?'No matches':'No listings yet')+'</span>';
}
search.oninput=drawMap;
async function refresh(){
 try{const r=await fetch(host+'website.json',{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error();
 const data=await r.json();places=data.spaces.filter(s=>s?.includeOnWebsite===true&&/^[a-z0-9-]{2,40}$/.test(s.slug)&&/^[A-Za-z0-9]{6,20}$/.test(s.tourId)&&typeof s.name==='string');failed=false}
 catch{places=[];failed=true}
 loading=false;const next=JSON.stringify([failed,places]);if(previous!==next){previous=next;dlg.close();render()}
}
render();refresh();setInterval(()=>{if(!document.hidden)refresh()},60000);window.onpageshow=e=>{if(e.persisted)refresh()};

document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
