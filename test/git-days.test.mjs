import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {scanAll} from '../src/scanner.mjs';
import {gitActivity} from '../src/git.mjs';
import {parseArgs} from '../src/cli-options.mjs';

const credit='Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>';
function fixture(t){
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'tb-git-'));
 t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
 const root=path.join(home,'code','private project');
 fs.mkdirSync(root,{recursive:true});
 const git=(...args)=>execFileSync('git',['-C',root,...args],{env:{...process.env,HOME:home,
  GIT_CONFIG_GLOBAL:path.join(home,'.gitconfig'),GIT_CONFIG_NOSYSTEM:'1'},stdio:'pipe'});
 git('init','-q');
 git('config','--global','user.email','me@example.org');
 git('config','user.name','Developer');
 function commit(day,msg,email='me@example.org'){
  git('commit','--allow-empty','--no-gpg-sign','--author','Developer <'+email+'>',
   '--date',day+'T12:00:00','-m','private text','-m',msg);
 }
 return {home,root,git,commit,year:2025,now:'2025-11-30T23:59:59'};
}
test('Git is opt-in and counts new local dates once without changing the bill',async t=>{
 const f=fixture(t);
 f.commit('2024-12-31',credit);
 f.commit('2025-01-02',credit);
 f.commit('2025-01-03',credit);
 f.commit('2025-01-03','Generated with Claude Code');
 f.commit('2025-01-04','talk about Claude Code');
 f.commit('2025-01-05',credit,'other@example.org');
 f.commit('2025-01-06','Co-authored-by: Claude <wrong@example.org>');
 f.commit('2025-12-01',credit);
 f.git('clone','-q',f.root,f.root+' duplicate');
 fs.mkdirSync(path.join(f.home,'.claude'));
 fs.writeFileSync(path.join(f.home,'.claude','stats-cache.json'),JSON.stringify({dailyActivity:[{date:'2025-01-02'}]}));
 const opts={home:f.home,year:f.year,now:f.now};
 const timestamp=new Date(2025,0,2,12).toISOString();
 fs.mkdirSync(path.join(f.home,'.claude/projects'));
 fs.writeFileSync(path.join(f.home,'.claude/projects/usage.jsonl'),JSON.stringify({
  type:'assistant',timestamp,message:{id:'priced',model:'claude-sonnet-4-5',usage:{input_tokens:1000}}
 }));
 opts.cursorCsv=path.join(f.home,'usage.csv');
 fs.writeFileSync(opts.cursorCsv,'Date,Kind,Model,Input (w/ Cache Write),Input (w/o Cache Write),Cache Read,Output Tokens,Total Tokens,Cost\n'+timestamp+',Included,gpt-5.5,0,100,20,10,130,$999');
 const base=await scanAll(opts);
 assert.equal(base.totals.apiCostUsd,.00381);
 assert.equal(base.sources.length,2);
 assert.equal(base.git,null);
 assert.equal((await scanAll({...opts,git:true,noGit:true})).git,null);
 const {git,...rest}=await scanAll({...opts,git:true});
 assert.deepEqual({...rest,git:null},base);
 assert.deepEqual(git.creditDates,['2025-01-02','2025-01-03']);
 assert.deepEqual(git.addedDates,['2025-01-03']);
 assert.equal(git.totalDays,2);
 assert.equal(git.totalCommits,5);
 assert.doesNotMatch(JSON.stringify(git),/example.org|private|Developer/);
 const extra=await scanAll({...opts,git:true,gitEmails:['other@example.org'],gitRoots:[f.root]});
 assert.deepEqual(extra.git.addedDates,['2025-01-03','2025-01-05']);
});
test('Git handles missing folders and requires consent',async t=>{
 const f=fixture(t);
 const d=await scanAll({home:f.home,year:f.year,git:true,gitRoots:[path.join(f.home,'absent')]});
 assert.equal(d.git.status,'empty');
 assert.equal(d.git.skipped,1);
 assert.throws(()=>parseArgs(['--git-root',f.root]),/Add --git/);
 assert.deepEqual(parseArgs(['--git','--git-root','one','--git-root','two']).gitRoots,['one','two']);
});
test('overlapping devices and tool records collapse to one date',()=>{
 const d=gitActivity({status:'ok',totalCommits:5,creditDates:['2025-01-01','2025-01-02','2025-01-02']},['2025-01-01','2025-01-01']);
 assert.equal(d.totalDays,2);
 assert.deepEqual(d.addedDates,['2025-01-02']);
});
test('a credit on a Cursor activity date adds no day or cost',async t=>{
 const f=fixture(t);
 f.commit('2025-01-03',credit);
 const csv=path.join(f.home,'usage.csv');
 const time=new Date('2025-01-03T00:15:00').toISOString();
 fs.writeFileSync(csv,'Billing Item ID,Event Time,Product,Model,Usage\n'+
  'item,'+time+',cursor,gpt-5.2,"{""prompt-text-tokens"":""100"",""completion-text-tokens"":""50""}"\n');
 const d=await scanAll({home:f.home,year:f.year,git:true,cursorCsv:csv});
 assert.equal(d.git.toolDays,1);
 assert.equal(d.git.totalDays,1);
 assert.deepEqual(d.git.addedDates,[]);
});

test('the commit calendar is deduplicated and requires a separate export choice',async t=>{
 const f=fixture(t);
 f.commit('2025-01-02','private');
 f.commit('2025-01-02','another private change');
 f.commit('2025-02-01','unrelated','other@example.org');
 f.git('clone','-q',f.root,f.root+' duplicate');
 const data=await scanAll({home:f.home,year:f.year,now:f.now,git:true});
 assert.equal(data.git.totalCommits,2);
 assert.equal(data.git.activeRepos,1);
 assert.deepEqual(data.git.dailyCommits,{'2025-01-02':2});
 const {makeSlides}=await import('../src/slides.mjs');
 const slide=prefs=>makeSlides(data,prefs,{},[]).find(s=>s.id==='commits');
 assert.equal(slide({}),undefined);
 const card=slide({shareGit:true});
 assert.match(card.svg,/2 Git commits/);
 assert.doesNotMatch(card.svg,/example.org|private|Developer/);
 assert.equal(slide({shareGit:true,hideMoney:true}),undefined);
});
