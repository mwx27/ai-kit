# cv-bullets

A personal tool I built while writing my own CV. It turns a project repo into bilingual (Polish/English) CV bullets: it asks about related repos first, reads the git history, checks with `git blame` that the work is yours, and writes the bullets straight into the CV files for review via `git diff`. It also writes a redacted copy of its notes, a draft to review before you share it: the redaction can miss something.

It is tied to my CV's shape: it expects `content/cv.pl.ts` / `content/cv.en.ts` with `aiItExperience` / `itExperience` sections, and only paths and your git author live in config. It is published so I can reinstall it, not as a general tool. It needs `python3` and `git` on the PATH.

```
/plugin marketplace add mwx27/ai-kit
```

```
/plugin install cv-bullets@mwx27-ai-kit
```

On first run it asks for `cv_path` (the folder holding `content/`) and `git_author_pattern` (substrings for `git log --author`, comma-separated), and offers to save them in `~/.claude/skills/cv-bullets/config.md`, which is never committed. Changes are in [`CHANGELOG.md`](CHANGELOG.md).
