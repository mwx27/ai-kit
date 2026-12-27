// What docs-check and the Stop gate read out of a doc's Markdown: which lines are text and which are
// frontmatter or a code fence, and the anchors GitHub gives its headings.

/**
 * The kind of each line: 'frontmatter', 'fence' or 'text', marker lines included in the block they
 * open or close. A fence is known at any indentation, as one in a list item is indented; one never
 * closed runs to the end. A first `---` with no second one is a rule, not frontmatter.
 */
export function lineKinds(lines) {
  const bare = lines.map((line) => line.replace(/\r$/, ''));
  const frontEnd = bare[0] === '---' ? bare.indexOf('---', 1) : -1;
  let open = null;
  return bare.map((line, i) => {
    if (i <= frontEnd) return 'frontmatter';
    const [, marker, rest] = line.match(/^\s*(`{3,}|~{3,})(.*)$/) ?? [];
    if (open) {
      // A shorter or a different marker, or one with a language, is part of what the fence shows.
      if (marker?.[0] === open[0] && marker.length >= open.length && rest.trim() === '') open = null;
      return 'fence';
    }
    // Backticks after the opening ones make it a code span in a paragraph.
    if (!marker || (marker[0] === '`' && rest.includes('`'))) return 'text';
    open = marker;
    return 'fence';
  });
}

/**
 * GitHub's slugger. Two of its rules are worth reproducing exactly: punctuation is deleted rather
 * than replaced, and the spaces around it survive — so "Errors — `ApiError`" becomes
 * `errors--apierror`, with a gap where the dash was. Collapsing whitespace here reports live
 * anchors as broken.
 */
const slug = (heading) =>
  heading
    .replace(/^#+\s*/, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{Alphabetic}\p{M}\p{Nd}\p{Pc}\s-]/gu, '')
    .replace(/\s/g, '-');

/**
 * The anchors of the headings in `text`. A slug already taken gets `-1`, `-2`, …, past any anchor
 * another heading holds: `Setup`, `Setup 1`, `Setup` give `setup`, `setup-1`, `setup-2`.
 */
export function headingAnchors(text) {
  const lines = text.split('\n');
  const kinds = lineKinds(lines);
  const anchors = new Set();
  const repeats = new Map();
  for (const heading of lines.filter((line, i) => kinds[i] === 'text' && /^#{1,6}\s/.test(line))) {
    const base = slug(heading);
    let anchor = base;
    let n = repeats.get(base) ?? 0;
    while (anchors.has(anchor)) anchor = `${base}-${++n}`;
    repeats.set(base, n);
    anchors.add(anchor);
  }
  return anchors;
}
