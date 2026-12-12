# An example guard

The guard is the project's own command, `guard.command` in `.claude/honest-docs.json`. The rules it
keeps are in [`hooks.md`](hooks.md#the-guard-contract) and not repeated here. What follows is a
made-up example to adapt, not a file to copy: install never puts it in a project.

```js
// scripts/guard.mjs, run as `node scripts/guard.mjs`.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

// The project's own checks, in order. `files` says whether a check gets the changed files.
const CHECKS = [
  { name: 'lint', script: 'tools/lint.mjs', files: true },
  { name: 'types', script: 'tools/types.mjs', files: false },
];

// The files after `--changed`; none without it, so run by hand, lint checks the whole project.
const at = process.argv.indexOf('--changed');
const changed = at === -1 ? [] : process.argv.slice(at + 1);

function guard() {
  if (!existsSync('node_modules')) {
    console.log('GUARD_ERROR reason=node_modules missing: install the dependencies');
    return 1;
  }
  for (const check of CHECKS) {
    const run = spawnSync(process.execPath, [check.script, ...(check.files ? changed : [])], {
      encoding: 'utf8',
      maxBuffer: 8 * 1024 * 1024, // as much of the guard's output as the gate reads
    });
    if (run.error || run.status === null) {
      console.log(`GUARD_ERROR reason=${check.name} could not run (${run.error?.code ?? 'killed'})`);
      return 1;
    }
    if (run.status !== 0) {
      console.log('=== Error details ===');
      process.stdout.write(`${run.stdout}${run.stderr}`);
      console.log(`GUARD_FAIL check=${check.name} files=${changed.length}`);
      return 1;
    }
  }
  return 0;
}

// Not process.exit(): exiting right after a write can cut piped output short.
process.exitCode = guard();
```

- Replace `CHECKS` with the project's own.
