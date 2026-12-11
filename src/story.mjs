// A short story is preferable to a filler statistic. These are editorial
// inclusion rules, not claims about the user's percentile or productivity.
export function storyFor(data){
 const totals=data.totals,consistent=data.usageQuality?.complete??data.quality?.complete;
 const tools=(data.sources||[]).filter(s=>s.totalTokens>0);
 const models=(data.topModels||[]).filter(m=>m.totalTokens>0);
 const menuRows=tools.length>1?tools.map(s=>({label:s.label,tokens:s.totalTokens})):models.map(m=>({label:m.model,tokens:m.totalTokens}));
 menuRows.sort((a,b)=>b.tokens-a.tokens||a.label.localeCompare(b.label));
 const menuTotal=menuRows.reduce((n,r)=>n+r.tokens,0),menuOther=menuRows.slice(2).reduce((n,r)=>n+r.tokens,0);
 const days=(data.daily||[]).filter(d=>Number.isSafeInteger(d.totalTokens)&&d.totalTokens>0);
 const sorted=days.map(d=>d.totalTokens).sort((a,b)=>a-b);
 const median=sorted.length?(sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.ceil((sorted.length-1)/2)])/2:null;
 const best=[...days].sort((a,b)=>b.totalTokens-a.totalTokens||a.day.localeCompare(b.day))[0];
 const peak=consistent&&days.length>=5&&median>0&&best?.totalTokens/median>=1.5?{...best,ratio:best.totalTokens/median}:null;
 const input=totals.inputTokens+totals.cacheReadTokens+totals.cacheWriteTokens+totals.cacheWriteLongTokens;
 const cacheShare=input>0?totals.cacheReadTokens/input:0;
 return {ids:['bill',...(consistent&&menuRows.length>1?['menu']:[]),...(peak?['peak']:[]),...(consistent&&cacheShare>=.2?['cache']:[]),'certificate','get-yours'],menuRows,menuTotal,menuOther,menuBy:tools.length>1?'tool':'model',peak,cacheShare};
}
