# Template `graph-walk`

Contract of one template under `visuals/SPEC.md` version 0.33, written under SPEC 3.10, with the standing of a section of SPEC. It adds to the common rules only in the ways 3.10 allows, states each addition (section 17), and changes nothing else; what it still needs from the common contract is asked for in section 16. "3.4", "3.10 point 7", "SPEC section 13" and so on are parts of SPEC; "composition section 22" is a section of `visuals/spec/composition.md`; a bare "section 7" is a section of this file. The need is `docs/tasks/figures.md` sections 2.2 and 2.3 and its seed request A.1. Examples: `visuals/examples/graph-walk-token-prices.json`, `visuals/examples/graph-walk-settings-race.json`, `visuals/examples/graph-walk-package-resolution.json`, each written as a scene (SPEC section 4).

## 1. What it is for

An algorithm that walks a graph, shown by the state the algorithm keeps rather than by the components that run it. **Nodes** are entities, **edges** are the links between them, and several links between one pair are one bundled edge with a count and a weight. The walk starts from **seed** nodes and goes step by step: the **current** node, the **queue** of nodes waiting their turn, in order, in a panel beside the graph, the **visited** set, and the **value** the walk writes at each node. A link can **fail**, with a short error; a **taint**, a status such as "uncertain", then marks the nodes that only failed links reach. Two links can **race** to write the same node, with a declared winner. A **ghost** shows an outcome that did not happen, and is cleared again. Any node or edge can **open** to show another template inside it, and close again. Chapters replay the walk on the same layout, so a fix shows as "before" and "after" on one picture.

Typical subjects: a breadth-first or depth-first walk; prices, permissions or settings that propagate from known nodes through a graph; dependency or package resolution; reachability after a link breaks; an order-dependent result that a fix makes stable.

Another template fits better when:

- services send requests, jobs or data to each other and the path of one request is the point: `flow`;
- one thing moves through the states the code gives it: `states`;
- the structure is a tree, without cycles and without shared children: `tree`;
- what piles up in a queue or a cache is the point, without a graph around it: `buckets`;
- the walk is only a means and the result is a few numbers: `chart` or `table`.

### Common cases

- **Breadth-first.** Step 0 queues the seeds with `enqueue`. Each later step is one iteration: `visit` takes the node at the head of the queue, and `enqueue` queues the nodes it reaches, in the order the code queues them, with their values in `write`. A hop runs from the current node along each edge to each node it queues (section 5.2), so the viewer sees the walk move one hop at a time.
- **Depth-first** is the same with `"queue": { "order": "lifo" }`: the last node queued is the next one taken.
- **A level at a time.** `visit` may name several nodes, taken together; that is also how two evaluations that run at once are shown before a `race`.
- **A failed link and what it cuts off.** Fail the edge with `fail` in the step where the walk reads it, and spread the taint with `"taint": "spread"` in the next step. The engine marks exactly the nodes that a seed reaches only through failed edges (section 5.3). Write a list instead when the code marks something else.
- **Order-dependence.** `race` sends two values along two edges into one node; the winner's value is written and the loser's is refused. Play it twice with different winners, `restart` in between.
- **Before and after.** Start each chapter with `part` and `"restart": true`: the walk goes back to where it was before the first step, on the same nodes and edges in the same places, and only what the fix changes moves.
- **Drill-down.** Give the node or the edge an `inside` of another template, open it with `open` when the narration goes into it, and close it with `"open": null` when the narration comes back (composition section 22).
- **A counterfactual.** Define a ghost (SPEC 3.11) with `"hidden": true` beside a node or an edge, show it at the sentence that says "without this…", and hide it at the next.
- **A number said aloud.** A count the narration says beside the walk, such as how many links were refused, is a `badge` on the queue panel, set with `set`, or a callout, so that it is on screen.
- **Example data.** When the graph is an illustration and not data from the work, set `"illustrative": true` (SPEC section 4): the picture carries the chip "example".

## 2. Scene content

```jsonc
{
  "template": "graph-walk",
  "direction": "right",
  "directed": false,
  "illustrative": true,
  "taintLabel": "uncertain",
  "queue": { "id": "queue", "label": "Next to price", "order": "fifo", "visited": "Priced" },
  "nodes": [
    { "id": "wbnb", "label": "WBNB", "seed": true, "value": "$612" },
    { "id": "x", "label": "X" }
  ],
  "edges": [
    { "id": "wbnb-x", "from": "wbnb", "to": "x", "count": 1, "weight": "$1.48M",
      "inside": { "template": "anatomy", "…": "…" } }
  ],
  "ghosts": [
    { "id": "ghost-pool-x", "of": "wbnb-x", "label": "$0, out of routing", "hidden": true }
  ]
}
```

**Scene fields** added to SPEC section 4:

| Field | Required | Meaning |
|---|---|---|
| `direction` | no | `"right"` (default) or `"down"`: the direction in which the walk moves away from the seeds |
| `directed` | no | `true`: an edge leads from `from` to `to`, is drawn with an arrowhead, and the walk travels it only that way. Default `false`: an edge is a link both ways |
| `taintLabel` | no | The word for the taint, drawn on every tainted node: `"uncertain"` (default), `"unresolved"`, `"blocked"`. 1 to 24 characters |
| `queue` | no | The queue panel, below. Its defaults hold when it is left out |
| `nodes` | yes | At least one node |
| `edges` | no | Default `[]` |
| `ghosts` | no | The ghosts of SPEC 3.11, beside nodes and edges. Default `[]` |

**Node**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `sublabel` | no | Small second line |
| `seed` | no | `true`: the walk starts here (section 5.3 and the layout read it). Default `false` |
| `value` | no | String or number: the node's value before the first step, such as the price a seed already has |
| `inside` | no | Another template, held by the node: `{ "template": "anatomy" \| "formula" \| "table" \| "code", …its content }` (composition section 22) |

**Edge**: the common fields of 3.2, with `label` optional, plus:

| Field | Required | Meaning |
|---|---|---|
| `from`, `to` | yes | Node ids, different. Without `directed` their order only names the edge |
| `count` | no | Integer from 1 to 999 999 999: how many links the edge bundles. Default 1 |
| `weight` | no | String or number: one figure for the whole bundle, such as `"$4.1M"` or `"depth 3"` |
| `inside` | no | As for a node |

**Ghost**: the common ghost of SPEC 3.11, the outcome that did not happen. Its `of` is a node or an edge; its `label` is the outcome, such as `"$0, out of routing"`.

**Queue**: the panel beside the graph (section 7). One per scene, an object.

| Field | Required | Meaning |
|---|---|---|
| `id` | no | Default `"queue"`. Unique in the scene like every id |
| `label` | no | Title of the panel. Default `"Queue"` |
| `order` | no | `"fifo"` (default): `enqueue` adds at the end. `"lifo"`: `enqueue` puts each node first, so the last one named is next |
| `visited` | no | Header of the visited column, default `"Visited"`; `false` leaves the column out |
| `note`, `ref`, `data` | no | As in 3.2 |

The panel is drawn when at least one step of the scene has `visit` or `enqueue`.

**Ids.** Nodes, ghosts and the queue have author ids. An edge without `id` gets the derived id `"<from>-><to>"`, as in a flow, and steps and the selection use it. Two edges may not join the same two nodes, in either direction: links between one pair are one edge with a `count`. So derived ids never collide. Objects of an inside follow composition section 2.

**Order of the scene** (for 3.8 and the selection): nodes in `nodes` order, edges in `edges` order, ghosts in `ghosts` order, the queue; the objects of an inside follow the node or edge that holds it.

**Not objects**: a hop (section 5.2), a chip in the panel (section 7), the queue tab and the value plate of a node (they belong to their node), the failure text of an edge (it belongs to its edge), the entry arrow of a seed and the example chip. None can be selected or named by a step; a click on a chip selects its node, as a click on a stub selects its edge (SPEC section 5).

## 3. Object types (SPEC 3.10 point 1)

| | node | edge | ghost | queue |
|---|---|---|---|---|
| Fields | 3.2 plus `sublabel`, `seed`, `value`, `inside` | 3.2 plus `from`, `to`, `count`, `weight`, `inside` | SPEC 3.11: `id`, `of`, `label`, `sublabel`, `note`, `data`, `hidden` | `id`, `label`, `order`, `visited`, `note`, `ref`, `data` |
| `label` | required | optional; the selection label of an edge without one is `"<from label> – <to label>"`, with `→` in place of `–` when `directed` | required | optional, default `"Queue"` |
| `hidden`, and named in `show` and `hide` | yes; a node that is current, queued or visited may not be hidden (section 5.1) | yes | yes, and starts hidden (SPEC 3.11) | no |
| `set` patch keys | `status` with every value except `active`; `badge`; `label`; `sublabel` | `status` with only `idle` and `off`; `label` | `label`; `sublabel` | `badge`; `label` |
| `mark` | yes | yes | no (SPEC 3.11) | yes |
| `focus`, `pulse`, `callout`, `camera` | yes; a callout sits beside the body | yes; a callout sits at the label plate | yes; a callout sits beside its outline | yes; the queue is never dimmed (section 4), and listing it in `focus` brightens nothing else; a callout sits at the title |
| Tab order | first, layer by layer, each layer in its order (section 7.1) | then, in `edges` order | then, in `ghosts` order | last |
| Item `type` | `node` | `edge` | `ghost` | `queue` |

