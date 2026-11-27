# Visuals library: contract

Version 0.3, 2026-11-27. This file is the contract between the visuals library and everything around it: the model that writes scenes, the core that plays them, and the threads that build the library. If code and this file disagree, this file wins until the visuals orchestrator changes it.

What changed since 0.2: the findings of `visuals/reviews/V0-round-2.md`; the word "board" became "template" to match `docs/PLAN.md`; step −1; narration became optional; time inside a step (3.8); drill-down into a node (section 5); playback driven from outside (section 11); delivery to the core (section 12); a palette of three neutral tones and one accent (section 13).

## 1. Idea in one paragraph

A **scene** is a JSON description of one picture plus a list of **steps**. Each step says what the picture shows at that moment. The library draws the scene, moves it from step to step with animation, moves the camera, and lets the viewer select objects. The core decides when each step starts and may drive the animation frame by frame. The author of a scene (a model) never writes coordinates, sizes or colours.

## 2. Terms

- **Template**: a kind of picture. This version defines four: `flow`, `sequence`, `pipeline`, `table`. Others are added by later stages under the same rules.
- **Object**: anything in a scene that a step can change and the viewer can select: a node, an edge, a group, a participant, a message, a stage, a lane, a table, a column, a row, a cell.
- **Step**: one beat of the story.
- **State**: what every object looks like at a given step.
- **Action**: one animated change inside a step, with a start and a duration.
- **Deck**: several scenes played one after another.

## 3. Rules that hold for every template

### 3.1 Ids and numbering

Every object has an id, unique inside its scene. Ids written by the author match `^[a-z][a-z0-9-]*$`. Some objects get a derived id instead: an edge without an explicit id (section 5) and the parts of a table (section 8).

Steps are numbered from 0 everywhere in the data and the API. Step −1 is the state before the first step: every object as it is defined, with no step applied. Only the `text` of a selection counts from 1.

### 3.2 Fields of an object

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | See 3.1 |
| `label` | yes | Short text drawn in the picture. Optional for edges. Rows have none |
| `note` | no | One or two sentences: what this object is and what it does in the work being explained. Not drawn. Shown on hover and given to the agent when the object is selected |
| `ref` | no | Where it lives in the code: array of `{ "file": string, "line"?: number, "symbol"?: string }`. `file` is relative to the repository root, `line` counts from 1 |
| `data` | no | Flat map of extra facts. Keys are any text of 1 to 40 characters, values are string, number or boolean. Given to the agent on selection |
| `change` | no | What the work being explained did to this object: `"added"`, `"changed"` or `"removed"`. Drawn as a mark from step −1 on |
| `hidden` | no | `true`: not drawn until a step lists the object in `show`. Allowed only on nodes, edges, groups, participants and tables |

Cells are derived objects with no fields of their own. Steps and the selection name them by their derived id.

### 3.3 A step is a state

The picture at the end of step N depends only on the scene and N. It never depends on which steps were shown before or in what order. This makes a jump to any step instant.

Step fields are of two kinds.

**Lasting fields** change the state and stay until a later step changes them again: `show`, `hide`, `set`, `mark`, `camera`, and the template-specific `at`, `apply` and `open`.

**Momentary fields** belong to their own step only and are gone at the next one: `title`, `focus`, `pulse`, `callout`, and the flow template's `send`.

The state at step N is: the state of step −1, then the lasting fields of steps 0..N applied in order, plus the momentary fields of step N.

Inside one step lasting fields are applied in this order: `apply`, `at`, `open`, `show`, `hide`, `set`, `mark`, `camera`.

**What is new at a step.** The items a step animates (messages the cursor passes, updated cells, packets) are found by comparing step N with step N−1 of the same scene, never with what happened to be on screen.

### 3.4 Step fields common to all templates

| Field | Kind | Type | Meaning |
|---|---|---|---|
| `say` | — | string | What this step tells, in one to three spoken sentences. The core may use it as the narration or write its own; the library gives it to the agent with a selection |
| `part` | — | string | Starts a chapter with this title. The chapter lasts until the next step with `part` in the same scene. Not drawn: the core shows it |
| `title` | momentary | string | Short caption drawn in a corner of the picture for this step |
| `show` | lasting | id[] | Reveal hidden objects |
| `hide` | lasting | id[] | Hide objects |
| `set` | lasting | map id → patch | Change how objects look. See the table below |
| `mark` | lasting | map id → `"added"` \| `"changed"` \| `"removed"` \| `"none"` | Set or clear the change mark |
| `camera` | lasting | id[] \| `"all"` | Zoom and pan to fit these objects. `"all"` fits every object of the scene, including those hidden at this step. Initial value: `"all"`. A camera list keeps fitting its objects at later steps even where they are hidden: it uses their places in the layout, which never move (3.7) |
| `focus` | momentary | id[] | Keep these bright and dim the rest. Without `focus` nothing is dimmed |
| `pulse` | momentary | id[] | Attention ring on these objects for as long as the step is shown |
| `callout` | momentary | `{ "at": id, "text": string }[]` | Note bubbles pinned to objects |

