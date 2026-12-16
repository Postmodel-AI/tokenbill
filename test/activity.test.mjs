import test from 'node:test';
import assert from 'node:assert/strict';
import {activityTracker} from '../src/activity.mjs';
import {scanAll} from '../src/scanner.mjs';
import {fixture,claude} from './fixtures.mjs';
import {makeSlides,apiAmount} from '../src/slides.mjs';
import {storyFor} from '../src/story.mjs';
const now=+new Date(2026,11,15,20);
test('local dates combine input, summary and request days once across devices',()=>{
 const a=activityTracker(2026,now),t=+new Date(2026,11,10,12);
 for(const offset of [0,0,10,25,41])a.mark('claude',t+offset*60000,true);
 a.addDay('claude','2026-12-10');a.addDay('claude','2026-12-11');
 a.mark('claude',new Date(2026,11,12).toISOString());
 for(const bad of ['2026-02-31','2026-12-16','2025-12-31','junk'])a.addDay('claude',bad);
 const [r]=a.results();
 assert.equal(r.estimatedMinutes,25);assert.equal(r.days,3);assert.equal(r.inputDays,1);assert.equal(r.longest,3);assert.equal(r.weekends,1);
});
test('Codex user events and Claude history do not add costs or leak prompt content',async t=>{
 const time=new Date(2026,10,14,12),second=new Date(+time+600000);
 const home=await fixture(t,{'.claude/history.jsonl':[{display:'PRIVATE_PROMPT',timestamp:+time}],
 '.claude/projects/a.jsonl':[{type:'user',timestamp:second.toISOString(),message:{content:'PRIVATE_PROMPT'}},{type:'user',isMeta:true,timestamp:new Date(+second+60000).toISOString(),message:{content:'PRIVATE_PROMPT'}}],
 '.codex/sessions/x.jsonl':[time,second].map(date=>({type:'event_msg',timestamp:date.toISOString(),payload:{type:'user_message',message:'PRIVATE_PROMPT'}}))});
 const x=await scanAll({home,year:2026,now});
 assert.equal(x.totals.totalTokens,0);assert.deepEqual(x.activity.map(r=>r.estimatedMinutes),[10,10]);
 assert.ok(!JSON.stringify(x).includes('PRIVATE_PROMPT'));
});
test('share story selects strong recent activity and never changes the financial ledger',async t=>{
 const home=await fixture(t,{'.claude/projects/a.jsonl':[claude('1','2026-11-02T12:00:00Z','claude-opus-4-6',{input_tokens:1000000})]});
 const x=await scanAll({home,year:2026,now});
 const a=activityTracker(2026,now);for(let i=1;i<=73;i++)a.mark('claude',+new Date(2026,9,i,12));
 x.activity=a.results();x.sources.push({provider:'codex',label:'Codex',costUsd:5,pricedCostUsd:5});x.totals.apiCostUsd=10;
 x.historical={available:true,additionalUsd:15,estimatedUsd:25};
 assert.equal(storyFor(x).menuRows[0].cost,5);
 const slides=makeSlides(x,{estimate:true},{},[]);
 assert.match(slides.find(s=>s.id==='menu').svg,/80%/);
 assert.match(slides.find(s=>s.id==='activity').svg,/73 of 76/);
 assert.equal(slides.at(-2).id,'certificate');assert.equal(x.totals.apiCostUsd,10);
});

test('no usage, unknown pricing and known zero remain distinct',()=>{
 const amount=(totalTokens,unpricedTokens)=>apiAmount({totals:{totalTokens,unpricedTokens,apiCostUsd:0}});
 assert.equal(amount(0,0),'No records');
 assert.equal(amount(10,10),'Unpriced');
 assert.match(amount(10,0),/^\$0/);
});
