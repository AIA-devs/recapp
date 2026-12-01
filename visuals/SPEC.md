# Visuals library: contract

Version 0.34, 2026-12-01. Version 0.5 was accepted by review round 4; 0.6 only records what the core agreed to on 2026-11-27 at 22:10 UTC (section 12: the catalog in two levels, and `fullLength`). Version 0.7 adds 3.10, the exact ways in which a template extends the common rules, and with it two small changes: numbers are shown in their shortest form (3.10 point 8, section 8), and the pipeline token starts at T1 like every mover (3.10 point 7). Version 0.8 adds one sentence to 3.10 point 7: a move may be made of segments. Version 0.9 answers the review of the chart and code templates: four more things a template may add (3.10 points 1, 4 and 6 and its last paragraph), focus through containers at any depth (3.4), and when the struck old value of a table cell leaves (section 8). Version 0.10 lets a change made by a template's own step field wait for a move (3.10 point 7). Version 0.11 answers the second batch of template contracts: visibility through an opened container, containers whose parts change, a layout of rows that open and close (3.10 points 1, 3 and 13), and the places of signs on every frame with a title (section 13). Version 0.12 gives one rule for the ticks of an axis (3.10 point 8). Version 0.13 answers two questions of the V1 builder: when a retimed current step takes effect (section 11), and what happens with a template that a build does not draw yet (sections 11 and 12). Version 0.14 answers the review of the schema and tree contracts: how an object appears at a step whose focus makes it bright or dim (3.8), and how the camera follows rows that move (3.10 point 13). Version 0.15 adds one sentence to 3.10 point 3: which parts move with a container that appears. Version 0.16 says in 3.7 how far a contract fixes geometry: placement and routing are the builder's under stated requirements. Version 0.17 says for the `focus` action that the dimming of every object counts, drawn or not (3.8). Version 0.18 follows the two reviews of the built engine: what is drawn while a node is open (section 5, 3.5, 3.8), and a lower bound for the size of text (3.7, section 13). Version 0.19 adds the size budget that makes that bound checkable before anything is drawn (3.9, 3.10 point 11). Version 0.20 follows the second reviews of the built engine: which texts the bound covers and what the layout must manage (section 13), and that the estimate counts what the runtime adds around the picture (3.9). Version 0.21 follows what the builder reported after that round: where on its path a packet is at a given time (3.8), that a visual with a field the contract does not know is refused (section 12), and what the layout owes to the lines and the frames of groups (section 13). Version 0.22 follows the third review of the engine's logic: a packet inside a node is drawn only once that node's opening has begun (3.8), and every hop of a packet's path leaves the packet room to be seen and to travel (section 13). Version 0.23 adds `describeElement` to section 12, asked for by the core: the lookup of a selected element without a page, for every template. Version 0.24 settles two points of the layout after its rework (section 13): how much smaller text may be for the sake of shorter lines, and that the members of a group are placed in two dimensions inside its frame. Version 0.25 takes in composition (`visuals/spec/composition.md`): two templates side by side in one scene, and a flow node that holds another template. It applies the twenty requests of that file to sections 2, 3, 4, 5, 8, 10, 11, 12, 13 and 14. Version 0.26 follows the last review of the picture of the flow template (section 13): how far a packet travels on a hop and what it may not cover, that two lines never lie on each other, and that the step title lies on clear ground. Version 0.27 closes four gaps found by the review of the built sequence template (3.8, sections 6 and 13): what waits for a message that is drawn in the same step, where the label of a message sits when it crosses other lifelines, what a camera on participants fits, and two rules the builder had settled. Version 0.28 corrects the size estimate of the table template (section 8) by what its builder measured, the width of semibold labels and tables that stand one below the other, and says where the mark glyph of a column sits (section 13). Version 0.29 closes the gaps found by the review of the built pipeline template (section 7): reserved stage ids, where the token waits, what it does when the cursor moves back, when the statuses it carries change, what waits for it, the arrows between stages, the lane as one frame, and the size estimate. Version 0.30 follows the review of the built stage V2 (sections 5, 10, 11, 12 and 13): `interact` at the click and not after a wait, pointing that never changes the selection, the wheel and the swipe that leave the page to scroll, the keyboard way into a node and back, and where the signs, the hover note and the agent's bubble may not lie. Version 0.31 follows the review of the built table template (3.8 and section 8): a jump draws nothing that leaves from the step before, the size estimate counts wide and uppercase characters and a third arrangement of three tables, and four small rules of the table are written down. Version 0.32 takes in the contracts of the figure requests (`graph-walk`, `anatomy`, `range`, `threshold-rails`, `formula`, `ruler`, `branch-map`, and the extensions of `timeline` and `checklist`): `illustrative`, a scene field of every template drawn as one "example" chip (sections 4, 10 and 13, 3.9); ghosts, one common object type that a template takes (3.11, section 13); an `inside` on any object that a template lets open, a line included (section 5, 3.10 point 3); a template's own recommendation of up to 20 steps for a scene of an algorithm (3.9); a camera list that follows objects that move (3.10 point 14); lines drawn under text (section 13); and `anatomy` and `formula` inside an object, `formula` as a panel (section 14). Version 0.33 follows the first review of those contracts (`visuals/reviews/T3-new-contracts-round-1.md`): one set of text constants for every size estimate that states none of its own, and one way to compare an estimate with the budget (3.9); and what a template that lets an object other than a node open must say of its place and of its opening (3.10 point 3, section 5). Version 0.34 sets the text constants of 3.9 and of the table (section 8) by what Chromium draws, measured by `visuals/scripts/text-widths.ts`: semibold and bold text, math operators and symbols, and emoji counted too little, and a regular character and the monospace character a little too little; the layouts of the flow, sequence, pipeline, states and chart estimates take the same measured widths (3.9). This file is the contract between the visuals library and everything around it: the model that writes scenes, the core that plays them, and the threads that build the library. If code and this file disagree, this file wins until the visuals orchestrator changes it.

Version 0.3 added step −1, optional narration, time inside a step (3.8), drill-down into a node (section 5), playback driven from outside (section 11), delivery to the core (section 12) and the palette of three neutral tones and one accent (section 13). Version 0.4 applies the findings of `visuals/reviews/V0-round-3.md`: what leaves the picture and what repeats (3.8), a unique list of actions, the size of a node with an inner flow, the library's clock, `retime`, the viewer's view, `goTo` within the core's contract, `validateVisual`, and one place on an object for each fact (section 13). Version 0.5 applies the findings of `visuals/reviews/V0-round-4.md`, none of them blocking: loops on the clock, where a packet is at any moment, a node that opens without growing, a fully ordered list of actions, the first step of a scene in a deck, the look of table parts and of lines, and the camera of the viewer's view.

## 1. Idea in one paragraph

A **scene** is a JSON description of one picture plus a list of **steps**. Each step says what the picture shows at that moment. The library draws the scene, moves it from step to step with animation, moves the camera, and lets the viewer select objects. The core decides when each step starts and may drive the animation frame by frame. The author of a scene (a model) never writes coordinates, sizes or colours.

## 2. Terms

- **Template**: a kind of picture. This file defines four: `flow`, `sequence`, `pipeline`, `table`. Others are defined in `visuals/spec/<name>.md` under the rules of 3.10.
- **Composition**: a scene of the template `composition`: two **panels**, each the content of another template, side by side, with one list of steps. A flow node, and an object of another template that its contract lets open, may also hold another template. Both are defined in `visuals/spec/composition.md`.
- **Object**: anything in a scene that a step can change and the viewer can select: a node, an edge, a group, a participant, a message, a stage, a lane, a table, a column, a row, a cell.
- **Step**: one beat of the story.
- **State**: what every object looks like at a given step.
- **Action**: one animated change inside a step, with a start and a duration.
- **Deck**: several scenes played one after another.

## 3. Rules that hold for every template

### 3.1 Ids and numbering

Every object has an id, unique inside its scene. In a scene that uses several templates (`visuals/spec/composition.md`), these ids are unique over all of them, the ids of panels included; the id written on a row or a column stays unique only inside its table, since steps name the row as `orders#r1` and the column as `orders.total` (section 8). Ids written by the author match `^[a-z][a-z0-9-]*$`. Some objects get a derived id instead: an edge without an explicit id (section 5) and the parts of a table (section 8).

Steps are numbered from 0 everywhere in the data and the API. Step −1 is the state before the first step: every object as it is defined, with no step applied. Only the `text` of a selection counts from 1.

### 3.2 Fields of an object

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | See 3.1 |
| `label` | yes | Short text drawn in the picture. Optional for edges. Rows have none. A template says the same for each of its object types (3.10) |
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

**Momentary fields** belong to their own step only and are gone at the next one: `title`, `focus`, `pulse`, `callout`, the flow template's `send`, and a composition's `tie`.

The state at step N is: the state of step −1, then the lasting fields of steps 0..N applied in order, plus the momentary fields of step N.

Inside one step lasting fields are applied in this order: `apply`, `at`, `open`, `show`, `hide`, `set`, `mark`, `camera`. In a scene that uses several templates, the lasting fields of every template are applied in the place of `apply` and `at`, as `visuals/spec/composition.md` section 6 orders them; each acts only on the objects of its own template.

