import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import {createHash} from 'node:crypto';
import {validateUsage,canonicalModel} from './rates.mjs';

export const labels={claude:'Claude Code',codex:'Codex',cursor:'Cursor',gemini:'Gemini CLI',opencode:'OpenCode',copilot:'Copilot CLI',api:'Direct API'};
export function toolFolders(home,prefix,options={}){
 const result=[];
 function add(provider,dir,match){
  const files=[];
  function walk(p){
   if(!fs.existsSync(p)||fs.lstatSync(p).isSymbolicLink())return;
   for(const e of fs.readdirSync(p,{withFileTypes:true})){
    const file=path.join(p,e.name);
    if(e.isDirectory())walk(file);
    if(e.isFile()&&match(e.name,p))files.push(file);
   }
  }
  walk(path.join(home,dir));
  if(files.length)result.push({provider,root:prefix+dir,files:files.sort()});
 }
 add('gemini','.gemini/tmp',(f,p)=>path.basename(p)==='chats'&&/\.jsonl?$/.test(f));
 add('copilot','.copilot/session-state',f=>f==='events.jsonl');
 add('opencode','.local/share/opencode/storage/message',f=>f.endsWith('.json'));
 add('cursor','.tokenbill/cursor',f=>f.endsWith('.csv'));
 const db=path.join(home,'.local/share/opencode/opencode.db');
 if(fs.existsSync(db)&&fs.lstatSync(db).isFile())result.push({provider:'opencode',root:prefix+'OpenCode database',files:[db]});
 for(const [provider,file] of [['cursor',options.cursorCsv],['api',options.usageJsonl]]){
  if(!file)continue;
  if(!fs.existsSync(file)||!fs.lstatSync(file).isFile())throw Error('Choose a regular file for '+labels[provider]);
  result.push({provider,root:labels[provider]+' import',files:[path.resolve(file)]});
 }
 return result;
}
const integer=n=>{if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid counter');return n};
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function csv(line){
 const fields=[];let quoted=false,s='';
 for(let i=0;i<line.length;i++){
  const c=line[i];
  if(c==='"'){
   if(quoted&&line[i+1]==='"'){s+='"';i++}else quoted=!quoted;
  }else if(c===','&&!quoted){fields.push(s.trim());s=''}else s+=c;
 }
 if(quoted)throw Error('Incomplete row');
 return [...fields,s.trim()];
}
// The unified dashboard exports independent token buckets. Ignore user IDs,
// email, subscription credits, contracted amounts and unrelated products.
const unifiedFields=['Billing Item ID','Event Time','Product','Model','Usage'];
const legacyFields=['Date','Model','Total Tokens','Input (w/ Cache Write)','Input (w/o Cache Write)','Cache Read','Output Tokens'];
function unifiedRow(get){
 if(!['cursor','grok-build'].includes(get('Product')))return null;
 const id=get('Billing Item ID');
 if(!id)throw Error('Missing event ID');
 const raw=JSON.parse(get('Usage'));
 const fields=['prompt-text-tokens','completion-text-tokens','cached-prompt-text-tokens','cache-write-text-tokens'];
 if(!Object.keys(raw).length||Object.keys(raw).some(k=>!fields.includes(k)))throw Error('Unsupported usage');
 const [inputTokens,outputTokens,cacheReadTokens,cacheWriteTokens]=fields.map(k=>{
  if(!Object.hasOwn(raw,k))return 0;
  if(!/^\d+$/.test(String(raw[k])))throw Error('Bad count');
  return integer(Number(raw[k]));
 });
 const aliases=new Map([
  ['grok-4.7-high-fast','grok-4.7'],['gpt-6.2-sol-high','gpt-6.2-sol'],
  ['claude-4.5-sonnet','claude-sonnet-4-5'],['claude-4.5-sonnet-thinking','claude-sonnet-4-5'],
  ['claude-4.6-sonnet-medium-thinking','claude-sonnet-4-6'],['claude-sonnet-5-5-high','claude-sonnet-5-5'],
  ['gpt-5.2-high','gpt-5.2'],['gpt-5.2-low','gpt-5.2'],['gpt-5.4-medium','gpt-5.4']
 ]);
 const model=aliases.get(get('Model'))??get('Model');
 return {id,timestamp:get('Event Time'),model,usage:{inputTokens,outputTokens,cacheReadTokens,cacheWriteTokens}};
}
function cursorRow(columns,line){
 const cells=csv(line);
 if(cells.length!==columns.length)throw Error('Missing columns');
 const get=k=>cells[columns.indexOf(k)];
 if(columns.includes('Billing Item ID'))return unifiedRow(get);
 const num=k=>{const s=get(k);if(!/^\d+$/.test(s))throw Error('Missing counter');return integer(Number(s))};
 const printed=num('Input (w/ Cache Write)'),inputTokens=num('Input (w/o Cache Write)');
 const cacheReadTokens=num('Cache Read'),outputTokens=num('Output Tokens');
 const cacheWriteTokens=num('Total Tokens')-inputTokens-cacheReadTokens-outputTokens;
 if(cacheWriteTokens!==printed&&cacheWriteTokens+inputTokens!==printed)throw Error('Inconsistent total');
 return {timestamp:get('Date'),model:get('Model'),usage:{inputTokens,outputTokens,cacheReadTokens,cacheWriteTokens}};
}
function gemini(m){
 const t=m.tokens;
 if(!t)throw Error('Missing Gemini counters');
 const input=integer(t.input),cacheReadTokens=integer(t.cached??0);
 const outputTokens=integer(t.output)+integer(t.thoughts??0),tool=integer(t.tool??0);
 const sum=input+outputTokens+tool;
 const separate=t.total!=null&&t.total===sum+cacheReadTokens;
 if(t.total!=null&&t.total!==sum&&!separate)throw Error('Inconsistent total');
 return {id:m.id,timestamp:m.timestamp,model:m.model,usage:{inputTokens:input+tool-(separate?0:cacheReadTokens),cacheReadTokens,outputTokens}};
}
function opencode(m,id){
 if(m.role!=='assistant')return null;
 const t=m.tokens;
 return {id:m.id||id,timestamp:m.time.created,model:m.modelID,usage:{inputTokens:integer(t.input),outputTokens:integer(t.output)+integer(t.reasoning??0),cacheReadTokens:integer(t.cache.read),cacheWriteTokens:integer(t.cache.write)}};
}
function copilot(m){
 if(m.type!=='session.usage_record')return null;
 const t=m.data.usage,cacheReadTokens=integer(t.cacheReadTokens??0),cacheWriteTokens=integer(t.cacheWriteTokens??0);
 return {id:m.id,timestamp:m.timestamp,model:t.model||t.copilot_usage_model,usage:{inputTokens:integer(t.inputTokens)-cacheReadTokens-cacheWriteTokens,outputTokens:integer(t.outputTokens),cacheReadTokens,cacheWriteTokens}};
}
function direct(m){
 if(typeof m.id!=='string'||!m.id||!m.usage)throw Error('Missing request ID');
 const t=m.usage,timestamp=m.timestamp??(m.created_at??m.created)*1000;
 if(t.inputTokens!=null){
  integer(t.inputTokens);integer(t.outputTokens);
  return m;
 }
 const model=canonicalModel(m.model);
 if(model.startsWith('claude-')){
  const details=t.cache_creation;
  const short=integer(details?.ephemeral_5m_input_tokens??0),long=integer(details?.ephemeral_1h_input_tokens??0);
  const writes=integer(t.cache_creation_input_tokens??short+long);
  const split=writes===short+long;
  return {id:m.id,model,timestamp,unknownWrites:!split,usage:{inputTokens:integer(t.input_tokens),outputTokens:integer(t.output_tokens),cacheReadTokens:integer(t.cache_read_input_tokens??0),cacheWriteTokens:split?short:writes,cacheWriteLongTokens:split?long:0}};
 }
 const details=t.input_tokens_details??t.prompt_tokens_details;
 const cached=integer(details?.cached_tokens??0),write=integer(t.cache_write_input_tokens??0);
 const input=integer(t.input_tokens??t.prompt_tokens);
 return {id:m.id,model,timestamp,unknownWrites:!!write,priced:!details?.audio_tokens&&!t.completion_tokens_details?.audio_tokens&&!t.output_tokens_details?.audio_tokens,
  usage:{inputTokens:input-cached-write,outputTokens:integer(t.output_tokens??t.completion_tokens),cacheReadTokens:cached,cacheWriteTokens:write}};
}
async function database(file,emit){
 const {DatabaseSync}=await import('node:sqlite');
 const db=new DatabaseSync(file,{readOnly:true,allowExtension:false});
 try{
  db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON');
  for(const row of db.prepare('SELECT id,data FROM message').iterate())emit(()=>opencode(JSON.parse(row.data),row.id));
 }finally{db.close()}
}
export async function scanTools(folders,{year,cutoff,warn,onProgress}){
 const seen=new Map();
 for(const {provider,files} of folders){
  if(['claude','codex'].includes(provider))continue;
  onProgress?.({provider,files:files.length});
  for(const file of files){
   const repeats=new Map();
   const issue=()=>warn(labels[provider]+': some records lacked consistent dated counters. Only readable records are included.');
   function emit(parse){
    try{
     const r=parse();if(!r)return;
     if(typeof r.timestamp!=='number'&&!/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:?\d\d)$/.test(r.timestamp))throw Error('Undated');
     const timestamp=new Date(r.timestamp).toISOString(),day=timestamp.slice(0,10);
     if(!day.startsWith(year+'-')||day>cutoff)return;
     const usage=validateUsage(r.usage);
     if(!Object.values(usage).some(Boolean))return;
     const model=typeof r.model==='string'&&/^[\w.\/-]{1,100}$/.test(r.model)?canonicalModel(r.model):'unknown';
     const digest=hash([timestamp,model,usage]);
     const n=(repeats.get(digest)||0)+1;repeats.set(digest,n);
     const key=provider+':'+(typeof r.id==='string'&&r.id?hash(r.id):digest+':'+n);
     if(seen.has(key)){
      if(seen.get(key)?.digest!==digest){seen.set(key,null);issue()}
      return;
     }
     seen.set(key,{digest,timestamp,day,provider,model,usage,priced:r.priced!==false,unknownWrites:provider!=='api'||!!r.unknownWrites});
    }catch{issue()}
   }
   try{
    if(file.endsWith('.db')&&provider==='opencode'){await database(file,emit);continue}
    if(file.endsWith('.json')&&['opencode','gemini'].includes(provider)){
     if(fs.statSync(file).size>64*1024*1024){issue();continue}
     const m=JSON.parse(await fs.promises.readFile(file,'utf8'));
     if(provider==='opencode')emit(()=>opencode(m));
     else for(const row of m.messages)if(row.type==='gemini')emit(()=>gemini(row));
     continue;
    }
    let columns,shutdown=false,usageEvent=false;
    const input=fs.createReadStream(file,{encoding:'utf8'});
    try{
     for await(const line of readline.createInterface({input,crlfDelay:Infinity})){
      if(!line.trim())continue;
      if(line.length>16*1024*1024){issue();continue}
      if(provider==='cursor'){
       if(!columns){
        columns=csv(line);
        const required=columns.includes('Billing Item ID')?unifiedFields:legacyFields;
        if(!required.every(k=>columns.includes(k))||new Set(columns).size!==columns.length)throw Error('Wrong file');
       }
       else emit(()=>cursorRow(columns,line));
       continue;
      }
      emit(()=>{
       const m=JSON.parse(line);
       if(provider==='gemini')return m.type==='gemini'||m.tokens?gemini(m):null;
       if(provider==='copilot'){
        if(m.type==='session.shutdown'&&m.data?.modelMetrics)shutdown=true;
        if(m.type==='session.usage_record')usageEvent=true;
        return copilot(m);
       }
       return direct(m);
      });
     }
    }finally{input.destroy()}
    if(shutdown&&!usageEvent)warn('Copilot CLI: session summaries cannot reconstruct request dates. Only usage events count.');
   }catch{warn(provider==='opencode'&&file.endsWith('.db')?'OpenCode database unavailable. Use Node 24+ with a readable message table.':labels[provider]+': unreadable file or unsupported format.')}
  }
 }
 return [...seen.values()].filter(Boolean);
}
