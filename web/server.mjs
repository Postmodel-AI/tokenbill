import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createService} from './api/service.mjs';
import {safeEndpoint} from '../src/http.mjs';
import {escapeXml} from '../src/slides.mjs';
import {createHandler} from './api/handler.mjs';
const root=path.dirname(fileURLToPath(import.meta.url)),service=createService(),api=createHandler(service,{trustProxy:process.env.TRUST_PROXY==='1'});
const server=http.createServer(async(req,res)=>{let u;try{u=new URL(req.url,'http://localhost');}catch{res.writeHead(400);res.end('Invalid request target');return;}res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
 if(u.pathname.startsWith('/api/'))return api(req,res);
 if(req.method!=='GET'){res.writeHead(405);res.end();return;}
 let file;if(u.pathname==='/')file=path.join(root,'index.html');else if(u.pathname==='/verify')file=path.join(root,'verify.html');else if(u.pathname==='/manage')file=path.join(root,'manage.html');else if(/^\/r\/[a-f0-9-]{36}$/i.test(u.pathname))file=path.join(root,'receipt.html');else if(['/public.mjs','/site.css','/manage.mjs','/verify.mjs'].includes(u.pathname))file=path.join(root,u.pathname.slice(1));else if(/^\/assets\/(avatars\/[a-z0-9-]+\.webp|postmodel-logo\.png|host-grotesk\.woff2)$/.test(u.pathname))file=path.join(root,'..',u.pathname.slice(1));
 if(!file||!fs.existsSync(file)){res.writeHead(404);res.end('Not found');return;}
 if(/^\/r\/[a-f0-9-]{36}$/i.test(u.pathname)){
  try{const ip=process.env.TRUST_PROXY==='1'?String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',')[0].trim():req.socket.remoteAddress;await service.limit(ip,'read');const id=u.pathname.split('/').at(-1);await service.receipt(id);const base=safeEndpoint(process.env.TOKENBILL_BASE_URL);if(!base||!base.startsWith('https://'))throw new Error('Public URL is not configured');const html=fs.readFileSync(file,'utf8').replace('</title>',`</title><meta property="og:title" content="TokenBill · your AI year"><meta property="og:type" content="website"><meta property="og:url" content="${escapeXml(base+'/r/'+id)}"><meta property="og:image" content="${escapeXml(base+'/api/preview.png?id='+id)}"><meta name="twitter:card" content="summary_large_image">`);res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; base-uri 'none'"});res.end(html);}catch{res.writeHead(404,{'Content-Type':'text/plain','Cache-Control':'no-store'});res.end('Certificate not available');}return;
 }
 const type=file.endsWith('.html')?'text/html':file.endsWith('.mjs')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.woff2')?'font/woff2':file.endsWith('.webp')?'image/webp':'image/png';
 if(u.pathname==='/verify'||u.pathname==='/verify.mjs')res.setHeader('Cross-Origin-Opener-Policy','unsafe-none');
 res.setHeader('Content-Security-Policy',(u.pathname==='/verify'||u.pathname==='/manage')?"default-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; style-src 'self'; base-uri 'none'":"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; base-uri 'none'");res.writeHead(200,{'Content-Type':type});const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
});
server.requestTimeout=30000;server.headersTimeout=10000;
server.listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1',()=>console.log('TokenBill web service on port '+server.address().port));
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close());
