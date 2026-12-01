# Template `tree`

Contract of one template under `visuals/SPEC.md` version 0.19. It has the standing of a section of SPEC (3.10). It adds to the common rules only in the ways 3.10 allows, states each addition, and changes nothing else. "3.4", "section 10" and so on mean those parts of SPEC. Examples: `visuals/examples/tree-refund-files.json`, `visuals/examples/tree-orders-call-tree.json`.

## 1. What it is for

A hierarchy: the files and folders a change touched, a component tree, a call tree, a module tree. Nodes have children. Steps expand and collapse nodes, mark what the work changed, annotate nodes and bring attention to a part. Two looks share one template: `list`, an indented list, for files and folders; `tree`, a top-down diagram of boxes, for components and calls.

Another template fits better when:

- what changed inside one file is the point: `code`;
- the parts call each other at run time and what travels between them matters: `flow`; the order of the calls between a few parties: `sequence`;
- how long each call takes, on a time axis: `timeline`;
- the nested regions of a screen: `layout`.

**Common cases.**

- The files of a change: the `list` look, one node per folder and file. Line counts are badges set by the first step, also on nodes that are folded or hidden then. A long chain of single folders is one folder node whose label is the path, for example `db/migrations`.
- A new file is marked `added` and drawn from step −1; hide it only when a step should reveal it. A new folder is marked `added`, and so is each file in it, since each is new. A folder whose files changed keeps no mark of its own: mark only what happened to the folder itself. A deleted file or folder is marked `removed` and stays in the picture; the nodes inside a removed folder are drawn removed with it (section 7).
- Files the change did not touch: one `generic` node in each folder that stands for them, labelled with their number, such as `34 other files`, with the sublabel `not touched`; do not list them one by one.
- A moved or renamed file or folder: two nodes, the old one marked `removed`, with the sublabel `moved to <new path>` and no children, and the new one marked `added`, with the sublabel `moved from <old path>`. Pin a callout about the move to the new node.
- In the `list` look a collapsed folder takes one row, so fold away what the change did not touch. In the `tree` look a collapsed subtree keeps its place empty: collapse only small subtrees there.
- A call tree: the `tree` look, one node per call, times as badges.
- A camera that should show a callout lists the node the callout is pinned to. In the `list` look every row is as wide as the list, so a camera on rows pans to them and zooms in only as far as the width of the list allows. Leave the camera at `"all"` unless the list is long.

## 2. Scene content

```jsonc
{
  "template": "tree",
  "look": "list",
  "nodes": [
    { "id": "src", "kind": "folder", "label": "src", "children": [
      { "id": "billing", "kind": "folder", "label": "billing", "collapsed": true, "children": [
        { "id": "refunds-ts", "kind": "file", "label": "refunds.ts", "sublabel": "new service", "change": "added" },
        { "id": "invoice-ts", "kind": "file", "label": "invoice.ts", "change": "changed" }
      ] }
    ] }
  ]
}
```

**Scene fields** added to SPEC section 4:

| Field | Required | Meaning |
|---|---|---|
| `look` | no | `"list"` (default): an indented list, one row per node. `"tree"`: a top-down diagram, one box per node, children in a row under their parent |
| `nodes` | yes | The roots, at least one, in order |

**Node**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `kind` | no | `"folder"`, `"file"`, `"module"`, `"component"`, `"function"` or `"generic"` (default). It gives the kind glyph and the type word of the selection text, nothing else |
| `sublabel` | no | The short annotation of the node, for example `new service` or `renders the cart` |
| `children` | no | The child nodes, in order. Default `[]` |
| `collapsed` | no | `true`: the node starts collapsed (section 5). Allowed only on a node with at least one child. Default `false` |

**Terms.** The parent of a node is the node whose `children` hold it; a root has none. The ancestors of a node are its parent, the parent's parent, and so on up to a root. Its descendants are its children, their children, and so on. The depth of a root is 0, of its children 1, and so on.

**Ids.** Every node has an author id, unique in the scene over all depths. There are no derived ids.

**Order of the scene** (for 3.8 and the selection): depth-first, a node before its children: the first root, then the subtrees of its children in order, then the next root.

