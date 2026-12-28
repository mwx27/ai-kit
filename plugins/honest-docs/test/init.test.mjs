// What /honest-docs:init and /honest-docs:upgrade write besides the copy and the hooks (core/init.mjs),
// run through scripts/install.mjs: the first run, a second run, a fragment rewrapped by hand and a
// fragment whose words changed. What install adds around it is in install.test.mjs.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { loadConfig } from '../core/config.mjs';
import { fragmentVersions, renderDocsRule } from '../core/init.mjs';
import { PLUGIN_VERSION, fragment, fragmentVersion, git, runScript, runInstall, tmpRepo, writeDocsRule, writeFiles } from './helpers.mjs';

const HEAD = '# Project\n\n## CRITICAL\n\n- Keep it short.\n- ';
const MIDDLE = '\n\n## Docs\n\n';
// The Rules section already lists the rule in init's own line: adding it is tested on its own.
const RULE_LINE = "- [`docs.md`](.claude/rules/docs.md) — `_docs/`: what to write and what not to.";
const TAIL = `\n\nProject line after the policy.\n\n## Rules\n\n${RULE_LINE}\n`;

/** A CLAUDE.md as a project has it before its first /init: the pre-0.1.0 docs policy. */
const claudeMd = (readLine, policy) => `${HEAD}${readLine}${MIDDLE}${policy}${TAIL}`;
const before = () => claudeMd(fragment('read-line'), fragment('docs-policy', 'pre-0.1.0'));
const after = () => claudeMd(fragment('read-line'), fragment('docs-policy'));

/** A doc in _docs/ that init has nothing to add to. */
const DATED_DOC = '# A\n\n**Last Updated:** 2026-01-01 10:00 CET\n';

/** Lines only install prints, about the copy, settings.json and .prettierignore: install.test.mjs reads them. */
const INSTALL_ONLY = /^(wrote \.claude\/settings\.json|wrote \.prettierignore|wrote \.claude\/honest-docs\/ |installed \S+$|updated \S+ → \S+$)/;

/**
 * install.mjs as the skill runs it: init, then upgrade once a copy is there. `stdout` keeps what
 * core/init.mjs reported, without the `honest-docs-<mode>: ` tag; `nexts` holds the `next:` lines.
 */
const init = (root) => {
  const mode = existsSync(path.join(root, '.claude/honest-docs/manifest.json')) ? 'upgrade' : 'init';
  const run = runInstall(root, mode);
  const out = run.stdout.split('\n').filter(Boolean);
  const own = out
    .filter((line) => line.startsWith(`honest-docs-${mode}: `))
    .map((line) => line.slice(`honest-docs-${mode}: `.length))
    .filter((line) => !INSTALL_ONLY.test(line));
  return {
    ...run,
    stdout: own.map((line) => `${line}\n`).join(''),
    nexts: out.filter((line) => line.startsWith('next: ')).map((line) => line.slice('next: '.length)),
  };
};
const read = (root, file) => readFileSync(path.join(root, file), 'utf8');
const NO_GUARD = '.claude/honest-docs.json sets no guard.command: the Stop gate runs the docs check alone.';
const LINE_NOTE = (docsDir = '_docs') =>
  `a doc in ${docsDir}/ gets a **Last Updated:** line when the agent next edits it; to turn that off, set "lastUpdated": false in .claude/honest-docs.json and run /honest-docs:upgrade`;
const NEW_DOCS_DIR = '_docs/ does not exist yet; the first doc written there creates it';

test('first run: writes the rule, the config skeleton and the current fragments', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': before() });
  const run = init(root);

  assert.equal(run.status, 0, run.stderr);
  assert.equal(
    run.stdout,
    [
      'wrote .claude/rules/docs.md',
      'created .claude/honest-docs.json',
      'wrote CLAUDE.md',
      NEW_DOCS_DIR,
      NO_GUARD,
      LINE_NOTE(),
      `docs-policy: pre-0.1.0 → ${fragmentVersion('docs-policy')}`,
      '',
    ].join('\n')
  );
  assert.equal(read(root, 'CLAUDE.md'), after());
  assert.deepEqual(JSON.parse(read(root, '.claude/honest-docs.json')), { docsDir: '_docs', guard: { command: null } });

  const rule = read(root, '.claude/rules/docs.md');
  assert.equal(rule, renderDocsRule(loadConfig(root)));
  assert.match(rule, /^---\npaths:\n {2}- '_docs\/\*\*\/\*\.md'\n---\n/);
  assert.equal(rule.trimEnd().split('\n').at(-1), `Written by /honest-docs:init ${PLUGIN_VERSION} — fixes go to the plugin, not this file.`);
  assert.doesNotMatch(rule, /\{\{/);
});

test('the rule takes docsDir and index.file from the config', (t) => {
  const { root } = tmpRepo(t, {
    'AGENTS.md': after(),
    '.claude/honest-docs.json': JSON.stringify({ docsDir: 'docs/', index: { file: 'AGENTS.md' }, guard: { command: ['true'] } }),
  });
  const run = init(root);
  assert.equal(run.status, 0, run.stderr);
  // The Rules line init wrote for _docs/ follows docsDir too.
  assert.equal(
    run.stdout,
    `wrote .claude/rules/docs.md\nwrote AGENTS.md\n${LINE_NOTE('docs')}\n` +
      'updated the .claude/rules/docs.md line in the "## Rules" section of AGENTS.md\n'
  );
  const rule = read(root, '.claude/rules/docs.md');
  assert.match(rule, /- 'docs\/\*\*\/\*\.md'/);
  assert.match(rule, /a line in the AGENTS\.md docs index/);
});

test('second run: no changes, nothing rewritten', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': before() });
  init(root);
  const files = ['CLAUDE.md', '.claude/rules/docs.md', '.claude/honest-docs.json'];
  const first = files.map((file) => read(root, file));

  const run = init(root);
  assert.equal(run.status, 0);
  assert.equal(run.stdout, `no changes\n${NO_GUARD}\n`);
  assert.deepEqual(files.map((file) => read(root, file)), first);
});

