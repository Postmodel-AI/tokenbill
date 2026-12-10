import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHandler} from './api/handler.mjs';
const root=path.dirname(fileURLToPath(import.meta.url)),api=createHandler(undefined,{trustProxy:process.env.TRUST_PROXY==='1'});
const server=http.createServer((req,res)=>{let u;try{u=new URL(req.url,'http://localhost');}catch{res.writeHead(400);res.end('Invalid request target');return;}res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
 if(u.pathname.startsWith('/api/'))return api(req,res);
 if(req.method!=='GET'){res.writeHead(405);res.end();return;}
 let file;if(u.pathname==='/')file=path.join(root,'index.html');else if(/^\/r\/[a-f0-9-]{36}$/i.test(u.pathname))file=path.join(root,'receipt.html');else if(['/public.mjs','/site.css'].includes(u.pathname))file=path.join(root,u.pathname.slice(1));else if(/^\/assets\/(avatars\/[a-z0-9-]+\.webp|postmodel-logo\.png|host-grotesk\.woff2)$/.test(u.pathname))file=path.join(root,'..',u.pathname.slice(1));
 if(!file||!fs.existsSync(file)){res.writeHead(404);res.end('Not found');return;}
 const type=file.endsWith('.html')?'text/html':file.endsWith('.mjs')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.woff2')?'font/woff2':file.endsWith('.webp')?'image/webp':'image/png';
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; base-uri 'none'");res.writeHead(200,{'Content-Type':type});const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
});
server.requestTimeout=30000;server.headersTimeout=10000;
server.listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1',()=>console.log('TokenBill web service on port '+server.address().port));
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close());