## 3. Object type

There is one object type, the node.

| | node |
|---|---|
| `label` | required |
| `sublabel` | yes |
| `hidden`, and named in `show` and `hide` | yes |
| `set` keys | `status`, `badge`, `label`, `sublabel` |
| Item `type` in the selection | `node` |
| Extra item fields | `kind`, `depth`, `path`, `expanded`, `children` (section 10) |
| Relation roles | `inside`, `contains` |
| Tab order | The drawn nodes in the order of the scene |

Statuses keep the meanings of 3.4. They typically read: for a call, `active` running now, `busy` slow, `ok` returned, `error` threw, `off` skipped; for a file or a module, `ok` its tests pass, `error` they fail, `off` no longer used; for a component, `busy` loading, `error` shows an error, `off` not rendered.

## 4. Lines and containers

- **Lines.** This template has none. In the `tree` look the connector from a parent to a child is part of the child (section 13); it is not an object, has no ends in the sense of 3.10 point 2, and cannot be selected.
- **Containers.** A node holds its children, and through them all its descendants (3.10 point 3). So a node is bright when one of its ancestors is in the `focus` list (3.4 rule 2, at any depth); a node with a bright descendant is a container with a bright part and draws its frame and label bright (3.4), which for a node means its whole row or body with its glyphs, label, sublabel and badge, without brightening its other descendants; and every descendant of a node moves with the node's `appear` or `disappear`, except as section 9.1 says. A node never changes its parent.

## 5. Step fields

| Field | Kind | Type | Meaning |
|---|---|---|---|
| `expand` | lasting | node id[] | Expand these nodes: their children are drawn |
| `collapse` | lasting | node id[] | Collapse these nodes: none of their descendants is drawn |

Both are applied in the place 3.10 point 4 gives a template's lasting fields, before `show`, `hide`, `set`, `mark` and `camera`: first `expand`, then `collapse`. A node may not be named in both in one step, so the order changes nothing.

**Expanded state.** Every node with at least one child is expanded or collapsed at each step. E(n, −1) is `false` when the node has `"collapsed": true` and `true` otherwise. E(n, N) is `true` when step N names n in `expand`, `false` when it names n in `collapse`, and E(n, N−1) otherwise. Initial value: E(n, −1). A node without children has no expanded state, and neither field may name it.

Naming in `expand` a node that is already expanded at step N−1, or in `collapse` one that is already collapsed, changes nothing and gives a warning, like showing an object that is not hidden.

**A jump to step N** draws every node by its visibility at step N (section 6), every row of the `list` look at its place of step N (section 8.1), and every chevron and expand sign by E(·, N).

## 6. Visibility and references

- A root is drawn when it is not hidden.
- Any other node is drawn when it is not hidden, its parent is drawn, and its parent is expanded.
- This visibility through the expanded state is the kind that SPEC 3.10 point 1 allows for objects visible only while a lasting field opens what holds them. It adds to `hidden`.
- Hiding or collapsing a node never changes the `hidden` value of its descendants; showing or expanding it again brings them back (3.5).
- A step must not `show` a node that has an ancestor that is hidden at that step. An ancestor that is only collapsed is allowed: the node is prepared and is drawn when the ancestor is expanded. The checks run after all lasting fields of the step (3.5).
- A node whose children are all hidden keeps its chevron in the `list` look, and its expand sign while collapsed in the `tree` look: it still has children.

References follow 3.6 unchanged. `expand` and `collapse` may name nodes that are not drawn, like `set`. `focus`, `pulse`, `callout` and `camera` may name only nodes that are drawn once the step's lasting fields are applied, so a node under a collapsed ancestor cannot be focused until a step expands the way to it.

## 7. Focus and marks

Focus follows 3.4 with the containers of section 4. This template adds nothing to the list of things that focus never dims. In the `tree` look the connector of a child is dimmed exactly when the child is. Focus on a root keeps its whole tree bright; to point at the root alone, use `pulse` without `focus`.