test('a config the project already has is left alone', (t) => {
  const config = '{ "docsDir": "_docs", "guard": { "command": ["bash", "guard.sh"] } }\n';
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), '.claude/honest-docs.json': config });
  const run = init(root);
  assert.equal(run.stdout, `wrote .claude/rules/docs.md\n${LINE_NOTE()}\n`);
  assert.equal(read(root, '.claude/honest-docs.json'), config);
});

test('an outdated docs.md is overwritten', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), '.claude/rules/docs.md': 'Edited by hand.\n' });
  init(root);
  assert.equal(read(root, '.claude/rules/docs.md'), renderDocsRule(loadConfig(root)));
});

test('a fragment wrapped differently is recognised and replaced, the rest of the file untouched', (t) => {
  const rewrapped = fragment('docs-policy', 'pre-0.1.0').split(/\s+/).join(' ').replace(/(.{60,}?) /g, '$1\n');
  assert.notEqual(rewrapped, fragment('docs-policy', 'pre-0.1.0'));
  const { root } = tmpRepo(t, { 'CLAUDE.md': claudeMd(fragment('read-line'), rewrapped) });

  const run = init(root);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /docs-policy: pre-0\.1\.0 → /);
  assert.equal(read(root, 'CLAUDE.md'), after());
});

test('after the first run, a fragment with a changed word: exit 1, nothing written', (t) => {
  const changed = fragment('docs-policy', 'pre-0.1.0').replace('A lying doc', 'A wrong doc');
  const text = claudeMd(fragment('read-line'), changed);
  const { root } = tmpRepo(t, { 'CLAUDE.md': text });
  writeDocsRule(root); // stamped: an earlier run happened

  const run = init(root);
  assert.equal(run.status, 1);
  assert.equal(run.stdout, '');
  assert.equal(
    run.stderr,
    'honest-docs-init: docs-policy: no version of the fragment found in CLAUDE.md, though /honest-docs:init has run here — ' +
      'its words were changed; known versions are in templates/fragments/docs-policy/\n' +
      'honest-docs-init: nothing written\n'
  );
  assert.equal(read(root, 'CLAUDE.md'), text);
  assert.equal(existsSync(path.join(root, '.claude/honest-docs.json')), false);
});

test('a fragment found twice: exit 1, nothing written', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': `${after()}\n${fragment('read-line')}\n` });
  const run = init(root);
  assert.equal(run.status, 1);
  assert.ok(
    run.stderr.startsWith(`honest-docs-init: read-line: found 2 times in CLAUDE.md (${fragmentVersion('read-line')}, ${fragmentVersion('read-line')})\n`),
    run.stderr
  );
  assert.equal(existsSync(path.join(root, '.claude')), false);
});

test('no CLAUDE.md: init creates it with a title and the fragments; upgrade stops, as someone removed it', (t) => {
  const { root } = tmpRepo(t, { '_docs/a.md': DATED_DOC });
  const run = init(root);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /^created CLAUDE\.md$/m);
  const text = read(root, 'CLAUDE.md');
  assert.ok(text.startsWith(`# ${path.basename(root)}\n\n## honest-docs\n\n${fragment('read-line')}\n\n${fragment('docs-policy')}\n`), text);
  assert.match(text, /^## Rules\n\n- \[`docs\.md`\]\(\.claude\/rules\/docs\.md\)/m);

  rmSync(path.join(root, 'CLAUDE.md'));
  const upgrade = init(root);
  assert.equal(upgrade.status, 1);
  assert.equal(upgrade.stderr, 'honest-docs-upgrade: CLAUDE.md not found\nhonest-docs-upgrade: nothing written\n');
});

test('no CLAUDE.md beside an AGENTS.md: the new CLAUDE.md opens by importing it', (t) => {
  const { root } = tmpRepo(t, { 'AGENTS.md': '# Agents\n', '_docs/a.md': DATED_DOC });
  const run = init(root);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /^created CLAUDE\.md, importing AGENTS\.md so Claude Code still reads it$/m);
  assert.ok(read(root, 'CLAUDE.md').startsWith('@AGENTS.md\n\n## honest-docs\n'));
  assert.equal(read(root, 'AGENTS.md'), '# Agents\n');
});

test('an index.file elsewhere is created with a title, never an import', (t) => {
  const { root } = tmpRepo(t, { 'AGENTS.md': '# Agents\n', '.claude/honest-docs.json': '{ "index": { "file": "_docs/INDEX.md" } }', '_docs/a.md': DATED_DOC });
  assert.equal(init(root).status, 0);
  assert.ok(read(root, '_docs/INDEX.md').startsWith(`# ${path.basename(root)}\n`));
  assert.equal(existsSync(path.join(root, 'CLAUDE.md')), false);
});

