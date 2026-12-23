'use strict';
const $ = id => document.getElementById(id);
const DAY = 86400000;
const iso = d => new Date(d).toISOString().slice(0,10);
const dateLabel = d => new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const today = iso(Date.now());
const key = 'coding-workspace-v1';
let state = {days:{},exceptions:{},projects:[],skills:[]};
try { const saved=JSON.parse(localStorage.getItem(key)); if(saved) state={...state,...saved}; } catch { $('storageStatus').textContent='Saved data could not be read.'; }
function save(){try{localStorage.setItem(key,JSON.stringify(state));}catch{$('storageStatus').textContent='Storage unavailable; changes may be lost on reload.';} stats();}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function stats(){ $('marked').textContent=Object.values(state.days).filter(Boolean).length; $('projectCount').textContent=state.projects.length; $('skillCount').textContent=state.skills.length; }
$('today').textContent=dateLabel(today);
// Inclusive degree dates. Keep the existing three academic-year grids.
const dayBoxes = new Map();
let individualMode = false;
function syncDays(){
 for(const [date,box] of dayBoxes) box.checked=!!state.days[date];
 save();
}
function changeDay(date,checked,single){
 if(!checked){
  delete state.days[date];
  state.exceptions[date]=true;
 }else{
  // Explicitly selecting an exception restores that date.
  const wasException=!!state.exceptions[date];
  delete state.exceptions[date];
  state.days[date]=true;
  if(!single && !wasException){
   for(const d of dayBoxes.keys()){
    if(d>date)break;
    if(!state.exceptions[d])state.days[d]=true;
   }
  }
 }
 syncDays();
}
for(let y=2025;y<2028;y++){
 const year=el('div','year'), label=el('div','year-label'), grid=el('div','grid');
 const end=Date.UTC(y+1,6,15)+(y===2027?DAY:0);
 label.append(el('span','',`Year ${y-2024}`),el('span','',`15 Jul ${y} – ${y===2027?15:14} Jul ${y+1}`));
 for(let t=Date.UTC(y,6,15);t<end;t+=DAY){
  const d=iso(t), box=el('input','day');
  box.type='checkbox';box.checked=!!state.days[d];box.title=dateLabel(d);box.setAttribute('aria-label',dateLabel(d));
  let shift=false;
  box.addEventListener('click',event=>{shift=event.shiftKey;});
  box.addEventListener('change',()=>{changeDay(d,box.checked,individualMode||shift);shift=false;});
  dayBoxes.set(d,box);grid.append(box);
 }
 year.append(label,grid);$('years').append(year);
}
$('individualMode').onclick=()=>{
 individualMode=!individualMode;
 $('individualMode').setAttribute('aria-pressed',String(individualMode));
 $('individualMode').textContent=`Individual mode: ${individualMode?'on':'off'}`;
};
$('clearDays').onclick=()=>{
 if(!confirm('Clear all calendar markings and exceptions? Projects and skills will not be affected.'))return;
 state.days={};state.exceptions={};syncDays();
};
// Project slots remain stable when a project is deleted.
let mode='project', slot=null;
function openEditor(kind,target=null){mode=kind;slot=target;$('editForm').reset();$('dialogTitle').textContent=kind==='project'?'Add Project':'Add Skill';$('linkLabel').hidden=kind==='skill';$('linkLabel').style.display=kind==='skill'?'none':'grid';$('link').required=kind==='project';$('editor').showModal();$('name').focus();}
$('closeDialog').onclick=()=>$('editor').close();
$('addProject').onclick=()=>openEditor('project');$('addSkill').onclick=()=>openEditor('skill');
$('editForm').onsubmit=e=>{e.preventDefault();const name=$('name').value.trim();if(!name)return;if(mode==='skill'){if(!state.skills.some(s=>s.toLowerCase()===name.toLowerCase()))state.skills.push(name);}else{let url;try{url=new URL($('link').value);if(!['http:','https:'].includes(url.protocol))throw Error();}catch{alert('Enter a valid HTTP or HTTPS link.');return;}let i=slot??0;while(state.projects.some(p=>p.slot===i))i++;state.projects.push({slot:i,name,url:url.href});if(i>=4)$('more').open=true;}save();renderProjects();renderSkills();$('editor').close();};
function renderProjects(){ $('featured').replaceChildren();$('extras').replaceChildren();const max=Math.max(7,...state.projects.map(p=>p.slot));for(let i=0;i<=max;i++){const p=state.projects.find(p=>p.slot===i);let card;if(!p){card=el('button','project empty');card.append(el('span','','+'),el('small','','Add project'));card.onclick=()=>openEditor('project',i);}else{card=el('article','project');const link=el('a','','Open project ↗');link.href=p.url;link.target='_blank';link.rel='noopener noreferrer';const del=el('button','','Delete');del.onclick=()=>{if(confirm(`Delete ${p.name}?`)){state.projects=state.projects.filter(x=>x.slot!==i);save();renderProjects();}};card.append(el('b','',p.name),link,del);}$(i<4?'featured':'extras').append(card);}}
function renderSkills(){ $('tags').replaceChildren();if(!state.skills.length)$('tags').append(el('small','','No skills added yet.'));state.skills.forEach((s,i)=>{const tag=el('span','tag',s),remove=el('button','','×');remove.setAttribute('aria-label',`Remove ${s}`);remove.onclick=()=>{state.skills.splice(i,1);save();renderSkills();};tag.append(remove);$('tags').append(tag);});}
renderProjects();renderSkills();stats();
// Public activity sources. No tokens, cookies or private data are sent.
const platforms={github:{name:'GitHub',user:'samikshasinnghh',profile:'https://github.com/samikshasinnghh',unit:'contributions'},leetcode:{name:'LeetCode',user:'samikshasinnghh',profile:'https://leetcode.com/u/samikshasinnghh/',unit:'submissions'},tuf:{name:'Take U Forward',user:'samikshasinnggh',profile:'https://takeuforward.org/profile/samikshasinnggh',unit:'activities'}};
let selected='github';const results={},pending={};
async function json(url){const r=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json();}
function rowsToMap(rows){if(!Array.isArray(rows))throw Error('Unexpected calendar response');const map={};for(const r of rows){if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!Number.isInteger(r.count)||r.count<0)throw Error('Invalid daily activity');map[r.date]={count:r.count,level:Number.isInteger(r.level)?Math.max(0,Math.min(4,r.level)):null};}return map;}
async function fetchPlatform(p){const u=platforms[p].user;let map={};if(p==='github'){const data=await json(`https://github-contributions-api.jogruber.de/v4/${u}?y=last`);map=rowsToMap(data.contributions);if(!Object.keys(map).length)throw Error('Empty response');}else if(p==='leetcode'){const data=await json(`https://alfa-leetcode-api.onrender.com/${u}/calendar`);let cal=data.submissionCalendar;if(typeof cal==='string')cal=JSON.parse(cal);if(!cal||typeof cal!=='object'||Array.isArray(cal))throw Error('Unexpected submission calendar');for(const [t,c] of Object.entries(cal)){if(!/^\d+$/.test(t)||!Number.isInteger(c)||c<0)throw Error('Invalid submission data');map[iso(Number(t)*1000)]={count:c,level:null};}}else{const data=await json(`https://tuf-stats.tashif.codes/${u}/heatmap?view=last_365`);if(data.status!=='success')throw Error('Activity unavailable');map=rowsToMap(data.data.dailyContributions);}return map;}
function windowDays(){const end=Date.parse(today);return Array.from({length:365},(_,i)=>iso(end-(364-i)*DAY));}
async function load(p){if(pending[p])return;pending[p]=true;if(selected===p)renderActivity();try{results[p]={map:await fetchPlatform(p),time:new Date()};}catch(e){results[p]={...results[p],error:e.message};}finally{pending[p]=false;if(selected===p)renderActivity();}}
function renderActivity(){const p=selected, cfg=platforms[p], r=results[p], root=$('activity');root.replaceChildren();root.className=p;document.querySelectorAll('[data-platform]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.platform===p)));$('refresh').disabled=!!pending[p];const meta=el('div','activity-meta'),link=el('a','',`@${cfg.user} ↗`);link.href=cfg.profile;link.target='_blank';link.rel='noopener noreferrer';meta.append(link);root.append(meta);$('activeLabel').textContent=`${cfg.name} · last 365 days`;$('active').textContent='—';if(!r?.map){root.append(el('p','notice',pending[p]?'Fetching public activity…':`Activity unavailable. ${r?.error||'No response yet'}. Try Refresh or open the profile above.`));return;}
 const dates=windowDays(), counts=dates.map(d=>r.map[d]?.count??0), max=Math.max(1,...counts), total=counts.reduce((a,b)=>a+b,0);$('active').textContent=counts.filter(c=>c>0).length;meta.append(el('strong','',`${total.toLocaleString()} ${cfg.unit} · last 365 days`));
 const grid=el('div','grid'),months=el('div','monthline');const offset=new Date(dates[0]+'T00:00:00Z').getUTCDay();for(let i=0;i<offset;i++)grid.append(el('span','day blank'));let lastMonth='';dates.forEach((d,i)=>{const c=counts[i],cell=el('span','day heat');cell.dataset.level=c===0?0:(r.map[d]?.level||Math.max(1,Math.ceil(4*c/max)));cell.title=`${dateLabel(d)}: ${c} ${cfg.unit}`;cell.setAttribute('aria-label',cell.title);cell.onclick=()=>{detail.textContent=cell.title;};grid.append(cell);const month=d.slice(0,7);if(month!==lastMonth){const col=Math.floor((i+offset)/7)+1;if(col<=51){const m=el('span','',new Date(d+'T00:00:00Z').toLocaleDateString('en',{month:'short',timeZone:'UTC'}));m.style.gridColumn=col;months.append(m);}lastMonth=month;}});const detail=el('small','','Hover or tap a square to inspect a day.');const legend=el('div','legend','Less');for(let i=0;i<5;i++){const c=el('span','day heat');c.dataset.level=i;legend.append(c);}legend.append(el('span','','More'));root.append(months,grid,legend,detail,el('p','footnote',pending[p]?'Refreshing…':r.error?`Refresh failed; showing previous data from ${r.time.toLocaleString()}.`:`Fetched ${r.time.toLocaleString()} · Public third-party API; provider caching may apply.`));}
document.querySelectorAll('[data-platform]').forEach(b=>b.onclick=()=>{selected=b.dataset.platform;renderActivity();if(!results[selected])load(selected);});$('refresh').onclick=()=>load(selected);
function nav(){const hash=location.hash||'#overview';document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('selected',a.hash===hash));}window.addEventListener('hashchange',nav);nav();renderActivity();Object.keys(platforms).forEach(load);