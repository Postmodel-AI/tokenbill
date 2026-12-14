import {readJson,sendJson} from '../../src/http.mjs';
import {createService} from './service.mjs';
import {certificatePng} from '../../src/public-preview.mjs';
import {publicCertificate} from '../../src/public-certificate.mjs';
export function createHandler(service=createService(),{limit=120,windowMs=60000,trustProxy=false}={}){
 const buckets=new Map();
 return async(req,res)=>{try{
  const ip=trustProxy?String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim():req.socket?.remoteAddress||'unknown';const now=Date.now();let bucket=buckets.get(ip);if(!bucket||now-bucket.start>=windowMs){bucket={start:now,count:0};buckets.delete(ip);buckets.set(ip,bucket);}if(buckets.size>10000)buckets.delete(buckets.keys().next().value);if(++bucket.count>limit)return sendJson(res,429,{error:'Too many requests. Please try again later.'});
  const url=new URL(req.url,'http://localhost');if(service.limit)await service.limit(ip,url.pathname.startsWith('/api/recovery/')?'recovery':url.pathname==='/api/report'?'report':url.pathname==='/api/submit'?'submit':url.pathname==='/api/preview.png'?'preview':'read');const key=req.method+' '+url.pathname;
  if(key==='GET /api/config')return sendJson(res,200,service.config());
  if(key==='GET /api/leaderboard')return sendJson(res,200,await service.leaderboard(Object.fromEntries(url.searchParams)));
  if(key==='GET /api/receipt')return sendJson(res,200,await service.receipt(url.searchParams.get('id')));
  if(key==='GET /api/preview.png'){const entry=await service.receipt(url.searchParams.get('id'));const png=certificatePng(entry);res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(png);return;}
  if(key==='GET /api/certificate'){const entry=await service.receipt(url.searchParams.get('id'));return sendJson(res,200,{svg:publicCertificate(entry),year:entry.year,coverage_start:entry.coverage_start,coverage_end:entry.coverage_end,pricing_version:entry.pricing_version});}
  if(key==='GET /api/mine')return sendJson(res,200,await service.mine(Object.fromEntries(url.searchParams),req.headers.authorization));
  if(['POST /api/submit','POST /api/delete','POST /api/recovery/request','POST /api/recovery/verify','POST /api/report'].includes(key)){
   const body=req.body===undefined?await readJson(req):typeof req.body==='string'?JSON.parse(req.body):req.body;
   if(Buffer.byteLength(JSON.stringify(body))>65536)return sendJson(res,413,{error:'Request too large'});
   const method=key.endsWith('/report')?'report':key.endsWith('/recovery/request')?'recoveryRequest':key.endsWith('/recovery/verify')?'recoveryVerify':key.endsWith('submit')?'submit':'delete';return sendJson(res,200,await service[method](body,method==='report'?ip:req.headers.authorization));
  }
  return sendJson(res,405,{error:'Method or route not allowed'});
 }catch(e){sendJson(res,e.status||400,{error:e.status===401||e.status===400||e.status===429||e.status===404||e.status===503?e.message:'Request could not be completed'});}};
}
