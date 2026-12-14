import fs from 'node:fs/promises';
import {constants} from 'node:fs';
import path from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
export function authStore(home,service){
 const folder=path.join(home,'.config','tokenbill','auth'),file=path.join(folder,createHash('sha256').update(service).digest('hex')+'.json');
 async function secureDirectory(){
  for(const name of [path.join(home,'.config'),path.join(home,'.config','tokenbill'),folder]){try{await fs.mkdir(name,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;}const s=await fs.lstat(name);if(s.isSymbolicLink()||!s.isDirectory())throw new Error('Auth storage must be a local directory, not a symlink');}
  await fs.chmod(folder,0o700);
 }
 async function read(){let handle;try{handle=await fs.open(file,constants.O_RDONLY|(constants.O_NOFOLLOW||0));const s=await handle.stat();if(!s.isFile()||s.size>16384||(process.platform!=='win32'&&((s.mode&0o077)!==0||s.uid!==process.getuid())))throw new Error('Auth file permissions are unsafe');const value=JSON.parse(await handle.readFile('utf8'));if(value.service!==service)throw new Error('Auth destination does not match');return value;}catch(e){if(e.code==='ENOENT')return null;throw e;}finally{await handle?.close();}}
 async function write(value){const temp=file+'.'+randomBytes(8).toString('hex');try{await fs.writeFile(temp,JSON.stringify({...value,service}),{mode:0o600,flag:'wx'});await fs.rename(temp,file);}finally{await fs.rm(temp,{force:true});}}
 async function locked(action){await secureDirectory();const lock=file+'.lock';let handle;try{handle=await fs.open(lock,'wx',0o600);}catch(e){if(e.code==='EEXIST')throw new Error('Another TokenBill process is using this identity. Close it and retry. A lock left after a crash needs manual recovery.');throw e;}try{return await action({read,write});}finally{await handle.close();await fs.rm(lock,{force:true});}}
 return {locked};
}