Naming the same id in both `show` and `hide` of one step is a validation error. Showing an object that is not hidden gives a warning.

**Patch keys.** A `set` patch may contain `status`, `badge`, `label`, `sublabel`. A key set to `null` returns to its value from the object definition; for `status` that is `idle`, or on a pipeline the status derived from the cursor.

| Object | `status` | `badge` | `label` | `sublabel` |
|---|---|---|---|---|
| node, stage | yes | yes | yes | yes |
| participant | yes | yes | yes | no |
| edge, message | only `idle`, `active`, `error`, `off` | no | yes | no |
| group, lane, table | no | yes | yes | no |
| column | no | no | yes | yes |
| row, cell | no | no | no | no |

Any other combination is a validation error whose hint lists what the object accepts.

`show` and `hide` accept nodes, edges, groups, participants and tables. `mark`, `focus`, `pulse`, `callout` and `camera` accept every object. A callout on an edge or message sits at its label or its midpoint; on a group, lane, table or column it sits at the label.

**Status values.** A status lasts until a later step changes it, so reset `active` when the work moves on.

| Value | Meaning |
|---|---|
| `idle` | Nothing happening. The default |
| `active` | Handling the current request |
| `busy` | Slow or overloaded |
| `ok` | Finished successfully |
| `error` | Failed |
| `off` | Disabled or skipped |

How each looks is defined in section 13.

**Badge**: a short pill on the top-right corner of the object.

**Focus.** Let L be the ids listed in `focus`. An object is bright when at least one of these holds:

1. it is in L;
2. its container is in L (3.5);
3. it is an end of an edge or message in L;
4. it is an edge or message whose two ends are both bright by rule 1 or 2.

Every other object is dimmed. The rules are applied once and do not chain further: an end made bright by rule 3 does not brighten its other edges. A container that is dimmed by these rules but has a bright part draws its frame and label bright. This does not brighten its other parts. In the selection payload `emphasis` is `"focused"` for every bright object and for such a container. Packets, callouts, the step title and the pipeline item are never dimmed.

### 3.5 Containers and visibility

**Containers**: a group holds its nodes, a node with `inside` holds its inner nodes, edges and groups, a lane holds its stages, a table holds its columns and rows, and a row and a column each hold their cells.

Visibility is derived at each step.

- An object is drawn when it is not hidden itself and its container is drawn. For the inner objects of a node there is one more condition: the node is open at that step (section 5).
- Lanes, stages, rows, columns and cells cannot be hidden themselves, so for them only the container matters.
- An edge is drawn when it is not hidden itself and both end nodes are drawn.
- A message is drawn when both its participants are drawn and the cursor has reached it.
- Hiding a container or an end node never changes the `hidden` value of what is inside it or attached to it. Showing the container again brings those back.

The checks run after all lasting fields of the step are applied. A step must not `show` an object whose container or end is hidden at that step.

### 3.6 References in steps

An id in a step must name an object that exists at that step, otherwise validation fails. Rows exist from their `insert` on. Columns and their cells exist from their `addColumn` on.

- `show`, `hide`, `set`, `mark`, `apply` and `at` may name objects that are not visible at that step, to prepare them.
- `focus`, `pulse`, `callout`, `camera` and `send` may name only objects that are visible once the step's lasting fields are applied. A sequence message after the cursor counts as not visible. A deleted row and a removed column count as visible. For `send`, the edge used between each neighbouring pair must be visible too.

Naming an object that is not visible there is a validation error, and its hint says at which step the object becomes visible.

### 3.7 Layout

Layout is computed once from all objects of the scene, hidden ones included. Hidden objects keep their place, and nothing else moves when they appear. The author gives no coordinates.

Every object is sized for the longest text it has at any step: its `label` and `sublabel` from the definition and from every `set` patch. Badges sit on the corner outside that size and move nothing.

### 3.8 Time inside a step

An animated step is a list of **actions**. An action has an id, a kind, the ids it acts on, and a start and a duration in milliseconds counted from the start of the step. The picture at t milliseconds into step N is a pure function of the scene, N and t: it starts from the state of step N−1 and carries every action as far as t allows. Nothing in it depends on the layout, so the same times are known without a DOM.

**Action ids** are `<kind>:<target>`. The target is an object id, or for packets and callouts the index in the step's array. Kinds without a target stand alone.

| Kind | Id | Comes from |
|---|---|---|
| `appear`, `disappear` | `appear:replica` | `show`, `hide`, and objects that become visible or not through a container, `open` or `at` |
| `set` | `set:db` | A `set` patch |
| `mark` | `mark:reports-old` | A `mark` entry |
| `focus` | `focus` | The dimming changes between step N−1 and N |
| `pulse` | `pulse:customer` | A `pulse` entry |
| `callout` | `callout:0` | A `callout` entry |
| `camera` | `camera` | The camera value changes |
| `open` | `open` | The open node changes (flow) |
| `packet` | `packet:0` | A `send` entry (flow) |
| `message` | `message:refresh` | A message the cursor passes (sequence) |
| `token` | `token` | The pipeline item moves |
| `insert`, `update`, `delete`, `addColumn`, `removeColumn` | `update:orders#r1.status`, `insert:orders#r4` | An `apply` entry (table) |
| `scene` | `scene` | The step is the first of its scene and follows another scene of a deck |

