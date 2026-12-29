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
5. Report as _Report_ in `SKILL.md` says: number the rows of all docs, copy them otherwise as they are,
   and leave table 4 out and say so. Name every doc whose subagent did not return a report. The rounds
   about `node_modules`, the short report and the question are yours, once for all docs.
6. Apply the answer yourself, in all docs.

The prompt, `<flags>` being `--uncommitted` and `--only-deletions` where the user gave them:

~~~
Audit <doc> in this repo. Read `<skill_dir>/SKILL.md` in full with Read and carry it out yourself for
this one doc, as if it had been called with `<doc> <flags>`; with `--uncommitted`, only the doc's changed
lines, as the file says. In it `${CLAUDE_SKILL_DIR}` stands for `<skill_dir>` and
`${CLAUDE_PLUGIN_ROOT}` for `<plugin_root>`. Change no file and launch no subagents. Four things differ
from the file:
1. Stop after the tables, the list of code that looks wrong and the parts you did not get to. Leave the
   "no." column empty and do not go on to `apply.md`: the session that launched you does the rest.
2. Where step 3 finds a sentence in another doc that is false, list it after your tables under "Other
   docs": doc, line, what it says, what the code says with `file:line`, the sentence instead.
3. Ask nothing, and open nothing under `node_modules/`: leave the U that wait on it as U, marked as the
   file says.
4. Your last message is the whole report, all its tables and lists, and nothing else.
~~~

If you cannot launch subagents, audit the docs yourself one at a time and say so in the report.