`active` is refused on a node because the current node has a look of its own (section 12); `active` and `error` are refused on an edge because a hop shows travel and `fail` gives an edge its error with the text the taint reads (section 5.1). Any other patch is a validation error whose hint lists what the object accepts (3.4). Extra item fields and relation roles are in section 9.

## 4. Lines, containers, never dimmed (SPEC 3.10 points 2, 3, 5)

- **Line.** An edge is a line (3.10 point 2) whose ends are `from` and `to`. A ghost beside an edge is not a line.
- **Containers.** A node or an edge with `inside` holds the objects of its inside, which are visible only while it is open (3.10 point 1, last sentence; section 5.6). A listed node or edge in `focus` therefore keeps its inside bright (3.4, rule 2). No other container: a ghost is not inside its node, and the chips are not objects.
- **Never dimmed** (3.10 point 5): the queue panel with its chips, and the hops. The queue is the walk's state and stays readable whatever a step focuses. A seed's entry arrow, a node's tab and value plate and an edge's failure text are dimmed exactly when their object is; a ghost is dimmed by the rules of 3.4 as every object is, and a listed node or edge does not brighten its ghosts.

## 5. Step fields (SPEC 3.10 point 4)

| Field | Kind | Type | Meaning | Initial value |
|---|---|---|---|---|
| `restart` | lasting | `true` | Before this step's other walk fields, put the walk back to its state at step −1 | — |
| `visit` | lasting | node id \| node id[] \| `null` | The current node or nodes. They leave the queue and join the visited set. `null`: no current node | `null` |
| `enqueue` | lasting | node id[], at least one | Add these nodes to the queue, in this order (section 2, `order`) | the queue is empty |
| `write` | lasting | map node id → value \| `{ "value", "via" }` \| `null` | Write a value at a node. `null` returns it to the node's `value`, or to none | the nodes' `value` |
| `race` | lasting through its value | `{ "to", "winner": { "via", "value"? }, "loser": { "via", "value"? } }` | Two values travel along two edges into one node; the winner's is written, the loser's is refused | none |
| `fail` | lasting | map edge id → text \| `null` | Fail an edge, with a short error; `null` clears the failure | no edge failed |
| `taint` | lasting | `"spread"` \| node id[] \| `{ "spread": true, "add"?, "except"? }` \| `null` | The nodes that carry the taint (section 5.3) | none |
| `open` | lasting | node or edge id \| `null` | The node or edge whose inside is shown (section 5.6) | `null` |

These are applied in the place 3.10 point 4 gives a template's lasting fields, in this order: `restart`, `visit`, `enqueue`, `write`, `race`, `fail`, `taint`, `open`; then the common `show`, `hide`, `set`, `mark`, `camera`. `open` keeps the place SPEC 3.3 gives it. Where a rule of this section reads which nodes and edges are visible, it reads them once every lasting field of the step is applied, `show` and `hide` included, and "visible" means not hidden in the walk's own state (3.5), whether or not an object is open.

### 5.1 The walk state

The walk state at step N is W(N) = (C, Q, V, Val, F, T):

- C(N), the **current** nodes, a list, usually of one;
- Q(N), the **queue**, a list, next first;
- V(N), the **visited** list, in the order of the visits, the current nodes included;
- Val(v, N), the **value** of node v, or none;
- F(e, N), the **failure** of edge e: its text, or none;
- T(N), the **tainted** nodes, each marked as found by the rule or named by the author.

W(−1) is: C empty, Q empty, V empty, Val(v) the node's `value`, no failure, nothing tainted. Step N starts from W(N−1) and applies its fields in the order above:

1. `restart`: W becomes W(−1).
2. `visit`: C becomes the named nodes, in the order named, or empty for `null`. Each named node leaves Q, wherever it is, and is appended to V unless it is in V already.
3. `enqueue`: with `"fifo"` each node in turn is appended to Q; with `"lifo"` each node in turn is put first, so the last one named is next.
4. `write`: Val(v) becomes the value written, or the node's `value` (or none) for `null`.
5. `race`: Val(`to`) becomes the winner's `value`, when it has one.
6. `fail`: F(e) becomes the text, or none for `null`.
7. `taint`: T is computed as section 5.3 says.

Steps without a field keep that part of W from step N−1.

**The walk's nodes are not hidden.** At every step, no node of C(N), Q(N) and V(N) is hidden. A step that hides such a node, or a `visit` or `enqueue` that names a hidden node, is a validation error (section 13); to take nodes out of the walk, use `restart`.

### 5.2 Hops

A **hop** is the walk moving along one edge at one step: a capsule that leaves one end of the edge and carries a mark of the walk to where it stays (section 8.1). It comes from the fields; the author writes no hop.

An edge e is **usable from a to b** at step N when it joins a and b, is visible at N with both its ends, has no failure at N, and, in a `directed` scene, leads from a to b.

The hops H(N) of step N:

1. **Queued along an edge.** For each node v of `enqueue`, in order, except the `to` of the step's race: the first node c of C(N), in the order of `visit`, from which an edge e is usable to v gives a hop along e from c to v. It carries v's **queue tab**, and v's value when the step writes v in the short form, without `via`. When no such c exists, there is no hop: v's tab and its value come in where they stay (section 8.2).
2. **A value along a chosen edge.** For each `write` entry `{ "value", "via": e }`: a hop along e from its other end to v, carrying the value. e must be usable from that end to v. When rule 1 gives a hop along the same edge to the same node, the two are one hop that carries the tab and the value.
3. **A failure.** For each `fail` entry with a text on an edge e that is visible at N with both its ends and had no failure at N−1: the first node c of C(N) that is an end of e, and in a `directed` scene its `from`, gives a hop from c that runs to the middle of e and carries the failure. Without such a c the failure comes in where it stays.
4. **A race.** Two hops into the race's `to`: the winner's along `winner.via` from its other end, carrying the winner's value and, when the step queues `to`, its tab; and the loser's along `loser.via` from its other end, carrying the loser's value, which `to` refuses on arrival.

At most one hop runs along an edge in a step; two hops that rules 1 to 4 would send along one edge, other than the pair rule 2 joins, are a validation error.

*Note: why hops are derived.* The walk moves along an edge when it reaches a node through it. Deriving the hop from `visit` and `enqueue` keeps the picture in step with the queue for no extra writing, and a model cannot draw a hop that the walk did not take.

### 5.3 Taint

`taint` sets T(N), and T keeps it until a later `taint` or `restart`:

- `"spread"`: **the engine's rule.** Let S be the seeds visible at N. Let R be the nodes reached from S over the visible edges, and R' those reached from S over the visible edges that have no failure at N; in a `directed` scene both follow the direction of the edges. T(N) = R − R', each found by the rule. So a node is tainted exactly when every path from a seed to it runs through a failed edge, and a node with one path that needs no failed edge is not. Seeds are never tainted by the rule.
- A list of node ids: **the author's list.** Exactly these nodes, each named by the author. Use it when the code marks other nodes than the rule finds.
- `{ "spread": true, "add": [ids], "except": [ids] }`: **the rule with an override.** The rule's nodes, plus `add`, minus `except`. At least one of `add` and `except` is given; nodes from `add` count as named by the author.
- `null`: nothing is tainted.

The rule is computed at the step that writes `taint`, from that step's failures and visibility, and is not computed again at later steps: a later step that fails or clears an edge leaves T as it is until it writes `taint` again. So the taint spreads exactly at the sentence that says it spreads.

*Note: why the engine computes it.* A list written by hand goes wrong silently when the graph changes, and "reachable only through failed links" is a rule a reader can check on the picture. A deterministic rule with an explicit override keeps both: the common case costs one word, and a model that knows the code does something else can say so.

### 5.4 Race

`race` names `to`, a node, and two different edges, `winner.via` and `loser.via`, each usable from its other end to `to` at step N. The hops of rule 4 start together; the winner's arrives first and its value is written at `to` (lasting, as `write` would); the loser's arrives later, is refused and leaves (section 8.3). `value` is optional on both: without it the hop carries nothing but still races. The step may also queue `to`: its tab then rides with the winner. The step may not `write` `to`, and `to` may not be current at N. One race per step.

