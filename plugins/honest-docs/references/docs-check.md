# Docs check

`node .claude/honest-docs/scripts/docs-check.mjs`, run from the project root, answers one question about every
Markdown file the config's `scan` names that git tracks or would track — by default the docs folder
(`docsDir`, `_docs/`), `.claude/rules/`, `.claude/skills/`, `CLAUDE.md` and `README.md`: **does
everything this text points at still exist?** Six checks ask that, a seventh, `updated`, that no
doc in the docs folder, outside `undated`, carries two Last Updated lines, and an eighth, `init`,
that what `/honest-docs:init` wrote is current — file reads, regexes and four git calls, no
dependencies, well under a second. Run from a terminal, it reports every problem and exits 1 on any.
The Stop gate runs it with `--json` on every stop with changes to check, before the project's guard,
and blocks only on a problem that is new and that the session caused
([`hooks.md`](hooks.md#what-blocks)).

The rule files are in scope for the same reason the docs are: they carry links and paths, they are
read as instructions, and a rule pointing at a file that moved is worse than a doc doing it — the
reader acts on it.

A file git ignores is skipped by every check, the `index` and `covers` ones included, and by
`docs-grep.mjs`: an ignored doc is one person's notes, not the project's docs, and must never
block anyone's turn. One list in `.claude/honest-docs/core/doc-set.mjs` serves them all. Without git — not
a repo, no binary, a failing call — the folders are walked on disk as before, ignored files
included, and one line says they could not be told apart.

**Before init**, in a project with neither `.claude/honest-docs.json` nor `.claude/honest-docs/`, both
scripts run from the plugin, `node <plugin_root>/scripts/docs-check.mjs`. Nothing there says which files
are docs, so they read every Markdown file git tracks or would track, except under `node_modules/`,
those named `changelog.md` in any case, since a changelog names what is gone, and a symlink to another of
these files, which would be read twice; a heading anchor in a link to that symlink is not checked. Only
`links`, `anchors`, `paths` and `scripts` are checked; the other four are about what honest-docs itself
adds. Without git the scripts read only the default places above.

The rule half of `index` reads only the Rules section of the index file: other sections link rules
as pointers, and a rule linked only there is still missing from the index.

| Check     | What must hold                                                                                                                                                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `links`   | every markdown link to a file, relative or from the repo root (`/x`), inline or a `[ref]: …` definition, resolves                                                                                                                                |
| `anchors` | every `#anchor` into a scanned page matches a heading in that page, and no link ends in a line anchor (`#L12`, `#L12-L30`)                                                                                                                       |
| `paths`   | every backticked repo path exists on disk, as written or as a JS/TS import specifier, and carries no line number (below)                                                                                                                         |
| `scripts` | every `npm run X`, `pnpm run X`, `yarn run X` and `bun run X` names a script in `package.json`                                                                                                                                                   |
| `index`   | the docs index in the index file (`index.file`, `CLAUDE.md` by default) and the `index.groups` folders under the docs folder (`features` and `tools`) agree, both ways; so do its Rules section (`index.rulesHeading`, `Rules`) and `.claude/rules/` |
| `covers`  | every glob in a doc's `covers:` frontmatter matches a file on disk that git tracks or would track, and the key holds one                                                                                                                         |
| `updated` | no page in the docs folder outside the `undated` folders (none by default) has more than one Last Updated line, `**Last Updated:**` or `**Last Updated**:`; not checked when `lastUpdated` is `false`                                            |
| `init`    | `.claude/rules/docs.md` exists and, its last line aside, reads as `/honest-docs:init` would write it now; the index file holds the current version of each fragment `/honest-docs:init` writes — the `Read` line and the docs policy — exactly once |

`updated` exists because the gate updates only the first Last Updated line of a doc
([`hooks.md`](hooks.md#last-updated-stamps)): a second one would keep an old date beside the right
one. A doc with no line passes.

`init` exists because the rule and the fragments are files the project edits, apart from the copy
that writes them. It compares text, never version numbers: the rule's last line, the stamp naming
the version that wrote it, is left out of the comparison, so an upgrade that changes neither the
rule nor a fragment reports nothing. Whitespace is ignored in the rule as in the fragments, so the project's
formatter may rewrap it. A fragment's current version is the newest file in
`.claude/honest-docs/templates/fragments/<name>/` not above the copy's version, and it counts as present
when its words appear in order with any whitespace between them, so a rewrap passes and a changed
word does not. Every problem it reports names the rule or the fragment that differs, and all but a
fragment present twice say what to run: `/honest-docs:upgrade` where the project holds a copy,
`/honest-docs:init` where it does not.

`covers` asks git for tracked plus untracked-but-not-ignored files, so a doc written with a feature
not yet added passes, and drops what is gone from disk, so a doc outliving its deleted code fails
before the deletion is staged. A `covers:` key the parser reads no glob from — `covers: []`, a
one-line value — is an error too: the parser reads only a block list, and a key it
cannot read would otherwise pass as a doc that covers nothing. That part is a plain file read;
without git only the matching is skipped, with one line of output. The globs are root-anchored and
may hold `*`, `**`, `?` and `{a,b}`, the last holding any of them; they are read by the same
`.claude/honest-docs/core/doc-covers.mjs` as the doc reminder
([`hooks.md`](hooks.md#the-doc-reminder)).

A path git ignores gets no verdict from `links`, `anchors` or `paths`, whether or not it is on disk,
as an `absentByDesign` entry gets none: whether it exists depends on the machine. A doc naming a
folder of local output, such as `artifacts/…`, passed on a fresh clone and failed once something
was written there. The paths are asked in one `git check-ignore` call, which
answers for paths that do not exist too; without git each one is checked as below.

A backticked path that does not exist as written is tried as an import specifier before it is
reported — with `.ts`, `.tsx`, `.js`, `.jsx` and `.mjs` appended, and as `<path>/index.<ext>` — so
`hooks/useAnalytics` passes when `hooks/useAnalytics.ts` exists.

A line number in a doc is a problem: it moves with every edit of the file, so the pointer rots fast
and in silence. A backticked `<path>:<lines>` — `a.ts:12`, `a.ts:12-30`, `a.ts:43,60`,
`a.ts:576/588`, and with a column, `a.ts:12:5` — is reported under `paths` when the path is a repo
path as above, or a bare file name that some file in the repo has (with git only); a missing path is
reported as missing instead. A link to a GitHub line anchor, `#L12` or `#L12-L30`, is reported under
`anchors`. Nothing is rewritten: the doc fails until it names the file, a symbol or a heading.
`localhost:8081` names no file and is left alone.

`scripts` checks only the `run` forms. A bare `yarn X` or `pnpm X` also runs a dependency's binary
(yarn's and pnpm's docs say so), so `yarn tsc` names no script, is no error, and is left alone.
`yarn run X` and `bun run X` can run a binary too (their docs say so), so a doc naming
`yarn run tsc` is reported. A name in capitals only (`npm run X`) is a placeholder and is left alone,
and so are a pattern (`build:*`, `build:<name>`) and a command with a flag before the name
(`npm run --silent build`), where the name cannot be told from the flag's value.

A project without `package.json` gets every script its docs run reported under `scripts`, as
`no package.json`, and nothing when they name none. Without the index file, `index` reports that
file as not found and nothing else, `init` reports its fragments missing, and the other checks run
as usual. A symlink to nothing in a scanned folder is reported under `links`.

## The `--json` output

`--json` prints `{ files, problems }` on stdout and exits 0 whatever it found (2 on a broken
config). Each problem carries `check`, `file` (the doc), `line` (0 for the whole file), `message`,
`target` and `related`. `related` names the other repo paths whose change can cause the problem; the
Stop gate takes a new problem as the session's when its doc or one of these paths is among the
session's changes ([`hooks.md`](hooks.md#what-blocks)). `target` is internal: it decides only
whether git ignores what the problem is about.

| Check     | Problem                          | `related`                                      |
| --------- | -------------------------------- | ---------------------------------------------- |
| `links`   | no such file                     | the link's target                              |
| `links`   | symlink to nothing               | what it pointed at, when that is in the repo   |
| `anchors` | no such heading                  | the page that should hold it                   |
| `anchors` | line anchor                      | none                                           |
| `paths`   | no such path                     | the path                                       |
| `paths`   | line number                      | none                                           |
| `scripts` | no such script                   | `package.json`                                 |
| `index`   | page or rule missing, or gone    | that page or rule                              |
| `index`   | index file not found             | none                                           |
| `covers`  | no glob read, or no file matched | none                                           |
| `updated` | more than one Last Updated line  | none                                           |
| `init`    | the rule missing or different    | `.claude/honest-docs.json`                     |
| `init`    | a fragment missing or repeated   | none                                           |

"None" means only an edit to the doc itself causes it. A `covers` glob matching no file is also
the session's when it deleted a file the glob matches.

## The two lists in the config

`absentByDesign` holds paths a doc may name that a clean checkout does not have: generated, vendored
per project or deliberately hypothetical. `absentScripts` does the same for a script a doc runs
while explaining why it does not exist. Both are empty by default. An entry in either is a statement
that the absence is intended — that is the point of writing them down rather than inferring.

## Traps it already encodes

Each of these produced false reports or hid a broken anchor before it was handled, and each will
bite a rewrite:

- **Anchor slugs keep the space where punctuation was.** GitHub deletes punctuation instead of
  replacing it, so `` ## Errors — `ApiError` `` becomes `#errors--apierror`, with two hyphens.
  Collapsing whitespace runs reports live anchors as broken.
- **Anchors follow GitHub's headings, with gaps.** Letters of every alphabet stay, percent-encoded in
  the link or not; a repeated heading gets `-1`, `-2`; a `#` line in a fence or frontmatter is no
  heading. Not read as GitHub does, so a working link to one is reported: a heading that is underlined
  (`===`, `---`) or indented, has closing `#`s, or holds a link or `_emphasis_`.
- **Links to paths with parentheses use the angle-bracket form** — `[x](<../app/(tabs)/index.tsx>)`,
  which is also what prettier writes. A pattern that stops at the first `)` reports those as missing.

## What it deliberately does not check

Bare filenames (`store.ts`, `PascalCase.tsx`) are conventions or folder-relative prose, and checking
them produced sixty false reports against a clean tree. Only tokens holding a `/` whose first
segment exists at the root, on disk or in the last commit, are treated as paths (then skipped if git
ignores them, above), plus the root-level names listed in `rootFiles` (empty by default): a doc
naming a root file that was never there is caught only when that name is on the list. One
consequence: a bare `types/` in a table cell is not checked, because a single segment could belong
to any folder. Once the rename or deletion of a top-level folder is committed, backticked paths into
it pass, so one made and committed within a turn is not seen there; a link or a `covers:` glob into
it is still reported.

Environment variable names were checked in an early version and dropped: code constants and worked
examples are indistinguishable from real keys, and a check that cries wolf gets neutered.

A link in a fenced code block is an example and is not followed, while paths and `run` names there
are checked. In a block made by indenting, links are followed too. A `[a][ref]` with no definition is
plain text on GitHub and is not reported.

## What it cannot catch

It verifies that references resolve, never that a sentence is true: a doc claiming a filter matches
on message text when the code uses a predicate passes every check here. Semantic drift needs a
reader — a person, or an agent running `/honest-docs:audit`.
