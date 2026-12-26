// core/doc-covers.mjs, globToRegExp by direct calls: which repo paths a `covers:` glob matches.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { globToRegExp } from '../core/doc-covers.mjs';

for (const [glob, matching, others] of [
  // Without braces.
  ['src/**', ['src/a.ts', 'src/a/b.ts'], ['src', 'lib/a.ts', 'app/src/a.ts']],
  ['src/**/x.ts', ['src/x.ts', 'src/a/x.ts', 'src/a/b/x.ts'], ['src/ax.ts', 'x.ts']],
  ['src/*.ts', ['src/a.ts', 'src/a.b.ts'], ['src/a/b.ts', 'src/a.tsx', 'app/src/a.ts']],
  ['src/a?.ts', ['src/ab.ts'], ['src/a.ts', 'src/abc.ts', 'src/a/.ts']],
  // With braces.
  ['{src/*.ts,lib/*.ts}', ['src/a.ts', 'lib/b.ts'], ['src/a/b.ts', 'app/a.ts', 'src/a.tsx', 'app/lib/b.ts', 'src/a.ts/b']],
  ['{src/**,lib}/x.ts', ['src/x.ts', 'src/a/x.ts', 'lib/x.ts'], ['lib/a/x.ts', 'src/ax.ts', 'x.ts']],
  ['src/**/*.{ts,tsx}', ['src/a.ts', 'src/a/b.tsx'], ['src/a.js', 'src/a.tsxx', 'lib/a.ts']],
  ['src/{a?,b}.ts', ['src/ab.ts', 'src/b.ts'], ['src/a.ts', 'src/a?c.ts', 'src/bb.ts']],
  ['src/a{,.test}.ts', ['src/a.ts', 'src/a.test.ts'], ['src/a.testts', 'src/aXtest.ts']],
  ['src/{a,{b,c}/*}.ts', ['src/a.ts', 'src/b/x.ts', 'src/c/x.ts'], ['src/b.ts', 'src/a/x.ts', 'src/b/x/y.ts', 'src/d/x.ts']],
  ['app/(tabs)/{index,a.b}.tsx', ['app/(tabs)/index.tsx', 'app/(tabs)/a.b.tsx'], ['app/(tabs)/aXb.tsx', 'app/tabs/index.tsx']],
  ['src/{a}.ts', ['src/a.ts'], ['src/{a}.ts', 'src/b.ts']],
  // A brace without its pair is a character like any other.
  ['src/{a.ts', ['src/{a.ts'], ['src/a.ts']],
  ['src/a}.ts', ['src/a}.ts'], ['src/a.ts']],
]) {
  test(`globToRegExp: ${glob}`, () => {
    const pattern = globToRegExp(glob);
    for (const file of matching) assert.ok(pattern.test(file), `${glob} should match ${file}`);
    for (const file of others) assert.ok(!pattern.test(file), `${glob} should not match ${file}`);
  });
}
