#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {labels} from '../src/tools.mjs';
import {scanAll,inspectSources} from '../src/scanner.mjs';
import {loadPreferences,savePreferences,cleanPreferences,choicesFor,embeddedAssets} from '../src/preferences.mjs';
import {renderReport} from '../src/render-report.mjs';
import {startPreview} from '../src/preview.mjs';
function parseArgs(argv){const opts={year:new Date().getFullYear(),home:os.homedir(),open:true};const values={'--plan':'plans','--claude-dir':'claudeDirs','--codex-dir':'codexDirs','--cursor-csv':'cursorCsv','--usage-jsonl':'usageJsonl','--include-home':'includeHome','--codex-archive':'codexArchive','--year':'year','--subs':'subs','--months':'months','--out':'out','--avatar':'avatarId','--name':'name','--api':'apiBase','--ssh':'ssh'};const flags={'--historical':'historical','--by-account':'byAccount','--by-model':'byModel','--dry-run':'dryRun','--json':'json','--git':'git','--no-git':'noGit','--no-open':'noOpen','--no-browser':'noBrowser','--share':'share','--help':'help','-h':'help'};for(let i=0;i<argv.length;i++){const a=argv[i];if(values[a]){if(!argv[i+1]||argv[i+1].startsWith('--'))throw new Error('Missing value for '+a);const k=values[a],v=argv[++i];if(['plans','claudeDirs','codexDirs'].includes(k))(opts[k]??=[]).push(v);else if(k==='includeHome'&&opts.includeHome)(opts.moreHomes??=[]).push(v);else opts[k]=v;}else if(flags[a])opts[flags[a]]=true;else throw new Error('Unknown option: '+a);}if(opts.months!=null&&opts.subs==null)throw new Error('--months requires --subs');if(opts.json&&opts.share)throw new Error('--json cannot publish; use the local preview');return opts;}
try{
 const opts=parseArgs(process.argv.slice(2));
 if(opts.help){console.log(`TokenBill: your local AI consumption recap

Usage: tokenbill [options]
  --historical   Compare recorded usage with a private Claude history estimate
  --by-account   Print private Claude session-owner totals by month (JSON)
  --by-model     Print a local breakdown by model and price coverage
  --dry-run      Count supported files without reading contents or saving a report
  --cursor-csv <file>     Import a Cursor usage CSV with token counts
  --usage-jsonl <file>    Import normalized direct API requests (see README)
  --include-home <dir>    Add a home folder or backup (repeatable)
  --claude-dir <dir>      Add a Claude profile containing projects (repeatable)
  --codex-dir <dir>       Add a Codex profile containing sessions (repeatable)
  --plan USD@MM-MM       Add one monthly subscription for paid months (repeatable)
  --codex-archive <dir>   Include backed-up Codex JSONL sessions from this account
  --year <yyyy>   Calendar year, current year by default
  --subs <usd>    Your monthly subscription amount, optional and never assumed
  --months <n>    Months paid, otherwise recorded active months
  --git          Include optional local Git commit metadata (off by default)
  --no-git       Explicitly skip Git metadata
  --no-open      Save a self-contained, customisable offline report and exit
  --no-browser   Start the local preview without launching a browser
  --json         Print numeric report JSON and exit
  --out <path>   Output HTML path
  --name <name>  Optional certificate display name
  --avatar <id>  Available character ID, or neutral
  --share        Open sharing choices; does not upload automatically
  --api <url>    Opt-in publishing service base URL (or TOKENBILL_API_URL)
  --ssh <host>   Legacy cache merge disabled; dated request logs are required

Auto-detected: Claude Code, Codex, Gemini CLI, Copilot CLI and OpenCode logs.
Use --cursor-csv for Cursor. Other machines require --include-home.
Private mode uploads nothing. Publishing requires explicit choices. Private exports need no account.
`);process.exit(0);}
 if(opts.dryRun){
  const info=inspectSources(opts);
  if(opts.json)console.log(JSON.stringify(info));
  else{
   console.log('TokenBill · file inventory only · all years');
   for(const source of info.sources)console.log(source.root+' · '+source.files+' files');
   console.log('No file contents read. No report saved. Remove --dry-run to calculate your bill.');
  }
  process.exit(0);
 }
 if(opts.historical&&!opts.json&&!opts.byAccount){
  const data=await scanAll(opts), h=data.historical;
  const usd=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});
  console.log('Recorded API equivalent (priced portion)  '+usd(data.totals.apiCostUsd));
  if(h.available){
   console.log('Historical estimate including recorded usage  '+usd(h.estimatedUsd));
   console.log(h.method);
   console.log('If all additional cache writes lasted one hour  '+usd(h.ifHourWritesUsd));
   console.log('Additional unpriced tokens  '+h.unpricedTokens);
  }else console.log('No usable Claude summary confined to this year.');
  console.log('Skipped summaries  '+h.skipped);
  console.log('Subscription payments are separate. Missing usage may remain.');
  process.exit(0);
 }else if(opts.byAccount)opts.json=true;
 if(!opts.json){console.log('TokenBill · reading dated local usage records. Nothing is uploaded.');console.log('Sources: ~/.claude/projects · ~/.claude-api/projects · ~/.claude_api/projects · ~/.codex/sessions · ~/.codex/archived_sessions · Gemini CLI · Copilot CLI · OpenCode · Cursor exports');if(opts.includeHome)console.log('Also checking your second home for supported tools.');console.log('Reading recorded counters locally…');}
 opts.onProgress=opts.json?undefined:({provider,files})=>console.log('Found '+files+' '+labels[provider]+' log files.');
 const data=await scanAll({...opts,historical:opts.historical||!opts.json});
 if(opts.json){await new Promise(resolve=>process.stdout.write(JSON.stringify(data,null,2)+'\n',resolve));process.exit(0);}
 console.log('Profiles are log locations. Account identities and subscription payments are not inferred.');
 if(data.planSummary)console.log('Payment periods supplied: '+data.planSummary.count);
 const choices=choicesFor((data.tier??data.provisionalTier)?.tier),loaded=loadPreferences(opts.home,(data.tier??data.provisionalTier)?.tier);
 const overrides=cleanPreferences({name:opts.name??loaded.name,avatarId:opts.avatarId??loaded.avatarId},choices);
 const preferences={...loaded,...overrides};savePreferences(preferences.file,preferences.seed,overrides);
 const assets=embeddedAssets(choices),outPath=opts.out?path.resolve(opts.out):path.join(opts.home,'tokenbill-'+data.year+'.html');
 fs.mkdirSync(path.dirname(outPath),{recursive:true});fs.writeFileSync(outPath,renderReport(data,preferences,assets,choices),{mode:0o600});
 fs.chmodSync(outPath,0o600);
 if(!data.totals.totalTokens)console.log('No recorded counters. Check --year and --dry-run. Use --include-home for another computer, --claude-dir or --codex-dir for other profiles and --cursor-csv for Cursor.');
 if(opts.byModel){
  console.table([...data.topModels].sort((a,b)=>b.pricedCostUsd-a.pricedCostUsd).map(m=>({
   Model:m.model.replace(/[^a-z0-9._/-]/gi,'?').slice(0,100),
   Tokens:m.totalTokens,Unpriced:m.unpricedTokens,
   'Priced USD':m.totalTokens===m.unpricedTokens?'—':m.pricedCostUsd.toFixed(2)
  })));
 }else for(const m of data.topModels.filter(m=>m.unpricedTokens).sort((a,b)=>b.unpricedTokens-a.unpricedTokens).slice(0,5))
  console.log('Unpriced · '+m.model.replace(/[^a-z0-9._/-]/gi,'?').slice(0,100)+' · '+m.unpricedTokens.toLocaleString('en-US')+' tokens');
 for(const a of data.activity){
  console.log(labels[a.tool]+' activity · '+a.days+(a.days===1?' day · ':' days · ')+a.weekends+(a.weekends===1?' weekend day · ':' weekend days · ')+a.longest+'-day streak');
 }
 if(data.historical?.additionalUsd>0)console.log('Optional historical estimate · '+data.historical.estimatedUsd.toLocaleString('en-US',{style:'currency',currency:'USD'})+' including Claude summary gaps. Recorded usage is selected by default.');
 console.log('Year                 : '+data.year);
 console.log('Recorded tokens      : '+data.totals.totalTokens.toLocaleString('en-US'));
 console.log('Recorded coverage    : '+(data.coverage.start?data.coverage.start+' to '+data.coverage.end:'No dated usage found')); 
 console.log('Standard API rates · subscription charges are separate.');
 console.log(!data.totals.totalTokens?'API-equivalent value : No records':data.totals.unpricedTokens>=data.totals.totalTokens?'API-equivalent value : Unpriced':'API-equivalent value : $'+data.totals.apiCostUsd.toLocaleString('en-US',{maximumFractionDigits:4})+(data.quality.complete?'':' (priced portion only)'));
 for(const source of data.sources){
  const value=source.costUsd??source.pricedCostUsd;
  const price=source.unpricedTokens>=source.totalTokens?'Unpriced':value.toLocaleString('en-US',{style:'currency',currency:'USD'});
  console.log('  '+source.label+' · '+price+' · '+source.firstDay+' to '+source.lastDay+' · '+source.activeDays+(source.activeDays===1?' day':' days')+(source.unpricedTokens?' (partial)':''));
 }
 console.log('Tier                 : '+(data.tier?data.tier.tier+'/8 · '+data.tier.name:data.provisionalTier?'Provisional · '+data.provisionalTier.name:'Unavailable until usage is priced'));
 if(data.tier||data.provisionalTier)console.log('Verdict              : '+(data.tier??data.provisionalTier).roast);
 console.log('Actual subscriptions : '+(data.totals.subPaidUsd==null?'Not supplied':'$'+data.totals.subPaidUsd));
 console.log('Saved report         : '+outPath);
 for(const w of data.warnings)console.log('Coverage notice      : '+w);
 if(opts.noOpen){if(opts.share)console.log('Sharing was not started. Run without --no-open for opt-in publication.');process.exit(0);}
 const preview=await startPreview({data,preferences,assets,choices,outPath,apiBase:opts.apiBase||process.env.TOKENBILL_API_URL});
 console.log('Local preview        : '+preview.url+(opts.share?'&publish=1':''));
 console.log('Customise or download in your browser. Ctrl+C closes the preview; it also expires after 15 idle minutes.');
 const cmd=process.platform==='darwin'?'open':process.platform==='win32'?'cmd':'xdg-open',url=preview.url+(opts.share?'&publish=1':'');
 if(!opts.noBrowser)execFile(cmd,process.platform==='win32'?['/c','start','',url]:[url],error=>{if(error)console.log('Could not open a browser automatically. Use the local preview URL above.');});
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>preview.close().then(()=>process.exit(0)));
}catch(error){console.error('TokenBill: '+error.message);process.exitCode=1;}
