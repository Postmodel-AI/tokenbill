// USD per million, standard valuation snapshot, not historical invoices.
// Sources checked 2026-12-10: platform.claude.com/docs/en/about-claude/pricing;
// developers.openai.com/api/docs/models/{gpt-5-codex,gpt-5.1-codex-max,gpt-5.2,gpt-5.4,gpt-6.1-sol,gpt-6.2-astra}.
export const PRICING_VERSION='standard-usd-2026-12-14-v4';
export const CATEGORIES=['inputTokens','outputTokens','cacheReadTokens','cacheWriteTokens','cacheWriteLongTokens'];
const table=Object.create(null);
function add(names,rates,threshold=null,long=null){for(const n of names.split(','))table[n]={rates,threshold,long};}
// Write columns: 5m/1h for Claude; 30m/12h for GPT-6.
add('claude-opus-5-5',[4,20,.2,5,8]);
add('claude-opus-5,claude-opus-4-8,claude-opus-4-7,claude-opus-4-6,claude-opus-4-5',[5,25,.5,6.25,10]);
add('claude-opus-4-1,claude-opus-4',[15,75,1.5,18.75,30]);
add('claude-sonnet-5-5',[2,10,.1,2.5,4]);
add('claude-sonnet-5',[2,10,.2,2.5,4]);
add('claude-sonnet-4-6,claude-sonnet-4-5,claude-sonnet-4',[3,15,.3,3.75,6]);
add('claude-haiku-4-5',[1,5,.1,1.25,2]);
add('claude-haiku-5-5',[.1,.5,.01,.125,.2],100000,[.5,2.5,.05,.625,1]);
add('claude-fable-5-2',[8,40,.2,10,16]);
add('claude-fable-5-1',[10,50,.25,12.5,20]);
add('claude-fable-5',[10,50,1,12.5,20]);
add('gpt-5-codex,gpt-5.1-codex-max',[1.25,10,.125,null,null]);
add('gpt-5.2,gpt-5.2-codex,gpt-5.3-codex',[1.75,14,.175,null,null]);
add('gpt-5.4',[2.5,15,.25,null,null],272000,[5,22.5,.5,null,null]);
add('gpt-6.1-sol,gpt-6.2-sol',[2,10,.1,2.5,5],272000,[4,15,.2,5,10]);
add('gpt-6.2-astra',[8,40,.4,10,20],272000,[16,60,.8,20,40]);
// Observed legacy models, verified against official model pages on 2026-12-11.
add('gpt-6-astra',[10,50,1,12.5,25],272000,[20,75,2,25,50]);
add('gpt-6-sol',[2,10,.2,2.5,5],272000,[4,15,.4,5,10]);
add('gpt-6-luna',[.1,.5,.01,.125,.25],272000,[.2,.75,.02,.25,.5]);
add('gpt-6.1-terra',[1,5,.05,1.25,2.5],272000,[2,7.5,.1,2.5,5]);
// Standard text rates checked Dec 14. developers.openai.com/api/docs/models/{id}
// and ai.google.dev/gemini-api/docs/pricing. Never infer an Auto route.
add('gpt-5.6-sol',[5,30,.5,6.25,12.5],272000,[10,45,1,12.5,25]);
add('gpt-5.6-terra',[2,12,.2,2.5,null],272000,[4,18,.4,5,null]);
add('gpt-5.6-luna',[.2,1.2,.02,.25,null],272000,[.4,1.8,.04,.5,null]);
add('gpt-6.3-astra',[8,40,.4,10,20],272000,[16,60,.8,20,40]);
add('gpt-5.5',[5,30,.5,null,null],272000,[10,45,1,null,null]);
add('gpt-5.1',[1.25,10,.125,null,null]);
add('gpt-4o',[2.5,10,1.25,null,null]);
// https://docs.x.ai/developers/pricing — standard API equivalent, long at >=200k.
add('grok-4.7',[2,6,.5,null,null],199999,[4,12,1,null,null]);
add('gemini-3.1-pro-preview',[2,12,.2,null,null],200000,[4,18,.4,null,null]);
add('gemini-2.5-pro',[1.25,10,.125,null,null],200000,[2.5,15,.25,null,null]);
add('gemini-2.5-flash',[.3,2.5,.03,null,null]);
export function canonicalModel(name){
 const id=String(name||'').toLowerCase()
  .replace(/^(anthropic|openai|google)\//,'')
  .replace(/^publishers\/anthropic\/models\/(?=claude-)/,'')
  .replace(/^(?:(?:us|eu|apac|global)\.)?anthropic\.(?=claude-)/,'')
  .replace(/^(claude-[a-z0-9.-]+)(?:@\d{8}|-v1:0)$/,'$1');
 return id.replace(/-\d{4}-?\d{2}-?\d{2}$/,'');
}
export function getRate(model){return table[canonicalModel(model)]||null;}
export function validateUsage(usage){const out={};for(const k of CATEGORIES){const n=usage[k]??0;if(!Number.isSafeInteger(n)||n<0)throw new Error('Invalid token count: '+k);out[k]=n;}if(!Number.isSafeInteger(Object.values(out).reduce((a,b)=>a+b,0)))throw new Error('Token total exceeds safe integer');return out;}
export function contextBand(model,usage){const r=getRate(model);const input=CATEGORIES.filter(k=>k!=='outputTokens').reduce((n,k)=>n+(usage[k]||0),0);return r?.threshold&&input>r.threshold?'long':'standard';}
export function priceTokens(model,usage,band){const u=validateUsage(usage);const rate=getRate(model);const selected=band||contextBand(model,u);if(!['standard','long'].includes(selected))throw new Error('Invalid pricing band');const rates=selected==='long'?rate?.long:rate?.rates;const totalTokens=Object.values(u).reduce((a,b)=>a+b,0);if(!rates||CATEGORIES.some((k,i)=>u[k]>0&&rates[i]==null))return {...u,totalTokens,costUsd:null,band:selected};const costUsd=CATEGORIES.reduce((n,k,i)=>n+u[k]*(rates[i]||0)/1e6,0);return {...u,totalTokens,costUsd,band:selected};}