**Which mark a node is drawn with.** A node with an ancestor marked `removed` is drawn `removed`. Any other node is drawn with its own mark. The marks `added` and `changed` stay on the node that has them. In the `list` look a node drawn `removed` only through an ancestor draws no bar of its own; its label and sublabel are struck through and in the middle tone. In the `tree` look it gets the dashed middle-tone outline and the struck label of a removed body. In the selection payload `state.mark` is the mark the node is drawn with.

## 8. Layout

Layout is computed once from every node, hidden ones and those under collapsed nodes included (3.7), except that in the `list` look the rows close up under folded nodes (8.1, SPEC 3.10 point 13). A node that is not drawn leaves its row or its place empty. Nothing moves when nodes are shown or hidden, and nothing moves in the `tree` look.

### 8.1 The `list` look

- **Folded nodes.** A node is folded at step N when at least one of its ancestors is collapsed at step N, that is, E(a, N) is `false`, whether that ancestor is drawn or not. A folded node has no row at step N.
- **Rows at step N.** The nodes that are not folded at step N, hidden ones included, take one row each from the top, in the order of the scene, with no gap. The row of such a node n is R(n, N), the number of nodes before n in the order of the scene that are not folded at step N. A hidden node keeps its row, empty (3.7). Rows have one height and touch each other.
- **A row**, left to right: the mark bar; an indent of the node's depth times one indent step; the chevron place, one glyph wide on every row; the kind glyph place, one glyph wide on every row; the label; a gap and the sublabel. At the right end, two columns that line up over all rows: the status column, one glyph wide, and, when some node has a badge at some step, the badge column, as wide as the longest badge any node has at any step.
- **What stays.** The width of the list, the indents, the columns and the callout margin are computed once over every node and every step (3.7). Every row is as wide as the widest row content over all steps, with the longest label and sublabel each node has at any step, plus the two columns.
- **Callout margin.** When some step has a callout, a margin 28 characters of the UI font wide is reserved right of the rows, as tall as the list. A callout sits in the margin level with its node's row at step N, its top at the top of the row; its text wraps inside the margin and its pointer runs to the right end of the row. Callouts of one step that would overlap move down by whole rows, in the order of the step's `callout`. Callouts that would then end below the last row of that step move up together, by whole rows, until the lowest ends at the bottom of the last row, but not above the first row. A callout is drawn at the text size of SPEC 13, whatever the zoom: its text wraps to the width of the margin on screen, though not narrower than 100 px, and it stays inside the picture. The margin is reserved from step −1 and belongs to the region of every row, at its height.
- **Camera.** A camera list and `"all"` use the places of step N. A folded node in a camera list takes the row of its outermost ancestor that is collapsed at step N. The rows carry the camera as SPEC 3.10 point 13 says.

### 8.2 The `tree` look

- **A node** is a body sized by 3.7 for its longest label and sublabel over all steps, with the kind glyph left of the label and the sublabel on a second line under it.
- **Callout slot.** When some step pins a callout to a node, that node has a callout slot right of its body: a gap of at least 16 px, then a box 20 characters of the UI font wide and as tall as the tallest stack of its callouts at any step. A callout sits in its node's box, top-aligned with the body, its text wrapping inside the box and its pointer running left to the body's right edge. Several callouts of one step on one node stack in the box in the order of the step's `callout`, one under the other, with a gap of a few pixels. A callout is drawn at the text size of SPEC 13, whatever the zoom: its text wraps to the width of the box on screen, though not narrower than 100 px, and it stays inside the picture.
- **Placement** is the builder's (SPEC 3.7) and meets these requirements:
  - The nodes of one depth stand in one row, top-aligned, and the rows go down by depth.
  - The children of a node stand below it, left to right in their order, centred under the body or, when they are wider than the body, with the body over their centre.
  - A node with children and a callout slot stands so that its slot begins at least 0.3 label sizes right of the centre of the body of its last child, so that no connector of the node meets its slot. This may put the body right of the centre of its children.
  - The subtrees of two nodes of one depth, with their callout slots, never interleave or overlap.
  - Every place is computed once from every node, hidden ones and those under collapsed nodes included (8.3).
  - No badge lies over another body, slot or connector.