**Default schedule** (full motion).

- Let T0 be 800 when the step has a `camera`, `open` or `scene` action, otherwise 0.
- `camera`, `open` and `scene` start at 0 and last 800 ms.
- Every other action except packets, messages and the waiting changes below starts at T0. It lasts 800 ms, or 300 ms for `callout` and `pulse`.
- Messages are drawn one after another from T0, 500 ms each, in array order.
- Packets fly in groups (section 5). The first group starts at T0. A packet takes 1200 ms for each edge of its path, whatever the length of the edge on screen. A group starts when every packet of the group before it has arrived.
- **Waiting changes.** A `set`, `mark` or `pulse` on a node where at least one packet path ends starts when the earliest such packet, in time, reaches the end of its path, and lasts 300 ms. Passing through the node before that does not count.
- The **run** of the step ends at the latest end of its actions. That time is the step's `minMs`.
- After the run there is a pause of 1500 ms, then the packets repeat with the same relative times, for as long as the step is shown. Repeats change nothing else.

The core may move the start of any action (section 11, `retime`). A waiting change keeps following its packet unless it is moved itself.

**Without animation** the state of step N is drawn at once, including the waiting changes, and the packets start their loop.

**With reduced motion** every action is a fade of 200 ms at its start time, new messages appear together, and packets are a static highlight of their path. `minMs` always describes full motion.

### 3.9 Limits

Going over a recommended value gives a warning. Going over a hard value is a validation error.

| What | Recommended | Hard |
|---|---|---|
| Steps in a scene | 4 to 10 (2 to 10 inside a deck) | 1 to 24 |
| Scenes in a deck | up to 8 | 1 to 20 |
| Nodes on one level of a flow | up to 12 | 30 |
| Edges on one level of a flow | up to 16 | 60 |
| Nodes in a flow scene, all levels | up to 30 | 80 |
| Depth of `inside` | 1 | 2 |
| Groups on one level of a flow | up to 4 | 8 |
| Participants in a sequence | up to 6 | 10 |
| Messages in a sequence | up to 14 | 40 |
| Stages in a pipeline | up to 8 | 16 |
| Lanes in a pipeline | up to 3 | 5 |
| Tables in a table scene | up to 2 | 1 to 3 |
| Rows per table, counting inserted ones | up to 8 | 30 |
| Columns per table, counting added ones | up to 6 | 12 |
| Packets in a step | up to 4 | 8 |
| Callouts in a step | up to 3 | 6 |
| Entries in `data` | 6 | 12 |
| Entries in `ref` | 3 | 8 |
| `label`, characters | 28 | 60 |
| `sublabel` | 32 | 60 |
| `badge` | 12 | 24 |
| Step `title` | 60 | 100 |
| `part` | 32 | 60 |
| Callout `text` | 90 | 160 |
| Packet `label` | 18 | 32 |
| Pipeline `item` | 28 | 60 |
| `say` | 320 | 600 |
| Scene and deck `title` | 60 | 120 |
| `summary`, `note` | 200 | 400 |
| Cell value and `data` value as text | 24 | 60 |

## 4. Scene

```jsonc
{
  "version": 1,
  "id": "checkout-order",          // optional outside a deck; same pattern as object ids
  "template": "flow",              // "flow" | "sequence" | "pipeline" | "table"
  "title": "Checkout: how an order is saved",
  "summary": "One sentence on what this scene explains.",   // optional
  // template-specific content, see sections 5 to 8
  "steps": [ /* at least one */ ]
}
```

Unknown fields anywhere are a validation error. This catches typos made by the model.

## 5. Flow template

For architecture and data flow: who talks to whom and what travels between them.

```jsonc
{
  "template": "flow",
  "direction": "right",            // "right" (default) or "down": main direction of the flow
  "nodes": [
    { "id": "api", "kind": "service", "label": "Orders API", "sublabel": "POST /orders", "group": "backend" }
  ],
  "edges": [
    { "from": "web", "to": "api", "label": "HTTPS", "style": "sync" }
  ],
  "groups": [
    { "id": "backend", "label": "Backend" }
  ]
}
```

**Node** adds to the common fields: `kind` (required), `sublabel` (small second line), `group` (id of a group on the same level), `inside` (see drill-down below).

Node kinds: `user`, `client`, `service`, `function`, `worker`, `agent`, `database`, `cache`, `storage`, `queue`, `file`, `external`, `generic`.

**Edge** adds: `from`, `to` (node ids, required) and `style`: `"sync"` (default, solid line), `"async"` (dashed), `"data"` (dotted). `label` is optional. If `id` is omitted the id is `"<from>-><to>"`, and that string is how steps refer to the edge. If several edges share the same `from` and `to`, each of them needs an explicit `id`. An edge from a node to itself is not allowed. Edges `a->b` and `b->a` may both exist. Both ends of an edge are on the same level: both at the top, or both inside the same node.

