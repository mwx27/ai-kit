# audit: a project without init

The same audit, except for these:

- **Docs** are the Markdown files `git ls-files -co --exclude-standard ':/*.md'` lists, except those named
  `changelog.md` in any case, those under `node_modules/`, those no longer on disk, and a symlink to another
  file of the list, such as a `CLAUDE.md` that points to `AGENTS.md`: where the user names it or has it
  open, audit the file it points to. With `--all`, leave out also what is not a doc about this repo, such as
  a template, a test fixture or a page the app shows, and name those files above the short report.
- **The norm** is _Don't write_ in `<plugin_root>/templates/docs.md`. A docs rule of the project's own
  counts too, and wins where the two disagree. Step 1, and what step 2 says of library basics in
  `_docs/`, cover every doc, wherever it is, except `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, any
  `README.md`, and everything under `.claude/` and `.github/`.
- **docs-check** has no config to tell it what is absent on purpose, so check three things before you
  call its problem an F. A script it calls missing may be in the `package.json` of a package, since it
  reads only the one in the root. A link that starts with a variable, such as `${CLAUDE_PLUGIN_ROOT}`,
  may work where the file is used. A line number in a path or link is an F only when that line does not
  show what the sentence says; otherwise it gets no row. It does not check `covers:` here: see for yourself
  that each glob matches a file.
- **Prettier** does not know the folder of the report files, which init would have told it to skip. If the project has a
  `.prettierignore` that does not cover `.claude/honest-docs-audit-reports/`, say once above the short report that
  it needs that line.
