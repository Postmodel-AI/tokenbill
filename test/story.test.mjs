import {test} from 'node:test';
import assert from 'node:assert/strict';
import {storyFor} from '../src/story.mjs';
import {makeSlides,modelDisplayName,apiAmount,apiLabel} from '../src/slides.mjs';
const report=()=>({year:2026,quality:{complete:true},usageQuality:{complete:true},tier:{tier:1,name:'Token Tourist',roast:'A small bill and the confidence to give an AI keynote.'},coverage:{start:'2026-01-01',end:'2026-01-10'},totals:{totalTokens:1000,unpricedTokens:0,inputTokens:600,outputTokens:400,cacheReadTokens:0,cacheWriteTokens:0,cacheWriteLongTokens:0,activeDays:10,apiCostUsd:10},sources:[{label:'Claude Code',totalTokens:1000,costUsd:10}],topModels:[{model:'claude-sonnet-4-6',totalTokens:1000,costUsd:10}],daily:Array.from({length:10},(_,i)=>({day:'2026-01-'+String(i+1).padStart(2,'0'),totalTokens:100,costUsd:1})),highlights:{peak:null}});
test('flat single-tool usage gets a concise bill/certificate/closing story',()=>{assert.deepEqual(storyFor(report()).ids,['bill','certificate','get-yours']);});
test('model menu shares use dollar costs rather than token counts',()=>{const d=report();d.topModels=[{model:'one',totalTokens:50,costUsd:5},{model:'two',totalTokens:100,costUsd:3},{model:'three',totalTokens:850,costUsd:2}];const s=storyFor(d);assert.ok(s.ids.includes('menu'));assert.equal(s.menuTotal,10);assert.equal(s.menuOther,2);assert.deepEqual(s.menuRows.map(r=>r.label),['one','two','three']);});
test('daily highlight chooses the highest cost day and compares active-day dollar median',()=>{const d=report();d.daily[0].totalTokens=5000;d.daily.at(-1).costUsd=5;const s=storyFor(d);assert.equal(s.peak.day,'2026-01-10');assert.equal(s.peak.ratio,5);d.quality.complete=false;assert.equal(storyFor(d).peak,null);});
test('relationship uses a lower bound only for matching periods',()=>{
 const d=report();
 d.activity=['claude','codex'].map((tool,i)=>({tool,days:80,period:{start:'2026-10-01',end:'2026-12-15',count:73+i,span:76}}));
 assert.equal(storyFor(d).relationship[1],'At least 71 days');
 assert.equal(storyFor(d).ids.at(-2),'certificate');
 d.activity[1].period.start='2026-09-30';
 assert.equal(storyFor(d).relationship[0],'Practically married.');
});
test('bill and certificate lead with dollar cost while retaining actual tokens as detail',()=>{const slides=makeSlides(report(),{name:'Ada',avatarId:'neutral'},{},[{id:'neutral'}]);assert.deepEqual(slides.map(s=>s.id),['bill','certificate','get-yours']);for(const id of ['bill','certificate']){const svg=slides.find(s=>s.id===id).svg;assert.ok(svg.includes('$10'));assert.ok(svg.includes('API-equivalent cost'));}assert.ok(slides[0].svg.includes('1,000 tokens processed'));});
test('unpriced histories never present a false zero-dollar bill',()=>{const d=report();d.totals.unpricedTokens=1000;d.totals.apiCostUsd=0;d.quality.complete=false;assert.equal(apiAmount(d),'Unpriced');d.totals.unpricedTokens=500;d.totals.apiCostUsd=4;assert.equal(apiAmount(d),'$4');assert.equal(apiLabel(d),'Priced portion · API cost');});
test('display names preserve identity while making common version syntax readable',()=>{assert.equal(modelDisplayName('claude-opus-4-6'),'Claude Opus 4.6');assert.equal(modelDisplayName('claude-sonnet-4-6-20261201'),'Claude Sonnet 4.6-20261201');assert.equal(modelDisplayName('gpt-5-2-codex'),'GPT-5.2-codex');assert.equal(modelDisplayName('custom-model-123'),'custom-model-123');});
test('published synthetic dollar example reconciles model costs exactly',async()=>{const {priceTokens}=await import('../src/rates.mjs');const sonnet=priceTokens('claude-sonnet-4-6',{inputTokens:1200000000,outputTokens:120000000,cacheReadTokens:2400000000});const opus=priceTokens('claude-opus-4-6',{inputTokens:1600000000,outputTokens:160000000,cacheReadTokens:3200000000});assert.equal(sonnet.costUsd,6120);assert.equal(opus.costUsd,13600);assert.equal(sonnet.costUsd+opus.costUsd,19720);assert.equal(sonnet.totalTokens+opus.totalTokens,8680000000);});
test('comparison is explicit, handles zero, and stays out of hidden-money and unpriced stories',()=>{
 const d=report();
 d.totals.subPaidUsd=20;
 const get=p=>makeSlides(d,p,{},[]).find(s=>s.id==='comparison');
 assert.equal(get({}),undefined);
 assert.equal(get({sharePaid:0,hideMoney:true}),undefined);
 assert.match(get({sharePaid:0}).svg,/above subscription/);
 assert.match(get({sharePaid:10}).svg,/Same total/);
 assert.match(get({sharePaid:12.34}).svg,/\$2\.34/);
 d.quality.complete=false;
 assert.match(get({sharePaid:20}).svg,/Partial comparison/);
 d.totals.unpricedTokens=d.totals.totalTokens;
 assert.equal(get({sharePaid:20}),undefined);
});

test('relationship stories handle sparse, frequent and late activity',()=>{
 const d=report();
 const row={tool:'codex',days:1,period:{span:30,count:1}};
 d.activity=[row];
 assert.equal(storyFor(d).relationship[1],'1 day');
 row.days=26;
 row.period.count=26;
 assert.equal(storyFor(d).relationship[0],'Practically married.');
 row.lateDays=12;
 assert.equal(storyFor(d).relationship[1],'12 nights');
 d.activity=[];
 assert.ok(!storyFor(d).ids.includes('relationship'));
});
