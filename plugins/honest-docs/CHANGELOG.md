# Changelog

All notable changes to the `honest-docs` plugin are documented here.

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/). It stays in the `0.x` range until the interface settles.

---

## [0.2.5] — 2026-12-29

Two commands and a flag have new names, and the old ones no longer work: `/honest-docs:update` is now `/honest-docs:upgrade`, `/honest-docs:docs-audit` is `/honest-docs:audit`, and the audit's `--changed` is `--uncommitted`. A project whose checks are still at 0.2.4 may tell you to run `/honest-docs:update`; run `/honest-docs:upgrade`.

Thanks to Martyna Kazimierczuk ([@NolaKa](https://github.com/NolaKa)): an audit that reports before it changes anything, works before init and checks its own fixes comes from her review of 0.2.3.

### Changed

- **The audit reports first and asks what to apply**, instead of changing docs as it goes. It shows a short numbered report, then asks: all, or only chosen numbers. When there are both deletions and fixes, it can stop between them so that each goes into a commit of its own, unless a doc to change already has uncommitted changes. `--fix` applies all without that question, only in the docs you asked it to check.
- **"All" deletes more than the audit used to delete by itself.** Besides the kinds the docs rule names, such as prop lists, it takes out passages whose fact another doc, a commit message or one place in the code already states. A reason, a trap or a warning stays, unless the doc that keeps the fact states it too. Other passages the rule would remove are left for you to decide.

### Added

- **A full report in a file**, one per doc, in `.claude/honest-docs-audit-reports/`, with the evidence for each number. Git ignores the folder, and the next audit of the doc overwrites its file.
- **The audit, docs-check and docs-grep work before `/honest-docs:init`.** They find the docs themselves: every Markdown file git does not ignore, except changelogs, what is under `node_modules/`, and a symlink to another of these files. `--all` also leaves out Markdown that is not about the repo, such as templates and test fixtures, and names those files.
- **Sentences that can be read two ways.** One that is false in one ordinary reading and true in the other is listed with both readings and a sentence that leaves only the true one, for you to decide.
- **A subagent per doc** when the audit covers two docs or more. Above 5 docs it says how many there are and asks before it starts.
- **A second check of the audit's own fixes**, by a subagent that did not write them.
- **The audit suggests the commit message**, in the style of your repo's history. It never commits.

### Fixed

- **Working `run` commands reported as missing scripts:** with a flag before the name (`npm run --silent build`), where the name is now not checked at all, with a colon after it (`npm run build:`), and with a placeholder after a colon (`npm run build:<name>`).

### Known limitations

- Before init, docs-check does not check the heading in a link to a doc that is a symlink to another doc ([`references/docs-check.md`](references/docs-check.md)).
- Two docs such as `_docs/a--b.md` and `_docs/a/b.md` share one report file, so the report written last replaces the other.

---

## [0.2.4] — 2026-12-28

After this update docs-check may report problems that were in your docs all along: it now reads links with a title, `[ref]: …` definitions, and script names that mix in capitals or dots, and it no longer takes a `#` line in a code block for a heading. They count as from before the session, so the end-of-turn check does not block on them, unless your own check script runs docs-check itself.

Thanks to Martyna Kazimierczuk ([@NolaKa](https://github.com/NolaKa)) for the review of 0.2.3 that this release started from.

### Changed

- **The Last Updated line is written only by the end-of-turn check.** A doc in the docs folder without the line gets it when the agent next edits the doc; [`references/hooks.md`](references/hooks.md#last-updated-stamps) names the few that do not. `/honest-docs:init` and `/honest-docs:update` no longer add lines to existing docs, and docs-check no longer fails a doc without one, only a doc with more than one.
- **A backticked path into a top-level folder that was renamed or deleted is reported**, until that change is committed. Before, such a path was skipped as soon as its first folder was gone.

### Added

- **`"lastUpdated": false`** in `.claude/honest-docs.json` turns the Last Updated line off. Run `/honest-docs:update` after changing it. Lines already in the docs folder are deleted only if you agree.
- **The README says** that the plugin needs Node 18 or later, where to start a session, and how to take the checks out of a project. CI runs the tests on Node 18 too.

### Fixed

- **Working links reported as broken:** to headings with letters outside English, to the second of two equal headings, to files with `%20` in the link, to a file from the repo root (`/README.md`), and to addresses such as `tel:`. A link inside a fenced code block is now an example and is not followed.
- **A nested repo, worktree, submodule or linked folder that `git status` listed turned off the tracking of everything Bash changed.** Now only what changes inside it is not tracked; a linked folder counts only when it points outside the project.
- **Wildcards inside braces in `covers:`** (`{src/**,lib/**}`) work. `**` there used to stop docs-check with an error.
- **A date line written `**Last Updated**:`** is recognised, instead of getting a second line above it.
- **A doc that is not UTF-8 is no longer rewritten** when it is dated, which damaged its characters.

### Known limitations

- Working links to some headings are still reported: underlined or indented ones, ones with closing `#`s, and ones holding a link or `_emphasis_` ([`references/docs-check.md`](references/docs-check.md)).
- A date in another form, such as `Last updated: 2026-01-01`, is not recognised, so the doc gets a second one ([`references/hooks.md`](references/hooks.md#last-updated-stamps)).
- A doc edited and committed within one turn is committed with its old date, or with none ([`references/hooks.md`](references/hooks.md#limits)).

---

## [0.2.3] — 2026-12-12

### Changed

- **A guard that cannot run is reported, and turns itself off.** When `guard.command` cannot start or is killed past 150 s, the stop still goes through with the changed files unverified, and you are now told why. After 2 such stops with no exit status from the guard between them, the guard is off for the rest of the session, a `/clear` or `--resume` included: later stops run docs-check alone. A new session runs the guard again.
- **You hear when the end-of-turn check stops blocking on problems already there.** When a stop takes the start set itself (hooks added mid-session, a first install, a session-start docs-check that failed, or `/honest-docs:update` mid-session), what the session had already broken counts as from before it and does not block for the rest of the session. The message now says so, with the count.
- **The reminder names a doc again after it is edited.** It used to name each doc once per session. Editing the doc arms it again, so the next change to code it covers names it once more; a doc named and not edited stays quiet.

### Added

- **An example guard** in [`references/guard.md`](references/guard.md): a script to adapt, never installed in a project, run by the plugin's tests.
- **A note when your guard still runs docs-check itself.** The gate already runs it, and a guard that runs it too blocks on every docs problem in the repo, not only the session's. You see the note at every stop while the guard's output has a `docs-check:` line.
- **More in the event log** (`events.jsonl`): the session in every event that has one, the docs a reminder named and an event when one of them is then edited, the window of a Bash call, and Bash calls that changed nothing.

### Fixed

- **A doc the gate gave up on no longer blocks a later turn that changes another file.** After the third identical failure the gate lets the stop through and leaves those files alone until they are edited again; a later stop that changed only other files blocked on the same problem again.
- **The event log keeps names only.** The `gate` event carried the text your guard printed after `GUARD_ERROR reason=`, and the message of an internal error. It now carries `guard-error` and `internal-error`; the text goes only to the gate's own log.

### Known limitations

- A file clean before a Bash call, then changed and committed inside it, is not attributed to the session, so a doc it breaks does not block ([`references/hooks.md`](references/hooks.md#limits)).

---

## [0.2.2] — 2026-11-25

### Added

- **`/honest-docs:init` asks whether to generate the app first in a project with no code yet.** App generators such as `create-next-app` and `create-expo-app` refuse a folder that holds files they do not expect, `CLAUDE.md` among them, so installing first would block them. Init now asks before writing anything; when you choose to generate the app first, it stops without writing and names the files that may make a generator refuse. A README, a licence, repository and editor settings (`.github/`, `.editorconfig`, `.nvmrc` and the like), `AGENTS.md` and Claude's own files do not count as code. Choosing to install anyway, or running `/honest-docs:init now`, goes on as before.
- **`/honest-docs:init` makes sure git will commit everything it writes, `CLAUDE.md` included.** When `.gitignore` would keep any of it out, init stops before writing and offers to change it: it asks what else in the ignored folder stays on this machine, proposes entries for just those instead of ignoring the whole folder, and offers to move personal entries of `.claude/settings.json` to `.claude/settings.local.json`. Nothing is written until git sees it all, or you cancel.
- **`/honest-docs:init` and `/honest-docs:update` end by suggesting the commit**, written like the commits already in the repo, or as two choices when the history shows no style yet. The install comes first; fixes to the docs problems it reports, and to text the install made untrue, go into a commit of their own. Nothing is staged or committed for you, and no commit is suggested while git ignores honest-docs' files.
- **An older docs policy of your own in `CLAUDE.md` is pointed out.** A paragraph that speaks of what a change made false, outside the passage init writes, is named with its line, and the agent offers to replace it with a pointer to the new passage. Nothing changes on its own, and you may keep it.

### Changed

- **The warning about a file git ignores explains a folder ignored as a whole.** A `!` line for a file inside an excluded folder does nothing, so init and update now say which lines let the folder's honest-docs files back in, for example after `.claude/` or `.claude/**` was added to `.gitignore` once the checks were installed. When the line is in a file outside the repo, your global excludes file or `.git/info/exclude`, it says what to add to the repo's `.gitignore` instead, which takes precedence.
- **The step after the docs problems tells the agent how to keep a name on purpose.** A script a doc names deliberately, such as a rejected alternative, goes into `absentScripts` in `.claude/honest-docs.json`, and a path missing on purpose into `absentByDesign`, instead of the sentence being rewritten.

---

## [0.2.1] — 2026-11-19

### Changed

- **The checks keep their working files in `.claude/honest-docs-state/`, which git ignores on its own.** It holds a `.gitignore` of its own, so setup no longer asks you to add `artifacts/` to yours. Install also adds the folder to `.prettierignore` when the project has one. A `stateDir` or `logDir` you set elsewhere stays where it is; init and update warn when git does not ignore it. The files earlier versions left in `artifacts/` are named once by update, never deleted.
- **`/honest-docs:init` asks which folder holds the docs about your code**, before it writes anything: `_docs/`, `docs/` or a docs folder the project already has. One option explains the choice, from [`references/docs-folder.md`](references/docs-folder.md). A docs folder chosen there that does not exist yet gets a note, not a warning.
- **`/honest-docs:init` creates a missing `CLAUDE.md`.** Next to an `AGENTS.md`, it starts the new file with `@AGENTS.md`: Claude Code reads `AGENTS.md` only where there is no `CLAUDE.md`, so without the import the agent would lose it. `/honest-docs:update` still stops on a missing `CLAUDE.md`, since someone removed it.

### Added

- **Sessions untouched for 30 days are removed** at session start. The logs stay.
- **`/honest-docs:init` refuses outside a git repository**, and init and update warn when the project has no `.gitignore` or leaves `node_modules/` unignored: the hooks look at every untracked file around each Bash call and would run out of time.

### Fixed

- **The warning about a missing docs folder says to run `/honest-docs:update`.** It said `init`, which refuses once the checks are installed.
- **A walk of the docs without git skips only honest-docs' own folders.** It skipped every folder named like their top one, so with the files under `.claude/` it would have skipped `.claude/rules/` as well.

---

## [0.2.0] — 2026-11-14

A project on 0.1.x moves by running `/honest-docs:init`, not `update`: there is no copy to update yet. Then commit what it wrote.

### Changed

- **The checks live in the project.** `/honest-docs:init` copies them into `.claude/honest-docs/` and adds their hooks to `.claude/settings.json`; both get committed. They then run for everyone who opens the project, at the version in the repo, with or without the plugin. The plugin keeps the `/honest-docs:` commands and a notice at session start.
- **The end-of-turn check blocks only on what the session itself broke.** It used to block on every docs problem in the repo and every changed file in the tree, so a turn could be sent back over problems that were there before, over edits you made in your editor, or over another session's work. Now it blocks only on a docs problem that is new since the session started and that comes from a file the session changed. New problems from elsewhere are named to you, not the agent. A session that only reads is never checked.

### Added

- **`/honest-docs:update`** brings the project's copy to the plugin's version, shows what changed in between, and leaves your config alone.
- **A notice at session start** when the project's copy is missing, older or newer than the plugin, naming what to run.
- **The agent learns at session start how many docs problems the repo has**, and that they do not block.
- **`docs-check.mjs --json`** prints the problems for a program to read, each with the files whose change can cause it.

### Removed

- **The `honest-docs-check`, `honest-docs-grep` and `honest-docs-init` commands.** Run `node .claude/honest-docs/scripts/docs-check.mjs`, `node .claude/honest-docs/scripts/docs-grep.mjs` and `/honest-docs:init` instead.

### Fixed

- **`covers:` is read from docs with Windows line endings.** Before, such a doc reported its `covers:` as unreadable, and the doc reminder never named it.
- **A turn that only deletes files is checked.** Deleting a file a doc names now blocks like any other change that breaks the doc.

---

## [0.1.8] — 2026-11-04

### Added

- **`/honest-docs:init` dates the docs that have no Last Updated line.** Each doc in the docs folder without one gets it under its title, dated by the doc's last commit, or by the time the file was last saved when it was never committed, and init lists every doc it dated. Before, a project with docs older than the plugin started with one `honest-docs-check` problem per doc. Docs in an `undated` folder and files git ignores are left alone, and so is a doc with no title, which init names in a warning.
- **`/honest-docs:init` ends with what `honest-docs-check` reports:** how many problems there are, and that the Stop gate blocks every turn that changes a file until they are fixed, or that there are none. You learn it right after setup, not from the first blocked turn. It replaces the general reminder that the check must pass.

### Changed

- **`honest-docs-check` no longer reports a path git ignores.** A doc naming `artifacts/…`, where the plugin keeps its own state, passed on a fresh clone and failed after the first session, and again differently on a machine with other local files there. A backticked path or a link target that git ignores is now skipped whether or not it exists on disk, so the result is the same on every machine. Without git it is checked as before.

### Fixed

- **`/honest-docs:init` updates its line for the docs rule in `CLAUDE.md`'s Rules section when the docs folder changes.** After moving `docsDir` from `_docs` to `docs`, the line still said `_docs/` while the rule said `docs/`. A line you wrote yourself that links the rule is left as it is, and init says so.

---

## [0.1.7] — 2026-10-16

### Added

- **`honest-docs-check` reports a line number in a doc.** A backticked `src/api.ts:42` (or `:12-30`, `:43,60`) and a link to `#L12` fail until the doc names the file, a symbol or a heading instead: line numbers move with every edit, so such a pointer goes stale without anyone noticing. Nothing is rewritten for you. A pointer to a file that is gone is still reported as a missing path.

### Changed

- **`honest-docs-check` and `honest-docs-grep` skip files git ignores.** A doc in an ignored folder, such as private notes or local examples, is no longer reported for broken links, a missing Last Updated line or a missing entry in the docs index, nor named by the doc reminder, so it never blocks anyone's stop. Without git both still read every file, and say they could not tell ignored ones apart; `honest-docs-grep` then searches instead of exiting 1.

---

## [0.1.6] — 2026-10-14

### Fixed

- **On Windows, paths are printed and logged with `/`, as on every other OS.** `honest-docs-check` reported `_docs\features\alpha.md:12`, and the instructions log wrote `.claude\rules\code-quality.md trigger=lib\utils\cn.ts`. Two checks misfired there as well: a doc in the docs folder without its Last Updated line passed unreported, and a link to a path under an `absentByDesign` entry was reported missing. A command the Stop gate tells you to run keeps your system's form.
- **`/honest-docs:init` no longer warns about a file that a negated pattern in your global gitignore (`core.excludesFile`) brings back** when the global gitignore's own path holds a colon, as `C:/…` does on Windows.

---

## [0.1.5] — 2026-10-12

### Added

- **`/honest-docs:init` lists the docs rule in `CLAUDE.md`'s Rules section**, so `honest-docs-check` no longer reports it missing from the index right after the first run. Without a Rules section it creates one, after `## honest-docs`.
- **`/honest-docs:init` warns, without stopping,** when the docs folder it expects does not exist — naming the folders that do hold Markdown files — and when git ignores a file it writes, which would then reach nobody else.
- **A project's guard can say it could not check.** A guard that exits non-zero with a line `GUARD_ERROR reason=<text>` no longer blocks the stop: the user is told why, and the files stay unchecked until the next stop. A `GUARD_FAIL` line still blocks.

### Changed

- **The docs rule no longer carries one project's content:** design node ids, the backlog, the logger server and the generated API contract are gone. Rules only your project needs go in a rule file of your own; the README says how.
- **`/honest-docs:docs-audit` no longer deletes design node ids on sight, nor proposes removing what an API contract answers**, since the docs rule no longer names either; it also reads the project's own docs rule, if there is one.
- **`honest-docs-check` checks `pnpm run`, `yarn run` and `bun run` as well as `npm run`.** Bare `yarn x` and `pnpm x` are not checked: they can run a dependency's program as well as a script.
- 0.1.5 changes the text of the docs rule: after updating, run `/honest-docs:init`.

### Fixed

- **A path written the way code imports it is not reported as missing:** `hooks/useAnalytics` passes when `hooks/useAnalytics.ts`, or a folder with an `index` file, exists.

---

## [0.1.4] — 2026-10-08

### Changed

- **Tool docs and modules the user never sees open with what they are for too.** The docs rule's opening paragraph covers a feature or tool doc; for a module with no user-facing behaviour it says what the module does for the rest of the app. A second example shows one.
- **A rule tied to file paths now also loads when Claude creates a matching file — but only after the file is written.** Observed in October 2026; in September only reading a file loaded one. The plugin's reference docs say so, and draw the consequence: what a new file needs at its first write belongs in `CLAUDE.md` or a skill, not in such a rule.
- 0.1.4 changes the text of the docs rule: after updating, run `/honest-docs:init`.

---

## [0.1.3] — 2026-10-08

### Fixed

- **The docs rule's example no longer says something false.** It said a phone never offers to fill in a code that arrives by email; since iOS 17 it does, from Apple Mail. The example is now a made-up feature that claims nothing about any platform.
- 0.1.3 changes the text of the docs rule: after updating, run `/honest-docs:init`.

---

## [0.1.2] — 2026-10-08

### Changed

- **A feature doc opens with what the feature is for.** The docs rule asks for one short paragraph for someone who does not know the app — what the feature does for the user and why it has this shape, a flow's steps as the user sees them — and keeps out what a redesign would make false: UI copy, values, layout. Traps and gotchas come after it.
- 0.1.2 changes the text of the docs rule (`.claude/rules/docs.md`): after updating, run `/honest-docs:init`; until then the Stop gate blocks on `init`.

---

## [0.1.1] — 2026-10-08

### Changed

- **The Stop gate runs `honest-docs-check` itself**, on every turn that changed anything, before the project's guard; a docs failure blocks and the guard does not run. Without `guard.command` the gate now runs docs-check alone and stamps Last Updated dates instead of doing nothing. A guard that still runs docs-check keeps working, at the cost of running it twice.
- Since the gate checks all the docs on every change, `honest-docs-check` must report no problems before the plugin is turned on; `/honest-docs:init` says so.
- **A broken `.claude/honest-docs.json` is reported** instead of switching the plugin off in silence: at the end of each turn the gate says which file is wrong and that nothing was checked, and `honest-docs-check`, `honest-docs-grep` and `honest-docs-init` stop with a one-line error instead of a stack trace. Any other failure of the gate is reported the same way, with its error, and still never blocks. A `guard.command` that is not a non-empty list of strings counts as a broken config instead of being read as no guard.
- **`/honest-docs:init` works in any project on its first run.** It used to stop with an error unless `CLAUDE.md` already held both passages it maintains; now it adds the missing ones at the end of the file under `## honest-docs`, and they can be moved anywhere after that.
- The Stop gate's one-line summary counts files in English (`3 files`) instead of Polish.
- **`honest-docs-check` compares what `/honest-docs:init` wrote with what it would write now, not version numbers**, so a plugin update that changes neither the docs rule nor the `CLAUDE.md` passages blocks nothing.
- 0.1.1 changes the text of the docs rule (`.claude/rules/docs.md`): after updating, run `/honest-docs:init`; until then the Stop gate blocks on `init`.

### Fixed

- **`honest-docs-check` works in a project without `package.json` or `CLAUDE.md`.** It used to stop with a Node error; now an `npm run` a doc names is reported when there is no `package.json`, a missing `CLAUDE.md` is one problem, and the other checks still run. A symlink to nothing in a scanned folder is reported instead of stopping the check.

---

## [0.1.0] — 2026-10-07

### Added

- **A Stop gate.** At the end of every turn it runs the project's own guard on the files the turn changed and sends a failure back to the agent instead of ending the turn. It gives up after three identical failures, never blocks in plan mode or on its own errors, and does nothing until the project sets `guard.command`.
- **Last Updated dates that keep themselves.** The gate rewrites a doc's `**Last Updated:**` line from the file's modification time whenever it checks that doc.
- **A doc reminder.** When code a doc lists in its `covers:` frontmatter changes, the agent is told to re-read that doc, once per doc per session. It never blocks.
- **A session baseline,** so the gate and the reminder ignore work that was already in the tree when the session started.
- **`honest-docs-check`,** which verifies that every link, anchor, path, `npm run` script, docs-index entry and `covers:` glob in the docs still resolves, that each doc has its date line, and that what `/honest-docs:init` wrote is current. It cannot tell whether a sentence is true.
- **`honest-docs-grep`,** which lists every doc line naming a symbol, for fixing what a change made false.
- **`/honest-docs:docs-audit`,** which checks what the docs claim against the code, fixes what is false and reports it.
- **`/honest-docs:init`,** which writes the docs rule and the project's config skeleton, and keeps two short passages in `CLAUDE.md` up to date.
- **An optional instruction log** (`instructionsLog: true`) recording when rules and skills enter a session and when it writes.
- Configuration in the project's `.claude/honest-docs.json`.

### Known limitations

- Without `guard.command` the gate does nothing at all, date stamps included.
- `honest-docs-check` fails with an error in a project that has no `package.json` or no `CLAUDE.md`.
- The gate cannot tell who changed a file, so an edit the user makes in their editor mid-session counts as the agent's.

Details: `references/` in the plugin.