test('init leaves a tree that docs-check passes on the init category', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': `${before()}\n## Rules\n\n- [docs](.claude/rules/docs.md)\n`, 'package.json': '{}' });
  init(root);
  const run = runScript('docs-check', [], { cwd: root });
  assert.doesNotMatch(run.stderr, /^ {2}init \(/m);
  // Changing its text by hand afterwards is what docs-check flags.
  writeFileSync(path.join(root, '.claude/rules/docs.md'), read(root, '.claude/rules/docs.md').replace('One fact, one home', 'One fact'));
  assert.match(runScript('docs-check', [], { cwd: root }).stderr, /^ {2}init \(1\)$/m);
});

const PLAIN = `# Project\n\n## Rules\n\n${RULE_LINE}\n\nProject text.\n`;
const APPENDED = (names) =>
  `appended ${names} to CLAUDE.md under "## honest-docs"; move them anywhere in the file, init finds them by their words`;

test('first run without the fragments: both appended under one heading, the rest byte for byte', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': PLAIN, 'package.json': '{}' });
  const run = init(root);

  assert.equal(run.status, 0, run.stderr);
  assert.equal(
    run.stdout,
    [
      'wrote .claude/rules/docs.md',
      'created .claude/honest-docs.json',
      'wrote CLAUDE.md',
      NEW_DOCS_DIR,
      NO_GUARD,
      LINE_NOTE(),
      APPENDED('read-line and docs-policy'),
      '',
    ].join('\n')
  );
  assert.equal(
    read(root, 'CLAUDE.md'),
    `${PLAIN}\n## honest-docs\n\n${fragment('read-line')}\n\n${fragment('docs-policy')}\n`
  );
  assert.doesNotMatch(runScript('docs-check', [], { cwd: root }).stderr, /^ {2}init \(/m);

  // Second run: everything is found where it was appended.
  assert.equal(init(root).stdout, `no changes\n${NO_GUARD}\n`);
});

test('fragments moved by hand elsewhere in the file: still no changes', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': PLAIN });
  init(root);
  const moved = `# Project\n\n${fragment('docs-policy')}\n\n## Rules\n\n${fragment('read-line')}\n\n${RULE_LINE}\n\nProject text.\n`;
  writeFileSync(path.join(root, 'CLAUDE.md'), moved);

  const run = init(root);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stdout, `no changes\n${NO_GUARD}\n`);
  assert.equal(read(root, 'CLAUDE.md'), moved);
});

test('first run with one fragment already there: only the missing one is appended', (t) => {
  const text = `# Project\n\n${fragment('read-line')}\n\n## Rules\n\n${RULE_LINE}\n`;
  const { root } = tmpRepo(t, { 'CLAUDE.md': text });
  const run = init(root);

  assert.equal(run.status, 0, run.stderr);
  assert.ok(run.stdout.endsWith(`${APPENDED('docs-policy')}\n`), run.stdout);
  assert.equal(read(root, 'CLAUDE.md'), `${text}\n## honest-docs\n\n${fragment('docs-policy')}\n`);
});

// P1: the docs rule gets a line in the Rules index.

const LISTED = 'listed .claude/rules/docs.md in the "## Rules" section of CLAUDE.md';
const fragments = () => `${fragment('read-line')}\n\n${fragment('docs-policy')}`;

