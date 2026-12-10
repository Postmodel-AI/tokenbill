import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {scanAll} from '../src/scanner.mjs';
async function run(t,rows,provider='codex'){const home=await fs.mkdtemp(path.join(os.tmpdir(),'tokenbill-edge-'));t.after(()=>fs.rm(home,{recursive:true,force:true}));const dir=path.join(home,provider==='codex'?'.codex/sessions/2026':'.claude/projects/a');await fs.mkdir(dir,{recursive:true});await fs.writeFile(path.join(dir,'a.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n'));return scanAll({home,year:2026,noGit:true});}
const meta=(id,time='2026-01-01T00:00:00Z',more={})=>({type:'session_meta',payload:{id,timestamp:time,...more}});
const ctx={type:'turn_context',payload:{model:'gpt-5.2'}};
const count=(timestamp,n,more={})=>({timestamp,type:'event_msg',payload:{type:'token_count',info:{total_token_usage:{input_tokens:n,output_tokens:0,...more}}}});
const native=(id,time,n,more={})=>({timestamp:time,type:'event_msg',payload:{type:'token_usage_record',thread_id:'root',response_id:id,model:'gpt-5.2',usage:{input_tokens:n,output_tokens:0,...more}}});
test('native response usage is deduplicated and reasoning is not added twice',async t=>{const a=native('r1','2026-01-01T00:00:00Z',100,{output_tokens:50,reasoning_output_tokens:30});const d=await run(t,[meta('root'),a,a]);assert.equal(d.totals.totalTokens,150);assert.equal(d.quality.complete,true);});
test('native and legacy streams reconcile without duplicate usage',async t=>{const d=await run(t,[meta('root'),ctx,native('r1','2026-01-01T00:00:00Z',100),count('2026-01-01T00:00:01Z',100)]);assert.equal(d.totals.totalTokens,100);assert.equal(d.quality.complete,true);});
test('forked legacy rollouts are excluded rather than inflated',async t=>{const d=await run(t,[meta('fork',undefined,{forked_from_id:'parent'}),ctx,count('2026-01-01T00:00:00Z',1200)]);assert.equal(d.totals.totalTokens,0);assert.equal(d.leaderboardEligible,false);assert.ok(d.warnings.some(w=>w.includes('fork')));});
test('old session without baseline fails closed',async t=>{const d=await run(t,[meta('root','2025-12-01T00:00:00Z'),ctx,count('2026-01-01T00:00:00Z',1000000)]);assert.equal(d.totals.totalTokens,0);assert.equal(d.quality.complete,false);});
test('timestamp offsets cannot reorder cumulative year bounds',async t=>{const d=await run(t,[meta('root','2025-01-01T00:00:00Z'),ctx,count('2026-01-01T00:30:00+02:00',1000),count('2025-12-31T23:00:00Z',1200),count('2026-01-01T01:00:00Z',1400)]);assert.equal(d.totals.totalTokens,200);assert.equal(d.quality.complete,true);});
test('cache writes with unknown retention remain unpriced',async t=>{const d=await run(t,[meta('root'),native('r1','2026-01-01T00:00:00Z',1000,{cache_write_input_tokens:600})]);assert.equal(d.totals.inputTokens,400);assert.equal(d.totals.cacheWriteTokens,600);assert.equal(d.totals.unpricedTokens,1000);assert.equal(d.leaderboardEligible,false);});
test('undated Claude records block definitive ranking',async t=>{const d=await run(t,[{type:'assistant',message:{id:'m1',model:'claude-sonnet-4-6',usage:{input_tokens:100}}}],'claude');assert.equal(d.quality.complete,false);assert.ok(d.warnings.some(w=>w.includes('Undated')));});
test('missing intermediate cumulative updates cannot price a multi-request delta',async t=>{const first=count('2026-01-01T01:00:00Z',100);first.payload.info.last_token_usage={input_tokens:100,output_tokens:0};const jump=count('2026-01-02T01:00:00Z',500000);jump.payload.info.last_token_usage={input_tokens:100,output_tokens:0};const d=await run(t,[meta('root'),{type:'turn_context',payload:{model:'gpt-6.1-sol'}},first,jump]);assert.equal(d.quality.complete,false);assert.equal(d.totals.unpricedTokens,499900);});
