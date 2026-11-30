# Composition: two templates in one scene

Contract under `visuals/SPEC.md` version 0.33 (first written at 0.25), with the standing of a section of SPEC (3.10). It defines two things: the template `composition`, two templates side by side in one scene with one list of steps, and a flow node that holds another template, so that opening a node shows rows or code. "3.4", "section 10" and so on are parts of SPEC; "section 7 here" or a bare "section 7" is a section of this file. Examples: `visuals/examples/composition/composition-mailer-retry.json`, `visuals/examples/composition/composition-refund-rows.json`, `visuals/examples/composition/flow-account-delete-rows.json`, `visuals/examples/composition/flow-webhook-signature-code.json`. The findings of `visuals/reviews/V7-composition-round-1.md` are applied. Sections 22 and 23 were added with `visuals/spec/graph-walk.md`: a node or an edge of a graph-walk that holds `anatomy`, `formula`, `table` or `code`, and why a walk's queue is drawn by the walk and not by a second panel. Their examples are `visuals/examples/graph-walk-token-prices.json` (an edge that opens to an anatomy) and `visuals/examples/graph-walk-package-resolution.json` (a node that opens to a table). SPEC 0.32 admits `formula` as a panel (section 2) and `anatomy` and `formula` as the inside of a flow node (section 3), and makes `illustrative` a field of every scene, a composition included (SPEC section 4).

Every template keeps its contract when it is drawn here. Its content, its step fields, its ids, its time rules, its limits and its validation are those of its section of SPEC or its file. This file adds what holds between templates and changes nothing inside one, except that its size estimate replaces the size warnings of the templates it holds (section 13.2).

## 1. What it is for

One story that moves between two pictures, each of which explains the other:

- **code next to a diagram**: the worker in a flow and the function it runs, with the lines that matter marked;
- **a table next to a flow**: the request that travels through the services and the rows it writes;
- **code next to a table**: the statement and the rows it changes;
- **a node that opens to another template**: zoom into a database and see its rows, zoom into a service and see its code.

A step talks about both pictures at once. A **tie** (section 6) shows that an object in one picture is the same thing as, or belongs to, an object in the other: this node is this file, this edge writes this row.

Something else fits better when:

- the two pictures tell separate stories, or follow one another: two scenes of a deck (SPEC section 9);
- the inside of a service is a few functions that call each other: an inner flow (SPEC section 5);
- one picture alone answers the question: a scene of that template. A composition costs width: each picture gets about half of it.

### Common cases

- **A flow beside code.** Let the flow run `"direction": "down"`, so it takes a narrow column beside the code. Tie the node to its pane at the first step, then tie edges and nodes to the lines that do the work as the story goes.
- **A flow beside a table.** Put the packet and the row it writes into one step, and tie the last edge of the packet's path, or the node where the path ends, to the row: the row comes in when the packet arrives (section 11.4).
- **A node that opens to rows or code.** Give the node `"inside": { "template": "table", "tables": [...] }` or `{ "template": "code", "panes": [...] }`. Open it with `open` in one step, and change what is inside it in the next steps: what the opening step itself shows or inserts inside comes in with the opening, without an animation of its own (section 11.3).
- **Closing a node.** At the step that closes a node, change nothing in the other panel: it comes back with the closing (section 11.3).
- **The camera.** A camera on one panel or on a few objects must still hold both ends of every tie of the step and every node of its packets' paths (section 15, warnings).
- **Callouts.** Pin callouts to the flow rather than to a code pane: a pane with a callout at any step keeps a callout margin at every step, and the margin costs a sixth of the picture's width.
- **A node that opens to the arithmetic.** `"inside": { "template": "anatomy", … }` shows the parts of one object, the rule that combines them and the decision; `{ "template": "formula", "lines": [ … ] }` the formula a node computes.
- **A formula beside a picture.** A `formula` panel of one to two short lines beside a flow, code or a table, its terms tied to what they stand for.
- **A walk that goes into one link.** A node or an edge of a `graph-walk` holds `anatomy`, `formula`, `table` or `code` in the same way. An edge opens with its two end nodes beside the frame, so the parts of the link stand between the things it joins (section 22).
- **A walk beside its queue** is not a composition: a `graph-walk` draws its own queue panel, in step with the walk by construction (section 23).

## 2. Scene content of a composition

```jsonc
{
  "version": 1,
  "id": "mailer-retry-side-by-side",
  "template": "composition",
  "title": "The mailer retries, next to its code",
  "panels": [
    { "id": "system", "template": "flow", "direction": "down",
      "nodes": [ { "id": "mailer", "kind": "worker", "label": "Mailer" } ], "edges": [] },
    { "id": "source", "template": "code",
      "panes": [ { "id": "mailer-ts", "label": "worker/src/mailer.ts", "lines": [ "…" ] } ] }
  ],
  "steps": [
    { "say": "This is the function the mailer runs.", "tie": [ { "from": "mailer", "to": "mailer-ts" } ] }
  ]
}
```

**Scene field** added to SPEC section 4: `panels`, an array of exactly two panels, drawn side by side in array order (section 10).

**Panel**: an object with these fields and no others:

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Pattern of 3.1. Unique among all ids of the scene |
| `template` | yes | `"flow"`, `"code"`, `"table"` or `"formula"`. The two panels have different templates |
| the content of that template | as its contract says | Exactly the scene fields that template adds to SPEC section 4: for `flow` `direction`, `nodes`, `edges`, `groups`; for `code` `panes`; for `table` `tables`; for `formula` `lines` and `align`. Written as in a scene of that template, with the same defaults |

A panel has no `label`, `note` or `hidden`, and no `title`, `summary` or `steps`: those belong to the scene. A panel is not an object in the sense of SPEC section 2: it cannot be selected, has no state of its own, and steps name it only in `camera` and `focus` (section 7).

**Ids.** Every object keeps the id its template gives it: author ids, and derived ids such as the edge `mailer->provider`, the cell `refunds#r3.status` or the line `mailer-ts.7`. All ids of the scene are unique together, panel ids included (3.1). These are the ids by which steps and the selection name objects. The id written on a row or a column stays unique only inside its table, as SPEC section 8 says: the row `r3` of `refunds` is the object `refunds#r3`, and a code line may also have the id `r3`. Every derived id is unique too: each one starts with an author id of its own template, up to its first `.`, `#` or `->`, and author ids are unique. A step and the selection name an object by that one id, without a panel prefix.

**Reserved names.** `panels` is a scene field and `tie` a step field of this file; no template defines a field of either name (SPEC 3.10 point 4).

**Order of the scene** (for 3.8 and the selection): the objects of the first panel in the order its template gives, then those of the second.

*Note: why no prefix.* Ids could have been written `source/mailer-ts`. Unique ids keep every id exactly as its template writes it, so a model writes a step as it would for either template, and SPEC 3.1 already asks for ids unique in the scene.

## 3. A node that holds another template

SPEC section 5 lets a node hold a smaller flow in `inside`. With this file, `inside` may instead hold the content of another template:

```jsonc
{ "id": "db", "kind": "database", "label": "Postgres",
  "inside": { "template": "table",
              "tables": [ { "id": "accounts", "label": "accounts", "columns": [ … ], "rows": [ … ] } ] } }
```

- `inside.template` is `"code"`, `"table"`, `"anatomy"` or `"formula"`. The other fields of `inside` are exactly that template's content: `panes` for code, `tables` for table, the scene fields of `visuals/spec/anatomy.md` section 2 for an anatomy, `lines` and `align` for a formula, as in a scene of that template, without `illustrative`, which belongs to the scene (SPEC section 4). `direction`, `nodes`, `edges` and `groups` are not allowed beside it.
- Without `template`, `inside` is an inner flow, exactly as SPEC section 5 says. `"template": "flow"` is not written.
- Only a flow node holds such an inside: a node of the top level, of an inner flow, or of a flow panel of a composition. Nothing inside such an inside opens further. A node or an edge of a `graph-walk` holds one too, under section 22.
- Such an inside counts as one level for the depth of `inside` (3.9): a node of an inner flow may hold a table, within the hard depth of 2.
- Its objects share the id space of the scene (section 2) and follow their own template's contract in everything.
- The node keeps every field and rule of a node: its kind, label, sublabel, group, edges, statuses and marks. While it is closed it is drawn as an ordinary node with the sign that it can be opened (SPEC section 5).

The scene is still a flow scene: `"template": "flow"`, with the step fields of the flow and those of the templates its nodes hold (section 6).

## 4. Instances

An **instance** is one picture of one template inside the scene: each panel of a composition, and each inside of another template. A flow with its inner flows is one instance; a code, table, anatomy or formula inside one of its nodes is another. A flow scene without such insides has one instance and nothing in this file changes it.

For each instance, its template's contract holds as if the instance were a scene of its own whose steps are the scene's steps:

