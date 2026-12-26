// core/markdown.mjs by direct calls: which lines are frontmatter, fence or text, and the anchors of
// the headings. What docs-check and init do with them is in their own tests.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { headingAnchors, lineKinds } from '../core/markdown.mjs';

const SHORT = { frontmatter: 'm', fence: 'f', text: 't' };

for (const [what, lines, kinds] of [
  ['frontmatter, both markers included', ['---', 'a: 1', '---', 'x'], 'mmmt'],
  ['a first --- with no second one is text', ['---', '# A', 'x'], 'ttt'],
  ['a --- pair further down is text', ['x', '---', 'a: 1', '---'], 'tttt'],
  ['a fence marker in frontmatter opens nothing', ['---', '```', '---', 'x'], 'mmmt'],
  ['a backtick fence, both markers included', ['x', '```sh', '# c', '```', 'x'], 'tffft'],
  ['a tilde fence, backticks allowed on its opening line', ['~~~ `a`', 'x', '~~~', 'x'], 'ffft'],
  ['two backticks open nothing', ['``', 'x'], 'tt'],
  ['an inline code line starting with three backticks opens nothing', ['```a``` is code', 'x'], 'tt'],
  ['a shorter marker does not close', ['````', '```', 'x', '```', '````', 'x'], 'ffffft'],
  ['a longer marker closes', ['```', 'x', '`````', 'x'], 'ffft'],
  ['the other character does not close', ['```', '~~~', '```', 'x'], 'ffft'],
  ['a marker with a language does not close', ['```', '```sh', '```', 'x'], 'ffft'],
  ['spaces after the closing marker', ['```', 'x', '```  ', 'x'], 'ffft'],
  ['a fence indented in a list', ['- a', '', '    ```sh', '    # c', '    ```', '- b'], 'ttffft'],
  ['a fence never closed runs to the end', ['x', '```', '# c', ''], 'tfff'],
]) {
  test(`lineKinds: ${what}`, () => {
    const read = (input) => lineKinds(input).map((kind) => SHORT[kind]).join('');
    assert.equal(read(lines), kinds);
  });
}

test('lineKinds: CRLF gives the same kinds', () => {
  const lines = ['---', 'a: 1', '---', '```sh', '# c', '```', '~~~', 'x', '~~~', '```a``` b', 'x'];
  const kinds = lineKinds(lines);
  assert.deepEqual([...new Set(kinds)], ['frontmatter', 'fence', 'text']);
  assert.deepEqual(lineKinds(lines.map((line) => `${line}\r`)), kinds);
});

for (const [what, text, anchors] of [
  ['one to six # and a space', '# A\n###### B\n####### C\n#D\n', ['a', 'b']],
  ['a # line in frontmatter or a fence is no heading', '---\n# a\n---\n# B\n```\n# c\n```\n', ['b']],
  ['punctuation goes, the spaces around it stay', '## Errors — `ApiError`\n', ['errors--apierror']],
  ['hyphens, underscores and digits stay', '## a-b_c 12\n', ['a-b_c-12']],
  ['letters of every alphabet stay', '## Jak to działa\n## Как это\n## 使い方\n', ['jak-to-działa', 'как-это', '使い方']],
  ['combining marks stay', '## हिन्दी\n', ['हिन्दी']],
  ['a repeated heading is numbered', '## Setup\n## Setup\n## Setup\n', ['setup', 'setup-1', 'setup-2']],
  ['the number skips an anchor another heading holds', '## Setup\n## Setup 1\n## Setup\n', ['setup', 'setup-1', 'setup-2']],
  ['a heading whose anchor a repeat took is numbered itself', '## Setup\n## Setup\n## Setup 1\n', ['setup', 'setup-1', 'setup-1-1']],
  ['CRLF', '## Setup\r\n## Setup\r\n', ['setup', 'setup-1']],
]) {
  test(`headingAnchors: ${what}`, () => {
    assert.deepEqual([...headingAnchors(text)], anchors);
  });
}