test('Rules section without the rule: the line goes at its end, and a second run adds nothing', (t) => {
  const text = `# Project\n\n${fragments()}\n\n## Rules (\`.claude/rules/\`)\n\nIntro.\n\n- [x](.claude/rules/x.md)\n\n## Next\n\nText.\n`;
  const { root } = tmpRepo(t, { 'CLAUDE.md': text, '.claude/rules/x.md': 'x\n', 'package.json': '{}' });
  const run = init(root);

  assert.equal(run.status, 0, run.stderr);
  assert.ok(run.stdout.includes(`${LISTED}\n`), run.stdout);
  assert.equal(read(root, 'CLAUDE.md'), text.replace('- [x](.claude/rules/x.md)\n', `- [x](.claude/rules/x.md)\n${RULE_LINE}\n`));
  assert.doesNotMatch(runScript('docs-check', [], { cwd: root }).stderr, /^ {2}index \(/m);

  const second = init(root);
  assert.equal(second.stdout, `no changes\n${NO_GUARD}\n`);
});

test('Rules section ending in prose: the line is set off by a blank line', (t) => {
  const text = `# Project\n\n${fragments()}\n\n## Rules\n\nNone yet.\n`;
  const { root } = tmpRepo(t, { 'CLAUDE.md': text });
  init(root);
  assert.equal(read(root, 'CLAUDE.md'), `${text.trimEnd()}\n\n${RULE_LINE}\n`);
});

test('no Rules section, first run: created right after the appended ## honest-docs', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': '# Project\n\nText.\n', 'package.json': '{}' });
  const run = init(root);

  assert.equal(run.status, 0, run.stderr);
  assert.ok(run.stdout.endsWith(`${APPENDED('read-line and docs-policy')}\n${LISTED}\n`), run.stdout);
  assert.equal(read(root, 'CLAUDE.md'), `# Project\n\nText.\n\n## honest-docs\n\n${fragments()}\n\n## Rules\n\n${RULE_LINE}\n`);
  assert.doesNotMatch(runScript('docs-check', [], { cwd: root }).stderr, /^ {2}(index|init) \(/m);
  assert.equal(init(root).stdout, `no changes\n${NO_GUARD}\n`);
});

test('no Rules section, ## honest-docs followed by another section: created between them', (t) => {
  const text = `# Project\n\n## honest-docs\n\n${fragments()}\n\n## Later\n\nText.\n`;
  const { root } = tmpRepo(t, { 'CLAUDE.md': text });
  init(root);
  assert.equal(read(root, 'CLAUDE.md'), text.replace('## Later', `## Rules\n\n${RULE_LINE}\n\n## Later`));
});

test('no Rules section and no ## honest-docs: created at the end of the file', (t) => {
  const text = `# Project\n\n${fragments()}\n\nLast line.`;
  const { root } = tmpRepo(t, { 'CLAUDE.md': text });
  init(root);
  assert.equal(read(root, 'CLAUDE.md'), `${text}\n\n## Rules\n\n${RULE_LINE}\n`);
});

test('the Rules line takes docsDir and rulesHeading from the config', (t) => {
  const text = `# Project\n\n${fragments()}\n\n## Instructions\n\n- [x](.claude/rules/x.md)\n`;
  const { root } = tmpRepo(t, {
    'CLAUDE.md': text,
    'docs/a.md': '# A\n',
    '.claude/honest-docs.json': JSON.stringify({ docsDir: 'docs', index: { rulesHeading: 'Instructions' } }),
  });
  const run = init(root);
  assert.match(run.stdout, /listed \.claude\/rules\/docs\.md in the "## Instructions" section of CLAUDE\.md/);
  assert.equal(read(root, 'CLAUDE.md'), `${text}${RULE_LINE.replace('_docs/', 'docs/')}\n`);
});

test('a rule listed in other words counts as listed: the line is untouched, and a note says so', (t) => {
  const text = `# Project\n\n${fragments()}\n\n## Rules\n\n- See .claude/rules/docs.md for docs.\n`;
  const { root } = tmpRepo(t, { 'CLAUDE.md': text });
  const run = init(root);
  assert.doesNotMatch(run.stdout, /listed/);
  assert.ok(
    run.stdout.includes(
      'left the line linking .claude/rules/docs.md in the "## Rules" section of CLAUDE.md untouched: ' +
        'it is not in the words init writes\n'
    ),
    run.stdout
  );
  assert.equal(read(root, 'CLAUDE.md'), text);
});

test('init rewrites its own Rules line after docsDir changes, the rest of the section untouched', (t) => {
  const text = `# Project\n\n${fragments()}\n\n## Rules\n\n- [x](.claude/rules/x.md)\n${RULE_LINE}\n- [y](.claude/rules/y.md)\n\n## Next\n`;
  const { root } = tmpRepo(t, { 'CLAUDE.md': text, 'docs/a.md': '# A\n' });
  writeFiles(root, { '.claude/honest-docs.json': JSON.stringify({ docsDir: 'docs' }) });
  const run = init(root);

  assert.equal(run.status, 0, run.stderr);
  assert.ok(run.stdout.includes('updated the .claude/rules/docs.md line in the "## Rules" section of CLAUDE.md\n'), run.stdout);
  assert.equal(read(root, 'CLAUDE.md'), text.replace('`_docs/`', '`docs/`'));
  assert.doesNotMatch(init(root).stdout, /updated|untouched/);
});

test('init fails on a fragment: the Rules line is not written either', (t) => {
  const text = `# Project\n\n${fragments()}\n\n${fragment('read-line')}\n`;
  const { root } = tmpRepo(t, { 'CLAUDE.md': text });
  assert.equal(init(root).status, 1);
  assert.equal(read(root, 'CLAUDE.md'), text);
});

// The Last Updated line: init and upgrade write none and delete none; they say what the switch does.

const OLD = new Date('2020-05-06T07:08:00Z');
const dateNexts = (run) => run.nexts.filter((n) => /Last Updated/.test(n));

for (const lastUpdated of [true, false]) {
  test(`init and upgrade change no doc, with lastUpdated ${lastUpdated}`, (t) => {
    const docs = {
      '_docs/none.md': '---\ncovers:\n  - CLAUDE.md\n---\n\n# A\n\nBody.\n',
      '_docs/no-title.md': '## Part\n',
      '_docs/one.md': DATED_DOC,
      '_docs/colon.md': '# A\n\n**Last Updated**: 2026-01-01\n',
      '_docs/twice.md': `${DATED_DOC}**Last Updated:** 2026-01-02 10:00 CET\n`,
    };
    const { root } = tmpRepo(t, { 'CLAUDE.md': after(), '.claude/honest-docs.json': JSON.stringify({ lastUpdated }), ...docs });
    for (const file of Object.keys(docs)) utimesSync(path.join(root, file), OLD, OLD);
    for (const mode of ['init', 'upgrade']) {
      const run = init(root);
      assert.equal(run.status, 0, run.stderr);
      assert.equal(run.stderr, '');
      for (const [file, text] of Object.entries(docs)) {
        assert.equal(read(root, file), text, `${mode} ${file}`);
        assert.equal(statSync(path.join(root, file)).mtimeMs, OLD.getTime(), `${mode} ${file}`);
      }
    }
  });
}

test('lastUpdated on: init says once that docs get the line and how to turn it off, upgrade does not', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), '.claude/honest-docs.json': '{ "docsDir": "docs" }\n', 'docs/a.md': DATED_DOC });
  const run = init(root);
  assert.equal(run.stdout.split('\n').filter((line) => line === LINE_NOTE('docs')).length, 1, run.stdout);
  assert.equal(run.stdout.match(/Last Updated/g).length, 1);
  assert.deepEqual(dateNexts(run), []);
  const upgrade = init(root);
  assert.doesNotMatch(upgrade.stdout, /Last Updated/);
  assert.deepEqual(dateNexts(upgrade), []);
});

