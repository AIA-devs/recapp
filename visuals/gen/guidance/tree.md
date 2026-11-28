# tree

## Summary

A hierarchy as it stands in the code: the files and folders a change moved, split or touched, as an indented list, or a component tree or a call tree, as boxes, with what the work added, changed or removed and counts or times as badges, such as a call made once per row. Choose `flow` instead when several parts call one shared part, such as a helper that three handlers now call, or a class split in two whose parts different callers now use, or when requests or data travel between parts and the order of the hops matters, and `code` when the lines inside one file are the point.

## Objects

A tree is a set of nested nodes. Its content is `look` and `nodes`, the roots.

- `look`: `"list"` (default) for files and folders, one row per node; `"tree"` for a component tree or a call tree, one box per node with its children below it.
- **Nodes** are real folders, files, modules, components or calls. `id` unique over the whole tree; `label` as the file system or the code names it (`rate-limit.ts`, `SettingsPage`, `loadUser()`); `sublabel` a short note on what the work did there (`new middleware`, `once per row`); `kind`: `folder`, `file`, `module`, `component`, `function` or `generic` (the default, no glyph); `children`, nested. `ref`: `{ "file" }` for a file or folder, the file, line and symbol for a component or a function.
- A chain of folders with one child each is one folder node whose label is the path: `src/api/middleware`.
- Files the work did not touch: one `generic` node per folder that stands for them, labelled with their number (`12 other files`) with the sublabel `not touched`. Never list them one by one.
- Many files with the same small change, such as an updated import or a renamed call, are one `generic` node per folder labelled with their number (`11 pages`), with the sublabel naming the change (`import updated`) and `"change": "changed"`.
- Marks: a new file has `"change": "added"` and is drawn from the start; hide it only when a step should reveal it. A new folder is marked `added`, and so is each file in it. A folder whose files changed keeps no mark. A deleted file or folder is marked `removed` and stays; the files inside a removed folder are drawn removed with it. A moved or renamed file is two nodes: the old one marked `removed` with the sublabel `moved to <path>` and no children, the new one marked `added` with `moved from <path>`; in the tree look, where sublabels stay within 20 characters, write `to <name>` and `from <name>`.
- Line counts and timings are badges set by step 0, such as `+148 −3` or `1.9 s`, also on nodes that are folded then. At most 12 characters.
- `"collapsed": true` starts a folder folded. In the list look a folded folder takes one row and the rows below close up, so fold what the story does not open. In the tree look a collapsed subtree keeps its place empty: collapse only small ones.
- Size: the validator estimates the picture at `"all"` and warns when it is over the size budget, the size at which its labels would be drawn too small to read. Up to 30 nodes and depth 4; in the tree look up to 5 nodes of one depth, with labels and sublabels of at most 20 characters, since wider levels go over it. In the tree look a callout adds a box of 20 characters beside its node for the whole scene, so callouts on several nodes of one depth widen that depth.

## Steps

Fields only a tree has:

- `expand` (lasting): ids of folded nodes to unfold. `collapse` (lasting): ids of nodes to fold. Both take only nodes with children, never the same node in one step. In the list look the rows below make room or close up by themselves. Collapsing a node hides all its children: fold it only when the story needs none of them any more.

How to cut a tree into steps:

- Step 0: the tree with its badges, folders folded that the story opens later. A title such as `5 files changed` helps.
- Then one folder or one group of files per step: `focus` the folder (everything inside stays bright), a `callout` on the file that matters, `expand` a folder when the story goes into it. A node inside a folded folder can be focused, pulsed, called out or put in a camera only from the step that unfolds the way to it; `set`, `mark` and `show` may prepare it earlier, as the badges of step 0 do.
- Statuses: `ok` and `error` for tests that pass or fail, `busy` for a slow call, `active` for the call running now, `off` for code no longer used. Reset them with `null` when the story moves on.
- A fix in a call tree: a chapter `Before` with the slow calls and their timings, then `After`: `show` the new call (hidden and added), `mark` the old one `removed` and, when it has children, `collapse` it, update the badges.
- Focusing a root keeps its whole tree bright and dims only the other roots: to point at the root alone, `pulse` it.
- In the list look leave the camera at `"all"` unless the list is long: every row is as wide as the list, so a camera on a few rows zooms in only as far as that width allows. In the tree look a camera that should show a callout lists the node the callout is pinned to.
- End with the whole tree, or fold away what is done, and say what the change amounts to.

## Mistakes

- The same id at two depths, or a typo in a nested id: ids are unique over the whole tree.
- `collapsed`, `expand` or `collapse` on a node without children; expanding a node that is already expanded.
- `focus`, `pulse` or `callout` on a node inside a folded folder.
- `show` of a node whose folder is hidden.
- `kind: "file"` with children: it is a `folder` or a `module`.
- Marking a folder `changed` because a file in it changed.
- Listing every file of the repository, or every call of a function: show what the work touched and what the story names.
- More than five siblings with long labels in the tree look: the boxes no longer fit in one row at a readable size.

## Good and bad

Good: the work added rate limiting to a public API. List look: `src/api/middleware` (folder) with `rate-limit.ts` (added, badge `+96`) and `3 other files`, `not touched`; `src/server.ts` (changed, badge `+4 −1`); `test/rate-limit.test.ts` (added); `src/api/routes` folded, holding `14 other files`, `not touched`. Steps: the overview; the new middleware with a callout on what it counts; the one line in the server that registers it; the test, first `error`, then `ok`.

Bad: every file of `src/` listed, forty rows with no marks, and a narration that reads the file names out one by one.
