import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const sha = git('rev-parse', 'HEAD');
const files = ['README.md', 'web/index.html'];
assert.equal(
  git(
    'status',
    '--porcelain',
    '--',
    ...files,
    'src',
    'bin',
    'assets',
    'package.json',
    'package-lock.json',
  ),
  '',
  'Commit the runtime and documentation before pinning.',
);
const pages = files.map((f) => readFileSync(f, 'utf8'));
const current = pages[0].match(/tar\.gz\/([0-9a-f]{40}) /)?.[1];
assert(
  current && pages[1].includes('tar.gz/' + current + ' '),
  'Install commands already disagree',
);
if (
  !git(
    'diff',
    '--name-only',
    current,
    sha,
    '--',
    'src',
    'bin',
    'assets',
    'package.json',
    'package-lock.json',
  )
) {
  console.log('The installer already contains this runtime.');
} else {
  const updated = pages.map((s) => s.replaceAll(current, sha));
  assert(
    updated[0].includes('git checkout ' + sha) &&
      updated[1].includes('/blob/' + sha + '/src/rates.mjs'),
  );
  files.forEach((f, i) => writeFileSync(f, updated[i]));
  console.log(
    'Pinned both install commands to ' +
      sha +
      '. Run npm run check:release before committing the links.',
  );
}
