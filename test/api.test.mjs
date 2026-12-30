import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createService} from '../web/api/service.mjs';
import {createHandler} from '../web/api/handler.mjs';
import {validateSubmission} from '../src/submission.mjs';
import {PRICING_VERSION} from '../src/rates.mjs';
import {publicCertificate} from '../src/public-certificate.mjs';
const payload=()=>({schemaVersion:2,pricingVersion:PRICING_VERSION,year:2026,coverage:{start:'2026-01-01',end:'2026-01-02'},scope:'personal',handle:'builder',avatarId:'neutral',visibility:{publicReceipt:true,leaderboard:true},aggregates:[{model:'gpt-5.2',band:'standard',inputTokens:1000000,outputTokens:0}]});
const env={SUPABASE_URL:'https://test.supabase.co',SUPABASE_ANON_KEY:'test-public',SUPABASE_SERVICE_ROLE_KEY:'test-private',TOKENBILL_BASE_URL:'https://tokenbill.example'};
const response=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
test('submission recalculates cost/tier and ignores forged amounts',()=>{const p=payload();p.apiCostUsd=999999;p.tier=8;const clean=validateSubmission(p);assert.equal(clean.api_cost_usd,1.75);assert.equal(clean.tier,1);assert.equal(clean.trust,'self-reported local logs');});
test('hosted certificate reuses the actual plaque and escapes public display values',()=>{const svg=publicCertificate({year:2026,handle:'<script>unsafe</script>',api_cost_usd:216000,total_tokens:1000,avatar_id:'tier-06-token-tycoon-male',coverage_start:'2026-01-01',coverage_end:'2026-01-02'});assert.ok(svg.includes('data:image/png;base64,'));assert.ok(svg.includes('Token'));assert.ok(svg.includes('Tycoon'));assert.ok(svg.includes('&lt;script&gt;'));assert.ok(!svg.includes('<script>'));assert.ok(!svg.includes('<style>'));});
test('submission rejects missing consent, bad dates, unknown rates and negative counts',()=>{for(const modify of [p=>p.visibility={publicReceipt:false,leaderboard:false},p=>p.coverage.start='2026-02-31',p=>p.aggregates[0].model='unknown',p=>p.aggregates[0].inputTokens=-1,p=>p.aggregates.push(p.aggregates[0]),p=>p.avatarId='tier-08-final-boss-male']){const p=payload();modify(p);assert.throws(()=>validateSubmission(p));}});
test('authentication required before writes',async()=>{let calls=0;const api=createService(env,async()=>{calls++;return response({});});await assert.rejects(api.submit(payload()),e=>e.status===401);assert.equal(calls,0);});
test('invalid public URL fails before database mutation',async()=>{let writes=0;const api=createService({...env,TOKENBILL_BASE_URL:''},async url=>{if(url.includes('/auth/'))return response({id:'11111111-1111-1111-1111-111111111111'});writes++;return response({});});await assert.rejects(api.submit(payload(),'Bearer test'),e=>e.status===503);assert.equal(writes,0);});
test('PostgREST rate and ownership errors map safely',async()=>{for(const [message,status] of [['TOKENBILL_RATE_LIMIT',429],['TOKENBILL_NOT_FOUND',404],['sensitive database failure',503]]){const api=createService(env,async url=>url.includes('/auth/')?response({id:'11111111-1111-1111-1111-111111111111'}):response({message},400));await assert.rejects(api.delete({id:'22222222-2222-2222-2222-222222222222'},'Bearer test'),e=>e.status===status&&!e.message.includes('sensitive'));}});
test('server sends canonical aggregates and authenticated owner to database',async()=>{let db;const api=createService(env,async(url,options)=>{if(url.includes('/auth/'))return response({id:'11111111-1111-1111-1111-111111111111'});db=JSON.parse(options.body);return response({id:'22222222-2222-2222-2222-222222222222',rank:1});});const result=await api.submit(payload(),'Bearer test');assert.equal(db.p_owner,'11111111-1111-1111-1111-111111111111');assert.equal(db.p_payload.api_cost_usd,1.75);assert.equal(result.url,'https://tokenbill.example/r/22222222-2222-2222-2222-222222222222');});
test('HTTP edge rejects malformed/oversize JSON and bounds anonymous read traffic',async t=>{let reads=0;const service={leaderboard:async()=>{reads++;return {entries:[]};}};const server=http.createServer(createHandler(service,{limit:3}));await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));const base='http://127.0.0.1:'+server.address().port;assert.equal((await fetch(base+'/api/submit',{method:'POST',body:'{'})).status,400);assert.equal((await fetch(base+'/api/submit',{method:'POST',body:'x'.repeat(70000)})).status,413);assert.equal((await fetch(base+'/api/leaderboard')).status,200);assert.equal((await fetch(base+'/api/leaderboard')).status,429);assert.equal(reads,1);});

