import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFileSync,spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cli=fileURLToPath(new URL('../bin/tokenbill.mjs',import.meta.url));
async function fixture(t){const home=await fs.mkdtemp(path.join(os.tmpdir(),'tokenbill-cli-'));t.after(()=>fs.rm(home,{recursive:true,force:true}));const dir=path.join(home,'.claude/projects/test');await fs.mkdir(dir,{recursive:true});await fs.writeFile(path.join(dir,'a.jsonl'),JSON.stringify({type:'assistant',timestamp:'2026-01-01T00:00:00Z',message:{id:'m1',model:'claude-sonnet-4-6',usage:{input_tokens:1000000,output_tokens:1000000}}}));return home;}
test('terminal JSON is numeric-only, no invented payments, no preferences written',async t=>{const home=await fixture(t);const output=execFileSync(process.execPath,[cli,'--year','2026','--json','--no-git'],{env:{...process.env,HOME:home,USERPROFILE:home},encoding:'utf8'});const d=JSON.parse(output);assert.equal(d.totals.apiCostUsd,18);assert.equal(d.totals.subPaidUsd,null);assert.equal(d.tier.name,'Token Tourist');await assert.rejects(fs.stat(path.join(home,'.config')));});
test('offline terminal report is complete, private and preserves explicit avatar/name',async t=>{const home=await fixture(t);const output=execFileSync(process.execPath,[cli,'--year','2026','--no-open','--no-git','--name','Ada','--avatar','neutral'],{env:{...process.env,HOME:home,USERPROFILE:home},encoding:'utf8',maxBuffer:10e6});assert.ok(output.includes('1/8'));const file=path.join(home,'tokenbill-2026.html');const html=await fs.readFile(file,'utf8');
 assert.equal(html.split('<body><main>').length,2);
 assert.equal(html.split('id="roast-only"').length,2);
 assert.doesNotMatch(html.match(/<style>([\s\S]*?)<\/style>/)[1],/<body|<script/);
 assert.ok(html.includes('"name":"Ada"'));assert.ok(html.includes('"local":false'));assert.ok(!html.includes('214600'));if(process.platform!=='win32')assert.equal((await fs.stat(file)).mode&0o777,0o600);const second=execFileSync(process.execPath,[cli,'--no-open','--no-git','--year','2026'],{env:{...process.env,HOME:home,USERPROFILE:home},encoding:'utf8'});assert.ok(second.includes('Saved report'));assert.ok((await fs.readFile(file,'utf8')).includes('"name":"Ada"'));});
test('invalid terminal options fail clearly',()=>{for(const args of [['--typo'],['--year'],['--year','1900','--json'],['--months','12'],['--subs','-1','--no-git','--no-open'],['--json','--share']]){assert.throws(()=>execFileSync(process.execPath,[cli,...args],{env:{...process.env,HOME:os.tmpdir(),USERPROFILE:os.tmpdir()},stdio:'pipe'}));}});
test('headless terminal flow starts a protected preview without uploading',async t=>{const home=await fixture(t),stub=path.join(home,'bin');await fs.mkdir(stub);for(const cmd of ['open','xdg-open'])await fs.writeFile(path.join(stub,cmd),'#!/bin/sh\nexit 0\n',{mode:0o755});const child=spawn(process.execPath,[cli,'--year','2026','--no-browser'],{env:{...process.env,HOME:home,USERPROFILE:home,PATH:stub+':'+process.env.PATH},stdio:['ignore','pipe','pipe']});t.after(()=>child.kill('SIGTERM'));let output='';const url=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(new Error('CLI preview did not start')),15000);child.stdout.on('data',d=>{output+=d;const match=output.match(/Local preview\s+: (http[^\s]+)/);if(match){clearTimeout(timeout);resolve(match[1]);}});child.once('exit',code=>{if(code){clearTimeout(timeout);reject(new Error(output));}});});const res=await fetch(url);assert.equal(res.status,200);const html=await res.text();assert.ok(html.includes('id="customise" class="text-action">More options</button>'));assert.ok(html.includes('id="plaque-name"'));assert.ok(html.includes('id="portraits"'));assert.ok(html.includes('"local":true'));assert.ok(output.includes('Nothing is uploaded'));assert.ok(output.includes('Recorded tokens'));assert.ok(output.includes('Found 1 Claude Code'));});