**Group** is a labelled frame around its nodes. Groups do not nest.

### Packets

**Step field `send`** (momentary): packets that travel during this step.

```jsonc
"send": [
  { "path": ["web", "api", "db"], "label": "order", "tone": "request" },
  { "path": ["api", "cache"], "label": "evict", "tone": "event", "with": "previous" }
]
```

- `path`: two or more node ids of one level. Each neighbouring pair must be joined by an edge that is visible at that step, in either direction. A packet may travel against the arrow: that is how a response is shown. A path may visit a node more than once, but not twice in a row.
- If several visible edges join a pair, the packet takes the first of them in `edges` order that points in the direction of travel, otherwise the first of them.
- `label`: optional.
- `tone`: `"request"` (default), `"response"`, `"event"`, `"data"`, `"error"`. Sets the look of the packet (section 13).
- `with`: optional, only the value `"previous"`. The packet starts together with the packet before it in the array. Not allowed on the first packet.
- **Groups.** A group is a packet plus the packets that follow it with `"with": "previous"`. Groups fly one at a time in array order, as 3.8 defines. A packet moves along its whole path without stopping.

### Drill-down

A node may hold a smaller flow inside it. Zooming into the node reveals it.

```jsonc
{
  "id": "api", "kind": "service", "label": "Orders API",
  "inside": {
    "direction": "down",
    "nodes": [
      { "id": "handler", "kind": "function", "label": "createOrder" },
      { "id": "validate", "kind": "function", "label": "validateCart" }
    ],
    "edges": [ { "from": "handler", "to": "validate" } ],
    "groups": []
  }
}
```

- `inside` has `nodes` (at least one), and optional `edges`, `groups` and `direction`. Its objects follow all rules of this section and share the id space of the scene. An inner node may have its own `inside`, within the depth limit.
- **Step field `open`** (lasting): a node id or `null`. Initial value: `null`. The named node must have `inside`. That node and every node that contains it are open; every other node is closed.
- A closed node is drawn as an ordinary node with a sign that it can be opened. An open node is drawn as a frame with its label as the title, and its inner objects are drawn inside it.
- The inner flow is laid out once, inside the place its node occupies in the layout. Opening and closing move nothing outside the node.
- **Camera.** While a node is open, `"camera": "all"` fits the innermost open node instead of the whole scene. A step that changes `open` and does not set `camera` itself sets the camera to `"all"`.
- The outer objects stay where they are and stay addressable. Edges of an open node end at its frame.
- **The viewer** can open a node with a double-click on it, and go back one level with a double-click on empty space or with the back control in the frame title. This is the viewer's own view, like pan and zoom: it is not part of the step state, the next `setStep` discards it, and it fires `interact` with kind `open`.

## 6. Sequence template

For the order of calls between a few participants.

```jsonc
{
  "template": "sequence",
  "participants": [
    { "id": "browser", "kind": "client", "label": "Browser" }
  ],
  "messages": [
    { "id": "m1", "from": "browser", "to": "api", "label": "POST /login", "style": "sync" }
  ]
}
```

**Participant**: common fields plus `kind` (same list as flow nodes). Drawn as columns in array order.

**Message**: common fields with `label` required, plus `from`, `to` (participant ids; equal ids mean a call to itself, drawn as a loop on the lifeline) and `style`: `"sync"` (default), `"async"`, `"reply"`. Drawn as rows in array order. `hidden` on a message is a validation error.

**Step field `at`** (lasting): `"start"`, `"end"` or a message id. It is a cursor. Messages up to and including the cursor are drawn, later ones are not. Initial value: `"start"` (no messages). `"end"` shows all. The messages that the cursor passes at this step compared with the previous step are drawn in one after another. The cursor may move back: messages past it disappear without animation.

`show` and `hide` do not accept messages: use `at`.

## 7. Pipeline template

For a linear process: stages in order and one thing moving through them.

```jsonc
{
  "template": "pipeline",
  "item": "Report for thread #42",        // optional: label of the thing that moves
  "lanes": [ { "id": "local", "label": "Your machine" } ],     // optional
  "stages": [
    { "id": "collect", "label": "Collect context", "sublabel": "from the chat", "lane": "local" }
  ]
}
```

**Stage**: common fields plus `sublabel` and `lane`. Stages run in array order. A pipeline does not branch: a branching process belongs in a flow.

**Lane**: a labelled band that holds its stages, for "who does it" or "where it runs". If `lanes` is present, every stage must name a lane.

**Step field `at`** (lasting): `"start"`, `"end"` or a stage id. Stages before the cursor get the status `ok`, the stage at the cursor gets `active`, later ones stay `idle`. Initial value: `"start"`.

The item token sits on the cursor stage. At `"start"` it waits to the left of the first stage. At `"end"` every stage is `ok` and the token sits to the right of the last stage. Without `item` the token is drawn without a label.

A status given through `set` wins over the derived one and stays until a later `set` changes it or returns it with `null`. Use it for a failed or skipped stage: `"error"`, `"off"`.

## 8. Table template