test('lastUpdated off: init and upgrade name the docs that still carry the line, undated and ignored ones left out', (t) => {
  const { root } = tmpRepo(t, {
    'CLAUDE.md': `${after()}\n**Last Updated:** x\n`,
    '.claude/honest-docs.json': JSON.stringify({ lastUpdated: false, undated: ['_docs/gen'] }),
    '.gitignore': '_docs/priv/\n',
    '_docs/a.md': DATED_DOC,
    '_docs/b.md': '# B\n',
    '_docs/features/c.md': '# C\n\n**Last Updated**: 2026-01-01\n',
    '_docs/gen/g.md': DATED_DOC,
  });
  writeFiles(root, { '_docs/priv/p.md': DATED_DOC });
  const two =
    '2 docs still have a Last Updated line, which nothing updates while lastUpdated is false in .claude/honest-docs.json; ' +
    'ask the user whether to delete the lines: _docs/a.md, _docs/features/c.md';
  for (const mode of ['init', 'upgrade']) {
    const run = init(root);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(dateNexts(run), [two], mode);
    assert.doesNotMatch(run.stdout, /Last Updated/);
  }

  rmSync(path.join(root, '_docs/features/c.md'));
  assert.deepEqual(dateNexts(init(root)), [
    '1 doc still has a Last Updated line, which nothing updates while lastUpdated is false in .claude/honest-docs.json; ' +
      'ask the user whether to delete the line: _docs/a.md',
  ]);
  writeFiles(root, { '_docs/a.md': '# A\n' });
  assert.deepEqual(dateNexts(init(root)), []);
});

test('lastUpdated off: a doc whose date line follows a byte order mark is named', (t) => {
  const { root } = tmpRepo(t, {
    'CLAUDE.md': after(),
    '.claude/honest-docs.json': JSON.stringify({ lastUpdated: false }),
    '_docs/bom.md': '\uFEFF**Last Updated:** 2026-01-01 10:00 CET\n\nText.\n',
  });
  const nexts = dateNexts(init(root));
  assert.equal(nexts.length, 1);
  assert.match(nexts[0], /^1 doc still has .*: _docs\/bom\.md$/);
});

test('the rule mentions Last Updated only with lastUpdated on; a switch changed without an upgrade is an init problem', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), 'package.json': '{}', '.claude/honest-docs.json': '{}\n' });
  const differs = /\n {2}init \(1\)\n {4}\.claude\/rules\/docs\.md {2}differs from the rule this plugin writes — run \/honest-docs:upgrade\n/;
  const rule = () => read(root, '.claude/rules/docs.md');
  const check = () => runScript('docs-check', [], { cwd: root });
  init(root);
  assert.match(rule(), /## Maintenance\n\nThe guard gate writes the `Last Updated` line/);
  assert.equal(check().status, 0, check().stderr);

  for (const [config, mentioned] of [['{ "lastUpdated": false }\n', false], ['{}\n', true]]) {
    writeFiles(root, { '.claude/honest-docs.json': config });
    assert.match(`\n${check().stderr}`, differs);
    assert.equal(init(root).status, 0);
    assert.equal(/Last Updated/i.test(rule()), mentioned);
    assert.doesNotMatch(rule(), /\n\n\n|\{\{|\}\}/);
    assert.match(rule(), /\n\n\*\*A correction replaces the sentence it corrects\.\*\*/);
    assert.equal(check().status, 0, check().stderr);
  }
});

// K3: install ends with what the new copy's docs-check reports, whatever it reports exiting 0.

const PROBLEMS = (n) => `${n} docs problem${n === 1 ? '' : 's'} in this repo (not blocking); propose fixes and wait for the user's consent; a script a doc names on purpose (such as a rejected alternative) goes into absentScripts in .claude/honest-docs.json, and a path missing on purpose into absentByDesign, instead of rewriting the sentence`;

test('init with no docs problems says nothing about them', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), 'package.json': '{}', '_docs/a.md': DATED_DOC });
  const run = init(root);
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(run.nexts.filter((n) => /docs problem/.test(n)), []);
});

test('init ends with the number of problems docs-check reports, and still exits 0', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), 'package.json': '{}', '_docs/a.md': `${DATED_DOC}\n[a](gone.md), [b](gone-too.md)\n` });
  const run = init(root);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.nexts.at(-1), PROBLEMS(2));
});

// An older docs policy of the project's own, in words no fragment version has.

const OLDER = (line) => `CLAUDE.md:${line} looks like an older docs policy; replace it with a pointer to the new passage`;

test('a paragraph outside the policy that says made false gets a next: line with its line, and stays', (t) => {
  const own = '# Project\n\nIntro.\n\nDocs rule: after a change, fix every doc\nit made false before you stop.\n';
  const { root } = tmpRepo(t, { 'CLAUDE.md': own });
  const run = init(root);
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(run.nexts.filter((n) => /older docs policy/.test(n)), [OLDER(5)]);
  assert.ok(read(root, 'CLAUDE.md').startsWith(own));
  // The next run, an upgrade, still names it: it is still there.
  assert.deepEqual(init(root).nexts.filter((n) => /older docs policy/.test(n)), [OLDER(5)]);
});

