// scripts/docs-grep.mjs, run from the copy: every doc line naming a symbol, in the scanned places only;
// run from the plugin before init: in every doc git lists.
import assert from 'node:assert/strict';
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { runPluginScript, runScript, tmpRepo, writeFiles } from './helpers.mjs';

function project(t) {
  return tmpRepo(t, {
    'CLAUDE.md': '# Project\n\nUse `fetchUser` for users.\n',
    'README.md': 'fetchUser is documented in _docs.\n',
    '_docs/features/users.md': '# Users\n\nNo match here.\n\n`fetchUser()` retries twice.\n',
    '.claude/rules/api.md': 'Call fetchUser, never fetch.\n',
    '.claude/skills/x/SKILL.md': 'Nothing.\n',
    'src/users.ts': 'export function fetchUser() {}\n', // not a doc
    'notes/fetchUser.md': 'fetchUser outside the scanned folders.\n',
    '.gitignore': '_docs/priv/\n',
  });
}

const grep = (root, ...symbols) => runScript('docs-grep', symbols, { cwd: root });

test('lists every scanned doc line naming the symbol, sorted by file', (t) => {
  const { root } = project(t);
  const run = grep(root, 'fetchUser');
  assert.equal(run.status, 0);
  assert.equal(
    run.stdout,
    [
      '== fetchUser',
      '.claude/rules/api.md:1: Call fetchUser, never fetch.',
      'CLAUDE.md:3: Use `fetchUser` for users.',
      'README.md:1: fetchUser is documented in _docs.',
      '_docs/features/users.md:5: `fetchUser()` retries twice.',
      '',
    ].join('\n')
  );
});

test('several symbols, one block each, and "no matches"', (t) => {
  const { root } = project(t);
  const run = grep(root, 'never fetch', 'missingSymbol');
  assert.equal(run.status, 0);
  assert.equal(run.stdout, '== never fetch\n.claude/rules/api.md:1: Call fetchUser, never fetch.\n\n== missingSymbol\nno matches\n');
});

test('case-sensitive, literal substring', (t) => {
  const { root } = project(t);
  assert.match(grep(root, 'FETCHUSER').stdout, /no matches/);
  assert.match(grep(root, 'fetchUser()').stdout, /_docs\/features\/users\.md:5:/);
});

test('an untracked doc is searched, a gitignored one is not', (t) => {
  const { root } = project(t);
  writeFiles(root, { '_docs/features/new.md': 'fetchUser in a new doc.\n', '_docs/priv/scratch.md': 'fetchUser in scratch.\n' });
  const run = grep(root, 'fetchUser');
  assert.match(run.stdout, /^_docs\/features\/new\.md:1: /m);
  assert.doesNotMatch(run.stdout, /scratch/);
});

test('without git the folders are walked on disk, a gitignored doc included, and it says so', (t) => {
  const { root } = project(t);
  writeFiles(root, { '_docs/priv/scratch.md': 'fetchUser in scratch.\n' });
  rmSync(path.join(root, '.git'), { recursive: true, force: true });
  const run = grep(root, 'fetchUser');
  assert.equal(run.status, 0);
  assert.equal(run.stderr, 'docs-grep: git unavailable, ignored files could not be told apart\n');
  assert.match(run.stdout, /^_docs\/priv\/scratch\.md:1: /m);
});

test('a long line is clipped to 160 characters', (t) => {
  const { root } = project(t);
  writeFiles(root, { '_docs/long.md': `   fetchUser ${'x'.repeat(300)}\n` });
  const line = grep(root, 'fetchUser').stdout.split('\n').find((l) => l.startsWith('_docs/long.md'));
  const text = line.slice('_docs/long.md:1: '.length);
  assert.equal(text.length, 160);
  assert.ok(text.startsWith('fetchUser '));
  assert.ok(text.endsWith('…'));
});

test('no symbol: usage on stderr, exit 64', (t) => {
  const { root } = project(t);
  const run = grep(root);
  assert.equal(run.status, 64);
  assert.equal(run.stdout, '');
  assert.equal(run.stderr, 'usage: node .claude/honest-docs/scripts/docs-grep.mjs <symbol> [<symbol>...]\n');
});

test('a broken config: exit 2 with one line naming the file, no stack trace', (t) => {
  const { root } = project(t);
  writeFiles(root, { '.claude/honest-docs.json': '{ "guard": "bash scripts/guard.sh" }' });
  const run = grep(root, 'fetchUser');
  assert.equal(run.status, 2);
  assert.equal(run.stdout, '');
  assert.equal(run.stderr, 'docs-grep: .claude/honest-docs.json: guard must be an object, like { "command": [...] }\n');
});

test('before init: every doc git lists is searched, changelogs left out, and nothing is written', (t) => {
  const { root } = tmpRepo(t, {
    '.gitignore': 'private/\n',
    'CHANGELOG.md': 'fetchUser added.\n',
    'docs/users.md': 'fetchUser retries twice.\n',
    'packages/x/README.md': '# X\n\nCall fetchUser.\n',
    'packages/x/src/users.ts': 'export function fetchUser() {}\n',
  });
  writeFiles(root, { 'private/notes.md': 'fetchUser in a note.\n' });
  const run = runPluginScript('docs-grep', ['fetchUser'], { cwd: path.join(root, 'packages/x') });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stdout, '== fetchUser\ndocs/users.md:1: fetchUser retries twice.\npackages/x/README.md:3: Call fetchUser.\n');
  assert.equal(run.stderr, '');
  assert.equal(existsSync(path.join(root, '.claude')), false);
});
