import {sampleDeck} from './sample.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createService} from './api/service.mjs';
import {safeEndpoint} from '../src/http.mjs';
import {escapeXml} from '../src/slides.mjs';
import {createHandler} from './api/handler.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
export function createWebHandler(service,{env=process.env,trustProxy=env.TRUST_PROXY==='1'}={}){service??=createService(env);const api=createHandler(service,{trustProxy});return async(req,res)=>{let u;try{u=new URL(req.url,'http://localhost');}catch{res.writeHead(400);res.end('Invalid request target');return;}res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
 const prefix=u.pathname==='/tokenbill'||u.pathname.startsWith('/tokenbill/')?'/tokenbill':'';
 if(prefix){u.pathname=u.pathname.slice(prefix.length)||'/';req.url=u.pathname+u.search;}
 const page=html=>prefix?html.replace(/(href|src)="\//g,'$1="'+prefix+'/'):html;
 if(u.pathname==='/healthz'&&req.method==='GET'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({status:'ok',configured:!!(env.SUPABASE_URL&&env.SUPABASE_ANON_KEY&&(env.SUPABASE_SERVICE_ROLE_KEY||env.TOKENBILL_GATEWAY_KEY)&&env.TOKENBILL_BASE_URL&&env.TOKENBILL_RATE_LIMIT_KEY)}));return;}
 if(u.pathname.startsWith('/api/'))return api(req,res);
 if(req.method!=='GET'){res.writeHead(405);res.end();return;}
 if(u.pathname==='/demo.json'){
  res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'});
  return res.end(JSON.stringify(sampleDeck(prefix)));
 }
 let file;if(u.pathname==='/tiers.mjs')file=path.join(root,'..','src','tiers.mjs');else if(/^\/leaderboard\/?$/.test(u.pathname))file=path.join(root,'leaderboard.html');else if(u.pathname==='/'||/^\/demo\/?$/.test(u.pathname))file=path.join(root,'index.html');else if(u.pathname==='/verify')file=path.join(root,'verify.html');else if(u.pathname==='/manage')file=path.join(root,'manage.html');else if(/^\/r\/[a-f0-9-]{36}$/i.test(u.pathname))file=path.join(root,'receipt.html');else if(['/demo.mjs','/public.mjs','/site.css','/manage.mjs','/verify.mjs'].includes(u.pathname))file=path.join(root,u.pathname.slice(1));else if(/^\/assets\/(brands\/(?:claude-code|codex)\.png|avatars\/[a-z0-9-]+\.webp|background-(?:bill|menu|cache|peak-day|certificate)\.webp|grass-still\.jpg|postmodel-logo(?:-light)?\.png|tokenbill-mark\.svg|host-grotesk\.woff2)$/.test(u.pathname))file=path.join(root,'..',u.pathname.slice(1));
 if(!file||!fs.existsSync(file)){res.writeHead(404);res.end('Not found');return;}
 if(/^\/r\/[a-f0-9-]{36}$/i.test(u.pathname)){
  try{const ip=trustProxy?String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',')[0].trim():req.socket.remoteAddress;await service.limit(ip,'read');const id=u.pathname.split('/').at(-1);await service.receipt(id);const base=safeEndpoint(env.TOKENBILL_BASE_URL);if(!base||!base.startsWith('https://'))throw new Error('Public URL is not configured');const html=fs.readFileSync(file,'utf8').replace('</title>',`</title><meta property="og:title" content="TokenBill · your AI year"><meta property="og:type" content="website"><meta property="og:url" content="${escapeXml(base+'/r/'+id)}"><meta property="og:image" content="${escapeXml(base+'/api/preview.png?id='+id)}"><meta name="twitter:card" content="summary_large_image">`);res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; base-uri 'none'"});res.end(page(html));}catch{res.writeHead(404,{'Content-Type':'text/plain','Cache-Control':'no-store'});res.end('Certificate not available');}return;
 }
 const type=file.endsWith('.html')?'text/html':file.endsWith('.svg')?'image/svg+xml':file.endsWith('.mjs')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.woff2')?'font/woff2':file.endsWith('.jpg')?'image/jpeg':file.endsWith('.webp')?'image/webp':'image/png';
 if(u.pathname==='/verify'||u.pathname==='/verify.mjs')res.setHeader('Cross-Origin-Opener-Policy','unsafe-none');
 res.setHeader('Content-Security-Policy',(u.pathname==='/verify'||u.pathname==='/manage')?"default-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; style-src 'self'; base-uri 'none'":"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; base-uri 'none'");res.writeHead(200,{'Content-Type':type});if(prefix&&file.endsWith('.html'))return res.end(page(fs.readFileSync(file,'utf8')));
 const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
};
}
