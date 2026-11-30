# graph-walk

## Summary

A graph of entities and links walked step by step from seed nodes, with its queue beside it: the current node, the visited set, values written at nodes, failed links and a status that spreads to the nodes only they reach, two links racing to write one node, and drill-down into any node or link; for a breadth-first or depth-first walk, dependency resolution, or prices, permissions or settings that propagate through a graph. Not for services that send requests to each other (flow), one thing moving through its states (states), a tree without shared children or cycles (tree), or what piles up in a queue with no graph around it (buckets).

## Objects

A graph-walk shows the state an algorithm keeps while it walks a graph: the graph, the current node, the queue, the visited set and the value written at each node. Draw that, not the functions that run the walk. Its content is `direction`, `directed`, `illustrative`, `taintLabel`, `queue`, `nodes`, `edges` and `ghosts`.

- **Nodes** are the entities the code walks over: tokens, packages, groups, pages, accounts. `label`: the name a reader knows, at most 16 characters (`WBNB`, `http-client`). `seed: true` on the nodes the walk starts from, the ones the code already knows before it walks. `value`: what a node holds before the walk, such as a seed's known price. Up to sixteen nodes; the layout places them by their distance from the seeds, so the walk moves across the picture.
- **Edges** are the links the walk follows. `from` and `to` are node ids. Several links between one pair are one edge: `count` says how many (`"count": 1500` for 1,500 pools), `weight` gives one figure for the bundle (`"$4.1M"`). Never two edges between the same two nodes. `label` is optional and short, at most 12 characters: a version range, a pool's fee tier. An edge without `id` gets the id `"<from>-><to>"`; give an `id` to an edge you will open or fail often. Up to thirty edges.
- `"directed": true` when a link only works one way, such as "depends on" or "inherits from"; leave it out for links that work both ways, such as a pool between two tokens.
- **Values** are short text you write: `"$2.41"`, `"3.1.2"`, `"15 min"`, at most 10 characters. Write money and versions as strings, so `"$1.00"` keeps its zeros. Put the exact figure in `data`.
- `taintLabel`: the word for the status that spreads from a failed link, as the code calls it: `"uncertain"`, `"unresolved"`, `"blocked"`. One word per visual.
- `queue`: `{ "label", "order", "visited" }`. `label` names the queue as the code does (`"Next to price"`, `"To resolve"`); `order` is `"fifo"` for breadth-first (the default) and `"lifo"` for depth-first; `visited` names what the walk has done (`"Priced"`, `"Resolved"`), or `false` to leave that column out. The panel is drawn beside the graph whenever a step uses `visit` or `enqueue`. Its `id` is `"queue"` unless you give another; no node may use it.
- **Ghosts** are outcomes that did not happen: `{ "id", "of", "label", "sublabel", "hidden": true }`, `of` a node or an edge, `label` the outcome (`"$0, out of routing"`, `"whole install fails"`), `sublabel` an optional consequence. Always `"hidden": true`: show it at the sentence that says "without this…", hide it at the next. One per node or edge, up to four; a ghost takes no `mark`.
- **Drill-down**: a node or an edge may hold another template in `inside`: `{ "template": "table", "tables": [ … ] }`, `{ "template": "code", "panes": [ … ] }`, `{ "template": "anatomy", … }` for the parts of one object, the rule that adds them up and the decision, or `{ "template": "formula", "lines": [ … ] }` for the arithmetic of one link. Write the inside as a scene of that template without `title`, `summary`, `steps` and `illustrative`; its step fields (`apply`, `figures`, `evaluate`, `decide`, `put`, `strike`) go into the walk's steps and name the inside's own ids. Give an `inside` only to the one or two objects the story goes into. While it is open, only it is drawn, with its edges as stubs; an open edge shows its two end nodes beside it.
- `"illustrative": true` when the graph is an example you made up to show how the code walks, rather than data from the work or its logs. The picture then carries the chip "example". Real names may stand for real things (a token the commit names, a real package), but the graph around them is the example. Never invent a production number in a visual that is not illustrative.
- A number the narration says beside the walk, such as how many links were refused, goes on screen as a `badge` on the queue panel (`"set": { "queue": { "badge": "104k refused" } }`) or as a callout.
- `ref` on nodes and edges where the code decides something about them: the function that fails a link, the one that marks nodes. Put the walk function's `ref` on the queue.
- Size: the validator estimates the picture at `"all"` and warns when it is over the size budget. Long labels, long values and weights, a crowded layer (more than five nodes at the same distance from the seeds) and ghosts make it large.

## Steps

Fields only a graph-walk has:

