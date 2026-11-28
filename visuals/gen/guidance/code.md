# code

## Summary

The few lines of code that matter and what the work changed in them: one pane as a diff with removed and added lines, or two panes before and after, with blocks around a loop, a guard or a test, focus walking through the lines and callouts explaining them. When the change itself is the point and the lines that tell it fit in about thirty, the rest folded away. Not for which files were touched (tree), how parts call each other at run time (flow, sequence), or the shape of the data (schema, table).

## Objects

A code picture shows excerpts of real files. Its content is `panes`.

- **Panes** are excerpts of one file each, side by side: `label` is the path from the repository root, at most 28 characters: leave out leading folders the story does not need (`routes/orders/create.ts`) and keep the full path in `ref`. `sublabel` is the function shown or `before` and `after`, and `ref` points at the function. `start` is the number of the excerpt's first line in the file: as it is now for a one-pane diff and an after pane, and as it was before the work, from the old side of the diff, for a before pane. Read it from the file or the diff, or leave `start` out when you cannot. One or two panes; a third only for a test beside a before and after.
- **Lines** are copied from the file exactly, leading spaces included, one entry per line, never retyped, shortened or reformatted. A plain string is a line no step names. `{ "id", "text" }` is a line a step names or that has `change`, `hidden` or `note`; a hidden line needs an `id`. A line takes no `ref`, `data`, `label` or `sublabel`.
- **Blocks** are runs of consecutive lines a step talks about: a loop, a guard, a `try`, a test. `{ "id", "lines" }`, with an optional `label`, a short tag of at most 28 characters (`retry loop`), and `ref` and `data` when useful. Leave the label out when the code already says it, as a test's name does. A block may hold one level of blocks, no deeper.
- **Folds** leave out lines the story does not need: `{ "skip": 34 }` with the exact number of lines left out, so the numbers below stay true. A fold stands directly in a pane's `lines`, never inside a block.
- **One pane or two.** A change of a few lines is one pane, a diff: an old line carries `"change": "removed"`, or gets `"mark": { "<id>": "removed" }` at the step that replaces it; new lines carry `"change": "added"` and `"hidden": true` until a step shows them. An edited line is the old line removed and the new one added after it. A rewrite, where most lines change, is two panes, `before` and `after`, both drawn in full: give the after pane `"change": "changed"` and leave its lines unmarked except the few the story points at. Never hide most of a pane: a hidden line keeps an empty row.
- Up to thirty lines in a pane, folds not counted, 80 characters a line, four blocks of up to twelve lines, two folds. Two panes side by side leave about 75 characters a line each without callouts, about 65 when one pane has callouts, and about 50 when both do; each level of blocks takes about 4 characters more, and block tags take a column of their own.
- Size: the validator estimates the picture at `"all"` and warns when it is over the size budget, the size at which its labels would be drawn too small to read. Width grows with the longest lines, block tags and a callout margin; a pane with a callout at any step keeps the margin at every step. Height grows with lines: fold what the story does not read.

## Steps

The template has no step fields of its own:

- `show` and `hide` take panes, blocks and lines with an id; `mark` marks a line, a block or a pane; `focus`, `pulse` and `callout` point at them.
- Steps name only author ids. A line without an `id` has the derived id `"<pane>.<n>"`, which steps may not use: give an `id` to every line a step talks about.
- `set` takes a block's `status`, `badge` and `label`, and a pane's `badge`, `label` and `sublabel`; a line takes no `set`. A block's status says how that code fared when it ran: a passing test `ok`, a failing one `error`, code not run `off`, code running now `active`, slow code `busy`. Never `error` on a block because it handles errors.
- The gutter numbers what is drawn: a hidden line has no number, a line marked `removed` loses its number, and the numbers of the lines below a line that appears grow by one; no row moves.

How to cut a code picture into steps:

- Step 0: the code as it was, with the line the story is about in `focus`.
- In a diff, the next step marks the old line removed and shows the new lines; then walk the new lines one idea at a time with `focus` and at most one callout.
- In two panes, focus the old line and the line that replaces it together, so the viewer reads them side by side.
- Tests are blocks in their own pane; set `ok` on them only when the context says they passed.
- `say` says what a line does, never reads it out symbol by symbol.
- End with the whole change in focus, or the after pane, and what it means when the code runs.

## Mistakes

- A step naming a derived id such as `"parser.7"`, or a hidden line without an `id`.
- Lines typed from memory, or a `start` and folds that do not match the file, so the numbers in the gutter are wrong.
- A fold inside a block, a block three levels deep, an entry with both `text` and `lines`, or a line break inside a `text`.
- `ref`, `data`, `label` or a `set` patch on a line: put it on a block or the pane.
- Most lines of a pane hidden, so the pane opens as empty rows.
- A removed line hidden at the last step instead of marked `removed`; a `"changed"` line right after a `"removed"` one.
- `error` on an error handler; `ok` on a test the context does not say passed.
- Callouts on both panes when one would do, which shrinks the code everywhere.
- Code as a picture of files or calls: which files changed, or who calls whom, is not a code visual.

## Good and bad

Good: the work made a config parser reject an empty file. One pane `cli/config/parse.ts`, sublabel `parseConfig`, `start` at the function's line. The old first line, which parsed whatever it got, stays; the new guard is a block `empty input`, added and hidden: two lines that throw a readable error. Steps: the old function with the parse call in focus; the guard appears; a callout on the `throw` line says what the user now sees.

Bad: the same change as two panes, every line of the after pane hidden and marked added, and the steps naming `after.3` and `after.4`. The picture opens as two empty boxes, and the steps name lines by position.

Good: a rate limiter rewritten from a fixed window to a sliding one, where almost every line changed: two panes, `before` and `after`, of `limiter.go`, both drawn in full, steps focusing the old window reset and the new timestamp pruning side by side.

Bad: the rewrite as one pane of forty removed and added lines, longer than thirty lines and too small to read.