- its content, object types, ids, containers and lines;
- its step fields, with their kind, initial value and rules (section 6);
- its validation, with the paths of the whole scene (sections 15 and 16), except its size warning, which section 13.2 replaces;
- its limits: a table inside holds at most three tables, a code panel at most three panes. The limits per step and per scene of 3.9, such as packets and callouts in a step and steps in a scene, count the whole scene;
- its layout, which is computed for the instance alone and then placed (section 10);
- its action kinds and their schedule, within the one schedule of the step (section 11).

## 5. State and visibility

**Own state.** At every step, each instance has the state its template's contract gives it, computed from the scene's steps with only the fields of its template and the entries of the common fields (`show`, `hide`, `set`, `mark`) that name its objects. Everything a contract derives from its fields comes from the own state, and is the same as in a scene of that template alone: values, contents, marks, statuses, line numbers, and which of its objects are visible by its own rules.

**Shown.** An instance is shown at a step when:

- it is a code, table or formula panel and no node of the scene is open at that step;
- it is the flow, a panel or the scene's own: always, drawn as SPEC section 5 draws it, so that while one of its nodes is open only that node, its inside and its stubs are drawn;
- it is an inside of another template and its node is open at that step.

While a node is open, what SPEC section 5 says holds for the whole scene: only the innermost open node is drawn, as a frame with its inside and one stub per edge, and everything else in the scene is not drawn. In a composition the other panel is part of that everything else.

**Drawn.** An object is drawn at a step when it is visible in its own state and its instance is shown, and, in the flow, when section 5 of SPEC draws it.

**Which rules read which.** A rule that a contract states about its objects at every step, whether a step names them or not, reads the own state: for example code's warning about a line hidden at the last step, or the line's `fileLine`. These read what is drawn: the references of 3.6 and every narrowing a template makes of them (section 7); which `appear` and `disappear` actions a step has, and the actions a template gives only to objects drawn at steps N−1 and N, such as code's `numbers`; what every action draws; and the selection. Where 3.4 to 3.8 or a template file says "visible" or "drawn" in these rules, it means drawn. Every other action comes from its field as its template says, whether or not its target is drawn, and draws nothing while its target is not drawn: an `apply` on a table inside a closed node has its actions, of 800 ms each, and so has a `set` on an object of the other panel while a node is open. The `focus` action comes, as 3.8 says, from the dimming of every object, drawn or not.

*Note: why the other panel is not drawn while a node is open.* The other choice was to draw the open node's frame inside the flow panel's half of the picture. That would break SPEC 0.18 (only the open node is drawn) and the zoom of drill-down: `"camera": "all"` could no longer fit the frame. Here the open node takes the whole picture, exactly as in a flow scene, and the other panel comes back when the node closes.

## 6. Step fields

A composition, and a flow scene whose nodes hold other templates, has one list of steps. A step is a state of the whole picture (3.3): the state at step N is that of step −1, then the lasting fields of steps 0..N in order, plus the momentary fields of step N. Step −1 is every instance at its step −1, no node open, the camera at `"all"`, and no tie.

**Fields of the templates stay at the top level of the step**, with the names and forms their templates give them:

| Field | Kind | Template | Meaning |
|---|---|---|---|
| `say`, `part`, `title`, `show`, `hide`, `set`, `mark`, `camera`, `focus`, `pulse`, `callout` | as 3.4 | every template | As 3.4. They may name objects of every instance in one step; each entry acts on the object it names, under that object's template |
| `send` | momentary | flow | As SPEC section 5: a packet's path names nodes of one level of the flow |
| `open` | lasting | flow | As SPEC section 5. The named node may hold an inner flow or another template |
| `apply` | lasting | table | As SPEC section 8. Each entry names its `table`, of a table panel or of a node's inside |
| `figures`, `evaluate`, `decide` | lasting | anatomy | As `visuals/spec/anatomy.md` section 6. Each is a map keyed by ids of the anatomy's own objects, so the ids say which inside it acts on |
| `put`, `strike` | lasting | formula | As `visuals/spec/formula.md` section 6, keyed by the formula's own term ids |
| `tie` | momentary | the composition | Below. Only in a composition |

The code template has no step fields of its own. A field acts only on the objects of the template that has it: `apply` changes tables, `open` and `send` name flow nodes. Because ids are unique in the scene, the ids a field names say which instance it acts on. A step may carry a template's field only when the scene has an instance of that template.

**Order of lasting fields inside one step**: the lasting fields that templates add under 3.10 point 4 first (in this version `apply`, `figures`, `evaluate`, `decide`, `put` and `strike`), in the place 3.10 point 4 gives them, instance by instance in the order of the scene (panels in order, then the insides in the order of the scene), each in the order its template states; then `open`, `show`, `hide`, `set`, `mark`, `camera`. That is the order 3.3 already lists. The fields of different instances act on different objects, so their order among themselves changes nothing.

**`tie`** (momentary): `[{ "from": id, "to": id }]`, at least one entry. Each entry says that the object `from` in one panel is the same thing as, or belongs to, the object `to` in the other. The narration says which. Initial value: none. A tie has no fields besides `from` and `to`, and the order of its two ends changes only the order of the action's targets. A tie is not an object: no field names it, and the viewer cannot select it; a click on it acts on what lies under it.

**A jump to step N** shows every instance in its own state of step N as section 5 draws it, the ties of step N, and every waiting change of step N applied, including those of section 11.4.

**Commitments for later versions.** Flat fields stay valid in every later version: a later version that admits two templates whose own fields share a name will add a form keyed by panel id for those fields only. A later version that gives ties a direction will do so with a new field, never with the order of `from` and `to`.

*Note: why the fields stay flat.* The other choice was to put each panel's own fields under its id, as in `{ "source": { … } }`. Flat fields let a model write a step exactly as it would for either template, and need no new field besides `tie`. The cost is that two templates whose own fields share a name cannot share a scene: `at` of sequence, pipeline and states, `via` of states and buckets. None of them is a panel or an inside in this version (section 19).

## 7. References

The references of 3.6 hold for every id a step names, with "visible" read as drawn (section 5), and so does every narrowing that the object's template makes of them (3.10 point 9). For example a step, a tie included, may name a code line only by its author id, never by a derived id such as `mailer-ts.7`.

This file adds:

- **Panels.** `camera` and `focus` may name a panel id, only at a step where no node is open. No other field names a panel. A panel id stays in the `targets` of the `camera` and `focus` actions. Through the API, `fit` accepts a panel id as `camera` does; `select` and `point` skip it with the reason `"unknown"`.
- **`tie`.** Its two ends are objects, not panels. Both are drawn once the step's lasting fields are applied, like the ids of `focus`. They lie in different panels. Each end follows the references of its template: a derived code line id is refused, a table row exists from its `insert` on.
- **Template fields** name only objects of their template: an `apply` entry whose `table` is a flow node or a code pane is refused as "No table with id …".
- While a node is open, only it, its inside and its stubs are drawn: `focus`, `pulse`, `callout`, `camera`, `send` and `tie` cannot name the other panel or the rest of the flow. Lasting fields may still prepare them (3.6).

## 8. Focus

One `focus` list holds for the whole scene. It may name objects of both panels, and dims everything else in both, by the four rules of 3.4:

- A panel in the list is a container of every object of its panel: all of it is bright (rule 2). It has no frame or label to light.
- A node that holds another template is a container of every object of its inside (3.5): a listed node keeps its rows or its lines bright.
- Rules 3 and 4 apply to the lines of each template inside its own panel. A tie is not a line in the sense of 3.10 point 2: it brightens nothing.
- **The ends of a tie are drawn bright.** When a step has a `focus`, both ends of every tie of that step must be drawn bright: bright by the four rules of 3.4, or a container that 3.4 draws with a bright frame and label because a part of it is bright. These are exactly the objects whose `emphasis` in the selection is `"focused"`. Otherwise validation fails (section 15). So `"focus": ["mailer", "provider", "old-send"]` with a tie from `mailer->provider` to `old-send` is valid, the edge being bright by rule 4, and so is `"focus": ["db", "refunds#r3"]` with a tie from `db` to `refunds`, whose frame is drawn bright for its row. An end that is an edge is bright when the edge is listed, or when both its nodes are bright by rule 1 or 2 (rule 4).

Ties, packets, callouts and the step title are never dimmed (3.4).

*Note: why an error and not a rule that brightens tie ends.* Brightening them on its own would be a fifth rule of focus and a second way to say what `focus` says. The error keeps 3.4 as it is, and its hint tells the model the one id to add.

## 9. Camera

