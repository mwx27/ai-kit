#!/usr/bin/env node
// Checks the project's docs against the tree: links, anchors, backticked paths, `<runner> run`
// names, the docs index, `covers:` globs, that no doc in docsDir, outside the `undated` folders, has
// two Last Updated lines, and what /honest-docs:init wrote.
// Run as `node .claude/honest-docs/scripts/docs-check.mjs` from the project's copy, or by the
// project's guard through $HONEST_DOCS_SCRIPTS. What it scans and what it accepts as absent comes
// from .claude/honest-docs.json (core/config.mjs).
//
// Before init it runs from the plugin's own folder: it reads every doc git lists (docScope in
// core/doc-set.mjs) and checks only links, anchors, paths and scripts, since the rest is about what
// honest-docs itself adds.
//
// `--json` prints `{ files, problems: [{ check, file, line, message, target, related }] }` on stdout
// instead, for a program to read, and exits 0 whatever it found; a broken config still exits 2.

import { existsSync, readFileSync, readlinkSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { ConfigError, initHasRun, loadConfig, projectRoot } from '../core/config.mjs';
import { readCovers } from '../core/doc-covers.mjs';
import { docScope, docSet, lastCommitTopLevel, listRepoFiles } from '../core/doc-set.mjs';
import { ignoredByGit } from '../core/git-ignored.mjs';
import { checkInit, listedRules, rulesSection } from '../core/init.mjs';
import { LAST_UPDATED_LINE, keepsDate, withoutBom } from '../core/last-updated.mjs';
import { logEvent } from '../core/log.mjs';
import { headingAnchors, lineKinds } from '../core/markdown.mjs';
import { posixPath } from '../core/posix-path.mjs';
import { SPECIFIER_EXTENSIONS } from '../core/problems.mjs';

const JSON_OUTPUT = process.argv.slice(2).includes('--json');
const ROOT = projectRoot();
let config;
try {
  config = loadConfig(ROOT);
} catch (error) {
  if (!(error instanceof ConfigError)) throw error;
  console.error(`docs-check: ${error.message}`);
  process.exit(2);
}
const DOCS_DIR = config.docsDir;

/**
 * Paths a doc may name that are absent from a clean checkout. Every entry is a deliberate
 * statement that the path is generated or aspirational, not a typo — which is why it is a list in
 * the config and not a heuristic.
 */
const ABSENT_BY_DESIGN = config.absentByDesign;

/** Scripts a doc names while saying they do not exist. */
const ABSENT_SCRIPTS = config.absentScripts;

/**
 * Root-level files a doc has no reason to name unless they are real. Bare filenames elsewhere
 * (`store.ts`, `PascalCase.tsx`) are conventions or folder-relative and are not checked at all —
 * an earlier version did, and produced sixty false positives against a clean tree.
 */
const ROOT_FILES = config.rootFiles;

/** In the order they are printed. The last four are about what honest-docs itself adds. */
const CHECKS = ['links', 'anchors', 'paths', 'scripts', ...(initHasRun(ROOT) ? ['index', 'covers', 'updated', 'init'] : [])];

let findings = [];
/**
 * Records a finding, unless its check does not apply before init.
 *
 * `target` is the repo path a links, anchors or paths finding is about, kept with the doc's trailing
 * slash so a `logs/` pattern matches a folder that is not there: the finding is dropped at the end if
 * git ignores it. That is its only job.
 *
 * `related` are the repo paths besides `file` whose change can cause the finding — a link's target,
 * package.json for a script — so a caller can tell whether a change it knows of caused it. Kept apart
 * from `target`: a cause git ignores (package.json in some repos) must not drop the finding.
 */
const report = (check, file, line, message, { target, related = [] } = {}) => {
  if (CHECKS.includes(check)) findings.push({ check, file, line, message, target, related });
};

const inRepo = (p) => p !== '..' && !p.startsWith('../') && !isAbsolute(p);

// One git call for the doc set (core/doc-set.mjs: ignored files are not docs) and the covers match.
const LISTED = listRepoFiles(ROOT);
// On stderr with --json, where stdout carries only the JSON.
if (!LISTED)
  (JSON_OUTPUT ? console.error : console.log)(
    'docs-check: git unavailable, ignored files could not be told apart and covers globs not matched against files'
  );

const scanned = docSet(ROOT, config, docScope(ROOT, config, LISTED), LISTED);
for (const file of scanned.dangling) {
  // What the link pointed at, when that is in the repo: deleting or renaming it is what broke the link.
  const pointed = posixPath(relative(ROOT, resolve(ROOT, dirname(file), readlinkSync(join(ROOT, file)))));
  report('links', file, 0, 'symlink to a file that does not exist', { related: inRepo(pointed) ? [pointed] : [] });
}
const docs = scanned.docs.map((doc) => join(ROOT, doc));

/** File names in the repo, so a bare `store.ts:12` is known to name a file; without git none is. */
const BASENAMES = new Set((LISTED ?? []).map((file) => file.slice(file.lastIndexOf('/') + 1)));

/**
 * A folder renamed or deleted since the last commit is gone from the disk, and the docs naming it are
 * what must be reported: its name still makes a token a repo path.
 */
const COMMITTED_TOP_LEVEL = new Set(LISTED ? lastCommitTopLevel(ROOT) : []);

/** The docs directly in `dir`, for the index: the same set, so an ignored page needs no entry. */
const docsIn = (dir) =>
  docSet(ROOT, config, { dirs: [dir], files: [] }, LISTED)
    .docs.filter((doc) => !doc.slice(dir.length + 1).includes('/'))
    .map((doc) => doc.slice(dir.length + 1));

const headings = new Map(docs.map((doc) => [doc, headingAnchors(readFileSync(doc, 'utf8'))]));

/** A link's path or anchor as the browser reads it, or as written when it cannot be decoded. */
const decoded = (part) => {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
};

const LINK_TITLE = /(?:\s+(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\([^()]*\)))?\s*/.source;
/*
 * The angle-bracket form is what prettier writes for a path holding parentheses; a pattern that
 * stops at the first ")" reports `app/(tabs)/index.tsx` as missing.
 */
const INLINE_LINK = new RegExp(/\]\(\s*(?:<([^>]+)>|([^()\s]*(?:\([^()]*\)[^()\s]*)*))/.source + LINK_TITLE + /\)/.source, 'g');
/** `[label]: target`. A label starting with `^` is a footnote's, whose text is no target. */
const LINK_DEFINITION = new RegExp(/^\s*\[(?!\^|\s*\])(?:[^[\]\\]|\\.)+\]:\s*(?:<([^>]+)>|([^\s<]\S*))/.source + LINK_TITLE + '$');

