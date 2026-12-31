import os from 'node:os';

const values = {
  '--history-writes': 'historyWrites',
  '--git-root': 'gitRoots',
  '--git-email': 'gitEmails',
  '--plan': 'plans',
  '--claude-dir': 'claudeDirs',
  '--codex-dir': 'codexDirs',
  '--cursor-csv': 'cursorCsv',
  '--usage-jsonl': 'usageJsonl',
  '--include-home': 'includeHome',
  '--codex-archive': 'codexArchive',
  '--year': 'year',
  '--subs': 'subs',
  '--months': 'months',
  '--out': 'out',
  '--avatar': 'avatarId',
  '--name': 'name',
  '--api': 'apiBase',
  '--ssh': 'ssh',
};
const flags = {
  '--rates': 'rates',
  '--historical': 'historical',
  '--by-account': 'byAccount',
  '--by-model': 'byModel',
  '--verify': 'verify',
  '--dry-run': 'dryRun',
  '--json': 'json',
  '--git': 'git',
  '--no-git': 'noGit',
  '--no-open': 'noOpen',
  '--no-browser': 'noBrowser',
  '--share': 'share',
  '--version': 'version',
  '--help': 'help',
  '-h': 'help',
};
const repeatable = new Set(['gitRoots', 'gitEmails', 'plans', 'claudeDirs', 'codexDirs']);

export function parseArgs(argv, now = new Date()) {
  const opts = {
    year: now.getFullYear() - (now.getMonth() === 0 && now.getDate() <= 14 ? 1 : 0),
    home: os.homedir(),
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (Object.hasOwn(flags, arg)) {
      opts[flags[arg]] = true;
      continue;
    }
    if (!Object.hasOwn(values, arg)) throw Error('Unknown option: ' + arg);
    const key = values[arg],
      value = argv[++i];
    if (!value || value.startsWith('--')) throw Error('Missing value for ' + arg);
    if (repeatable.has(key)) (opts[key] ??= []).push(value);
    else if (key === 'includeHome' && opts.includeHome) (opts.moreHomes ??= []).push(value);
    else opts[key] = value;
  }
  if ((opts.gitRoots || opts.gitEmails) && !opts.git)
    throw Error('Add --git to scan local commits.');
  if (opts.months != null && opts.subs == null) throw Error('--months requires --subs');
  if (opts.json && opts.share) throw Error('--json cannot publish; use the local preview');
  if (opts.historyWrites && !['5m', '1h'].includes(opts.historyWrites))
    throw Error('Use --history-writes 5m or 1h');
  if (opts.historyWrites) opts.historical = true;
  return opts;
}
