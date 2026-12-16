import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,claude} from './fixtures.mjs';
import {scanAll} from '../src/scanner.mjs';
const model='claude-opus-4-6';
const summary=(usage,changes={})=>({firstSessionDate:'2026-02-01T10:00:00Z',lastComputedDate:'2026-05-01',dailyActivity:[{date:'2026-02-01'}],modelUsage:{[model]:usage},...changes});
const profile=(t,s)=>fixture(t,{'.claude/stats-cache.json':s});
const options={historical:true,year:2026,now:'2026-12-15'};
test('overlapping Claude summaries never stack, dated long writes and later requests stay intact',async t=>{
 const home=await fixture(t,{'.claude/projects/a.jsonl':[
  claude('x','2026-02-01T11:00:00Z',model,{input_tokens:1000000,cache_creation_input_tokens:1000000,cache_creation:{ephemeral_1h_input_tokens:1000000}}),
  claude('y','2026-07-01T11:00:00Z',model,{input_tokens:1000000})],
  '.claude/stats-cache.json':summary({inputTokens:3000000,cacheCreationInputTokens:2000000})});
 const includeHome=await profile(t,summary({inputTokens:2000000,cacheReadInputTokens:1000000}));
 const x=await scanAll({...options,home,includeHome,moreHomes:[home]});
 const y=await scanAll({...options,home,historical:false});
 assert.deepEqual(x.totals,y.totals);assert.equal(y.historical,undefined);
 assert.equal(x.totals.apiCostUsd,20);
 assert.equal(x.historical.additionalUsd,16.75);
 assert.equal(x.historical.estimatedUsd,36.75);
 assert.equal(x.historical.ifHourWritesUsd,40.5);
 assert.equal(x.leaderboardEligible,y.leaderboardEligible);
});
test('cross-year, future and corrupt summaries do not affect historical value',async t=>{
 for(const s of [summary({inputTokens:-1}),summary({inputTokens:100},{firstSessionDate:'2025-11-30'}),summary({inputTokens:100},{lastComputedDate:'2026-12-31'})]){
 const x=await scanAll({...options,home:await profile(t,s)});
 assert.equal(x.historical.available,false);
 }
});
test('unknown rates excluded from estimated dollars',async t=>{
 const home=await profile(t,summary({}, {modelUsage:{'claude-unknown':{inputTokens:123}}}));
 const x=await scanAll({...options,home});assert.equal(x.historical.unpricedTokens,123);assert.equal(x.historical.estimatedUsd,0);
});
test('estimate opt-in changes the receipt and certificate without changing measured facts',async t=>{
 const {makeSlides}=await import('../src/slides.mjs');
 const home=await fixture(t,{'.claude/projects/a.jsonl':[claude('m','2026-03-01T10:00:00Z',model,{input_tokens:1000000})],'.claude/stats-cache.json':summary({inputTokens:3000000})});
 const data=await scanAll({...options,home});
 const slides=p=>Object.fromEntries(makeSlides(data,p,{},[]).map(s=>[s.id,s.svg]));
 const regular=slides({}),estimated=slides({estimate:true,sharePaid:123});
 assert.ok(!regular.bill.includes('Estimated gap'));
 assert.ok(estimated.bill.includes('$15')&&estimated.bill.includes('Claude Code')&&estimated.bill.includes('$123.00'));
 assert.ok(!estimated.bill.includes('Estimated gap'));
 assert.ok(!slides({estimate:true,hideMoney:true,sharePaid:123}).bill.includes('$123.00'));
 assert.ok(!estimated.certificate.includes('$123.00'));
 assert.ok(!slides({estimate:true}).bill.includes('Subscriptions paid'));
 assert.ok(estimated.certificate.includes('Historical estimate at API rates'));
 assert.equal(estimated.comparison,undefined);
 assert.ok(!slides({estimate:true,hideMoney:true}).certificate.includes('$15'));
 for(const id of ['peak','relationship'])assert.equal(regular[id],estimated[id]);
 assert.equal(data.totals.apiCostUsd,5);
});
test('a different pricing snapshot cannot enter the current ranking',async()=>{
 const {validateSubmission}=await import('../src/submission.mjs');
 assert.throws(()=>validateSubmission({schemaVersion:3,pricingVersion:'older'}),/pricing version mismatch/);
});
