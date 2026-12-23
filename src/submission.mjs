import {CATEGORIES,PRICING_VERSION,canonicalModel,getRate,priceTokens,validateUsage} from './rates.mjs';
import {getTier} from './tiers.mjs';
import {AVATARS} from './preferences.mjs';
// Private deployment labels must never cross the device boundary.
export function publicAggregates(rows){
 const grouped=new Map();
 for(const row of rows){
  const known=!!getRate(row.model),model=known?canonicalModel(row.model):'unknown';
  const band=known?row.band:'standard',key=model+':'+band;
  const out=grouped.get(key)??{model,band,pricingKnown:known};
  if(row.pricingKnown===false)out.pricingKnown=false;
  const usage=validateUsage(row);
  for(const category of CATEGORIES)out[category]=(out[category]||0)+usage[category];
  grouped.set(key,out);
 }
 return [...grouped.values()];
}
export function validateSubmission(body,now=new Date()){
 if(!body||typeof body!=='object'||Array.isArray(body)||![2,3].includes(body.schemaVersion)||body.pricingVersion!==PRICING_VERSION)throw new Error('Report or pricing version mismatch. Download the latest TokenBill release and rescan before publishing. Your private exports still work');
 const year=body.year;if(!Number.isInteger(year)||year<2020||year>now.getUTCFullYear())throw new Error('Invalid year');
 const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
 const {start,end}=body.coverage||{};if(!date(start)||!date(end)||!start.startsWith(year+'-')||!end.startsWith(year+'-')||start>end||end>now.toISOString().slice(0,10))throw new Error('Invalid recorded coverage');
 if(!['personal','team'].includes(body.scope))throw new Error('Choose personal or team scope');
 const handle=typeof body.handle==='string'?body.handle.trim():'';if(!/^[a-zA-Z0-9._-]{1,32}$/.test(handle))throw new Error('Handle must use 1–32 letters, digits, dots, underscores or hyphens');
 const v=body.visibility;if(!v||typeof v.publicReceipt!=='boolean'||typeof v.leaderboard!=='boolean'||(!v.publicReceipt&&!v.leaderboard))throw new Error('Explicit publication choice required');
 if(!Array.isArray(body.aggregates)||!body.aggregates.length||body.aggregates.length>100)throw new Error('Invalid model aggregates');
 const modern=body.schemaVersion===3;if(modern&&body.usageDefinitionVersion!=='recorded-tokens-v1')throw new Error('Unsupported usage definition');
 let cost=0,totalTokens=0,pricingComplete=true;const keys=new Set();const aggregates=body.aggregates.map(row=>{
  if(typeof row.model!=='string'||!row.model||row.model.length>100||!/^[a-z0-9._-]+$/.test(row.model)||canonicalModel(row.model)!==row.model||!['standard','long'].includes(row.band))throw new Error('Invalid model or pricing band');
  const key=row.model+':'+row.band;if(keys.has(key))throw new Error('Duplicate model/pricing band');keys.add(key);
  const usage=validateUsage(row);const p=priceTokens(row.model,usage,row.band);if(p.costUsd==null||row.pricingKnown===false){if(!modern)throw new Error('Unknown or unsupported model pricing');pricingComplete=false;}
  else cost+=p.costUsd;totalTokens+=p.totalTokens;if(!Number.isSafeInteger(totalTokens))throw new Error('Token total too large');
  return {model:getRate(row.model)?row.model:"unknown",band:row.band,...(modern?{pricingKnown:row.pricingKnown!==false&&p.costUsd!=null}:{}),...Object.fromEntries(CATEGORIES.map(k=>[k,usage[k]]))};
 });
 if(!totalTokens||!Number.isFinite(cost)||cost>1e9)throw new Error('Invalid aggregate total');
 cost=Math.round(cost*1e10)/1e10;const tier=pricingComplete?getTier(cost):null;
 if(modern&&!['tokens','api-value'].includes(body.metric))throw new Error('Choose a ranking metric');
 if(modern&&body.metric==='api-value'&&!pricingComplete)throw new Error('Complete pricing is required for API-value ranking');
 if(body.avatarId!=='neutral'&&!AVATARS.some(a=>a.id===body.avatarId&&a.tier===tier?.tier))throw new Error('Avatar does not match the calculated tier');
 return {...(modern?{schema_version:3,usage_version:'recorded-tokens-v1',metric:body.metric,pricing_complete:pricingComplete}:{}),year,scope:body.scope,pricing_version:PRICING_VERSION,coverage_start:start,coverage_end:end,handle,avatar_id:body.avatarId,api_cost_usd:pricingComplete?cost:null,total_tokens:totalTokens,tier:tier?.tier??null,tier_name:tier?.name??null,roast:tier?.roast??null,aggregates,public_receipt:v.publicReceipt,listed:v.leaderboard,trust:'self-reported local logs'};
}
