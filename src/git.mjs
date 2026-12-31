import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {localDay} from './activity.mjs';

export const gitRoots = ['code','projects','Developer','dev','src','repos','workspace','Documents','Desktop','CascadeProjects'];
const skip = new Set(['node_modules','vendor','dist','build','target','venv','Pods','__pycache__']);
const credit = [
  '--extended-regexp','--regexp-ignore-case',
  '--grep=^Co-authored-by:[[:space:]]+Claude([[:space:]]+[^<>]*)?[[:space:]]*<noreply@anthropic[.]com>[[:space:]]*$',
  '--grep=^Co-authored-by:[[:space:]]+Claude([[:space:]]+Code)?[[:space:]]*<claude@anthropic[.]com>[[:space:]]*$',
  '--grep=^(🤖[[:space:]]+)?Generated with (Claude Code|\\[Claude Code\\]\\(https://claude[.]ai/code\\))[[:space:]]*$'
];

// Git matches the credit locally. Never collect commit messages, files or diffs.
export function scanGitCommits(year, home, options = {}) {
  const now = +new Date(options.now ?? Date.now());
  const env = {...process.env, HOME:home, GIT_TERMINAL_PROMPT:'0', GIT_ALLOW_PROTOCOL:'',
    GIT_NO_LAZY_FETCH:'1', GIT_OPTIONAL_LOCKS:'0', GIT_NO_REPLACE_OBJECTS:'1'};
  for (const key of ['GIT_DIR','GIT_WORK_TREE','GIT_COMMON_DIR','GIT_INDEX_FILE','GIT_OBJECT_DIRECTORY',
    'GIT_ALTERNATE_OBJECT_DIRECTORIES','GIT_CONFIG_PARAMETERS','GIT_CONFIG_COUNT']) delete env[key];
  const git = (cwd,...args) => execFileSync('git',['--no-pager','-c','core.fsmonitor=false',
    '-c','log.showSignature=false','-c','log.showNotes=false',...args],{
    cwd,env,encoding:'utf8',timeout:8000,killSignal:'SIGKILL',maxBuffer:25*1024*1024,
    stdio:['ignore','pipe','ignore']
  });
  const result = {totalCommits:0,activeRepos:0,lateNightCommits:0,longestStreak:0,peakDay:null,
    byHour:Array(24).fill(0),creditDates:[],checked:0,skipped:0,status:'ok'};
  const emails = new Set((options.gitEmails || []).map(s=>s.trim().toLowerCase()).filter(Boolean));
  try {
    const email = git(home,'config','--global','--get','user.email').trim().toLowerCase();
    if (email) emails.add(email);
  } catch (error) {
    if (error.code==='ENOENT') return {...result,status:'unavailable'};
  }
  if (!emails.size) return {...result,status:'identity'};
  const repos = new Set();
  const visited = new Set();
  function walk(dir,depth) {
    let entries;
    try {
      if (!fs.lstatSync(dir).isDirectory()) return;
      const real = fs.realpathSync(dir);
      if (visited.has(real)) return;
      visited.add(real);
      entries = fs.readdirSync(dir,{withFileTypes:true});
    } catch (error) {
      if (error.code!=='ENOENT' || options.gitRoots?.length) result.skipped++;
      return;
    }
    const names = new Set(entries.map(e=>e.name));
    if (names.has('HEAD') && names.has('objects') && names.has('refs')) {
      repos.add(dir);
      return;
    }
    if (entries.some(e=>e.name==='.git' && !e.isSymbolicLink())) {
      repos.add(dir);
      return;
    }
    if (depth>=4) return;
    for (const e of entries) {
      if (e.isDirectory() && !e.name.startsWith('.') && !skip.has(e.name)) walk(path.join(dir,e.name),depth+1);
    }
  }
  const roots = options.gitRoots?.length ? options.gitRoots : gitRoots.map(r=>path.join(home,r));
  for (const root of roots) walk(path.resolve(root),0);

  const seen = new Set(), common = new Set(), credited = new Set(), byDay = new Map();
  const args = ['log','--all','--no-merges','--no-notes','--no-show-signature','--no-patch',
    '--no-decorate','--no-color','--no-ext-diff'];
  for (const repo of repos) {
    try {
      const dir = fs.realpathSync(path.resolve(repo,git(repo,'rev-parse','--git-common-dir').trim()));
      if (common.has(dir)) continue;
      const rows = git(repo,...args,'--format=%H%x00%ae%x00%at').split('\n');
      const own = new Map();
      for (const line of rows) {
        const [sha,email,seconds] = line.split('\0');
        if (!email || seen.has(sha) || !emails.has(email.toLowerCase())) continue;
        const date = new Date(Number(seconds)*1000);
        if (date.getFullYear()===year && date.getTime()<=now) own.set(sha,date);
      }
      const matches = own.size ? new Set(git(repo,...args,...credit,'--format=%H').split('\n')) : new Set();
      common.add(dir);
      result.checked++;
      if (own.size) result.activeRepos++;
      for (const [sha,date] of own) {
        seen.add(sha);
        const day = localDay(date), hour = date.getHours();
        if (matches.has(sha)) credited.add(day);
        byDay.set(day,(byDay.get(day)||0)+1);
        result.byHour[hour]++;
        if (hour<5) result.lateNightCommits++;
      }
    } catch { result.skipped++; }
  }
  if (!result.checked) result.status='empty';
  result.totalCommits=seen.size;
  result.dailyCommits=Object.fromEntries(byDay);
  result.creditDates=[...credited].sort();
  let prev, streak=0;
  for (const day of [...byDay.keys()].sort()) {
    const commits=byDay.get(day);
    if (commits>(result.peakDay?.commits||0)) result.peakDay={day,commits};
    streak=Date.parse(day)-prev===86400000 ? streak+1 : 1;
    prev=Date.parse(day);
    result.longestStreak=Math.max(result.longestStreak,streak);
  }
  return result;
}

export function gitActivity(git, dates) {
  const known = new Set(dates);
  const creditDates = [...new Set(git.creditDates)].sort();
  const addedDates = creditDates.filter(day=>!known.has(day));
  const totalDays = known.size+addedDates.length;
  const count = n=>n+(n===1?' day':' days');
  const message = {
    identity:'Set your Git email or add --git-email with the address you used for commits.',
    unavailable:'Git is unavailable. Install Git to check local commits.',
    empty:'No readable repositories found. Try --git-root with your project folder.'
  }[git.status] || (git.totalCommits===0 ? 'No commits matched your Git email this year.' :
    !creditDates.length ? 'No Claude credits found in your commits.' :
    count(known.size)+' from your tools. Git added '+count(addedDates.length)+' from commits crediting Claude.');
  const skipped = git.skipped ? ' Skipped '+git.skipped+(git.skipped===1?' location.':' locations.') : '';
  return {...git,creditDates,addedDates,totalDays,toolDays:known.size,
    summary:message+skipped+' Git never changes your bill or rank.'};
}
