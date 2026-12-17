import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {fixture,claude} from './fixtures.mjs';
import {scanAll,inspectSources} from '../src/scanner.mjs';
import {usd} from '../src/slides.mjs';

const opts={year:2026,now:'2026-12-17T12:00Z',historical:true};
const request=(date,id=date)=>claude(id,date+'T12:00:00Z','claude-opus-4-5',{input_tokens:101540});

test('named profiles recover January and compressed copies count once across homes',async t=>{
 const jan=request('2026-01-03'),sept=request('2026-09-14');
 const home=await fixture(t,{'.claude/projects/log.jsonl':[sept],'.claude-secret/projects/log.jsonl.gz':[]});
 await fs.writeFile(home+'/.claude-secret/projects/log.jsonl.gz',gzipSync([jan,sept].map(x=>JSON.stringify(x)).join('\n')));
 const codex={timestamp:'2026-12-12T10:00:00Z',payload:{thread_id:'t',response_id:'r',model:'gpt-5.2',usage:{input_tokens:1000}}};
 const includeHome=await fixture(t,{'.codex_office/archived_sessions/a.jsonl':[codex],'.codex.work/sessions/b.jsonl':[codex]});
 const d=await scanAll({...opts,home,includeHome});
 assert.equal(d.coverage.observed,3);
 assert.equal(d.coverage.start,'2026-01-03');
 assert.equal(d.totals.turns,3);
 assert.equal(d.totals.totalTokens,204080);
 assert.doesNotMatch(JSON.stringify([d,inspectSources({home,includeHome})]),/secret|office|PRIVATE SENTINEL/);
});

test('the calendar separates requests, summaries, history, absent and future months',async t=>{
 const home=await fixture(t,{
  '.claude/projects/a.jsonl':[request('2026-01-04'),request('2025-12-31'),request('2026-12-25')],
  '.claude-team/stats-cache.json':{dailyActivity:[{date:'2026-02-01'}]},
  '.claude-team/history.jsonl':[{timestamp:Date.parse('2026-03-10T12:00Z')}]
 });
 const d=await scanAll({...opts,home,now:'2026-04-15'});
 assert.deepEqual(d.coverage.calendar.slice(0,5).map(m=>m.state),['recorded','summary','activity','empty','future']);
 assert.equal(d.coverage.calendar.length,12);
 assert.equal(d.coverage.review,true);
 assert.equal(d.coverage.elapsed,4);
 assert.equal(d.totals.apiCostUsd,.5077);
 assert.equal(usd(.5077),'$0.51');
 assert.equal(usd(.001),'<$0.01');
 assert.equal(d.monthly.length,1);
});

test('unknown duration preserves the original context band, account ledger and other categories',async t=>{
 const r=claude('a','2026-01-02T10:00Z','claude-haiku-5-5',{input_tokens:90000,output_tokens:1000,cache_read_input_tokens:10000,cache_creation_input_tokens:5000});
 const home=await fixture(t,{'.claude/projects/log.jsonl':[r,r]});
 const d=await scanAll({...opts,home,byAccount:true});
 assert.equal(d.totals.apiCostUsd,.048);
 assert.equal(d.totals.totalTokens,106000);
 assert.equal(d.totals.unpricedTokens,5000);
 assert.equal(d.aggregates[0].band,'long');
 assert.equal(d.aggregates[0].cacheWriteTokens,0);
 assert.equal(d.usageAggregates[0].pricingKnown,false);
 assert.equal(d.leaderboardEligible,false);
 for(const row of [d.daily[0],d.monthly[0],d.topModels[0],d.sources[0],d.claudeAccounts.months[0].unknown]){
  assert.equal(row.unpricedTokens,5000);
  assert.ok(Math.abs(row.pricedCostUsd-.048)<1e-10);
 }
});

test('nonstandard service tiers stay unpriced even when cache details are missing',async t=>{
 const r=request('2026-01-01');
 r.message.usage.service_tier='priority';
 r.message.usage.cache_creation_input_tokens=20;
 const home=await fixture(t,{'.claude/projects/r.jsonl':[r]});
 const d=await scanAll({...opts,home});
 assert.equal(d.totals.apiCostUsd,0);
 assert.equal(d.totals.unpricedTokens,101560);
});

test('corrupt compressed files do not discard other profiles',async t=>{
 const home=await fixture(t,{'.claude/projects/r.jsonl':[request('2026-01-01')],'.claude-work/projects/b.jsonl.gz':[{}]});
 const d=await scanAll({...opts,home});
 assert.equal(d.usageQuality.recordIssues.unreadableFiles,1);
 assert.equal(d.totals.apiCostUsd,.5077);
 assert.equal(d.quality.complete,false);
});
