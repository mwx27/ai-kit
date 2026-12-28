---
name: audit
description: Audit docs against the code and each other, fix what is false or forbidden, report it.
argument-hint: '[--report] [--uncommitted | --all | <doc>…]'
disable-model-invocation: true
---

# Docs audit

Arguments: $ARGUMENTS

Read every file — doc, code, config — with `Read`, never `cat`, `sed`, `head` or `tail`, even
where the session allows them. To see the lines around a `git diff` hunk, `Read` with an
offset and limit. Search with `git grep -n --untracked` — it covers new files and skips
`node_modules/` and other ignored files — without `-A`, `-B` or `-C`, then `Read` what it finds.

## Scope

Paths below are the defaults. Where the project's `.claude/honest-docs.json` sets `docsDir`,
`undated`, `scan` or `docsAudit`, `Read` it first and use its values instead.

Docs are the Markdown files under `_docs/` (not the `undated` folders), `.claude/rules/` and
`.claude/skills/`, plus `CLAUDE.md` and `README.md`.

The reference pages linked below write `<plugin_root>` for `${CLAUDE_PLUGIN_ROOT}` and `<skill_dir>`
for `${CLAUDE_SKILL_DIR}`.

- `<doc>…` — each named doc, every line.
- `--uncommitted` — every doc that differs from `HEAD` or is untracked; only the changed lines
  (`git diff HEAD -U0`), a whole file if it is new. A changed line inside a code block, list, table
  or paragraph pulls in the whole block.
- `--all` — every doc, every line.
- `--report` — added to any line of this list: change no file, whatever this file or a page it links
  says. Where it says to delete, replace or fix, write in the table what you would do. What
  step 1 would delete still gets its verdicts in step 2.
- No argument — the file open in the editor, every line, if the IDE sent its path with the
  prompt and it is a doc. Anything else — no path, a code file, an unknown flag — ask which of
  `<doc>…`, `--uncommitted` and `--all`, and do nothing until answered.

If the project has no `.claude/honest-docs/`, init has not run there: `Read`
[`without-init.md`](${CLAUDE_SKILL_DIR}/references/without-init.md) now. It changes the scope, the steps
and the report.

With two docs or more in that scope, `Read` [`many-docs.md`](${CLAUDE_SKILL_DIR}/references/many-docs.md)
and follow it.

## What is judged

A claim is one fact the text states about this repo's code. A line can carry several: a symbol
named is one claim, each thing said about it another. In a code block, every line that names code
is a claim. A list that reads as complete claims to be complete. Not judged: what `docs-check`
already verifies (link paths, anchors, backticked paths, `npm run` names; the full list and its
blind spots are in [`docs-check.md`](${CLAUDE_PLUGIN_ROOT}/references/docs-check.md)), rationale with no fact
about the code, facts about services outside the repo that the repo does not state itself (a
library is not a service: see step 2), history. A `covers:` or `paths:` glob is a claim too:
`docs-check` only proves a `covers:` glob matches something, and nothing checks `paths:` — judge
whether each names the code the doc or rule is about. When a rule loads, and why a glob that names
the wrong code fails silently, is in
[`instruction-channels.md`](${CLAUDE_PLUGIN_ROOT}/references/instruction-channels.md).

Nothing under `node_modules/` is opened — no `Read`, no `grep` of its contents — until the user
selects it in a round at the end of _Report_: it is large and costly to read, it changes with every
install, and the norm keeps library basics out of docs. Before that, only list file names and count
their lines (`ls`, `find -name`, `wc -l`).

## Order of work, per doc

1. **The norm first, in `_docs/`.** What the project's `.claude/rules/docs.md`, and its own docs
   rule if it has one, say not to write is the content that goes false first, so it goes whether
   true or not. Delete at once only what it names as a kind: a prop list, a folder layout, token
   values, `package.json` scripts, a code block whose lines are copied from a repo file, and a
   section on where the project stands (`Not implemented yet`, `What's not in scope`, a phased
   roadmap) unless it names what would change each answer. Replace it with a link to the fact's one
   home if it has one: `Read` the target first and check it states the fact; if it only points on,
   link where the fact is; if no file states it, it has no home. A target under `node_modules/` is
   not opened: the home is the library's name. The same holds for the link in table 3. Anything else
   the norm would remove — a copy of a fact with another home, library basics, what a component
   renders beyond the kinds above, what `git log` answers, an empty shell, whatever is re-derivable
   from the source — is only proposed. It stays in the doc and still gets a verdict in step 2, like
   any other claim; a proposed deletion that is F is fixed like any F and keeps its row in table 3.
   In `.claude/rules/`, `.claude/skills/`, `CLAUDE.md` and `README.md` a restatement of a doc is by
   design; judge it like any other claim and check it agrees with the doc.
