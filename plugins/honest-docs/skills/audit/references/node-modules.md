# audit: the rounds about `node_modules`

`SKILL.md` sends you here when a U waits on a library's source. The numbered steps named below are
steps of `SKILL.md`.

After the last doc is judged, before any row has its number, list all of them together in
the conversation: `doc | line | claim | why our code depends on it | files to read | their lines`, the
line counts from `wc -l`, never an estimate. A package's native source — `android/`, `ios/` and
any other directory of native code (`cpp/`, `apple/`, `common/`) — is never offered in this round,
whatever its size: the JS read names the native modules a claim depends on. The repo's own
`docsAudit.prebuildDirs` (none by default) are prebuild output and not part of this.

Then ask with the `AskUserQuestion` tool, never in prose, `multiSelect`. Each option is one
package's files, labelled with the package name; the description names the files and their total
lines from `wc -l`. With one package only, add the option "Read nothing", since the tool needs two. Up to
4 options per question and 4 questions; when the options do not fit, ask in prose and say why.
An option left unselected is not read. Its files are not offered again in a later round; a U that waits
only on them stays U.

This first round is asked once for the whole audit, never per doc. A later round is asked only when
a file read points to another under `node_modules/` — an import, a require, a re-export, a call into
another file or into the package's native side — and a U still waits on it: list only those new
files, table then `AskUserQuestion`, the same way, also for a package already read, except that
native files may now be offered. Find them with `find -name` from the module names the JS calls;
when a name matches no file, offer the whole platform directory with its `wc -l` total. Native
options are one per platform or directory, labelled `<pkg> android`, `<pkg> ios` or `<pkg> <dir>`.
Each round needs the user's answer; before it nothing under `node_modules/` is opened, after it only
what the selected options name. After each round, judge again every U that any file read so far
speaks to, not only those that started the round — except an upstream bug cited by an issue, which
stays U (step 2). Every verdict that changed goes into the full report with its `file:line`: an F
or a U in table 1, a T in table 4, an R in table 5. A U that became F gets its new sentence, and step 3 runs
for it.
