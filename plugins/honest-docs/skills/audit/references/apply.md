# audit: the short report, the question, and applying the answer

## The short report

It stands right above the question: in the language of the conversation, one line per number, in this shape.
With several docs in the audit each line starts with its doc, and the last line names the folder. A row for
a doc outside the audit stands after the others of its kind, under a line that names that doc. Leave out a
heading, a count or a line with nothing to say.

~~~
_docs/auth.md: 4 deletions, 3 false, 2 for you to decide

To delete
1  l. 12-20, prop list · in LoginForm.tsx:8
…
False, to fix
5  l. 23, a session lasts 30 days → 14 days, config.ts:9
…
Also in _docs/api.md, which you did not ask to check
7  l. 41, a session lasts 30 days → 14 days, config.ts:9

For you to decide, not part of "all"
8  l. 58, delete? · api.md:30 states the same fact, either place fits
9  l. 70, two readings · "signing out clears the data" → "signing out removes the token, the cache stays"

Minor sentences with two readings: 3 (10-12). Not decidable from the repo: 2.
Code that looks wrong: config.ts:40, the comment says 30 days.
Not read to the end: l. 210-260.
docs-check, not part of the audit: CLAUDE.md does not list _docs/new.md.
Full report: .claude/honest-docs-audit-reports/_docs--auth.report.md
~~~

If nothing has a number, say so, give the lines that follow the numbers, and stop.

## The question

With `--fix`, neither ask this nor suggest `git add`: apply all, without a stop.

If a doc with a number has changes that are not staged (`git status --short`), suggest above the question,
with the command, that the user first runs `git add` on it: `git diff` then shows only what the audit
changed. Never run it yourself. Leave out a doc that has staged changes as well, since the command would
undo how the user split them.

Then ask one question with `AskUserQuestion`, in the language of the conversation, with the numbers
of this report in place of the ones here:

"What should I apply?"

1. **All, in separate commits (Recommended)**: Deletions 1-4 first. I wait for you to commit them, then
   make fixes 5-7.
2. **All, in one commit**: Deletions 1-4 and fixes 5-7 right away, you commit them together.
3. **Only chosen numbers**: Each number does what the report says next to it: 1-4 delete, 5-7 fix. Type
   them below, e.g. 1, 2, 6. If you pick both kinds, I stop for a commit after the deletions.

"All" is what stands under "To delete" and "False". There is nothing to split when only one of the two has
anything, or when a doc to change already differs from `HEAD` (`git status --short`), since a commit of the
deletions would take those changes along. Then leave the first answer out, and call the second **All
(Recommended)**, and name no commit in it or in its description; in the second case its description adds that
the docs already hold uncommitted changes. In both cases the last sentence of the third answer goes too. When
neither has anything, ask in one sentence for the numbers to apply.

The user may also type numbers, "all and 8", or "nothing". If they pick the third answer without
numbers, ask for them. On "nothing", or when they dismiss the question, change no file and close as _The
last message_ says.

## Applying

Unless you have run docs-check yourself in this audit, run it before the first edit, to know what it
reported then. A subagent's run does not count.

1. Deletions first, in every doc: the chosen numbers from "To delete", and the doubtful ones chosen.
   Run docs-check and repair the links the deletions broke, in whatever doc they are: point each at what
   replaced the passage or, where nothing did, keep its words and drop the link. With `--fix`, change no doc
   outside the audit for this: where one links to a heading of the passage, keep that heading, and under it
   say where the fact lives now.
2. In separate commits, stop here: suggest the commit and wait until the user says to go on. Chosen
   numbers that hold both deletions and fixes go in separate commits too, unless the question left that
   answer out because a doc already differed from `HEAD`.
3. Then the fixes in what is left: each chosen F, and each chosen R, is replaced by its "instead". Skip one
   whose sentence went with a deletion.
4. Run docs-check. It may report nothing that it did not report before the first edit, and none of the
   problems you fixed.
5. Have the sentences you wrote checked by someone who did not write them, as
   `<skill_dir>/references/check-fixes.md` says. A link that only replaces a deletion needs no second
   check: its target was read for the report.
6. Suggest the commit.

Edit with the `Edit` tool, one change per call, never a script, so each change is visible and logged.
Find a passage by its text, since the lines have moved. If it no longer reads as in the report, leave it
and say so. Change docs only, and never a `Last Updated` line.

## The last message

What was applied, by number, and what was left. Then every change the report did not show, with its doc: a
sentence corrected after the check, word for word, and each repaired link. Name a doc of which only headings
are left. What stood under "To delete" and was not chosen, and after `--only-deletions` a doubtful passage
too, stays in the doc, and nobody checked whether it is true: say which, and offer to check it. After
`--fix`, name what is left for the user to decide, by number, and offer to apply the numbers they type.
Begin with the docs outside the audit: say plainly that each needs a fix too, what is wrong there and what
would stand there instead.

## The commit message

Suggest it and never stage or commit. One line, in the style of the titles in `git log --oneline -20`,
or a Conventional Commit when they show no style. For deletions it names what went and why it could go:
`docs(auth): drop props, layout and scripts the code already shows`. When a doc already held uncommitted
changes, say so, and that the message covers only the audit's part. If the user's changes are all staged and the
audit's are not, add that they can commit their own first and the audit's after.
