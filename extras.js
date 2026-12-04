/* =====================================================================
   SKYWATCH EXTRAS — red night mode · time-travel slider · ISS pass alerts · aircraft removal
   Drop-in: no edits to your main code.
   1) Save next to index.html   2) add as the LAST line before </body>:
        <script src="extras.js"></script>
   (optional) add 'extras.js' to the file list in sw.js for offline use.
   ===================================================================== */
(()=>{
if(typeof S==='undefined'||typeof tick!=='function'){console.warn('extras.js must load AFTER the main script');return}
const RD=Date,store=(k,v)=>{try{localStorage.setItem(k,v)}catch{}},get=(k,d)=>{try{return localStorage.getItem(k)??d}catch{return d}};
const cfg={on:get('xon','0')=='1',lead:+get('xlead',10),min:+get('xmin',20),vis:get('xvis','1')=='1',red:get('xred','0')=='1',dim:+get('xdim',0)};

/* ---------- time travel: shift the clock the whole app sees ---------- */
let off=0;
class WD extends RD{constructor(...a){a.length?super(...a):super(RD.now()+off)}static now(){return RD.now()+off}}
window.Date=WD;
const realNow=()=>RD.now();

/* ---------- UI: styles ---------- */
const st=document.createElement('style');
st.textContent=`#redov{position:fixed;inset:0;z-index:99999;pointer-events:none;background:#f00;mix-blend-mode:multiply;display:none}
#dimov{position:fixed;inset:0;z-index:100000;pointer-events:none;background:#000;opacity:0}html.red #redov{display:block}
#xtoast{position:fixed;left:10px;right:10px;top:calc(10px + env(safe-area-inset-top));z-index:100001;background:#0e1424;border:1px solid #5cc8ff;border-radius:12px;padding:10px 12px;display:none}
#tmcard.tt{border-color:#ffcf5c}#x-list div{padding:3px 0}`;
document.head.appendChild(st);
const mk=(tag,id,html)=>{const e=document.createElement(tag);if(id)e.id=id;if(html!=null)e.innerHTML=html;return e};
document.body.appendChild(mk('div','redov'));document.body.appendChild(mk('div','dimov'));
const toast=mk('div','xtoast');document.body.appendChild(toast);
const say=t=>{toast.innerHTML=`<div class="row"><span>${t}</span><button class="chip" id="xtc">✕</button></div>`;toast.style.display='block';$('#xtc').onclick=()=>toast.style.display='none';setTimeout(()=>toast.style.display='none',30000)};

/* ---------- red night mode ---------- */
const hdr=document.querySelector('header'),rb=mk('button','redb','🔴');rb.className='chip';rb.style.padding='2px 10px';hdr.appendChild(rb);
function applyRed(){document.documentElement.classList.toggle('red',cfg.red);$('#dimov').style.opacity=cfg.dim/100;const c=$('#x-red');if(c)c.checked=cfg.red;rb.style.opacity=cfg.red?1:.5}
rb.onclick=()=>{cfg.red=!cfg.red;store('xred',cfg.red?1:0);applyRed()};

/* ---------- time slider card (inside Sky tab) ---------- */
const tc=mk('div','tmcard','<div class="row"><b id="tml">🕒 Now</b><span><button class="chip" id="tmplay">▶</button> <button class="chip" id="tmdn">−1h</button> <button class="chip" id="tmup">+1h</button> <button class="chip" id="tm0">Now</button></span></div><input type="range" id="tm" min="-1440" max="1440" step="5" value="0" style="margin:8px 0 0">');
tc.className='card';const det=$('#det');det.parentNode.insertBefore(tc,det);
let playT=null,pend=0;
const tml=$('#tml'),tm=$('#tm');
function label(){if(!off){tml.innerHTML='🕒 Now';tc.classList.remove('tt');return}const m=Math.round(off/6e4),a=Math.abs(m);tc.classList.add('tt');
 tml.innerHTML=`⏱ ${m<0?'−':'+'}${Math.floor(a/60)}h ${a%60}m · ${new Date().toLocaleString([],{weekday:'short',hour:'2-digit',minute:'2-digit'})}`}
function setOffsetMin(m){off=Math.round(m)*6e4;tm.value=m;S.pass={};S.rs={t:0};label();if(!pend)pend=requestAnimationFrame(()=>{pend=0;tick()})}
tm.oninput=()=>setOffsetMin(+tm.value);
$('#tmdn').onclick=()=>setOffsetMin(Math.max(-1440,+tm.value-60));$('#tmup').onclick=()=>setOffsetMin(Math.min(1440,+tm.value+60));
$('#tm0').onclick=()=>{stopPlay();setOffsetMin(0)};
function stopPlay(){clearInterval(playT);playT=null;$('#tmplay').textContent='▶'}
$('#tmplay').onclick=()=>{if(playT)return stopPlay();$('#tmplay').textContent='⏸';playT=setInterval(()=>{const v=+tm.value+5;if(v>1440)return stopPlay();setOffsetMin(v)},400)};
// keep cache timestamps honest: never refresh orbital data while time-travelling
if(typeof loadTLE==='function'){const orig=loadTLE;window.loadTLE=async f=>{const o=off;off=0;try{return await orig(f)}finally{off=o}}}

/* ---------- ISS pass finder (always on the REAL clock) ---------- */
const ISS=25544;
const issSat=()=>S.sats.find(s=>s.id===ISS);
function findPasses(sat,days){
 const o=og(),t0=realNow(),out=[];let c=null,sv=null,svT=0;
 for(let t=t0;t<t0+days*864e5;t+=30e3){
  const d=new Date(t);if(!sv||t-svT>3e5){sv=sunVec(d);svT=t}
  const l=look(sat,d,satellite.gstime(d),o,sv);
  if(l&&l.el>0){if(!c){c={t0:t,az0:l.az,max:0,vis:false};out.push(c)}if(l.el>c.max){c.max=l.el;c.tm=t}c.t1=t;c.az1=l.az;if(l.lit&&!c.vis&&hor('Sun',d).alt<-6)c.vis=true}
  else c=null}
 return out}
const wanted=ps=>ps.filter(p=>p.max>=cfg.min&&(!cfg.vis||p.vis));
let cache={sig:'',t:0,ps:[]},timers=[];
const sig=()=>[S.lat==null?'':S.lat.toFixed(2),S.lon==null?'':S.lon.toFixed(2),S.sats.length,issSat()?1:0].join('|');
function passes10(){const g=sig();if(cache.sig!==g||realNow()-cache.t>18e5){const s=issSat();cache={sig:g,t:realNow(),ps:S.lat!=null&&s?findPasses(s,10):[]}}return cache.ps}
const when=t=>new Date(t).toLocaleString([],{weekday:'short',hour:'2-digit',minute:'2-digit'});
function renderList(){const el=$('#x-list');if(!el)return;
 if(S.lat==null)return el.innerHTML='Waiting for location…';
 if(!issSat())return el.innerHTML='ISS isn’t in the loaded satellite group — choose “Space stations” or “Brightest” in Satellite group.';
 const ps=wanted(passes10()).slice(0,6);
 el.innerHTML=ps.length?ps.map(p=>`<div>${when(p.t0)} · ${dir(p.az0)}→${dir(p.az1)} · peak ${Math.round(p.max)}°${p.vis?' <i class="g">visible</i>':''}</div>`).join(''):'No matching passes in the next 10 days — try lowering the minimum elevation or untick “only visible”.'}
async function notify(p,test){
 const title=test?'Skywatch test alert':`ISS pass in ${cfg.lead} min`,body=test?'Alerts are working.':`${when(p.t0)} · rises ${dir(p.az0)}, peaks ${Math.round(p.max)}°, sets ${dir(p.az1)}${p.vis?' · visible':''}`;
 try{if('Notification'in window&&Notification.permission==='granted'){const reg=await navigator.serviceWorker?.getRegistration();if(reg)await reg.showNotification(title,{body,icon:'icon.svg',tag:'iss-'+(p?p.t0:'t'),vibrate:[200,100,200]});else new Notification(title,{body})}}catch{}
 try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch{}
 say(`<b>🛰 ${title}</b><br><small>${body}</small>`)}
function schedule(){timers.forEach(clearTimeout);timers=[];renderList();
 if(!cfg.on||S.lat==null||!issSat())return;
 for(const p of wanted(passes10()).slice(0,5)){const at=p.t0-cfg.lead*6e4-realNow();if(at>0&&at<2e9)timers.push(setTimeout(()=>notify(p),at))}}
setInterval(()=>{if(cache.sig!==sig()||realNow()-cache.t>18e5)schedule()},60000);

/* ---------- calendar export (works even when the app is closed) ---------- */
function ics(ps){const z=t=>new Date(t).toISOString().replace(/[-:]|\.\d{3}/g,''),L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Skywatch//ISS passes//EN','CALSCALE:GREGORIAN'];
 for(const p of ps)L.push('BEGIN:VEVENT',`UID:iss-${p.t0}@skywatch`,`DTSTAMP:${z(realNow())}`,`DTSTART:${z(p.t0)}`,`DTEND:${z(p.t1+30e3)}`,
  `SUMMARY:ISS pass${p.vis?' (visible)':''} - peak ${Math.round(p.max)}°`,`DESCRIPTION:Rises ${dir(p.az0)}\\, peaks ${Math.round(p.max)}° up\\, sets ${dir(p.az1)}.${p.vis?' Sunlit ISS in a dark sky.':''}`,
  'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:ISS pass soon',`TRIGGER:-PT${cfg.lead}M`,'END:VALARM','END:VEVENT');
 L.push('END:VCALENDAR');return L.join('\r\n')}
function exportIcs(){const ps=wanted(passes10());if(!ps.length)return say('No matching ISS passes to export.');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([ics(ps)],{type:'text/calendar'}));a.download='iss-passes.ics';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}

/* ---------- Settings card ---------- */
const sc=mk('div','xcard',`<b>🔴 Night mode</b>
<label style="display:block;margin:8px 0"><input type="checkbox" id="x-red">Red night-vision mode (protects dark adaptation)</label>
<label>Dimmer<input type="range" id="x-dim" min="0" max="80" value="0"></label>
<b>🔔 ISS pass alerts</b>
<label style="display:block;margin:8px 0"><input type="checkbox" id="x-on">Alert me before ISS passes</label>
<label>Warn me (minutes before)<select id="x-lead"><option>5<option>10<option>15<option>30</select></label>
<label>Minimum peak elevation (°)<input id="x-min" type="number" min="5" max="85"></label>
<label style="display:block"><input type="checkbox" id="x-vis">Only passes I can see (sunlit ISS, dark sky)</label>
<button class="btn" id="x-test">Test alert</button><button class="btn" id="x-ics">📅 Add next 10 days to calendar</button>
<div id="x-list" class="dim" style="margin-top:6px"></div>
<small class="dim">Alerts fire while Skywatch is open or recently in the background — a browser can’t wake a fully closed app. For guaranteed reminders use the calendar button.</small>`);
sc.className='card';$('#v-set').appendChild(sc);
$('#x-dim').value=cfg.dim;$('#x-on').checked=cfg.on;$('#x-lead').value=String(cfg.lead);$('#x-min').value=cfg.min;$('#x-vis').checked=cfg.vis;
$('#x-red').onchange=e=>{cfg.red=e.target.checked;store('xred',cfg.red?1:0);applyRed()};
$('#x-dim').oninput=e=>{cfg.dim=+e.target.value;store('xdim',cfg.dim);applyRed()};
$('#x-on').onchange=async e=>{cfg.on=e.target.checked;store('xon',cfg.on?1:0);if(cfg.on&&'Notification'in window&&Notification.permission==='default'){try{await Notification.requestPermission()}catch{}}
 if(cfg.on&&(!('Notification'in window)||Notification.permission==='denied'))say('Notifications are blocked for this site — you’ll still get an in-app banner while the app is open.');schedule()};
$('#x-lead').onchange=e=>{cfg.lead=+e.target.value;store('xlead',cfg.lead);schedule()};
$('#x-min').onchange=e=>{cfg.min=Math.min(85,Math.max(5,+e.target.value||20));store('xmin',cfg.min);schedule()};
$('#x-vis').onchange=e=>{cfg.vis=e.target.checked;store('xvis',cfg.vis?1:0);schedule()};
$('#x-test').onclick=async()=>{if('Notification'in window&&Notification.permission==='default'){try{await Notification.requestPermission()}catch{}}notify(null,true)};
$('#x-ics').onclick=exportIcs;
applyRed();schedule();setTimeout(schedule,4000);setTimeout(schedule,15000); // re-check once location/orbital data have arrived
/* ---------- aircraft removed (browser-blocked feeds) ----------
   Turns the aircraft feature fully off: no chip, no tab, no settings field, no network calls.
   Set REMOVE_AIRCRAFT=false to bring it back. */
const REMOVE_AIRCRAFT=true;
if(REMOVE_AIRCRAFT){
 S.layers.air=0;S.air=[];S.airUp=[];if(S.sel&&S.sel.ac)S.sel=null;store('layers',JSON.stringify(S.layers));
 try{const i=LY.findIndex(x=>x[0]==='air');if(i>=0)LY.splice(i,1)}catch{}
 window.airFetch=async()=>{};window.airCtl=()=>{S.air=[];S.airUp=[]};
 try{clearInterval(airTm)}catch{}
 for(const q of['nav [data-t="air"]','#v-air'])document.querySelector(q)?.remove();
 document.querySelector('#acr')?.parentNode?.remove();
 try{lyrBar()}catch{}
 if(S.tab==='air')go('sky');
}
window.SkyExtras={cfg,setOffsetMin,findPasses,ics,passes10,schedule,wanted};
})();