- **Connectors.** For every node with a parent, a straight line from the bottom of the parent's body to the top of the node's body. It belongs to the child. It crosses no body, callout slot, badge or label, its child's badge included, unless that badge reaches over the whole top edge of its body. A line that would meet that badge ends at the top edge left of it, as far from it as it can. Where that is not enough, the layout widens the gap above that depth, by steps of 8 px, by at most 3.7 label sizes; the estimate counts it (8.3).

### 8.3 Both looks

- **Regions**, used by `camera`, `fit`, `point` and the selection rectangle: in the `list` look, a node's whole row and the part of the callout margin level with it, when the list has a margin; in the `tree` look, its body and its callout slot, when it has one. `"all"` fits the regions of every node, so it includes the margin and the slots.
- **Size and readability** (SPEC 3.9, Size budget; SPEC 13, Readable at a glance). The size budget of SPEC 3.9 is checked on this estimate of the picture at `"all"`, in multiples of the label size: text as SPEC 3.9 says ("Text in an estimate"), labels and badges in semibold and sublabels in regular, and for the width of a callout slot, 0.6 a character; a glyph 1.1; a text line 1.3; padding and gaps 1.2. Labels, sublabels and badges count with their longest text over all steps.
  - **`list` look.** A row is 2.0 tall. It is as wide as the mark bar 0.4, the padding 1.2 at each end, 1.5 for each step of depth, the chevron and kind glyph places 1.1 each, a gap 0.5, the label, and, when the node has a sublabel, a gap 1.1 and the sublabel; then the status column 1.1 and, when some node has a badge at some step, the badge column, 0.5 plus the longest badge of any node plus 1.5. The list is as wide as its widest row, plus 1.2 and the callout margin of 28 characters when some step has a callout, and 2.0 times the largest number of rows of any step tall. With the padding of SPEC 3.9 a list of 27 rows is 60 tall, and 25 rows with a step title are 58.9: those are the most that pass the budget.
  - **`tree` look.** A body is 1.1 + 0.5 + the longer of its label and its sublabel + 2.4 wide, and 1.3 + 2.4 tall, or 2.6 + 2.4 with a sublabel. A callout slot adds 1.2 + 20 characters to the width, and is as tall as the step that stacks most callouts in it: each callout counts its characters divided by 20, rounded up, times 1.3, plus 1.2. Widths add up by blocks, as the layout places them (8.2). The block of a node with no children is as wide as its body and its slot. For a node with children, let K be the widths of the blocks of its children together, g apart, and f and l the distances of the centres of the first and of the last child's body from the left edge of K, c = (f + l) / 2, b the width of the body, s the width of the slot, 0 without one. K starts k = the larger of 0 and b / 2 − c from the left edge of the block, and the body at k + c − b / 2, or, when the node has a slot, at k + l + 0.3 − b − 1.2 if that is further right. The block is as wide as the larger of k + K and the right edge of the slot, which is the body's right edge + s; the roots' blocks stand side by side g apart. Here g is 1.2, or half of 1.5 plus the longest badge, whichever is larger. The picture is as tall as the tallest body or slot of every depth together, with 2.4 between depths, and 3.7 more above a depth where some node has a badge at some step.
- **Reserved from step −1.** In the `tree` look, the place of every node and every connector, hidden ones and those under collapsed nodes included, and every callout slot. In the `list` look, the width of the list and the callout margin; the rows of the nodes that are not folded, at their places of the step.
- **What never moves.** Every body and connector of the `tree` look, and every row of the `list` look except as the action `rows` moves them. Labels, sublabels, badges, marks, chevrons and the signs of section 13 change in place.

## 9. Time

### 9.1 Action kinds

In the order of kinds of 3.8 these kinds come between `token` and the table kinds, in this order: `expand`, `collapse`, `rows`.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `expand` | `expand:billing` | Each id in the step's `expand` whose node is collapsed at step N−1 | The node | T0 | 800 ms |
| `collapse` | `collapse:billing` | Each id in the step's `collapse` whose node is expanded at step N−1 | The node | T0 | 800 ms |
| `rows` | `rows` | The `list` look, and at least one node is folded at exactly one of the steps N−1 and N | The nodes whose place changes: those folded at exactly one of the two steps, and those with a row at both steps whose R differs, in the order of the scene | T0 | 800 ms |