/**
 * The link targets on a line of text, as written. A definition is read where it stands and a
 * `[a][ref]` use is not: without a definition GitHub shows it as plain text, so it is no broken link.
 */
function linkTargets(text) {
  const definition = text.match(LINK_DEFINITION);
  // Code spans are blanked first, so a link quoted as an example is not followed.
  const prose = text.replace(/`[^`\n]*`/g, (span) => ' '.repeat(span.length));
  const links = definition ? [definition] : [...prose.matchAll(INLINE_LINK)];
  return links.map((m) => (m[1] ?? m[2]).trim());
}

/**
 * A target that is no file in the repo: one with a URI scheme (`https:`, `data:`, `vscode:`), or
 * `//host/x`, another site. A single letter before the colon is a Windows drive, not a scheme. Nor is
 * a name with a dot, though a scheme may hold one: a file name with a line number (`beta.md:12`) is a
 * broken link, not an address.
 */
const EXTERNAL = /^(?:[a-z][a-z0-9+-]+:|\/\/)/i;

// Not every project has one; then every script a doc runs is reported, and none is no problem.
const pkg = existsSync(join(ROOT, 'package.json')) ? JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) : null;
const trimSlash = (p) => p.replace(/\/$/, '');
const isAbsentByDesign = (p) =>
  ABSENT_BY_DESIGN.map(trimSlash).some((a) => trimSlash(p) === a || trimSlash(p).startsWith(`${a}/`));

/** An import specifier is tried with each extension and as `<token>/index.<ext>` before it is reported. */
const resolvesAsSpecifier = (token) =>
  SPECIFIER_EXTENSIONS.some((ext) => existsSync(join(ROOT, `${token}${ext}`)) || existsSync(join(ROOT, token, `index${ext}`)));

/**
 * The `run` form of each package manager. Bare `yarn x` and `pnpm x` also run a dependency's binary
 * (`yarn tsc`), so a name missing from `scripts` there is no error, and they are not checked
 * (references/docs-check.md has the cost).
 *
 * A dot or a colon belongs to the name only with more of the name after it: a full stop ends the
 * sentence, a colon introduces what the script does. A name followed by `*`, `.*`, `:*` or `:<` is a
 * pattern (`build:*`, `build:<name>`) and is skipped. So is a name in capitals only, a placeholder: a
 * doc explaining the command writes `npm run X`, and until 0.2.4 no capital was read, so such docs
 * passed. After a flag nothing is read: in `pnpm run -F docs test` the word after it is the flag's value.
 */
const RUN_SCRIPT = /\b(npm|pnpm|yarn|bun) run (?!-)([\w:-]*[\w-](?:\.[\w:-]*[\w-])*)([.:]?\*|:<)?/g;
const PLACEHOLDER = /^[A-Z][A-Z0-9_-]*$/;

