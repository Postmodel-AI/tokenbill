import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
export const claude=(id,time,model,usage)=>({type:'assistant',timestamp:time,requestId:id,message:{id:'msg-'+id,model,usage,content:[{type:'text',text:'PRIVATE SENTINEL'}]}});
export const context=(model)=>({type:'turn_context',payload:{model}});
export const count=(time,input,cached,output)=>({timestamp:time,type:'event_msg',payload:{type:'token_count',info:{total_token_usage:{input_tokens:input,cached_input_tokens:cached,output_tokens:output}}}});
export async function fixture(t,files){const home=await fs.mkdtemp(path.join(os.tmpdir(),'tokenbill-test-'));t.after(()=>fs.rm(home,{recursive:true,force:true}));for(const [file,rows] of Object.entries(files)){const p=path.join(home,file);await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,Array.isArray(rows)?rows.map(r=>JSON.stringify(r)).join('\n'):JSON.stringify(rows));}return home;}
