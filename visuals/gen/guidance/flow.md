# flow

## Summary

Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).

## Objects

A flow is a picture of things that send work or data to each other. Its content is `direction`, `nodes`, `edges` and `groups`.

- `direction`: `"right"` (default) or `"down"`, the main direction things travel. Use `"down"` for layered pictures (client above server above database).
- **Nodes** are the things. `kind` sets the silhouette, so pick it by what the thing is: `user` (a person), `client` (a browser, an app, a CLI), `service` (a server or an API), `function` (a function or method), `worker` (a background process), `agent`, `database`, `cache`, `storage` (files, buckets), `queue`, `file`, `external` (a third party), `generic`. `sublabel` is a small second line: a route, a file, a role.
- **Edges** say who calls or sends to whom: `from` and `to` are node ids of the same level. `style`: `"sync"` (a call that waits for an answer, the default), `"async"` (fire and forget: an event, a queued job), `"data"` (data moving, such as replication or a file written). The label is short, at most about 18 characters: a method, a route, a verb (`INSERT`, `publish`, `GET /items`). Arguments and options go into the edge's `note` or `data`. An edge without `id` gets the id `"<from>-><to>"`; give an explicit `id` when two edges join the same two nodes. No edge from a node to itself.
- **Groups** are labelled frames: a node joins one with `"group": "<group id>"`. Use them for a process, a host or a layer ("Backend", "Worker process"). Groups do not nest; at most four.
- **Drill-down**: a node may hold a smaller flow in `inside` (`nodes`, `edges`, `groups`, `direction`). Use it when the story needs to go into one component, such as the functions of a handler. Inner objects share the id space of the visual. Edges never cross between levels. One level of depth is the norm. While the node is open, only it is drawn: its frame with the inner flow, and a short stub for each of its edges. Nothing outside it is drawn.
- **Which nodes the viewer can enter.** In the show every node answers a click. A click on a node with `inside` enters it and shows its inner flow. A click on any other node pauses the show, and the agent asks the viewer what they want to know about it. Decide this for every node:
  - a node the work added or changed, and that has parts worth showing, gets `inside` with those parts, even when no step opens it. The parts are the functions, handlers or steps the work added or changed in it, with the calls between them, two to six nodes, each with its `ref`;
  - a node with nothing new gets no `inside`, even when it has parts: the agent answers about it from its `note`, `ref` and `data`;
  - a changed node with nothing to show inside gets no `inside` either: an outside service, a store, a queue or a file whose change is one setting or one line. Say what changed in its `note` and `data`.
  Keep within the limits: one level of `inside`, a second only for an inner node that has changed parts of its own, and at most 30 nodes on all levels together. When that is too many, enter only the nodes the story is about.
- Draw the paths the story uses and the ones the work added or removed. An edge that no step uses and that the work did not touch is noise.
- Up to twelve nodes and sixteen edges on one level. When the story needs more, move the inside of one component into `inside`, merge routine helpers into the node that calls them, or split the story into two visuals.
- Keep it readable. The picture must be readable at `"camera": "all"` in a frame of 1280 by 720: labels at 11 px or more. What keeps it so is in your hands:
  - short labels: the code's name, not a sentence; details go into `sublabel`, `note` and `data`;
  - few objects: stay within the recommended limits, and leave out what the story does not need;
  - when a scene is over the recommended limits, put `camera` on the nodes of the current hop in every step that is about one hop, and return to `"camera": "all"` only for the overview and the closing step;
  - when the main path is long, make two visuals at a natural boundary, such as "saving the choice" and "reading it", rather than one long chain;
  - `"direction": "down"` fits a stack of layers, such as page, handler, service and store.
  The validator warns when the picture at `"all"` is too large for its labels to be read; treat that warning like any other and fix it.
- New parts that appear in an "after" chapter start with `"hidden": true` and carry `"change": "added"`. A path the work removed stays in the picture with `"change": "removed"`, or gets `mark` at the step where the story removes it.

## Steps

Fields only a flow has:

- `send` (momentary): packets that travel in this step. Each is `{ "path": [node ids], "label", "tone", "with" }`.
  - `path`: two or more nodes of one level. Each neighbouring pair must be joined by an edge visible at that step, in either direction. A packet may travel against the arrow: that is how an answer is shown. A path may visit a node again, but not twice in a row.
  - `label`: what travels, at most 18 characters: `job`, `order`, `200 OK`.
  - `tone`: `request` (default), `response`, `event`, `data`, `error`.
  - `"with": "previous"` makes a packet start together with the one before it. Without it, packets fly one after another in array order. Not on the first packet.
  - A `set`, `mark` or `pulse` on the node where a packet ends appears when the packet arrives, so "the job reaches the worker, and the worker becomes busy" is one step: a packet to the worker plus `"set": { "worker": { "status": "busy" } }`.
- `open` (lasting): the id of a node with `inside`, or `null` to close it again. While a node is open, only that node is drawn, as a frame with its inner flow and a stub for each of its edges, and the camera fits it. Everything outside it is not drawn and counts as not visible: at a step with a node open, `focus`, `pulse`, `callout`, `camera` and `send` may name only the open node and the objects inside it. `set`, `mark`, `show` and `hide` may still change outer objects, so that they look right when the node closes. Inner objects can be named in `focus`, `pulse`, `callout` and `send` only while their node is open.

How to cut a flow into steps:

- Step 0: the whole picture with nothing moving, or one packet on the main path, so the viewer sees where everything is.
- Then one step per hop that matters: a request arrives, a job is queued, a worker picks it up, a write lands. Two or three packets in one step only when they happen at the same moment (`with`) or form one short exchange.
- Use `focus` on the nodes of the current hop when the picture has more than five or six nodes, and `camera` on them as well when the nodes stand in a long row.
- When the story changes from "before" to "after", start the step with `part`, reveal the new parts with `show`, and mark what goes away with `mark` or `hide`.
- Go into a component with `open` when the story needs its inside, and come back with `"open": null`. The steps in between talk only about the inside: a packet from a neighbour arrives in the step before `open`, and the answer leaves in the step after `"open": null`.

## Mistakes

- A packet path between two nodes that have no edge between them, or whose edge is hidden at that step.
- Naming an inner node of a closed node in `focus`, `send` or `callout`.
- Opening a node and, in the same step or while it stays open, pointing at its neighbours with `focus`, `pulse`, `callout`, `camera` or `send`: while a node is open nothing outside it is drawn.
- A typo in a derived edge id: it is `"api->db"`, with the ids of the ends, not their labels.
- Two edges between the same pair of nodes without explicit ids.
- `show` on an object that is not hidden.
- A status set to `active` and never reset, so every node ends up active.
- Packets that say something different from `say`: the narration talks about the cache while the packet goes to the database.
- Drawing every class of a module. Draw what the story moves through.
- An `inside` on a node the work did not change, or on an outside service: the viewer enters it and finds nothing new.
- A component in which the work added or changed several functions, drawn without `inside`: the viewer cannot go into it.

## Good and bad

Good: the work moved a slow job out of a request handler into a queue. Nodes: the client, the API handler (`ref` to the route), the queue, the worker (`ref` to the job function), the database, with the queue and the worker marked as added. Steps: the request arrives; before, the handler did the slow work itself (a chapter "Before" with the old edge marked as removed); now it puts a job on the queue and answers at once; the worker takes the job; the worker writes the result.

Bad: a node "Business logic" and a node "Data layer" that do not exist in the code, connected by an edge labelled "uses". Nothing in it can be found in the repository, and nothing moves.
