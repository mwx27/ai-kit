// Keeps the `**Last Updated:**` line of the docs the session changed: sets it to the file's own mtime,
// and adds it to a doc in docsDir, outside the `undated` folders, that has none, so the date never
// depends on someone remembering it. A file that is not valid UTF-8 is left alone.
// Called by the guard gate on the files it is about to check — the ones that changed since their last
// check — so a branch switch that only touches mtime stamps nothing. `lastUpdated: false` in the config
// turns all of it off.
//
// The date comes from the file, not the clock, and the mtime is put back after the write: a second
// session in the same repo, whose gate also sees the doc as changed, then computes the same line and
// writes nothing. Stamping with the clock made two sessions rewrite each other's date on every stop.
import { lstatSync, readFileSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { lineKinds } from './markdown.mjs';

// `**Last Updated**:`, the colon outside the bold, is read too; the gate rewrites it in the usual form.
export const LAST_UPDATED_LINE = /^\*\*Last Updated(?::\*\*|\*\*:) .*$/m;

/** `text` without a leading byte order mark, after which `^` in LAST_UPDATED_LINE would not match. */
export const withoutBom = (text) => text.replace(/^\uFEFF/, '');

// en-GB is what yields CET / CEST rather than GMT+1 / GMT+2 for a European zone.
const formatter = (timeZone) =>
  new Intl.DateTimeFormat('en-GB', {
    ...(timeZone ? { timeZone } : {}),
    timeZoneName: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

function stampTime(format, date) {
  const part = Object.fromEntries(format.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${part.year}-${part.month}-${part.day} ${part.hour}:${part.minute} ${part.timeZoneName}`;
}

/** The line for `date` in `timeZone` (null = the system's). */
const lastUpdatedLine = (date, timeZone) => `**Last Updated:** ${stampTime(formatter(timeZone), date)}`;

/**
 * Whether honest-docs keeps the date of `file` (repo-relative POSIX): a `.md` in docsDir, outside the
 * `undated` folders, with `lastUpdated` on.
 */
export const keepsDate = (file, config) =>
  config.lastUpdated &&
  file.endsWith('.md') &&
  file.startsWith(`${config.docsDir}/`) &&
  !config.undated.some((dir) => file.startsWith(`${dir.replace(/\/+$/, '')}/`));

/**
 * `text` with `line` added, a blank line on either side: under the H1, else below the frontmatter, else
 * first. A `#` line in frontmatter or a code fence is no H1. Line endings follow the text's first one.
 */
function withLine(text, line) {
  const eol = text.match(/\r?\n/)?.[0] ?? '\n';
  const lines = text.split('\n');
  const kinds = lineKinds(lines);
  const h1 = lines.findIndex((l, i) => kinds[i] === 'text' && /^# /.test(l));
  const at = h1 === -1 ? kinds.lastIndexOf('frontmatter') + 1 : h1 + 1;
  const head = lines.slice(0, at).join('\n').replace(/\r$/, '');
  const rest = lines.slice(at);
  while (rest.length > 0 && rest[0].trim() === '') rest.shift();
  return (at > 0 ? head + eol + eol : '') + line + eol + (rest.length > 0 ? eol + rest.join('\n') : '');
}

/**
 * Stamps the `.md` files among `files`: one that carries the line gets it updated wherever it is, one
 * without it gets it added if keepsDate says so and it is no link, whose target may lie elsewhere. One
 * whose bytes do not survive decoding as UTF-8 is skipped, since writing it back would corrupt it.
 * Returns the ones whose content changed; with `lastUpdated` off, none.
 */
export function stampLastUpdated(root, files, config) {
  const stamped = [];
  if (!config.lastUpdated) return stamped;
  for (const file of files.filter((name) => name.endsWith('.md'))) {
    const abs = path.join(root, file);
    const bytes = readFileSync(abs);
    const decoded = bytes.toString('utf8');
    if (!Buffer.from(decoded, 'utf8').equals(bytes)) continue;
    const text = withoutBom(decoded);
    const bom = decoded.slice(0, decoded.length - text.length);
    const match = text.match(LAST_UPDATED_LINE);
    if (!match && (!keepsDate(file, config) || lstatSync(abs).isSymbolicLink())) continue;

    const { atime, mtime } = statSync(abs);
    const stamp = lastUpdatedLine(mtime, config.timeZone);
    if (match?.[0] === stamp) continue;

    writeFileSync(abs, bom + (match ? text.replace(LAST_UPDATED_LINE, stamp) : withLine(text, stamp)));
    utimesSync(abs, atime, mtime);
    stamped.push(file);
  }
  return stamped;
}
