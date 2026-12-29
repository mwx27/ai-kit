# honest-docs

Your agent reads the docs. Make sure they're not lying. A plugin that keeps a project's docs and agent rules in step with its code:

- At the end of every turn in which the agent changed something, it checks the docs, then runs your project's own check script on the changed files. If the agent's changes broke a doc or fail the script, the agent has to fix them before handing back. Problems that were there before the session, or that came from someone else's edits, do not block; it tells you about new ones. It gives up after three identical failures rather than looping.
- When the agent changes a doc in your docs folder, it adds a `**Last Updated:**` line to it, or updates the one there, with the time the file actually changed. Docs you edit by hand keep their old date. You can [turn this off](#turn-off-the-last-updated-line-optional).
- When the agent changes code that a doc lists under `covers:`, it tells the agent to re-read that doc ([below](#link-a-doc-to-its-code)).

Whether a sentence is still true is something only a reader can judge: you, or the agent when you run `/honest-docs:audit`. The audit reads docs against the code, reports what is false and what should not be there, and applies what you choose ([Commands](#commands)).

The checks are installed into the project and committed with it, so they run for everyone who works on it, at the version in the repo. It needs `node` 18 or later and `git` on the PATH.

## Setup

1. Add the marketplace, if you have not yet, then install the plugin:

   ```
   /plugin marketplace add mwx27/ai-kit
   ```

   ```
   /plugin install honest-docs@mwx27-ai-kit
   ```

2. Turn it on in the project's `.claude/settings.json`:

   ```json
   { "enabledPlugins": { "honest-docs@mwx27-ai-kit": true } }
   ```

   If your install turned it on for every project, set the same entry to `false` in `~/.claude/settings.json`; the project's setting wins.

3. Prepare the project. It must be a git repository. In a new project, generate the app first (`create-next-app`, `create-expo-app`…) and commit it: those tools refuse a folder that already holds what init writes. In a project with no code yet, init asks about this before writing anything. Everything init writes, `CLAUDE.md` included, has to be committed; if your `.gitignore` would keep any of it out, init first helps you change it.

4. Run `/honest-docs:init`. It first asks which folder holds the docs about your code; [`references/docs-folder.md`](references/docs-folder.md) explains the choice and how to move the docs later. It ends by listing every file it wrote and saying how many docs problems the check finds; they do not block, but are worth fixing.

5. Commit what it wrote: `.claude/honest-docs/`, `.claude/settings.json` and the rest of its list. init ends by suggesting the commit, in the style of your repo's history; it never commits on its own.

Start Claude Code at the root of the repository. In a session started in a parent folder or a subfolder it does not read the project's hooks, so the checks do not run.

After a plugin update, the next session opens with a notice to run `/honest-docs:upgrade`; run it and commit again. A teammate needs no setup beyond pulling: the checks run from the repo. The plugin adds the notice and the `/honest-docs:` commands.

The docs rule is the plugin's and is rewritten on every `init` and `upgrade`. Rules only your project needs go in a rule file of your own, which the plugin never touches; [`references/instruction-channels.md`](references/instruction-channels.md#decisions) says how.

### What init writes

- `.claude/honest-docs/`: the checks themselves.
- `.claude/settings.json`: the hooks that run them, added to what is already there.
- `.claude/rules/docs.md`: the docs rule.
- `.claude/honest-docs.json`: a starter config.
- `CLAUDE.md`: two short passages, and a line listing the docs rule under `## Rules`. One passage tells the agent to fix docs its change made false, the other to read files only with the Read tool. If there is no `CLAUDE.md`, init creates it; beside an `AGENTS.md` it starts with `@AGENTS.md`, so Claude Code keeps reading that file.
- `.prettierignore`: entries for the honest-docs folders, only if the file already exists and does not cover them.

The checks keep their working files in `.claude/honest-docs-state/`, which git ignores without an entry in your `.gitignore`.

## Link a doc to its code

List the files a doc describes at the top of the doc, as paths or globs from the project root:

```markdown
---
covers:
  - src/auth/**
  - src/api/login.ts
---
```

Without `covers:`, a doc still gets the other checks, but no reminder when its code changes.

## Commands

| Command | What it does |
| --- | --- |
| `/honest-docs:init` | Installs the checks into the project. |
| `/honest-docs:upgrade` | Brings the project's checks to the version of the installed plugin. |
| `/honest-docs:audit` | Checks what the docs claim against the code and against each other, and looks for what the docs rule says not to keep in docs, such as prop lists and folder layouts, even when it is true. It reports with numbers, changing no doc, then asks what to apply: all, or only chosen numbers. The full report, with the evidence for each number, goes to `.claude/honest-docs-audit-reports/`, one file per doc, which git ignores and the next audit of the doc overwrites. A passage it is not sure can go, and a sentence that is true or false depending on how you read it, are left for you to decide. It suggests the commit message and never commits. `--fix` applies all in the docs you asked it to check, without asking what to apply, and tells you when another doc needs a fix too; `--only-deletions` looks only for what to delete and does not check what is true. It works before `/honest-docs:init` too. |
| `node .claude/honest-docs/scripts/docs-check.mjs` | Finds docs that point at files, headings, paths or scripts that no longer exist. |
| `node .claude/honest-docs/scripts/docs-grep.mjs <symbol>` | Lists every line of the docs and rules that names a symbol. |

## Connect your check script (optional)

To have the end-of-turn check also run your own checks, name the command in `.claude/honest-docs.json`:

```json
{ "guard": { "command": ["bash", "scripts/guard.sh"] } }
```

The end-of-turn check calls it with `--changed` and the files the agent changed, after the docs check; a non-zero exit means it failed. [`references/guard.md`](references/guard.md) has an example script. What the command must do, and every other setting, is in [`references/hooks.md`](references/hooks.md) and [`core/config.mjs`](core/config.mjs).

## Turn off the Last Updated line (optional)

Add `"lastUpdated": false` to `.claude/honest-docs.json`, then run `/honest-docs:upgrade`, which rewrites the docs rule to match. If docs in your docs folder still have the line, the agent asks whether to delete it, since nothing updates it any more.

## Uninstall

Disabling or uninstalling the plugin does not stop the checks: they are in the project, and run for everyone who works on it. To take them out, undo [what init wrote](#what-init-writes):

1. In `.claude/settings.json`, delete every hook that runs a script from `.claude/honest-docs/`. Do this first: a hook whose script is gone fails each time it runs.
2. Delete `.claude/honest-docs/`, `.claude/honest-docs-state/`, `.claude/honest-docs-audit-reports/`, `.claude/honest-docs.json` and `.claude/rules/docs.md`. If the config sets `stateDir` or `logDir`, delete what honest-docs wrote there too.
3. In `CLAUDE.md`, delete the two passages, the line listing the docs rule, and the headings `## honest-docs` and `## Rules` if nothing else is left under them. Delete the entries for the honest-docs folders from `.prettierignore`, and from any other ignore file or lint config they were added to.
4. Delete the plugin's entry from `enabledPlugins` in `.claude/settings.json`, and commit. If no other project uses the plugin, uninstall it too.

The Last Updated lines stay in your docs, and nothing updates them any more: delete them, or they go out of date.

## Limitations

The end-of-turn check tracks which files the agent changed, not which lines. If you edit by hand a file the agent has already changed in the session, or two agents work on the same files, it counts those edits as the agent's. The full list of such cases is in [`references/hooks.md`](references/hooks.md#limits).

Changes are in [`CHANGELOG.md`](CHANGELOG.md).
