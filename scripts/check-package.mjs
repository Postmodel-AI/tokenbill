import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const home=mkdtempSync(join(tmpdir(),'tokenbill-install-'));
try{
 const npm=(args,cwd)=>execFileSync(process.execPath,[process.env.npm_execpath,...args],{cwd,encoding:'utf8'});
 const [{filename,files}]=JSON.parse(npm(['pack','--json','--ignore-scripts','--pack-destination',home],process.cwd()));
 assert(!files.some(f=>/\.(html|jsonl|csv|zip|tgz|mp4)$/.test(f.path)));
 writeFileSync(join(home,'package.json'),'{"private":true}');
 npm(['install','--ignore-scripts','--no-fund','--no-audit',join(home,filename)],home);
 const cli=join(home,'node_modules','tokenbill','bin','tokenbill.mjs');
 const env={...process.env,HOME:home,USERPROFILE:home,CLAUDE_CONFIG_DIR:join(home,'.claude'),CODEX_HOME:join(home,'.codex')};
 const run=(...args)=>execFileSync(process.execPath,[cli,'--year','2026',...args],{cwd:home,env,encoding:'utf8'});
 assert.match(run('--no-open'),/No records/);
 const folder=join(home,'.claude','projects','demo');
 mkdirSync(folder,{recursive:true});
 const row={type:'assistant',timestamp:'2026-01-01T00:01:00Z',requestId:'req',message:{id:'m',model:'claude-sonnet-4-20250514',content:'PRIVATE_MARKER',usage:{input_tokens:1000000}}};
 writeFileSync(join(folder,'demo.jsonl'),JSON.stringify(row)+'\n');
 run('--dry-run');
 assert.match(run('--verify'),/metadata only/);
 assert.equal(JSON.parse(run('--json')).totals.apiCostUsd,3);
 run('--no-open','--out',join(home,'receipt.html'));
 const html=readFileSync(join(home,'receipt.html'),'utf8');
 assert(html.includes('estimate-math')&&!html.includes('PRIVATE_MARKER'));
 const sessions=join(home,'.codex','sessions');
 mkdirSync(sessions,{recursive:true});
 const events=[
  {type:'session_meta',payload:{id:'example',timestamp:'2026-03-05T12:00:00Z'}},
  {type:'turn_context',payload:{model:'gpt-5.2'}},
  {type:'event_msg',timestamp:'2026-03-05T13:00:00Z',payload:{type:'token_count',info:{total_token_usage:{input_tokens:1000000,cached_input_tokens:0,output_tokens:100000}}}}
 ];
 writeFileSync(join(sessions,'rollout-test.jsonl'),events.map(row=>JSON.stringify(row)).join('\n'));
 assert.equal(JSON.parse(run('--json')).totals.apiCostUsd,6.15);
 console.log('Installed package passed empty, inventory, $3 Claude, $6.15 combined usage and private HTML checks.');
}finally{rmSync(home,{recursive:true,force:true});}