2. **Every remaining claim against the code.** Check every item a claim names, not the first
   few. For a list that reads as complete, find the full set in the code — the array, union,
   switch, the calls — and compare item by item: a missing item leaves nothing to search for.
   Verdict **T** with the `file:line` of every item — for a complete list, of the whole set —
   **F** with the `file:line` that shows what the code does instead, **U** with why the repo
   cannot decide it, **R** when it depends on the reading (_Before an F_). When the repo states a
   fact the code does not otherwise show — an issue number or URL in a comment, a config value — it
   decides, except for what a library does (below): the doc agreeing is T, disagreeing is F, never
   U. Where the code does otherwise, the code wins; say so in the report.

   A claim about what a library does: judge the part about this repo's code against the code. The
   library's own behaviour is U, never T or F from memory, even where a comment in our code states
   it; where the doc and that comment disagree, say so in the evidence. In `_docs/`, if the claim
   is neither our workaround for a trap in that library nor the reason a line of ours must stay,
   it is also a proposed deletion (library basics). If it is one of those, and our code is right
   only if the library behaves as stated, and the library's source can decide it, write
   `waits on node_modules` in its action column. An upstream bug cited by an issue stays U, with
   the issue as evidence: no source reading settles it.

3. **Doc against doc.** For every symbol in a claim you changed, and every symbol in an F, run
   `node .claude/honest-docs/scripts/docs-grep.mjs <symbol>…` and check the other docs say the same.

## Before an F

- Search for what keeps the old name working: a rewrite, redirect, alias, re-export, barrel entry,
  config mapping. An old URL a rewrite still serves is not false.
- A doc names code by URL, route, event or component name as often as by path — find the file.
- One false line in a block: judge every line of the block. Rot hides a few lines from where a
  search lands.
- A step telling the reader to create something is not a claim that it exists.
- Narrower than it could be is not false: judge what the text states, not what it leaves out,
  unless it reads as complete. A label or wording you would improve on a true claim is a T.
- False in one ordinary reading and true in another is an **R**, not an F. A reading is ordinary when
  someone who opened the doc to work on this code could act on it. One you had to look for to save the
  sentence is not: a count, a value, a name, an "only" or a "never" that the code contradicts as
  written is an F.

## Fixing

- Edit with the `Edit` tool, one change per call — never a script — so each change is visible
  and logged.
- An F is replaced by the true sentence. The correction replaces the sentence — no dated notes,
  no "previously".
- A T, a U and an R stay as they are.
- Change docs only. If the code looks wrong and the doc right, say so in the report and leave both.
- Never touch a `Last Updated` line.
- When done, `node .claude/honest-docs/scripts/docs-check.mjs` must pass.
- Then have the sentences you wrote checked by someone who did not write them, as
  [`check-fixes.md`](${CLAUDE_SKILL_DIR}/references/check-fixes.md) says.

## Report

In the reply, per doc, five tables. The evidence in each row must let a reviewer check it without
redoing the search.

1. Every F and every U: `line | claim | verdict | evidence | action`.
2. Every deletion by the norm: `line | what went | the rule in docs.md | where the fact lives now`
   (a link, the library's name, or "nowhere — re-derivable from the source").
3. Every proposed deletion, left in the doc for the user to decide:
   `lines | what | the rule in docs.md | where the fact lives` (a link checked as step 1 says, the
   library's name for a library basic, or "nowhere — re-derivable from the source").
4. Five T spread across the doc, one per section where it has five, or all of them if fewer,
   plus every T on a list that reads as complete: `line | claim | evidence`.
5. Every R, left in the doc for the user to decide:
   `line | sentence | the reading that makes it false, with evidence | the reading that makes it true, with evidence`.

After the tables, list every place where the code or a comment looks wrong and was left as it is,
with its `file:line`.

Name any part of a doc you did not get to.

Last, after the last doc's tables, if any U waits on `node_modules`, `Read`
[`node-modules.md`](${CLAUDE_SKILL_DIR}/references/node-modules.md) and carry out its rounds.
