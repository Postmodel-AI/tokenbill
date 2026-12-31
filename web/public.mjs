import {TIERS,getTier} from './tiers.mjs';
import {setupDemo} from './demo.mjs';
const mount=new URL('.',import.meta.url).pathname.replace(/\/$/,'');
const $=id=>document.getElementById(id),usd=n=>'$'+Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
async function request(path){const res=await fetch(path,{signal:AbortSignal.timeout(15000)});const body=await res.json();if(!res.ok)throw new Error(body.error||'Could not load entries');return body;}
if($('tiers')){
 function selectTier(index){
  const tier=TIERS[index],next=TIERS[index+1];
  for(const [i,button] of [...$('tiers').children].entries())button.setAttribute('aria-pressed',String(i===index));
  const price=document.createElement('b'),joke=document.createElement('span');
  price.textContent=next?usd(tier.min)+' to under '+usd(next.min):usd(tier.min)+' and up';
  joke.textContent=tier.roast;
  $('roast').replaceChildren(price,joke);
 }
 for(const [index,tier] of TIERS.entries()){
  const button=document.createElement('button'),image=document.createElement('img');
  image.src=mount+'/assets/avatars/tier-0'+tier.tier+'-'+tier.id+(index%2?'-male':'-female')+'.webp';
  image.alt='';
  button.append(image,tier.name);
  button.type='button';
  button.onclick=()=>selectTier(index);
  button.onfocus=()=>selectTier(index);
  button.onpointerenter=event=>{
   if(event.pointerType==='mouse')selectTier(index);
  };
  $('tiers').append(button);
 }
 selectTier($('install')?2:0);

}
if($('install')){
 if(location.hash==='#board')location.replace(mount+'/leaderboard');
 const phone=matchMedia('(max-width:820px)');
 const instructions=document.querySelector('details.controls');
 const adaptInstructions=()=>{instructions.open=!phone.matches};
 adaptInstructions();
 phone.addEventListener('change',adaptInstructions);
 const command=$('install').textContent,normal=$('next-step').textContent;
 const publicBase='https://www.postmodel.ai/tokenbill';
 const updateCommand=()=>{
  const participating=$('join').checked&&!$('participate').hidden;
  $('inventory').disabled=participating;
  $('join').disabled=$('inventory').checked;
  const dry=$('inventory').checked;
  $('install').textContent=command+($('git-calendar')?.checked?' --git':'')+(dry?' --verify':participating?' --api '+publicBase+' --share':'');
  $('copy-install').textContent=dry?'Copy file check':'Copy command';
  $('next-step').textContent=dry?'This runs TokenBill and lists file counts, local storage and network use without reading log contents. Uncheck to generate a report.':participating?'Review before you publish. Joining sends your chosen handle, character, dates and model totals. Keep the local session to manage your entry.':$('git-calendar')?.checked?'Git stays local. To share the calendar, select All slides and tick Include my Git commit calendar.':normal;
 };
 if($('git-calendar')){
  $('git-calendar').checked=false;
  $('git-calendar').onchange=updateCommand;
 }
 $('inventory').onchange=$('join').onchange=updateCommand;
 $('join').checked=false;
 updateCommand();
 async function copyText(button,source,text){
  try{
   await navigator.clipboard.writeText(text);
   if(source.textContent===text||source.href===text)button.textContent='Copied';
  }catch{
   const range=document.createRange();
   range.selectNodeContents(source);
   getSelection().removeAllRanges();
   getSelection().addRange(range);
   button.textContent=source.id==='install'?'Copy selected text':'Link selected';
  }
 }
 $('copy-install').onclick=()=>copyText($('copy-install'),$('install'),$('install').textContent);
 $('copy-url').onclick=()=>copyText($('copy-url'),$('desktop-url'),$('desktop-url').href);
 $('reprint').onclick=()=>{
  const ticket=$('ticket');
  ticket.classList.remove('printing');
  void ticket.offsetWidth;
  ticket.classList.add('printing');
 };
 $('ticket').classList.add('printing');
 setupDemo(mount);
 $('paid').oninput=$('api-total').oninput=()=>{
  const fields=[$('api-total'),$('paid')];
  const cents=fields.map(f=>Math.round(f.valueAsNumber*100));
  const diff=cents[0]-cents[1];
  $('difference').textContent=fields.some(f=>!f.validity.valid)||!cents.every(Number.isSafeInteger)
   ? 'Enter both totals in dollars and cents.'
   : diff===0?'Same cost.':'API pricing would be '+usd(Math.abs(diff)/100)+(diff>0?' higher.':' lower.');
 };
 if(await request(mount+'/healthz').then(r=>r.configured).catch(()=>false)){
  for(const id of ['board','board-link','participate'])$(id).hidden=false;
  if(new URLSearchParams(location.search).get('join')==='1'){
   $('desktop-url').href='https://postmodel.ai/tokenbill?join=1#start';
   $('desktop-url').textContent=$('desktop-url').href;
   $('inventory').checked=false;
   $('join').checked=true;
   updateCommand();
  }
  const leaders=$('leaders');
  leaders.textContent='See how your bill compares. Joining is optional.';
  try{
   const board=await request(mount+'/api/leaderboard?metric=api-value&scope=personal');
   if(board.entries.length){
    leaders.textContent=board.entries.slice(0,3).map(e=>'#'+e.rank+' '+e.handle+' · '+usd(e.api_cost_usd)).join('    ');
   }
  }catch{/* The full page offers a retry. */}
 }
}else if($('filters')){
 const today=new Date();
 $('year').value=today.getFullYear()-(today.getMonth()===0&&today.getDate()<=14?1:0);
 $('year').max=today.getFullYear();
 const roasts=Object.fromEntries(TIERS.map(t=>[t.name,t.roast]));

 let demo=false;
 const examples=()=>{
  const owners='Async Lazy Midnight Spicy Curious Turbo Tiny Cosmic Polite Sleepy Sneaky'.split(' ');
  const mascots='Otter Goose Badger Kiwi Cat Panda Koala Duck Moose Llama Hare'.split(' ');
  return Array.from({length:121},(_,i)=>{
   const cost=Math.round(575000/(1+i*.36)**2.1),tier=getTier(cost);
   return {rank:i+1,participants:121,handle:owners[Math.floor(i/11)]+mascots[i%11],
    tier_name:tier.name,api_cost_usd:cost,coverage_start:'2026-01-01',coverage_end:'2026-12-15',
    avatar_id:'tier-0'+tier.tier+'-'+tier.id+(i%2?'-female':'-male')};
  });
 };
 function profile(entry){
  if(entry.public_receipt!==true||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(entry.id))return null;
  const a=document.createElement('a');
  a.href=mount+'/r/'+entry.id;a.textContent=entry.handle;
  return a;
 }
 function feature(entry,tokens){
  const card=document.createElement('article');
  const row=rowFor(entry,tokens);
  const avatar=row.querySelector('img');
  if(avatar)card.append(avatar);
  else{
   const mark=document.createElement('img');
   mark.src=mount+'/assets/tokenbill-mark.svg';
   mark.alt='';
   card.append(mark);
  }
  for(const [tag,value] of [['b','#'+entry.rank+' · '+entry.handle],['strong',row.cells[3].textContent],['span',row.cells[2].textContent],['p',roasts[entry.tier_name]||'']]){
   const part=document.createElement(tag);
   part.textContent=value;
   card.append(part);
  }
  const link=profile(entry);
  if(link)card.querySelector('b').replaceChildren('#'+entry.rank+' · ',link);
  const badge=row.querySelector('.founder');
  if(badge)card.append(badge);
  const dates=document.createElement('small');
  dates.textContent=row.cells[4].textContent;
  card.append(dates);
  return card;
 }
 let revision=0;
 function rowFor(entry,tokens){
  const tr=document.createElement('tr');
  const cell=text=>{const td=document.createElement('td');td.textContent=text;tr.append(td);return td;};
  cell('#'+entry.rank);
  const name=cell(entry.handle),link=profile(entry);
  if(link)name.replaceChildren(link);
  if(entry.founding_regular===true){
   const badge=document.createElement('span');
   badge.className='founder';badge.textContent='✦ Founding 100';name.append(badge);
  }
  if(/^[a-z0-9-]+$/.test(entry.avatar_id)&&entry.avatar_id!=='neutral'){
   const avatar=document.createElement('img');
   avatar.src=mount+'/assets/avatars/'+entry.avatar_id+'.webp';
   avatar.alt='';avatar.loading='lazy';name.prepend(avatar);
  }
  const tier=document.createElement('small');
  tier.textContent=entry.tier_name||'Unpriced';
  name.append(tier);
  cell(entry.tier_name||'Unpriced');
  cell(tokens?Number(entry.total_tokens).toLocaleString('en-US'):usd(entry.api_cost_usd));
  const dates=entry.coverage_start+' – '+entry.coverage_end;
  cell(dates);
  const period=document.createElement('small');period.className='dates';period.textContent=dates;name.append(period);
  return tr;
 }
 async function load(){
  const current=++revision;
  $('featured').replaceChildren();
  $('entries').replaceChildren();
  $('standings').hidden=true;
  $('demo-label').hidden=!demo;
  $('board-title').textContent=demo?'Sample rankings':'Live rankings';
  $('early').hidden=true;
  $('filters').hidden=demo;
  $('examples').hidden=true;
  $('position').hidden=true;
  $('estimate').textContent='';
  $('mine').oninput=null;
  $('empty').hidden=$('retry').hidden=true;
  if(!demo&&!$('year').validity.valid){
   $('standings').hidden=true;
   $('status').textContent='Choose a year from 2020 through '+$('year').max+'.';
   return;
  }
  $('status').textContent='Loading entries…';
  $('standings').hidden=true;
  try{
   const query=new URLSearchParams({year:$('year').value,scope:$('filters').elements.scope.value,metric:$('filters').elements.metric.value});
   const result=demo?{metric:'api-value',entries:examples()}:await request(mount+'/api/leaderboard?'+query);
   if(current!==revision)return;
   const tokens=result.metric==='tokens';
   if(!demo&&result.entries.some(entry=>entry.founding_regular)){
    $('early').hidden=false;
    $('early').textContent='✦ Founding 100 · Early members of the leaderboard';
   }
   $('empty').hidden=!!result.entries.length;
   $('empty').querySelector('b').textContent=Number($('year').value)===new Date().getFullYear()
    ?'First place is up for grabs.':'No entries for these filters.';
   $('examples').hidden=demo||result.entries.length>=3;
   if(!tokens&&result.entries.length){
    $('position').hidden=false;
    $('mine').oninput=()=>{
     const amount=$('mine').valueAsNumber;
     const ahead=result.entries.filter(e=>Number(e.api_cost_usd)>amount).length;
     const truncated=ahead===result.entries.length&&ahead<Number(result.entries[0].participants);
     $('estimate').textContent=!$('mine').validity.valid||!Number.isFinite(amount)
      ? 'Enter a total in dollars and cents.'
      : truncated? 'Outside the top '+ahead+'.':(demo?'Sample position #':'Approximate position #')+(ahead+1);
    };
    if($('mine').value)$('mine').oninput();
   }
   $('featured').replaceChildren(...result.entries.slice(0,3).map(e=>feature(e,tokens)));
   $('metric-label').textContent=demo?'Sample API value':tokens?'Recorded tokens':'API equivalent';
   $('entries').replaceChildren(...result.entries.map(entry=>rowFor(entry,tokens)));
   // Short boards already show every result above, including the dates.
   $('standings').hidden=result.entries.length<=3;
   const showCount=demo||Number(result.entries[0]?.participants)>=25;
   $('status').textContent=showCount&&result.entries.length
    ? (demo?'Fictional examples · ':'Showing ')+result.entries.length+' of '+result.entries[0].participants+' · '+(tokens?'Most tokens':'Highest API equivalent')+' first'
    : '';
  }catch{
   if(current!==revision)return;
   $('retry').hidden=false;
   $('status').textContent='The leaderboard is unavailable. Please try again.';
  }
 }
 $('filters').onchange=$('retry').onclick=load;
 $('filters').onsubmit=e=>{e.preventDefault();load();};
 function switchBoard(sample){
  demo=sample;
  $('mine').value='';
  load();
  (demo?$('exit-demo'):$('filters').querySelector('input:checked')).focus({preventScroll:true});
  $('board-title').scrollIntoView();
 }
 $('examples').onclick=()=>switchBoard(true);
 $('exit-demo').onclick=()=>switchBoard(false);
 load();
}else{
 try{const id=location.pathname.split('/').at(-1),entry=await request(mount+'/api/certificate?id='+encodeURIComponent(id));const parsed=new DOMParser().parseFromString(entry.svg,'image/svg+xml');if(parsed.querySelector('parsererror')||parsed.documentElement.tagName!=='svg')throw new Error('Certificate could not be rendered');$('public-artwork').replaceChildren(document.importNode(parsed.documentElement,true));$('coverage').textContent=entry.coverage_start+' to '+entry.coverage_end+' · '+entry.pricing_version;$('certificate').hidden=false;$('status').textContent='Public certificate shared by its owner.';}catch(e){$('status').textContent=e.message;}
}

if($('report-entry'))$('report-entry').onsubmit=async e=>{e.preventDefault();try{const r=await fetch(mount+'/api/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:location.pathname.split('/').at(-1),reason:$('report-reason').value})});if(!r.ok)throw new Error('Could not send this report. Please try again later.');$('report-status').textContent='Report received for review.';}catch(e){$('report-status').textContent=e.message;}};