- `"all"` fits every object of the scene (3.4): both panels, or, while a node is open, the frame of the innermost open node with its stubs (SPEC section 5).
- A camera list may name panels and objects of either panel together. It fits the union of their regions at step N (section 10).
- The region of a panel is the region `"all"` fits in a scene of its template alone, at the panel's place: for a flow its top level, for code its panes with their callout margins, for a table its tables with the space reserved for rows and columns that come later.
- A step that changes `open` and does not set `camera` sets it to `"all"` (SPEC section 5). A camera list that names a panel or its objects therefore never stays on them while a node is open.
- Regions of objects are those of their templates.
- A camera list that leaves out an end of a tie of the step, or a node of one of its packets' paths, gets a warning (section 15): the tie or the packet would start outside the picture.

## 10. Layout

**Placement of the panels.**

- In a container at least as wide as it is tall, the panels stand side by side, the first on the left, with their tops aligned. In a taller container they stand one above the other, the first on top, with their left sides aligned. Like every layout that uses the shape of the container, the placement is computed again when that shape changes, and the picture is redrawn without animation (3.7).
- Between the panels is a gap of 2.4 label sizes. There is no frame and no divider around a panel.
- Each panel is laid out by its template exactly as a scene of that template would be: sizes, places, reserved rows, callout margins. The panels never overlap, and nothing in one panel moves because of the other.
- A flow panel uses the shape of the container (3.7). The builder chooses the shape it is laid out for: the choice is deterministic, depends only on the scene and the container's shape, and in a container of 1280 by 720 it is the shape that point 2 of section 13.2 uses.
- Callouts, packets and the step title are placed as their templates place them, clear of the objects of both panels (SPEC section 13).

**A node that holds another template.** Its inside is laid out on its own at full size, as a scene of its template would be. While the node is closed it takes the place of an ordinary node and moves nothing (SPEC section 5). While it is open, its frame hugs that picture, with the title bar of SPEC section 5 (the path of node labels) and room for its stubs. The stubs of such a node sit on the two sides where the direction of its level starts and ends: left and right for `"right"`, top and bottom for `"down"`. Each stub takes the one of the two on the side its edge comes from or goes to (SPEC section 5).

**Ties** are placed by the builder (3.7) under these requirements:

- **Its two dots.** At each end a tie ends in a dot that sits just outside the outline of that end, on its side that faces the other panel: for a body or a frame (a node, a group, a pane, a table), at the middle of that side; for an object drawn as rows (a line, a block, a row, a cell, a column), outside the outline of its pane or table, level with the middle of its row, of its block's rows, or of its header for a column, so that the dot never covers a mark bar; for a line or a term of a formula, just beyond the end of its line that faces the other panel, level with the middle of the line; for an edge, on its line beside its midpoint, clear of its label and of its status and mark glyphs. A tie to a cell ends where a tie to its row does; the step's focus tells them apart.
- **Its route.** It crosses the gap between the panels once and does not turn back on itself: one smooth curve, or straight runs joined by rounded corners.
- **Its layer.** It is drawn above the paper, the fills of frames and every line, and below every body, text, glyph, badge, packet and mark bar of both panels, so it never covers text; where it passes under a body, the body hides that part of it.
- **Two hard rules.** Its dots, and the stretch of it within one label size of each dot, are never under a body or a text. Between its dots it runs under no body of an object that the step names in `focus`, `tie`, `send`, `pulse` or `callout`, and across no frame of such an object other than a frame that holds one of its own ends; a panel named in `focus` does not count.
- Beyond these, the route passes under as few bodies as the layout allows.

**What never moves.** The panels, and everything SPEC 3.7 and each template keep in place.

## 11. Time

### 11.1 One schedule for the whole step

The actions of every instance in one step form one list, scheduled by 3.8 for the whole step:

- **One T0**: 800 when the step has a `camera`, `open` or `scene` action, wherever it acts; otherwise 0. A camera move that fits the code panel delays the packets of the flow too.
- **One T1**: T0 + 800 when the step has at least one `appear` action in any instance; otherwise T0. Packets wait for a code line or a node that appears in the same step, in either panel.
- Every action keeps the kind, id, targets, duration and start that its template gives it, with these two values.
- Nothing in one panel waits for a packet or a move in the other, except across a tie (section 11.4).

*Note: why one T0 and one T1.* A step is one beat: what is set out first, then what moves. Two schedules side by side would let a packet fly while the other panel is still appearing, and the eye cannot follow both. One schedule is also what 3.8 already says.

**Ids of actions** are `<kind>:<target>` as 3.8 says. They are unique in the step because ids are unique in the scene: `appear:retry`, `numbers:mailer-ts`, `insert:refunds#r3`, `packet:0`. There is one `focus`, one `camera`, one `title` and one `open` action for the whole step.

### 11.2 The kind `tie`

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `tie` | `tie:0` (index in the step's `tie`) | A `tie` entry of step N | `from`, then `to` | At T1; but when an action of step N brings one of its ends, or what holds an end, into the picture (an `appear`, an `insert`, an `addColumn`, or the `open` action at a step where the end's panel comes back), at the end of the latest such action | 300 ms |

**What it draws.** The tie and its dots fade in, linearly, over the action, and stay until the step ends.

