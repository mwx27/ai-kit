# audit: two docs or more

Each doc is audited by a subagent of its own, so that one doc's code does not crowd out the next. You
launch them, settle what crosses docs, report and apply.

1. List the docs the arguments select. Above 5, ask with `AskUserQuestion` before launching anything:
   give the number of docs, and say that each takes a subagent of its own, in the runs measured about
   1 million tokens a doc for changed lines only, and 3.6 million for whole docs. Start only on a yes.
   Up to 5, say the number and start.
2. Launch one general-purpose subagent per doc, at most six at a time, with the prompt below. Replace
   `<skill_dir>` and `<plugin_root>` with their paths.
3. When all have replied, settle what they list under "Other docs": check it against the code, and give
   what is false a row in table 1 under the doc it stands in, unless that doc's own report already has it
   there or in a passage to delete.
4. See that every fact keeps a home. Two subagents can each list their copy for deletion because the other
   doc has it. For each row of tables 2 and 3 whose fact lives in another doc, check whether that passage
   is listed too. If it is, drop the row of the doc the fact belongs to. Without `--only-deletions`,
   judge what stays there as step 2 says, if it has no verdict yet.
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
   the "no." column empty, and then any `index`, `init` or `updated` problem of docs-check. Its four steps are not yours: no
   rounds, no numbers, no file, no `apply.md`. The session that launched you does them.
2. Where step 3 finds a sentence in another doc that is false, list it after your tables under "Other
   docs": doc, line, what it says, what the code says with `file:line`, the sentence instead.
3. Ask nothing, and open nothing under `node_modules/`: leave the U that wait on it as U, marked as the
   file says.
4. Your last message is the whole report, all its tables and lists, and nothing else.
~~~

If you cannot launch subagents, audit the docs yourself one at a time and say so above the short report.