Within the kinds `expand` and `collapse`, actions are listed in the order of the step's list, which is the order the step names their targets (3.8). An `expand` or `collapse` of a node that is not drawn draws nothing, but it is still an action. For the first step of a scene, step N−1 is step −1 (3.8).

**Which action carries a node.** For every node x whose visibility changes at step N, exactly one of these holds:

1. At least one ancestor of x changes its expanded state at step N. Then x is carried by the `expand` or `collapse` action of the outermost such ancestor and has no `appear` or `disappear`, even when the step names x or one of its ancestors in `show` or `hide`. This is how `open` carries the inner objects of a flow node (SPEC 3.8, 3.10 point 1).
2. Otherwise at least one ancestor of x changes its visibility at step N. Then x moves with the `appear` or `disappear` of the outermost such ancestor (3.10 point 3). That ancestor is named in `show` or `hide`, so it has an action of its own.
3. Otherwise x is named in `show` or `hide` and has an `appear` or `disappear` of its own.

Nodes that appear fade in at the brightness they have at step N, and the `focus` action does not act on them (3.8, Appearing under focus). Nodes that disappear fade out while the `focus` action changes their dimming, as every object does (3.8). In the `tree` look a node's connector fades with it. Within the kinds `appear` and `disappear`, nodes named in the step come first, in the order named (3.8).

For the `focus` action (3.8) the dimming of every node counts, drawn or not, as the focus rules of 3.4 give it at each of the two steps.

**What each action draws.**

- `expand:n`: in the `list` look the chevron of n turns from pointing right to pointing down, linearly, over the first 300 ms; in the `tree` look the expand sign of n fades out, linearly, over the first 300 ms. The nodes it carries fade in, linearly, over the whole action, each with its connector in the `tree` look.
- `collapse:n`: the nodes it carries fade out, linearly, over the whole action. The chevron turns back, or the expand sign fades in, linearly, over the last 300 ms.
- `rows`: a node with a row at both steps is at row R(n, N−1) + e(u) × (R(n, N) − R(n, N−1)) at time t, where u = (t − start) / 800 and e is the curve of 3.8. Nodes that fold at step N under C, their outermost ancestor that is collapsed at step N, keep their places relative to the bottom edge of C's row, which moves with that row by the rule above, and move up by e(u) × H, where H is the height of their rows at step N−1 together. They are clipped at the bottom edge of C's row, so they slide in under it while the action that carries them fades them out. Nodes that unfold at step N under A, their outermost ancestor that was collapsed at step N−1, start H above their places at step N, relative to the bottom edge of A's row, which moves with that row, where H is the height of their rows at step N together, and move down by e(u) × H, clipped the same way. A callout follows the row of its node. While that row is clipped, the callout and its pointer are clipped with it, at the same edge, across the callout margin. The camera follows the rows as SPEC 3.10 point 13 says.

### 9.2 Movers, waiting changes, what leaves, loops

- **Movers** and **waiting changes**: this template has none. Rows that move are not movers: they move only with `rows`, at T0, as 3.10 point 13 says.
- **What leaves.** Nothing beyond the common rules of 3.8: this template has no momentary field and no look of one step.
- **Repeats** and **loops**: this template adds none.
- **Without animation** the rows stand at their places of step N. **With reduced motion** the common rules of 3.8 apply: `expand` and `collapse` are 200 ms fades at their start, and the chevron does not turn but cross-fades; `rows` is a cross-fade over 200 ms at its start from the rows of step N−1 to those of step N; the camera it carries goes to its fit of step N with the same cross-fade, without moving.

