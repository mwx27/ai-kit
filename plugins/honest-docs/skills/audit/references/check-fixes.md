# audit: checking the sentences the audit wrote

A sentence written to correct a false one can be false too, and its author is the last to see it.

Launch one general-purpose subagent per edited doc, at most six at a time, with the prompt below. Give
it neither your evidence nor the old sentences. Check the evidence of each F it returns; if it holds,
fix the sentence and have it checked once more. One called F again stays as it is, and the last
message lists it with both sides' evidence. A U is not fixed: the last message lists it with the
checker's reason. If you cannot launch subagents, say there that the fixes were not checked.

Where a sentence rests on a file under `node_modules/` that the user selected in a round, add to the
prompt that this file may be opened.

~~~
Judge the sentences below, from <doc> in this repo, against the code. They were just written and may be
wrong. Read each where it stands in the doc and check everything it says: every item it names, every
item of a list. For a link, check that its target states what the sentence sends the reader there for.
Change nothing. Read files with `Read`, search with `git grep -n --untracked <text> -- :/`, open nothing under
`node_modules/`. Reply with one row per sentence and nothing else:
sentence | T, F or U | evidence with `file:line`.

<the sentences, one per line>
~~~