/*
 * A line number moves with every edit of the file, so a doc pointing at one rots fast and in
 * silence. It is reported, never rewritten: the author names the file, a symbol or a heading.
 */
const LINE_SPEC = /^(.+?):(\d+(?:[-,/]\d+)*(?::\d+)?)$/;
const LINE_ANCHOR = /^L\d+(?:-L\d+)?$/;
const lineNumber = (kind, token) => `line number in a ${kind}: ${token} — name the file, a symbol or a heading instead`;

for (const doc of docs) {
  const rel = posixPath(relative(ROOT, doc));
  const lines = withoutBom(readFileSync(doc, 'utf8')).split('\n');
  const kinds = lineKinds(lines);

  // A doc without the line is fine: the gate adds it when the agent next edits the doc. Of several, the
  // gate updates only the first, so the rest would keep an old date.
  if (keepsDate(rel, config)) {
    const dated = lines.filter((text) => LAST_UPDATED_LINE.test(text)).length;
    if (dated > 1) report('updated', rel, 0, `${dated} Last Updated lines, expected one`);
  }

  lines.forEach((text, i) => {
    const line = i + 1;

    // In a fenced code block a link is an example, shown as text; the paths and scripts there are checked below.
    for (const raw of kinds[i] === 'fence' ? [] : linkTargets(text)) {
      if (!raw || EXTERNAL.test(raw)) continue;
      const [target, anchor] = raw.split('#');
      // `/x` is a file from the repo root.
      const file = target ? resolve(target.startsWith('/') ? ROOT : dirname(doc), `./${decoded(target)}`) : doc;
      const targetPath = posixPath(relative(ROOT, file)) + (target.endsWith('/') ? '/' : '');
      if (target && !existsSync(file)) {
        if (!isAbsentByDesign(targetPath))
          report('links', rel, line, `no such file: ${target}`, { target: targetPath, related: [targetPath] });
        continue;
      }
      if (anchor && LINE_ANCHOR.test(anchor)) {
        report('anchors', rel, line, lineNumber('link', raw), { target: targetPath });
        continue;
      }
      if (anchor && headings.has(file) && !headings.get(file).has(decoded(anchor))) {
        report('anchors', rel, line, `no heading "#${anchor}" in ${target || 'this file'}`, {
          related: [targetPath],
        });
      }
    }

    for (const m of text.matchAll(/`([^`\n]+)`/g)) {
      const quoted = m[1].trim().replace(/\/$/, '');
      if (/[{}*<>?|\s]/.test(quoted) || quoted.includes('://') || quoted.startsWith('/')) continue;
      // `a.ts:12`, `a.ts:12-30`, `a.ts:43,60`, `a.ts:576/588`, `a.ts:12:5`: the path is checked,
      // the line reported.
      const lineSpec = quoted.match(LINE_SPEC);
      const token = lineSpec ? lineSpec[1] : quoted;

      const head = token.split('/')[0];
      const isRootFile = ROOT_FILES.includes(token);
      // `./config.js`, `../utils`: import specifiers quoted in prose, not repo paths.
      const isRepoPath =
        token.includes('/') && head !== '.' && head !== '..' && (existsSync(join(ROOT, head)) || COMMITTED_TOP_LEVEL.has(head));
      // Only with a line number: a bare `store.ts` alone is a convention (ROOT_FILES above), and
      // `localhost:8081` names no file in the repo.
      const isRepoFileName = lineSpec && !token.includes('/') && BASENAMES.has(token);
      if (!isRootFile && !isRepoPath && !isRepoFileName) continue;
      // A bare file name is one git lists, so never one it ignores.
      const target = isRepoFileName ? undefined : m[1].trim().endsWith('/') ? `${token}/` : token;
      if (!isRepoFileName && !existsSync(join(ROOT, token)) && !isAbsentByDesign(token) && !resolvesAsSpecifier(token))
        report('paths', rel, line, `no such path: ${token}`, { target, related: [token] });
      else if (lineSpec) report('paths', rel, line, lineNumber('path', quoted), { target });
    }

    for (const m of text.matchAll(RUN_SCRIPT)) {
      const [, , name, glob] = m;
      if (glob || PLACEHOLDER.test(name) || ABSENT_SCRIPTS.includes(name) || pkg?.scripts?.[name]) continue;
      report('scripts', rel, line, pkg ? `no npm script: ${name}` : `no npm script: ${name} — no package.json`, {
        related: ['package.json'],
      });
    }
  });
}

/*
 * A path git ignores exists on one machine and not on the next (local output appears once
 * something writes it), so a doc naming one gets no verdict either way, as with
 * absentByDesign. One call for all of them; a path outside the repo would fail it, and git cannot
 * ignore one anyway. Without git (said above) every finding stands.
 */
if (LISTED) {
  const targets = [...new Set(findings.map((f) => f.target).filter((p) => p && inRepo(p)))];
  const ignored = new Set(ignoredByGit(ROOT, targets).map((i) => i.file));
  findings = findings.filter((f) => !ignored.has(f.target));
}

const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const { file: INDEX_FILE, groups: INDEX_GROUPS, rulesHeading: RULES_HEADING } = config.index;

// Without the index file there is no index to compare: one problem, and the other checks still run.
if (!existsSync(join(ROOT, INDEX_FILE))) {
  report('index', INDEX_FILE, 0, 'not found');
} else {
  const claudeMd = readFileSync(join(ROOT, INDEX_FILE), 'utf8');
  const indexPattern = new RegExp(
    `${escapeRe(DOCS_DIR)}\\/(?:${INDEX_GROUPS.map(escapeRe).join('|')})\\/[\\w.-]+\\.md`,
    'g'
  );
  const indexed = new Set(INDEX_GROUPS.length > 0 ? (claudeMd.match(indexPattern) ?? []) : []);
  for (const group of INDEX_GROUPS) {
    for (const entry of docsIn(`${DOCS_DIR}/${group}`)) {
      const page = `${DOCS_DIR}/${group}/${entry}`;
      if (!indexed.has(page)) report('index', INDEX_FILE, 0, `page missing from the docs index: ${page}`, { related: [page] });
    }
  }
  for (const entry of indexed) {
    if (!existsSync(join(ROOT, entry)))
      report('index', INDEX_FILE, 0, `docs index lists a page that is gone: ${entry}`, { related: [entry] });
  }

  // Only the Rules section counts: the index file links a rule from other sections too, and a link
  // there does not put it in the index.
  const indexedRules = listedRules(rulesSection(claudeMd, RULES_HEADING)?.[0] ?? '');
  for (const entry of docsIn('.claude/rules')) {
    const rule = `.claude/rules/${entry}`;
    if (!indexedRules.has(rule))
      report('index', INDEX_FILE, 0, `rule missing from the ${RULES_HEADING} index: ${rule}`, { related: [rule] });
  }
  for (const entry of indexedRules) {
    if (!existsSync(join(ROOT, entry)))
      report('index', INDEX_FILE, 0, `${RULES_HEADING} index lists a rule that is gone: ${entry}`, { related: [entry] });
  }
}

// Reading the globs needs no git, so a key the parser cannot read fails even where git is missing.
const covers = readCovers(ROOT, config, LISTED);
for (const { doc, globs } of covers) {
  if (globs.length === 0) report('covers', doc, 0, 'covers: declared, but no glob could be read from it');
}

/*
 * Tracked and untracked-but-not-ignored, so a doc written alongside a feature not yet added to git
 * passes; the existsSync drops a file deleted from disk but still in the index.
 */
const repoFiles = LISTED?.filter((file) => existsSync(join(ROOT, file)));
if (repoFiles) {
  for (const { doc, globs, patterns } of covers) {
    globs.forEach((glob, i) => {
      if (!repoFiles.some((file) => patterns[i].test(file)))
        report('covers', doc, 0, `covers matches no file: ${glob}`);
    });
  }
}

// The docs rule stamped with this plugin version, and the current CLAUDE.md fragments.
for (const { file, message, related } of checkInit(ROOT, config)) report('init', file, 0, message, { related });

logEvent(ROOT, 'docs-check', {
  files: docs.length,
  problems: findings.length,
  byCheck: Object.fromEntries(
    CHECKS.map((check) => [check, findings.filter((f) => f.check === check).length]).filter(([, n]) => n > 0)
  ),
});

if (JSON_OUTPUT) {
  // No process.exit() here: on macOS a pipe is written asynchronously, and exiting would cut a long
  // list short. The exit code is 0 whatever was found; the caller reads the problems.
  const problems = findings.map((f) => ({ ...f, target: f.target ?? null }));
  console.log(JSON.stringify({ files: docs.length, problems }));
} else {
  if (findings.length === 0) {
    console.log(`docs-check: ${docs.length} files, no problems`);
    process.exit(0);
  }
  for (const check of CHECKS) {
    const group = findings.filter((f) => f.check === check);
    if (!group.length) continue;
    console.error(`\n  ${check} (${group.length})`);
    for (const f of group) console.error(`    ${f.file}${f.line ? `:${f.line}` : ''}  ${f.message}`);
  }
  console.error(`\ndocs-check: ${findings.length} problem(s) in ${docs.length} files\n`);
  process.exit(1);
}