**What is new at a step.** The items a step animates (messages the cursor passes, updated cells, packets) are found by comparing step N with step N−1 of the same scene, never with what happened to be on screen.

### 3.4 Step fields common to all templates

| Field | Kind | Type | Meaning |
|---|---|---|---|
| `say` | — | string | What this step tells, in one to three spoken sentences. The core may use it as the narration or write its own; the library gives it to the agent with a selection |
| `part` | — | string | Starts a chapter with this title. The chapter lasts until the next step with `part` in the same scene. Not drawn by the library |
| `title` | momentary | string | Short caption drawn in a corner of the picture for this step |
| `show` | lasting | id[] | Reveal hidden objects |
| `hide` | lasting | id[] | Hide objects |
| `set` | lasting | map id → patch | Change how objects look. See the table below |
| `mark` | lasting | map id → `"added"` \| `"changed"` \| `"removed"` \| `"none"` | Set or clear the change mark |
| `camera` | lasting | id[] \| `"all"` | Zoom and pan to fit these objects. `"all"` fits every object of the scene, including those hidden at this step, or, while an object is open, the innermost open object (section 5). Initial value: `"all"`. A camera list keeps fitting its objects at later steps even where they are hidden: it uses their places in the layout, which never move (3.7), except where a template lets them move (3.10 points 13 and 14) |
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

`show` and `hide` accept nodes, edges, groups, participants and tables. `mark`, `focus`, `pulse`, `callout` and `camera` accept every object. `focus` and `camera` also accept a panel of a composition, which holds every object of its panel (`visuals/spec/composition.md` sections 8 and 9). A callout on an edge or message sits at its label or its midpoint; on a group, lane, table or column it sits at the label.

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
2. it is inside a container that is in L, at any depth: a cell of a listed table is bright, as its rows and columns are (3.5);
3. it is an end of an edge or message in L;
4. it is an edge or message whose two ends are both bright by rule 1 or 2.

Every other object is dimmed. Rules 3 and 4 are applied once and do not chain: an end made bright by rule 3 does not brighten its other edges or what it contains. A container that is dimmed by these rules but has a bright part draws its frame and label bright. This does not brighten its other parts. In the selection payload `emphasis` is `"focused"` for every bright object and for such a container. Packets, callouts, the step title, the example chip (section 13), the pipeline item and the ties of a composition are never dimmed.

### 3.5 Containers and visibility

**Containers**: a group holds its nodes, a node with `inside` holds its inner nodes, edges and groups, or the objects of the template it holds, any other object with `inside` (section 5) holds the objects of the template it holds, a lane holds its stages, a table holds its columns and rows, a row and a column each hold their cells, and a panel of a composition holds every object of its panel.

Visibility is derived at each step.

- An object is drawn when it is not hidden itself and its container is drawn. For the inner objects of an object with `inside` there is one more condition: that object is open at that step. While an object is open, only what section 5 lists is drawn.
- Lanes, stages, rows, columns and cells cannot be hidden themselves, so for them only the container matters.
- An edge is drawn when it is not hidden itself and both end nodes are drawn.
- A message is drawn when both its participants are drawn and the cursor has reached it.
- Hiding a container or an end node never changes the `hidden` value of what is inside it or attached to it. Showing the container again brings those back.

The checks run after all lasting fields of the step are applied. A step must not `show` an object whose container or end is hidden at that step.

**Several templates in one scene.** Each template gives its objects their own state, as in a scene of that template alone. An object is drawn when it is visible in that state and its picture is shown: a code or table panel of a composition while no node is open; the flow, a panel or the scene's own, as section 5 draws it, the open node and its stubs included; the inside of a node while that node is open. `visuals/spec/composition.md` section 5 says which rules read the own state and which read what is drawn.

### 3.6 References in steps

An id in a step must name an object that exists at that step, otherwise validation fails. Rows exist from their `insert` on. Columns and their cells exist from their `addColumn` on.

- `show`, `hide`, `set`, `mark`, `apply` and `at` may name objects that are not visible at that step, to prepare them.
- `focus`, `pulse`, `callout`, `camera`, `open`, `send` and `tie` may name only objects that are visible once the step's lasting fields are applied. A sequence message after the cursor counts as not visible. A deleted row and a removed column count as visible. For `send`, the edge used between each neighbouring pair must be visible too.

Naming an object that is not visible there is a validation error, and its hint says at which step the object becomes visible.

### 3.7 Layout

Layout is computed once from all objects of the scene, hidden ones included. Hidden objects keep their place, and nothing else moves when they appear. The author gives no coordinates. The layout may use the shape of the container, so that the picture fills it (section 13); it is computed again only when that shape changes, and the picture is then redrawn without animation.

Where objects are placed and how lines are routed is the builder's choice wherever this file or a template's file does not fix it. The choice is deterministic: the same scene always gives the same picture. It meets section 13 and the requirements the template states, such as which way the picture reads, what a line may not run through, and on which side of an object a thing sits. A contract fixes exact geometry only where two pictures would tell different stories, or where a rule of time or of the selection depends on it. Motion along a line follows that line as it is drawn, by the fraction of its length that 3.8 gives.

Every object is sized for the longest text it has at any step: its `label` and `sublabel` from the definition and from every `set` patch. Badges sit on the corner outside that size and move nothing.

### 3.8 Time inside a step

An animated step is a list of **actions**. An action has an id, a kind, the ids it acts on, and a start and a duration in milliseconds counted from the start of the step. The picture at t milliseconds into step N is a pure function of the scene, N and t: it starts from the state of step N−1 and carries every action as far as t allows. Nothing in it depends on the layout, so the same times are known without a DOM.

For the first step of a scene, step N−1 means step −1 of that scene, both for the frame and for deciding which actions the step has. When that step follows another scene of a deck, its `scene` action cross-fades from 0 to 800. It goes from the picture of the previous flat step, whose momentary fields leave as "What leaves" says, to step −1 of the new scene. The other actions then run from T0 = 800. Example: `deck-catalog-cache.json` flat step 3 is `scene` (0, 800), `packet:0` (800, 2400), `set:cache` (3200, 300), with `minMs` 3500.

**Action ids** are `<kind>:<target>`. The target is an object id, or for packets and callouts the index in the step's array. Kinds without a target stand alone.

| Kind | Id | Comes from |
|---|---|---|
| `appear`, `disappear` | `appear:replica` | An object named in `show` or `hide` whose visibility changes, and an edge or a message that becomes visible or not because an end node or a participant did. The parts of a group or a table that is shown or hidden move with its action and have none of their own. An object that becomes visible or not because the open node changes has no `appear` or `disappear`, nor an `insert` or `addColumn`, even when the step names it in `show`, `hide` or `apply`: the `open` action carries it, with the look that `visuals/spec/composition.md` section 11.3 gives it |
| `set` | `set:db` | A `set` patch |
| `mark` | `mark:reports-old` | A `mark` entry |
| `focus` | `focus` | The dimming of at least one object differs between step N−1 and N. Every object counts, whether it is drawn at those steps or not |
| `pulse` | `pulse:customer` | A `pulse` entry |
| `callout` | `callout:0` | A `callout` entry |
| `title` | `title` | The step has a `title` |
| `camera` | `camera` | The region the camera fits changes: its value changes, or it is `"all"` and the innermost open object changes |
| `open` | `open` | The open object changes (section 5). The action carries the inner objects that become visible or not. When a node opens, everything that stops being drawn, the other panel of a composition included, fades out and the node's body turns into its frame during the first half of the action; the frame takes the shape of the inner flow, or of the picture of the template the node holds, inside the place of the node, and the label moves into the frame title. During the second half the inner objects and the stubs fade in. When a node closes, the same happens in reverse. Any growth on screen comes from the `camera` action. Nodes that close and nodes that open in one step do so together, within the one action |
| `packet` | `packet:0` | A `send` entry (flow) |
| `message` | `message:refresh` | A message the cursor passes moving forward (sequence). Messages behind a cursor that moves back vanish at 0 and have no action. A message the cursor passes while one of its participants is not drawn has no `message` action; it appears later with that participant |
| `token` | `token` | The pipeline cursor moves. It carries the stage statuses the cursor derives |
| `insert`, `update`, `delete`, `addColumn`, `removeColumn` | `insert:orders#r4`, `update:orders#r1.status`, `delete:orders#r4`, `addColumn:orders.status`, `removeColumn:orders.legacy-flag` | An `apply` entry (table). The entry carries the cells of its row or column. `update` has one action for each cell it changes |
| `scene` | `scene` | The step is the first of its scene and follows another scene of a deck |
| `tie` | `tie:0` | A `tie` entry (composition) |

`targets` of an action is: the one object for `appear`, `disappear`, `set`, `mark`, `pulse`, `message` and the table kinds; the `at` object for `callout`; the nodes of the path for `packet`; the `focus` list of step N for `focus`, empty when the focus ends; the objects that close, innermost first, then the objects that open, outermost first, for `open`; the camera list, or the innermost open object, or nothing for `"all"` with no open object, for `camera`; the new cursor stage for `token`, nothing at `"start"` and `"end"`; the two ends, `from` then `to`, for `tie`; nothing for `scene` and `title`.