### 5.5 Restart: chapters on the same layout

`"restart": true` sets the walk back to W(−1) before the step's other walk fields, so a chapter can replay the walk from the start: `"part": "After", "restart": true, "enqueue": [seeds]`. Only the walk restarts. `show`, `hide`, `set`, `mark`, ghosts and `open` keep their own state, and the layout never changes (3.7), so the same nodes stand in the same places and only what differs moves. Every change that a restart makes is drawn by the ordinary actions of section 8.2: values return, chips leave, fills go back.

### 5.6 Open: drill-down into a node or an edge

`open` names a node or an edge that has `inside`, or `null`. Initial value `null`. Inside a graph-walk nothing opens further, so at most one object is open. Every rule that SPEC section 5 and composition sections 3 to 5 give for a flow node with `inside` holds for a graph-walk node or edge with `inside`, with "node" read as "node or edge" (SPEC section 5, "Objects with `inside`"):

- While an object is open, only it is drawn: a frame that hugs the picture of its inside, titled with its label (for an edge without one, its selection label), and its stubs. The rest of the graph, the ghosts and the queue panel are not drawn and count as not visible (3.6). Lasting fields may still change them.
- **Stubs of a node**: one for each of its edges, as for a flow node (composition section 10): a short line at the frame with the edge's label, or `×count` when it has no label and bundles more than one link, and the label of the node at its other end.
- **Stubs of an edge**: its two end nodes, the **end stubs**, on the two sides where the direction of the picture starts and ends, left and right for `"right"` and top and bottom for `"down"`: `from` on the start side, `to` on the end side, each joined to the frame by a short line. An end stub is the node it stands for: it shows the node's label, value, walk fill, taint, mark and status, and selecting it selects the node.
- **The place of an open object** (SPEC 3.10 point 3). A node's place is its body, as for a flow node. An edge's place is a box centred on the label point of its line (section 7.1), as wide as the edge's room (section 7.3) and 2.5 tall, the height of a node body of one line. The picture of the open object, its frame with the inside, the title bar and the stubs, is laid out on its own at full size, then scaled down as one piece to fit that place, as SPEC section 5 scales a node's inside into the node, and centred in it. The place is reserved from step −1 and moves nothing: while the object is closed nothing is drawn in it but what the walk draws there anyway.
- A step that changes `open` and does not set `camera` sets it to `"all"`, which fits the frame with its stubs, at their place. The `camera` action of that step brings the frame to full size; any growth on screen comes from it, as SPEC 3.8 says.
- **How `open` turns an edge into its frame.** The `open` action of SPEC 3.8 (0 to 800 ms) does for an edge what it does for a node, with these parts. During the first half everything that stops being drawn fades out linearly, except the edge and its two end nodes. Over the same half, along the curve of 3.8: the label plate moves to the top of the place and becomes the frame's title bar, its text turning into the title, the edge's label or its selection label; each end node, with its tab place and value plate, moves from its own place to the place of its end stub, at the end of the edge's place on its side (left and right for `"right"`, top and bottom for `"down"`), and shrinks to the size of the stub; the line fades out linearly, its failure text and status glyph with it. At 400 ms the end nodes are the end stubs, the title bar stands where the frame's top will be, and nothing of the inside is drawn. During the second half the frame's outline, the inside and the short lines that join the stubs to the frame fade in linearly. Closing is the reverse: during the first half the inside, the outline and the short lines fade out; during the second half the title bar turns back into the label plate, the stubs move back and grow into their nodes, the line fades in, and the rest of the graph, its ghosts and the queue panel fade in. A node opens and closes exactly as a flow node does (SPEC 3.8), its edges becoming stubs.
- **The viewer and the end stubs.** While an edge is open, its two end nodes count as drawn, as their end stubs, for the viewer: they can be selected, hovered and pointed at, `fit` fits their stubs, they are Tab stops after the objects of the inside, `from` then `to`, the open edge lists them as its `from` and `to` relations, and `describeElement` describes them as drawn. For the references of steps they count as not visible (3.10 point 9): while an edge is open a step names only the edge and its inside.
- The viewer opens a node or an edge with `inside` by a double-click, and goes back as SPEC section 5 says.

**A jump to step N** shows W(N): the fills, tabs, chips, values, failures and taint of step N, every waiting change of section 8.4 applied, the inside of the open object when one is open, and no hop.

*A frame of the opening.* `seek(9, 400)` of `graph-walk-token-prices.json`: the rest of the graph, the ghosts and the queue panel are gone; `WBNB` and `X`, with their value plates `$612` and `uncertain`, stand as end stubs at the left and the right end of the place of `wbnb-x`, the box around its label point; the title bar `V3 0.05%` stands at the top of that box; no line, outline or object of the anatomy is drawn; and the camera, moving from the whole scene to that box over 0 to 800 ms, has covered e(0.5) = 0.5 of its way.

## 6. Visibility and references (SPEC 3.5, 3.6, 3.10 point 9)

- A node is drawn when it is not hidden and no object is open; an edge when it is not hidden, both its ends are drawn, and no object is open. A ghost is drawn when it is not hidden, its node or edge is drawn, and no object is open. The one exception is for the viewer: while an edge is open, its two end nodes are drawn as end stubs (section 5.6); for the references of steps they are still not drawn.
- The queue panel is drawn when some step of the scene has `visit` or `enqueue` and no object is open at that step. A chip is drawn while its node is in Q or, with a visited column, in V.
- Hiding a node never changes its edges' `hidden`; showing it brings them back. A step must not `show` an edge whose end is hidden at that step, nor a ghost whose node or edge is.

References follow 3.6, narrowed (3.10 point 9):

- `visit`, `enqueue`, `write`, `race` and `taint` (its list, `add` and `except`) name only nodes, and `fail` only edges. `visit`, `enqueue` and the race's `to` name only nodes that are not hidden once the step's lasting fields are applied, and the race's two edges must not be hidden then either. These read the walk's own state: an object that is open does not make them invalid, it only keeps their hops from being drawn (section 8.3).
- `write` and `fail` may name nodes and edges that are hidden, to prepare them; no hop runs for them.
- `open` names an object that has `inside` and is not hidden once the step's other lasting fields are applied.
- While an object is open, `focus`, `pulse`, `callout` and `camera` may name only it and its inside.

## 7. Layout (SPEC 3.7)

Where nodes stand and how edges are routed is the builder's choice, as SPEC 3.7 says, within the fixed rules and the requirements below. The choice is deterministic: the same scene in a container of the same shape always gives the same picture.

### 7.1 Fixed rules

- **Layers.** The roots are the seeds in `nodes` order, or the first node when no node is a seed. The layer of a node is its distance from the roots in edges, counted over every edge of the scene, hidden ones included, **ignoring direction**. Nodes no root reaches form one extra layer after the last one. Within a layer, nodes keep the order in which a breadth-first walk from the roots first reaches them, taking the roots in `nodes` order and the edges of each node in `edges` order; the extra layer keeps `nodes` order. Because layers are distances that ignore direction, every edge joins two nodes of one layer or of two neighbouring layers.
- **Which way the picture reads.** With `"right"` the layers are columns from left to right, each read from the top; with `"down"` they are rows from top to bottom, each read from the left. Layers never wrap. So the walk moves across the picture as it moves away from the seeds.
- **A node's place** is a column of four parts, top to bottom: the place of its queue tab, its body, its value plate, and its ghost (SPEC 3.11). A part is reserved from step −1 when the node has it at some step: the tab when the node is queued at some step; the value plate when it has a value or is tainted at some step; the ghost when one stands beside it.
- **Seeds.** The entry arrow of a seed enters its body from the left, in both directions.
- **Edges.** An edge between two neighbouring layers runs across the space between them. An edge within one layer runs on the forward side of that layer, right of it with `"right"` and under it with `"down"`, as a bend outside the layer. With `"down"` the bend leaves and enters the bodies at their sides, the left node of the two on its left side and the right node on its right side, a seed always on its right side (its entry arrow stands on the left), and runs down in the gap beside the column, so that it reaches the body itself and never runs through a value plate or a ghost place. The label plate sits beside the line at the label point; the failure text, when the edge has one at some step, sits on the other side of the line at the same point; its ghost sits beside the label plate, further from the line.
- **The queue panel** stands right of the graph in both directions, its top level with the top of the graph, 2.4 label sizes away. It is a frame with the queue's label in its title bar and, under it, the queue column, next on top, and the visited column under its header. Each column reserves as many slots as it holds at its fullest step, at least one.
- **Chips** are all the same size, as wide as the longest node label at any step allows. At step N a chip stands in slot k of the queue column when its node is k-th in Q(N), else in slot k of the visited column when it is k-th in V(N).
- **Reserved from step −1.** Every node with its column, every edge with its plates and, when it has `inside`, its place (section 5.6), every ghost, the panel with all its slots, and beside every object that a step pins a callout to, a place for its bubble.
- **What never moves.** Nodes, edges, plates, the panel and its slots keep their places at every step. Only hops and chips move.