test('v3 token ranking accepts recorded unpriced models without inventing a title',()=>{
 const p={...payload(),schemaVersion:3,usageDefinitionVersion:'recorded-tokens-v1',metric:'tokens',aggregates:[{model:'unknown-model',band:'standard',inputTokens:123,pricingKnown:false}]};
 const clean=validateSubmission(p);assert.equal(clean.total_tokens,123);assert.equal(clean.api_cost_usd,null);assert.equal(clean.tier,null);assert.equal(clean.metric,'tokens');
 assert.throws(()=>validateSubmission({...p,metric:'api-value'}));
});
test('v3 service uses owned publication RPC and returns a timestamped rank',async()=>{
 let db;const api=createService(env,async(url,options)=>{if(url.includes('/auth/'))return response({id:'11111111-1111-1111-1111-111111111111',is_anonymous:true});db={url,...JSON.parse(options.body)};return response({id:'22222222-2222-2222-2222-222222222222',rank:4,participants:12,asOf:'2026-12-10T12:00:00Z',metric:'tokens'});});
 const result=await api.submit({...payload(),schemaVersion:3,usageDefinitionVersion:'recorded-tokens-v1',metric:'tokens'},'Bearer guest-token');
 assert.ok(db.url.endsWith('tokenbill_publish_v3'));assert.equal(result.participants,12);assert.equal(db.p_owner,'11111111-1111-1111-1111-111111111111');
});

test('email recovery requests do not create an account and verification returns only a short session',async()=>{
 let body;const api=createService(env,async(url,options)=>{body=JSON.parse(options.body);return url.endsWith('/otp')?response({}):response({access_token:'recovered',expires_in:3600,refresh_token:'never-return-this',user:{id:'owner',email:'builder@example.com',email_confirmed_at:'2026-01-01'}});});
 await api.recoveryRequest({email:'builder@example.com'});assert.equal(body.create_user,false);
 const result=await api.recoveryVerify({email:'builder@example.com',code:'123456'});assert.equal(result.accessToken,'recovered');assert.ok(!JSON.stringify(result).includes('never-return-this'));
});

test('CAPTCHA-required recovery fails before email send without a verified challenge',async()=>{
 let calls=0;const api=createService({...env,TOKENBILL_CAPTCHA_REQUIRED:'1'},async(url,options)=>{calls++;assert.equal(JSON.parse(options.body).gotrue_meta_security.captcha_token,'verified-challenge');return response({});});
 await assert.rejects(api.recoveryRequest({email:'builder@example.com'}),/Complete browser verification/);assert.equal(calls,0);
 await api.recoveryRequest({email:'builder@example.com',captchaToken:'verified-challenge'});assert.equal(calls,1);
});

test('restricted board routes keep the server key out of client config and bind the user token',async()=>{
 const requests=[];
 const config={...env,SUPABASE_SERVICE_ROLE_KEY:undefined,TOKENBILL_GATEWAY_KEY:'private-gateway'};
 const service=createService(config,async(url,options)=>{
  requests.push([url,options]);
  return Response.json(url.endsWith('/user')?{id:'11111111-1111-1111-1111-111111111111'}:[]);
 });
 assert.ok(!JSON.stringify(service.config()).includes('private-gateway'));
 await service.leaderboard({year:2026});
 assert.equal(requests[0][1].headers.Authorization,undefined);
 await service.mine({year:2026},'Bearer test-session');
 const [url,options]=requests.at(-1);
 assert.equal(url,'https://test.supabase.co/rest/v1/rpc/tokenbill_gateway');
 assert.equal(options.headers.Authorization,'Bearer test-session');
 assert.equal(options.headers['x-tokenbill-key'],'private-gateway');
 assert.equal(JSON.parse(options.body).args.p_owner,'11111111-1111-1111-1111-111111111111');
});

test('shared character changes neither price nor earned title',()=>{
 for(const avatarId of ['coder-laptop','coder-headphones']){
  const input=payload(), expected=validateSubmission(input);
  assert.deepEqual(validateSubmission({...input,avatarId}),{...expected,avatar_id:avatarId});
 }
});
