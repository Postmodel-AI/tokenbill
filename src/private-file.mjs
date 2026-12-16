import fs from 'node:fs';
import path from 'node:path';
import {randomBytes} from 'node:crypto';

// Write a new private inode. Never open or chmod the destination through a link.
export function writePrivateReport(destination,html){
 const dir=path.dirname(destination);
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 const existing=fs.lstatSync(destination,{throwIfNoEntry:false});
 if(existing&&!existing.isFile())throw Error('Choose a regular file for your report. Links and directories are not supported.');
 const tmp=path.join(dir,'.tokenbill-'+randomBytes(16).toString('hex'));
 const fd=fs.openSync(tmp,'wx',0o600);
 try{
  try{fs.writeFileSync(fd,html)}finally{fs.closeSync(fd)}
  fs.renameSync(tmp,destination);
 }finally{fs.rmSync(tmp,{force:true})}
}
