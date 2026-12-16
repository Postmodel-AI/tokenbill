export function renderCoverage(data){
 const panel=document.getElementById('source-coverage');
 const list=document.getElementById('coverage-list');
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
  panel.open=true;
  notes.push('No supported requests found. Check the year and local log folders.');
 }
 const missing=['Claude Code','Codex','Cursor'].filter(name=>!data.sources.some(s=>s.label===name));
 if(missing.length)notes.push('No recorded usage found for '+missing.join(', ')+'.');
 if(data.historical?.additionalUsd>0)notes.push('Claude summary estimates are separate from these records.');
 document.getElementById('coverage-note').textContent=notes.join(' ');
}
