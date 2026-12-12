// The example guard in references/guard.md, run as the Stop gate runs a project's guard: the page's
// only js block becomes scripts/guard.mjs in a fixture, so the example in the docs stays true.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { PLUGIN_ROOT, agentSession, docsBaseline, git, runHook, tmpRepo, writeDocsRule, writeFiles } from './helpers.mjs';

const SESSION = 'guard-example-session';

function example() {
  const page = readFileSync(path.join(PLUGIN_ROOT, 'references/guard.md'), 'utf8');
  const blocks = [...page.matchAll(/^```js\r?\n([\s\S]*?)^```\r?$/gm)];
  assert.equal(blocks.length, 1, 'references/guard.md must hold exactly one js block');
  return blocks[0][1];
}

/** A tool that records its argv to `<dir>/<name>.json`, then prints `output` and exits `exit`. */
const tool = (dir, name, { output = '', exit = 0 } = {}) => `import { writeFileSync } from 'node:fs';
writeFileSync(${JSON.stringify(path.join(dir, `${name}.json`))}, JSON.stringify(process.argv.slice(2)));
process.stdout.write(${JSON.stringify(output)});
process.exitCode = ${exit};
`;

/** The example guard in a repo, its tools as `tools` asks, a session that edits src/a.ts, then a stop. */
function stopWith(t, { lint = {}, types = {}, nodeModules = true } = {}) {
  const { dir, root } = tmpRepo(t, {
    ...docsBaseline(),
    'src/a.ts': 'export const a = 1;\n',
    'scripts/guard.mjs': example(),
    '.claude/honest-docs.json': JSON.stringify({ guard: { command: ['node', 'scripts/guard.mjs'] } }),
  });
  writeDocsRule(root);
  writeFiles(root, { 'tools/lint.mjs': tool(dir, 'lint', lint), 'tools/types.mjs': tool(dir, 'types', types) });
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'guard');
  if (nodeModules) writeFiles(root, { 'node_modules/.keep': '' });

  const session = agentSession(root, SESSION);
  session.start();
  session.write('src/a.ts', 'export const a = 2;\n');
  const run = runHook(
    'stop-gate',
    { session_id: SESSION, cwd: root, hook_event_name: 'Stop', permission_mode: 'default', stop_hook_active: false },
    { root }
  );
  const args = (name) => {
    const file = path.join(dir, `${name}.json`);
    return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  };
  return { ...run, message: run.stdout ? JSON.parse(run.stdout).systemMessage : undefined, args };
}

test('example guard: passes, lint gets the changed files, types none', (t) => {
  const run = stopWith(t);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.message, /^docs-check, guard --changed: 1 file, \d+\.\ds$/);
  assert.deepEqual(run.args('lint'), ['src/a.ts']);
  assert.deepEqual(run.args('types'), []);
});

test('example guard: a failing check blocks with GUARD_FAIL, and the next check does not run', (t) => {
  const run = stopWith(t, { lint: { output: 'src/a.ts:1 bad\n', exit: 1 } });
  assert.equal(run.status, 2);
  assert.ok(run.stderr.startsWith('Guard gate: lint failed on 1 changed file(s).'), run.stderr);
  assert.ok(run.stderr.includes('src/a.ts:1 bad'), run.stderr);
  assert.equal(run.args('types'), null);
});

test('example guard: no node_modules is GUARD_ERROR, and no check runs', (t) => {
  const run = stopWith(t, { nodeModules: false });
  assert.equal(run.status, 0, run.stderr);
  assert.ok(run.message.includes('the guard could not check ('), run.message);
  assert.ok(run.message.includes('node_modules'), run.message);
  assert.equal(run.args('lint'), null);
  assert.equal(run.args('types'), null);
});
