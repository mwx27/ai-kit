---
name: audit
description: Audit docs against the code and each other, report what is false or forbidden, apply what the user picks.
argument-hint: '[--fix] [--uncommitted | --all | <doc>…]'
disable-model-invocation: true
---

# Docs audit

Arguments: $ARGUMENTS

Read every file — doc, code, config — with `Read`, never `cat`, `sed`, `head` or `tail`, even
where the session allows them. To see the lines around a `git diff` hunk, `Read` with an
offset and limit. Search with `git grep -n --untracked` — it covers new files and skips
`node_modules/` and other ignored files — without `-A`, `-B` or `-C`, then `Read` what it finds.

Run every command from the root of the repo (`git rev-parse --show-toplevel`). Where the session is in a
subfolder, put `cd <root> &&` in front of each: there `git grep` searches only that folder.

The audit reports first. Without `--fix`, change no file but the report files (_Report_) until the user has
answered the question what to apply.

## Scope

Paths below are the defaults. Where the project's `.claude/honest-docs.json` sets `docsDir`,
`undated`, `scan` or `docsAudit`, `Read` it first and use its values instead.

Docs are the Markdown files on disk that git does not ignore, under `_docs/` (not the `undated` folders),
`.claude/rules/` and `.claude/skills/`, plus `CLAUDE.md` and `README.md`.

The reference pages linked below write `<plugin_root>` for `${CLAUDE_PLUGIN_ROOT}` and `<skill_dir>`
for `${CLAUDE_SKILL_DIR}`.

- `<doc>…` — each named doc, every line.
- `--uncommitted` — every doc that `git diff HEAD --name-only --diff-filter=d` or
  `git ls-files -o --exclude-standard --full-name ':/*.md'` lists; only the changed lines
  (`git diff HEAD -U0`), a whole file if it is new. A changed line inside a code block, list, table
  or paragraph pulls in the whole block. In a repo without commits there is no `HEAD`, and that is every
  doc, every line.
- `--all` — every doc, every line.
- `--fix` — added to any line of this list: skip the question what to apply, and apply at once everything
  the report puts under "To delete" and "False", but only in the docs this list selects. What it found in
  another doc keeps its number and is left to the user. The questions about the number of docs and about
  `node_modules` are still asked.
- No argument — the file open in the editor, every line, if the IDE sent its path with the
  prompt and it is a doc. Anything else — no path, a code file, an unknown flag — ask which of
  `<doc>…`, `--uncommitted` and `--all`, and do nothing until answered.

`docs-check` and `docs-grep` below are `node .claude/honest-docs/scripts/docs-check.mjs` and
`node .claude/honest-docs/scripts/docs-grep.mjs`; where the project does not have those files, run
`node "${CLAUDE_PLUGIN_ROOT}/scripts/docs-check.mjs"` and `docs-grep.mjs` from the same folder.

The norm is what the project's `.claude/rules/docs.md`, and its own docs rule if it has one, say not to
write. Where there is no `.claude/rules/docs.md`, it is _Don't write_ in
[`docs.md`](${CLAUDE_PLUGIN_ROOT}/templates/docs.md). When you use that one, say once above the short report
that the deletions follow honest-docs' own docs rule, which `/honest-docs:init` would add to the project.

If the project has neither `.claude/honest-docs.json` nor `.claude/honest-docs/`, init has not run
there: `Read` [`without-init.md`](${CLAUDE_SKILL_DIR}/references/without-init.md) now. It says which
files are docs and what the norm covers.

With two docs or more in that scope, `Read` [`many-docs.md`](${CLAUDE_SKILL_DIR}/references/many-docs.md)
and follow it.

## What is judged

A claim is one fact the text states about this repo's code. A line can carry several: a symbol
named is one claim, each thing said about it another. In a code block, every line that names code
is a claim. A list that reads as complete claims to be complete. Not judged: what `docs-check`
verifies and does not report (link paths, anchors, backticked paths, `npm run` names; the full list and
its blind spots are in [`docs-check.md`](${CLAUDE_PLUGIN_ROOT}/references/docs-check.md)), rationale
with no fact about the code, facts about services outside the repo that the repo does not state itself
(a library is not a service: see step 2), history. A `covers:` or `paths:` glob is a claim too:
`docs-check` only proves a `covers:` glob matches something, and nothing checks `paths:` — judge
whether each names the code the doc or rule is about.

Nothing under `node_modules/` is opened — no `Read`, no `grep` of its contents — until the user
selects it in a round, the first step of _Report_: it is large and costly to read, it changes with every
install, and the norm keeps library basics out of docs. Before that, only list file names and count
their lines (`ls`, `find -name`, `wc -l`).

## Order of work, per doc

