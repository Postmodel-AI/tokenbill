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
  $('next-step').textContent=dry?'This still runs TokenBill. It counts Claude Code and Codex files without opening the logs. Uncheck to generate a report.':participating?'Review before you publish. Joining sends your chosen handle, character, dates and model totals. Keep the local session to manage your entry.':normal;
 };
 $('inventory').onchange=$('join').onchange=updateCommand;
 $('join').checked=false;
 updateCommand();
 $('join-link').onclick=()=>{
  $('inventory').checked=false;
  $('join').checked=true;
  updateCommand();
 };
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
 $('year').value=new Date().getFullYear();$('year').max=new Date().getFullYear();
 const roasts={
  "Token Tourist": "A few prompts in. Already an AI expert.",
  "Prompt Regular": "You say “last question” like you mean it.",
  "Token Goblin": "Even your follow-up questions have follow-ups.",
  "Senior Token Burner": "“Make it shorter” is getting expensive.",
  "Chief Token Officer": "They should name the next data centre after you.",
  "Token Tycoon": "The cloud sends you a birthday card.",
  "Data Centre Sponsor": "Somewhere, a GPU has you listed as its emergency contact.",
  "The Final Boss": "The next data centre should be named after you."
};
 $('flip').onclick=()=>{
  $('ticket').hidden=!$('ticket').hidden;
  $('award').hidden=!$('ticket').hidden;
  $('flip').textContent=$('ticket').hidden?'See sample bill':'See sample roast';
 };
 $('demo').onclick=()=>{
  if(!$('ticket').hidden)$('flip').click();
  $('flip').focus({preventScroll:true});
  $('award').scrollIntoView({block:'center'});
 };
 $('paid').oninput=$('api-total').oninput=()=>{
  const fields=[$('api-total'),$('paid')];
  const cents=fields.map(f=>Math.round(f.valueAsNumber*100));
  const diff=cents[0]-cents[1];
  $('difference').textContent=fields.some(f=>!f.validity.valid)||!cents.every(Number.isSafeInteger)
   ? 'Enter both totals in dollars and cents.'
   : diff===0?'Same cost.':'API pricing would be '+usd(Math.abs(diff)/100)+(diff>0?' higher.':' lower.');
 };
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
  return card;
 }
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
  const tier=document.createElement('small');
  tier.textContent=entry.tier_name||'Unpriced';
  name.append(tier);
  cell(entry.tier_name||'Unpriced');
  cell(tokens?Number(entry.total_tokens).toLocaleString('en-US'):usd(entry.api_cost_usd));
  cell(entry.coverage_start+' – '+entry.coverage_end);
  return tr;
 }
 async function load(){
  const current=++revision;
  $('featured').replaceChildren();
  $('position').hidden=true;
  $('estimate').textContent='';
  $('mine').oninput=null;
  $('empty').hidden=$('retry').hidden=true;
  if(!$('year').validity.valid){
   $('standings').hidden=true;
   $('status').textContent='Choose a year from 2020 through '+$('year').max+'.';
   return;
  }
  $('status').textContent='Loading entries…';
  $('standings').hidden=true;
  try{
   const query=new URLSearchParams({year:$('year').value,scope:$('filters').elements.scope.value,metric:$('filters').elements.metric.value});
   const result=await request(mount+'/api/leaderboard?'+query);
   if(current!==revision)return;
   const tokens=result.metric==='tokens';
   $('empty').hidden=!!result.entries.length;
   if(!tokens&&result.entries.length){
    $('position').hidden=false;
    $('mine').oninput=()=>{
     const amount=$('mine').valueAsNumber;
     const ahead=result.entries.filter(e=>Number(e.api_cost_usd)>amount).length;
     const truncated=ahead===result.entries.length&&ahead<Number(result.entries[0].participants);
     $('estimate').textContent=!$('mine').validity.valid||!Number.isFinite(amount)
      ? 'Enter a total in dollars and cents.'
      : truncated?'Outside the top '+ahead+'.':'Approximate position #'+(ahead+1);
    };
    if($('mine').value)$('mine').oninput();
   }
   $('featured').replaceChildren(...result.entries.slice(0,3).map(e=>feature(e,tokens)));
   $('metric-label').textContent=tokens?'Recorded tokens':'API equivalent';
   $('entries').replaceChildren(...result.entries.map(entry=>rowFor(entry,tokens)));
   $('standings').hidden=!result.entries.length;
   $('status').textContent=result.entries.length
    ? 'Showing '+result.entries.length+' of '+result.entries[0].participants+' · '+(tokens?'Most tokens':'Highest API equivalent')+' first'
    : '';
  }catch{
   if(current!==revision)return;
   $('retry').hidden=false;
   $('status').textContent='The leaderboard is unavailable. Retry or get your private report above.';
  }
 }
 $('filters').onchange=$('retry').onclick=load;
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