### 9.3 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera` or `scene` action, otherwise 0. `camera` and `scene` run from 0 to 800.
2. Every other action, `expand`, `collapse` and `rows` included, starts at T0. It lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`. Nothing in this template starts at T1.
3. `minMs` is the latest end, and 0 for a step with no action.

## 10. Selection

**Extra item fields.**

| Field | Meaning |
|---|---|
| `kind` | With the default filled in |
| `depth` | 0 for a root |
| `path` | The labels from the root down to the node itself, as at this step, for example `["src", "billing", "refunds.ts"]` |
| `expanded` | `true` or `false` at this step; `null` for a node without children |
| `children` | `{ "id", "label" }` for every child that is not hidden itself at this step, in order, whether it is drawn or not. It tells the agent what a collapsed node holds |

`state.packets` is always `[]` in this template. Every node has a label, so the selection never needs a substitute.

The viewer cannot expand or collapse a node in this version. A double-click on a node acts as a click, and the view has no expanded state of its own (SPEC section 10, The view).

**Relations.** Only objects that are drawn are listed (section 10).

| Selected | Roles |
|---|---|
| node | `inside` its parent; `contains` its drawn children, in order |

**Text.** Type words by kind: `Folder`, `File`, `Module`, `Component`, `Function`, and `Node` for `generic`. The first line of an item, followed by the status, badge, mark and focus sentences of section 10:

- `File "refunds.ts" (id refunds-ts), "new refund service", inside folder "billing".` The sublabel part is left out when there is none; the parent is written with its type word in lower case; a root has no `inside` part.

Then, in this order:

- `Path: src / billing / refunds.ts.`, the labels of `path` joined by ` / `;
- for a node with children: `Expanded.`; or `Collapsed; it holds: refunds.ts, invoice.ts.` with the labels of `children`; or `Collapsed.` when `children` is empty.

The relation `contains` is written on its own line, after `Note`, `Code` and `Facts`: `Contains: refunds.ts, invoice.ts.` `inside` is written in the first line.

## 11. Numbers as text

This template computes no number and draws no number of its own. Numbers in `data` follow 3.10 point 8.

## 12. Limits

| What | Recommended | Hard |
|---|---|---|
| Nodes, all depths, hidden ones included | up to 30 | 80 |
| Roots | up to 3 | 10 |
| Children of one node | up to 8 | 24 |
| Depth of a node | up to 4 | 8 |
| Nodes of one depth, `tree` look | up to 5 | 16 |
| `label` and `sublabel` in the `tree` look, characters | 20 | 60 |
| Ids in `expand` and `collapse` of one step, together | up to 3 | 20 |
| Estimated size of the picture at `"all"`, section 8.3 | within the size budget of SPEC 3.9 | — |

## 13. Visual language

Everything follows section 13 of SPEC: three neutral tones and one accent, one place for each fact. A node of the `list` look reuses the table row, a node of the `tree` look the body.

**The `list` look.**

| Thing | Look |
|---|---|
| Row | Drawn like a table row, because rows touch. Its mark is a bar on the left edge of the row, in the mark's line style and colour, with the mark glyph in the bar. A removed node has its label and sublabel struck through and in the middle tone. The status glyph sits in the status column. Error also lays a hatch, mixed 12 % into the paper, behind the row; off draws its label and sublabel in the middle tone, with the slash in the status column. The badge is a pill in the badge column. Selection, hover, keyboard focus and pointing are drawn inset, inside the row. A pulse is an ink ring that grows from the row and fades |
| Chevron | A small ink chevron in the chevron place of a node with children: pointing right when the node is collapsed, down when it is expanded. Rows of nodes without children leave the place empty |
| Kind glyph | In the kind glyph place. `folder`: a folder with a tab. `file`: a page with a folded corner. `module`: a small box. `component`: angle brackets. `function`: an italic `f`. `generic`: none, the place stays empty |
| Label, sublabel | The label in the system font, in ink; the sublabel after it in the middle tone |

**The `tree` look.**

| Thing | Look |
|---|---|
| Node | A body, a rectangle with rounded corners, with every fact where section 13 puts it on a body: the mark on the outline with its glyph on the bottom-left corner, the status glyph on the top-left corner, the badge on the top-right corner, the kind glyph left of the label, selection and the other rings outside the body |
| Expand sign | On the bottom-right corner, where section 13 puts the sign that a node can be opened: a small ink circle with a plus, drawn on a collapsed node with children. An expanded node draws no sign |
| Connector | A thin solid line in the middle tone, whatever the child's mark. It has no glyphs and is dimmed with the child |

## 14. Validation

Besides the common checks, each issue with its path, message and hint:

| Problem | Example message | Hint |
|---|---|---|
| An id is used twice, at any depths | `Id "utils" is used at nodes[0].children[1] and at nodes[1].children[0].` | `Ids are unique in the whole tree. Rename one, for example "api-utils".` |
| An unknown `look` or `kind` | `Unknown kind "dir".` | `Use "folder", "file", "module", "component", "function" or "generic".` |
| `collapsed` on a node without children | `"collapsed" is set on "refunds-ts", which has no children.` | `Remove "collapsed", or give the node children.` |
| `expand` or `collapse` names a node without children | `Step 2 expands "refunds-ts", which has no children.` | `Expand its parent "billing" to show it.` |
| `expand` or `collapse` names no node | `No node with id "biling".` | `Did you mean "billing"?` |
| The same node in `expand` and `collapse` of one step | `Step 3 both expands and collapses "billing".` | `Keep one of them.` |
| `show` of a node with a hidden ancestor | `Step 4 shows "refunds-ts", but its ancestor "billing" is hidden there.` | `Show "billing" in this step or earlier.` |
| `focus`, `pulse`, `callout` or `camera` names a node under a collapsed ancestor | `"migration-sql" is not drawn at step 1: its ancestor "migrations" is collapsed.` | `Expand "migrations" in this step or earlier. "migration-sql" is drawn from step 3 on.` |
| A depth over the limit | `"deep" is at depth 9.` | `A tree has at most depth 8. Shorten the path, for example by writing "src/billing/refunds" as one folder label.` |

**Warnings:**

| Problem | Message |
|---|---|
| `expand` of an expanded node, `collapse` of a collapsed one | `Step 2 expands "src", which is already expanded.` |
| The estimated size of the picture is over the size budget (SPEC 3.9) | `At "all" the tree is about 140 label sizes wide, over the size budget. Shorten the labels, collapse a subtree the story does not need, or let the steps' cameras show its parts; in the list look, fold the folders the change did not touch.` |
| A node of kind `file` with children | `"routes-ts" is a file with children. Did you mean the kind "folder" or "module"?` |

