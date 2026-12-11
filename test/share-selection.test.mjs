import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exportSelection,shareFormat} from '../src/sharing.mjs';
for(const count of [3,4,5,6])test('stable certificate output for '+count+' slides',()=>{const slides=[{id:'bill'},...Array.from({length:count-3},(_,i)=>({id:'extra-'+i})),{id:'certificate'},{id:'get-yours'}];assert.equal(exportSelection(slides,'certificate')[0].id,'certificate');assert.equal(exportSelection(slides,'bill')[0].id,'bill');assert.equal(exportSelection(slides,'carousel').length,count);});
test('platform preparation preserves the chosen scope',()=>{for(const platform of ['linkedin','x','instagram'])for(const target of ['bill','certificate'])assert.equal(shareFormat(target,platform),'png');assert.equal(shareFormat('carousel','linkedin'),'pdf');assert.equal(shareFormat('carousel','x'),'zip');assert.equal(shareFormat('carousel','instagram'),'zip');assert.throws(()=>exportSelection([],'certificate'));});
