import {test} from 'node:test';
import http from 'node:http';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {startPreview} from '../src/preview.mjs';
import {scanAll} from '../src/scanner.mjs';
import {loadPreferences,choicesFor} from '../src/preferences.mjs';
async function setup(t,fetcher,apiBase='https://tokenbill.example'){
 const home=await fs.mkdtemp(path.join(os.tmpdir(),'tokenbill-preview-'));t.after(()=>fs.rm(home,{recursive:true,force:true}));
 const dir=path.join(home,'.claude/projects/a');await fs.mkdir(dir,{recursive:true});await fs.writeFile(path.join(dir,'a.jsonl'),JSON.stringify({type:'assistant',timestamp:'2026-01-01T00:00:00Z',message:{id:'m1',content:'PRIVATE_PROJECT_NAME PRIVATE_PROMPT person@example.invalid SYNTHETIC_SOURCE_CODE',model:'claude-sonnet-4-6',usage:{input_tokens:100,output_tokens:100}}}));
 const data=await scanAll({home,year:2026,noGit:true});const preferences=loadPreferences(home,data.tier.tier),choices=choicesFor(data.tier.tier),outPath=path.join(home,'report.html');const p=await startPreview({data,preferences,choices,assets:{},outPath,apiBase,fetcher});t.after(()=>p.close());
 const call=(route,body)=>fetch(p.origin+route,{method:body===undefined?'GET':'POST',headers:{'X-TokenBill-Token':p.token,Origin:p.origin,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});return {...p,call,home,outPath,choices};
}
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
async function signIn(p){const response=await p.call('/api/login',{});assert.equal(response.status,200);const url=new URL((await response.json()).url);const redirect=new URL(url.searchParams.get('redirect_to'));redirect.searchParams.set('code','valid-code');const callback=await fetch(redirect,{redirect:'manual'});assert.equal(callback.status,303);return {redirect,url};}
function mockAuth(submit){return async(url,opts)=>{if(url.endsWith('/api/config'))return reply({supabaseUrl:'https://test.supabase.co',anonKey:'public-key'});if(url.includes('/auth/v1/token')){assert.ok(JSON.parse(opts.body).code_verifier.length>=43);return reply({access_token:'memory-only-secret',expires_in:3600});}if(url.includes('/api/mine'))return reply([{id:'22222222-2222-2222-2222-222222222222',year:2026,scope:'personal',pricing_version:'test'}]);if(url.endsWith('/api/submit'))return submit?.(opts)||reply({id:'22222222-2222-2222-2222-222222222222',rank:1,url:'https://tokenbill.example/r/22222222-2222-2222-2222-222222222222'});if(url.endsWith('/api/delete'))return reply({deleted:true});throw new Error('Unexpected network request '+url);};}
test('local preview rejects missing tokens, external origins and hostile hosts',async t=>{const p=await setup(t,()=>{throw new Error('Unexpected upload');});assert.equal((await fetch(p.origin+'/')).status,403);assert.equal((await fetch(p.origin+'/api/preferences',{method:'POST',headers:{'X-TokenBill-Token':p.token,Origin:'https://evil.example'},body:'{}'})).status,403);assert.equal(await new Promise((resolve,reject)=>http.get(p.url,{headers:{Host:'evil.example'}},res=>{res.resume();resolve(res.statusCode);}).on('error',reject)),403);assert.equal((await fetch(p.url)).status,200);});
test('customisation persists and offline export contains no live capabilities or secrets',async t=>{let requests=0;const p=await setup(t,()=>{requests++;throw new Error('Unexpected network');});const name='x'.repeat(41);assert.equal((await p.call('/api/preferences',{name,avatarId:'neutral'})).status,400);const safe='</script><img src=x>';assert.equal((await p.call('/api/preferences',{name:safe,avatarId:'neutral'})).status,200);const saved=await fs.readFile(p.outPath,'utf8');assert.ok(saved.includes('\\u003c/script>'));assert.ok(!saved.includes(p.token));assert.ok(!saved.includes('memory-only-secret'));if(process.platform!=="win32")assert.equal((await fs.stat(p.outPath)).mode&0o777,0o600);const conf=JSON.parse(await fs.readFile(path.join(p.home,'.config/tokenbill/preferences.json'),'utf8'));assert.equal(conf.name,safe);assert.equal(conf.avatarId,'neutral');assert.equal(requests,0);});
test('sign-in validates state without cancelling valid pending login and prevents replay',async t=>{const p=await setup(t,mockAuth());const response=await p.call('/api/login',{}),url=new URL((await response.json()).url),redirect=new URL(url.searchParams.get('redirect_to'));assert.equal(url.searchParams.get('code_challenge_method'),'s256');const bad=new URL(redirect);bad.searchParams.set('state','wrong');bad.searchParams.set('code','code');assert.equal((await fetch(bad)).status,400);redirect.searchParams.set('code','code');assert.equal((await fetch(redirect,{redirect:'manual'})).status,303);assert.equal((await fetch(redirect,{redirect:'manual'})).status,400);const state=await(await p.call('/api/auth/status')).json();assert.equal(state.authenticated,true);assert.equal(state.entries.length,1);assert.equal(state.destination,'https://tokenbill.example');});
test('no consent means no aggregate transmission even after sign-in',async t=>{let submits=0;const p=await setup(t,mockAuth(()=>{submits++;return reply({});}));await signIn(p);for(const visibility of [undefined,{}, {publicReceipt:false,leaderboard:false}])assert.equal((await p.call('/api/publish',{visibility,handle:'test',scope:'personal'})).status,400);assert.equal(submits,0);});
test('publication/deletion and owner lookup work independently of current-session publication',async t=>{let seen;const p=await setup(t,mockAuth(opts=>{seen=JSON.parse(opts.body);return reply({id:'22222222-2222-2222-2222-222222222222',rank:1,url:'https://tokenbill.example/r/22222222-2222-2222-2222-222222222222'});}));await signIn(p);assert.equal((await p.call('/api/delete',{id:'22222222-2222-2222-2222-222222222222'})).status,200);const result=await p.call('/api/publish',{handle:'test',scope:'personal',visibility:{publicReceipt:true,leaderboard:false}});assert.equal(result.status,200);assert.ok(Array.isArray(seen.aggregates));
 const {validateSubmission}=await import('../src/submission.mjs');
 assert.equal(validateSubmission(seen,new Date('2026-12-10')).api_cost_usd,.0018);assert.ok(!JSON.stringify(seen).includes('memory-only-secret'));assert.ok(!('git' in seen));});
test('cancelled sign-in and service failure preserve offline export',async t=>{const p=await setup(t,mockAuth(()=>reply({error:'Temporarily unavailable'},503)));const login=await(await p.call('/api/login',{})).json();const cancelled=new URL(new URL(login.url).searchParams.get('redirect_to'));cancelled.searchParams.set('error','access_denied');assert.equal((await fetch(cancelled)).status,400);await signIn(p);assert.equal((await p.call('/api/publish',{handle:'test',scope:'personal',visibility:{publicReceipt:true,leaderboard:true}})).status,503);assert.equal((await p.call('/api/export',{})).status,200);});
test('expired sign-in cannot submit aggregates',async t=>{let submits=0;const delegate=mockAuth(()=>{submits++;return reply({});});const p=await setup(t,(url,opts)=>url.includes('/auth/v1/token')?reply({access_token:'expired',expires_in:0}):delegate(url,opts));await signIn(p);assert.equal((await p.call('/api/publish',{handle:'test',scope:'personal',visibility:{publicReceipt:true,leaderboard:true}})).status,401);assert.equal(submits,0);});
test('in-flight publication cannot create a second submission',async t=>{let release,started;const begin=new Promise(r=>started=r);let submits=0;const p=await setup(t,mockAuth(async()=>{submits++;started();await new Promise(r=>release=r);return reply({id:'22222222-2222-2222-2222-222222222222',rank:1});}));await signIn(p);const body={handle:'test',scope:'personal',visibility:{publicReceipt:false,leaderboard:true}},first=p.call('/api/publish',body);await begin;assert.equal((await p.call('/api/publish',body)).status,409);release();assert.equal((await first).status,200);assert.equal(submits,1);});

test('guest publishing is consented, survives preview restart, and never exports credentials',async t=>{
 let signups=0,submits=0;const delegate=async(url,opts)=>{
  if(url.endsWith('/api/config'))return reply({supabaseUrl:'https://auth.example',anonKey:'public-key'});
  if(url.endsWith('/auth/v1/signup')){signups++;return reply({access_token:'guest-private-access',refresh_token:'guest-private-refresh',expires_in:3600,user:{id:'guest-owner'}});}
  if(url.includes('/api/mine'))return reply([]);
  if(url.endsWith('/api/submit')){submits++;assert.doesNotMatch(opts.body,/PRIVATE_PROJECT_NAME|PRIVATE_PROMPT|person@example.invalid|SYNTHETIC_SOURCE_CODE/);const p=JSON.parse(opts.body);assert.deepEqual(Object.keys(p.coverage).sort(),['end','start']);assert.equal(p.schemaVersion,3);assert.equal(p.metric,'tokens');return reply({id:'22222222-2222-2222-2222-222222222222',rank:1,participants:1,asOf:'2026-12-10T12:00:00Z',metric:'tokens'});}
  throw new Error('Unexpected request '+url);
 };
 const p=await setup(t,delegate);const body={guest:true,handle:'guest',scope:'personal',metric:'tokens',visibility:{publicReceipt:false,leaderboard:true}};
 assert.equal((await p.call('/api/publish',{...body,visibility:{publicReceipt:false,leaderboard:false}})).status,400);assert.equal(signups,0);
 const r=await p.call('/api/publish',body);assert.equal(r.status,200);assert.equal(signups,1);assert.equal(submits,1);
 const exported=await(await p.call('/api/export',{})).json();assert.ok(!exported.html.includes('guest-private-access'));assert.ok(!exported.html.includes('guest-private-refresh'));
 const other=await startPreview({data:await scanAll({home:p.home,year:2026}),preferences:loadPreferences(p.home,1),choices:choicesFor(1),assets:{},outPath:p.outPath,apiBase:'https://tokenbill.example',fetcher:delegate});t.after(()=>other.close());const state=await(await fetch(other.origin+'/api/auth/status',{headers:{'X-TokenBill-Token':other.token}})).json();assert.equal(state.authenticated,true);assert.equal(signups,1);
});

test('private display name and hidden amount cannot silently publish',async t=>{
 let requests=0;
 const p=await setup(t,()=>{requests++;throw Error('No requests allowed');});
 const choice={guest:true,scope:'personal',visibility:{publicReceipt:true,leaderboard:true}};
 for(const handle of ['',undefined,'invalid name'])assert.equal((await p.call('/api/publish',{...choice,handle})).status,400);
 assert.equal((await p.call('/api/preferences',{name:'Private',avatarId:'neutral',hideMoney:true})).status,200);
 assert.equal(loadPreferences(p.home,1).hideMoney,true);
 for(const html of [await fs.readFile(p.outPath,'utf8'),await (await fetch(p.url)).text()]){
  const prefs=JSON.parse(html.match(/<script id="preferences" type="application\/json">([^<]+)</)[1]);
  assert.equal(prefs.hideMoney,true);
 }
 assert.equal((await p.call('/api/publish',{...choice,handle:'alias'})).status,400);
 assert.equal(requests,0);
});
test('a committed submission remains removable when its receipt URL is unexpected',async t=>{
 for(const url of ['invalid','https://other.example/r/123','https://tokenbill.example/elsewhere']){
  const id='22222222-2222-2222-2222-222222222222';
  const p=await setup(t,mockAuth(()=>reply({id,url})));await signIn(p);
  const result=await p.call('/api/publish',{handle:'alias',scope:'personal',visibility:{publicReceipt:true,leaderboard:false}});
  assert.equal(result.status,200);
  assert.deepEqual(await result.json(),{id,url:null,linkUnavailable:true});
  assert.equal((await p.call('/api/delete',{})).status,200);
 }
});
