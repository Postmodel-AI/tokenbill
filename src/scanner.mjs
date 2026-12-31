import { activityTracker, localDay } from './activity.mjs';
import { estimateHistory } from './history.mjs';
import { accountLedger } from './claude-accounts.mjs';
import { planTotals } from './subscriptions.mjs';
import { labels, toolFolders, scanTools } from './tools.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { pipeline } from 'node:stream/promises';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { createHash } from 'node:crypto';
import {
  CATEGORIES,
  canonicalModel,
  contextBand,
  getRate,
  priceTokens,
  PRICING_VERSION,
  validateUsage,
} from './rates.mjs';
import { getTier } from './tiers.mjs';
import { scanGitCommits, gitActivity } from './git.mjs';

const emptyUsage = () => Object.fromEntries(CATEGORIES.map((k) => [k, 0]));
const round = (n) => Math.round((n + Number.EPSILON) * 1e10) / 1e10;
function filesIn(root) {
  if (!fs.lstatSync(root, { throwIfNoEntry: false })?.isDirectory()) return [];
  const files = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const file = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...filesIn(file));
    else if (entry.isFile() && /\.jsonl(?:\.(?:zst|gz))?$/.test(entry.name)) files.push(file);
  }
  return files.sort();
}
// Inspect only profile names and known history subdirectories. Never follow
// sibling symlinks or include account/profile names in exported metadata.
function profiles(base, includeLinks = false) {
  const result = [];
  if (!fs.existsSync(base)) return result;
  for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
    const match = /^\.(claude|codex)(?:[-_.][a-z0-9][a-z0-9._-]*)?$/i.exec(entry.name);
    if (match && (entry.isDirectory() || (includeLinks && entry.isSymbolicLink())))
      result.push({ provider: match[1].toLowerCase(), dir: entry.name });
  }
  return result;
}
const hasSummary = (base) =>
  ['history.jsonl', 'stats-cache.json'].some((file) =>
    fs.lstatSync(path.join(base, file), { throwIfNoEntry: false })?.isFile(),
  );