Actions with the same start are listed by kind in this order: `appear`, `disappear`, `set`, `mark`, `focus`, `pulse`, `callout`, `title`, `camera`, `open`, `packet`, `message`, `token`, the kinds that templates add (3.10 point 6), `tie`, the table kinds as one kind, `scene`. Within one kind, actions whose target the step names come first, in the order the step names them, which for the table kinds is the order of `apply`. The rest follow in the order of the scene.

**Default schedule** (full motion).

- Let T0 be 800 when the step has a `camera`, `open` or `scene` action, otherwise 0.
- `camera`, `open` and `scene` start at 0 and last 800 ms.
- Every other action except packets, messages, movers (3.10), the ties of a composition, the actions that wait across a tie and the waiting changes below starts at T0. It lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`. A tie of a composition starts at T1 or later, and an action that waits across a tie starts when a packet arrives at the tie's other end (`visuals/spec/composition.md` sections 11.2 and 11.4).
- The pipeline `token` is a mover: it starts at T1 and lasts 800 ms.
- Let T1 be T0 + 800 when the step has `appear` actions, otherwise T0. Packets, messages and movers wait for what appears.
- Messages are drawn one after another from T1, 500 ms each, in array order.
- Packets fly in groups (section 5). The first group starts at T1. A packet takes 1200 ms for each edge of its path, whatever the length of the edge on screen. A group starts when every packet of the group before it has arrived.
- A packet is drawn only from its start to its end. It is not drawn before it starts, and it vanishes when it arrives. It is also drawn only while the level it flies on is drawn: when the core has moved an `open` action later than a packet inside that node (section 11, `retime`), the packet is not drawn before the opening begins, and from then on it is where its own time puts it. At time t it is at the fraction e(u) of the length of its whole path, where u = (t − start) / duration and e is the curve `cubic-bezier(0.42, 0, 0.58, 1)`. That length counts only where the packet can be seen: on each hop, the part of the line on which the whole packet lies between the outlines of the two nodes. At a node it passes, the packet goes from the end of one hop to the start of the next in no time, so it neither hides behind the node nor covers it. It does not slow down at the nodes it passes. The `camera` action and the change of the frame in the `open` action follow the same curve. Fades are linear.
- **Waiting changes.** A `set`, `mark` or `pulse` on a node where at least one packet path ends starts when the earliest such packet, in time, reaches the end of its path, and lasts 300 ms. Passing through the node before that does not count. In a composition, a change on one end of a tie may also wait for a packet that arrives at its other end (`visuals/spec/composition.md` section 11.4).
- The **run** of the step ends at the latest end of its actions. That time, R, is the step's `minMs`.
- **Appearing under focus.** An object that appears at step N fades in at the brightness it has at step N, bright or dimmed. The `focus` action does not act on it.
- **What leaves.** The momentary fields of step N−1 leave when step N starts: its packets vanish at 0, and its title, callouts, pulse rings and ties fade out from 0 over 300 ms. The dimming changes with the `focus` action.
- **Repeats.** Let P0 be the earliest start and P1 the latest end of the step's packets. Repeat k = 1, 2, … starts at S_k = R + 1500 + (k − 1) × (P1 − P0 + 1500). In it every packet starts at S_k + (its start − P0) and keeps its duration. Between repeats no packet is drawn. Repeats change nothing else.
- **Loops.** A pulse ring is drawn from the start of its `pulse` action until the step ends. It grows from the body and fades over 1200 ms, and it starts again every 1200 ms counted from the start of the action. The 300 ms of the action are the fade-in of its first round. The three dots of `busy` cycle every 1200 ms counted from 0 of the current step. Loops are part of the picture at t: they follow the library's clock and stop with it. With reduced motion the ring is drawn still at its full size and the dots stand still.

The core may move the start of any action (section 11, `retime`).

**Without animation** the step is drawn as it is at R, including the waiting changes and without what leaves from step N−1, and the clock runs on from R, so the first repeat starts 1500 ms later.

**With reduced motion** every action is a fade of 200 ms at its start time, except that messages, waiting changes and the actions that wait across a tie start at T0, a tie of a composition fades in at the later of T1 and the latest start among the actions that bring its ends in (`visuals/spec/composition.md` section 11.6), and packets do not move. Each packet is drawn still in its shape and tone, with its label, at the end of its path, and its path is highlighted. The run ends at the latest end of these fades, and an animated `setStep` resolves then. Packets do not repeat: each still packet is drawn from its fade on until the step ends. `seek` and `setStep` draw the reduced picture while motion is reduced. `viz.steps` and `minMs` always describe full motion.

### 3.9 Limits

Going over a recommended value gives a warning. Going over a hard value is a validation error.

**Size budget.** A scene also gets a warning when its picture at `"all"` would be larger than 110 by 60 label sizes, because its labels would then be drawn under 11 px in a picture of 1280 by 720 (section 13, "Readable at a glance"). The size is estimated from the scene alone, without a DOM: for the flow template from its layout, for the others as their section or file says. The estimate counts everything the runtime puts around the picture, such as its padding and the step title, so that a scene that passes is drawn at the size section 13 promises. The warning names the measure that is over and says what to shorten, leave out or show with the steps' cameras. A scene with `illustrative` (section 4) counts the band of the step title as at least 2.9 label sizes tall, as for a title of up to 60 characters, and the picture as at least 0.55 × the characters of its longest step `title` + 6.25 + 6.2 wide: the example chip is 0.55 × 7 + 1.2 = 5.05 wide and stands 1.2 from the title (section 13).

**Text in an estimate.** Where a template's file gives no measured constants of its own, as section 8 gives for the table, its estimate measures text in label sizes with these, which are not below the widths Chromium draws (`visuals/scripts/text-widths.ts` measures each class in the label size, the mean over its characters for letters, digits and punctuation and the widest for symbols and Wide characters, and fails when a constant is below it): a character of the UI font 0.6 in regular text and 0.65 in semibold or bold; an uppercase letter or a digit 0.7 in regular text and 0.8 in semibold or bold; a math operator or symbol (Unicode category Sm, Sk or So, such as `×`, `−`, `=`, `≈`, `<`, `→`) 0.9 in either; a character of the monospace font 0.61; any character whose East Asian width is Wide or Fullwidth (Unicode UAX #11, emoji among them) 1.25 in either font; text set larger than the label size, such as the math of `formula` at 1.25, these times its size. Text(s) and Mono(s) are the widths of s so measured in the UI and the monospace font. A text counts as semibold when the runtime sets it at weight 600 or more, as it does the labels of nodes, groups and frames, badges, packet labels and step titles, and as regular otherwise; a template's file may say which of its texts are which. A template file of version 0.33 or earlier that states a smaller constant of its own is read with these. A template whose estimate takes the picture from its layout (flow, sequence, pipeline, states, chart) draws that layout with the estimating measure: the width of each character in regular, semibold and monospace as Chromium draws it at the label size, rounded up, and 1.25 for a Wide character not listed.

**Comparing with the budget.** An estimate is rounded to two decimals, half away from zero, and then compared with 110 and 60, so that every validator gives the same verdict whatever the order of its sums; it is over when that number is greater. The warning writes it rounded to a whole number.

**Steps of an algorithm.** A template made for algorithms, where one step is one iteration, may raise the recommended number of steps in a scene to at most 20 in its limits (3.10 point 11). The hard limit stays 24.

| What | Recommended | Hard |
|---|---|---|
| Steps in a scene | 4 to 10 (2 to 10 inside a deck); up to 20 where a template raises it | 1 to 24 |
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

### 3.10 What a template may add

The four templates of this file are defined in sections 5 to 8. Every other template has its own file, `visuals/spec/<name>.md`, with the same standing as a section here. `visuals/spec/composition.md` has the same standing: it says how two templates share one scene and how a flow node holds another template. A template drawn there keeps its contract unchanged. Where sections 3, 10 and 13 name the object types, fields and action kinds of the first four templates, read the lists as open: a template adds to them, in exactly these ways, and states each one.

1. **Object types.** A template may take the ghosts of 3.11; it then says beside which of its object types a ghost may stand, and on which side. For each type: its fields; whether `label` is required, optional or absent, and what label the selection gives an object that has none; whether it may be `hidden` and named in `show` and `hide`; which patch keys of `set` it accepts; its place in the Tab order; its item `type` in the selection, any extra item fields and its relation roles. A template may make an object type visible only while one of its lasting fields gives the object a value. The template then says which of its actions carries the object in and out, and the object has no `appear` or `disappear`. A template may also make objects visible only while a lasting field opens what holds them, as `open` does for the inner objects of a flow node; this adds to `hidden`, it does not replace it.
2. **Lines.** A template may declare an object type to be a line: an object with two ends, as an edge or a message is. A line follows every rule this file gives for edges: it is drawn only when both its ends are (3.5), focus rules 3 and 4 apply to it (3.4), it has an `appear` or `disappear` of its own when an end appears or disappears (3.8), and it looks as section 13 says lines look.
3. **Containers.** A template may declare containers. The parts of any container move with the container's `appear` or `disappear` and have none of their own. Which container holds an object may change from step to step when a lasting field of the template says so; visibility and focus then use the container of the current step. A part that is drawn at both steps keeps its own actions; only the parts whose visibility the container's action changes move with it. A template may let an object of its own, a line included, hold another template in `inside` and open as a flow node does (section 5, `visuals/spec/composition.md`); it then says how that object is drawn closed and open, its place in the layout, into which the picture of its inside is scaled as a node's is (section 5), how the `open` action of 3.8 turns the closed object into its frame and back, and what stubs it has, as `visuals/spec/graph-walk.md` section 5.6 does for an edge.
4. **Step fields.** For each: lasting or momentary, its initial value, and what a jump to any step shows. A template's lasting fields are applied where `apply` and `at` are, before `open`, `show`, `hide`, `set`, `mark` and `camera`, in the order the template states. `set` keeps its four keys in every template; what they cannot say, a template field says. No template defines a step field named `tie` or a scene field named `panels`: a composition uses these names. Nor does a template define a scene field named `illustrative` or `ghosts`, other than as section 4 and 3.11 define them. A template may give an object a look that lasts one step and is found by comparing step N with step N−1, as the old value of an updated cell is (section 8). Such a look leaves as the momentary fields do (3.8, "What leaves").
5. **Never dimmed.** A template may name things that focus never dims, as packets, callouts, the title and the pipeline item are.
6. **Action kinds.** For each: its id form, its exact source, its `targets`, its duration, and its start, which is one of: at T0; at T1; as a mover (point 7). In the order of actions with the same start, the kinds a template adds sit between `token` and the table kinds, in the order the template lists them; in a scene that uses several templates, template by template in the order of their first instances in the scene. A template may say how its objects are drawn during their `appear` and `disappear`, for example a bar that grows from its baseline; their start and duration stay those of 3.8.
7. **Movers.** A mover is a thing that stays in the picture between its actions and moves only during them: the pipeline item, a token on a state, a "now" line. The template says where the mover is at step −1. A move starts at T1 and follows the curve of 3.8. A move may pass several objects in a row. It is then one action made of segments, one after another, each following the curve of 3.8 on its own; the template gives the length of a segment. A template may declare that a `set`, `mark` or `pulse` on the object where a move or a segment ends waits for the earliest such move or segment, exactly as a waiting change waits for a packet; `retime` then treats it as it treats a waiting change. It may declare the same for a change that one of its own step fields makes to that object or to the mover itself, such as a label the mover carries. The pipeline's `token` is a mover in this sense. A template may also declare a mover whose whole life is one move: it comes in at the start of its move and leaves at its end, with no `appear` or `disappear` of its own, as the refused value of a race in `graph-walk` does.
8. **Numbers as text.** A number the author gave is shown as the shortest decimal text that reads back to the same number: `1.50` in the JSON is shown as `1.5`, and an author who needs `1.50` writes a string. Where a template computes a number, its section gives the rounding and the format. The ticks of one axis, in any template, all show the same number of decimals: the fewest that tell them apart, so `0.0`, `0.5`, `1.0`.
9. **References.** A template may narrow 3.6, for example by letting steps name only ids the author wrote. It may not widen it.
10. **Selection text.** The `text` of section 10 is made of sentence patterns. A template gives the patterns for its item types and may add sentences.
11. **Limits**, recommended and hard, within 3.9, which says how far a template may raise the recommended number of steps, and how the size of its picture at `"all"` is estimated for the size budget of 3.9, with stated constants so that every validator gets the same number.
12. **Validation errors** of its own, each with the hint a model needs to repair its scene.
13. **Rows that open and close.** Where the picture is a list of rows that a lasting field folds and unfolds, a template may let the place of the rows depend on the step, instead of keeping empty space for folded rows as 3.7 would. It gives the rule that yields the layout at step N from the scene and N alone, and the action that moves the rows, which starts at T0 and lasts 800 ms. A camera list and `"all"` use the places of step N; the place of an object that has no row at step N is the row of the object that folds it. When the region they fit at step N differs from the one at step N−1 only because rows moved, the step has no `camera` action for it: the action that moves the rows carries the camera, along the curve of 3.8. A step with a `camera` action fits the new value with the places of step N−1, and the action that moves the rows then carries the camera to the places of step N. Everything else in 3.7 holds: sizes never change, and nothing moves for any other reason.
14. **A camera that follows objects that move.** Where a template's lasting fields move objects on screen, as a mover or a change of position does, a template may let a camera list use the places of its objects at step N, by the rule of point 13 read with "rows" as those objects: when the region the list fits at step N differs from the one at step N−1 only because they moved, the step has no `camera` action for it, and the actions that move them carry the camera; a step with a `camera` action fits its new value with the places of step N−1, and those actions then carry the camera to the places of step N. The template names the actions that carry the camera and when the carry starts and ends. Everything else in 3.7 holds.

A template may change nothing else: not the meaning of the common fields, not the step as a state, not time as a pure function, not the default schedule, not the four colours, and not the place each fact has on the object types of section 13. For each object type it adds, a template gives one place for each fact, reusing the patterns of section 13 for bodies, table parts, lines, lines under text and ghosts wherever the object is like one of them.

### 3.11 Ghosts

A **ghost** is what would have happened otherwise: the outcome without a rule, before a fix, or had a reading gone the other way. A step shows it next to the real outcome while the narration says it, and a later step clears it. Ghosts are a common object type that a template takes by saying so (3.10 point 1); a template that does not take them refuses the field `ghosts` as unknown.

**Scene field** `ghosts`: an array, default `[]`. A ghost has the common fields of 3.2 except `change` and `ref`, plus:

| Field | Required | Meaning |
|---|---|---|
| `of` | yes | The id of the object the ghost stands beside, of a type the template names |
| `sublabel` | no | The consequence, one short line: `drops out of routing` |
| `hidden` | yes, and `true` | A ghost is drawn only from the step that names it in `show` until a step names it in `hide` |

- **Object type** `ghost`. `label` required, at most 60 characters, recommended 24; `sublabel` as in 3.9. It may be named in `show` and `hide`. `set` accepts `label` and `sublabel`. `focus`, `pulse`, `callout` and `camera` accept it. `mark` does not: a ghost is not something the work did. A ghost is drawn when it is not hidden; a template may add conditions, such as that its `of` object is drawn. Tab order: in `ghosts` order, last unless the template says where. Item type `ghost`, extra field `of`; relation `beside` its `of` object. Text: `Ghost "written as $0" (id zero), "drops out of routing", beside <type word> "<label>": what would have happened otherwise, not what happened.`
- **Place.** Beside its `of` object, on the side the template gives, reserved from step −1 (3.7). One ghost per object: two ghosts with the same `of` are refused. Its region for `camera`, `fit`, `point` and the selection rectangle is its outline.
- **Look**: section 13. **Time**: a ghost comes and goes with the common `appear` and `disappear` of 3.8.
- **Size.** In a size estimate a ghost is 2.4 + the width of the longest of its label, its sublabel and the word `otherwise` wide, each measured as the template's estimate measures text, and 1.3 × 2, or 1.3 × 3 with a sublabel, + 2.4 tall.
- **Validation.** Each error has its hint: a ghost without `"hidden": true` (`Add "hidden": true, "show" it at the step that says what would have happened, and "hide" it at the next.`); an `of` that names no object of a type the template allows (the hint lists those types); two ghosts with one `of` (`Keep one; say the other in "say".`); `mark` on a ghost (`Mark the real object; the ghost is what did not happen.`); `change` or `ref` on a ghost. A ghost that no step shows, or that a step shows and no later step hides, gets a warning.

## 4. Scene

```jsonc
{
  "version": 1,
  "id": "checkout-order",          // optional outside a deck; same pattern as object ids
  "template": "flow",              // "flow" | "sequence" | "pipeline" | "table", a template of visuals/spec/, or "composition"
  "title": "Checkout: how an order is saved",
  "summary": "One sentence on what this scene explains.",   // optional
  "illustrative": true,            // optional, default false
  // template-specific content, see sections 5 to 8
  "steps": [ /* at least one */ ]
}
```

Unknown fields anywhere are a validation error. This catches typos made by the model.

**`illustrative`** (boolean, default `false`) is a field of every scene, whatever its template. `true` says that the data of the scene were made up to show how something works, not taken from the work being explained: an example graph, example amounts, example iterations. Real names may still label real things. The runtime then draws one chip with the word `example` in a fixed corner of the picture (section 13), the selection says so (section 10), and the size budget counts the chip (3.9). It belongs to the scene: a panel of a composition and the inside of an object do not take it, and the scene's chip stands for the whole picture. In a deck each scene has its own.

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

- `inside` holds an inner flow: `nodes` (at least one), and optional `edges`, `groups` and `direction`. Its objects follow all rules of this section and share the id space of the scene. An inner node may have its own `inside`, within the depth limit. Or `inside` holds another template: `"template"` set to `"code"`, `"table"`, `"anatomy"` or `"formula"` and that template's content, nothing else; it counts as one level for the depth limit, and nothing in it opens (`visuals/spec/composition.md` section 3).
- **Step field `open`** (lasting): a node id or `null`. Initial value: `null`. The named node must have `inside`. That node and every node that contains it are open; every other node is closed.
- A closed node is drawn as an ordinary node with a sign that it can be opened.
- A node with `inside` takes the place of an ordinary node in the layout of its level, sized by 3.7 for its own `label` and `sublabel`. Its inner flow, or the picture of the template it holds, is laid out on its own at full size, then scaled down as one piece to fit inside that place. Opening and closing move nothing.
- **What is drawn while a node is open.** Only the innermost open node is drawn: a frame that hugs its inner flow, or the picture of the template it holds, with its inner objects inside. The title of the frame is the path to it: the labels of the nodes that contain it, outermost first, then its own label. Each edge the node has on its own level is drawn as a stub: a short line at the frame, on the side that edge comes from or goes to, with the edge's label and the label of the node at its other end, at the size of the other text in the frame. A stub is the edge it stands for: its mark and status are the edge's, and selecting it selects that edge. Everything else in the scene, the other panel of a composition included, is not drawn while the node is open and counts as not visible for 3.6; lasting fields may still change it.
- **Camera.** While a node is open, `"camera": "all"` fits the frame of the innermost open node with its stubs instead of the whole scene, so the inner flow is drawn near full size whatever its shape. A step that changes `open` and does not set `camera` itself sets the camera to `"all"`. A step changes `open` when its value differs from that of the step before.
- **The viewer** can open a node with a double-click on it, and go back one level with a double-click on empty space or with the back control, which sits left of the frame's title bar, outside the frame and its signs. This is the viewer's own view, like pan and zoom: it is not part of the step state, the next `setStep` discards it, and it fires `interact` with kind `open`. Opening a node in the view also moves the view's camera to fit that node. Going back fits the next outer node that is open in the view, or returns to the step's camera when none is left. Both moves take 400 ms of real time.

**Objects with `inside`.** A template may let an object of its own hold another template in `inside` and open, a line included (3.10 point 3): a node or an edge of `graph-walk` does (`visuals/spec/composition.md` section 22). Where section 3, this section and sections 10 to 12 speak of a node with `inside`, of opening a node, of the open node or of its stubs, they mean any object with `inside`, opened by the template's `open` field. The rules of this section hold for it as they stand, except how it is drawn closed and open, its place in the layout, how the `open` action turns it into its frame, and what stubs it has, which its template says (3.10 point 3): an open edge of `graph-walk` stands between its two end nodes, drawn as end stubs on the two sides of its frame (`visuals/spec/graph-walk.md` section 5.6).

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

**Message**: common fields with `label` required, plus `from`, `to` (participant ids; equal ids mean a call to itself, drawn as a loop on the lifeline) and `style`: `"sync"` (default), `"async"`, `"reply"`. Drawn as rows in array order. `hidden` on a message is a validation error. A message may not have the id `start` or `end`.

**Step field `at`** (lasting): `"start"`, `"end"` or a message id. It is a cursor. Messages up to and including the cursor are drawn, later ones are not. Initial value: `"start"` (no messages). `"end"` shows all. The messages that the cursor passes at this step compared with the previous step are drawn in one after another. The cursor may move back: messages past it disappear without animation.

A `callout` or a `pulse` on a message that the cursor passes at that step waits for that message: it starts when the message's `message` action ends, and with reduced motion at T0 with the message; `retime` treats it as a waiting change (section 11). A `set` or a `mark` on such a message waits the same way.

A camera on a participant fits its header; its lifeline may run past the edge of the picture. A camera that names two or more participants also fits every message between two of them, at its place in the layout, whether the cursor has reached it or not, so the region never depends on the step.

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

**Stage**: common fields plus `sublabel` and `lane`. Stages run in array order. A stage may not have the id `start` or `end`. A pipeline does not branch: a branching process belongs in a flow. Each stage after the first has an arrow from the stage before it. The arrows belong to the picture and are not objects: steps cannot name them, and an arrow is dimmed unless both its stages are bright.

**Lane**: a labelled band that holds its stages, for "who does it" or "where it runs". If `lanes` is present, every stage must name a lane. A lane is drawn as one frame wherever a placement that passes the size budget allows it, also when the item comes back to it after stages of another lane; it is drawn in parts only otherwise (section 13).

**Step field `at`** (lasting): `"start"`, `"end"` or a stage id. Stages before the cursor get the status `ok`, the stage at the cursor gets `active`, later ones stay `idle`. Initial value: `"start"`.

The item token sits on the cursor stage. At `"start"` it waits before the first stage, and at `"end"` every stage is `ok` and the token sits after the last stage, each in the reading direction of its row; when the stages continue in a next row, that row reads the other way. Without `item` the token is drawn without a label.

When the token passes several stages in one move, the status the cursor derives for each stage changes while the token reaches that stage; a stage the token leaves changes from the start of the move. A `set`, a `mark` or a `pulse` on the stage where the token's move ends waits for the move, as a waiting change waits for a packet (3.10 point 7); a `set` of another key on a stage the token passes does not take that stage's derived status away from the token. When the cursor moves back, the token does not travel: it fades out at its old place during the first half of the `token` action and fades in at the new place during the second half; with reduced motion both fades run together in 200 ms.

A status given through `set` wins over the derived one and stays until a later `set` changes it or returns it with `null`. Use it for a failed or skipped stage: `"error"`, `"off"`.

**Size at `"all"`.** For the size budget of 3.9 the pipeline is estimated as the flow is, from the layout this build draws for 16:9 with the estimating measure, the token's places included: before the first stage, and after the last when a step names `"end"`. The estimate is a safe bound: a scene that passes the budget by it is drawn with every label at 11 px or more in a picture of 1280 by 720, so where the measure is uncertain it errs to the larger picture.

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

**Table**: common fields plus `columns` and `rows`. A table has at least one column in its definition. **Column**: `id`, `label`, optional `sublabel` (type or constraint, drawn under the header), optional `align`: `"left"` (default) or `"right"`, optional `note`, `ref`, `data`, `change`. **Row**: `id`, `cells`, optional `note`, `ref`, `data`, `change`. Rows have no `label`.

Cell values are string, number, boolean or null. Numbers are drawn as 3.10 point 8 says, booleans as `true` and `false`. A `null` cell is drawn as an italic `null` in the middle tone (section 13). A missing cell is drawn empty.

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
- `addColumn` appends the column after the last column and gives the column the mark `added`. `fill` is optional: with it every row of the table, deleted ones included, gets that value in the new column; without it the new cells are missing.
- The row in `insert` and the column in `addColumn` take no `change` field: the operation sets the mark.
- `update` names at least one cell. It gives each cell it changes the mark `changed` and marks nothing else. During the step that updates it, the cell shows the old value struck through next to the new one; the struck old value leaves as a momentary field does (3.8). The old value is the cell's value at the end of the previous step; a cell that was missing shows no old value. A cell may be updated once per step, and a row inserted at a step may not be updated at the same step. A row may not be updated and deleted at the same step.
- `delete` and `removeColumn` keep the row or column in the picture with the mark `removed`. Any other mark on a deleted row or a removed column is a validation error. `"none"` on a deleted row or a removed column is an error too: they keep `removed`.
- **Which mark a cell is drawn with.** A cell in a deleted row or a removed column is drawn `removed`. Any other cell is drawn with its own mark if it has one, otherwise with its row's mark, otherwise with its column's mark. In the selection payload a cell's `state.mark` is the mark it is drawn with.
- Marks stay until `mark` sets them to `"none"`.
- Inserting an existing row id, updating or deleting a row that does not exist or is deleted, and naming a column that does not exist or is removed are validation errors.

**Layout.** Space for rows and columns that appear later is reserved from step −1, and the table frame grows into it. A column is as wide as its widest value over all steps, and an updated cell counts as its old and new values side by side.

**Size at `"all"`.** For the size budget of 3.9 the picture is estimated from the scene alone, in multiples of the label size, with the text constants of 3.9: Text(s) in the UI font, semibold for column labels, table titles and badges, and Mono(s) in the monospace font for sublabels and values; a glyph 1.1; a text line 1.3; a row 1.8; padding and gaps 1.2. A column is 1.2 wider than the widest of its label, Text(it) in semibold + 1.1 for the mark glyph; its sublabel, Mono(it); and every value it has at any step, Mono(the value as drawn), `null` counting four characters, where a cell at a step that updates it counts its old and its new value, Mono(both) + 1.2. Labels and sublabels count at their longest over all steps. A table is 2.4 wider than the wider of its title bar, Text(its label) in semibold + 1.1 for the mark glyph, + Text(its badge) in semibold + 1.2 when it has one at some step, and its rows, 0.6 for the mark bar + its columns, added ones included. It is 2.5 for its title bar + 2.5 for its header + 1.1 when a column has a sublabel at some step + 1.8 for every row, inserted ones included, + 1.2 tall. In a scene of the table template the tables stand side by side or one below the other, 2.4 apart either way, whichever lets the picture be drawn larger in 1280 by 720, and side by side when the two differ by less than a hundredth; with three tables the layout may also put two side by side above or below the third, 2.4 apart, and the estimate counts that arrangement in the same way. The estimate is that of the arrangement the layout takes. The picture is 6.2 wider and 6.0 taller than the tables are, for the 36 px the runtime leaves on each side of a picture of 1280 by 720, + the step title: 0 when no step has a `title`, 2.9 when the longest has at most 60 characters, 4.5 otherwise. The layout draws no table, and no picture, larger than this estimate, in label sizes, and gives every value the room the estimate counts, so nothing is cut.

## 9. Deck

```jsonc
{ "version": 1, "title": "Order emails", "scenes": [ /* scenes with unique ids */ ] }
```

An input that has `scenes` is a deck. Scenes inside a deck must have an `id` and may leave out `version`. Steps of a deck are numbered through: all steps of the first scene, then the second, and so on. Step −1 of a deck is step −1 of its first scene. Moving to a step in another scene cross-fades the picture when the step animates, and replaces it at once otherwise. Chapters do not continue from one scene into the next.

## 10. Selection

The selection is a set of ids in the current scene.

**Gestures.**

- Click selects one object. Shift-click adds to or removes from the selection. A click on empty space or Escape clears it.
- A double-click on a node that has `inside` selects the node as a click does and opens it (section 5). Its first click fires `interact` with kind `select` when it happens, and `onSelect` is called for that click; the double-click then fires `interact` once more, with kind `open`. Nothing waits to see whether a click becomes a double-click.
- A double-click on empty space, while a node is open, is one gesture: it goes back one level and keeps the selection, apart from the ids that stop being drawn. With no node open, a double-click on empty space is two clicks. While a node is open, its frame is hit by its title bar and its outline only; the space inside it between the inner objects is empty space.
- A drag on empty space pans. Wheel and pinch zoom around the pointer. The wheel zooms only while the picture has keyboard focus, which a click or a tap in it gives, or with Ctrl or ⌘ held; otherwise it scrolls the page. On touch, one finger pans only after the picture was tapped; until then it scrolls the page.
- Enter or Space on a focused node with `inside` that is already the only selected object opens it; Backspace goes back one level.
- A shift-drag on empty space draws a selection rectangle.
- Tab and Shift-Tab move keyboard focus through the visible objects in this order: groups, nodes, edges, level by level from the top (flow); participants, then drawn messages (sequence); lanes, then stages (pipeline); for each table, the table, its columns, then its rows (table). In a composition, the first panel, then the second, each in its template's order; the inside of another template, while its node is open, counts as the level inside that node. Cells are not Tab stops. Enter or Space acts like a click on the focused object, and Shift with Enter or Space like a shift-click. The picture does not use arrow keys.
- Resting the pointer on an object for 400 ms shows its `note`.
- Objects that are not visible cannot be selected. Dimmed objects can. During a transition, objects that are not visible at the target step cannot be selected.

**The view.** What is drawn is the state of the step plus the viewer's view: pan, zoom, and the nodes the viewer opened or closed. Selection, `select`, `point`, `fit`, Tab and hover use what is drawn. An inner object of a node opened in the view counts as visible, and one of a node closed in the view counts as hidden. While a node is open in the view, the other panel of a composition counts as hidden. `openPath` and the relations follow the view, so a relation is listed when its target is drawn; everything else in the payload follows the state of the step. When the view opens or closes a node, ids that stop being drawn are dropped from the selection, and `select` fires if the payload changed. `point(ids)` on an inner object of a closed node opens the path to it in the view, and `clearPoint()` closes it again. Pointing never changes the selection: what `point` opens in the view is not used for dropping ids, `select` does not fire because of it, and `clearPoint` closes it again and returns the camera to where the step and the viewer had it. The sentences of `text` that say how the picture shows the object, opened or as a stub, follow the view, as `openPath` does.

**When the payload is emitted.** On every step change, after the `step` event and before `setStep` returns, the library drops ids that are not visible at the new step, clears the selection when the new step is in another scene, and fires `select` if the payload differs from the last one emitted. The payload always describes the state of step N as 3.3 defines it, never a frame of the transition: a waiting change is already in it, and the payload does not change while the step animates or its packets repeat. `getSelection()` returns the new step's payload as soon as `setStep` returns. An empty selection is reported as `null`.

**Payload.** This is what the agent receives together with the viewer's question.

```jsonc
{
  "sceneId": "checkout-order",
  "sceneTitle": "Checkout: how an order is saved",
  "template": "flow",
  "illustrative": true,            // only in a scene with "illustrative": true (section 4); absent otherwise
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
- in a scene that uses several templates, every item: `template`, the template of the object; and in a composition `panel`, the id of the object's panel, where an object inside a node is in the panel of that node.

`label` of an object that has none: an edge is `"<from label> → <to label>"`, a row is `"<table label> row <n>"` and a cell is `"<table label> row <n>, <column label>"`, where n is the row's position counted from 1.

`state.packets` lists the packets of this step that travel along this edge or through this node. `state.callouts` lists the texts of the callouts pinned to the object at this step.

**Relations.** A relation reads "the selected item <role> the target". Only objects that are drawn are listed (see "The view").

| Selected | Roles |
|---|---|
| node, participant | `sends-to`, `receives-from`, with `via` set to the edge or message id and `viaLabel` to its label |
| edge, message | `from`, `to` |
| node | `inside` its group, and `inside` the node that holds it |
| node or other object with `inside`, while open | `contains` its inner nodes, or the outer objects of the template it holds, such as its tables or panes |
| stage | `after`, `before` for its neighbouring stages, `inside` its lane |
| group, lane | `contains` its nodes or stages |
| table | `contains` its columns and rows, not its cells |
| row | `row-of` its table |
| column | `column-of` its table |
| cell | `cell-of`, listed twice: once for its row, once for its column |
| table, pane or other outer object of an inside | `inside` the object that holds it |
| an end of a tie of this step | `tied-to` the other end |

**Text.** `text` holds the same information as plain sentences, ready to be placed into a prompt. Step numbers in it count from 1 and count within the scene; a deck adds "scene 2 of 3". At step −1 the first sentence says "before the first step" instead of "at step n of m" and names no chapter. In a composition the first sentence names the templates of the panels in panel order, as in "(flow beside code)"; each tie of the step adds a line to the items of its ends (`visuals/spec/composition.md` section 12). In a scene with `illustrative`, one sentence follows the first: `This picture is marked as an example: its names and numbers show how it works and were not measured.` Example:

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
import { createViz, mount, validateScene, validateVisual, listSteps, VizValidationError } from "./visuals.js";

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
- An animated `setStep(n)` plays the actions of step `n` starting from the state of step `n − 1` as 3.8 defines it for the first step of a scene. If something else is on screen, that state is drawn first, at once.
- It returns `Promise<{ completed: boolean }>`, which resolves and never rejects. With animation it resolves at the end of the step's run. Repeats do not count. Without animation it resolves on the next frame after drawing.
- If another `setStep` or a `seek` arrives first, the promise resolves with `completed: false`.
- Every `setStep`, including `setStep(viz.step)`, clears pointing and discards the viewer's pan, zoom, opened nodes and any `fit`. On a change of step this happens at once, so the frame at 0 uses the camera of the state it starts from. `setStep(viz.step)` moves the camera from the view back to the step's value over 400 ms of real time.
- `setStep(viz.step)` does nothing else. It does not fire `step`, does not restart or cut short a running animation, and resolves at once with `completed: true`.
- The `step` event does not fire for the initial step given to `createViz`.

**The library's clock** moves the actions of the current step, its repeats, the loops of 3.8 and the cross-fade between scenes, and nothing else. Viewer gestures, hover, selection marks, `point`, `clearPoint`, `fit` and the camera reset of `setStep` run in real time and are not affected by `pause`, `seek` or `setRate`.

- `pause()` and `seek()` stop the clock and set `paused` to `true`. `resume()`, and a `setStep()`, `next()` or `prev()` that changes the step, start it and set `paused` to `false`. `setStep(viz.step)`, and `next()` or `prev()` at an end, leave the clock and `paused` as they are. `paused` is `false` after `createViz`.
- While the clock is stopped, the promise of an animated `setStep` stays pending. It resolves when the run ends on the clock, or with `completed: false` as defined above.
- `setRate(rate)` takes a finite number from 0.1 to 10 and throws `RangeError` otherwise. The rate lasts until the next `setRate`. At rate r the run of a step takes `minMs / r` real milliseconds.

**`viz.seek(n, ms)`** is for a core that owns the clock. It draws the picture of step `n` at `ms` milliseconds after the start of that step, exactly as 3.8 defines, and stops the library's clock, so nothing moves until the next `seek`, `resume` or `setStep`. `ms` is a finite number of at least 0, otherwise `seek` throws `RangeError` and changes nothing; past the run it continues into the pause and the repeats. `n` follows the range rule of `setStep`; for step −1 `ms` is ignored. When `n` differs from `viz.step`, `seek` does what a step change does: `viz.step`, the `step` event, the selection rules of section 10, clearing of pointing and of the viewer's view. It returns nothing. `resume()` after a `seek` continues on the library's clock from that moment. `seek` on the current step keeps the viewer's view and the pointing. After the viewer has panned or zoomed, or `fit` or `point` with zoom has moved the camera, the `camera` action no longer moves it until the next step change.

**`viz.retime(n, times)`** moves actions of step `n`. `times` maps an action id to its new start in milliseconds, a finite number of at least 0, or to `null` to return it to the default schedule. A moved action starts exactly there. Every other action keeps its start from the default schedule, even when that start was computed from the moved one (T0, T1, the next packet group). The exception is a waiting change, which keeps following its packet unless it is moved itself; so does an action that waits across a tie of a composition, and a tie that is not moved itself follows the actions that bring its ends in when they follow a packet (`visuals/spec/composition.md` section 11.6). Durations do not change. `n` must satisfy `0 ≤ n < viz.steps.length`. An unknown action id, a bad start or a bad `n` throws `RangeError` and changes nothing. `viz.steps[n].actions` and `minMs` reflect the result at once. Retiming the current step takes effect at its next `seek`, or the next time the step is entered; `setStep(viz.step)` does not apply it. `listSteps` has no retiming: it returns the default schedule.

**Events**

| Event | Payload | When |
|---|---|---|
| `select` | selection payload or `null` | The payload changed, see section 10 |
| `step` | `{ index, sceneId, step }` | A step became current |
| `interact` | `{ kind: "select" \| "pan" \| "zoom" \| "open" }` | The viewer touched the picture: a click, shift-click, rectangle, keyboard selection, Escape, pan, zoom, opening or leaving a node. It fires when the gesture happens, at most once per gesture; a double-click on a node with `inside` counts as a click and then an opening (section 10). The core uses it to pause the show. Not fired for calls made from code, and not fired for hover |
| `error` | `Error` | Something failed after creation |

**Validation**

```ts
validateScene(input): { ok: true, value: Scene | Deck, warnings: Issue[] }
                    | { ok: false, issues: Issue[], warnings: Issue[] }

type Issue = { path: string; message: string; hint?: string };
// { path: "steps[3].send[0].path[1]", message: "No node with id \"dbb\".", hint: "Did you mean \"db\"?" }

listSteps(sceneOrDeck): the same list as viz.steps, without a DOM. Throws VizValidationError on invalid input
```

`value` is normalised: defaults are filled in and every edge has its id. A scene whose template is defined by the contract but not drawn by this build passes `validateScene` with one warning on `template` and without a check of its content, and `createViz` draws a placeholder card for it; so does a scene in which a panel of a composition or the inside of a node has such a template, with the warning on that `template` and without a check of that content or of the steps. This is for tools that work ahead of the build. Every issue says where the problem is and, when it can, how to fix it. A model must be able to repair its scene from the issues alone.

## 12. Delivery to the core

The core loads two files, as `docs/PLAN.md` on `main` defines.

**`visuals/dist/visuals.js`** is one ES module for the browser. It needs no bundler and makes no network requests. Besides the API of section 11 it exports the function the core calls:

```ts
mount(container: HTMLElement, visual: Visual, options: MountOptions): Mounted

interface Visual { template: string; data: unknown; steps: unknown[] }
interface MountOptions { theme: "light" | "dark"; onSelect?: (element: SelectedElement) => void; fullLength?: boolean }
interface SelectedElement { id: string; label: string; type: string; text: string; payload: object }
interface Mounted { goTo(step: number, options: { animate: boolean }): void; destroy(): void; viz: Viz }
```

- A `Visual` is a scene split in three: `template` is the scene's `template`, `steps` are its steps, and `data` is every other field of the scene (`title`, `summary` and the template's content). `version` and `id` may be left out of `data`.
- `mount` shows step −1. It throws `VizValidationError` on an invalid visual.
- `goTo(step, { animate })` is `viz.setStep(step, { animate })` without the promise, with one difference that keeps the core's contract ("moves to the requested state in under a second"): with `animate: true` the run of the step plays at the rate `max(r, minMs / 900)`, where r is the rate set by `setRate`, so it ends within 900 ms, and the repeats after it play at rate r. A step that is not the next one first shows the step before it at once, as `setStep` does.
- `fullLength: true` in the options turns that difference off: `goTo` then plays the full schedule, and the core should place the next `show` beat no sooner than `mounted.viz.steps[n].minMs` after it, often 2 to 5 seconds. The core has said it mounts this way and seeks with `animate: false`.
- `goTo` throws `RangeError` for a step outside `-1 ≤ step < visual.steps.length`. The core checks its `show` beats against `visual.steps.length` during preparation.
- `onSelect` is called only after a gesture of the viewer that changes the selection and leaves it non-empty, that is, when `interact` fires with kind `select` or `open` and the selection has changed. It is called for what the viewer's own gesture did, at the step where it happened, never for a change that code or a step made in between. `element` describes the object the gesture added. For a rectangle it is the first added object in Tab order. For a shift-click that removed an object, and for any gesture that added nothing, it is the first object of the remaining selection in Tab order. `onSelect` is not called on step changes, on `select()` from code, or when the selection becomes empty; `mounted.viz.on("select", …)` reports all of these. `payload` is the full payload of section 10 and `text` is its `text`.
- `mounted.viz` is the full API of section 11 for the same picture.
- `visuals/dist/visuals.js` can also be imported in Node 22 without a DOM. `validateVisual`, `validateScene`, `listSteps` and `describeElement` run there.
- `describeElement(visual, id, step?)` returns the `SelectedElement` that `onSelect` gives when the viewer selects the object `id` at flat step `step`: the same `id`, `label`, `type`, `text` and `payload`, for every template the build draws. Without `step` it describes the object at the last step. It returns `null` when the visual has no object with that id, or when the viewer cannot select the object at that step, even by opening or closing nodes in the view. An object that the viewer reaches only by opening or closing nodes in the view is described as the viewer sees it then: an object inside a node that is closed at that step, after the path to it is opened, with that path in `openPath`; for an object that is drawn at that step, it describes the step's own view, without what the viewer opened; an object outside the node that is open at that step, the other panel of a composition included, after going back out as far as it needs, with the nodes still open in `openPath`. It throws `VizValidationError` for a visual that does not pass `validateVisual`. The core's server uses it to check the element a question carries against the stored visual, so it never has to know the object types of a template.
- `validateVisual(visual)` returns what `validateScene` returns for the scene the visual stands for, with issue paths written against the `Visual`: `data.nodes[2].group`, `steps[3].send[0].path[1]`. A field of the visual beside `template`, `data` and `steps` is an error, like every unknown field (section 4), and so is a deck inside `data`: one visual is one scene. The core runs it during preparation, together with the schema check, and hands the issues to the copy. A visual that passes it never makes `mount` throw. For the core a template that this build does not draw is an error: `validateVisual` reports it on `template`, or on `data.panels[i].template` or the `inside.template` of a node for a template that a composition or a node holds, with the list of templates the build draws, and `mount` throws.