### 7.2 Requirements

Each picture the builder draws meets all of these, for every scene the template allows, both directions included.

1. **Nothing is run through.** No line runs through a body, a plate, a tab place, a ghost or the panel, and no line but its own runs through the place of an edge with `inside` (section 5.6).
2. **No line on another.** Two lines never lie on each other for any length; where two cross, they cross at an angle of at least 45°, at least 6 px from every plate.
3. **Plates.** A label plate, a failure text and a ghost sit nearer to their own line or node than to any other, cover no body, sign, tab place or other plate, are crossed by no line and stand inside the bounds of the picture. The ghost of an edge stays on the side of the label plate, beyond it or beside it along the line. The label plate of an edge that carries a hop at some step stands clear of the band its capsule sweeps, the capsule with its halo of 2.5 px (SPEC section 13, packets). When the plates of a scene do not all fit at the sizes of section 7.3, the builder makes room: it widens the gaps between the nodes of a layer and the spaces between the layers, by the smallest steps that make them fit, and the estimate of section 7.3 counts what it draws.
4. **Room for hops.** On every edge that carries a hop at some step, the part of the line between the two outlines is longer than its longest capsule by at least three label sizes, as SPEC section 13 asks for packets; a failure hop needs the same room from the outline of its start to the middle of the edge.
5. **Chips move clear.** A chip that moves between two slots never covers a chip at rest; its path leaves the column and comes back to it where one is in its way, as items of `buckets` do. A moving chip is drawn above the panel and every chip at rest.
6. **End stubs** sit on their sides of the frame, centred on the frame's middle line, and their lines meet the frame at right angles.
7. **The same scene, the same picture.** Places depend on the scene and the shape of the container alone, never on the step or on the view.
8. **Readable at a glance.** A scene within the recommended limits of section 11 whose estimate (section 7.3) passes the size budget of 3.9 draws its labels at 11 px or more at `"all"` in a picture of 1280 by 720 (SPEC section 13). The values of the hops, the labels of the chips and the labels of the ghosts are drawn at the label size, 13 px, as the labels are, and count so in section 7.3.

### 7.3 Size at `"all"`

For the size budget of SPEC 3.9 the validator estimates the picture at `"all"` from the scene alone, in label sizes, with these constants: text measured as SPEC 3.9 says ("Text in an estimate"), Text(s) in the UI font and mono(s), SPEC's Mono(s), in the monospace font; a glyph 1.1; a text line 1.3; padding and gaps 1.2; a plate 1.6 tall. Every text counts at its longest over all steps (3.7).

