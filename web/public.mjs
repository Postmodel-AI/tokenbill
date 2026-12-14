const mount=new URL('.',import.meta.url).pathname.replace(/\/$/,'');
const $=id=>document.getElementById(id),usd=n=>'$'+Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
async function request(path){const res=await fetch(path,{signal:AbortSignal.timeout(15000)});const body=await res.json();if(!res.ok)throw new Error(body.error||'Could not load entries');return body;}
if($('filters')){
 const command=$('install').textContent,normal=$('next-step').textContent;
 $('inventory').onchange=()=>{
  const dry=$('inventory').checked;
  $('install').textContent=command+(dry?' --dry-run':'');
  $('copy-install').textContent=dry?'Copy file check':'Copy command';
  $('next-step').textContent=dry?'This lists file counts by folder. Uncheck the box and copy again to generate your report.':normal;
 };
 $('inventory').onchange();
 $('copy-install').onclick=async()=>{try{await navigator.clipboard.writeText($('install').textContent);$('copy-install').textContent='Copied'}catch{const range=document.createRange();range.selectNodeContents($('install'));getSelection().removeAllRanges();getSelection().addRange(range);$('copy-install').textContent='Select and copy the command'}};
 $('year').value=new Date().getFullYear();$('year').max=new Date().getFullYear();
 async function load(){try{$('status').textContent='Loading entries…';const result=await request(mount+'/api/leaderboard?year='+encodeURIComponent($('year').value)+'&scope='+encodeURIComponent($('scope').value)+'&metric='+encodeURIComponent($('metric').value));$('metric-label').textContent=result.metric==='tokens'?'Recorded tokens':'API-equivalent cost';$('entries').replaceChildren();for(const entry of result.entries){const tr=document.createElement('tr');for(const value of [entry.rank,entry.handle,entry.tier_name||'Not priced',result.metric==='tokens'?Number(entry.total_tokens).toLocaleString('en-US'):usd(entry.api_cost_usd),entry.coverage_start+' to '+entry.coverage_end]){const td=document.createElement('td');td.textContent=value;tr.append(td);}$('entries').append(tr);}$('status').textContent=result.entries.length?'Showing up to 100 of '+result.entries[0].participants+' participants. Updated '+new Date(result.asOf).toLocaleString()+'.':'No entries yet. Your private report is ready whenever you want to join.';}catch(e){$('entries').replaceChildren();$('status').textContent=e.message+'. Try again using Show entries.';}}
 $('filters').onsubmit=e=>{e.preventDefault();load();};if(await request(mount+'/healthz').then(r=>r.configured).catch(()=>false)){$('board').hidden=false;$('management').hidden=false;load();}
}else{
 try{const id=location.pathname.split('/').at(-1),entry=await request(mount+'/api/certificate?id='+encodeURIComponent(id));const parsed=new DOMParser().parseFromString(entry.svg,'image/svg+xml');if(parsed.querySelector('parsererror')||parsed.documentElement.tagName!=='svg')throw new Error('Certificate could not be rendered');$('public-artwork').replaceChildren(document.importNode(parsed.documentElement,true));$('coverage').textContent=entry.coverage_start+' to '+entry.coverage_end+' · '+entry.pricing_version;$('certificate').hidden=false;$('status').textContent='Public certificate shared by its owner.';}catch(e){$('status').textContent=e.message;}
}

if($('report-entry'))$('report-entry').onsubmit=async e=>{e.preventDefault();try{const r=await fetch(mount+'/api/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:location.pathname.split('/').at(-1),reason:$('report-reason').value})});if(!r.ok)throw new Error('Could not send this report. Please try again later.');$('report-status').textContent='Report received for review.';}catch(e){$('report-status').textContent=e.message;}};
