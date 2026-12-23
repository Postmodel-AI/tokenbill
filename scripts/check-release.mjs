import {PRICING_VERSION} from '../src/rates.mjs';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const page=readFileSync('web/index.html','utf8');
const readme=readFileSync('README.md','utf8');
const command=page.match(/<code id="install">([^<]+)<\/code>/)[1];
const revision=command.match(/tar.gz\/([a-f0-9]{40}) /)[1];
assert(command.endsWith(' -- tokenbill --year 2026'),'The recap must select 2026');
assert(/^[a-f0-9]{40}$/.test(revision));
const runtime=['bin','src','assets','package.json','package-lock.json'];
const changed=execFileSync('git',['diff','--name-only',revision,'--',...runtime],{encoding:'utf8'}).trim();
assert(!changed,'Installer is missing runtime changes: '+changed);
assert(readme.includes(command)&&readme.includes('git checkout '+revision));
assert(page.includes('/blob/'+revision+'/src/rates.mjs'));
if(process.argv.includes('--live')){
 const get=async path=>{
  const res=await fetch('https://www.postmodel.ai/tokenbill'+path,{signal:AbortSignal.timeout(15000)});
  assert(res.ok,'HTTP '+res.status+' for '+path);return res;
 };
 const live=await (await get('')).text();
 const enabled=(await (await get('/healthz')).json()).configured;
 if(enabled){
  const board=await (await get('/api/leaderboard?year='+new Date().getUTCFullYear()+'&scope=personal&metric=api-value')).json();
  assert.equal(board.pricingVersion,PRICING_VERSION,'Deploy matching board pricing before announcing');
  assert(Array.isArray(board.entries));
 }
 assert(live.includes(command),'Live installer differs from staged command');
}
console.log('Install links match '+revision+' · '+PRICING_VERSION);
const {version}=JSON.parse(readFileSync('package.json','utf8'));
assert(page.includes('/releases/tag/v'+version+'"'),'Check Verify files version');
assert(readme.includes('/releases/tag/v'+version),'README must link to the current release');
const archives=readme.match(/tokenbill-[0-9.]+\.tgz/g)??[];
assert(archives.length && archives.every(name=>name==='tokenbill-'+version+'.tgz'),'Check README checksum filenames');
