import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exportSelection,shareFormat} from '../src/sharing.mjs';
for(const count of [3,4,5,6,7])test('stable certificate output for '+count+' slides',()=>{const slides=[{id:'bill'},...Array.from({length:count-3},(_,i)=>({id:'extra-'+i})),{id:'certificate'},{id:'get-yours'}];assert.equal(exportSelection(slides,'certificate')[0].id,'certificate');assert.equal(exportSelection(slides,'bill')[0].id,'bill');assert.equal(exportSelection(slides,'carousel').length,count);});
test('platform preparation preserves the chosen scope',()=>{for(const platform of ['linkedin','x','instagram'])for(const target of ['bill','certificate'])assert.equal(shareFormat(target,platform),'png');assert.equal(shareFormat('carousel','linkedin'),'pdf');assert.equal(shareFormat('carousel','x'),'zip');assert.equal(shareFormat('carousel','instagram'),'zip');assert.throws(()=>exportSelection([],'certificate'));});
test('quick share contains only bill then certificate for every story length',()=>{for(const n of [3,4,5,6,7]){const slides=[{id:'bill'},...Array.from({length:n-3},(_,i)=>({id:'extra-'+i})),{id:'certificate'},{id:'get-yours'}];assert.deepEqual(exportSelection(slides,'bestof').map(s=>s.id),['bill','certificate']);}assert.throws(()=>exportSelection([{id:'bill'}],'bestof'));});

test('partial API valuation stays explicit in social text',async()=>{
 const {reportCaption,platformUrl}=await import('../src/sharing.mjs');
 const data={year:2026,quality:{complete:false},totals:{apiCostUsd:12,totalTokens:50,unpricedTokens:5}};
 const text=reportCaption(data);
 assert.match(text,/\$12 for the priced portion alone/);
 assert.match(new URL(platformUrl('x',text)).searchParams.get('text'),/subscription is separate/);
 data.totals.unpricedTokens=50;
 assert.doesNotMatch(reportCaption(data),/\$/);
});