For data: what rows looked like before and after.

```jsonc
{
  "template": "table",
  "tables": [
    {
      "id": "orders", "label": "orders",
      "columns": [
        { "id": "id", "label": "id", "align": "right" },
        { "id": "total", "label": "total", "sublabel": "numeric NOT NULL", "align": "right" }
      ],
      "rows": [ { "id": "r1", "cells": { "id": 1, "total": "49.00" } } ]
    }
  ]
}
```

**Table**: common fields plus `columns` and `rows`. **Column**: `id`, `label`, optional `sublabel` (type or constraint, drawn under the header), optional `align`: `"left"` (default) or `"right"`, optional `note`, `ref`, `data`, `change`. **Row**: `id`, `cells`, optional `note`, `ref`, `data`, `change`. Rows have no `label`.

Cell values are string, number, boolean or null. Numbers are drawn exactly as the JSON writes them, booleans as `true` and `false`. A `null` cell is drawn as a dimmed `null`. A missing cell is drawn empty.

Ids of the parts of a table, used in steps and in the selection:

| Object | Id |
|---|---|
| Table | `orders` |
| Column | `orders.total` |
| Row | `orders#r1` |
| Cell | `orders#r1.total` |

Column ids are unique inside their table, row ids inside their table.

**Step field `apply`** (lasting): changes to the data, applied in array order.

```jsonc
"apply": [
  { "table": "orders", "insert": { "id": "r4", "cells": { "id": 4, "total": "15.00" } } },
  { "table": "orders", "update": "r2", "cells": { "total": "0.00" } },
  { "table": "orders", "delete": "r1" },
  { "table": "orders", "addColumn": { "id": "status", "label": "status" }, "fill": "new" },
  { "table": "orders", "removeColumn": "legacy-flag" }
]
```

Each entry has `table` and exactly one of `insert`, `update`, `delete`, `addColumn`, `removeColumn`.

- `insert` appends the row after the last row and gives the row the mark `added`.
- `addColumn` appends the column after the last column and gives the column the mark `added`. `fill` is optional: with it every row on the board, deleted ones included, gets that value in the new column; without it the new cells are missing.
- The row in `insert` and the column in `addColumn` take no `change` field: the operation sets the mark.
- `update` gives each cell it changes the mark `changed` and marks nothing else. During the step that updates it, the cell shows the old value struck through next to the new one. The old value is the cell's value at the end of the previous step; a cell that was missing shows no old value. A cell may be updated once per step, and a row inserted at a step may not be updated at the same step.
- `delete` and `removeColumn` keep the row or column in the picture with the mark `removed`. Any other mark on a deleted row or a removed column is a validation error.
- **Which mark a cell is drawn with.** A cell in a deleted row or a removed column is drawn `removed`. Any other cell is drawn with its own mark if it has one, otherwise with its row's mark, otherwise with its column's mark. In the selection payload a cell's `state.mark` is the mark it is drawn with.
- Marks stay until `mark` sets them to `"none"`.
- Inserting an existing row id, updating or deleting a row that does not exist or is deleted, and naming a column that does not exist or is removed are validation errors.

**Layout.** Space for rows and columns that appear later is reserved from step −1, and the table frame grows into it. A column is as wide as its widest value over all steps, and an updated cell counts as its old and new values side by side.

## 9. Deck

```jsonc
{ "version": 1, "title": "Order emails", "scenes": [ /* scenes with unique ids */ ] }
```

An input that has `scenes` is a deck. Scenes inside a deck must have an `id` and may leave out `version`. Steps of a deck are numbered through: all steps of the first scene, then the second, and so on. Step −1 of a deck is step −1 of its first scene. Moving to a step in another scene cross-fades the picture when the step animates, and replaces it at once otherwise. Chapters do not continue from one scene into the next.

## 10. Selection

The selection is a set of ids in the current scene.

**Gestures.**

- Click selects one object. Shift-click adds to or removes from the selection. A click on empty space or Escape clears it.
- A double-click on a node that has `inside` opens it (section 5).
- A drag on empty space pans. Wheel and pinch zoom around the pointer.
- A shift-drag on empty space draws a selection rectangle.
- Tab and Shift-Tab move keyboard focus through the visible objects in this order: groups, nodes, edges, level by level from the top (flow); participants, then drawn messages (sequence); lanes, then stages (pipeline); for each table, the table, its columns, then its rows (table). Cells are not Tab stops. Enter or Space acts like a click on the focused object, and Shift with Enter or Space like a shift-click. The picture does not use arrow keys.
- Resting the pointer on an object for 400 ms shows its `note`.
- Objects that are not visible cannot be selected. Dimmed objects can. During a transition, objects that are not visible at the target step cannot be selected.

**When the payload is emitted.** On every step change, after the `step` event and before `setStep` returns, the library drops ids that are not visible at the new step, clears the selection when the new step is in another scene, and fires `select` if the payload differs from the last one emitted. The payload always describes the state of step N as 3.3 defines it, never a frame of the transition: a waiting change is already in it, and the payload does not change while the step animates or its packets repeat. `getSelection()` returns the new step's payload as soon as `setStep` returns. An empty selection is reported as `null`.

