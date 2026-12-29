// The project's docs: the .md files under the scanned folders and root files that git tracks or would
// track (untracked, not ignored). An ignored doc is one person's notes, not the project's docs, so no
// check reads it and none blocks a turn over it. docs-check, docs-grep and readCovers all list docs
// here, so they cannot disagree about what a doc is. Before init docs-check and docs-grep read more:
// docScope, below.
//
// Without git (not a repo, no binary, a failing call) the folders are walked on disk instead, and the
// caller says that ignored files could not be told apart.
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { initHasRun, skippedPath } from './config.mjs';
import { posixPath } from './posix-path.mjs';

/**
 * Every path git tracks or would track, repo-relative, deleted ones included; null when git cannot
 * answer. One call serves the doc set and the `covers:` match.
 */
export function listRepoFiles(root) {
  try {
    return execFileSync('git', ['-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
      encoding: 'utf8',
      maxBuffer: 8 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .split('\0')
      .filter(Boolean);
  } catch {
    return null;
  }
}

/** The names at the top level of the last commit; empty when git cannot answer or there is no commit. */
export function lastCommitTopLevel(root) {
  try {
    return execFileSync('git', ['-C', root, 'ls-tree', '-z', '--name-only', 'HEAD'], {
      encoding: 'utf8',
      maxBuffer: 8 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .split('\0')
      .filter(Boolean);
  } catch {
    return [];
  }
}

const trimSlash = (p) => p.replace(/\/+$/, '');

/** A Markdown file that is neither a dependency's nor a changelog, which names what is gone. */
const isProjectDoc = (file) => {
  const segments = file.split('/');
  return file.endsWith('.md') && !segments.includes('node_modules') && segments.at(-1).toLowerCase() !== 'changelog.md';
};

/**
 * The `{ dirs, files }` docs-check and docs-grep pass to docSet: the config's `scan`, or before init,
 * when nothing says which files are docs, every project doc in `listed` (listRepoFiles(root)), except a
 * symlink to another of them (`CLAUDE.md` to `AGENTS.md`), which would be read twice. Without git
 * `scan` stands: a walk of the disk would take the docs of ignored folders for the project's.
 */
export function docScope(root, config, listed) {
  if (initHasRun(root) || !listed) return config.scan;
  const files = listed.filter(isProjectDoc);
  const named = new Set(files);
  // `root` may be reached through a symlink too, so both sides are real paths.
  const realRoot = realpathSync.native(root);
  const repeatsAnother = (file) => {
    const full = path.join(root, file);
    try {
      return lstatSync(full).isSymbolicLink() && named.has(posixPath(path.relative(realRoot, realpathSync.native(full))));
    } catch {
      // Gone from disk, or a symlink to nothing: docSet tells the two apart.
      return false;
    }
  };
  return { dirs: [], files: files.filter((file) => !repeatsAnother(file)) };
}

/**
 * The docs in `dirs` and the root `files` (default: the config's `scan`), repo-relative POSIX:
 * `{ docs, dangling, git }`. `dangling` are symlinks to nothing found there, for docs-check's `links`;
 * `git` is false when the disk walk stood in. `listed` is listRepoFiles(root), for a caller that has it.
 */
export function docSet(root, config, { dirs = config.scan.dirs, files = config.scan.files } = {}, listed = listRepoFiles(root)) {
  const skipped = skippedPath(config);
  const docs = new Set();
  const dangling = new Set();

  /** One path on disk: a doc, a symlink to nothing, or a folder to walk (git lists neither a symlinked folder's files nor a submodule's). */
  const visit = (rel) => {
    const full = path.join(root, rel);
    if (!existsSync(full)) {
      // A symlink to nothing would stop the run at statSync; a path deleted from disk is just gone.
      try {
        if (lstatSync(full).isSymbolicLink()) dangling.add(rel);
      } catch {}
      return;
    }
    if (!statSync(full).isDirectory()) {
      if (rel.endsWith('.md')) docs.add(rel);
      return;
    }
    for (const entry of readdirSync(full)) if (!skipped(`${rel}/${entry}`)) visit(`${rel}/${entry}`);
  };

  const scanned = dirs.map(trimSlash);
  if (listed) {
    // A Set: before init `files` can hold thousands of docs, and each repo file is looked up in it.
    const named = new Set(files);
    const inScope = (file) => named.has(file) || scanned.some((dir) => file === dir || file.startsWith(`${dir}/`));
    for (const file of listed.filter(inScope).sort()) visit(file);
  } else {
    for (const dir of scanned) if (existsSync(path.join(root, dir))) visit(dir);
    for (const file of files) visit(file);
  }
  return { docs: [...docs].map(posixPath), dangling: [...dangling].map(posixPath), git: listed !== null };
}