**`visuals/catalog.json`** is an index: `{ "version": 1, "templates": [ { "name", "summary" } ] }`, one entry for every template. `summary` is one or two sentences, written for a language model, on when to use the template and when not to. **`visuals/catalog/<name>.json`** holds one template in the core's format: `name`, `summary`, `dataSchema`, `stepSchema`, `example` with `data` and `steps`, and stays small enough to put into a prompt. The core shows the copy the index first and gives it the file of each template it picked. `dataSchema` and `stepSchema` are JSON Schema emitted from the same source as the validator. The schemas cover structure; the cross-reference rules of 3.5 and 3.6 are checked by `validateScene`, whose issues the core can hand back to the model.

## 13. Visual language

The reviewer judges the result against this section.

- **Four colours.** Three neutral tones, from the paper to the ink, and one accent hue. Nothing else: no second hue for success, warning or error. Lighter and darker steps come from mixing these four, not from new colours. The default accent is a vivid pink.
- **One place for each fact.** Everything the accent cannot say is said by shape, line style, fill, weight and small glyphs, and each fact has its own place on the object, so any combination shows every fact:
  - the body outline carries the mark: ink when there is none; added, a solid accent outline; changed, a dashed accent outline; removed, a dashed outline in the middle tone with the label struck through. The mark glyph (plus, tilde, minus) sits on the bottom-left corner;
  - the status is a glyph on the top-left corner: active, a filled accent dot; busy, three dots that move only with full motion; ok, a tick; error, a cross on an ink disc; off, a slash. Error also fills the body with a hatch. Off draws the body without fill and its label in the middle tone. Idle has no glyph;
  - the badge is the pill on the top-right corner;
  - focus dims a whole object, signs included, to 72 % opacity, so that dimmed text keeps a contrast of about 3:1 in both themes. Once a step has settled, nothing else changes opacity; the fades of 3.8 change it only while they run;
  - selection is drawn outside the body: accent corner brackets and a solid accent ring 4 px out. Hover is a middle-tone ring in the same place when the object is not selected. Keyboard focus is a dotted ink ring 8 px out. The agent's pointing is an accent halo outside all of these, with a pointer glyph. Signs never cover a glyph or a badge of the object: where a ring or a halo meets one, the glyph or the badge is drawn whole above it. On a line the pointer glyph sits beside the midpoint, on the side away from the label, clear of the status glyph. The hover note and the agent's bubble are placed as callouts are: inside the picture, off the object they belong to, and over no text of what is drawn when there is room. A pulse is an ink ring that grows from the body and fades, once every 1.2 s;
  - silhouettes are drawn with a solid line, the external cloud included. Dashes on a body always mean a mark;
  - a ghost (3.11) is not a body and has places of its own: an outline of long dashes in the middle tone mixed 50 % into the paper, no fill, the word `otherwise` small in the middle tone above its label, then its label and sublabel in italics in the middle tone. It never takes the accent. It has no status, badge or mark, so its dashes are never read as a mark: a body marked removed has a dashed outline but an upright label struck through, and never the word `otherwise`. Selection, hover, keyboard focus and pointing are drawn outside its outline, as for a body; a pulse grows from its outline;
  - a `null` cell is an italic `null` in the middle tone;
  - the kind glyph sits left of the label, inside the body. The sign that a node can be opened sits on the bottom-right corner. On every frame with a title, whether an open node, a group, a lane, a table or a frame a template adds, the status glyph sits before the title, the mark glyph after it, and the badge at the right end of the title bar. The pipeline token sits just below the cursor stage, outside its body.
