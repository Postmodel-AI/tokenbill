// A short story is preferable to a filler statistic. These are editorial
// inclusion rules, not claims about the user's percentile or productivity.
export function storyFor(data,estimate=null){
 const activity=data.annualActivity?.days ? data.annualActivity : (data.activity||[]).filter(r=>r.days>=7).sort((a,b)=>b.days-a.days)[0];
 const totals=data.totals,consistent=data.quality?.complete;
 const partial=!!data.provisionalTier&&!consistent;
 const amount=row=>partial?row.pricedCostUsd:row.costUsd;
 const tools=(data.sources||[]).map(s=>({label:s.label,cost:(amount(s)||0)+(s.provider==='claude'&&estimate?estimate.additionalUsd:0)})).filter(s=>s.cost>0);
 if(estimate&&!tools.some(s=>s.label==='Claude Code'))tools.push({label:'Claude Code',cost:estimate.additionalUsd});
 const models=(data.topModels||[]).filter(m=>amount(m)>0);
 const menuRows=tools.length>1?tools:models.map(m=>({label:m.model,cost:amount(m)}));
 if(estimate&&tools.length<2){
  for(const row of estimate.models||[]){
   const existing=menuRows.find(r=>r.label===row.model);
   if(existing)existing.cost+=row.additionalUsd;
   else if(row.additionalUsd>0)menuRows.push({label:row.model,cost:row.additionalUsd});
  }
 }
 menuRows.sort((a,b)=>b.cost-a.cost||a.label.localeCompare(b.label));
 const menuTotal=menuRows.reduce((n,r)=>n+r.cost,0),menuOther=menuRows.slice(2).reduce((n,r)=>n+r.cost,0);
 const days=(data.daily||[]).map(d=>({...d,costUsd:amount(d)})).filter(d=>Number.isFinite(d.costUsd)&&d.costUsd>0);
 const sorted=days.map(d=>d.costUsd).sort((a,b)=>a-b);
 const median=sorted.length?(sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.ceil((sorted.length-1)/2)])/2:null;
 const best=[...days].sort((a,b)=>b.costUsd-a.costUsd||a.day.localeCompare(b.day))[0];
 const peak=(consistent||partial)&&days.length>=5&&median>0&&best?.costUsd/median>=1.5?{...best,ratio:best.costUsd/median}:null;
 const relationship=relationshipFor(data);
 return {ids:['bill',...((consistent||partial)&&menuRows.length>1?['menu']:[]),...(activity?['activity']:[]),...(peak?['peak']:[]),...(relationship?['relationship']:[]),'certificate','get-yours'],activity,menuRows,menuTotal,menuOther,menuBy:tools.length>1?'tool':'model',peak,relationship};
}

export function relationshipFor(data){
 const rows=data.activity||[];
 const c=rows.find(x=>x.tool==='claude')?.period;
 const o=rows.find(x=>x.tool==='codex')?.period;
 if(c&&o&&c.start===o.start&&c.end===o.end&&c.span===o.span){
  // Intersection lower bound. Aggregate counts cannot establish exact dates.
  const shared=c.count+o.count-c.span;
  if(shared>=7)return ['It’s complicated.', 'At least '+shared+' days', 'with both Claude Code and Codex', 'I told them both I wasn’t seeing anyone else.', shared/c.span];
 }
 const top=[...rows].sort((a,b)=>b.days-a.days)[0];
 if(!top)return null;
 const tool=top.tool==='claude'?'Claude Code':'Codex';
 const ratio=top.period?.count/top.period?.span||0;
 if(top.lateDays>=10)return ['After hours.',top.lateDays+' nights','with '+tool+' before 5 am','Let’s keep this between us.',top.lateDays/top.days];
 if(top.period?.span>=28&&ratio>=.8)return ['Practically married.',top.period.count+' of '+top.period.span+' days','with '+tool,'We’re looking at shared storage.',ratio];
 if(top.days>=30)return ['Going steady.',top.days+' days','with '+tool,'It has a key to my repo.',ratio];
 return ['Just talking.',top.days+(top.days===1?' day':' days'),'with '+tool,'Too soon to share a calendar.',ratio];
}

// Compare like periods in UTC. Never round a day's cost up to the threshold.
export function breakEven(data,paid,month=''){
 const invalid=state=>({state,day:null});
 if(!Number.isFinite(paid)||paid<0||!Number.isSafeInteger(Math.round(paid*100))||
    Math.round(paid*100)/100!==paid)return invalid('invalid');
 if(paid===0)return invalid('free');
 if(month&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return invalid('invalid');
 const rows=(data.daily||[]).filter(r=>!month||r.day.slice(0,7)===month).sort((a,b)=>a.day.localeCompare(b.day));
 if(!rows.length)return invalid('empty');
 const first=month?month+'-01':data.coverage.start;
 const last=month?new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10):data.coverage.end;
 let partial=!data.quality.complete||!first||!last||data.coverage.start>first||data.coverage.end<last;
 let day=null,priced=false;
 const threshold=BigInt(Math.round(paid*100))*100000000n;
 let scaled=0n;
 for(const row of rows){
  if(row.costUsd==null||row.unpricedTokens>0)partial=true;
  const amount=row.pricedCostUsd??row.costUsd;
  if(!Number.isFinite(amount)||amount<0){partial=true;continue;}
  if(row.costUsd!=null||amount>0)priced=true;
  scaled+=BigInt(Math.round(amount*1e10));
  if(!day&&scaled>=threshold)day=row.day;
 }
 if(!priced)return invalid('unpriced');
 const total=Number(scaled)/1e10;
 return {state:day?'reached':'below',day,partial,total,first,last};
}
