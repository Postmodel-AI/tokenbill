// A short story is preferable to a filler statistic. These are editorial
// inclusion rules, not claims about the user's percentile or productivity.
export function storyFor(data){
 const totals=data.totals,consistent=data.quality?.complete;
 const partial=!!data.provisionalTier&&!consistent;
 const amount=row=>partial?row.pricedCostUsd:row.costUsd;
 const tools=(data.sources||[]).filter(s=>amount(s)>0);
 const models=(data.topModels||[]).filter(m=>amount(m)>0);
 const menuRows=tools.length>1?tools.map(s=>({label:s.label,cost:amount(s)})):models.map(m=>({label:m.model,cost:amount(m)}));
 menuRows.sort((a,b)=>b.cost-a.cost||a.label.localeCompare(b.label));
 const menuTotal=menuRows.reduce((n,r)=>n+r.cost,0),menuOther=menuRows.slice(2).reduce((n,r)=>n+r.cost,0);
 const days=(data.daily||[]).map(d=>({...d,costUsd:amount(d)})).filter(d=>Number.isFinite(d.costUsd)&&d.costUsd>0);
 const sorted=days.map(d=>d.costUsd).sort((a,b)=>a-b);
 const median=sorted.length?(sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.ceil((sorted.length-1)/2)])/2:null;
 const best=[...days].sort((a,b)=>b.costUsd-a.costUsd||a.day.localeCompare(b.day))[0];
 const peak=(consistent||partial)&&days.length>=5&&median>0&&best?.costUsd/median>=1.5?{...best,ratio:best.costUsd/median}:null;
 const input=totals.inputTokens+totals.cacheReadTokens+totals.cacheWriteTokens+totals.cacheWriteLongTokens;
 const cacheShare=input>0?totals.cacheReadTokens/input:0;
 return {ids:['bill',...((consistent||partial)&&menuRows.length>1?['menu']:[]),...(peak?['peak']:[]),...((partial||(data.usageQuality?.complete??data.quality?.complete))&&cacheShare>=.2?['cache']:[]),'certificate','get-yours'],menuRows,menuTotal,menuOther,menuBy:tools.length>1?'tool':'model',peak,cacheShare};
}
