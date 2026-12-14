const mount=new URL('.',import.meta.url).pathname.replace(/\/$/,'');
const $=id=>document.getElementById(id),usd=n=>'$'+Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
async function request(path){const res=await fetch(path,{signal:AbortSignal.timeout(15000)});const body=await res.json();if(!res.ok)throw new Error(body.error||'Could not load entries');return body;}
if($('filters')){
 const command=$('install').textContent,normal=$('next-step').textContent;
 const publicBase='https://www.postmodel.ai/tokenbill';
 const updateCommand=()=>{
  const participating=$('join').checked&&!$('participate').hidden;
  $('inventory').disabled=participating;
  $('join').disabled=$('inventory').checked;
  const dry=$('inventory').checked;
  $('install').textContent=command+(dry?' --dry-run':participating?' --api '+publicBase+' --share':'');
  $('copy-install').textContent=dry?'Copy file check':'Copy command';
  $('next-step').textContent=dry?'This lists file counts by folder. Uncheck the box and copy again to generate your report.':participating?'Review before you publish. Joining sends your chosen handle, character, dates and model totals. Keep the local session to manage your entry.':normal;
 };
 $('inventory').onchange=$('join').onchange=updateCommand;
 $('join').checked=false;
 updateCommand();
 $('join-link').onclick=()=>{
  $('inventory').checked=false;
  $('join').checked=true;
  updateCommand();
 };
 $('copy-install').onclick=async()=>{try{await navigator.clipboard.writeText($('install').textContent);$('copy-install').textContent='Copied'}catch{const range=document.createRange();range.selectNodeContents($('install'));getSelection().removeAllRanges();getSelection().addRange(range);$('copy-install').textContent='Select and copy the command'}};
 $('year').value=new Date().getFullYear();$('year').max=new Date().getFullYear();
 let revision=0;
 function rowFor(entry,tokens){
  const tr=document.createElement('tr');
  const cell=text=>{const td=document.createElement('td');td.textContent=text;tr.append(td);return td;};
  cell('#'+entry.rank);
  const name=cell(entry.handle);
  if(/^[a-z0-9-]+$/.test(entry.avatar_id)&&entry.avatar_id!=='neutral'){
   const avatar=document.createElement('img');
   avatar.src=mount+'/assets/avatars/'+entry.avatar_id+'.webp';
   avatar.alt='';avatar.loading='lazy';name.prepend(avatar);
  }
  cell(entry.tier_name||'Unpriced');
  cell(tokens?Number(entry.total_tokens).toLocaleString('en-US'):usd(entry.api_cost_usd));
  cell(entry.coverage_start+' – '+entry.coverage_end);
  return tr;
 }
 async function load(){
  const current=++revision;
  $('status').textContent='Loading entries…';
  $('standings').hidden=true;
  try{
   const query=new URLSearchParams({year:$('year').value,scope:$('scope').value,metric:$('metric').value});
   const result=await request(mount+'/api/leaderboard?'+query);
   if(current!==revision)return;
   const tokens=result.metric==='tokens';
   $('metric-label').textContent=tokens?'Recorded tokens':'API equivalent';
   $('entries').replaceChildren(...result.entries.map(entry=>rowFor(entry,tokens)));
   $('standings').hidden=!result.entries.length;
   $('status').textContent=result.entries.length
    ? 'Showing '+result.entries.length+' of '+result.entries[0].participants+' · '+(tokens?'Most tokens':'Highest API equivalent')+' first'
    : 'No entries for these filters yet. The first table is yours.';
  }catch{
   if(current===revision)$('status').textContent='The leaderboard is unavailable. Try Update or get your private report above.';
  }
 }
 $('filters').onsubmit=e=>{e.preventDefault();load();};
 if(await request(mount+'/healthz').then(r=>r.configured).catch(()=>false)){
  for(const id of ['board','board-link','management','participate'])$(id).hidden=false;
  if(location.hash==='#board')$('board').scrollIntoView();
  load();
 }
}else{
 try{const id=location.pathname.split('/').at(-1),entry=await request(mount+'/api/certificate?id='+encodeURIComponent(id));const parsed=new DOMParser().parseFromString(entry.svg,'image/svg+xml');if(parsed.querySelector('parsererror')||parsed.documentElement.tagName!=='svg')throw new Error('Certificate could not be rendered');$('public-artwork').replaceChildren(document.importNode(parsed.documentElement,true));$('coverage').textContent=entry.coverage_start+' to '+entry.coverage_end+' · '+entry.pricing_version;$('certificate').hidden=false;$('status').textContent='Public certificate shared by its owner.';}catch(e){$('status').textContent=e.message;}
}

if($('report-entry'))$('report-entry').onsubmit=async e=>{e.preventDefault();try{const r=await fetch(mount+'/api/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:location.pathname.split('/').at(-1),reason:$('report-reason').value})});if(!r.ok)throw new Error('Could not send this report. Please try again later.');$('report-status').textContent='Report received for review.';}catch(e){$('report-status').textContent=e.message;}};
