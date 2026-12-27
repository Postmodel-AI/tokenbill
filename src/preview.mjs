import {publicAggregates} from './submission.mjs';
import http from 'node:http';
import {writePrivateReport} from './private-file.mjs';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {cleanPreferences,savePreferences} from './preferences.mjs';
import path from 'node:path';
import {createIdentity} from './identity.mjs';
import {renderReport} from './render-report.mjs';
import {readJson,sendJson,safeEndpoint,fetchJson} from './http.mjs';
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export async function startPreview({data,preferences,assets,choices,outPath,apiBase,idleMs=15*60*1000,fetcher=fetch}){
 const token=randomBytes(24).toString('hex');let origin,timer,auth=null,pendingAuth=null,publishedId=null,busy=false;
 const service=apiBase?safeEndpoint(apiBase):null;
 let prefs=cleanPreferences(preferences,choices);
 const offline=()=>renderReport(data,prefs,assets,choices);
 const write=()=>writePrivateReport(outPath,offline());
 const identity=service?createIdentity({home:path.dirname(path.dirname(path.dirname(preferences.file))),service,getConfig:()=>remote('/api/config'),fetcher}):null;
 const remote=(p,body)=>{if(!service)throw new Error('No publication service configured');return fetchJson(service+p,{headers:{...(auth?{Authorization:'Bearer '+auth.accessToken}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)})},fetcher);};
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');
  try{
   if(req.headers.host!==new URL(origin).host)return sendJson(res,403,{error:'Invalid local host'});
   const url=new URL(req.url,origin),callback=url.pathname==='/auth/callback';
   if(callback){
    const pending=pendingAuth;
    if(req.method!=='GET'||!pending||!same(url.searchParams.get('state'),pending.state)||Date.now()>pending.expires||!url.searchParams.get('code'))return sendJson(res,400,{error:'Sign-in cancelled, expired or invalid. Return to your local report and try again.'});
    pendingAuth=null;
    const result=await fetchJson(pending.supabaseUrl+'/auth/v1/token?grant_type=pkce',{method:'POST',headers:{apikey:pending.anonKey,'Content-Type':'application/json'},body:JSON.stringify({auth_code:url.searchParams.get('code'),code_verifier:pending.verifier})},fetcher);
    if(typeof result.access_token!=='string'||!Number.isFinite(result.expires_in))throw new Error('Invalid sign-in response');
    auth={accessToken:result.access_token,expires:Date.now()+result.expires_in*1000};
    res.writeHead(303,{Location:origin+'/?token='+token+'&publish=1'});res.end();return;
   }
   const root=url.pathname==='/'&&req.method==='GET';
   if(!same(root?url.searchParams.get('token'):req.headers['x-tokenbill-token'],token))return sendJson(res,403,{error:'Invalid local preview token'});
   if(req.method==='POST'&&req.headers.origin!==origin)return sendJson(res,403,{error:'Invalid request origin'});
   clearTimeout(timer);timer=setTimeout(()=>server.close(),idleMs);timer.unref();
   if(root){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(renderReport(data,prefs,assets,choices,{local:true,token,configured:!!service}));return;}
   if(url.pathname==='/api/auth/status'&&req.method==='GET'){if(auth&&auth.expires<=Date.now())auth=null;if(!auth&&identity)auth=await identity.current();const entries=auth?await remote('/api/mine?year='+data.year):[];return sendJson(res,200,{configured:!!service,destination:service||null,authenticated:!!auth,publishedId,entries});}
   if(req.method!=='POST')return sendJson(res,405,{error:'Method not allowed'});
   const body=await readJson(req);
   if(url.pathname==='/api/preferences'){prefs=cleanPreferences(body,choices);savePreferences(preferences.file,preferences.seed,prefs);write();return sendJson(res,200,{saved:true});}
   if(url.pathname==='/api/export')return sendJson(res,200,{html:renderReport(data,{...prefs,estimate:typeof body?.estimate==='boolean'?body.estimate:undefined},assets,choices)});
   if(url.pathname==='/api/login'){
    const config=await remote('/api/config');const supabaseUrl=safeEndpoint(config.supabaseUrl);
    if(typeof config.anonKey!=='string'||!config.anonKey)throw new Error('Sign-in is not configured');
    const state=randomBytes(24).toString('hex'),verifier=randomBytes(48).toString('base64url'),challenge=createHash('sha256').update(verifier).digest('base64url');
    pendingAuth={state,verifier,supabaseUrl,anonKey:config.anonKey,expires:Date.now()+10*60*1000};
    const target=new URL(supabaseUrl+'/auth/v1/authorize');target.searchParams.set('provider','github');target.searchParams.set('redirect_to',origin+'/auth/callback?state='+state);target.searchParams.set('code_challenge',challenge);target.searchParams.set('code_challenge_method','s256');
    return sendJson(res,200,{url:target.href});
   }
   if(url.pathname==='/api/challenge'){if(!service)throw new Error('Public service is not configured');const c=await remote('/api/config');return sendJson(res,200,{required:!!c.captchaRequired,url:service+'/verify'});}
   if(url.pathname==='/api/email/request'){if(!identity)throw new Error('Public service is not configured');await identity.requestEmail(body.email);return sendJson(res,200,{requested:true});}
   if(url.pathname==='/api/email/verify'){if(!identity)throw new Error('Public service is not configured');const result=await identity.verifyEmail(body.email,body.code);auth=await identity.current();return sendJson(res,200,result);}
   if(['/api/publish','/api/delete'].includes(url.pathname)){
    if(url.pathname==='/api/publish'){
     if(prefs.hideMoney||body.hideMoney)throw Error('Public entries show the amount. Disable Hide amount before publishing.');
     if(typeof body.handle!=='string'||!/^[a-zA-Z0-9._-]{1,32}$/.test(body.handle))throw Error('Choose a public name using letters, numbers, dots, underscores or hyphens.');
    }
    if(url.pathname==='/api/publish'&&body.guest===true){
     if(typeof body.visibility?.publicReceipt!=='boolean'||typeof body.visibility?.leaderboard!=='boolean'||(!body.visibility.publicReceipt&&!body.visibility.leaderboard))throw new Error('Choose what to publish before creating a guest');
     if(!(data.tokenLeaderboardEligible??data.leaderboardEligible))throw new Error('Consistent dated usage is required');
     if(!identity)throw new Error('Public service is not configured');if(!auth)auth=await identity.guest(body.captchaToken);
    }
    if(auth&&identity&&auth.refreshToken)auth=await identity.current();
    if(!auth||auth.expires<=Date.now())return sendJson(res,401,{error:'Please sign in again'});
    if(busy)return sendJson(res,409,{error:'A publication request is already in progress'});
    busy=true;
    try{
     if(url.pathname==='/api/delete'){const id=body.id||publishedId;if(typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id))throw new Error('Choose an owned entry to remove');await remote('/api/delete',{id});if(id===publishedId)publishedId=null;return sendJson(res,200,{deleted:true});}
     if(body.guest===true?!(data.tokenLeaderboardEligible??data.leaderboardEligible):!data.leaderboardEligible)throw new Error('Complete recorded usage is required');
     if(typeof body.visibility?.publicReceipt!=='boolean'||typeof body.visibility?.leaderboard!=='boolean'||(!body.visibility.publicReceipt&&!body.visibility.leaderboard))throw new Error('Select exactly which publication options you consent to before uploading');
     const result=await remote('/api/submit',{schemaVersion:body.guest===true?3:data.schemaVersion,...(body.guest===true?{usageDefinitionVersion:data.usageDefinitionVersion,metric:body.metric||'tokens'}:{}),pricingVersion:data.pricingVersion,year:data.year,coverage:{start:data.coverage.start,end:data.coverage.end},aggregates:publicAggregates(body.guest===true?data.usageAggregates:data.aggregates),avatarId:data.provisionalTier?"neutral":prefs.avatarId,handle:body.handle,scope:body.scope,visibility:body.visibility});
     publishedId=result.id;
     if(result.url){
      let safe=false;
      try{
       const u=new URL(result.url);
       safe=u.origin===new URL(service).origin&&!u.username&&!u.password&&u.href===service+'/r/'+result.id;
      }catch{}
      if(!safe){result.url=null;result.linkUnavailable=true;}
     }
     return sendJson(res,200,result);
    }finally{busy=false;}
   }
   return sendJson(res,404,{error:'Unknown preview action'});
  }catch(e){sendJson(res,e.status&&e.status>=400&&e.status<600?e.status:400,{error:e.name==='TimeoutError'?'Service timed out. Your local report is safe.':e.message});}
 });
 server.requestTimeout=30000;server.headersTimeout=10000;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});origin='http://127.0.0.1:'+server.address().port;
 timer=setTimeout(()=>server.close(),idleMs);timer.unref();server.on('close',()=>{clearTimeout(timer);auth=null;pendingAuth=null;});
 return {server,origin,token,url:origin+'/?token='+token,close:()=>new Promise(resolve=>{server.close(resolve);server.closeIdleConnections?.();})};
}