function sessionFolders(home, includeHome, options) {
  function folders(base, label) {
    const found = profiles(base, true),
      result = [];
    for (const provider of ['claude', 'codex']) {
      const names = found
        .filter((p) => p.provider === provider)
        .map((p) => p.dir)
        .sort();
      if (!names.includes('.' + provider)) names.unshift('.' + provider);
      for (const [i, name] of names.entries()) {
        const root = path.join(base, name);
        if (fs.lstatSync(root, { throwIfNoEntry: false })?.isSymbolicLink()) {
          const notice =
            labels[provider] +
            ' profile is a symlink. Skipped. Use --' +
            provider +
            '-dir with the real profile folder.';
          result.push({ root: label + notice, provider, files: [], notice });
          continue;
        }
        const prefix = ['.claude', '.codex', '.claude-api', '.claude_api'].includes(name)
          ? name
          : labels[provider] + ' profile ' + (i + 1);
        for (const dir of provider === 'claude'
          ? ['projects']
          : ['sessions', 'archived_sessions']) {
          const files = filesIn(path.join(root, dir));
          if (files.length || name === '.' + provider)
            result.push({ root: label + prefix + '/' + dir, provider, files });
        }
      }
    }
    return result;
  }
  const local = [...folders(home, '~/'), ...toolFolders(home, '~/', options)];
  const homes = [includeHome, ...(options.moreHomes || [])].filter(Boolean);
  for (const [i, base] of homes.entries()) {
    const label = i === 0 ? 'Second computer / ' : 'Additional home ' + (i + 2) + ' / ';
    const extra = [
      ...folders(path.resolve(base), label),
      ...toolFolders(path.resolve(base), label),
    ];
    if (
      !extra.some((s) => s.files.length) &&
      !profiles(base).some((p) => p.provider === 'claude' && hasSummary(path.join(base, p.dir)))
    )
      throw Error(
        'No supported sessions in the second home. Choose the home folder containing supported tool histories.',
      );
    local.push(...extra);
  }
  for (const provider of ['claude', 'codex']) {
    const dirs = provider === 'claude' ? options.claudeDirs : options.codexDirs;
    const env = provider === 'claude' ? process.env.CLAUDE_CONFIG_DIR : process.env.CODEX_HOME;
    const automatic = home === os.homedir() && env ? [env] : [];
    for (const [i, base] of [...(dirs || []), ...automatic].entries()) {
      const roots = provider === 'claude' ? ['projects'] : ['sessions', 'archived_sessions'];
      const files = roots.flatMap((dir) => filesIn(path.resolve(base, dir)));
      if (
        !files.length &&
        i < (dirs?.length || 0) &&
        !(
          provider === 'claude' &&
          (fs.existsSync(path.join(base, 'history.jsonl')) ||
            fs.existsSync(path.join(base, 'stats-cache.json')))
        )
      )
        throw Error('No supported sessions in the selected ' + labels[provider] + ' profile.');
      if (files.length)
        local.push({ provider, root: labels[provider] + ' profile ' + (i + 1), files });
    }
  }
  return local;
}
function claudeProfiles(options) {
  const profileRoots = [
    options.home || os.homedir(),
    options.includeHome,
    ...(options.moreHomes || []),
  ]
    .filter(Boolean)
    .flatMap((base) =>
      profiles(base)
        .filter((p) => p.provider === 'claude')
        .map((p) => path.join(base, p.dir)),
    );
  profileRoots.push(...(options.claudeDirs || []));
  if ((options.home || os.homedir()) === os.homedir() && process.env.CLAUDE_CONFIG_DIR)
    profileRoots.push(process.env.CLAUDE_CONFIG_DIR);
  return [...new Set(profileRoots.map((base) => path.resolve(base)))];
}
// Directory metadata only. Never return individual session names or absolute paths.
export function inspectSources(options) {
  const { home, codexArchive, includeHome } = options;
  const sources = sessionFolders(home, includeHome, options).map(({ root, files }) => ({
    root,
    files: files.length,
  }));
  if (codexArchive) {
    const archive = path.resolve(codexArchive);
    if (!fs.statSync(archive).isDirectory())
      throw Error('Choose a Codex session archive directory');
    sources.push({ root: 'Your Codex archive', files: filesIn(archive).length });
  }
  for (const filename of ['history.jsonl', 'stats-cache.json']) {
    const count = claudeProfiles(options).filter((dir) => {
      const file = path.join(dir, filename);
      return fs.existsSync(file) && fs.lstatSync(file).isFile();
    }).length;
    if (count) sources.push({ root: 'Claude profiles / ' + filename, files: count });
  }
  return { sources };
}
async function* records(file, onError, withOwners, history = false) {
  const gzip = file.endsWith('.gz'),
    compressed = gzip || file.endsWith('.zst');
  if (compressed && !gzip && !zlib.createZstdDecompress) {
    onError('unsupportedCompression');
    return;
  }
  const input = fs.createReadStream(file);
  const stream = gzip ? zlib.createGunzip() : compressed ? zlib.createZstdDecompress() : input;
  let failed = false;
  const pipe = compressed
    ? pipeline(input, stream).catch(() => {
        failed = true;
      })
    : null;
  const lines = readline.createInterface({
    input: stream.setEncoding('utf8'),
    crlfDelay: Infinity,
  });
  try {
    for await (const line of lines) {
      if (
        !history &&
        !line.includes('"user_message"') &&
        !line.includes('"user"') &&
        !(withOwners && line.includes('"session-owner"')) &&
        !line.includes('"usage"') &&
        !line.includes('"token_count"') &&
        !line.includes('"turn_context"') &&
        !line.includes('"session_meta"')
      )
        continue;
      if (line.length > 16 * 1024 * 1024) {
        onError('oversizedLines');
        continue;
      }
      try {
        yield JSON.parse(line);
      } catch {
        onError('malformedLines');
      }
    }
  } catch {
    failed = true;
  } finally {
    lines.close();
    stream.destroy();
    input.destroy();
    await pipe;
    if (failed) onError('unreadableFiles');
  }
}
function dayOf(timestamp) {
  if (typeof timestamp !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(timestamp)) return null;
  const t = Date.parse(timestamp);
  return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null;
}
function claudeUsage(raw) {
  const detailed = raw.cache_creation,
    short = detailed?.ephemeral_5m_input_tokens ?? 0,
    long = detailed?.ephemeral_1h_input_tokens ?? 0;
  const write = raw.cache_creation_input_tokens ?? short + long;
  const valid = !!detailed && short + long === write;
  return {
    usage: validateUsage({
      inputTokens: raw.input_tokens ?? 0,
      outputTokens: raw.output_tokens ?? 0,
      cacheReadTokens: raw.cache_read_input_tokens ?? 0,
      cacheWriteTokens: valid ? short : write,
      cacheWriteLongTokens: valid ? long : 0,
    }),
    durationKnown: write === 0 || valid,
  };
}
function codexUsage(raw) {
  const input = raw.input_tokens || 0,
    cached = raw.cached_input_tokens || 0,
    write = raw.cache_write_input_tokens || 0;
  if (cached + write > input) throw new Error('Cached input exceeds total input');
  return validateUsage({
    inputTokens: input - cached - write,
    cacheReadTokens: cached,
    cacheWriteTokens: write,
    outputTokens: raw.output_tokens || 0,
  });
}
const fingerprint = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex');

