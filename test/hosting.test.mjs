import {test} from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';
import {createWebHandler} from '../web/app.mjs';import {createVercelHandler} from '../api/index.mjs';
async function serve(t,handler){const s=http.createServer(handler);await new Promise(r=>s.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>s.close(r)));return 'http://127.0.0.1:'+s.address().port;}
const service={limit:async()=>{},leaderboard:async q=>({metric:q.metric||'api-value',year:Number(q.year),entries:[]})};
test('portable web app serves branded pages and real API route with injection',async t=>{const base=await serve(t,createWebHandler(service,{env:{}}));const root=await fetch(base+'/');assert.equal(root.status,200);assert.ok((await root.text()).includes('TokenBill'));assert.equal((await fetch(base+'/assets/tokenbill-mark.svg')).headers.get('content-type'),'image/svg+xml');const api=await(await fetch(base+'/api/leaderboard?year=2026')).json();assert.equal(api.metric,'api-value');assert.equal(api.year,2026);const health=await(await fetch(base+'/healthz')).json();assert.equal(health.configured,false);assert.equal((await fetch(base+'/.env')).status,404);});
test('Vercel wrapper preserves public route and query filters',async t=>{const base=await serve(t,createVercelHandler(createWebHandler(service,{env:{}})));const r=await fetch(base+'/api/index?__tokenbill_route=%2Fapi%2Fleaderboard&year=2026&metric=tokens');assert.equal(r.status,200);assert.equal((await r.json()).metric,'tokens');assert.equal((await fetch(base+'/api/index?__tokenbill_route=%2F')).status,200);});
test('Vercel wrapper rejects duplicate or malformed route overrides',async t=>{const base=await serve(t,createVercelHandler(createWebHandler(service,{env:{}})));for(const q of ['', '?__tokenbill_route=//evil.test','?__tokenbill_route=/&__tokenbill_route=/api/config','?__tokenbill_route=%2F..%2F.env','?__tokenbill_route=%2F%5Cevil'])assert.ok([400,404].includes((await fetch(base+'/api/index'+q)).status));});
test('Postmodel mount serves its own URLs and preserves API filters',async t=>{
 const base=await serve(t,createWebHandler(service,{env:{}}));
 const html=await (await fetch(base+'/tokenbill')).text();
 assert.match(html,/src="\/tokenbill\/public.mjs"/);
 assert.match(html,/href="\/tokenbill\/manage"/);
 assert.equal((await (await fetch(base+'/tokenbill/api/leaderboard?year=2026')).json()).year,2026);
 assert.equal((await fetch(base+'/tokenbill/.env')).status,404);
});

test('mounted landing page serves a pinned install and hides the unconfigured board',async t=>{
 const base=await serve(t,createWebHandler(service,{env:{}}));
 const html=await (await fetch(base+'/tokenbill')).text();
 const command=html.match(/<code id="install">([^<]+)<\/code>/)[1];
 assert.match(command,/^npm exec --yes --ignore-scripts --package=https:\/\/codeload\.github\.com\/Postmodel-AI\/tokenbill\/tar\.gz\/[a-f0-9]{40} -- tokenbill --year 2026$/);
 const {readFileSync}=await import('node:fs');
 assert.ok(readFileSync('README.md','utf8').includes(command));
 const {existsSync}=await import('node:fs');
 if(existsSync('.git')){
  const {execFileSync}=await import('node:child_process');
  execFileSync(process.execPath,['scripts/check-release.mjs']);
 }
 assert.match(html,/hidden id="board"/);
 for(const [,asset] of html.matchAll(/(?:src|href)="(\/tokenbill\/[^"]+)"/g)){
  assert.equal((await fetch(base+asset)).status,200,asset);
 }
 assert.equal((await (await fetch(base+'/tokenbill/healthz')).json()).configured,false);
});
test('landing page and standalone leaderboard have separate private comparisons',async t=>{
 const base=await serve(t,createWebHandler(service,{env:{}}));
 const html=await (await fetch(base+'/tokenbill')).text();
 assert.doesNotMatch(html,/id="filters"/);
 assert.match(html,/href="\/tokenbill\/leaderboard"/);
 const board=await (await fetch(base+'/tokenbill/leaderboard')).text();
 assert.match(board,/The Usual Suspects/);
 assert.match(board,/Founder spotlight, outside the rankings/);
 assert.match(board,/FOUNDER · UNRANKED/);
 assert.ok(board.indexOf('id="entries"')<board.indexOf('class="founder-note"'));
 assert.match(board,/Founding 100/);
 assert.match(board,/<tbody id="entries"><\/tbody>/);
 const response=await fetch(base+'/tokenbill/api/leaderboard?year=2026&metric=api-value&scope=personal');
 assert.deepEqual((await response.json()).entries,[]);
 assert.doesNotMatch(board,/id="install"/);
 assert.match(await (await fetch(base+'/tokenbill/demo')).text(),/id="sample-dialog"/);
 assert.doesNotMatch(html,/<select\b/);
 assert.equal((board.match(/type="radio"/g)||[]).length,4);
 assert.match(board,/value="api-value" checked/);
 assert.match(board,/hidden id="position"/);
 assert.match(html,/Example only. Nothing due/);
 for(const id of ['api-total','paid','mine']){
  assert.match(id==='mine'?board:html,new RegExp('<input type="number" min="0" step="0.01" id="'+id+'"'));
 }
});
test('visitors see eligibility, source and the actual private command before copying',async t=>{
 const base=await serve(t,createWebHandler(service,{env:{}}));
 const html=await (await fetch(base+'/tokenbill')).text();
 const command=html.match(/<code id="install">([^<]+)<\/code>/)[1];
 const pin=command.match(/tar.gz\/([0-9a-f]{40})/)[1];
 assert.match(html,/<a class="primary" id="get-bill" href="#start">Get my TokenBill<\/a>/);
 assert.match(html,/<button id="sample-open" aria-haspopup="dialog">Try a sample bill/);
 assert.match(html,/Claude\.ai and ChatGPT chats aren’t included/);
 assert.ok(html.indexOf('Claude.ai')<html.indexOf('id="copy-install"'));
 assert.ok(html.includes('github.com/Postmodel-AI/tokenbill/tree/'+pin));
 assert.ok(html.includes('https://postmodel.ai/tokenbill</a>'));
 assert.doesNotMatch(command,/--share|--api /);
 assert.doesNotMatch(html,/<details[^>]*><summary>View command/);
});

