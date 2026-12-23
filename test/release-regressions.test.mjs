import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {parseArgs} from '../src/cli-options.mjs';
import {scanAll,inspectSources} from '../src/scanner.mjs';
import {publicAggregates,validateSubmission} from '../src/submission.mjs';
import {PRICING_VERSION,priceTokens} from '../src/rates.mjs';
import {fixture,claude} from './fixtures.mjs';

test('recap rollover obeys explicit year',()=>{
 for(const day of [1,14,15]){
  const now=new Date(2027,0,day);
  assert.equal(parseArgs([],now).year,day<=14?2026:2027);
  assert.equal(Number(parseArgs(['--year','2025'],now).year),2025);
 }
});
test('local midnight matches real requests without consuming two summary days',async t=>{
 const tz=process.env.TZ;
 t.after(()=>{if(tz===undefined)delete process.env.TZ;else process.env.TZ=tz;});
 process.env.TZ='Europe/Berlin';
 for(const dates of [['2026-02-02'],['2026-02-01'],['2026-02-01','2026-02-02'],['2026-02-03']]){
  const home=await fixture(t,{'.claude/projects/a.jsonl':[claude('1','2026-02-01T23:30:00Z','claude-opus-4-5',{input_tokens:1000000})],
   '.claude/stats-cache.json':{dailyActivity:dates.map(date=>({date}))}});
  const r=await scanAll({home,year:2026,now:'2026-12-10'});
  assert.equal(r.totals.apiCostUsd,5);
  assert.equal(r.usageQuality.claudeSummaryGapDays,dates.length>1||dates.includes('2026-02-03')?1:0);
 }
});
test('linked profiles are reported without following links or exposing private names',async t=>{
 const home=await fixture(t,{}),other=await fixture(t,{'projects/a.jsonl':[claude('1','2026-01-03T00:00Z','claude-opus-4-5',{input_tokens:1000})]});
 for(const name of ['.claude','.codex-private-name'])await fs.symlink(other,home+'/'+name,'dir');
 const options={home,year:2026,now:'2026-12-10'};
 const r=await scanAll(options);
 assert.equal(r.totals.totalTokens,0);
 for(const output of [r,inspectSources(options)]){
  assert.match(JSON.stringify(output),/--claude-dir/);assert.match(JSON.stringify(output),/--codex-dir/);
  assert.doesNotMatch(JSON.stringify(output),/private-name/);
 }
 assert.equal((await scanAll({...options,claudeDirs:[other]})).totals.totalTokens,1000);
});
test('Claude aliases use standard rates and private models collapse before publication',()=>{
 for(const id of ['us.anthropic.claude-sonnet-4-5-20250929-v1:0','publishers/anthropic/models/claude-sonnet-4-5@20250929'])
  assert.equal(priceTokens(id,{inputTokens:1000}).costUsd,.003);
 const rows=['private','private:deployment'].map(model=>({model,band:'standard',inputTokens:123}));
 const aggregates=publicAggregates(rows);
 assert.equal(aggregates.length,1);assert.equal(aggregates[0].inputTokens,246);
 assert.doesNotMatch(JSON.stringify(aggregates),/private/);
 const body={schemaVersion:3,usageDefinitionVersion:'recorded-tokens-v1',metric:'tokens',year:2026,scope:'personal',handle:'alias',pricingVersion:PRICING_VERSION,avatarId:'neutral',coverage:{start:'2026-01-01',end:'2026-01-01'},visibility:{leaderboard:true,publicReceipt:false}};
 for(const batch of [aggregates,[rows[0]]]){
  const result=validateSubmission({...body,aggregates:batch},new Date('2026-12-01'));
  assert.equal(result.api_cost_usd,null);assert.equal(result.aggregates[0].model,'unknown');
 }
});

import {platformUrl} from '../src/sharing.mjs';
test('X uses a single link for all captions',()=>{
 const link='https://postmodel.ai/tokenbill';
 for(const caption of ['Find yours: ','What did you get?\n','What would yours cost? ']){
  const params=new URL(platformUrl('x',caption+link)).searchParams;
  assert.equal(params.get('url'),link);assert.ok(!params.get('text').includes(link));
 }
});
