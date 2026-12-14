import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture,claude} from './fixtures.mjs';
import {scanAll} from '../src/scanner.mjs';

test('recorded usage remains visible when model prices are unavailable',async t=>{
 const home=await fixture(t,{'.claude/projects/a/a.jsonl':[
  claude('known','2026-01-01T10:00:00Z','claude-sonnet-4-6',{input_tokens:100,output_tokens:10}),
  claude('unknown','2026-02-01T10:00:00Z','future-model',{input_tokens:200,output_tokens:20})
 ]});
 const d=await scanAll({home,year:2026});
 assert.equal(d.usageQuality.complete,true);
 assert.equal(d.pricingQuality.complete,false);
 assert.equal(d.billingSource,null);
 assert.equal(d.totals.totalTokens,330);
 assert.equal(d.totals.activeDays,2);
 assert.equal(d.daily.reduce((n,r)=>n+r.totalTokens,0),330);
 assert.equal(d.topModels.reduce((n,r)=>n+r.totalTokens,0),330);
 assert.equal(d.sources.reduce((n,r)=>n+r.totalTokens,0),330);
 assert.equal(d.usageAggregates.reduce((n,r)=>n+r.inputTokens+r.outputTokens,0),330);
 assert.equal(d.tier,null);
 assert.equal(d.git,null);
});

test('missing cache duration affects valuation but not recorded token totals',async t=>{
 const home=await fixture(t,{'.claude/projects/a/a.jsonl':[claude('a','2026-01-01T10:00:00Z','claude-sonnet-4-6',{input_tokens:20,cache_creation_input_tokens:100})]});
 const d=await scanAll({home,year:2026});
 assert.equal(d.usageQuality.complete,true);
 assert.equal(d.pricingQuality.complete,false);
 assert.equal(d.totals.totalTokens,120);
 assert.equal(d.sources[0].costUsd,null);
});

test('inconsistent TTL detail never truncates the recorded cache write total',async t=>{
 for(const detail of [{},{ephemeral_5m_input_tokens:40,ephemeral_1h_input_tokens:10}]){
  const home=await fixture(t,{'.claude/projects/a/a.jsonl':[claude('a','2026-01-01T10:00:00Z','claude-sonnet-4-6',{input_tokens:20,cache_creation_input_tokens:100,cache_creation:detail})]});
  const d=await scanAll({home,year:2026});
  assert.equal(d.totals.totalTokens,120);assert.equal(d.pricingQuality.complete,false);
 }
});
test('unknown monetary days are not treated as zero in the median',async t=>{
 const home=await fixture(t,{'.claude/projects/a/a.jsonl':[claude('a','2026-01-01T10:00:00Z','claude-sonnet-4-6',{input_tokens:1000000}),claude('b','2026-01-02T10:00:00Z','unknown',{input_tokens:100})]});
 const d=await scanAll({home,year:2026});assert.equal(d.highlights.medianActiveDayCostUsd,null);
});
