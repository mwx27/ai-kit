# audit: two docs or more

Each doc is audited by a subagent of its own, so that one doc's code does not crowd out the next.

1. List the docs the arguments select. Above 5, ask with `AskUserQuestion` before launching anything:
   give the number of docs, and say that each takes a subagent of its own, in the runs measured about
   1 million tokens a doc for changed lines only, and 3.6 million for whole docs. Start only on a yes.
   Up to 5, say the number and start.
2. Launch one general-purpose subagent per doc, at most six at a time, with the prompt below. Replace
   `<skill_dir>` and `<plugin_root>` with their paths.
3. When all have replied, settle what they list under "Other docs": check it yourself, and give it a row under
   the doc it stands in, in table 1 when it is false and in table 2 when it is a copy to delete, unless that
   doc's own report already has it there or in a passage to delete. Without `--only-deletions`, run docs-check
   yourself: a problem that is in no table is named as step 2 of `SKILL.md` says.
4. See that every fact keeps a home. Two subagents can each list their copy for deletion because the other
   doc has it. Group the rows of tables 2 and 3, of all docs, that state one fact, wherever a passage that
   one row names as the home is itself listed. Where one place in the code shows the fact in a minute, as
   step 1 of `SKILL.md` says, the code is the home of them all: name it in each row and drop none. Otherwise
   choose the doc that keeps it, as step 1 says, and where two fit equally, the one that says more. `Read`
   its passage to see that it states the fact, and drop its row. Whichever home the fact has, the code
   included, a reason, a trap or a warning in the group stays in one doc: in the chosen one if it states it,
   otherwise in the one it fits best, quoted in that row as what stays. In every other row of the group the
   chosen passage becomes the home, also in "instead", and a row that was doubtful only because either place
   fits moves to table 2. Without `--only-deletions`, judge what stays as step 2 says, if it has no verdict
   yet.
5. Go on with _Report_ in `SKILL.md`: the rounds about `node_modules`, the numbers, the files, the short
   report and the question are yours, once for all docs. A doc's file holds what its subagent returned, all its
   tables and lists, row by row and word for word, but for the numbers and what steps 3 and 4 and the rounds
   changed. Its "Other docs" list is not copied: a row that step 3 made from it goes into the file of the doc it
   stands in or, when that doc gets no file in this audit, where `<skill_dir>/references/report-file.md` says. A doc
   whose subagent did not return a report gets no file: name it above the short report, and say so when a file of an
   earlier audit of it is still there.
6. Apply the answer yourself, in all docs.

The prompt, `<flags>` being `--uncommitted` and `--only-deletions` where the user gave them:

~~~
Audit <doc> in this repo. Read `<skill_dir>/SKILL.md` in full with Read and carry it out yourself for
this one doc, as if it had been called with `<doc> <flags>`; with `--uncommitted`, only the doc's changed
lines, as the file says. In it `${CLAUDE_SKILL_DIR}` stands for `<skill_dir>` and
`${CLAUDE_PLUGIN_ROOT}` for `<plugin_root>`. Change no file and launch no subagents. Four things differ
from the file:
1. Of _Report_, write only the tables, the list of code that looks wrong and the parts you did not get to, with
   the "no." column empty. Its four steps are not yours: no rounds, no numbers, no file, no `apply.md`. Leave out
   the docs-check problems that get no row.
2. Where step 3 finds a sentence in another doc that is false, or step 1 a copy in another doc that should go,
   list it after your tables under "Other docs": doc, line, what it says, what is false or where the fact stays,
   with `file:line`, and what should stand there instead.
3. Ask nothing, and open nothing under `node_modules/`: leave the U that wait on it as U, marked as the
   file says.
4. Your last message is the whole report, all its tables and lists, and nothing else.
~~~

If you cannot launch subagents, audit the docs yourself one at a time and say so above the short report.
