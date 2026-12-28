# docs-audit: a project without init

Only the truth of the docs is judged. These replace what `SKILL.md` says:

- Docs are the Markdown files `git ls-files -co --exclude-standard ':/*.md'` lists, except changelogs
  and files no longer on disk.
- Skip step 1, and propose no deletion in step 2: the project has not adopted the norm. Leave tables 2
  and 3 out of the report.
- In step 3 search with `git grep -n --untracked <symbol> -- ':/*.md'`.
- docs-check does not run, so judge what _What is judged_ leaves to it too: link paths, anchors,
  backticked paths, `npm run` names. One that points at nothing is an F, unless git ignores the path.
- End the report with one sentence: `/honest-docs:init` adds a rule on what docs should not hold, and
  the audit then checks that too.