**Payload.** This is what the agent receives together with the viewer's question.

```jsonc
{
  "sceneId": "checkout-order",
  "sceneTitle": "Checkout: how an order is saved",
  "template": "flow",
  "index": 3,                     // flat step index, same as viz.step
  "step": 3,                      // step inside the scene
  "stepCount": 7,                 // steps in the scene
  "part": "Placing the order",    // chapter of this step, or null
  "stepTitle": null,
  "say": "The API writes the order …",   // or null
  "openPath": [],                 // ids of the open nodes, outermost first, including what the viewer opened
  "items": [
    {
      "id": "db",
      "type": "node",             // node | edge | group | participant | message | stage | lane | table | column | row | cell
      "kind": "database",         // nodes and participants
      "label": "Postgres",
      "sublabel": "orders",
      "note": "Stores orders and order items.",
      "ref": [ { "file": "src/db/schema.ts", "line": 12 } ],
      "data": { "engine": "Postgres 16" },
      "state": {
        "status": "busy",
        "badge": "+1 row",
        "mark": "changed",
        "emphasis": "focused",    // "focused" | "dimmed" | "normal" (no focus at this step)
        "packets": [ { "label": "order", "tone": "request" } ],
        "callouts": []
      },
      "relations": [
        { "role": "receives-from", "id": "api", "label": "Orders API", "via": "api->db", "viaLabel": "INSERT" },
        { "role": "inside", "id": "backend", "label": "Backend" }
      ]
    }
  ],
  "text": "…"
}
```

Extra item fields by type:

- edge and message: `style`, `from`, `to`;
- cell: `value`, and `previous` at the step that updated it;
- row: `cells`, a map from column id to value.

`label` of an object that has none: an edge is `"<from label> → <to label>"`, a row is `"<table label> row <n>"` and a cell is `"<table label> row <n>, <column label>"`, where n is the row's position counted from 1.

`state.packets` lists the packets of this step that travel along this edge or through this node. `state.callouts` lists the texts of the callouts pinned to the object at this step.

**Relations.** A relation reads "the selected item <role> the target". Only objects visible at the current step are listed.

| Selected | Roles |
|---|---|
| node, participant | `sends-to`, `receives-from`, with `via` set to the edge or message id and `viaLabel` to its label |
| edge, message | `from`, `to` |
| node | `inside` its group, and `inside` the node that holds it |
| node with `inside`, while open | `contains` its inner nodes |
| stage | `after`, `before` for its neighbouring stages, `inside` its lane |
| group, lane | `contains` its nodes or stages |
| table | `contains` its columns and rows, not its cells |
| row | `row-of` its table |
| column | `column-of` its table |
| cell | `cell-of`, listed twice: once for its row, once for its column |

**Text.** `text` holds the same information as plain sentences, ready to be placed into a prompt. Step numbers in it count from 1 and count within the scene; a deck adds "scene 2 of 3". Example:

```
The viewer selected 1 object in the picture "Checkout: how an order is saved" (flow), at step 4 of 7, chapter "Placing the order".
1. Database "Postgres" (id db), "orders", inside group "Backend". Status: busy. Badge: "+1 row". Marked as changed. In focus.
   Note: Stores orders and order items.
   Code: src/db/schema.ts:12.
   Facts: engine = Postgres 16.
   Receives from: Orders API (INSERT).
   Moving here now: packet "order" (request).
Narration at this step: "The API writes the order …"
```

## 11. API

```ts
import { createViz, validateScene, listSteps } from "./visuals.js";

const viz = createViz(container, sceneOrDeck, {
  theme: "auto",        // "light" | "dark" | "auto" (follows the system)
  step: 0,              // first step to show, -1 allowed
  interactive: true,    // selection, pan, zoom, opening nodes
  motion: "auto",       // "full" | "reduced" | "auto" (follows the system)
});
```

**Lifecycle.** `createViz` validates synchronously, throws `VizValidationError` (with `issues`) when the input is invalid and `RangeError` when `step` is out of range, and otherwise returns at once. The initial step is drawn without animation. `viz.ready` is a promise that resolves after the first picture is drawn. Every method may be called before that and takes effect in call order. Text measurement does not depend on the container being visible. While the container has zero size nothing is drawn: `setStep` still updates the state, fires its events and resolves at once with `completed: true`, and when the container gets a size the current step is drawn without animation. The library follows the size of its container on its own. `destroy()` removes everything the library added, including styles and listeners, and may be called twice; other methods throw after it.

