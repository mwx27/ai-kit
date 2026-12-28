# ask-repo

When work in one repo depends on another — an app and its API, a client and its backend — your agent can ask the other repo instead of guessing. A separate Claude session starts inside that repo, finds the answer in its code and hands it back. Follow-up questions continue the same session, so it does not search from scratch each time.

By default the session in the other repo gets only the tools for reading files, and none of your MCP servers. `--git` loosens this ([Limitations](#limitations)). The plugin needs `node` and `claude` on the PATH.

## Setup

1. Add the marketplace, if you have not yet, then install the plugin:

   ```
   /plugin marketplace add mwx27/ai-kit
   ```

   ```
   /plugin install ask-repo@mwx27-ai-kit
   ```

2. Register each repo you want to ask by a short name. Have the agent run, or ask it to:

   ```
   ask-repo --add api ~/dev/my-api
   ```

   Names are kept in `~/.config/ask-repo/registry.json`, outside every repo, so no personal path is ever committed. `ask-repo --list` shows them, `ask-repo --remove <name>` drops one.

## Use

Ask in plain words ("ask api how tokens are refreshed"), or run `/ask-repo:ask api "how are tokens refreshed?"`. The agent also asks on its own when a task needs a registered repo. `ask-repo --help` lists the options, among them `--git`, which also lets the session read the other repo's git history.

Answers are saved in `artifacts/ask-repo/` of the project you ask from, so the agent can look there before asking again. That folder ignores itself in git, and a conversation unused for 7 days is deleted the next time you ask the same repo.

## Limitations

Each question runs a full Claude session on your account. The `ask-repo` command works only inside Claude Code, not in your own terminal.

Hooks still run in that session, both yours and the other repo's, and a hook can do anything its script does, writing files included. Register only repos you trust.

With `--git` the session can also run git commands that read history. Two things are then forbidden only by its instructions, not blocked: a git option that writes a file, and any other command your own Claude Code settings already allow.

Changes are in [`CHANGELOG.md`](CHANGELOG.md).