## 15. Worked timing

Computed by hand from section 9 and SPEC 3.8, then compared with a script that follows this file. Times in milliseconds. `tree-refund-files.json` uses the `list` look: `migrations` and `test` are collapsed at step −1, so `migration-sql` and `refunds-test` are folded and the list has 10 rows. Rows count from 0.

### `tree-refund-files.json` steps[3] (a folder is expanded, the rows below make room)

No `camera` action: T0 = 0. `migrations` was collapsed at step 2 and is expanded now: one `expand`. Its child `migration-sql` changes its visibility because its ancestor changed its expanded state, so `expand:migrations` carries it (9.1, rule 1). It unfolds under `migrations` into row 8, and `src-other` and `test` move down one row, from 8 and 9 to 9 and 10. `refunds-test` stays folded under `test`. Step 2 had a focus, step 3 has another.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | migration-sql | 0 | 800 | 800 |
| `callout:0` | migration-sql | 0 | 300 | 300 |
| `expand:migrations` | migrations | 0 | 800 | 800 |
| `rows` | migration-sql, src-other, test | 0 | 800 | 800 |

`minMs` = 800. At t = 400, u = 0.5 and e = 0.5: `test` is at row 9.5; `migration-sql` starts one row above its place, under the bottom edge of the row of `migrations`, and has come down half a row, so its lower half shows, at 50 % of its fade-in. Its callout follows its row and is clipped with it, so its lower half shows too. No `camera` action: `"all"` grows from 10 rows to 11 with `rows`.

### `tree-refund-files.json` steps[5] (a folder is collapsed, the rows below close up)

No `camera` action: T0 = 0. `billing` was expanded and is collapsed: `collapse:billing` carries its three files. They fold under `billing`, and every row after them moves up by three. Step 4 had a focus, step 5 has none.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `set:refunds-test` | refunds-test | 0 | 800 | 800 |
| `focus` | — | 0 | 800 | 800 |
| `title` | — | 0 | 300 | 300 |
| `collapse:billing` | billing | 0 | 800 | 800 |
| `rows` | refunds-ts, invoice-ts, credit-note-ts, api, routes-ts, migrations, migration-sql, src-other, test, refunds-test | 0 | 800 | 800 |

