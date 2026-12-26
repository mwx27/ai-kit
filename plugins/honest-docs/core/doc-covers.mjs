// The `covers:` frontmatter of the docs in docsDir — root-anchored globs of the code each doc
// describes. Read by core/reminder.mjs after a tool call changes files, by the gate for a deleted
// file's glob, and checked by scripts/docs-check.mjs, so they cannot disagree about what a doc covers.
//
// scripts/context-budget.mjs has its own matcher on purpose: it reproduces Claude Code's unanchored
// `paths:` matching, so the two are different semantics, not a duplicate.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { docSet } from './doc-set.mjs';

const escapeRe = (c) => (/[.+^${}()|[\]\\]/.test(c) ? `\\${c}` : c);

/** The globs a glob with braces stands for, one per option, nested ones included. A brace without its pair stays. */
function expandBraces(glob) {
  for (let open = glob.indexOf('{'); open !== -1; open = glob.indexOf('{', open + 1)) {
    const options = [];
    let depth = 0;
    let start = open + 1;
    for (let i = open; i < glob.length; i++) {
      const c = glob[i];
      if (c === '{') depth++;
      else if (c === '}') depth--;
      if (depth === 0 || (depth === 1 && c === ',')) {
        options.push(glob.slice(start, i));
        start = i + 1;
      }
      if (depth === 0) {
        const tails = expandBraces(glob.slice(start));
        return options.flatMap(expandBraces).flatMap((option) => tails.map((tail) => glob.slice(0, open) + option + tail));
      }
    }
  }
  return [glob];
}

/** A glob without braces as the source of a RegExp; a brace still in it is a literal character. */
function globSource(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      const slash = glob[i + 2] === '/';
      re += slash ? '(?:.*/)?' : '.*';
      i += slash ? 2 : 1;
    } else if (c === '*') {
      re += '[^/]*';
    } else if (c === '?') {
      re += '[^/]';
    } else {
      re += escapeRe(c);
    }
  }
  return re;
}

// Glob → RegExp for repo-relative POSIX paths, anchored at the root: **, *, ?, {a,b}. An option in
// braces may hold any of them, braces included, and means what it would written out in its place:
// `{src/**,lib}/x.ts` is `src/**/x.ts` or `lib/x.ts`. A brace without its pair is literal.
export function globToRegExp(glob) {
  return new RegExp(`^(?:${expandBraces(glob).map(globSource).join('|')})$`);
}

/** The `covers:` list out of a doc's YAML frontmatter. Only the one key is needed, so no YAML parser. */
function coversOf(text) {
  const frontmatter = text.match(/^---\n([\s\S]*?)\n---/);
  const globs = [];
  if (!frontmatter) return globs;

  let inCovers = false;
  for (const line of frontmatter[1].split('\n')) {
    if (/^covers:\s*$/.test(line)) {
      inCovers = true;
      continue;
    }
    if (!inCovers) continue;
    const item = line.match(/^\s*-\s*['"]?(.+?)['"]?\s*$/);
    if (item) globs.push(item[1]);
    else if (line.trim() !== '') inCovers = false;
  }
  return globs;
}

/**
 * A `covers:` key anywhere in a frontmatter block — what the doc meant to declare, whether or not
 * coversOf could read a glob out of it.
 */
const declaresCovers = (text) => /^covers:/m.test(text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '');

/**
 * Every doc in docsDir (core/doc-set.mjs: ignored ones left out) that declares `covers:`, with its
 * globs compiled. `globs` is empty when the key is there in a form coversOf does not read
 * (`covers: []`, a one-line value). The text is read with CRLF turned into LF, so a Windows checkout
 * gives the same globs. `listed` is listRepoFiles(root), for a caller that has it.
 */
export function readCovers(root, config, listed) {
  return docSet(root, config, { dirs: [config.docsDir], files: [] }, listed)
    .docs.map((doc) => {
      const text = readFileSync(path.join(root, doc), 'utf8').replace(/\r\n/g, '\n');
      const globs = coversOf(text);
      return {
        doc,
        declared: globs.length > 0 || declaresCovers(text),
        globs,
        patterns: globs.map(globToRegExp),
      };
    })
    .filter(({ declared }) => declared);
}

export const isDoc = (file, docsDir) => file.startsWith(`${docsDir}/`) && file.endsWith('.md');
