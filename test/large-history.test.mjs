import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {scanAll} from '../src/scanner.mjs';
test('large retained histories do not exceed the function argument limit',async t=>{const home=await fs.mkdtemp(path.join(os.tmpdir(),'tokenbill-large-'));t.after(()=>fs.rm(home,{recursive:true,force:true}));const folder=path.join(home,'.claude/projects/large');await fs.mkdir(folder,{recursive:true});const count=140000,rows=Array.from({length:count},(_,i)=>JSON.stringify({type:'assistant',timestamp:'2026-01-01T12:00:00Z',message:{id:'unique-'+i,model:'claude-sonnet-4-6',usage:{input_tokens:1,output_tokens:1}}}));await fs.writeFile(path.join(folder,'history.jsonl'),rows.join('\n'));const d=await scanAll({home,year:2026,noGit:true});assert.equal(d.totals.turns,count);assert.equal(d.totals.totalTokens,count*2);assert.equal(d.totals.apiCostUsd,2.52);});