- **Tables.** A row's mark is a bar on the left edge of the row, in the mark's line style and colour, with the mark glyph in the bar. A column's mark is the same bar along the top of its header, in the mark's line style and colour; its mark glyph sits beside the column's label, after it, or before it in a column aligned to the right. Only a cell with a mark of its own draws an outline, inset 2 px inside the cell, with a small glyph in its bottom-left corner. A cell drawn with its row's or its column's mark draws nothing of its own, except that the value of a removed cell is struck through and in the middle tone. Selection, hover, keyboard focus and pointing on a row, a column or a cell are drawn inset, inside the object.
- **Edges and messages.** The line pattern carries the style only: sync solid, async dashed, data dotted; for messages, sync solid, async dashed with an open arrowhead, reply dotted. The mark colours the line: added in the accent; changed in the accent with a tilde at the label; removed in the middle tone with a minus and the label struck through. The status is a glyph at the midpoint: active, an accent chevron pointing along the edge plus a heavier line; error, a cross on an ink disc; off, a slash. The label sits beside the line at its midpoint. On a message that crosses the lifelines of participants it does not join, the midpoint for its label, its status glyph and its callout is the middle of one gap between two neighbouring lifelines that it crosses, chosen by the layout; no label or glyph of a message sits on a lifeline it does not join. The status glyph sits on the line at the midpoint, and the label moves aside to make room for it. The mark glyph sits just before the label; on a line with no label it sits on the line, a quarter of the way from `from`. Selection on a line is an accent halo along it with a short bracket across each end. Hover is a middle-tone halo in the same place. Keyboard focus is an ink halo twice as wide. The agent's pointing is an accent halo outside these, with the pointer glyph at the midpoint. A pulse is an ink halo that grows from the line and fades, as for a body. A callout on a line sits at its label, or at its midpoint when it has none.
- **Packets** are small labelled shapes that follow the edge line and ease in and out. A packet is plainly visible for its whole flight: it is seen to leave its first node and to arrive at its last, and it is never hidden or faded because of what lies under or near it. The layout gives every hop of a packet's path room for this: the part of the line between the two outlines is longer than the packet by at least three label sizes, so the packet is seen whole on every hop and is seen to travel along it. A packet with its halo never covers the label of the edge it rides, nor the name of the node it reaches: that label sits clear of the packet's band. What it passes over stays legible around it. Request is a filled accent capsule; response is an outlined accent capsule; event is a filled accent diamond; data is an outlined ink capsule; error is an ink-filled capsule with a cross. With reduced motion they are drawn still, as 3.8 defines.
- **Lines under text.** A line under text is drawn below every body, text, glyph, badge, packet and mark bar, and a text it passes under keeps a halo of the paper tone, so no such line covers or cuts a text. Ties are lines under text. A template may draw its connectors, guide lines and carries as lines under text, and says which of its lines are (3.10, last paragraph).
- **Ties** (`visuals/spec/composition.md`) are lines under text in the middle tone with a filled ink dot at each end, just outside the outline of the object, and no arrowhead, from an object of one panel of a composition to an object of the other. They are drawn above lines and the fills of frames, so they never cover text, and they are never dimmed. Their dots are never hidden, and a tie runs under no object that its step names.
- **The example chip.** A scene with `illustrative` (section 4) draws one chip with the word `example` at the top-right corner of the picture, in the band where the step title is drawn: a pill outlined in the middle tone, its text in the middle tone, at the size of a badge. The chip belongs to the frame of the picture, as the step title does: the camera neither moves nor scales it, focus never dims it, and it is drawn at every step, step −1 included, without an action, and while an object is open. It is not an object: it cannot be selected or pointed at and is not a Tab stop. The step title ends at least one label size left of the chip, and wraps where it must, so neither covers the other; the chip lies on clear ground as the step title does.
- **States stay distinct in combination.** A selected object that is dimmed, marked as changed and has status error still shows all four facts.
- **Calm by default, motion with meaning.** Nothing moves unless a step says so. A change caused by a packet appears when the packet arrives, as 3.8 defines.
- **The camera directs attention.** Camera moves are smooth and never end with a named object cut by the edge of the picture.
- **One family.** All templates share type, spacing, corner radius, line weight and the look of marks, statuses, focus and selection.
- **Kinds are recognisable without reading.** Six silhouettes, plus a small glyph for the exact kind: a box (service, function, worker, agent, client, generic), a cylinder (database, cache, storage), a pipe (queue), a person (user), a cloud (external), a page (file).
- **Readable at a glance.** A scene that passes the size budget of 3.9, shown at `"all"` in a picture of 1280 by 720, draws every label, whether of a node, a line or a frame, every packet label and every callout at 11 px or more, and sublabels and badges at 10 px or more. The layout uses the height of the picture as well as its width: a chain too long for one row continues in the next, inside a group as well. It is compact enough that a flow of up to 12 nodes and 16 edges with labels of up to 16 characters passes the budget in either direction, with or without groups. Above the budget the steps' cameras keep the text they show readable.
- **Lines are short, and a group is one frame.** The reader follows a line with the eye, so the placement keeps lines short and crossings few. Two lines never lie on each other: where several leave one object the same way, each runs in a lane of its own, in an order in which they do not cross, in a container of any shape. When a chain continues in the next row or column, the line that joins the two parts is short: it does not run back across the picture. A line runs the length of the picture only when no placement of the same objects that passes the size budget avoids it. A group is drawn as one frame wherever such a placement allows it, and in parts only otherwise. To keep the frame whole and the text large, the members of a group are placed in two dimensions inside the frame: a group may take several rows or columns of its own, and a chain inside it folds there. Large text is not bought with long lines: between two placements that both pass the size budget, the one whose lines are easier to follow is the better one, unless its text is much smaller, which means more than a fifth smaller. The picture is often shown in less room than 1280 by 720, so the size of the text counts well above the lower bound.
- **Text is never cut, never overlaps.** Labels wrap or the object is sized for them (3.7). The step title lies on clear ground: at the end of every step, in a container of any size, no text of the picture is under it. Edge labels do not sit on nodes. Callouts do not cover the object they point at, lie wholly inside the picture, and their leaders cross no text.
- **Timing** is defined in 3.8.
- **Themes**: light and dark, both designed from the same four colours, neither an inversion of the other. The library declares its `--rv-*` CSS variables on its own root element, `.rv-root[data-theme]`, and sets nothing on the document root. The core restyles with a selector on that element, the accent included.
- **Fonts**: system UI font for text, system monospace for code-like sublabels and table cells.
- **Reduced motion**: as 3.8 defines.

## 14. Not in this version

Nested groups, edges and packets that cross levels of drill-down, templates other than flow, code, table, anatomy and formula inside an object, branching pipelines, loop and alternative frames in a sequence, a "wait" message style, timing written inside the scene, free drawing, 3D, editing a scene from the picture, a hover event.

Templates defined outside this file, each in `visuals/spec/<name>.md`: `states`, `timeline` (with its extension of carried state, section 15 of that file), `schema`, `chart`, `code`, `tree`, `buckets`, `layout`, `checklist` (with its extension of a status board, section 15 of that file), `graph-walk`, `anatomy`, `range`, `threshold-rails`, `formula`, `ruler`, `branch-map`; and `composition`, in `visuals/spec/composition.md`, which puts two of them side by side and lets a flow node, or a node or an edge of a graph-walk, hold code, a table, an anatomy or a formula, with what it leaves for later.