- **A node's column.** Body: the larger of 4.4 and Text(the longer of its label and sublabel) + 2.4 wide; 1.3 per text line (one, or two when it has a sublabel at some step) + 1.2 tall. Tab place: 1.1 tall. Value plate: mono(its longest value, the values races bring to it included) + 1.2 wide, + 0.55 + Text(`taintLabel`) when it is tainted at some step (without a value, Text(`taintLabel`) + 1.2); 1.6 tall. A ghost: as SPEC 3.11 sizes it, its texts measured with Text. The column is as wide as the widest of these and as tall as the parts it has added up.
- **An edge's plates.** The label plate: the items it has, of Text(label), `×count` when `count` is more than 1, counted Text(`×count`), which is 0.9 + 0.7 × its digits + 0.6 for each comma, and Text(`weight`), with 0.55 between two neighbouring items, + 1.2; 0 when it has none of the three. The failure text: Text(its longest text) + 1.2. Its ghost, as for a node, counts as one of its plates. The **room** of an edge is the widest of its plates, and, when it carries a hop at some step, mono(the longest value a hop carries along it) + 1.2, at least 1.4, + 3.0; when it carries a failure hop, whose capsule is 2.0 long, it is also at least 2 × (2.0 + 3.0) = 10.0, so that the line from the outline of the start to the middle is longer than the capsule by three label sizes (requirement 4).
- **With `"right"`.** A layer is as wide as its widest column, + 2.2 for the entry arrows when it holds a seed, and as tall as its columns + 1.2 between each two. The space after layer k is 2.4 + the larger of 2.4 and the largest room of the edges between layers k and k+1, when there is a layer k+1; + 2.4 + the largest room of the edges within layer k, when it has any. The graph is the layers and spaces side by side; it is as tall as the larger of its tallest layer and, for any two neighbouring layers, 2.0 × the edges with a plate between them, 2.8 when it carries a hop, whose plate stands clear of the capsule, an edge with `inside` counting 2.9 for its place (section 5.6), + the height of each ghost beside such an edge, + 2.4.
- **With `"down"`.** A layer is as tall as its tallest column, and as wide as its columns + 1.2 between each two + 2.2 for each seed in it. The space after layer k is 2.4 + the larger of 2.4, 1.6 when an edge between layers k and k+1 has a plate, or 2.5 when one of them has `inside` (its place, section 5.6), the height of the tallest ghost beside such an edge, and 4.4 when one carries a hop, or 10.0 when one carries a failure hop; + 2.4 + 1.6 when layer k has edges within it, or 2.5 when one of them has `inside`, or + 4.4 when one of them carries a hop, or 10.0 when one carries a failure hop. Each space also has a width: 1.2 + the sum over the edges between the two layers of (their widest plate + 1.2, + half the longest capsule + 0.4 when it carries a hop and has a plate). The graph is the layers and spaces one under the other, as wide as the widest layer or space + 2.4.
- **The panel**, when it is drawn: 1.2 + c × (Text(the longest node label) + 2.4) + (c − 1) × 1.2 + 1.2 wide, c being 2 with a visited column and 1 without, and at least Text(the queue's label) + 1.1 + 2.4, + 1.2 + Text(its longest badge) when it has one; 2.5 for the title bar + 1.3 for the visited header when there is one + 1.8 × the most slots of a column + 1.2 tall.
- **The picture.** W = 6.2 + the graph's width + 2.4 + the panel's width (without a panel, 6.2 + the graph's width). H = 6.0 + the top band + the larger of the graph's and the panel's height. The 6.2 and 6.0 are the 36 px the runtime leaves on each side of a picture of 1280 by 720. The top band is the step title's: 0 when no step has a `title`, 2.9 when the longest has at most 60 characters, 4.5 otherwise. With `illustrative` the band and the width count the example chip as SPEC 3.9 says.
- **A frame a step opens** is estimated by composition section 13.2, point 5 and its extension in composition section 22.

The estimate is never smaller than the picture the layout draws when it measures text with the estimating measure of SPEC 3.9, the widening of requirement 3 and the plates that stand outside the graph included: it is the larger, in width and in height, of the sum above and of 6.2 + the width of the layout's bounds by 6.0 + the top band + their height. It is compared with the size budget as SPEC 3.9 says. The three examples:

| Example | Graph | Panel | W | H |
|---|---|---|---|---|
| `graph-walk-token-prices.json` | three layers, widths 7.8, 6.6 and 6.6, spaces 25.55 (the ghost beside `wbnb-x`, 13.3, and the bend of `wbnb-usdt` within layer 0) and 24.05; 70.6 × 25.7 | 14.8 × 15.8 (six visited) | 94.09 (the layout widens the gaps of the layers, its bounds are 87.89) | 39.4 (the layout's graph is 30.5 tall; top band 2.9 for the example chip) |
| `graph-walk-settings-race.json` | three layers, widths 11.8, 8.5 and 7.75, spaces 10.26 each; 48.57 × 16.6 | 19.1 × 12.2 | 76.27 | 22.6 |
| `graph-walk-package-resolution.json` | four layers, widths 16.0 (the ghost beside `app`), 9.55, 8.9 and 7.6, spaces 9.65, 12.4 (an edge with a failure hop, 10.0 of room) and 6.5; 70.6 × 20.4 | 22.7 × 15.8 | 101.9 | 26.4 |

## 8. Time (SPEC 3.10 points 6 and 7)

### 8.1 Movers

Two kinds of things move, both movers in the sense of 3.10 point 7:

- **The marks a hop carries**: a node's queue tab, its value, an edge's failure, and the two values of a race. Each stays in the picture between its actions at its place: the tab on its node, the value in its plate, the failure on the middle of its edge. During a hop they travel together, as one capsule, from the start of the hop to their place. The loser's value of a race is a mover whose whole life is its move: it comes in at the start of its hop and leaves at its end (section 16, R5). At step −1 the values of the definition are in their plates, and there are no tabs and no failures.
- **Chips.** A chip stays in its slot between its actions, and moves from slot to slot only during them. At step −1 there are none.

### 8.2 Action kinds

In the order of actions with the same start these kinds come between `token` and the table kinds, in this order: `visit`, `hop`, `chip`, `value`, `fail`, `taint`.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `visit` | `visit` | The walk fill of at least one node differs between steps N−1 and N: current when in C, visited when in V and not in C, none otherwise | The nodes of C(N) whose fill changes, in the order of `visit`, then the other nodes whose fill changes, in the order of the scene | At T0 | 800 ms |
| `hop` | `hop:wbnb-x`, the id of its edge | A hop of H(N) (section 5.2) | The edge, then the node the hop reaches; the edge alone for a failure | As a mover: at T1 | 1200 ms; the loser of a race 2100 ms |
| `chip` | `chip:cake`, the id of its node | The node's place in the panel differs between N−1 and N: a queue slot, a visited slot, or none. Its tab follows its queue slot | The node | As a mover: at T1. A chip that comes into the queue while a hop of the step reaches its node waits for the earliest such hop (section 8.4) | 800 ms; 300 ms for a chip that waits |
| `value` | `value:z` | Val(v) differs between N−1 and N, and no hop of the step, other than a race loser's, carries v's value | The node | At T1 | 800 ms |
| `fail` | `fail:wbnb-x` | F(e) differs between N−1 and N, and no hop of the step carries the failure | The edge | At T1 | 800 ms |
| `taint` | `taint` | T(N) differs from T(N−1) as a set of nodes | The nodes that become tainted, wave by wave (section 8.3), each wave in the order of the scene; then the nodes that stop being tainted, in the order of the scene | At T1 | 400 ms × the number of waves, at least 400 ms |

T0 and T1 are the common values of 3.8: T0 is 800 when the step has a `camera`, `open` or `scene` action, otherwise 0; T1 is T0 + 800 when the step has `appear` actions, otherwise T0.

**Order within a kind.** `hop`: the hops of rule 1 in the order of `enqueue`, then those of rule 2 in the order of `write`, then those of rule 3 in the order of `fail`, then the race's winner and loser. `chip`: the nodes of `visit` in order, then those of `enqueue` in order, then the others in the order of the scene. `value`: the nodes of `write` in order, then the others in the order of the scene. `fail`: the edges of `fail` in order, then the others in the order of the scene. A hop counts as named by the step through the node it reaches (rules 1, 2 and 4) or through its failed edge (rule 3), so this is the order of 3.8 applied to hops.

The `open` action and `camera` are those of 3.8, with "node" read as "node or edge" (section 5.6): `targets` of `open` is the object that closes, then the object that opens.

### 8.3 What each action draws

- `visit`: the fill of each target cross-fades, linearly, from its look at N−1 to its look at N (section 12), and so does the fill of its chip.
- `hop`: a capsule (section 12) that travels along the drawn line of its edge, between the outlines of the two nodes, from the start of the hop: at time t it is at the fraction e(u) of the length of its path, u = (t − start) / 1200 and e the curve of 3.8. A failure hop's path ends at the middle of the edge. At the end of the 1200 ms the capsule is gone and the marks it carried are at their places: the tab on the node with its number, the value in the plate, which it replaces at that moment, the failure's cross on the middle of the edge and its text beside it. The race loser travels its path over 1800 ms, u = (t − start) / 1800, so it arrives after the winner; during its last 300 ms it is drawn outlined, with its value struck through, and fades out linearly at the end of its path, and it leaves nothing behind.
- `chip`: a chip that has a slot at both steps moves from its slot at N−1 to its slot at N along the curve of 3.8, on a path that meets requirement 5 of section 7.2. A chip that comes in without a hop draws nothing for the first 400 ms and fades in at its slot over the last 400 ms; one that waits for a hop fades in over its 300 ms; one that leaves fades out over the first 400 ms. In the same action the node's tab changes: it fades out when the node leaves the queue, its number cross-fades when the position changes, and it fades in together with the chip when the node comes into the queue and no hop carries the tab. A tab that a hop carries in is drawn by the hop.
- `value`: the plate's text cross-fades, linearly, from the old value to the new one.
- `fail`: the cross and the failure text fade in, fade out, or cross-fade to the new text, linearly.
- `taint`: the waves. Wave 1 holds the nodes that become tainted and are an end of an edge that has a failure at N or are joined by a visible edge to a node that was tainted at N−1 and still is; when none is, wave 1 holds every node that becomes tainted. Wave k + 1 holds those of the rest that a visible edge joins to a node of wave k. Nodes still left form one last wave. Wave k runs from start + 400 (k − 1) for 400 ms: the stipple of its nodes and of their chips, and the taint label in their plates, fade in linearly. The nodes that stop being tainted fade out during the first 400 ms.

While an object is open, an action whose objects are not drawn draws nothing, but it is still an action with its place in the schedule. What an end stub shows (section 5.6) takes the new look at the end of the action that changes it.

### 8.4 Waiting changes

Declared under 3.10 point 7:

- A `set`, `mark` or `pulse` on a node where a hop of step N ends waits for the earliest such hop: it starts when that hop's capsule arrives, at its start + 1200, and lasts 300 ms. A race loser's hop ends at its node at its start + 2100, so the winner's is always the earliest.
- A `set`, `mark` or `pulse` on an edge where a failure hop ends waits for it in the same way.
- The `chip` action of a node that comes into the queue while a hop of the step reaches it is a change that `enqueue` makes to the node where that hop ends; it waits for the earliest such hop, starts at its arrival, and lasts 300 ms.

`retime` treats these as waiting changes: they follow their hop unless they are moved themselves. Nothing else waits. In particular the `taint` action does not wait for a failure hop of the same step, which is why a step that fails an edge and spreads the taint from it gets a warning (section 13).

### 8.5 What leaves, repeats, loops, other modes

- **What leaves.** Nothing beyond the common rules of 3.8: hops have ended when the step's run ends, and nothing of them is drawn at step N+1.
- **Repeats.** Hops are not packets: they do not repeat. **Loops**: this template adds none.
- **Without animation** the step is drawn as it is at its end, as 3.8 says: no capsule, every mark at its place.
- **With reduced motion** every action is a 200 ms fade at its start, as 3.8 says, and waiting changes start at T0. A hop fades its marks in at their places. The two capsules of a race are drawn still at the ends of their paths, the winner filled and the loser outlined and struck through, from their fade until the step ends, so the race reads without motion; they leave as momentary fields do (3.8). A chip cross-fades from its old slot to its new one; all waves of a `taint` fade together.

### 8.6 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera`, `open` or `scene` action, else 0. These run from 0 to 800.
2. T1 = T0 + 800 when the step has an `appear` action, else T0.
3. Every common action and `visit` start at T0 and last 800 ms, or 300 ms for `callout`, `pulse` and `title`, except the waiting changes.
4. A hop runs from T1 to T1 + 1200, a race loser's to T1 + 2100.
5. A chip that moves, comes in without a hop or leaves runs from T1 to T1 + 800; a chip that waits for a hop from the hop's end for 300 ms.
6. `value` and `fail` run from T1 to T1 + 800; `taint` from T1 for 400 ms per wave.
7. A `set`, `mark` or `pulse` that waits for a hop runs from T1 + 1200 for 300 ms.
8. `minMs` is the latest end, and 0 for a step with no action.

## 9. Selection (SPEC 3.10 points 1 and 10)

**Extra item fields:**

| Type | Field | Meaning |
|---|---|---|
| node | `seed` | `true` or `false` |
| node | `current` | `true` when it is in C(N) |
| node | `queuePosition` | Its position in Q(N), from 1, or `null` |
| node | `visitOrder` | Its position in V(N), from 1, or `null` |
| node | `value` | Val(v, N), or `null` |
| node | `previousValue` | At a step where Val changed: Val(v, N−1), or `null` when it had none. Absent otherwise |
| node | `tainted` | `"rule"` or `"author"` when it is in T(N), `null` otherwise |
| edge | `from`, `to`, `directed` | Node ids, and the scene's `directed` |
| edge | `count`, `weight` | With the default filled in; `weight` `null` when there is none |
| edge | `failure` | F(e, N), or `null` |
| edge | `hop` | `{ "from", "to", "carries" }` when a hop runs along it at step N: its start node, the node it reaches or `null` for a failure, and what it carries, a list of `"tab"`, `"value"`, `"failure"`; `null` otherwise |
| edge | `race` | `"winner"` or `"loser"` when the step's race runs along it, `null` otherwise |
| ghost | `of` | Its node or edge (SPEC 3.11) |
| queue | `order` | `"fifo"` or `"lifo"` |
| queue | `queue`, `visited`, `current` | Q(N), V(N) and C(N), as node ids |

`state.packets` is always `[]` in this template; hops are in `hop`.

**Relations.** Only objects that are drawn are listed (SPEC section 10).

| Selected | Roles |
|---|---|
| node | without `directed`: `linked-to` every drawn neighbour; with `directed`: `leads-to` the `to` of every drawn edge leaving it and `reached-from` the `from` of every drawn edge entering it; each with `via` set to the edge id and `viaLabel` to its label. `queued-in` the queue while it is queued and the panel is drawn. `has-ghost` each drawn ghost at it |
| edge | `from`, `to`; `has-ghost` each drawn ghost at it |
| ghost | `beside` its node or edge (SPEC 3.11) |
| queue | `holds` each node of Q(N), next first |
| node or edge with `inside`, while open | as composition section 12 says |

**Text patterns** (3.10 point 10). Type words: `Node`, `Edge`, `Ghost`, `Queue`. A scene with `illustrative` adds the sentence of SPEC section 10. After the first line of an item and its status, badge, mark and focus sentences (SPEC section 10), these sentences are added when they hold, in this order:

- node: `Seed: the walk starts here.`; `The current node of the walk.`, or `One of 2 current nodes of the walk.`; `In the queue, position 2 of 3.`; `Visited as number 3 of 6 so far.` (for a current node, `Visited as number 6.`); `Value: $2.41.`; at a step that changed it, `Value before this step: $2.00.` or `It had no value before this step.`; when tainted, `Marked uncertain: every path from a seed to it runs through a failed edge.` (by the rule) or `Marked uncertain.` (named by the author), with the scene's `taintLabel` in place of `uncertain`.
- edge: the first line is `Edge "V3 0.05%" (id wbnb-x), between WBNB and X, 1 link, $1.48M.`, with `from WBNB to X` when `directed`, `412 links` for a bundle, and the weight left out when there is none. Then `Failed: "ring too short".`; `A hop runs along it at this step, from WBNB to CAKE, carrying its place in the queue and the value $2.41.`, or for a failure `A hop runs along it at this step from WBNB and fails.`; `Won the race to Checkout at this step.` or `Lost the race to Checkout at this step: its value 15 min came second and was not written.`
- ghost: as SPEC 3.11 says, `Ghost "$0, out of routing" (id ghost-pool-x), beside edge "V3 0.05%": what would have happened otherwise, not what happened.`
- queue: `Queue "Next to price" (id queue), first in, first out.` (`last in, first out` for `"lifo"`); then `Holds 2 nodes, next first: USDT, CAKE.` or `Empty.`; `Visited so far, in order: WBNB.`; `Current: WBNB.` when C(N) is not empty.

Relations are written `Linked to: USDT, CAKE, X (V3 0.05%).`, `Leads to: router (^4.2).`, `Reached from: shop-app (^4.2).`, the label in parentheses only when the edge has one; `In the queue "Next to price".`; `Ghost: "$0, out of routing".`; `Beside: edge "V3 0.05%".`

## 10. Numbers as text (SPEC 3.10 point 8)

A value, a weight and a race's values that the author gave as numbers are shown in their shortest form; an author who needs `$1.00` or `1,500` writes a string. `count` is drawn as `×` followed by its decimal digits, with a comma between groups of three as the other templates group computed numbers: `×1,500`. Queue positions, visit order and the counts of the selection text are integers in decimal digits. The template computes no other number.

## 11. Limits (SPEC 3.10 point 11)

| What | Recommended | Hard |
|---|---|---|
| Nodes | up to 16 | 1 to 30 |
| Edges | up to 30 | 60 |
| Seeds | 1 to 4 | — |
| Steps in a scene (raised for an algorithm, as SPEC 3.9 allows) | up to 20 | 24 (3.9) |
| Layers with `"right"` | up to 6 | — |
| Layers with `"down"` | up to 5 | — |
| Nodes in one layer with `"right"` | up to 5 | — |
| Nodes in one layer with `"down"` | up to 4 | — |
| Nodes in the queue at one step | up to 8 | 16 |
| Nodes in one `visit` | 1, or 2 before a race | 4 |
| Hops in one step | up to 6 | 12 |
| Races in one step | 1 | 1 |
| Ghosts in a scene | up to 4 | 12 |
| Nodes and edges with `inside` | up to 3 | 8 |
| Depth of `inside` | 1 | 1 |
| `label` of a node, characters | 16 | 60 |
| `label` of an edge | 12 | 60 |
| `sublabel` | 20 | 60 |
| A value and a race's value, as text | 10 | 24 |
| `weight`, as text | 10 | 24 |
| Failure text | 20 | 40 |
| Ghost `label` | 24 | 60 |
| `taintLabel` | 12 | 24 |
| Queue `label`, `visited` | 16 | 40 |
| Estimated size at `"all"`, section 7.3, and of every frame a step opens | within the size budget of 3.9 | — |

The limits for labels are lower than in 3.9 because each node carries a tab and a value plate, and each edge a plate with its count and weight. Above the recommended counts the steps' cameras keep the text they show readable (SPEC section 13).

## 12. Visual language (SPEC section 13)

Three neutral tones and one accent; one place for each fact. A node reuses the body, an edge the line, the queue the frame with a title, and the ghost its look of SPEC section 13.

| Thing | Look |
|---|---|
| Node | A body: a rectangle with rounded corners, without a kind glyph. Mark on the outline with its glyph on the bottom-left corner, status glyph on the top-left corner, badge on the top-right corner, the sign that it opens on the bottom-right corner, selection and the other rings outside, as SPEC section 13 puts them on a body. **Its fill carries the walk**: paper when the walk has not taken it; the **visited tint**, ink mixed into the paper at 15 %, when it is visited; the accent, with the label in the paper tone, when it is current. Because the fill has this place, `off` on a node keeps the fill and is drawn by its slash and a label in the middle tone; `error` draws its cross and hatches over the fill |
| Taint | A stipple over the whole body: dots in the middle tone, or in the paper tone over the accent. The taint label follows the value in the value plate, in italics in the middle tone, or stands alone there when the node has no value. A chip of a tainted node is stippled the same way |
| Queue tab | A small capsule with an accent outline and the paper fill, centred on the top edge of the body and half above it, clear of the status glyph and the badge, holding the node's position in the queue, 1 for next, in ink digits. Drawn while the node is queued |
| Value plate | A plate in the paper tone without outline, centred under the body, with the value in the monospace font in ink |
| Seed | The entry arrow of `states`: a small filled ink dot outside the body with a short solid ink arrow into its left side |
| Edge | A line by the rules of SPEC section 13 for lines, solid, with an arrowhead at `to` only when `directed`. A bundle, `count` more than 1, is drawn as two parallel strokes 3 px apart. The label plate holds the label, then `×count`, then the weight, separated by a space. The mark colours the line; the status glyph sits on the line at the label point: `off` a slash, and the failure the cross on an ink disc, with the failure text in ink italics on a plate on the other side of the line. An edge with `inside` shows the sign that it opens at the end of its label plate |
| Hop | A capsule that follows the line: the filled accent capsule of a request packet with the value it carries in the paper tone, or a filled accent circle when it carries a tab alone; a failure travels as the error packet, an ink capsule with a cross. Never dimmed, plainly visible for its whole path as a packet is (SPEC section 13). A refused race value turns into an outlined accent capsule with its value struck through and fades |
| Ghost | The ghost of SPEC section 13: long dashes, the word `otherwise`, its label in italics. Under the value plate of its node, or beside the label plate of its edge, further from the line |
| Queue panel | A frame with a title (SPEC section 13): the queue's label in the title bar, the mark glyph after it and the badge at the right end. Under it the queue column and, past a thin rule in the middle tone, the visited column under its header in the middle tone. Never dimmed |
| Chip | A small capsule with its node's label, all chips the same width. It repeats its node's walk: queued, the paper fill with an accent outline; current, the accent fill with the label in the paper tone; visited, the visited tint with an ink outline; and the stipple when tainted. Never dimmed. A click on it selects its node |
| End stub | A small body with its node's label, walk fill, stipple and signs, its value plate under it, and a short solid line from it to the frame |

A current node that is tainted, has the status `error`, is marked changed and is selected still shows all five facts: the accent fill, the stipple, the cross with the hatch, the dashed accent outline and the selection ring.

## 13. Validation (SPEC 3.10 point 12)

Each issue has a path, a message and a hint. Besides the common checks:

| Problem | Example message | Hint |
|---|---|---|
| An edge's `from` or `to`, a ghost's `of`, a node in a step field or an edge in `fail` or `race` names no such object | `No node with id "cak".` | `Did you mean "cake"? Nodes: wbnb, usdt, cake, x.` For a field that takes edges: `Edges: wbnb-usdt, wbnb-cake, wbnb-x.` |
| A field that takes nodes names an edge, or the reverse | `"fail" names "x", a node.` | `"fail" takes edges. The edges of "x": wbnb-x, x-y.` |
| An edge from a node to itself | `Edge "x->x" joins "x" to itself.` | `A walk link joins two nodes. Leave it out, or put what it says in the node's "note".` |
| Two edges join the same two nodes | `"wbnb-x" and "x-wbnb" both join "wbnb" and "x".` | `Bundle them into one edge with "count": 2 and one "weight".` |
| `count` that is not a whole number from 1 to 999 999 999 | `"count" of "wbnb-cake" must be a whole number of at least 1.` | `It counts the links the edge bundles, such as 96 pools.` |
| `inside` without `template`, or of a template a graph-walk does not hold | `The inside of "wbnb-x" has no "template".` / `A graph-walk node cannot hold a "flow".` | `An inside holds "anatomy", "formula", "table" or "code", such as { "template": "anatomy", … }.` |
| `open` names an object without `inside`, or one that is not visible | `"cake" has no inside to open.` | `Objects that open: wbnb-x.` |
| `restart` with any value but `true` | `"restart" is true or left out.` | `Leave it out for a step that continues the walk.` |
| `visit` with an empty list, or a node twice | `"visit" at step 3 is empty.` | `Write "visit": null for no current node.` |
| `visit`, `enqueue` or the race's `to` names a node that is hidden at its step, or the race an edge that is | `Step 4 visits "y", which is hidden at step 4.` | `Show it in this step or earlier. It is shown from step 6 on.` |
| A step hides a node that is current, queued or visited | `Step 7 hides "z", which is in the queue.` | `Take it out of the walk first with "restart", or do not hide it.` |
| `enqueue` names a node that is current or already queued at that step, or one node twice | `"z" is already in the queue at step 4, position 2.` | `A node is queued once. Leave it out of "enqueue", and say in "say" that it was queued already.` |
| A `write` value or a race's value that is not a string or a number, or longer than the hard limit | `The value of "btcb" is 31 characters long.` | `Keep a value to about 10 characters, such as "$97.2k"; put the exact figure in the node's "data".` |
| `write` with `via` on an edge that is not usable into the node (section 5.2) | `"usdt-btcb" does not reach "z".` | `"via" is an edge of "z": usdt-z, cake-z. It must be visible and not failed.` |
| A `race` whose edges are the same, do not both reach `to`, are not usable into it, or are not visible | `"growth->checkout" and "security->org" do not both reach "checkout".` | `Both edges of a race end at "to". Edges into "checkout": growth->checkout, security->checkout.` |
| `write` of a race's `to` at the same step, or a race into a current node | `Step 2 writes "checkout" and races to it.` | `The race writes the winner's value. Leave "checkout" out of "write".` |
| Two hops along one edge at one step (section 5.2) | `Step 3 sends two hops along "wbnb-x": a value and a failure.` | `An edge carries one hop in a step. Fail it in one step and write through it in another.` |
| A failure text that is empty or longer than 40 characters | `The failure of "wbnb-x" is 52 characters long.` | `Keep the error to about 20 characters, such as "ring too short"; put the rest in the edge's "note".` |
| `"taint": "spread"`, or its object form, at a step with no visible seed | `Step 5 spreads the taint, but no seed is visible at step 5.` | `Mark the nodes where the walk starts with "seed": true, or name the tainted nodes in a list.` |
| The object form of `taint` without `"spread": true`, or without `add` and `except` | `The object form of "taint" needs "spread": true and "add" or "except".` | `Write "taint": "spread" for the rule alone, or a list of nodes.` |
| `set` with `status: "active"` on a node, or `"active"` or `"error"` on an edge | `An edge cannot have the status "error" from "set".` | `Use "fail": { "wbnb-x": "ring too short" }, which shows the error and lets the taint see it.` For `active`: `The current node and the hops show where the walk is. Use "visit".` |
| `set` with a key the object does not take | `A ghost accepts only "label" and "sublabel" in "set".` | `Show or hide the ghost with "show" and "hide".` |
| `hidden`, `show` or `hide` on the queue | `The queue cannot be hidden.` | `The queue panel is drawn while a step visits or queues a node. Leave it out of "show" and "hide".` |
| The queue's id taken by another object | `"queue" is a node and the id of the queue panel.` | `Give the panel another id with "queue": { "id": "frontier" }, or rename the node.` |
| `focus`, `pulse`, `callout` or `camera` names an object outside the open one | `Step 10 names "x", but "wbnb-x" is open, so only "wbnb-x" is drawn.` | `Close it with "open": null in this step, or name objects inside "wbnb-x".` |
| A step field of a template that no inside of the scene holds | `No template of this scene has the step field "apply".` | `This scene's own step fields are restart, visit, enqueue, write, race, fail, taint and open.` |

**Warnings:**

| Problem | Message |
|---|---|
| No node is a seed | `No node is a seed, so the walk has no start, and "x" is placed first. Mark the nodes where it starts with "seed": true.` |
| A node no seed reaches | `"w" cannot be reached from a seed, so it is drawn after the last layer.` |
| `visit` takes a queued node that is not next | `Step 5 visits "z", but "btcb" is next in the queue. If the walk takes nodes by another rule, say so in "say", or queue them in the order it takes them.` |
| `visit` takes a node never queued since the last restart, in a scene that uses `enqueue`, other than a seed | `Step 4 visits "y", which was never queued.` |
| `visit` or `enqueue` names a node visited since the last restart | `Step 6 queues "cake", which was visited at step 3.` |
| `enqueue` of a node that no usable edge joins to a current node, while some node is current | `Step 3 queues "w", but no edge leads to it from "usdt", so no hop is drawn.` With `directed`: `… "usdt->w" is missing; "w->usdt" points the other way.` |
| A step fails an edge with a hop and spreads the taint | `Step 2 fails "wbnb-x" and spreads the taint in the same step, so the taint spreads while the failure is still on its way. Fail the edge in one step and spread the taint in the next.` |
| A step clears a failure while a taint found by the rule stays | `Step 8 clears the failure of "wbnb-x", but the nodes it tainted at step 3 stay tainted. Write "taint": "spread" again, or "taint": null.` |
| `"taint": "spread"` that changes nothing | `"taint" at step 4 finds the nodes that are tainted already. Leave it out, or fail an edge first.` |
| Hops at a step where an object is open | `Step 10 queues "y" while "wbnb-x" is open, so its hop is not drawn. Close the object first.` |
| The queue holds more nodes than recommended | `The queue holds 11 nodes at step 6; more than 8 make the panel tall. Show a smaller graph, or a level at a time.` |
| More nodes, edges, layers or nodes in one layer than recommended for the direction | `Layer 1 holds 7 nodes; with "right" more than 5 make the text small. Use "direction": "down", or show fewer nodes.` |
| More steps than recommended | `The scene has 22 steps; more than 20 are hard to follow. Show a level at a time, or split the walk into two scenes.` |
| The estimated size is over the size budget (section 7.3) | `At "all" the picture is about 118 label sizes wide: the graph about 92 and the queue about 24. Shorten labels, values and weights, leave the visited column out with "visited": false, or use "direction": "down".` |
| A value, a weight, a failure text or a label over its recommended length | `The value of "btcb" has 14 characters; more than 10 widen its column.` |

Composition section 22 adds the checks of an inside held by a node or an edge.

## 14. Worked timing

Computed by hand from section 8 and SPEC 3.8, then compared with a script that follows this file. Times in milliseconds.

### `graph-walk-token-prices.json` steps[1] (a visit, a hop that queues and prices, a failure hop)

W(0): Q = [wbnb, usdt]. `visit` takes `wbnb`; `enqueue` queues `cake`, written `$2.41`; `fail` fails `wbnb-x`. No camera, nothing appears: T0 = T1 = 0. `wbnb-cake` is usable from `wbnb` to `cake`, so rule 1 gives one hop carrying `cake`'s tab and value. `wbnb` is an end of `wbnb-x` and is current, so rule 3 gives a failure hop to the middle of `wbnb-x`. No `value` or `fail` action: the hops carry both.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `visit` | wbnb | 0 | 800 | 800 |
| `hop:wbnb-cake` | wbnb-cake, cake | 0 | 1200 | 1200 |
| `hop:wbnb-x` | wbnb-x | 0 | 1200 | 1200 |
| `chip:wbnb` (queue slot 1 to visited slot 1) | wbnb | 0 | 800 | 800 |
| `chip:usdt` (queue slot 2 to 1, tab 2 to 1) | usdt | 0 | 800 | 800 |
| `chip:cake` (comes in, waits for `hop:wbnb-cake`) | cake | 1200 | 300 | 1500 |

`minMs` = 1500. `$2.41` lands in `cake`'s plate and its tab `2` on its top at 1200; the cross and "ring too short" appear on `wbnb-x` at 1200.

### `graph-walk-token-prices.json` steps[2] (the taint spreads in two waves)

T0 = T1 = 0. The visible seeds `wbnb` and `usdt` reach every node; without the failed `wbnb-x` they reach all but `x` and `y`. T(2) = {x, y}, both by the rule. Wave 1: `x`, an end of the failed edge; wave 2: `y`, joined to `x` by `x-y`. The focus starts.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | x, y, wbnb-x | 0 | 800 | 800 |
| `taint` | x, y | 0 | 800 | 800 |

`x` is stippled from 0 to 400, `y` from 400 to 800. `minMs` = 800.

### `graph-walk-settings-race.json` steps[2] (a level at a time, a race)

W(1): C = [org], Q = [growth, security]. `visit` takes both groups, `enqueue` queues `checkout`, the race's `to`, so its tab rides with the winner `growth->checkout`. T0 = T1 = 0.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `visit` | growth, security, org | 0 | 800 | 800 |
| `hop:growth->checkout` (winner: tab and `8 h`) | growth->checkout, checkout | 0 | 1200 | 1200 |
| `hop:security->checkout` (loser: `15 min`) | security->checkout, checkout | 0 | 2100 | 2100 |
| `chip:growth` (queue slot 1 to visited slot 2) | growth | 0 | 800 | 800 |
| `chip:security` (queue slot 2 to visited slot 3) | security | 0 | 800 | 800 |
| `chip:checkout` (waits for the winner) | checkout | 1200 | 300 | 1500 |

`8 h` is written at 1200. The loser's capsule reaches `checkout` at 1800, is drawn refused from 1800 and is gone at 2100. `minMs` = 2100.

### `graph-walk-settings-race.json` steps[3] (a restart that replays the first visit)

W(2): C = [growth, security], Q = [checkout], V = [org, growth, security], Val(checkout) = `8 h`. `restart` returns to W(−1); `visit` makes `org` current; `enqueue` queues `growth` and `security` again, with the values they had. T0 = T1 = 0. `org`'s chip stays in visited slot 1, so it has no `chip` action; `growth` and `security` had slots at step 2, so their chips move, and do not wait for the hops, which carry their tabs. `checkout` loses its value and its place.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `visit` | org, security, growth | 0 | 800 | 800 |
| `hop:org->growth` | org->growth, growth | 0 | 1200 | 1200 |
| `hop:org->security` | org->security, security | 0 | 1200 | 1200 |
| `chip:growth` (visited slot 2 to queue slot 1) | growth | 0 | 800 | 800 |
| `chip:security` (visited slot 3 to queue slot 2) | security | 0 | 800 | 800 |
| `chip:checkout` (leaves, with its tab) | checkout | 0 | 800 | 800 |
| `value:checkout` (`8 h` to none) | checkout | 0 | 800 | 800 |

`minMs` = 1200.

### `graph-walk-token-prices.json` steps[9] (an edge opens to an anatomy)

`open` changes to `wbnb-x` and the step sets no camera, so the camera becomes `"all"`, which now fits the frame of `wbnb-x` with its two end stubs, `wbnb` and `x`: T0 = 800. The focus of step 8 ends. The anatomy comes in with the `open` action and has no actions of its own (composition section 11.3).

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | wbnb-x | 0 | 800 | 800 |
| `open` | wbnb-x | 0 | 800 | 800 |
| `focus` | — | 800 | 800 | 1600 |

`minMs` = 1600.

### `graph-walk-package-resolution.json` steps[4] (a failure hop in a directed walk)

W(3): Q = [http, json, colors]. `visit` takes `http`. `http` is the `from` of `http->tls`, so the failure travels from `http` to the middle of the edge. `json` is queued already: no hop along `http->json`. T0 = T1 = 0.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `callout:0` | http->json | 0 | 300 | 300 |
| `visit` | http, logger | 0 | 800 | 800 |
| `hop:http->tls` | http->tls | 0 | 1200 | 1200 |
| `chip:http` (queue slot 1 to visited slot 4) | http | 0 | 800 | 800 |
| `chip:json` (queue slot 2 to 1) | json | 0 | 800 | 800 |
| `chip:colors` (queue slot 3 to 2) | colors | 0 | 800 | 800 |

`minMs` = 1200.

## 15. Delivery

- **Visual.** `{ "template": "graph-walk", "data": { "title", "summary", …the content of section 2 }, "steps": [ … ] }` (SPEC section 12). A scene with an inside stays a `graph-walk`.
- **`visuals/catalog.json`** gets, once the template is built, the entry `{ "name": "graph-walk", "summary": "A graph of entities and links walked step by step from seed nodes, with its queue beside it: the current node, the visited set, values written at nodes, failed links and a status that spreads to the nodes only they reach, two links racing to write one node, and drill-down into any node or link; for a breadth-first or depth-first walk, dependency resolution, or prices, permissions or settings that propagate through a graph. Not for services that send requests to each other (flow), one thing moving through its states (states), a tree without shared children or cycles (tree), or what piles up in a queue with no graph around it (buckets)." }`. The summary of `buckets` may gain: `A queue that a graph walk fills is part of the walk (graph-walk).`
- **`visuals/catalog/graph-walk.json`**: `dataSchema` with the scene fields of section 2, `inside` as one of the insides the build draws; `stepSchema` with the common step fields, the eight of section 5, and the step fields of the templates an inside may hold; the example `graph-walk-package-resolution.json`, the one whose inside, a `table`, is built today.
- **`validateVisual`, `listSteps`, `describeElement`** cover it as every template; `describeElement` of an object inside a node or edge that is closed at that step describes it as the viewer sees it after opening (SPEC section 12).

## 16. Requests to the common contract

SPEC 0.32 took in what this file asked for: objects that open, an edge included (SPEC section 5, "Objects with `inside`"; 3.10 point 3), a template's own recommendation of up to 20 steps for an algorithm (3.9), `illustrative` for every scene (SPEC sections 4, 10 and 13), the common ghost (3.11), and `anatomy` and `formula` as insides (SPEC section 14); SPEC 0.33 asks what section 5.6 now says of an open edge's place and opening (3.10 point 3).

- **R5. A mover whose life is one move.** Granted in SPEC 3.10 point 7.

## 17. What this file adds under SPEC 3.10

| Point | Where |
|---|---|
| 1 Object types | Node, edge, queue: sections 2 and 3; the ghost of SPEC 3.11, beside nodes and edges. Nodes and edges with `inside` make their inside visible only while open (section 5.6) |
| 2 Lines | The edge, section 4 |
| 3 Containers | A node or an edge with `inside`, section 4 |
| 4 Step fields | `restart`, `visit`, `enqueue`, `write`, `race`, `fail`, `taint`, `open`, all lasting, section 5; no look of one step |
| 5 Never dimmed | The queue panel and its chips, hops; entry arrows dim with their seeds; section 4 |
| 6 Action kinds | `visit`, `hop`, `chip`, `value`, `fail`, `taint`, section 8.2; how each draws, section 8.3 |
| 7 Movers | The marks a hop carries, and chips, section 8.1; waiting changes, section 8.4 |
| 8 Numbers as text | Section 10 |
| 9 References | Section 6 |
| 10 Selection text | Section 9 |
| 11 Limits | Section 11, the size estimate in section 7.3 |
| 12 Validation errors | Section 13 |
| 13 Rows that open and close | None |
| 14 A camera that follows objects that move | None |

## 18. Not in this version

- A graph inside a node or an edge, and edges that cross into an inside; anything inside an inside that opens.
- A graph-walk as a panel of a composition or as an inside (composition section 23).
- Values the engine computes, such as a sum or a shortest distance: values are what the author writes.
- A priority queue that inserts in the middle: `enqueue` appends or pushes; queue in the order the code takes.
- A taint that follows later failures by itself, several taint words in one scene, and a taint that spreads against `directed`.
- A hop along a path of several edges; more than one race in a step; races between more than two edges.
- Ghosts of whole subgraphs, and ghost edges or ghost nodes: a ghost is an outcome written beside a real object.
- Placing nodes by hand.
