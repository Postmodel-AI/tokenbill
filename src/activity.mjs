// Device-local activity is separate from the UTC request ledger. Discard text,
// IDs and timestamps before serializing the report.
export const localDay=date=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const iso=n=>new Date(n*86400000).toISOString().slice(0,10);
const ordinal=d=>Date.parse(d)/86400000;
export function activityTracker(year,now){
 const end=[localDay(new Date(now)),year+'-12-31'].sort()[0];
 const days={claude:new Set(),codex:new Set()},inputs={claude:new Set(),codex:new Set()};
 function addDay(tool,d){
  if(typeof d==='string'&&d.startsWith(year+'-')&&d<=end&&Number.isInteger(ordinal(d))&&iso(ordinal(d))===d)days[tool].add(d);
 }
 function mark(tool,time,input=false){
  if(!['number','string'].includes(typeof time))return;
  const date=new Date(time);
  if(date.getFullYear()!==year||date.getTime()>now)return;
  addDay(tool,localDay(date));
  if(input)inputs[tool].add(+date);
 }
 function event(tool,row){
  if(tool==='codex'){
   if(row.type==='event_msg'&&row.payload?.type==='user_message')mark(tool,row.timestamp,true);
   return;
  }
  if(row.type!=='user'||row.isMeta||row.isSidechain||row.isCompactSummary||row.sourceToolAssistantUUID||row.toolUseResult||row.agentId)return;
  const c=row.message?.content;
  const text=Array.isArray(c)?c.filter(v=>v?.type==='text').map(v=>v.text).join(''):c;
  if(typeof text==='string'&&text.trim()&&!/^\s*(<|This session is being continued|\[Request interrupted)/.test(text))mark(tool,row.timestamp,true);
 }
 function report(tool){
  const timestamps=[...inputs[tool]].sort((a,b)=>a-b);
  const inputDays=new Set(timestamps.map(t=>localDay(new Date(t))));
  let ms=0,streak=0,longest=0,last=-2,weekends=0,lateDays=new Set();
  for(let i=0;i<timestamps.length;i++){
   const gap=timestamps[i]-timestamps[i-1];
   if(gap<=900000)ms+=gap;
   const d=new Date(timestamps[i]);
   if(d.getHours()<5)lateDays.add(localDay(d));
  }
  for(const d of [...days[tool]].sort()){
   const n=ordinal(d);
   streak=n===last+1?streak+1:1;last=n;longest=Math.max(longest,streak);
   if([0,6].includes(new Date(d).getUTCDay()))weekends++;
  }
  const start=year+'-01-01';
  const span=ordinal(end)-ordinal(start)+1;
  return {tool,days:days[tool].size,inputDays:inputDays.size,estimatedMinutes:Math.round(ms/60000),weekends,longest,lateDays:lateDays.size,
   period:{start,end,span,count:days[tool].size}};
 }
 // Only monthly counts leave the tracker. Agent activity, repeated requests
 // and different tools on one device-local date contribute one day together.
 function annual(otherDates=new Set()){
  const combined=new Set([...days.claude,...days.codex,...otherDates]);
  const months=Array(12).fill(0);
  for(const d of combined) months[Number(d.slice(5,7))-1]++;
  const tool=otherDates.size||days.claude.size&&days.codex.size?'all':days.claude.size?'claude':'codex';
  return {tool,days:combined.size,months,through:end};
 }
 return {annual,dates:()=>[...days.claude,...days.codex],addDay,mark,event,results:()=>['claude','codex'].map(report).filter(r=>r.days)};
}
