// Isolated real-browser smoke check for the production export adapter.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {makeSlides} from '../src/slides.mjs';
import {scanAll} from '../src/scanner.mjs';
import {fixture,claude} from '../test/fixtures.mjs';

const cleanup=[];
const profile=await mkdtemp(join(tmpdir(),'tokenbill-browser-'));
const home=await fixture({after:fn=>cleanup.push(fn)},{
 '.claude/projects/a.jsonl':[claude('1','2026-03-01T12:00Z','claude-opus-4-5',{input_tokens:1000})]
});
let chrome,server,timer;
try{
 const report=await scanAll({home,year:2026,now:'2026-12-10'});
 const slide=makeSlides(report,{}, {},[])[0];
 const adapter=await readFile(new URL('../src/exports.mjs',import.meta.url));
 const result=new Promise((resolve,reject)=>{
  timer=setTimeout(()=>reject(Error('Browser export timed out')),30000);
  server=createServer((req,res)=>{
   if(req.url==='/result'&&req.method==='POST'){
    let data='';req.on('data',chunk=>data+=chunk);
    req.on('end',()=>{res.end();resolve(data)});return;
   }
   if(req.url==='/adapter'){res.setHeader('content-type','text/javascript');res.end(adapter);return;}
   if(req.url!=='/'){res.writeHead(404).end();return;}
   res.setHeader('content-type','text/html');
   res.end(`<!doctype html><script type="module">
    import {prepareExport} from '/adapter';
    try {
     const blob=await prepareExport([${JSON.stringify(slide).replaceAll('<','\\u003c')}],2026,'png','');
     const image=await createImageBitmap(blob);
     const ctx=new OffscreenCanvas(1,1).getContext('2d');
     ctx.drawImage(image,0,0,1,1);
     const visible=ctx.getImageData(0,0,1,1).data[3]>0;
     await fetch('/result',{method:'POST',body:[blob.type,image.width,image.height,visible].join()});
    }catch(error){await fetch('/result',{method:'POST',body:String(error)})}
   </script>`);
  });
  server.listen(0,'127.0.0.1',()=>{
   chrome=spawn(process.env.CHROME_BIN||'google-chrome',[
    '--headless=new','--disable-background-networking','--no-first-run','--disable-gpu',
    '--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port
   ],{stdio:'ignore'});
   chrome.on('error',reject);chrome.on('exit',code=>reject(Error('Chrome exited '+code)));
  });
 });
 assert.equal(await result,'image/png,2160,2700,true');
 console.log('Chrome rendered the receipt and decoded the exported 2160 × 2700 PNG.');
}finally{
 clearTimeout(timer);server?.close();
 if(chrome?.pid&&chrome.exitCode===null&&chrome.signalCode===null){
  const exited=once(chrome,'exit');chrome.kill();await exited;
 }
 await rm(profile,{recursive:true,force:true,maxRetries:3});
 for(const fn of cleanup)await fn();
}