1. **The norm first, in `_docs/`.** What the norm says not to write goes false first, so it is listed
   for deletion whether true or not. Sort it into two lists.

   **To delete** — you decide:
   - what the norm names as a kind: a prop list, a folder layout, token values, `package.json` scripts,
     a code block whose lines are copied from a repo file, and a section on where the project stands
     (`Not implemented yet`, `What's not in scope`, a phased roadmap) unless it names what would change
     each answer;
   - a copy of a fact that fits another doc better, when you have read that doc and it states the fact, or of
     one that a commit message you have read states;
   - what one place in the code, a `file:line` you have read, shows in a minute to anyone who opens it.

   Of two docs that state a fact, the one about its subject keeps it: where someone about to change that code
   would look first, going by what the doc says it is for and by its `covers:`. If that is this doc, the copy
   here stays, and the row is for the copy in the other doc. A line in `.claude/rules/`, `.claude/skills/`,
   `CLAUDE.md` or `README.md` never makes a doc's passage the copy: it restates the doc.

   A passage that holds a reason, a trap or a warning is not on this list, unless the doc that keeps the
   fact, which you have read, states that reason, trap or warning too. If one sentence of a block holds it,
   only the rest goes. On neither list: the opening paragraph that says what a feature or module is for, a
   flow that takes more than one file to see, and a reason, a trap or a warning that a code comment states too,
   unless another doc that could keep it also states it. The norm asks for the first two; the third stays
   without a question.

   **Doubtful** — the user decides: whatever else the norm would remove. A fact with no other home, one
   that two docs could equally keep, library basics.

   Name what replaces a deleted passage: a link to the fact's one home, if the reader of this doc needs
   it, otherwise nothing. `Read` the target first and check it states the fact; if it only points on,
   link where the fact is. A target under `node_modules/` is not opened: the home is the library's name.

   If nothing but headings would be left of a doc, say so once above the short report. The audit removes no
   file: that, and the doc's line in the index, is for the user.

   What is to delete gets no verdict in step 2. If you saw that it is false, say so in its row and take
   its symbols through step 3 as for an F: the doc that keeps the fact may say the same. A doubtful passage
   may stay, so it does get one, and an F there has a row in table 1 as well.

   In `.claude/rules/`, `.claude/skills/`, `CLAUDE.md` and `README.md` a restatement of a doc is by
   design: skip this step, judge it like any other claim and check it agrees with the doc.
2. **Every remaining claim against the code.** Run docs-check once, before the first doc. A problem it
   reports on a line in scope, a line number in a path included, or in the `covers:` of a doc in scope is an
   F once you have checked it yourself. Any other problem gets no row, an `index`, `init` or `updated` one
   and one outside the lines in scope alike: name each once, at the end of the short report, and above five
   of one check give only their number.

   Check every item a claim names, not the first few. For a list that reads as complete, find the full
   set in the code — the array, union, switch, the calls — and compare item by item: a missing item
   leaves nothing to search for.
   Verdict **T** with the `file:line` of every item — for a complete list, of the whole set — **F** with the
   `file:line` that shows what the code does instead, **U** with why the repo cannot decide it, **R** when
   it depends on the reading (_Before an F_). When the repo states a fact the code does not otherwise show —
   an issue number or URL in a comment, a config value — it decides, except for what a library does (below):
   the doc agreeing is T, disagreeing is F, never U. Where the code does otherwise, the doc is an F, even
   when a comment agrees with it: list the comment among the code that looks wrong (_Report_). Only when
   other code, a test or a type needs what the doc says is it the code that looks wrong: then the sentence
   is no F and goes on that list, with both places.

   A claim about what a library does: judge the part about this repo's code against the code. The
   library's own behaviour is U, never T or F from memory, even where a comment in our code states
   it; where the doc and that comment disagree, say so in the evidence. In `_docs/`, if step 1
   does not keep the claim and it is neither our workaround for a trap in that library nor the reason a line
   of ours must stay, it is also a doubtful deletion (library basics). If it is one of those, and our code is right
   only if the library behaves as stated, and the library's source can decide it, write
   `waits on node_modules` in its "instead" column. An upstream bug cited by an issue stays U, with
   the issue as evidence: no source reading settles it.

3. **Doc against doc.** For every symbol in an F, run docs-grep with the symbols and check that the other
   docs, and the lines of this doc outside the scope, say the same. A sentence there that is F gets a row
   that names its doc.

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

## Report

When every doc is judged:

1. If any U waits on `node_modules`, `Read`
   [`node-modules.md`](${CLAUDE_SKILL_DIR}/references/node-modules.md) now and carry out its rounds.
2. Number the rows, as below the tables.
3. Write the full report to a file per doc: `Read`
   [`report-file.md`](${CLAUDE_SKILL_DIR}/references/report-file.md) and follow it. The tables do not go into
   the conversation.
4. `Read` [`apply.md`](${CLAUDE_SKILL_DIR}/references/apply.md) and follow it: the short report, the question
   what to apply, applying it and suggesting the commits. Where it has the new sentences checked, follow
   [`check-fixes.md`](${CLAUDE_SKILL_DIR}/references/check-fixes.md).

The full report has five tables per doc. The evidence in each row must let a reviewer check it without
redoing the search. "Instead" is the new sentence word for word, as it would stand in the doc:
only what is true now, no dated notes, no "previously".

1. Every F and every U: `no. | line | claim | verdict | evidence | instead` (for a U, nothing or
   `waits on node_modules`).
2. Everything to delete: `no. | lines | what goes | the rule in the norm | where the fact lives now, with
   file:line | instead` (a link, or nothing). "What goes" quotes the first and the last words of the passage and,
   word for word, every sentence between them that stays.
3. Everything doubtful: `no. | lines | what | the rule in the norm | where the fact lives, if anywhere |
   why it is not yours to decide | instead` (a link, or nothing).
4. Five T spread across the doc, one per section where it has five, or all of them if fewer, plus every
   T on a list that reads as complete: `line | claim | evidence`.
5. Every R: `no. | line | sentence | the reading that makes it false, with evidence | the reading that
   makes it true, with evidence | weight | instead`, where "instead" leaves only the true reading. The
   weight is **important** when code written on the false reading would be wrong or break something,
   **minor** when it costs a look at the code.

Numbers run once through the whole report, all docs together: first what is to delete, then every F,
then everything doubtful and every important R, last every minor R. A U and a T have none.

After the tables, list every place where the code or a comment looks wrong, with its `file:line`. For a
sentence that step 2 sent here, say that the doc was left as it is. The audit changes no code. Name any part
of a doc you did not get to.
