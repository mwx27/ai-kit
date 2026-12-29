# audit: the full report, in files

One file per doc that was audited, in `.claude/honest-docs-audit-reports/` in the root of the repo, for whoever
wants the evidence behind a line of the short report. What the user has to decide is in the conversation, not
here. An F found in a doc that was not audited gets no file of its own, which would replace that doc's last full
report: its row goes under "Other docs" in the file of the doc that led to it, with the name of its doc.

1. If the folder has no `.gitignore` or is not there yet, `Write` its `.gitignore` first, with the single line `*`. It
   keeps the folder, itself included, out of git and out of `git grep`, whatever the project's `.gitignore` says.
2. `Write` each doc's file. Its name is the doc's path from the root of the repo with every `/` turned into `--`, and
   `.report.md` in place of `.md`: `_docs/auth.md` gives `_docs--auth.report.md`. A report must not be called
   `CLAUDE.md`, which Claude Code would load as instructions.
3. A report of an earlier audit of the doc is overwritten. Take nothing from it.

The file starts like this, with the output of `date +%F` and `git rev-parse --short HEAD`, and the flags the
audit was called with, or "every line" when there were none:

~~~
# Audit of _docs/auth.md

2026-03-14, at a1b2c3d, `--uncommitted`. What was true then; this is not a doc and nothing keeps it up to date.
~~~

Then come the tables and the lists after them, as _Report_ in `SKILL.md` says, with the numbers in. Every row
is there in full: nothing is shortened, summed up or left out because there is much of it. A table without
rows is one line that says so. After `--only-deletions` the file holds only tables 2 and 3, and a line saying that
nobody checked what is true. The file is not changed again, whatever the user then chooses to apply.

If the write of a report is refused, put that doc's tables in the conversation, above the short report, and say why
they are there. If it is the write of the `.gitignore`, write no report at all and do the same for every doc: git
would show the files. Say too when a file of an earlier audit is still there, and name in the last line of the short
report only what was written.
