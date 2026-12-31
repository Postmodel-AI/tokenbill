import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {fixture,claude} from './fixtures.mjs';
import {writePrivateReport} from '../src/private-file.mjs';
import {scanAll} from '../src/scanner.mjs';
import {reportCaption} from '../src/sharing.mjs';
import {makeSlides} from '../src/slides.mjs';

const cli=fileURLToPath(new URL('../bin/tokenbill.mjs',import.meta.url));
const sensitive=['PRIVATE SENTINEL','person@example.invalid','PRIVATE_PROJECT_NAME','SYNTHETIC_SOURCE_CODE','request-secret-42'];
const record=claude(sensitive[4],'2026-03-05T13:00:00Z','claude-sonnet-4-20250514',{input_tokens:1000000});
record.message.content.push({type:'text',text:sensitive.join(' ')});
const logs={'.claude/projects/PRIVATE_PROJECT_NAME/private.jsonl':[record]};
const env=home=>({...process.env,HOME:home,USERPROFILE:home,CODEX_HOME:path.join(home,'.codex'),CLAUDE_CONFIG_DIR:path.join(home,'.claude'),TOKENBILL_API_URL:''});

test('verification inventories metadata without reading logs or creating preferences',async t=>{
 const home=await fixture(t,logs);
 const guard=path.join(home,'deny.cjs');
 await fs.writeFile(guard,`const fs=require('node:fs');for(const k of ['readFileSync','createReadStream','openSync']){const orig=fs[k];fs[k]=function(p,...a){if(String(p).endsWith('.jsonl'))process.exit(88);return orig(p,...a)}}`);
 const before=await fs.readdir(home);
 const result=execFileSync(process.execPath,['--require',guard,cli,'--verify','--json'],{encoding:'utf8',env:env(home)});
 const info=JSON.parse(result);
 assert.ok(info.sources.some(s=>s.files===1));
 assert.match(info.notes.join(' '),/metadata only/);
 assert(!result.includes(home)&&!result.includes(sensitive[2]));
 assert.deepEqual(await fs.readdir(home),before);
});

test('offline report, numeric output, all slides and share caption omit synthetic private data',async t=>{
 const home=await fixture(t,logs);
 const guard=path.join(home,'offline.cjs');
 await fs.writeFile(guard,`const blocked=()=>process.exit(89);require('node:net').Socket.prototype.connect=blocked;globalThis.fetch=blocked;require('node:dgram').Socket.prototype.send=blocked;`);
 execFileSync(process.execPath,['--require',guard,cli,'--year','2026','--no-open'],{env:env(home)});
 const file=path.join(home,'tokenbill-2026.html');
 const html=await fs.readFile(file,'utf8');
 assert.match(html,/<div id="download-thanks" hidden[^>]*>.*?href="https:\/\/github.com\/Postmodel-AI\/tokenbill".*?id="dismiss-star"/);
 assert.doesNotMatch(html,/api\.github\.com\/user\/starred/);
 const star=html.match(/<a id="report-star"[^>]+>/)?.[0];
 assert.match(star,/ hidden>/);
 assert.ok(star.includes('href="https://github.com/Postmodel-AI/tokenbill"'));
 assert.ok(star.includes('rel="noopener noreferrer"'));
 const data=await scanAll({home,year:2026});
 assert.equal(data.totals.apiCostUsd,3);
 for(const output of [html,JSON.stringify(data),reportCaption(data),...makeSlides(data,{}, {},[]).map(s=>s.svg)]){
  for(const marker of [...sensitive,home])assert.ok(!output.includes(marker),'private fixture data leaked');
 }
 if(process.platform!=='win32')assert.equal((await fs.stat(file)).mode&0o777,0o600);
});

test('private report replacement never follows a linked destination',{skip:process.platform==='win32'},async t=>{
 const home=await fixture(t,{});
 const original=path.join(home,'original'),file=path.join(home,'bill');
 await fs.writeFile(original,'untouched');
 await fs.symlink(original,file);
 assert.throws(()=>writePrivateReport(file,'private'),/regular file/);
 await fs.unlink(file);await fs.link(original,file);
 writePrivateReport(file,'private');
 assert.equal(await fs.readFile(original,'utf8'),'untouched');
 assert.equal(await fs.readFile(file,'utf8'),'private');
});

test('option parsing keeps repeated sources and rejects unknown keys',async()=>{
 const {parseArgs}=await import('../src/cli-options.mjs');
 const o=parseArgs(['--include-home','one','--include-home','two','--claude-dir','a','--claude-dir','b','--verify']);
 assert.equal(o.includeHome,'one');
 assert.deepEqual(o.moreHomes,['two']);
 assert.deepEqual(o.claudeDirs,['a','b']);
 assert.equal(o.verify,true);
 assert.throws(()=>parseArgs(['constructor']),/Unknown option/);
 assert.throws(()=>parseArgs(['--out','--verify']),/Missing value/);
});
