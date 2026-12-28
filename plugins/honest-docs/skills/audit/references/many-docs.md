# audit: two docs or more

Each doc is audited by a subagent of its own, so that one doc's code does not crowd out the next. You
launch them, settle what crosses docs, and report.

1. List the docs the arguments select. Above 5, ask with `AskUserQuestion` before launching anything:
   give the number of docs, and say that each takes a subagent of its own, in the runs measured about
   1 million tokens a doc for changed lines only, and 3.6 million for whole docs. Start only on a yes.
   Up to 5, say the number and start.
2. Launch one general-purpose subagent per doc, at most six at a time, with the prompt below. Replace
   `<skill_dir>` and `<plugin_root>` with their paths.
3. When all have replied, settle what they list under "Other docs": check it against the code, and fix
   the doc that is wrong.
4. Do what _Fixing_ in `SKILL.md` asks for once the edits are done: docs-check, then the check of the
   sentences written, theirs and yours.
5. Report as _Report_ in `SKILL.md` says, copying the subagents' rows as they are. Add what you
   fixed in step 3 to the same tables, under the doc you fixed. Leave table 4 out and say so. Name every
   doc whose subagent did not return a report. The rounds about `node_modules` are yours, once for all
   docs.

The prompt, `<flags>` being `--uncommitted` and `--report` where the user gave them:

~~~
Audit <doc> in this repo. Read `<skill_dir>/SKILL.md` in full with Read and carry it out yourself for
this one doc, as if it had been called with `<doc> <flags>`; with `--uncommitted`, only the doc's changed
lines, as the file says. In it `${CLAUDE_SKILL_DIR}` stands for `<skill_dir>` and
`${CLAUDE_PLUGIN_ROOT}` for `<plugin_root>`. Launch no subagents. Four things differ from the file:
1. Edit no doc but this one. Where step 3 finds another doc that disagrees, list it after your tables
   under "Other docs": doc, line, what it says, what the code says.
2. Do not run docs-check and do not have your fixes checked: the session that launched you does both.
   List every sentence and link you wrote after your tables under "Written", word for word.
3. Ask nothing, and open nothing under `node_modules/`: leave the U that wait on it as U, marked as the
   file says.
4. Your last message is the whole report, all its tables and lists, and nothing else.
~~~

If you cannot launch subagents, audit the docs yourself one at a time and say so in the report.