| Member | Meaning |
|---|---|
| `viz.ready` | `Promise<void>`, see above |
| `viz.steps` | Flat list of steps, see below |
| `viz.step` | Current flat step index, −1 before the first step |
| `viz.setStep(n, opts?)` | Show flat step `n` on the library's own clock. See below |
| `viz.next()`, `viz.prev()` | `setStep(step + 1)` and `setStep(step - 1, { animate: false })`. At the ends they do nothing and resolve with `completed: true` |
| `viz.seek(n, ms)` | Draw step `n` at `ms` after its start and stop the library's clock. See below |
| `viz.pause()`, `viz.resume()` | Freeze the library's clock at the current moment and start it again from there. `viz.paused` tells which |
| `viz.setRate(rate)` | Speed of the library's clock, default 1 |
| `viz.retime(n, times)` | Move the start of actions of step `n`. See below |
| `viz.select(ids)`, `viz.clearSelection()` | Change the selection from code. `select` replaces the selection. Both fire `select` but not `interact` |
| `viz.getSelection()` | Current payload or `null` |
| `viz.point(ids, opts?)` | The agent points at objects while answering: a highlight distinct from selection, an optional `opts.text` bubble on the first applied id, and a zoom to them when `opts.zoom` is `true` (default `false`). Not part of the step state. A new `point` replaces the previous one |
| `viz.clearPoint()` | Remove the pointing and return the camera to the step's value |
| `viz.fit(ids?)` | Zoom to these objects, or to the step's camera without arguments |
| `viz.setTheme(theme)`, `viz.setMotion(motion)` | Switch at run time |
| `viz.on(event, handler)` | Subscribe. Returns an unsubscribe function |
| `viz.destroy()` | See lifecycle |

**Ids in `select`, `point` and `fit`** refer to the scene of the current step. Unknown ids and ids that are not visible are skipped. The three methods return `{ applied: string[], skipped: { id: string, reason: "unknown" | "hidden" }[] }` and never throw because of an id.

**`viz.steps`** entries:

| Field | Meaning |
|---|---|
| `index` | Flat index |
| `sceneId`, `sceneTitle` | The scene of this step |
| `step` | Index inside the scene |
| `part` | Title of the chapter this step belongs to: taken from the last step with `part` in the same scene, `null` before the first one |
| `chapterStart` | `true` on the step that has `part` |
| `title` | The step's caption or `null` |
| `say` | The step's `say` or `null` |
| `actions` | `{ id, kind, targets: string[], start, duration }[]` in the order of their start, as 3.8 defines, with any retiming applied |
| `minMs` | End of the step's run with full motion. On the library's clock at rate 1 the core should not start the next step sooner |

**`viz.setStep(n, opts?)`**

- `n` is an integer with `-1 ≤ n < viz.steps.length`. Otherwise it throws `RangeError` and changes nothing.
- `viz.step` becomes `n` and the `step` event fires synchronously, before `setStep` returns.
- `opts.animate` defaults to `true` when `n` is the previous `viz.step` plus 1, otherwise `false`. Step −1 never animates.
- An animated `setStep(n)` plays the actions of step `n` starting from the state of step `n − 1`. If something else is on screen, that state is drawn first, at once.
- It returns `Promise<{ completed: boolean }>`, which resolves and never rejects. With animation it resolves at the end of the step's run. Repeats do not count. Without animation it resolves on the next frame after drawing.
- If another `setStep` or a `seek` arrives first, the promise resolves with `completed: false`.
- Every `setStep`, including `setStep(viz.step)`, clears pointing, moves the camera to the step's value, and discards the viewer's pan, zoom, opened nodes and any `fit`.
- `setStep(viz.step)` does nothing else. It does not fire `step`, does not restart or cut short a running animation, and resolves at once with `completed: true`.
- The `step` event does not fire for the initial step given to `createViz`.

**`viz.seek(n, ms)`** is for a core that owns the clock. It draws the picture of step `n` at `ms` milliseconds after the start of that step, exactly as 3.8 defines, and stops the library's clock, so nothing moves until the next `seek`, `resume` or `setStep`. `ms` is any number from 0 up; past the run it continues into the pause and the repeats. `n` follows the range rule of `setStep`; for step −1 `ms` is ignored. When `n` differs from `viz.step`, `seek` does what a step change does: `viz.step`, the `step` event, the selection rules of section 10, clearing of pointing and of the viewer's view. It returns nothing. `resume()` after a `seek` continues on the library's clock from that moment.

**`viz.retime(n, times)`** moves actions of step `n`. `times` maps an action id to its new start in milliseconds, or to `null` to return it to the default schedule. Durations do not change. Unknown action ids throw `RangeError`. `viz.steps[n].actions` and `minMs` reflect the result at once. `listSteps` has no retiming: it returns the default schedule.

**Events**

| Event | Payload | When |
|---|---|---|
| `select` | selection payload or `null` | The payload changed, see section 10 |
| `step` | `{ index, sceneId, step }` | A step became current |
| `interact` | `{ kind: "select" \| "pan" \| "zoom" \| "open" }` | The viewer touched the picture: a click, shift-click, rectangle, keyboard selection, Escape, pan, zoom, opening or leaving a node. At most once per gesture. The core uses it to pause the show. Not fired for calls made from code, and not fired for hover |
| `error` | `Error` | Something failed after creation |

**Validation**

```ts
validateScene(input): { ok: true, value: Scene | Deck, warnings: Issue[] }
                    | { ok: false, issues: Issue[], warnings: Issue[] }

type Issue = { path: string; message: string; hint?: string };
// { path: "steps[3].send[0].path[1]", message: "No node with id \"dbb\".", hint: "Did you mean \"db\"?" }

listSteps(sceneOrDeck): the same list as viz.steps, without a DOM. Throws VizValidationError on invalid input
```

