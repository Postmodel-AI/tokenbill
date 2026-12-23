import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createIdentity} from '../src/identity.mjs';
const config={supabaseUrl:'https://test.supabase.co',anonKey:'public-key'};
const reply=body=>new Response(JSON.stringify(body),{status:200});
test('guest identity is lazy, persists across runs, and never crosses destinations',async t=>{
 const home=await fs.mkdtemp(path.join(os.tmpdir(),'tokenbill-identity-'));t.after(()=>fs.rm(home,{recursive:true,force:true}));let signups=0;
 const fetcher=async url=>{assert.ok(url.startsWith(config.supabaseUrl));signups++;return reply({access_token:'access',refresh_token:'private-refresh',expires_in:3600,user:{id:'guest'}});};
 const make=service=>createIdentity({home,service,getConfig:async()=>config,fetcher});
 const first=make('https://tokenbill.example');assert.equal(signups,0);assert.equal(await first.current(),null);await first.guest();assert.equal(signups,1);
 assert.equal((await make('https://tokenbill.example').current()).accessToken,'access');assert.equal(signups,1);
 assert.equal(await make('https://other.example').current(),null);
 const dir=path.join(home,'.config/tokenbill/auth');for(const file of await fs.readdir(dir)){
  const st=await fs.stat(path.join(dir,file));assert(st.isFile());
  if(process.platform!=='win32')assert.equal(st.mode&0o777,0o600);
 }
});
test('an expired stored identity refreshes without silently creating another guest',async t=>{
 const home=await fs.mkdtemp(path.join(os.tmpdir(),'tokenbill-identity-'));t.after(()=>fs.rm(home,{recursive:true,force:true}));let now=1000,signups=0,refreshes=0;
 const identity=createIdentity({home,service:'https://tokenbill.example',getConfig:async()=>config,now:()=>now,fetcher:async url=>{if(url.includes('grant_type'))refreshes++;else signups++;return reply({access_token:'access-'+refreshes,refresh_token:'refresh-'+refreshes,expires_in:60,user:{id:'guest'}});}});
 await identity.guest();now=100000;assert.equal((await identity.current()).accessToken,'access-1');assert.equal(signups,1);assert.equal(refreshes,1);
});

test('provider refresh cannot replace the saved guest owner',async t=>{
 const home=await fs.mkdtemp(path.join(os.tmpdir(),'tokenbill-identity-'));t.after(()=>fs.rm(home,{recursive:true,force:true}));let now=1000;
 const identity=createIdentity({home,service:'https://tokenbill.example',getConfig:async()=>config,now:()=>now,fetcher:async url=>reply({access_token:'access',refresh_token:'refresh',expires_in:60,user:{id:url.includes('grant_type')?'attacker':'owner'}})});
 await identity.guest();now=100000;await assert.rejects(identity.current(),/could not be renewed/);
 const dir=path.join(home,'.config/tokenbill/auth'),files=(await fs.readdir(dir)).filter(f=>f.endsWith('.json'));assert.equal(JSON.parse(await fs.readFile(path.join(dir,files[0]),'utf8')).userId,'owner');
});
test('auth storage rejects symlinked configuration directories',async t=>{
 const home=await fs.mkdtemp(path.join(os.tmpdir(),'tokenbill-identity-')),other=await fs.mkdtemp(path.join(os.tmpdir(),'tokenbill-other-'));t.after(()=>Promise.all([fs.rm(home,{recursive:true,force:true}),fs.rm(other,{recursive:true,force:true})]));await fs.symlink(other,path.join(home,'.config'));
 const identity=createIdentity({home,service:'https://tokenbill.example',getConfig:async()=>config,fetcher:()=>{throw new Error('No network expected');}});await assert.rejects(identity.guest(),/symlink/);
});

test('used or expired guest challenge can be retried without saving a partial identity',async t=>{
 const home=await fs.mkdtemp(path.join(os.tmpdir(),'tokenbill-identity-'));t.after(()=>fs.rm(home,{recursive:true,force:true}));let calls=0;
 const identity=createIdentity({home,service:'https://tokenbill.example',getConfig:async()=>({...config,captchaRequired:true}),fetcher:async()=>{calls++;return new Response(JSON.stringify({message:'captcha expired'}),{status:400});}});
 await assert.rejects(identity.guest(),/verification challenge/);assert.equal(calls,0);
 await assert.rejects(identity.guest('expired-challenge'),/fresh browser verification challenge/);assert.equal(await identity.current(),null);assert.equal(calls,1);
});