`minMs` = 800. At t = 400, `api` is at row 3.5, halfway from 5 to 2, and the rows below it follow. Of the folding block, `refunds-ts` is wholly under the row of `billing`, the lower half of `invoice-ts` shows, and `credit-note-ts` shows whole, ending where `api` begins. The three files are at 50 % of the `collapse` fade, and their dimming moves with the `focus` action. `"all"` shrinks from 12 rows to 9 with `rows`.

### `tree-orders-call-tree.json` steps[2] (a call is expanded to show its query)

The `tree` look, so nothing moves. No `camera` action: T0 = 0. `load-customer` was collapsed and is expanded: `expand:load-customer` carries `query-customer`. The focus list is the same as at step 1, so there is no `focus` action. `set:query-customer` names a node that becomes drawn at this step; its badge fades in while the node does.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `set:query-customer` | query-customer | 0 | 800 | 800 |
| `pulse:query-customer` | query-customer | 0 | 300 | 300 |
| `callout:0` | query-customer | 0 | 300 | 300 |
| `expand:load-customer` | load-customer | 0 | 800 | 800 |

`minMs` = 800. `query-customer` is a descendant of the focused `load-customer`, so it fades in bright (3.8, Appearing under focus). Its callout sits in its callout slot, right of its body.

### `tree-orders-call-tree.json` steps[3] (the fix appears while the old call is collapsed)

No `camera` action: T0 = 0. `load-customers` is named in `show`; none of its ancestors changes its expanded state or its visibility, so it has its own `appear` (rule 3), and its child `query-in` moves with it (rule 2). `load-customer` is collapsed: `collapse:load-customer` carries `query-customer` (rule 1).

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:load-customers` | load-customers | 0 | 800 | 800 |
| `set:load-customer` | load-customer | 0 | 800 | 800 |
| `mark:load-customer` | load-customer | 0 | 800 | 800 |
| `focus` | load-customers, load-customer | 0 | 800 | 800 |
| `title` | — | 0 | 300 | 300 |
| `collapse:load-customer` | load-customer | 0 | 800 | 800 |

`minMs` = 800. `load-customers` and `query-in` fade in bright, the brightness they have at step 3. The `focus` action exists because the dimming of `load-customers` and `query-in`, which are not drawn at step 2, changes. It changes no drawn node: those two fade in at their brightness of step 3.

## 16. What this file adds under SPEC 3.10

| Point | Where |
|---|---|
| 1 Object types | The node: sections 2 and 3. Visibility through the expanded state: SPEC 3.10 point 1 (an opened container) and section 6. The action that carries a node: section 9.1 |
| 2 Lines | None. The connector of the `tree` look is part of a node (section 4) |
| 3 Containers | A node holds its descendants, section 4. No node changes its parent |
| 4 Step fields | `expand` and `collapse`, section 5. No look of one step |
| 5 Never dimmed | None |
| 6 Action kinds | `expand`, `collapse` and `rows`, section 9.1. A node's connector fades with its `appear` and `disappear` |
| 7 Movers | None |
| 8 Numbers as text | None computed, section 11 |
| 9 References | No narrowing, section 6 |
| 10 Selection text | Section 10 |
| 11 Limits | Section 12 |
| 12 Validation errors | Section 14 |
| 13 Rows that open and close | The `list` look, sections 8.1 and 9.1; the `tree` look keeps its places |

SPEC 0.15 (3.10 point 3) changes nothing here: a node never changes its parent, so no node is drawn at both steps while an ancestor of it appears or disappears. Under SPEC 0.16 (3.7) the rows of the `list` look are fixed exactly, as 3.10 point 13 asks (8.1, 9.1); the placement of the `tree` look is the builder's, under the requirements of 8.2.

The look of every fact on a node is in section 13: a table row in the `list` look, a body in the `tree` look.