**Kind order.** In the order of actions with the same start, `tie` comes after `token` and after the kinds that templates add (code's `numbers`), and before the table kinds. The kinds templates add come in the order of the scene's first instance of each template, each template's kinds in the order its contract lists them.

### 11.3 Instances that are shown or no longer shown

At a step where an instance starts or stops being shown (a node with another template opens or closes, or the other panel goes when a node opens and comes back when it closes), its objects come into the picture or leave it with the `open` action alone, as SPEC 3.8 says for objects that become visible or not because the open node changes. They have no `appear`, `disappear`, `insert` or `addColumn` action at that step, even when the step names them in `show`, `hide` or `apply`.

An object that comes in this way fades in as it looks at the start of the step, with two exceptions taken from step N: whether it is drawn, so that a line or a block that the step shows comes in with the instance and one that the step hides does not; and every value its template derives that no action of the step carries, such as the gutter numbers of code. A row or a column that the step inserts or adds, which has no look before, fades in as it is at step N. The step's other actions keep their places in the schedule, at T0 = 800 or later, and change the rest: `set`, `mark`, `update`, `delete`, `removeColumn`, `pulse`, `callout`. So at an opening, a cell that the step updates fades in with its old value and then shows the update, and a line that the step marks removed comes in already without its gutter number and then takes its removed look; at the end of the step the picture is that of a jump to step N. For an instance that stops being shown, these actions draw nothing. An action whose template gives it only to objects drawn at steps N−1 and N, such as code's `numbers`, has none at such a step.

During the `open` action the frame takes the shape of the inside's picture, inside the place of the node, as it takes the shape of an inner flow (3.8, `open`).

### 11.4 Waiting across a tie

Let a tie of step N join x, an object of the flow panel, and y, an object of the other panel; a tie between a code and a table panel has no such x and never waits. A packet of step N **arrives at x** when x is a node where its path ends, or an edge along which the last hop of its path runs. Passing x before the end does not count. The tie **waits** when at least one packet arrives at x; its **arrival** is the earliest such arrival, in time.

These actions of step N wait for a tie that waits:

- every `set` and `pulse` on y or on an object inside y, at any depth, and every `mark` on such an object of a table; such a change starts at the arrival and lasts 300 ms, as a waiting change does (3.8);
- every `insert`, `update`, `delete`, `addColumn` and `removeColumn` whose targets all lie in y or inside y; such an action starts at the arrival and keeps its 800 ms;
- every `callout` on an object that one of the actions of the second bullet brings into the picture (a row it inserts, a column it adds), or on an object inside it; such a callout starts with that action and lasts 300 ms.

`appear`, `disappear`, code's `numbers` and a `mark` in code never wait across a tie: they change the gutter of a pane together, at T0, and T1 depends on `appear`.

**Several ties.** When an action could wait for several ties of the step that wait, it waits for those whose end is nearest to it: an end that is its own target, else the end that holds it in the fewest steps (a cell is held by its row and by its column in one step and by its table in two; a row or a column by its table in one; a line by its innermost block in one). Among the ties whose ends are at that one distance, it starts at the earliest of their arrivals. A tie that does not wait makes nothing wait; section 15 warns when it was meant to.

In this version only packets arrive, so only changes in a code, table or formula panel wait, and only for packets of the flow panel. With the default schedule a packet group starting at T1 and flying k edges arrives at T1 + 1200 k. The tie itself starts at T1, or at the end of the action that brings its end in (section 11.2); for an `insert` that waits, that is the arrival + 800.

*Note: why waits go only through a tie.* SPEC 13 asks that a change caused by a packet appear when the packet arrives. Across panels nothing says which change a packet causes, except the tie that the step draws between them. Without a tie the row would come in at T0, before the packet reaches the database; with it, the author says "this edge writes this row" once, and the picture keeps the order. The nearest tie decides because it is the one the author wrote about that object: a tie of the whole table to a cache does not make the row that another tie names wait for the cache.

### 11.5 Order of actions

As 3.8: by start, then by kind (section 11.2 for `tie`), then, within one kind, the actions whose target the step names in the order the step names them (for `tie`, the order of `tie`; for the table kinds, the order of `apply`), then the rest in the order of the scene (section 2; in a flow, the objects of an inside follow the node that holds it).

### 11.6 What leaves, repeats, other modes, retime

- **What leaves.** The ties of step N−1 fade out from 0 over 300 ms, like its callouts.
- **Repeats** replay the step's packets only (3.8). Ties, the changes that waited across a tie and their callouts do not repeat.
- **Without animation** the step is drawn as it is at R, every tie drawn and every waiting change applied.
- **With reduced motion** every action is a 200 ms fade at its start, as 3.8 says. The actions that wait across a tie, callouts included, start at T0, like every waiting change. A tie fades in at the later of T1 and the latest start among the actions that bring its ends in. SPEC 3.8 says both.
- **Retime** (section 11 of SPEC). A tie may be moved like any action. An action that waits across a tie keeps following its packet unless it is moved itself, as a waiting change does, and a callout that starts with it follows it in the same way. A tie that is not moved itself starts at the later of T1 and the ends of the actions that bring its ends in, where an action that follows a packet counts with its end after the retime and every other action with its end in the default schedule. So a tie to a row that waits for its packet keeps being drawn once the row is in, and a tie keeps its default start when the core moves an `appear`, as T0 and T1 do.

### 11.7 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera`, `open` or `scene` action, otherwise 0. These run from 0 to 800.
2. T1 = T0 + 800 when the step has an `appear` in any instance, otherwise T0.
3. Every common action and every action of code, table, anatomy and formula starts at T0 and lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`, except packets, ties and the actions that wait.
4. Packets fly from T1 in groups, 1200 ms for each edge (3.8).
5. A change that waits for a packet, at its node (3.8) or across a tie (section 11.4), starts at the arrival: 300 ms for `set`, `mark` and `pulse`, 800 ms for the table kinds; a callout on what such a table action brings in starts with it, for 300 ms.
6. A tie starts at T1, or at the end of the latest action that brings one of its ends in, and lasts 300 ms.
7. `minMs` is the latest end, and 0 for a step with no action.

## 12. Selection

The selection is a set of ids of the scene (SPEC section 10). Every gesture, the payload and the text follow SPEC section 10 and each object's template, with these additions.

**Payload.** `template` is the scene's template: `"composition"`, or `"flow"` for a flow scene whose nodes hold other templates. In such scenes every item also has:

| Field | Meaning |
|---|---|
| `template` | The template the object belongs to, for example `"code"` |
| `panel` | In a composition only: the id of the object's panel; an object inside a node is in the panel of that node |

**Relations.**

| Selected | Roles |
|---|---|
| an end of a tie of this step | `tied-to` the other end, once for each such tie, listed when the other end is drawn |
| a node that holds another template, while open | `contains` the outer objects of its inside: its tables, its panes, the lines of a formula, or the whole of an anatomy |
| a table, a pane, a formula line or an anatomy's whole of such an inside | `inside` the node |

**Tab order.** In a composition: the first panel, then the second, each in its template's Tab order. In a flow, the objects of an open node's inside of another template count as the level inside that node, in their template's Tab order.

**The view.** While the viewer has a node open in the view, everything outside it, the other panel included, counts as hidden (SPEC section 10, "The view"). `select`, `point` and `fit` skip such ids with the reason `"hidden"`; `point` does not close a node. `point` with ids of which one needs a node opened in the view opens the path to the first id that needs it and then skips the ids that this hides. A tie is drawn only while both its ends are drawn in the view.

**Text.** In a composition the first sentence names both templates in panel order: `The viewer selected 1 object in the picture "The mailer retries, next to its code" (flow beside code), at step 4 of 7, chapter "The change".` A flow scene whose nodes hold other templates writes `(flow)`, as any flow does. Each item is written with the patterns of its template. An end of a tie gets one more line at the end of its item, for each tie: `Tied at this step to <type word> "<label>" (id <id>) in the other panel.` The type word of a node is its kind, as in the text of SPEC section 10; of every other object it is its item `type`: `edge`, `group`, `pane`, `block`, `line`, `term`, `table`, `column`, `row`, `cell`. The label is the object's label at this step, or, for an object without one, the label its template's selection gives it (SPEC section 10, code section 9). Examples: `Tied at this step to worker "Mailer" (id mailer) in the other panel.`; `Tied at this step to line "worker/src/mailer.ts (sendConfirmation) line 28" (id wait) in the other panel.`; `Tied at this step to edge "Refunds API → Postgres" (id api->db) in the other panel.`

## 13. Limits and size

### 13.1 Limits

| What | Recommended | Hard |
|---|---|---|
| Panels in a composition | 2 | exactly 2 |
| Templates of the panels | two different ones of `flow`, `code`, `table`, `formula` | the same |
| Templates a node may hold | `code`, `table`, `anatomy`, `formula`, or an inner flow | the same |
| Templates a node or an edge of a graph-walk may hold (section 22) | `anatomy`, `formula`, `code`, `table` | the same |
| Lines in a formula panel or inside | 1 to 2 | the formula's |
| Nodes in a flow panel, all levels | up to 8 | the flow's |
| Panes in a code panel | 1 | the code's |
| Characters in a line of a code panel | up to 60 | the code's |
| Tables in a table panel | 1 | the table's |
| Columns in a table panel, counting added ones | up to 5 | the table's |
| Insides of another template in one scene | up to 2 | — |
| Depth of `inside`, an inside of another template counting as one level | 1 | 2 |
| Ties in a step | up to 2 | 4 |
| Estimated size at `"all"`, and of every frame a step opens (section 13.2) | within the size budget of 3.9 | — |

Every other limit of an instance's template holds for it as for a scene of its own (section 4).

### 13.2 Size at `"all"`

For the size budget of 3.9 the validator estimates, in label sizes, from the scene alone. The size warnings of the instances' own templates do not run in a composition, nor for an inside of another template: this section replaces them. In a flow scene whose nodes hold other templates, the flow's own estimate (3.9) still covers its top level and its inner flows, and point 5 covers the frames of the nodes that hold other templates.

1. **A code, table or formula panel**, or **the inside of another template** of a node: W_p and H_p, the estimate that its template gives (code: its file, section 7; table: SPEC section 8; anatomy and formula: their files, section 15) for a scene made of that panel or inside and the scene's steps, without the step title and without the padding that estimate puts around the picture.
2. **A flow panel**: the estimate of 3.9 and SPEC section 5 from its layout, for a scene made of that panel and the scene's steps without their titles, of its top level only, laid out for a container 1280 × max(110 − W_o − 2.4, 30) / 110 px wide and 720 px tall, where W_o is the width of the other panel from point 1; without the padding the flow estimate counts, 6.2 in width and 6.0 in height.
3. **The composition**: W = W_1 + W_2 + 2.4 for the gap + 6.2; H = the larger of H_1 and H_2, + 6.0 + T. The 6.2 and the 6.0 are the 36 px that the runtime leaves on each side of a picture of 1280 by 720.
4. **T, the step title**: 0 when no step has a `title`; 2.9 when the longest title has at most 60 characters; 4.5 otherwise. With `illustrative`, T and the width count the example chip as SPEC 3.9 says; this holds for the composition and for every frame a step opens.
5. **Every node that a step opens** is estimated on its own, as the flow estimate does for an inner flow. A node that holds another template: with W_i and H_i its inside's estimate from point 1, e the number of the node's edges, and the stub text of an edge being its label, when it has one, and the label of the node at its other end, with two characters between them, at their longest over all steps:
   - for a level of direction `"right"`: W = W_i + 2 × (3.6 + 0.55 × the characters of the longest stub text) + 6.2; H = the larger of H_i and 2.6 × e + 1.2, + 2.5 for the title bar + 6.0 + T;
   - for `"down"`: W = the larger of W_i and 1.2 + the sum over the node's edges of (0.55 × the characters of its stub text + 1.2), + 6.2; H = H_i + 2.5 + 2 × 3.9 + 6.0 + T;
   - a node without edges: W = W_i + 6.2, H = H_i + 2.5 + 6.0 + T.

The scene gets the warning of 3.9 when the composition, the top level of a flow scene, or any frame a step opens is over 110 by 60.

**The four examples:**

| Example | Measured, in label sizes | W | H |
|---|---|---|---|
| `composition-mailer-retry.json` | code panel 49.1 × 20.2 (one pane of 11 lines, longest 58 characters, a block tag, no callout); flow panel, `"down"`, laid out 681 by 720 px, 13.7 × 20.4; T = 2.9 | 71.4 | 29.3 |
| `composition-refund-rows.json` | table panel 30.7 × 11.6 (four columns; the status cell updated at step 5 counts `pending` and `succeeded`); flow panel, `"right"`, laid out 895 by 720 px, 51.1 × 12.1; no title | 90.4 | 18.1 |
| `flow-account-delete-rows.json`, node `db` open | top level 56.7 × 12.1 (the flow's own estimate); inside: two tables side by side, 54.05 × 11.6; one edge, stub text `UPDATE` and `Accounts API`, 20 characters | 89.45 | 20.1 |
| `flow-webhook-signature-code.json`, node `hooks` open | top level 54.8 × 17.4 (the flow's own estimate); inside: one pane of 9 lines, longest 51 characters, a block tag and a callout margin, 64.25 × 17.2; three edges, longest stub text `POST` and `Payment provider`, 22 characters | 101.85 | 25.7 |

The flow numbers come from the flow estimate of the build at SPEC 0.24, run on the flow part of each example; the flow panels' are given without its padding.

## 14. Visual language

Everything follows SPEC section 13; each panel and each inside looks as its template says. This file adds one thing to the picture.

| Thing | Look |
|---|---|
| Tie | A line in the middle tone, of the common line weight, solid, with a filled ink dot at each end, 6 px across, just outside the outline of the end (section 10), and no arrowhead. It runs across the gap between the panels, which no other line does. Drawn in the layer of section 10, so it never covers text, a packet or a mark bar. Never dimmed. With reduced motion it is drawn still, as it always is, and fades in over 200 ms |
| Gap between panels | The paper. No frame, no divider, no title |

A tie cannot be mistaken for an edge: it has no arrowhead, it ends in dots, and it crosses from one panel to the other.

## 15. Validation

Besides the checks of each instance's template, run on that instance with the paths of the whole scene:

| Problem | Example message | Hint |
|---|---|---|
| A composition with fewer or more than two panels | `A composition has two panels; this one has 3.` | `Put the third picture in its own scene of a deck. For one picture, write a scene of its template.` |
| A panel without `id` or without `template` | `A panel needs an "id" and a "template".` | `For example { "id": "source", "template": "code", "panes": [ … ] }.` |
| A panel of a template that is not allowed | `A panel cannot be a "sequence".` | `A panel is a "flow", a "code", a "table" or a "formula".` |
| A panel of `graph-walk` | `A panel cannot be a "graph-walk".` | `A graph-walk draws its own queue beside the graph (section 23). Write a scene of "graph-walk" alone; to show code or rows of one node or edge, give it an "inside".` |
| Two panels of the same template | `Both panels are "code".` | `Put the panes into one "code" panel, or write a scene of "code" alone.` |
| A field in a panel that its template does not take | `A "code" panel has no field "nodes".` | `A "code" panel takes "panes". Nodes belong in a "flow" panel.` |
| `label`, `note`, `hidden`, `title`, `summary` or `steps` on a panel | `A panel has no "label".` | `Panels are not drawn with a title. Put the name into the objects, for example the pane's "label".` |
| A step field that no template of the scene has | `No template of this scene has the step field "at".` | `This scene uses flow and code. Their own step fields are "send" and "open"; a composition step also takes "tie".` |
| A template field that names an object of another template | `No table with id "db".` | `"apply" changes tables. Tables in this scene: refunds.` |
| A panel named in a field other than `camera` and `focus` | `"source" is a panel; a step names a panel only in "camera" and "focus".` | `Name an object in it instead, such as "mailer-ts".` |
| A panel named in `camera` or `focus` while a node is open | `Step 4 names panel "source", but node "db" is open, so only "db" is drawn.` | `Close the node with "open": null in this step, or name objects inside "db".` |
| `tie` in a scene that is not a composition | `"tie" joins the two panels of a composition.` | `Point at the object with "pulse" or "callout", or make the scene a composition with two panels.` |
| An empty `tie` | `"tie" at step 2 lists no tie.` | `Leave "tie" out, or add { "from", "to" }.` |
| A tie whose ends are in one panel, or are the same object | `Step 3 ties "api" to "db", both in panel "system".` | `A tie joins an object of one panel to an object of the other. Inside one panel, use an edge, "focus" or a callout.` |
| A tie end that is a panel | `A tie cannot end at panel "data".` | `Name an object of the panel, such as "refunds".` |
| A tie end that is not drawn at its step | `Step 5 ties "api" to "refunds#r9", which is not drawn at step 5.` | `"refunds#r9" is drawn from step 6 on.` When a node is open: `Node "db" is open at step 5, so only "db" is drawn. Tie at a step where no node is open.` |
| A tie end that the step's focus does not draw bright (section 8) | `Step 3 ties "api->db" to "refunds#r3", but its focus dims "refunds#r3".` | `Add "refunds#r3" to "focus", or leave "focus" out.` |
| More ties in a step than the hard limit | `Step 2 has 5 ties; at most 4 are allowed.` | `Keep the one or two that the narration names.` |
| `inside.template` of a template a node cannot hold | `A node cannot hold a "states".` | `A node holds an inner flow, "code", "table", "anatomy" or "formula".` |
| `"template": "flow"` in `inside` | `An inner flow is written without "template".` | `Leave "template" out and write "nodes", "edges" and "groups".` |
| A field in an inside that its template does not take | `An inside of "table" has no field "nodes".` | `A "table" inside takes "tables" only; to show functions, leave "template" out and write an inner flow.` |

An inside of another template deeper than the hard depth gets the flow's depth error, and a tie that names a derived code line id gets code's error for it (`Give the line an "id" …`). The checks of an inside held by a graph-walk are in section 22.7.

**Warnings:**

| Problem | Message |
|---|---|
| More ties in a step than recommended | `Step 2 has 3 ties; more than 2 are hard to follow.` |
| One pair tied twice in one step | `Step 3 ties "api" to "refunds" twice.` |
| No step names a panel or an object of it | `No step names panel "data" or anything in it. A picture that the story does not talk about belongs in another scene, or nowhere.` |
| A step at which an instance starts being shown names an object of it in `show` or `hide`, marks a line or a block of its code, or inserts a row or adds a column to one of its tables: a step that opens a node that holds another template and changes its inside so, or a step that closes a node and changes the other panel so | `Step 2 opens "db" and changes what is inside it. Those changes come in with the opening, without their own animation. Open the node in one step and change its inside in the next.` For a closing step: `Step 3 closes "api" and changes "refunds#r3" in panel "data", which comes back with the closing. Those changes come in with it, without their own animation, and they do not wait for a packet. Close the node in one step and change the panel in the next.` |
| The step's camera, its own or the one it keeps from an earlier step, is a list that leaves out an end of a tie of the step or a node of a packet's path. An object is in the camera list when it is listed, is inside a listed object or panel at any depth, or is an edge whose two ends are | `Step 5 ties "api->db" to "refunds#r3.status", but its camera ["db", "refunds"] leaves out "api", so the tie and the packet start outside the picture. Add "api" to "camera", or set "camera" to "all".` |
| A tie whose end in the code or table panel, or an object inside that end, is changed by an action that section 11.4 lets wait, while a packet of the step passes the tie's end in the flow without arriving at it | `Step 1 ties "browser->api" to "users#u2", which the step inserts, but the packet "boris" ends its path along "api->db", so the row comes in at the start of the step. Tie the last edge of the path, or the node where it ends.` |
| The composition, the top level of a flow scene, or a frame a step opens is over the size budget (section 13.2) | `At "all" the composition is about 124 label sizes wide: the code panel takes about 68 and the flow about 56. Move callouts from the pane to the flow, shorten the longest lines, let the flow run "down", or show the two pictures as two scenes of a deck.` When the height is over: `At "all" the composition is about 66 label sizes tall: the code panel is about 63 tall. Fold the lines the story does not need with { "skip": n }, or show the two pictures as two scenes of a deck.` For a frame: `Opened, node "db" is about 118 label sizes wide. Use fewer tables or columns inside it, shorten its edges' labels, or show the rows in a scene of their own.` |

## 16. Delivery

- **Visual.** A composition is delivered as `{ "template": "composition", "data": { "title", "summary", "panels" }, "steps": [ … ] }` (SPEC section 12). A flow scene whose nodes hold other templates stays `{ "template": "flow", … }`. A deck may hold either.
- **`visuals/catalog.json`** gets one entry: `{ "name": "composition", "summary": "Two pictures side by side in one scene with one list of steps: a flow, code or a table next to one of the other two, for a story that moves between them, such as the code a service runs or the rows a request writes. Not for two pictures that tell separate stories: use two scenes." }`. The summary of `flow` gains one sentence: `A node can also open to show its code or its rows.`
- **`visuals/catalog/composition.json`**: `dataSchema` holds `title`, `summary` and `panels`, two items each being one of `{ id, template: "flow", …flow content }`, `{ id, template: "code", …code content }`, `{ id, template: "table", …table content }` and `{ id, template: "formula", …formula content }`; `stepSchema` holds the common step fields, `send`, `open`, `apply`, `put`, `strike` and `tie`; the example is `composition/composition-mailer-retry.json`. In `visuals/catalog/flow.json`, `inside` becomes one of an inner flow, `{ template: "code", panes }`, `{ template: "table", tables }`, `{ template: "anatomy", … }` and `{ template: "formula", lines, align }`, and `stepSchema` gains `apply`, `figures`, `evaluate`, `decide`, `put` and `strike`. Both schemas offer only the templates that the build draws.
- **`validateVisual`** runs every check of this file, with paths against the Visual: `data.panels[1].panes[0].lines[2]`, `data.nodes[2].inside.tables[0].rows[1]`, `steps[3].tie[0].to`. A panel or an inside whose template the build does not draw is an error on `data.panels[1].template` or `data.nodes[2].inside.template`, naming the templates the build draws. A visual that passes never makes `mount` throw.
- **`validateScene`** passes a scene in which a panel or an inside has a template that the contract defines and this build does not draw, with one warning on that `template` and without a check of that panel's or inside's content or of the scene's steps; its steps then have only `title` actions, and `createViz` draws a placeholder card for the whole scene, as SPEC section 11 says for such a template.
- **`mount`, `goTo` and `destroy` do not change**, nor do `MountOptions`, `fullLength` and the 900 ms bound of `goTo`. `onSelect` is called as before; its `element.type` is the item's type and its `payload` carries `template` and `panel` (section 12).
- **`describeElement`** describes the objects of every instance as `onSelect` does, with `template` and `panel` in its payload (section 12). An object that the viewer reaches only by opening or closing nodes in the view, such as a row inside a node that is closed at that step, is described as the viewer sees it then (SPEC section 12).
- `listSteps` and `viz.steps` list the actions of composition steps like every action, `tie` and the waits of section 11.4 included, without a DOM.

## 17. What a model is told

A draft of the guidance, short enough for the generation kit:

- Use a composition when one story moves between two pictures that explain each other: a flow and the code a node runs, a flow and the rows a request writes, code and the rows it changes. Two pictures that tell separate stories are two visuals.
- `"template": "composition"` and `panels`: two of them, of two different templates out of `flow`, `code`, `table` and `formula`. Each panel is `{ "id", "template" }` plus that template's content, written exactly as for a scene of that template. A panel has no `label`.
- Every id is unique in the whole scene, panel ids included. Row and column ids stay unique only inside their table: steps name them `refunds#r3` and `refunds.status`.
- Steps are one list. Write each field as you would for either template: the common fields may name objects of both panels in one step; `send` and `open` act on the flow, `apply` on the table.
- A panel id goes only into `camera` and `focus`, and only at a step where no node is open.
- `"tie": [{ "from": "mailer", "to": "mailer-ts" }]` shows that two objects of different panels are the same thing or belong together. It lasts one step. At most two ties in a step. A tie joins objects that are drawn at that step: a row exists from the step that inserts it. In a step with `focus`, keep both ends in focus; for an edge, list the edge or both its nodes.
- Put a packet and the row it writes into one step and tie the last edge of the packet's path, or the node where the path ends, to the row: the row comes in when the packet arrives.
- `"camera": ["source"]` shows one panel; `"all"` shows both. Keep the ends of every tie and the nodes of every packet inside the camera.
- Keep each panel small: a flow of up to 8 nodes, running `"down"` beside code; one code pane, lines of up to 60 characters, callouts on the flow rather than on the pane; one table of up to 5 columns.
- A flow node can hold code, a table, an anatomy or a formula: `"inside": { "template": "table", "tables": [ … ] }`. Open it with `open`, then change what is inside in the next steps. While a node is closed, nothing inside it is drawn: name its rows or lines in `focus`, `pulse`, `callout`, `camera` and `tie` only at steps where it is open. While a node is open only that node is drawn, so no step ties anything then.
- At the step that closes a node, change nothing in the other panel: it comes back with the closing, without animation.

## 18. Worked timing

Computed by hand from section 11 and SPEC 3.8. For the two flow scenes, the actions of the flow were also compared with `listSteps` of the current build, run with each inside replaced by a small inner flow; they agree. Times in milliseconds.

### `composition-mailer-retry.json` steps[2] (the camera fits the code panel, a block appears, the gutter changes)

The camera goes from `"all"` to [source]: T0 = 800. `retry` appears: T1 = 1600, though no packet waits for it. `old-send` is marked removed and loses its number, and the eight lines of `retry` take numbers 23 to 30, so the last line goes from 24 to 31: one `numbers` action. The step has no tie, so nothing waits across one. The tie of step 1 fades out from 0 to 300.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | source | 0 | 800 | 800 |
| `appear:retry` | retry | 800 | 800 | 1600 |
| `mark:old-send` | old-send | 800 | 800 | 1600 |
| `focus` | retry, old-send | 800 | 800 | 1600 |
| `title` | — | 800 | 300 | 1100 |
| `numbers:mailer-ts` | mailer-ts | 800 | 800 | 1600 |

`minMs` = 1600. No camera warning: the step has neither a tie nor a packet.

### `composition-mailer-retry.json` steps[3] (packets in the flow, a tie to a code line)

The camera goes back to `"all"`: T0 = 800. Nothing appears: T1 = 800. Two packet groups of one edge each. `set:mailer` waits for `packet:1`, which ends at `mailer`. The tie joins `mailer` and `wait` and waits, since `packet:1` arrives at `mailer` at 3200, but the step changes nothing in `wait`, so no action waits for it.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | — | 0 | 800 | 800 |
| `focus` | mailer, provider, wait | 800 | 800 | 1600 |
| `callout:0` | mailer | 800 | 300 | 1100 |
| `packet:0` | mailer, provider | 800 | 1200 | 2000 |
| `tie:0` | mailer, wait | 800 | 300 | 1100 |
| `packet:1` | provider, mailer | 2000 | 1200 | 3200 |
| `set:mailer` | mailer | 3200 | 300 | 3500 |

`minMs` = 3500.

### `composition-refund-rows.json` steps[3] (a row waits across a tie for its packet)

T0 = 0, T1 = 0. The packet flies along `api->db` and arrives at 1200. The tie joins `api->db` and `refunds#r3`, and the last hop of the packet runs along `api->db`, so the tie waits, with its arrival at 1200, and `insert:refunds#r3`, whose target is the tie's end, waits for it and keeps its 800 ms. The insert brings `refunds#r3` into the picture, so the tie starts at its end.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | api, db, refunds#r3 | 0 | 800 | 800 |
| `packet:0` | api, db | 0 | 1200 | 1200 |
| `insert:refunds#r3` | refunds#r3 | 1200 | 800 | 2000 |
| `tie:0` | api->db, refunds#r3 | 2000 | 300 | 2300 |

`minMs` = 2300. With reduced motion: `focus` and `packet:0` fade at 0, and so does `insert:refunds#r3`, which waits and so starts at T0; the tie fades in from the later of T1 and the insert's start, 0; the run ends at 200. If the core moves `packet:0` to 1000, the packet runs 1000 to 2200, the insert follows it, 2200 to 3000, and the tie follows the insert, 3000 to 3300.

### `composition-refund-rows.json` steps[5] (a camera across both panels, a cell waits across a tie)

The camera goes from `"all"` to [api, db, refunds]: T0 = 800, T1 = 800. The packet arrives at 2000; `update:refunds#r3.status` targets the tie's end, so it waits. The tie's ends are both drawn at step 4, so the tie starts at T1. `set:api` does not wait: the packet's path ends at `db`, and `api` is not in the table panel. The camera holds `api` and `db`, so it holds the packet's path and the edge `api->db`, and `refunds` holds `refunds#r3.status`: no camera warning.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | api, db, refunds | 0 | 800 | 800 |
| `set:api` | api | 800 | 800 | 1600 |
| `focus` | api, db, refunds#r3.status | 800 | 800 | 1600 |
| `packet:0` | api, db | 800 | 1200 | 2000 |
| `tie:0` | api->db, refunds#r3.status | 800 | 300 | 1100 |
| `update:refunds#r3.status` | refunds#r3.status | 2000 | 800 | 2800 |

`minMs` = 2800.

### `flow-account-delete-rows.json` steps[2] (a node opens to two tables)

`open` changes to `db` and the step sets no camera, so the camera becomes `"all"`, which now fits the frame of `db`: T0 = 800. The tables, their columns, rows and cells come in with the `open` action and have no actions of their own; the step changes nothing inside, so they come in as they are at step 1, which is also how they are at step 2. The dimming does not change: at step 1 everything was bright, because `db`, listed in the focus, holds the tables (section 8).

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | db | 0 | 800 | 800 |
| `open` | db | 0 | 800 | 800 |

`minMs` = 800.

### `flow-account-delete-rows.json` steps[3] (two cells updated inside the open node)

T0 = 0. One `update` entry changes two cells: one action each, in the order of `cells`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | accounts#a2 | 0 | 800 | 800 |
| `update:accounts#a2.email` | accounts#a2.email | 0 | 800 | 800 |
| `update:accounts#a2.deleted-at` | accounts#a2.deleted-at | 0 | 800 | 800 |

`minMs` = 800.

### `flow-webhook-signature-code.json` steps[3] (a block appears inside an open node)

The node `hooks` is open at steps 2 and 3, so its inside is shown at both, and `check` gets its own `appear`. T0 = 0, T1 = 800. The lines after the block go from 15 to 18 to 19 to 22: one `numbers` action.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:check` | check | 0 | 800 | 800 |
| `focus` | check | 0 | 800 | 800 |
| `numbers:payment-ts` | payment-ts | 0 | 800 | 800 |

`minMs` = 800.

### `flow-webhook-signature-code.json` steps[5] (the node closes, a packet outside)

`open` changes to `null`: the camera becomes `"all"` and fits the top level again, T0 = 800. The top level comes back with the `open` action, so nothing appears: T1 = 800. `set:hooks` waits for the packet, which ends at `hooks`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | — | 0 | 800 | 800 |
| `open` | hooks | 0 | 800 | 800 |
| `set:db` | db | 800 | 800 | 1600 |
| `focus` | forger, hooks | 800 | 800 | 1600 |
| `packet:0` | forger, hooks | 800 | 1200 | 2000 |
| `set:hooks` | hooks | 2000 | 300 | 2300 |

`minMs` = 2300.

## 19. Not in this version

- More than two panels; panels of other templates than `flow`, `code`, `table` and `formula`; two panels of one template; a composition as a panel, or inside a node.
- Insides of other templates than `code`, `table`, `anatomy` and `formula`; an object other than a flow node, or a node or an edge of a graph-walk, that opens, such as a table row or a code block.
- Templates whose own step fields do not say by their ids which instance they act on (`at` of sequence, pipeline and states, `now` of timeline, `tag` and `via` of states, `via` of buckets), and with them every template with a mover, rows that open and close, or a cursor, as a panel or an inside. A `graph-walk`, which has movers, is neither a panel nor an inside (section 23).
- Drawing the other panel while a node is open. If it comes, a scene will ask for it with a field; without that field a scene is drawn as this version draws it.
- A frame, a title or a divider for a panel; hiding a panel; choosing by hand whether the panels stand side by side or one above the other.
- Ties within one panel, ties that last from step to step, ties with a label or a direction, ties to an object inside a closed node, and ties while a node is open.
- Waits between panels other than a change on a tie's end waiting for a packet at its other end; a packet that crosses from one panel into the other, onto a stub or into an inside (SPEC section 14).

## 20. Requests to the common contract

The requests R1 to R20 of this file were taken into `visuals/SPEC.md` 0.25, and R21 into `visuals/spec/code.md`. R22 to R25, which section 22 asked of `visuals/spec/anatomy.md`, are met by that file (sections 2, 6 and 15): no step field of an anatomy shares a name with the walk, its parts, total and decision are objects with author ids, and its size estimate is stated. What a graph-walk still asks of SPEC is in `visuals/spec/graph-walk.md` section 16.

## 21. What the engine needs

For the builder, against `visuals/ARCHITECTURE.md`:

- **A composite engine** (section 4 of ARCHITECTURE, `SceneEngine`): one `ObjectIndex` and one `StepMachine` over the objects of every instance, each object knowing its instance and template. The `TemplateHooks` of each template run on its own objects: its `lasting` and `moment` hooks receive only its own fields and give the own state of section 5 here; `gate` and `drawn` are joined with the instance's shown state, which extends flow's `drawn` hook (SPEC 0.18) to the other panel and to insides of other templates. Templates stay unaware of each other; `core` still imports no template.
- **Checks**: each template's `check` runs on its instance with paths of the whole scene, through one `RefChecker` that knows every id and reads drawn visibility; the schema of a step is the union of the fields of the scene's templates, so an unknown field still fails with a hint that lists them. The size hooks of the instances' templates are not called for the warning; the composition's is (section 13.2).
- **Flow's `inside`** accepts `{ template, …content }`: `FlowModel` keeps the inner instance, the flow layout sizes the frame from the inner view's size and puts its stubs on the two sides where the level's direction starts and ends, and the `open` morph carries the inner view's content with the look of section 11.3: drawn state and derived values (code's gutter) of step N, everything else as at the start of the step.
- **Seeds and schedule** (`core/seeds.ts`, `core/timeline.ts`): `appear`, `disappear` and `numbers` from what is drawn, every other seed from its field (section 5); the `tie` seed with its start of section 11.2; arrivals of packets at an edge along their last hop as well as at a node, so that `waitFor` can carry the waits of section 11.4, with the nearest tie chosen per action and the callouts that start with a waiting insert or column; the suppression of `appear`, `disappear`, `insert` and `addColumn` for the objects of an instance whose shown state changes, generalising how `visibilityCarrier` treats the open node; the kind order with `tie`; reduced motion and `retime` for ties as section 11.6 says.
- **A composite view** (`SceneView`): it places the instances' views side by side or stacked for the container's shape, answers `bounds`, `anchor` and `obstacles` in one coordinate space, and draws ties in a layer between the lines and frames and the bodies, texts, packets and mark bars, with their dots outside the outlines and a route under no named object. The HUD places callouts against the obstacles of both panels.
- **Size hooks**: the composition's `size` of section 13.2, which lays out the flow panel for the remaining shape and adds the runtime's padding once, and the frame estimate of a node that holds another template; the table template's own `size` hook follows SPEC section 8, and code's follows its file, section 7.
- **Selection** (V2): `template` and `panel` on items, the `tied-to` relation and its line of text, the Tab order and `point` of section 12, and `describeElement` for objects reached through the view (SPEC section 12).
- **Catalog** (`src/catalog.ts`): the `composition` entry and file, and flow's `inside` and `stepSchema` extended, both limited to the templates the build draws.

## 22. A node or an edge of a graph-walk that holds another template

`visuals/spec/graph-walk.md` lets a node or an edge of a walk hold another template, so that when the narration goes from the whole graph to one link, the camera goes into that link and shows what it is made of: the parts of one object, a rule evaluated over them and the decision taken (`anatomy`), its rows (`table`), or its code (`code`). This section says how, in the terms of sections 2 to 16. The graph-walk side, `open` on nodes and edges and the stubs of an edge, is in that file, section 5.6.

### 22.1 What it holds

- `inside` on a graph-walk node or edge is `{ "template": "anatomy" | "formula" | "table" | "code", …that template's content }`: `tables` for a table, `panes` for code, `lines` and `align` for a formula, and for an anatomy exactly the scene fields its contract adds to SPEC section 4. `template` is required: there is no graph inside a graph.
- Nothing inside such an inside opens. The depth of `inside` in a graph-walk is 1, hard.
- Its objects share the id space of the scene (section 2) and follow their own template's contract in everything.
- The node or the edge keeps every field and rule its type has in `graph-walk.md`. Closed, it is drawn as itself with the sign that it opens (`graph-walk.md` section 12).
- The scene stays `"template": "graph-walk"`, with the step fields of the walk and of the templates its insides hold.

### 22.2 Instances, state and step fields

- **Instances** (section 4). The graph-walk, its queue panel included, is one instance; each inside is another. Section 4 holds for each, its limits included; a scene has at most 8 insides (`graph-walk.md` section 11).
- **Shown** (section 5). The graph-walk is always shown, drawn as `graph-walk.md` section 5.6 draws it: while one of its nodes or edges is open, only that object's frame, its inside and its stubs are drawn; the rest of the graph, the ghosts and the queue panel are not drawn and count as not visible. An inside is shown while its node or edge is open. Everything else of section 5 holds: each instance keeps its own state, and the rules that read what is drawn read it so.
- **Step fields** (section 6). A step carries the walk's eight fields, `restart`, `visit`, `enqueue`, `write`, `race`, `fail`, `taint` and `open`, and the fields of the templates its insides hold: `apply` for a table, `figures`, `evaluate` and `decide` for an anatomy, `put` and `strike` for a formula, none for code. Lasting fields are applied in this order: the walk's own except `open`, then those of the insides in the order of the scene, then `open`, `show`, `hide`, `set`, `mark` and `camera`, which keeps `open` where SPEC 3.3 puts it. The fields of different instances act on different objects, so their order among themselves changes nothing.
- **Fields of one name.** As section 6 says, two templates whose own step fields share a name cannot share a scene. A template held inside a graph-walk must not define a step field named like one of the walk's eight, nor like a field of another template the scene may hold beside it (`apply`). `table`, `code`, `anatomy` and `formula` define none (`anatomy.md` and `formula.md`, section 15).
- **Several insides of one template.** Every template a walk may hold says by the ids of its fields which instance an entry acts on, so a scene may hold several insides of one template, up to the limit of `graph-walk.md` section 11.

### 22.3 Stubs and layout

- **A node that holds another template** is laid out and opened as section 10 says for a flow node: its inside is laid out alone at full size; closed, it takes the place of an ordinary node and moves nothing; open, its frame hugs the inside's picture, with the title bar of SPEC section 5. Its stubs sit on the two sides where the direction of the picture starts and ends, one for each of its edges. The stub text is the edge's label, or `×count` when the edge has no label and bundles more than one link, and the label of the node at its other end.
- **An edge that holds another template** is drawn closed as its line, with the sign that it opens at the end of its label plate, and moves nothing. Open, its frame hugs the inside's picture, titled with the edge's label, or its selection label when it has none, and its two **end stubs** stand on the two sides where the direction of the picture starts and ends, `from` on the start side and `to` on the end side, centred on the frame's middle line, each joined to the frame by a short line. An end stub is the node it stands for (`graph-walk.md` section 5.6): its label, value, walk fill, taint, mark and status. The edge's place in the walk's layout, into which this picture is scaled, and how the `open` action turns the line, its label plate and its two end nodes into the frame and its stubs and back, are in `graph-walk.md` section 5.6. So the inside of a link stands between the two things it joins: an anatomy whose parts are the two sides of the link reads left to right as the walk does.

### 22.4 Time

Section 11 holds as it stands. There is one T0 and one T1 for the whole step; each inside's actions keep their template's kinds, starts and durations; the kinds of the walk come first in the order of kinds, the walk being the first instance of the scene, then those of each inside's template (section 11.2). At the step that opens a node or an edge, the objects of its inside come in with the `open` action alone, and at the step that closes it, the graph, its ghosts and its panel come back with it, without actions of their own (section 11.3). There are no ties, so nothing waits across instances.

While an object is open, the walk's actions at that step (hops, chips, values, failures, the taint) draw nothing, though each keeps its place in the schedule (`graph-walk.md` section 8.3). An end stub is the exception: a value, a fill or a taint of its node that the step changes takes its new look on the stub at the end of the action that changes it, so the inside of a link can be watched while its ends change.

### 22.5 Focus, camera, selection

- **Focus** (section 8). A listed node or edge that holds another template keeps every object of its inside bright (3.4, rule 2). While an object is open, steps name in `focus`, `pulse`, `callout` and `camera` only that object and its inside; the end stubs are the viewer's way to the nodes, not a step's: for the viewer they count as drawn, for the references of steps as not visible (`graph-walk.md` section 5.6).
- **Camera** (section 9). `"all"` fits the frame of the open object with its stubs. A step that changes `open` and sets no camera sets it to `"all"`.
- **Selection** (section 12). Every item carries `template`: `"graph-walk"`, or its inside's template. While open, the node or the edge `contains` the outer objects of its inside (its tables, its panes, the lines of a formula, or the whole of an anatomy), and each of those is `inside` it. Its inside counts as the level inside it for the Tab order. A click on an end stub selects its node; while an edge is open its two end stubs are drawn for the viewer, Tab stops after the objects of its inside, `from` then `to`, as `graph-walk.md` section 5.6 says. `openPath` is the id of the open object.

### 22.6 Size

Section 13.2, point 5, with the top band of `graph-walk.md` section 7.3 in place of T:

- **A node** that holds another template: as point 5, with the stub text of section 22.3.
- **An edge** that holds another template: let W_i and H_i be its inside's estimate from point 1 (for an anatomy or a formula, the estimate of its file, section 15), and for each end node S_w, the largest of 4.4, Text(its label) + 2.4 and the width of its value plate, and S_h, its body's height + 1.6 when it has a value plate (all as in `graph-walk.md` section 7.3). With `"right"`: W = W_i + (S_w(from) + 2.4) + (S_w(to) + 2.4) + 6.2, H = the largest of H_i, S_h(from) and S_h(to), + 2.5 for the title bar + 6.0 + the top band. With `"down"`: W = the largest of W_i, S_w(from) and S_w(to), + 6.2; H = H_i + S_h(from) + S_h(to) + 2 × 2.4 + 2.5 + 6.0 + the top band.

The scene gets the warning of 3.9 when the walk's estimate (`graph-walk.md` section 7.3) or any frame a step opens is over 110 by 60.

| Example | Measured, in label sizes | W | H |
|---|---|---|---|
| `graph-walk-package-resolution.json`, node `json` open | inside: one table of three columns and four rows, 26.75 × 13.4 (SPEC section 8); two edges, longest stub text `^3.0` and `http-client`, 17 characters | 58.85 | 21.9 |
| `graph-walk-token-prices.json`, edge `wbnb-x` open | inside: the anatomy of the pool, its card 30.7 × 33.8 and the callout margin of step 10, 16.6, no ghost (`anatomy.md` section 8), so W_i 47.3 and H_i 33.8; end stubs `WBNB` (S_w 5.2, S_h 4.1 with its value `$612`) and `X` (S_w 6.15 for its plate `uncertain`, S_h 4.1); top band 2.9 for the example chip | 69.65 | 45.2 |

### 22.7 Validation

Besides the checks of section 15 and of `graph-walk.md` section 13:

| Problem | Example message | Hint |
|---|---|---|
| An `inside` of a graph-walk node or edge without `template` | `The inside of "wbnb-x" has no "template".` | `A node or an edge of a graph-walk holds "anatomy", "formula", "table" or "code", such as { "template": "table", "tables": [ … ] }.` |
| `inside.template` that a graph-walk does not hold | `A graph-walk edge cannot hold a "flow".` | `It holds "anatomy", "formula", "table" or "code". To show a second graph, give it a scene of its own.` |
| A field in such an inside that its template does not take | `An inside of "table" has no field "parts".` | `A "table" inside takes "tables" only.` |
| A step field that two templates of the scene define | `"visit" is a step field of graph-walk and of anatomy.` | `These two templates cannot share a scene in this version. Show the inside as a scene of its own.` |

**Warnings:**

| Problem | Message |
|---|---|
| A step that opens or closes a node or an edge and changes the walk outside it | `Step 9 opens "wbnb-x" and queues "y". The graph is not drawn while "wbnb-x" is open, so the hop is not seen. Change the walk in the step before or after.` |
| A step that opens a node or an edge and changes its inside | As section 15: `Step 9 opens "wbnb-x" and changes what is inside it. Those changes come in with the opening, without their own animation. Open it in one step and change its inside in the next.` |
| A frame a step opens is over the size budget | As section 15: `Opened, edge "wbnb-x" is about 118 label sizes wide. Use fewer parts inside it, shorten its end nodes' labels and values, or show it in a scene of its own.` |

## 23. A walk beside its queue

`docs/tasks/figures.md` 2.3 asks for "graph-walk + a queue/buckets panel side by side, tied with tie", because "a BFS without its queue on screen is half a BFS". Two designs were open: a composition with a `buckets` panel tied to the walk, or a queue that the walk draws itself. **The queue is the walk's own panel** (`graph-walk.md` sections 2 and 7), not a panel of a composition.

- **It is in step by construction.** The panel is drawn from the walk's own state: `visit` takes a node out of the queue and `enqueue` puts nodes into it. The queue on screen cannot disagree with the walk. With a `buckets` panel the author writes every change twice, once as `enqueue` and once as `holds`, plus a tie per change, and a single slip draws a queue that contradicts the graph.
- **It costs the author nothing.** No item per node, no `holds` per step, no ties: a breadth-first walk whose visits queue three nodes each would otherwise need three ties in those steps, against a recommended 2 and a hard 4 (section 13.1).
- **It keeps the timing honest.** A chip comes into the queue when the hop that reaches its node arrives (`graph-walk.md` section 8.4). Across panels a change may wait only for a packet of a flow panel (section 11.4), so a `buckets` item could not wait for a hop of the walk.
- **It fits the contract without changes.** `buckets` has movers and a field, `via`, that its contract shares with `states`, and both are left out of panels by section 19; admitting them would reopen sections 6, 11 and 19 for every composition. A graph-walk has movers too, so it is not a panel either.
- **It costs less width.** A panel of a composition takes about half the picture; the walk's queue is a narrow column of chips, 14 to 21 label sizes wide in the examples (`graph-walk.md` section 7.3).

So in this version a `graph-walk` is neither a panel of a composition nor an inside, and a composition refuses it as a panel (section 15). Code or rows that belong to one node or one link of the walk go into its `inside` (section 22).