- `visit` (lasting): the node the walk takes now, or `null` when it ends. It leaves the queue and joins the visited set. A list of two to four nodes takes them together, for a level handled at once or two evaluations that run at the same time.
- `enqueue` (lasting): `[node ids]`, added to the queue in the order the code adds them. A hop runs along the edge from the current node to each, by itself. Never queue a node that is already in the queue or current.
- `write` (lasting): `{ "<node>": "$2.41" }`, the value the walk writes there. When the step also queues the node, the value travels with the hop. `{ "value": "$2", "via": "<edge>" }` sends it along that edge from its other end. `null` returns to the node's `value`.
- `fail` (lasting): `{ "<edge>": "ring too short" }`, the error in at most 20 characters. When the current node is an end of the edge, the failure travels there from it. `null` clears it.
- `taint` (lasting): `"spread"` marks exactly the nodes that a seed reaches only through failed edges; the engine finds them. Write a list of nodes instead when the code marks others, or `{ "spread": true, "add": [ … ], "except": [ … ] }` to correct the rule. It is computed at the step that writes it; write it again after more edges fail. `null` clears it.
- `race` (lasting): `{ "to": "<node>", "winner": { "via": "<edge>", "value": "$1" }, "loser": { "via": "<edge>", "value": "$2" } }`. Two values travel into one node; the winner's arrives first and is written, the loser's arrives later and is refused. Do not also `write` that node in the step.
- `restart: true` (lasting): the walk goes back to before the first step: no current node, an empty queue, nothing visited, values as defined, no failure, no taint. Use it with `part` to replay the walk.
- `open` (lasting): a node or an edge with `inside`, or `null` to close it.
- A `set`, `mark` or `pulse` on a node that a hop reaches in the step waits for the hop, so "the walk reaches CAKE, and CAKE is marked" is one step.
- A node takes the statuses `ok`, `busy`, `error`, `off`, never `active`: the current node has its own look. An edge takes only `off` from `set`; its error comes from `fail`.

How to cut a walk into steps:

- Step 0: the graph and the seeds queued with `enqueue`, saying what a node and a link stand for.
- Then one iteration per step: `visit` the next node of the queue, `enqueue` what it reaches, `write` their values. Keep the code's order: the queue on screen is the code's queue. A visit that adds nothing is still a step when the narration needs it ("CAKE adds nothing new"); otherwise skip ahead.
- A failure in the step where the walk reads the link, and the spread of the taint in the next step, so the viewer sees the cause before the effect.
- Up to twenty steps for an algorithm. When the walk is longer, show the iterations that matter and say what the others did.
- Before and after a fix: `"part": "Before"`, the old walk; then `"part": "After", "restart": true, "enqueue": [the seeds]`, the new walk on the same picture. An order-dependent bug: race once, `restart`, race again with the other winner, then the fixed walk.
- Drill-down: `open` the object in one step, point at what is inside in the next steps, close it with `"open": null` in its own step, and change the walk only after it is closed. While it is open, `focus`, `pulse`, `callout` and `camera` may name only it and what is inside it.
- A counterfactual: `show` the ghost at the sentence that says what would have happened, `hide` it at the next.
- End with the result: the queue empty, `"visit": null`, and the nodes the story is about in `focus`.

## Mistakes

- Two edges between the same two nodes: make one edge with `count`.
- Queueing a node that is already in the queue or is current; visiting nodes out of the queue's order without saying why.
- Writing a value as a long number (`97182.43`): write `"$97.2k"` and put the exact figure in `data`.
- `"status": "error"` on an edge through `set`: use `fail`, which shows the error text and lets the taint see it.
- `taint: "spread"` in the same step as the `fail` it depends on: the taint spreads while the failure is still travelling. Spread it in the next step.
- A taint written as a hand-made list that disagrees with the graph: use `"spread"`, and correct it with `add` or `except` only where the code really differs.
- Hiding a node that is current, queued or visited: use `restart` to take nodes out of the walk.
- `write` on the race's node in the race step; a race whose two edges do not both end at `to`.
- Changing the walk while a node or an edge is open: its hops and chips are not drawn. Close it first.
- A ghost without `"hidden": true`, or one that is never hidden again.
- Data invented for the picture without `"illustrative": true`, or narration that presents example values as measured.
- A graph of the classes that run the walk ("Walker", "Queue", "Pricer") instead of the graph the walk walks: draw the entities, and let the queue panel show the queue.

## Good and bad

Good: the work fixed how a pass prices tokens when a pool read fails. An illustrative graph of eight tokens, two of them seeds with exchange prices, the pools as bundled edges with their counts. Steps: the seeds are queued; WBNB is visited, CAKE is priced and queued, the one pool to X fails with "ring too short"; the taint spreads to X and Y, which only that pool reaches; the walk goes on through USDT, CAKE, BTCB, Z and W; the queue empties with X and Y uncertain; the failed pool opens to its anatomy, one side priced and one uncertain, so the write is skipped; it closes; a ghost shows "$0, out of routing" on the pools that would have been written down, and goes.

Good: a team under two groups got a different setting from run to run. Four nodes, directed. "Before": the groups are resolved at once and race to the team, Growth wins; `restart` and race again, Security wins. "After": `restart`, the groups are queued by priority, Security reaches the team first and Growth leaves it alone.

Bad: a graph-walk with every node visited in one step, or a walk whose `say` describes a queue the steps never fill. The viewer sees no order, which is what the walk is about.

Bad: a flow of "Indexer", "Price walker" and "Database" with an edge labelled "BFS". Nothing in it shows the walk, the queue or which tokens became uncertain.