test('with several blank lines before it, the paragraph is named by its first line of text', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': '# Project\n\n\n\nFix every doc a change made false.\n\n\n' });
  assert.deepEqual(init(root).nexts.filter((n) => /older docs policy/.test(n)), [OLDER(5)]);
});

test('no such paragraph: no next: line, though the policy init writes says made false', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), '_docs/a.md': DATED_DOC });
  assert.deepEqual(init(root).nexts.filter((n) => /older docs policy/.test(n)), []);
  const { root: fresh } = tmpRepo(t, { 'CLAUDE.md': '# Project\n\nIntro.\n' });
  assert.deepEqual(init(fresh).nexts.filter((n) => /older docs policy/.test(n)), []);
});

test('a known older version of the policy is replaced, not named', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': before() });
  const run = init(root);
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(run.nexts.filter((n) => /older docs policy/.test(n)), []);
});

test('init that fails runs no docs check', (t) => {
  const text = `# Project\n\n${fragment('read-line')}\n\n${fragment('read-line')}\n`;
  const { root } = tmpRepo(t, { 'CLAUDE.md': text });
  const run = init(root);
  assert.equal(run.status, 1);
  assert.deepEqual(run.nexts, []);
});

// --docs-dir: the docs folder the user picks before init writes anything.

test('--docs-dir sets docsDir in the config init creates, with a note, not a warning, for the new folder', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after() });
  const run = runInstall(root, 'init', { args: ['--docs-dir', 'docs/'] });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(JSON.parse(read(root, '.claude/honest-docs.json')), { docsDir: 'docs', guard: { command: null } });
  assert.match(read(root, '.claude/rules/docs.md'), /^---\npaths:\n {2}- 'docs\/\*\*\/\*\.md'\n---\n/);
  assert.match(run.stdout, /^honest-docs-init: docs\/ does not exist yet; the first doc written there creates it$/m);
  assert.doesNotMatch(run.stderr, /does not exist/);
});

test('--docs-dir refuses a path outside the repo or the repo root, and writes nothing', (t) => {
  for (const bad of ['/abs/docs', '../docs', '.', './', 'C:/docs']) {
    const { root } = tmpRepo(t, { 'CLAUDE.md': after() });
    const run = runInstall(root, 'init', { args: ['--docs-dir', bad] });
    assert.equal(run.status, 1, bad);
    assert.equal(run.stderr, `honest-docs-init: --docs-dir ${JSON.stringify(bad)}: name a folder inside the repo, not its root\nhonest-docs-init: nothing written\n`);
    assert.equal(existsSync(path.join(root, '.claude')), false, bad);
  }
});

test('--docs-dir refuses where a config already sets docsDir, and with upgrade', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), '.claude/honest-docs.json': '{ "docsDir": "_docs" }\n' });
  const run = runInstall(root, 'init', { args: ['--docs-dir', 'docs'] });
  assert.equal(run.status, 1);
  assert.equal(run.stderr, 'honest-docs-init: docsDir is set in .claude/honest-docs.json; edit it there\nhonest-docs-init: nothing written\n');
  assert.equal(existsSync(path.join(root, '.claude/rules/docs.md')), false);

  assert.equal(runInstall(root, 'init').status, 0);
  const upgrade = runInstall(root, 'upgrade', { args: ['--docs-dir', 'docs'] });
  assert.equal(upgrade.status, 1);
  assert.equal(upgrade.stderr, 'honest-docs-upgrade: --docs-dir is for init only; docsDir is set in .claude/honest-docs.json\nhonest-docs-upgrade: nothing written\n');
});

// P2: a docsDir the config names that does not exist. A config is there in each, so the warning is due.

const CONFIG = { '.claude/honest-docs.json': '{ "docsDir": "_docs" }\n' };

const missingDocsDir = (folders) =>
  `warning: docsDir "_docs" does not exist, so the docs check scans no docs there; ${folders} ` +
  'Set docsDir in .claude/honest-docs.json, then run /honest-docs:upgrade.\n';

test('docsDir missing: a warning naming the folders that hold .md files, exit 0', (t) => {
  const { root } = tmpRepo(t, {
    ...CONFIG,
    'CLAUDE.md': after(),
    'README.md': '# Root files are not a folder\n',
    'docs/index.md': '',
    'docs/features/a.md': '',
    'docs/features/b.md': '',
    'docs/features/notes.txt': '',
    'node_modules/pkg/README.md': '',
    'packages/app/node_modules/dep/README.md': '',
  });
  const run = init(root);
  assert.equal(run.status, 0);
  assert.equal(run.stderr, missingDocsDir('folders holding .md files: docs/features/ (2), docs/ (1).'));
  assert.ok(existsSync(path.join(root, '.claude/rules/docs.md')), 'init still writes');
});

test('docsDir missing and no .md folder anywhere', (t) => {
  const { root } = tmpRepo(t, { ...CONFIG, 'CLAUDE.md': after() });
  assert.equal(init(root).stderr, missingDocsDir('no folder holds .md files.'));
});

test('docsDir missing on upgrade: the copy its own templates are in is not named as a docs folder', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after() });
  init(root);
  assert.equal(init(root).stderr, missingDocsDir('folders holding .md files: .claude/rules/ (1).'));
});