export async function scanAll(options = {}) {
  const home = options.home || os.homedir(),
    year = Number(options.year ?? new Date().getFullYear());
  if (!Number.isInteger(year) || year < 2020 || year > new Date().getFullYear())
    throw new Error('Select a year from 2020 through the current year');
  const cutoff = (options.now ? new Date(options.now) : new Date()).toISOString().slice(0, 10);
  const planSummary = planTotals(options.plans, year, cutoff);
  if (planSummary && (options.subs != null || options.months != null))
    throw Error('Choose --plan or --subs, not both.');
  const now = +new Date(options.now ?? Date.now());
  const activity = activityTracker(year, now);
  const ledger = options.byAccount ? accountLedger() : null;
  const warnings = new Set(),
    entries = [],
    claude = new Map(),
    codex = new Map(),
    native = new Map(),
    metadata = new Map(),
    forks = new Set(),
    turnModels = new Map();
  let incomplete = false,
    recoveredModelRecords = 0,
    legacyPrefixRecords = 0;
  const warn = (m, blocks = true) => {
    warnings.add(m);
    if (blocks) incomplete = true;
  };
  const recordIssues = {
    malformedLines: 0,
    oversizedLines: 0,
    unreadableFiles: 0,
    invalidUsageRecords: 0,
  };
  const corrupt = (reason = 'invalidUsageRecords') => {
    if (reason === 'unsupportedCompression') {
      recordIssues.unreadableFiles++;
      warn(
        'Compressed session files require Node.js with Zstandard support. Use Node.js 24 or newer to include them.',
      );
      return;
    }
    recordIssues[reason]++;
    warn('Some usage records could not be read; totals cover readable records only.');
  };
  async function ingest(file, provider) {
    let model = null,
      session = path.basename(file).replace(/\.(gz|zst)$/, ''),
      sessionIdentified = false;
    for await (const row of records(file, corrupt, ledger && provider === 'claude')) {
      if (!row || typeof row !== 'object') continue;
      if (provider === 'claude') {
        if (row?.type === 'user') activity.event(provider, row);
        if (ledger && row.type === 'session-owner') ledger.owner(row);
        if (row.type !== 'assistant' || !row.message?.usage) continue;
        const id = row.message.id || row.requestId;
        if (!id) {
          warn('Claude records without a stable message identifier were excluded.');
          continue;
        }
        const day = dayOf(row.timestamp);
        if (!day) {
          warn('Undated Claude usage was excluded.');
          continue;
        }
        if (!day.startsWith(year + '-') || day > cutoff) continue;
        try {
          const u = claudeUsage(row.message.usage);
          const value = {
            day,
            timestamp: row.timestamp,
            provider: 'claude',
            model: row.message.model,
            usage: u.usage,
            unknownWrites: !u.durationKnown,
            priced: [row.message.service_tier, row.message.usage.service_tier].every(
              (tier) => !tier || tier === 'standard',
            ),
          };
          const key = String(row.requestId || '') + ':' + id,
            old = claude.get(key);
          ledger?.request(key, row.sessionId);
          if (old && old.model !== value.model) {
            warn('Conflicting Claude model metadata was found.');
            continue;
          }
          if (
            old &&
            old.unknownWrites &&
            !value.unknownWrites &&
            value.priced &&
            ['inputTokens', 'outputTokens', 'cacheReadTokens'].every(
              (k) => value.usage[k] >= old.usage[k],
            ) &&
            value.usage.cacheWriteTokens + value.usage.cacheWriteLongTokens >=
              old.usage.cacheWriteTokens + old.usage.cacheWriteLongTokens
          ) {
            claude.set(key, value);
            continue;
          }
          if (old && Object.keys(value.usage).every((k) => value.usage[k] <= old.usage[k]))
            continue;
          if (
            old &&
            (old.model !== value.model ||
              Object.keys(value.usage).some((k) => value.usage[k] < old.usage[k]))
          ) {
            warn('Conflicting Claude snapshots were found; affected report is incomplete.');
            continue;
          }
          claude.set(key, value);
        } catch {
          corrupt();
        }
      } else {
        activity.event(provider, row);
        if (row.type === 'session_meta' && row.payload?.id && !sessionIdentified) {
          sessionIdentified = true;
          session = String(row.payload.id);
          metadata.set(session, row.payload);
          if (row.payload.forked_from_id) forks.add(session);
        }
        if (row.type === 'turn_context') {
          model = row.payload?.model || null;
          if (
            sessionIdentified &&
            typeof row.payload?.turn_id === 'string' &&
            typeof model === 'string' &&
            model
          ) {
            const key = JSON.stringify([session, row.payload.turn_id]),
              set = turnModels.get(key) || new Set();
            set.add(model);
            turnModels.set(key, set);
          }
        }
        const record = row.payload;
        if (record?.response_id && record?.usage && record?.thread_id) {
          if (sessionIdentified && String(record.thread_id) !== session) {
            if (dayOf(row.timestamp)?.startsWith(year + '-'))
              warn(
                'Inherited Codex response history was excluded; its original thread records are required.',
              );
            continue;
          }
          try {
            const usage = codexUsage(record.usage),
              day = dayOf(row.timestamp);
            if (!day) throw new Error('Missing native usage timestamp');
            const old = native.get(record.response_id);
            const next = {
              session: String(record.thread_id),
              turnId: typeof record.turn_id === 'string' ? record.turn_id : null,
              timestamp: new Date(row.timestamp).toISOString(),
              day,
              provider: 'codex',
              model: record.model || null,
              usage,
              unknownWrites: true,
              priced: true,
            };
            if (old) {
              if (old.ambiguousModel) next.ambiguousModel = true;
              const same =
                old.session === next.session &&
                JSON.stringify(old.usage) === JSON.stringify(next.usage);
              if (!same) warn('Conflicting response-level usage was found.');
              if (old.model && next.model && old.model !== next.model) {
                warn('Conflicting response-level model metadata was found.');
                old.ambiguousModel = true;
                next.ambiguousModel = true;
              }
              if (old.turnId && next.turnId && old.turnId !== next.turnId) {
                warn('Conflicting response-level turn metadata was found.');
                old.ambiguousModel = true;
                next.ambiguousModel = true;
              }
              if (same) {
                next.model = old.model || next.model;
                old.model = next.model;
                next.turnId = old.turnId || next.turnId;
                old.turnId = next.turnId;
              }
            }
            if (!old || Date.parse(next.timestamp) < Date.parse(old.timestamp))
              native.set(record.response_id, next);
          } catch {
            corrupt();
          }
          continue;
        }
        if (row.payload?.type !== 'token_count') continue;
        const raw = row.payload?.info?.total_token_usage;
        if (!raw) continue;
        try {
          const usage = codexUsage(raw),
            day = dayOf(row.timestamp);
          if (!day) throw new Error('Missing timestamp');
          const key =
              session +
              ':' +
              fingerprint({ timestamp: new Date(row.timestamp).toISOString(), usage }),
            old = codex.get(key);
          if (old && old.model !== model) warn('Conflicting Codex model metadata was found.');
          codex.set(key, {
            session,
            timestamp: new Date(row.timestamp).toISOString(),
            day,
            provider: 'codex',
            model,
            usage,
            last: row.payload.info.last_token_usage,
            unknownWrites: true,
            priced: true,
          });
        } catch {
          corrupt();
        }
      }
    }
  }
  const folders = sessionFolders(home, options.includeHome, options);
  for (const { notice } of folders) if (notice) warn(notice, false);
  const byTool = (provider) => [
    ...new Set(folders.filter((f) => f.provider === provider).flatMap((f) => f.files)),
  ];
  const claudeFiles = byTool('claude');
  options.onProgress?.({ provider: 'claude', files: claudeFiles.length });
  for (const f of claudeFiles) await ingest(f, 'claude');
  // Include preceding years so the first selected-year event has a cumulative baseline.
  const codexFiles = byTool('codex');
  if (options.codexArchive) {
    const archive = path.resolve(options.codexArchive);
    if (!fs.statSync(archive).isDirectory())
      throw Error('Choose a Codex session archive directory');
    const extra = filesIn(archive);
    if (!extra.length) throw Error('No JSONL files in the Codex archive');
    codexFiles.push(...extra);
  }
  options.onProgress?.({ provider: 'codex', files: codexFiles.length });
  for (const f of codexFiles) await ingest(f, 'codex');
  for (const entry of native.values()) {
    if (entry.ambiguousModel) {
      entry.model = null;
      continue;
    }
    if (!entry.model && entry.turnId) {
      const candidates = turnModels.get(JSON.stringify([entry.session, entry.turnId]));
      if (candidates?.size === 1) {
        entry.model = [...candidates][0];
        if (entry.day.startsWith(year + '-') && entry.day <= cutoff) recoveredModelRecords++;
      }
    }
  }
  for (const [key, entry] of claude) {
    if (ledger) entry.accountKey = key;
    entries.push(entry);
  }
  for (const entry of native.values())
    if (entry.day.startsWith(year + '-') && entry.day <= cutoff) entries.push(entry);
  const previous = new Map(),
    nativeSessions = new Set([...native.values()].map((e) => e.session));
  const nativeCoverage = new Map();
  const nativeBySession = new Map(),
    legacyBySession = new Map();
  for (const e of native.values()) {
    const a = nativeBySession.get(e.session) || [];
    a.push(e);
    nativeBySession.set(e.session, a);
  }
  for (const e of codex.values()) {
    const a = legacyBySession.get(e.session) || [];
    a.push(e);
    legacyBySession.set(e.session, a);
  }
  for (const session of nativeSessions) {
    const records = nativeBySession
        .get(session)
        .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp)),
      legacy = (legacyBySession.get(session) || []).sort(
        (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp),
      );
    const first = Date.parse(records[0].timestamp),
      prefix = legacy.filter((e) => Date.parse(e.timestamp) < first).at(-1),
      totals = prefix ? { ...prefix.usage } : emptyUsage();
    let index = 0,
      matched = false,
      lastMatched = !legacy.length;
    for (const checkpoint of legacy) {
      if (Date.parse(checkpoint.timestamp) < first) continue;
      while (
        index < records.length &&
        Date.parse(records[index].timestamp) <= Date.parse(checkpoint.timestamp)
      ) {
        for (const k of CATEGORIES) totals[k] += records[index].usage[k];
        index++;
      }
      lastMatched =
        !forks.has(session) && CATEGORIES.every((k) => totals[k] === checkpoint.usage[k]);
      matched = matched || lastMatched;
    }
    nativeCoverage.set(session, {
      reconciled: lastMatched,
      first,
      includePrefix: !!prefix && matched,
    });
  }
  for (const event of [...codex.values()].sort(
    (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp),
  )) {
    if (nativeSessions.has(event.session)) {
      const coverage = nativeCoverage.get(event.session);
      if (!coverage.reconciled && event.day.startsWith(year + '-'))
        warn(
          'Mixed native and legacy Codex history has an unreconciled gap; only reconciled prefix and response-level records were included.',
        );
      if (!coverage.includePrefix || Date.parse(event.timestamp) >= coverage.first) continue;
    }
    if (forks.has(event.session)) {
      if (event.day.startsWith(year + '-'))
        warn('Inherited Codex fork counters were excluded to prevent replay inflation.');
      continue;
    }
    const prev = previous.get(event.session) || emptyUsage(),
      totalInput = (u) => u.inputTokens + u.cacheReadTokens + u.cacheWriteTokens;
    if (!previous.has(event.session) && event.day.startsWith(year + '-')) {
      const created = dayOf(metadata.get(event.session)?.timestamp);
      if (!created || !created.startsWith(year + '-')) {
        previous.set(event.session, event.usage);
        warn(
          'A Codex session has no dated starting baseline; its first cumulative record was excluded.',
        );
        continue;
      }
    }
    const inputDelta = totalInput(event.usage) - totalInput(prev),
      cacheDelta = event.usage.cacheReadTokens - prev.cacheReadTokens;
    if (
      inputDelta < 0 ||
      cacheDelta < 0 ||
      cacheDelta > inputDelta ||
      event.usage.outputTokens < prev.outputTokens
    ) {
      if (event.day.startsWith(year + '-'))
        warn('A Codex cumulative counter reset was excluded; this report is incomplete.');
      previous.set(event.session, event.usage);
      continue;
    }
    const writeDelta = event.usage.cacheWriteTokens - prev.cacheWriteTokens;
    if (writeDelta < 0 || cacheDelta + writeDelta > inputDelta) {
      previous.set(event.session, event.usage);
      warn('Invalid Codex cache counters were excluded.');
      continue;
    }
    const u = validateUsage({
      inputTokens: inputDelta - cacheDelta - writeDelta,
      cacheReadTokens: cacheDelta,
      cacheWriteTokens: writeDelta,
      outputTokens: event.usage.outputTokens - prev.outputTokens,
    });
    previous.set(event.session, event.usage);
    if (!event.day.startsWith(year + '-') || event.day > cutoff || !Object.values(u).some(Boolean))
      continue;
    let priced = event.priced;
    if (event.last) {
      try {
        const last = codexUsage(event.last);
        if (CATEGORIES.some((k) => last[k] !== u[k])) priced = false;
      } catch {
        priced = false;
      }
    } else if (contextBand(event.model, u) === 'long') priced = false;
    entries.push({ ...event, usage: u, priced });
    if (nativeSessions.has(event.session)) legacyPrefixRecords++;
  }
  if (options.ssh) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_.@-]{0,200}$/.test(options.ssh))
      throw new Error('Invalid SSH host');
    warn(
      'SSH cache merging is disabled: dated request records are required to avoid double counting.',
    );
  }
  for (const row of await scanTools(folders, {
    year,
    cutoff,
    warn,
    onProgress: options.onProgress,
  }))
    entries.push(row);
  const activityDays = new Set(),
    historySummaries = [],
    historyDays = new Set();
  const profileRoots = claudeProfiles(options);
  for (const base of new Set(profileRoots)) {
    const history = path.join(base, 'history.jsonl');
    try {
      if (fs.existsSync(history) && fs.lstatSync(history).isFile()) {
        for await (const row of records(
          history,
          () => warn('Some Claude activity dates could not be read.', false),
          false,
          true,
        )) {
          if (typeof row?.timestamp === 'number' && Number.isFinite(+new Date(row.timestamp))) {
            activity.mark('claude', row.timestamp, true);
            const day = new Date(row.timestamp).toISOString().slice(0, 10);
            if (day.startsWith(year + '-') && day <= cutoff) historyDays.add(day);
          }
        }
      }
    } catch {
      warn('A Claude activity file was unavailable.', false);
    }
    const file = path.join(base, 'stats-cache.json');
    if (!fs.existsSync(file)) continue;
    try {
      const st = fs.lstatSync(file);
      if (!st.isFile() || st.size > 16777216) continue;
      const summary = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (options.historical) historySummaries.push(summary);
      for (const r of summary.dailyActivity || []) {
        if (
          typeof r.date === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
          r.date.startsWith(year + '-') &&
          r.date <= cutoff
        )
          activityDays.add(r.date);
      }
    } catch {
      warn(
        'A Claude activity summary could not be checked. Request counters were scanned separately.',
        false,
      );
    }
  }
  // Use a single calendar per summary set. Matching both dates independently
  // would allow one request to silently cover two days of activity.
  const claudeDays = new Set(),
    localDays = new Set();
  for (const entry of claude.values()) {
    claudeDays.add(entry.day);
    localDays.add(localDay(new Date(entry.timestamp)));
  }
  const unmatched = (days) => [...activityDays].filter((day) => !days.has(day)).sort();
  const utcMissing = unmatched(claudeDays),
    localMissing = unmatched(localDays);
  const missingDays = localMissing.length <= utcMissing.length ? localMissing : utcMissing;
  for (const day of missingDays) activity.addDay('claude', day);
  if (missingDays.length)
    warn(
      'Claude summaries show ' +
        missingDays.length +
        ' activity date' +
        (missingDays.length === 1 ? '' : 's') +
        ' without matching requests, starting ' +
        missingDays[0] +
        '. Check older profiles and backups.',
    );
  const present = new Set(entries.map((e) => e.provider));
  if (
    fs.lstatSync(path.join(home, '.claude'), { throwIfNoEntry: false })?.isDirectory() &&
    fs.existsSync(path.join(home, '.claude', 'stats-cache.json')) &&
    !present.has('claude')
  )
    warn('Lifetime Claude cache totals were excluded; dated request logs are required.');
  if (fs.existsSync(path.join(home, '.t3', 'userdata', 'usage-summary-cache-v1.json')))
    warn(
      'T3 summary currency totals were excluded; native request logs are used where available.',
      !present.size,
    );
  if (
    !present.has('cursor') &&
    [home, options.includeHome].some((base) => base && fs.existsSync(path.join(base, '.cursor')))
  )
    warn(
      'Cursor detected but no dated Cursor usage counted. Export a usage CSV and rerun with --cursor-csv <file>.',
      false,
    );
  if (options.usageJsonl)
    warn(
      'Direct API import: check for overlap with coding tools. Imported requests stay out of public rankings.',
    );
  const rows = new Map(),
    allRows = new Map(),
    daily = new Map(),
    models = new Map(),
    sources = new Map();
  let turns = 0,
    unpricedTokens = 0,
    totalTokens = 0;
  const toolDays = new Map();
  const gitEnabled = options.git === true && !options.noGit;
  const otherDates = new Set();
  const tokens = emptyUsage();
  for (const entry of entries) {
    const usage = entry.usage,
      model = canonicalModel(entry.model) || 'unknown',
      band = contextBand(model, usage),
      count = Object.values(usage).reduce((a, b) => a + b, 0);
    if (!count) continue;
    if (entry.provider === 'claude' || entry.provider === 'codex')
      activity.mark(entry.provider, entry.timestamp);
    else {
      const date = new Date(entry.timestamp);
      if (date.getFullYear() === year && date.getTime() <= now) otherDates.add(localDay(date));
    }
    if (!toolDays.has(entry.provider)) toolDays.set(entry.provider, new Set());
    toolDays.get(entry.provider).add(entry.day);
    totalTokens += count;
    if (!Number.isSafeInteger(totalTokens))
      throw new Error('Recorded token total exceeds safe integer');
    turns++;
    for (const k of CATEGORIES) tokens[k] += usage[k];
    // Choose the context band before excluding any tokens. Never guess a
    // model, service tier, duration, or the boundaries of a multi-turn delta.
    const rate = getRate(model),
      rates = band === 'long' ? rate?.long : rate?.rates;
    const billable = { ...usage };
    for (const [i, k] of CATEGORIES.entries()) {
      if (!entry.priced || rates?.[i] == null || (k === 'cacheWriteTokens' && entry.unknownWrites))
        billable[k] = 0;
    }
    const priced = priceTokens(model, billable, band),
      excluded = count - priced.totalTokens;
    const known = excluded === 0,
      key = model + ':' + band;
    if (ledger && entry.accountKey)
      ledger.record(entry.accountKey, entry.day, count, priced.costUsd ?? 0, excluded);
    let all = allRows.get(key);
    if (!all) {
      all = { model, band, ...emptyUsage(), pricingKnown: true };
      allRows.set(key, all);
    }
    for (const k of CATEGORIES) all[k] += usage[k];
    all.pricingKnown = all.pricingKnown && known;
    if (priced.totalTokens) {
      let aggregate = rows.get(key);
      if (!aggregate) {
        aggregate = { model, band, ...emptyUsage() };
        rows.set(key, aggregate);
      }
      for (const k of CATEGORIES) aggregate[k] += billable[k];
    }
    if (excluded) {
      unpricedTokens += excluded;
      warn(
        entry.unknownWrites && entry.priced && rates && excluded === usage.cacheWriteTokens
          ? 'Cache writes without a known duration are excluded. Other supported tokens still count toward the price.'
          : 'Some tokens could not be priced. Check model names, service tiers and usage records.',
        false,
      );
    }
    for (const [map, group, extra] of [
      [daily, entry.day, { day: entry.day }],
      [models, model, { model }],
      [sources, entry.provider, { provider: entry.provider, label: labels[entry.provider] }],
    ]) {
      let v = map.get(group);
      if (!v) {
        v = { ...extra, costUsd: 0, pricedCostUsd: 0, totalTokens: 0, unpricedTokens: 0, turns: 0 };
        map.set(group, v);
      }
      v.pricedCostUsd += priced.costUsd ?? 0;
      v.totalTokens += count;
      v.turns++;
      if (!known) {
        v.unpricedTokens += excluded;
        v.costUsd = null;
      } else if (v.costUsd != null) v.costUsd += priced.costUsd;
    }
  }
  for (const source of sources.values()) {
    const dates = [...toolDays.get(source.provider)].sort();
    Object.assign(source, { firstDay: dates[0], lastDay: dates.at(-1), activeDays: dates.length });
  }
  const aggregates = [...rows.values()].sort((a, b) =>
    (a.model + a.band).localeCompare(b.model + b.band),
  );
  const usageAggregates = [...allRows.values()].sort((a, b) =>
    (a.model + a.band).localeCompare(b.model + b.band),
  );
  const apiCostUsd = round(
    aggregates.reduce((n, r) => n + priceTokens(r.model, r, r.band).costUsd, 0),
  );
  const days = [...daily.values()]
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((d) => ({
      ...d,
      costUsd: d.costUsd == null ? null : round(d.costUsd),
      pricedCostUsd: round(d.pricedCostUsd),
    }));
  const monthly = new Map();
  for (const d of days) {
    const m = d.day.slice(0, 7),
      v = monthly.get(m) || {
        month: m,
        costUsd: 0,
        pricedCostUsd: 0,
        totalTokens: 0,
        unpricedTokens: 0,
      };
    v.pricedCostUsd = round(v.pricedCostUsd + d.pricedCostUsd);
    v.unpricedTokens += d.unpricedTokens;
    v.costUsd = v.costUsd == null || d.costUsd == null ? null : v.costUsd + d.costUsd;
    v.totalTokens += d.totalTokens;
    monthly.set(m, v);
  }
  const allDates = entries.map((e) => e.day).sort(),
    complete = !incomplete && unpricedTokens === 0;
  let subMonthly = null,
    subMonths = null,
    subPaidUsd = planSummary?.total ?? null;
  if (options.subs != null) {
    subMonthly = Number(options.subs);
    subMonths = Number(options.months ?? monthly.size);
    if (
      !Number.isFinite(subMonthly) ||
      subMonthly < 0 ||
      !Number.isInteger(subMonths) ||
      subMonths < 1 ||
      subMonths > 12
    )
      throw new Error('Subscriptions require a non-negative monthly amount and 1–12 months');
    subPaidUsd = round(subMonthly * subMonths);
  }
  const costs = days.map((d) => d.costUsd).sort((a, b) => a - b),
    median =
      complete && costs.length
        ? (costs[Math.floor((costs.length - 1) / 2)] + costs[Math.ceil((costs.length - 1) / 2)]) / 2
        : null;
  const peak = complete
    ? [...days].sort((a, b) => b.costUsd - a.costUsd || a.day.localeCompare(b.day))[0] || null
    : null;
  // A summary date is evidence of activity, never a monthly dollar estimate.
  const calendar = Array.from({ length: 12 }, (_, i) => {
    const month = year + '-' + String(i + 1).padStart(2, '0');
    const requests = days.filter((d) => d.day.startsWith(month)).length;
    const summary = missingDays.filter((d) => d.startsWith(month)).length;
    const history = [...historyDays].some((d) => d.startsWith(month) && !claudeDays.has(d));
    const state =
      month > cutoff.slice(0, 7)
        ? 'future'
        : requests
          ? 'recorded'
          : summary
            ? 'summary'
            : history
              ? 'activity'
              : 'empty';
    return { month, state, requests, summary, history };
  });
  const elapsed = calendar.filter((m) => m.state !== 'future').length;
  const observed = calendar.filter((m) => m.requests).length;
  const review = observed < elapsed || !complete || calendar.some((m) => m.history);
  return {
    schemaVersion: 2,
    activity: activity.results(),
    annualActivity: activity.annual(otherDates),
    ...(options.historical || options.historyWrites
      ? {
          historical: estimateHistory(
            historySummaries,
            claude,
            year,
            cutoff,
            apiCostUsd,
            options.historyWrites,
          ),
        }
      : {}),
    ...(ledger ? { claudeAccounts: ledger.report(year, cutoff, missingDays) } : {}),
    ...(planSummary ? { planSummary } : {}),
    usageDefinitionVersion: 'recorded-tokens-v1',
    usageQuality: {
      complete: !incomplete,
      claudeSummaryGapDays: missingDays.length,
      recoveredModelRecords,
      legacyPrefixRecords,
      recordIssues,
      unreconciledSessions: [...nativeCoverage.values()].filter((x) => !x.reconciled).length,
      scope: options.moreHomes?.length
        ? 'retained records from multiple homes'
        : options.includeHome
          ? 'retained records from both homes'
          : 'retained supported local records',
    },
    pricingQuality: { complete: unpricedTokens === 0 },
    billingSource: null,
    usageAggregates,
    tokenLeaderboardEligible: !incomplete && totalTokens > 0,
    pricingVersion: PRICING_VERSION,
    valuation: 'Standard API rate snapshot; not actual payments or historical invoices',
    year,
    generatedAt: new Date(options.now || Date.now()).toISOString(),
    coverage: {
      calendar,
      elapsed,
      observed,
      review,
      start: allDates[0] || null,
      end: allDates.at(-1) || null,
      asOf: cutoff,
      scope: 'recorded local usage',
    },
    quality: { complete, trust: 'self-reported local logs' },
    warnings: [...warnings],
    provisionalTier: !complete && apiCostUsd > 0 ? getTier(apiCostUsd) : null,
    tier: complete && totalTokens > 0 ? getTier(apiCostUsd) : null,
    leaderboardEligible: complete && totalTokens > 0,
    aggregates,
    totals: {
      apiCostUsd,
      totalTokens,
      unpricedTokens,
      turns,
      activeDays: days.length,
      ...tokens,
      subMonthly,
      subMonths,
      subPaidUsd,
    },
    daily: days,
    monthly: [...monthly.values()].map((m) => ({
      ...m,
      costUsd: m.costUsd == null ? null : round(m.costUsd),
    })),
    topModels: [...models.values()].sort((a, b) => b.costUsd - a.costUsd),
    sources: [...sources.values()],
    highlights: {
      peak,
      medianActiveDayCostUsd: median,
      peakToMedian: median > 0 && peak ? peak.costUsd / median : null,
    },
    git: gitEnabled
      ? gitActivity(scanGitCommits(year, home, options), [...activity.dates(), ...otherDates])
      : null,
  };
}
