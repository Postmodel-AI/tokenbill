export function renderCoverage(data){

 const list=document.getElementById('coverage-list');
 list.replaceChildren();
 renderYear(data);
 for(const source of data.sources){
  const row=document.createElement('div'),heading=document.createElement('strong');
  heading.textContent=source.label;
  const dates=document.createElement('span');
  dates.textContent=source.firstDay?source.firstDay+' – '+source.lastDay:'No dated requests';
  const days=document.createElement('span');
  days.textContent=source.activeDays+' request day'+(source.activeDays===1?'':'s');
  const status=document.createElement('span');
  status.textContent=source.unpricedTokens?source.unpricedTokens.toLocaleString('en-US')+' tokens unpriced':'Recorded tokens priced';
  if(source.unpricedTokens)status.className='coverage-gap';
  row.append(heading,days,dates,status);list.append(row);
 }
 const notes=[];
 if(!data.sources.length){

  notes.push('No supported requests found. Check the year and local log folders.');
 }
 const missing=['Claude Code','Codex','Cursor'].filter(name=>!data.sources.some(s=>s.label===name));
 if(missing.length)notes.push('No recorded usage found for '+missing.join(', ')+'.');
 if(data.historical?.additionalUsd>0)notes.push('Claude summary estimates are separate from these records.');
 document.getElementById('coverage-note').textContent=notes.join(' ');
}

function renderYear(data){
 const {calendar,observed,elapsed}=data.coverage;
 if(!calendar)return;
 const strip=document.getElementById('year-strip');
 strip.replaceChildren();
 const description=document.getElementById('month-detail');
 document.getElementById('year-heading').textContent=data.year+' · '+observed+' of '+elapsed+' months with requests';
 const labels={future:'Upcoming',empty:'No records',summary:'Claude summary',activity:'Activity only',recorded:'Recorded'};
 function show(m,button){
  for(const item of strip.children)item.setAttribute('aria-pressed',String(item===button));
  const row=data.monthly.find(r=>r.month===m.month);
  const title=button.textContent+' · ';
  if(row){
   const dollars=row.totalTokens===row.unpricedTokens?'No price available':exactUsd(row.pricedCostUsd)+' at API rates';
   description.textContent=title+m.requests+' request day'+(m.requests===1?'':'s')+' · '+dollars+
    (row.unpricedTokens?' · '+row.unpricedTokens.toLocaleString('en-US')+' unpriced tokens':'')+
    (m.summary||m.history?'. Some Claude activity has no matching request.':'');
  }else description.textContent=title+({
   empty:'No requests found. If you used AI then, check other profiles or backups.',
   summary:'Claude reported activity. Summary estimates are separate from monthly costs.',
   activity:'Claude activity found without request counts. No cost assigned.',
   future:'This month has not started.'
  })[m.state];
 }
 for(const m of calendar){
  const button=document.createElement('button');
  button.textContent=new Date(m.month+'-01T00:00Z').toLocaleString('en-US',{month:'short',timeZone:'UTC'});
  const label=button.textContent+' · '+labels[m.state];
  button.setAttribute('aria-label',label);
  button.title=label;
  button.dataset.state=m.state;
  button.setAttribute('aria-pressed','false');
  button.onclick=()=>show(m,button);
  strip.append(button);
 }
 description.textContent='Select a month to check its records. No records can also mean time off.';
}