test('docsDir missing: at most 10 folders named', (t) => {
  const files = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`d${String(i).padStart(2, '0')}/a.md`, '']));
  const { root } = tmpRepo(t, { ...CONFIG, 'CLAUDE.md': after(), ...files });
  const named = Array.from({ length: 10 }, (_, i) => `d${String(i).padStart(2, '0')}/ (1)`).join(', ');
  assert.equal(init(root).stderr, missingDocsDir(`folders holding .md files: ${named}, and 2 more.`));
});

test('docsDir there: no warning (old path)', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), '_docs/a.md': DATED_DOC });
  const run = init(root);
  assert.equal(run.status, 0);
  assert.equal(run.stderr, '');
});

// P3: files init maintains that git ignores.

test('a file init writes is gitignored: one warning per file, exit 0, still written', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), '_docs/a.md': DATED_DOC, '.gitignore': '# local\n.claude/\n' });
  const run = init(root);
  assert.equal(run.status, 0);
  assert.equal(
    run.stderr,
    ['.claude/rules/docs.md', '.claude/honest-docs.json', '.claude/settings.json', '.claude/honest-docs/manifest.json']
      .map((file) => `warning: ${file} is ignored by git (.gitignore:2:.claude/), so it will not be committed and nobody else gets it.\n`)
      .join('') +
      'warning: .claude/ is excluded as a whole (.gitignore:2:.claude/); git never looks inside an excluded folder, ' +
      'so a "!.claude/…" line cannot bring back the files above. Ignore only the local files instead ' +
      '(.claude/settings.local.json and anything else that stays on this machine), or put ".claude/*" in place of that line, ' +
      'followed by "!.claude/honest-docs.json", "!.claude/honest-docs/", "!.claude/rules/", "!.claude/settings.json".\n'
  );
  assert.ok(existsSync(path.join(root, '.claude/rules/docs.md')));
  // A second run writes nothing and still warns: the files are still not committed.
  assert.match(init(root).stderr, /docs\.md is ignored by git/);
});

test('the exceptions the folder warning gives do bring every file back', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), '_docs/a.md': DATED_DOC, '.gitignore': '.claude/\n' });
  const line = init(root).stderr.split('\n').find((l) => l.includes('excluded as a whole'));
  const exceptions = [...line.matchAll(/"(![^"]+)"/g)].map((m) => m[1]);
  writeFiles(root, { '.gitignore': ['.claude/*', ...exceptions].join('\n') + '\n' });
  // The second run is an upgrade, which warns again about any file still ignored.
  assert.equal(init(root).stderr, '');
});

test('.claude/** is a folder excluded as a whole, and the exceptions it gets bring every file back', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), '_docs/a.md': DATED_DOC, '.gitignore': '.claude/**\n' });
  const lines = init(root).stderr.split('\n');
  const folder = lines.filter((l) => l.includes(' is excluded'));
  assert.deepEqual(folder, [
    'warning: .claude/ is excluded as a whole (.gitignore:1:.claude/**); git never looks inside an excluded folder, ' +
      'so a "!.claude/…" line cannot bring back the files above. Ignore only the local files instead ' +
      '(.claude/settings.local.json and anything else that stays on this machine), or put ".claude/*" in place of that line, ' +
      'followed by "!.claude/honest-docs.json", "!.claude/honest-docs/", "!.claude/rules/", "!.claude/settings.json".',
  ]);
  const exceptions = [...folder[0].matchAll(/"(![^"]+)"/g)].map((m) => m[1]);
  writeFiles(root, { '.gitignore': ['.claude/*', ...exceptions].join('\n') + '\n' });
  assert.equal(init(root).stderr, '');
});

test('a folder excluded by a file outside the repo: the lines the warning gives, in the repo .gitignore, let it in', (t) => {
  const { dir, root } = tmpRepo(t, { 'CLAUDE.md': after(), '_docs/a.md': DATED_DOC });
  const excludes = path.join(dir, 'gitignore_global');
  writeFileSync(excludes, '.claude/\n');
  git(root, 'config', 'core.excludesFile', excludes);
  const folder = init(root).stderr.split('\n').filter((l) => l.includes(' is excluded'));
  assert.equal(folder.length, 1);
  assert.match(
    folder[0],
    /^warning: \.claude\/ is excluded \(.+gitignore_global:1:\.claude\/\), by a file outside the repo; git never looks inside an excluded folder, so a "!\.claude\/…" line cannot bring back the files above\. Add "!\.claude\/" and "!\.claude\/\*\*" to the repo's \.gitignore, which takes precedence, followed by entries for what stays on this machine\.$/
  );
  writeFiles(root, { '.gitignore': 'node_modules/\n!.claude/\n!.claude/**\n.claude/settings.local.json\n' });
  assert.equal(init(root).stderr, '');
});

test('.git/info/exclude is outside the repo too, whatever its pattern', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), '_docs/a.md': DATED_DOC });
  writeFiles(root, { '.git/info/exclude': '.claude/**\n' });
  const folder = init(root).stderr.split('\n').filter((l) => l.includes(' is excluded'));
  assert.deepEqual(folder.map((l) => l.match(/^warning: (\S+) is excluded \((\S+)\), by a file outside the repo; /)?.slice(1)), [
    ['.claude/', '.git/info/exclude:1:.claude/**'],
  ]);
  writeFiles(root, { '.gitignore': 'node_modules/\n!.claude/\n!.claude/**\n' });
  assert.equal(init(root).stderr, '');
});