test('sample is fixed, fully local to the site, and uses the real slide and tier assets',async t=>{
 const base=await serve(t,createWebHandler(service,{env:{}}));
 const response=await fetch(base+'/tokenbill/demo.json?name=IGNORE_INPUT');
 const deck=await response.json();
 assert.deepEqual(deck.slides.map(s=>s.id),['bill','comparison','menu','activity','peak','relationship','certificate']);
 assert.equal(deck.characters.length,2);
 assert.notEqual(deck.characters[0].svg,deck.characters[1].svg);
 assert.match(deck.slides[0].svg,/7,200/);
 assert.match(deck.slides[1].svg,/6,960/);
 for(const file of ['/demo.mjs','/tiers.mjs',...new Set([...deck.slides,...deck.characters].flatMap(s=>{
  assert.doesNotMatch(s.svg,/IGNORE_INPUT|NaN|undefined|<script|foreignObject|<style/);
  return [...s.svg.matchAll(/href="([^"]+)"/g)].map(m=>{assert.match(m[1],/^\/tokenbill\/assets\//);return m[1].slice(10)});
 }))]){
  const asset=await fetch(base+'/tokenbill'+file);assert.equal(asset.status,200,file);await asset.arrayBuffer();
 }
});

test('certificate star link is opt-in and does not send a referrer',async t=>{
 const base=await serve(t,createWebHandler(service,{env:{}}));
 const html=await (await fetch(base+'/tokenbill/demo')).text();
 const star=html.match(/<a id="sample-star"[^>]+>/)?.[0];
 assert.match(star,/ hidden>/);
 assert.ok(star.includes('href="https://github.com/Postmodel-AI/tokenbill"'));
 assert.ok(star.includes('rel="noopener noreferrer"'));
});

test('mounted configuration carries CAPTCHA to the browser and rejects missing keys',async t=>{
 const original=globalThis.fetch,previous=process.env.TOKENBILL_BOARD_CONFIG;
 t.after(()=>{globalThis.fetch=original;if(previous===undefined)delete process.env.TOKENBILL_BOARD_CONFIG;else process.env.TOKENBILL_BOARD_CONFIG=previous;});
 globalThis.fetch=async url=>{
  assert.equal(url,'https://test.supabase.co/rest/v1/rpc/tokenbill_gateway');
  return new Response('true');
 };
 for(const key of ['site-key','']){
  process.env.TOKENBILL_BOARD_CONFIG=JSON.stringify({url:'https://test.supabase.co',publicKey:'test',gateway:'private-gateway',rateKey:'private-rate',captchaRequired:true,captchaSiteKey:key});
  const base=await serve(t,createVercelHandler());
  const r=await original(base+'/api/index?__tokenbill_route=/api/config');
  assert.equal(r.status,key?200:503);
  const c=await r.json();assert.doesNotMatch(JSON.stringify(c),/private-/);
  if(key){assert.equal(c.captchaRequired,true);assert.equal(c.captchaSiteKey,key);}
 }
});

test('the public landing page explains permissions and shares the tier explorer',async t=>{
 const base=await serve(t,createWebHandler(service,{env:{}}));
 const html=await (await fetch(base+'/tokenbill')).text();
 for(const target of ['ticket','reprint','tiers','roast','trust-title','copy-url'])
   assert.equal(html.split('id="'+target+'"').length,2);
 assert.match(html,/runs with your permissions/);
 assert.match(html,/sends no prompts or logs/);
 assert.match(html,/Joining the leaderboard sends/);
});
