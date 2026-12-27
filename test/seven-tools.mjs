import fs from 'node:fs/promises';
import { fixture, claude, context, count } from './fixtures.mjs';
const timestamp = '2026-02-02T00:00:00Z';
const opts = { year: 2026, now: '2026-12-14' };
const csv =
  'Date,Kind,Model,Input (w/ Cache Write),Input (w/o Cache Write),Cache Read,Output Tokens,Total Tokens,Cost';
const row = timestamp + ',"Included, plan",gpt-5.5,0,100,20,10,130,$999';
const event = {
  type: 'gemini',
  model: 'gemini-2.5-pro',
  id: 'gem',
  timestamp,
  tokens: { input: 120, cached: 20, output: 7, thoughts: 3, total: 130 },
};
const oc = {
  id: 'a',
  time: { created: Date.parse(timestamp) },
  role: 'assistant',
  modelID: 'gpt-5.1',
  tokens: { input: 100, output: 7, reasoning: 3, cache: { read: 20, write: 0 } },
};
const cp = {
  id: 'c',
  timestamp,
  type: 'session.usage_record',
  data: { usage: { model: 'gpt-5.1', inputTokens: 120, cacheReadTokens: 20, outputTokens: 10 } },
};
export async function twoHomes(t) {
  const files = {
    '.claude/projects/a.jsonl': [
      claude('one', timestamp, 'claude-opus-5-6', { input_tokens: 1000000 }),
    ],
    '.codex/sessions/a.jsonl': [
      { type: 'session_meta', payload: { id: 's', timestamp } },
      context('gpt-5.2'),
      count(timestamp, 120, 20, 10),
    ],
    '.gemini/tmp/p/chats/session-a.json': { messages: [event] },
    '.copilot/session-state/x/events.jsonl': [cp],
    '.local/share/opencode/storage/message/s/a.json': oc,
    '.claude/stats-cache.json': {
      firstSessionDate: timestamp,
      lastComputedDate: '2026-03-01',
      dailyActivity: [{ date: '2026-02-02' }],
      modelUsage: {
        'claude-opus-5-6': { inputTokens: 1000000, cacheCreationInputTokens: 1000000 },
      },
    },
  };
  const home = await fixture(t, files),
    includeHome = await fixture(t, {
      ...files,
      '.claude/projects/b.jsonl': [
        claude('two', timestamp, 'claude-sonnet-5-6', { output_tokens: 1000000 }),
      ],
    });
  await fs.writeFile(home + '/cursor.csv', [csv, row].join('\n'));
  await fs.writeFile(
    home + '/api.jsonl',
    JSON.stringify({
      id: 'separate',
      model: 'gpt-5.5',
      timestamp,
      usage: { inputTokens: 5, outputTokens: 2 },
    }),
  );
  const args = {
    ...opts,
    home,
    includeHome,
    cursorCsv: home + '/cursor.csv',
    usageJsonl: home + '/api.jsonl',
    historical: true,
  };
  return args;
}