test('a folder a wildcard excludes gets its own "!" line, not a rewrite of the pattern', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), '_docs/a.md': DATED_DOC });
  writeFiles(root, { '.gitignore': '.claude/*\n!.claude/honest-docs.json\n!.claude/settings.json\n!.claude/honest-docs/\n' });
  const run = init(root);
  assert.equal(run.status, 0);
  assert.equal(
    run.stderr,
    'warning: .claude/rules/docs.md is ignored by git (.gitignore:1:.claude/*), so it will not be committed and nobody else gets it.\n' +
      'warning: .claude/rules/ is excluded (.gitignore:1:.claude/*); git never looks inside an excluded folder, ' +
      'so a "!.claude/rules/…" line cannot bring back the files above. Add "!.claude/rules/" after that line.\n'
  );
});

test('a file ignored by its own pattern, in a folder git does not exclude, gets no folder warning', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), '_docs/a.md': DATED_DOC });
  writeFiles(root, { '.gitignore': '.claude/settings.json\n' });
  const run = init(root);
  assert.equal(
    run.stderr,
    'warning: .claude/settings.json is ignored by git (.gitignore:1:.claude/settings.json), so it will not be committed and nobody else gets it.\n'
  );
});

test('a tracked file matching an ignore pattern, or one a negation re-includes, is not reported', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': after(), '_docs/a.md': DATED_DOC });
  // Written after the commit, so CLAUDE.md is tracked though the pattern matches it.
  writeFiles(root, { '.gitignore': 'CLAUDE.md\n.claude/*\n!.claude/rules/\n!.claude/honest-docs.json\n!.claude/settings.json\n!.claude/honest-docs/\n' });
  const run = init(root);
  assert.equal(run.status, 0);
  assert.equal(run.stderr, '');
});

test('a negation in a core.excludesFile at an absolute path is not reported', (t) => {
  const { dir, root } = tmpRepo(t, { 'CLAUDE.md': after(), '_docs/a.md': DATED_DOC });
  // Outside the repo and absolute, as a global excludes file is, and with a colon in its path: on
  // Windows the drive letter gives one, elsewhere the temp path has none, so the name carries it.
  const excludes = path.join(dir, process.platform === 'win32' ? 'gitignore_global' : 'global:gitignore');
  writeFileSync(excludes, '.claude/*\n!.claude/honest-docs.json\n');
  git(root, 'config', 'core.excludesFile', excludes);
  const run = init(root);
  assert.equal(run.status, 0);
  // The excludes file is read: the rule it does ignore is reported, the negated config is not.
  assert.match(run.stderr, /^warning: \.claude\/rules\/docs\.md is ignored by git \(.+:1:\.claude\/\*\), /);
  assert.doesNotMatch(run.stderr, /honest-docs\.json/);
});

test('outside a git repo: init refuses and writes nothing', (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'honest-docs-nogit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFiles(dir, { 'CLAUDE.md': after(), '_docs/a.md': DATED_DOC });
  const run = init(dir);
  assert.equal(run.status, 1);
  assert.equal(run.stderr, 'honest-docs-init: not a git repository: run git init here, then /honest-docs:init again\nhonest-docs-init: nothing written\n');
  assert.equal(existsSync(path.join(dir, '.claude')), false);
});

test('a broken config: exit 2 with one line naming the file, nothing written', (t) => {
  const { root } = tmpRepo(t, { 'CLAUDE.md': before(), '.claude/honest-docs.json': '{ not json' });
  const run = init(root);
  assert.equal(run.status, 2);
  assert.equal(run.stdout, '');
  assert.match(run.stderr, /^honest-docs-init: \.claude\/honest-docs\.json: not valid JSON \(.+\)\n$/);
  assert.equal(read(root, 'CLAUDE.md'), before());
  assert.equal(existsSync(path.join(root, '.claude/rules/docs.md')), false);
});

/** A fragment folder holding `versions`, each file's text its own version name. */
function fragmentDir(t, versions) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'honest-docs-fragments-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFiles(dir, Object.fromEntries(versions.map((v) => [`${v}.md`, v])));
  return dir;
}

const versionsOf = (versions) => versions.map((v) => v.version);

test('fragment versions: the current one is the newest not above the plugin version', (t) => {
  const dir = fragmentDir(t, ['pre-0.1.0', '0.1.0']);
  assert.deepEqual(versionsOf(fragmentVersions('x', '0.1.1', dir)), ['0.1.0', 'pre-0.1.0']);
  // The plugin's own templates: 0.1.1 changed no fragment, so 0.1.0 is current.
  assert.equal(fragmentVersions('docs-policy', '0.1.1')[0].version, '0.1.0');
});

test('fragment versions: compared as numbers, not text', (t) => {
  const dir = fragmentDir(t, ['0.1.9', '0.1.10', '0.2.0']);
  assert.deepEqual(versionsOf(fragmentVersions('x', '0.1.10', dir)), ['0.1.10', '0.1.9']);
});

test('fragment versions: one above the plugin version is ignored, not even recognised', (t) => {
  const dir = fragmentDir(t, ['0.1.0', '0.2.0']);
  assert.deepEqual(versionsOf(fragmentVersions('x', '0.1.1', dir)), ['0.1.0']);
});

test('fragment versions: pre-<v> is never current, and with nothing else it is an error', (t) => {
  const dir = fragmentDir(t, ['pre-0.1.0', '0.2.0']);
  assert.throws(() => fragmentVersions('x', '0.1.1', dir), /templates\/fragments\/x\/ has no version at or below 0\.1\.1/);
});
