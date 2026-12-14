import test from 'node:test';
import assert from 'node:assert/strict';
import {breakEven} from '../src/story.mjs';
const d={coverage:{start:'2026-01-02',end:'2026-02-28'},quality:{complete:true},daily:[
 {day:'2026-02-28',costUsd:100},{day:'2026-01-03',costUsd:.2},
 {day:'2026-01-02',costUsd:.1},{day:'2026-02-07',costUsd:99.9999}]};
test('break-even uses sorted days, exact threshold and month boundaries',()=>{
 assert.equal(breakEven(d,.30).day,'2026-01-03');
 assert.equal(breakEven(d,100,'2026-02').day,'2026-02-28');
 assert.equal(breakEven(d,200,'2026-02').state,'below');
 assert.equal(breakEven(d,.10,'2026-01').partial,true);
 assert.equal(breakEven(d,1,'2026-02').partial,false);
 assert.equal(breakEven(d,1,'2026-03').state,'empty');
});
test('break-even guards missing money, free plans, unpriced and partial days',()=>{
 for(const amount of [null,NaN,Infinity,-1,.001])assert.equal(breakEven(d,amount).state,'invalid');
 assert.equal(breakEven(d,0).state,'free');
 const partial={...d,daily:[{day:'2026-01-03',pricedCostUsd:0,costUsd:null}]};
 assert.equal(breakEven(partial,1).state,'unpriced');
 partial.daily[0].pricedCostUsd=20;
 assert.equal(breakEven(partial,20).partial,true);
 assert.equal(breakEven(partial,20).day,'2026-01-03');
 assert.equal(breakEven(partial,30).day,null);
});
test('leap day and year end count only in their calendar month',()=>{
 const data={...d,coverage:{start:'2024-01-01',end:'2025-01-01'},
 daily:['2024-02-29','2024-03-01','2024-12-31','2025-01-01'].map(day=>({day,costUsd:10}))};
 assert.equal(breakEven(data,10,'2024-02').last,'2024-02-29');
 assert.equal(breakEven(data,20,'2024-12').state,'below');
 assert.equal(breakEven(data,10,'2024-13').state,'invalid');
});