test('dry run lists counts without reading payloads or writing a profile',async t=>{
 const home=await fixture(t);
 const archive=path.join(home,'backup');
 await fs.mkdir(archive);
 await fs.writeFile(path.join(archive,'secret.jsonl'),'PRIVATE_PAYLOAD');
 const result=execFileSync(process.execPath,[cli,'--dry-run','--json','--codex-archive',archive],{env:{...process.env,HOME:home,USERPROFILE:home},encoding:'utf8'});
 assert.deepEqual(JSON.parse(result).sources.map(s=>s.files),[1,0,0,1]);
 assert.ok(!result.includes(home));
 assert.doesNotMatch(result,/secret|PRIVATE_PAYLOAD|apiCostUsd/);
 assert.deepEqual((await fs.readdir(home)).sort(),['.claude','backup']);
});
test('report exposes direct sharing and separate source, activity and comparison views',async t=>{
 const home=await fixture(t);
 const out=path.join(home,'ui.html');
 execFileSync(process.execPath,[cli,'--no-open','--out',out],{env:{...process.env,HOME:home,USERPROFILE:home}});
 const html=await fs.readFile(out,'utf8');
 for(const id of ['formats','source-coverage','activity-info','break-panel']){
  assert.ok(html.includes('data-view="'+id+'"'));
  assert.ok(!new RegExp('<details[^>]+id="'+id+'"').test(html));
 }
 assert.ok(html.includes('<dialog id="import-guide"'));
 assert.ok(html.includes('<dialog id="estimate-math"'));
 const sources=html.slice(html.indexOf('<section class="even" id="source-coverage"'),html.indexOf('<section class="even" id="activity-info"'));
 assert.ok(sources.includes('id="history-panel"'));
 assert.ok(sources.includes('id="estimate-detail"'));
 assert.ok(html.includes('aria-label="Share on LinkedIn"'));
 assert.ok(html.includes('aria-label="Share on Instagram"'));
});

test('fresh recaps select illustrated characters while explicit neutral choices survive',async t=>{
 const {loadPreferences,savePreferences,choicesFor}=await import('../src/preferences.mjs');
 const home=await fixture(t);
 for(let tier=1;tier<=8;tier++){
  const choice=loadPreferences(home,tier);
  assert.ok(choicesFor(tier).find(a=>a.id===choice.avatarId)?.file);
 }
 const {file,seed}=loadPreferences(home,5);
 savePreferences(file,seed,{name:'',avatarId:'neutral',family:'neutral'});
 assert.equal(loadPreferences(home,5).avatarId,'neutral');
});

test('version lookup is independent of private usage',async t=>{
 const home=await fixture(t);
 const pkg=JSON.parse(await fs.readFile(new URL('../package.json',import.meta.url),'utf8'));
 assert.equal(execFileSync(process.execPath,[cli,'--version'],{env:{...process.env,HOME:home},encoding:'utf8'}).trim(),pkg.version);
 assert.ok(!(await fs.readdir(home)).includes('.config'));
});

test('both shared characters are available at every earned tier',async()=>{
 const {choicesFor}=await import('../src/preferences.mjs');
 for(let tier=1;tier<=8;tier++){
  const ids=choicesFor(tier).map(a=>a.id);
  for(const id of ['coder-laptop','coder-headphones']) assert.ok(ids.includes(id));
 }
 assert.deepEqual(choicesFor(undefined).map(a=>a.id),['neutral']);
});