`value` is normalised: defaults are filled in and every edge has its id. Every issue says where the problem is and, when it can, how to fix it. A model must be able to repair its scene from the issues alone.

## 12. Delivery to the core

The core loads two files, as `docs/PLAN.md` on `main` defines.

**`visuals/dist/visuals.js`** is one ES module for the browser. It needs no bundler and makes no network requests. Besides the API of section 11 it exports the function the core calls:

```ts
mount(container: HTMLElement, visual: Visual, options: MountOptions): Mounted

interface Visual { template: string; data: unknown; steps: unknown[] }
interface MountOptions { theme: "light" | "dark"; onSelect?: (element: SelectedElement) => void }
interface SelectedElement { id: string; label: string; type: string; text: string; payload: object }
interface Mounted { goTo(step: number, options: { animate: boolean }): void; destroy(): void; viz: Viz }
```

- A `Visual` is a scene split in three: `template` is the scene's `template`, `steps` are its steps, and `data` is every other field of the scene (`title`, `summary` and the template's content). `version` and `id` may be left out of `data`.
- `mount` shows step −1. It throws `VizValidationError` on an invalid visual.
- `goTo(step, { animate })` is `viz.setStep(step, { animate })` without the promise.
- `onSelect` is called when the selection becomes non-empty or changes, with the object selected last. `payload` is the full payload of section 10 and `text` is its `text`. It is not called when the selection is cleared; `mounted.viz.on("select", …)` reports that too.
- `mounted.viz` is the full API of section 11 for the same picture.

**`visuals/catalog.json`** lists the templates in the core's format: `name`, `summary`, `dataSchema`, `stepSchema`, `example` with `data` and `steps`. `dataSchema` and `stepSchema` are JSON Schema emitted from the same source as the validator. The schemas cover structure; the cross-reference rules of 3.5 and 3.6 are checked by `validateScene`, whose issues the core can hand back to the model.

## 13. Visual language

The reviewer judges the result against this section.

- **Four colours.** Three neutral tones, from the paper to the ink, and one accent hue. Nothing else: no second hue for success, warning or error. Lighter and darker steps come from mixing these four, not from new colours. The default accent is a vivid pink.
- **Meaning without hue.** Everything the accent cannot say is said by shape, line style, fill, weight and small glyphs:
  - marks: added is an accent outline with a plus sign; changed is a dashed accent outline with a tilde; removed is a dashed outline in the middle tone, reduced opacity, struck-through label and a minus sign;
  - statuses: active is an accent outline; busy is a moving dashed outline with a spinner; ok is a tick; error is an ink-filled badge with a cross and a hatched fill; off is the middle tone, dashed, at low opacity;
  - packets: request is a filled accent capsule; response is an outlined accent capsule; event is a filled accent diamond; data is an outlined ink capsule; error is an ink-filled capsule with a cross;
  - viewer and agent: hover is an outline in the middle tone; keyboard focus is a dotted ink outline; selected is a solid accent outline with corner brackets; pointed at by the agent is a soft pulsing accent halo with a pointer sign.
- **States stay distinct in combination.** A selected object that is dimmed, marked as changed and has status error still shows all four facts.
- **Calm by default, motion with meaning.** Nothing moves unless a step says so. A change caused by a packet appears when the packet arrives, as 3.8 defines.
- **The camera directs attention.** Camera moves are smooth and never end with a named object cut by the edge of the picture.
- **One family.** All templates share type, spacing, corner radius, line weight and the look of marks, statuses, focus and selection.
- **Kinds are recognisable without reading.** Six silhouettes, plus a small glyph for the exact kind: a box (service, function, worker, agent, client, generic), a cylinder (database, cache, storage), a pipe (queue), a person (user), a dashed cloud (external), a page (file).
- **Text is never cut, never overlaps.** Labels wrap or the object is sized for them (3.7). Edge labels do not sit on nodes. Callouts do not cover the object they point at.
- **Packets** are small labelled shapes that follow the edge line and ease in and out.
- **Timing** is defined in 3.8.
- **Themes**: light and dark, both designed from the same four colours, neither an inversion of the other. The library declares its `--rv-*` CSS variables on its own root element, `.rv-root[data-theme]`, and sets nothing on the document root. The core restyles with a selector on that element, the accent included.
- **Fonts**: system UI font for text, system monospace for code-like sublabels and table cells.
- **Reduced motion**: as 3.8 defines.

## 14. Not in this version

Nested groups, edges and packets that cross levels of drill-down, templates other than flow inside a node, branching pipelines, loop and alternative frames in a sequence, a "wait" message style, timing written inside the scene, free drawing, 3D, editing a scene from the picture, a hover event.

Templates planned by later stages, each with its own section in this file: `states`, `timeline`, `schema`, `chart`, `code`, `tree`, `buckets`, `layout`, `checklist`, and scenes that put two templates side by side.
