# Review: recapp-viz stage 0, round 1

Reviewer: independent, no access to the author's reasoning. Read: `viz/PLAN.md` sections 1 to 5, `viz/SPEC.md` v0.1, the five scenes in `viz/examples/`.

Method. I wrote a checker for my reading of the spec and ran it on every field of every example: unknown fields, id pattern and uniqueness, derived edge ids, references, visibility at each step, packet path adjacency and visibility, sequence and pipeline cursors, table `apply` operations, text limits. **All five examples pass every rule the spec states.** The problems are in rules the spec does not state, and in several places an example works only under one of two readings (named in the finding). Trial scene: `reviews/viz-stage-0-trial-scene.json`, which passes the same check.

Totals: 6 BLOCKING, 24 SHOULD, 9 NIT. Step indexes below are 0-based, as in `steps[2]`.

## Findings

### 1. BLOCKING: `setStep` concurrency, promise and range are undefined (§11)

Where: §11, rows `viz.setStep`, `viz.step`, event `step`.

Quote: "Returns a promise that resolves when the entry animation has ended. A new call cancels the animation of the previous one."

Readings:
- When a call is cancelled, its promise (a) never settles, (b) rejects with an abort error, or (c) resolves at once. A platform that awaits it hangs under (a) and crashes on an unhandled rejection under (b).
- "Entry animation has ended" means (a) after the transitions only, or (b) after the first full run of packets and sequence messages. Packets loop forever, so a third builder may never resolve it.

Also not stated:
- whether `viz.step` changes when `setStep` is called or when the animation ends;
- what a cancelled animation leaves on screen: does it snap to its end state, or does the next step start from the half-drawn frame;
- what happens when `n` is out of range or not an integer;
- whether `setStep(viz.step)` replays anything or fires `step`;
- whether `step` fires for the initial step.

The platform agent is building against this tonight.

Fix: replace the row and add a paragraph:

> `viz.setStep(n, opts?)`: show flat step `n`, an integer with `0 ≤ n < viz.steps.length`. Otherwise it throws `RangeError` and changes nothing. `viz.step` becomes `n` and the `step` event fires synchronously, before `setStep` returns. `opts.animate` defaults to `true` when `n` is the previous `viz.step` plus 1, otherwise `false`. It returns `Promise<{ completed: boolean }>`, which resolves and never rejects. With animation it resolves when all transitions and the first run of this step's packets and new messages are over; repeats do not count. With `animate: false` it resolves on the next frame after drawing. If another `setStep` arrives first, the running animation jumps to its end state, its promise resolves with `completed: false`, and the new step starts from that end state. `setStep(viz.step)` only clears pointing and resolves with `completed: true`. `step` does not fire for the initial step given to `createViz`.

### 2. BLOCKING: selection across step and scene changes is undefined, so the payload goes stale (§10, §11)

Quote: "When the selection changes the library emits the payload below."

Problems:
- The payload carries `step`, `say` and `state` (status, badge, mark, dimmed). All of these change on `setStep` while the selected ids stay the same. Read literally, `select` does not fire then, so a platform that keeps the last payload sends the agent the wrong step, narration and state.
- Also undefined:
  - what happens to a selected object that the new step hides, or a sequence message the cursor un-draws;
  - whether a selection survives a move to another scene of a deck;
  - whether `select(ids)` from code fires `select`;
  - whether the viewer can select an object that is fading out during a transition.

Fix: add to §10:

> The selection is a set of ids in the current scene. On every step change the library drops ids that are not visible at the new step, and clears the selection when the new step is in another scene. Whenever the payload would differ from the last one emitted, `select` fires with the new payload, after the `step` event. That covers a changed selection, and a step change while something is selected. `select(ids)` and `clearSelection()` from code also fire `select`, but not `interact`. During a transition, objects hidden at the target step cannot be selected. The platform should read `getSelection()` at the moment it sends a question.

### 3. BLOCKING: what a step may reference at that step is not defined (§3.4, §5, §6, §8)

What: only two such cases are named as errors: showing an edge with a hidden end, and hidden objects on a packet path. The spec does not say whether `focus`, `pulse`, `callout`, `camera`, `set` or `mark` may name any of these:
- a hidden object;
- a sequence message after the cursor;
- a row not yet inserted, or a deleted row;
- a cell of a column added in a later step, or a cell in a deleted row.

One validator rejects these, one ignores them, one draws them, and a model cannot learn which. The examples depend on an answer:
- `table-order-status.json` `steps[3]` marks `orders#r1.status`, a cell that only exists after the `addColumn` in `steps[1]`;
- `sequence-login.json` `steps[1]` puts a callout on message `pair` in the same step that moves the cursor to it.

Fix: add §3.6 "References in steps":

> An id in a step must name an object that exists at that step, or validation fails. Rows exist from their `insert` on; columns and their cells from their `addColumn` on. `show`, `hide`, `set` and `mark` may name objects that are hidden at that step, to prepare them. `focus`, `pulse`, `callout`, `camera` and `send` may name only objects that are visible once the step's lasting fields are applied. A sequence message after the cursor counts as hidden; a deleted row counts as visible. Naming an object that is not visible is a validation error, and its hint says at which step the object becomes visible.

### 4. BLOCKING: visibility rules are incomplete and have two readings (§3.4)

Quote: "Hiding a node also hides its edges. Showing an edge whose end is hidden is a validation error."

Readings:
- (a) Visibility is derived: an edge is drawn when it is not hidden itself and both ends are drawn. Showing the node again brings the edge back.
- (b) Hiding a node writes `hidden` onto its edges, so they stay hidden after the node comes back.

Under (a), an edge without `hidden` whose end node starts hidden appears together with that node. Under (b) it has to be shown on its own.

Also missing:
- what hiding a group does to its nodes, and what showing a node inside a hidden group does;
- the same question for lanes and stages, tables and their rows, columns and cells, and participants and their messages;
- when the edge check runs, before or after the same step's `show` list. `flow-two-databases.json` `steps[2]` shows `replica` and `primary->replica` together and is valid only if the check runs after.

Fix: replace the paragraph:

> Visibility is derived at each step. An object is drawn when it is not hidden itself and its container is drawn. Containers are: a node's group, a stage's lane, a table for its rows and columns, a row or column for its cells. An edge is drawn when it is not hidden itself and both end nodes are drawn. A message is drawn when both its participants are drawn and the cursor has reached it. Hiding a container or an end node never changes the `hidden` value of what is inside it or attached to it; showing the container again brings those back. The checks run after all lasting fields of the step are applied: a step must not `show` an object whose container or end is hidden at that step.

### 5. BLOCKING: which `set` keys and step fields apply to which objects is undefined (§3.4)

Quote: "Patch keys: `status`, `badge`, `label`, `sublabel`."

Open questions:
- `status` on an edge, group, lane, table, row, cell or message?
- `sublabel` on participants, edges or groups, which have no sublabel?
- `label` on a row or a cell, which have no label?
- `badge` on an edge?
- Where does a callout attach on an edge or a column, and what does focusing a cell look like?

One builder raises an error, one ignores the key, one invents a look. A model will write `"set": { "api->db": { "status": "active" } }` to light up a path; I wanted to in the trial scene.

Fix: add a table to §3.4. The exact matrix is the orchestrator's choice; what matters is that one exists.

> | Object | `status` | `badge` | `label` | `sublabel` | `focus`, `pulse`, `callout`, `camera` |
> |---|---|---|---|---|---|
> | node, stage | yes | yes | yes | yes | yes |
> | participant | yes | yes | yes | no | yes |
> | edge, message | only `active`, `error`, `off`, drawn as line colour | no | yes | no | yes; a callout sits at the label or at the midpoint |
> | group, lane, table | no | yes | yes | no | yes |
> | column | no | no | yes | no | yes |
> | row, cell | no | no | no | no | yes |
>
> Any other combination is a validation error, and its hint lists what the object accepts.

### 6. BLOCKING: "a packet leaves before the receiver reacts" has no rule behind it (§12, §3.3, §5)

Quotes:
- §12: "Each animation shows a cause: a packet leaves before the receiver reacts."
- §5: "Packets of one step start one after another in array order."

What: the stage 1 reviewer judges against §12, but nothing says which of a step's changes wait for a packet. Readings:
- (a) All lasting changes animate at step start and the packets fly afterwards. Then `flow-order-emails.json` `steps[2]` shows Postgres' "+1 row" before the order arrives, and `steps[5]` turns the email service red before the retry reaches it. This breaks §12.
- (b) Changes to a packet's destination wait until it arrives. Then it is unspecified which packet counts, whether only its first run counts, and what happens when several packets end at the same node.

"Start one after another" can also mean either of:
- each packet leaves when the previous one arrives;
- the packets start staggered.

And the pause before a repeat has no length.

Fix, in §5:

> Packets of one step fly one at a time in array order: each leaves when the previous one arrives, and moves along its whole path without stopping. After the last one arrives there is a 1.5 s pause, then the sequence repeats for as long as the step is shown. Repeats change nothing on the board.

In §3.3:

> Timing of a step's changes: `set`, `mark` and `pulse` on the last node of a packet's path are applied when that packet first arrives there. If several packets end at the same node, the first one counts. Every other change is applied at step start. With `animate: false` or reduced motion, everything is applied at once.

In §12 Timing: "...ends within 1.6 seconds, not counting changes that wait for a packet. A sequence message takes 0.5 s to draw; several are drawn one after another."

Cheaper alternative: delete the causality sentence from §12 and apply everything at step start.

### 7. SHOULD: a patch cannot be undone, so pipeline status overrides are permanent (§3.4, §7)

Quotes:
- §3.4: "`badge: null` removes the badge"
- §7: "A status given through `set` wins over the status derived from `at` and stays until `set` changes it again."

What: once a stage gets `status: "error"`, every later `at` is ignored for that stage, for good. `set` can only pin another fixed status; it cannot return the stage to its derived one. `label` and `sublabel` can only be undone by repeating the original text. A rollback or retry story cannot be told on a pipeline.

Fix:

> Any patch key set to `null` returns to its value from the object definition. For `status` that is `idle`, or on a pipeline the status derived from `at`.

### 8. SHOULD: `part` and `title` in `viz.steps` have two readings (§11, §3.4)

Quote: "Flat list `{ index, sceneId, step, part, title, say }`."

Readings:
- `part` is (a) the raw field, present only on the step that starts a chapter, or (b) the chapter the step belongs to, inherited from earlier steps.
- `title` is (a) the step's caption or (b) the scene's title.

Also unstated: whether a chapter continues into the next scene of a deck, and whether `part` is drawn on the board. In the trial scene I could not tell whether a step that has both `part` and `title` would show two captions.

Fix:

> `part`: the title of the chapter this step belongs to, inherited from the last step with `part` in the same scene, or `null` before the first one. `chapterStart`: `true` on the step that has `part`. `title`: the step's caption, or `null`. `sceneTitle`: the scene's title. Chapters do not cross scenes. `part` is not drawn on the board; the platform shows it.

### 9. SHOULD: `focus` leaves edges, containers and packets undefined (§3.4)

Quotes: "These objects stay bright, all others dim." / "Focusing a group focuses everything inside it."

Readings:
- (a) Only listed ids stay bright, so an edge between two focused nodes dims unless it is listed. The examples list edges every time.
- (b) Edges between two focused nodes stay bright too.

Also undefined:
- whether the frame of a focused node's group dims;
- whether the table frame and header of a focused row or column dim;
- whether the lane of a focused stage dims;
- whether a packet on a dimmed edge is dimmed.

Fix:

> An object is bright when it is listed, when it is inside a listed container (group, lane, table, row, column), or when it is an edge or message whose two ends are both listed. A container with a listed part keeps its frame and label bright, but its other parts dim. Packets are never dimmed.

Choosing (b) saves the model from listing edges. In the trial scene every `focus` needed two or three edge ids.

### 10. SHOULD: which edge a packet takes when two edges join the same pair (§5)

Quote: "Each neighbouring pair must be joined by an edge, in either direction."

What: §5 allows both `a->b` and `b->a`, and also two `a->b` edges with explicit ids. In both cases the packet's route is ambiguous. It is also undefined whether a path may come back to a node, as in `[a, b, a]`.

Fix:

> If several edges join a pair, the packet takes the first edge in `edges` order that points in the direction of travel, otherwise the first edge. A path may visit a node more than once, but the same node may not appear twice in a row.

### 11. SHOULD: `camera` is unclear about hidden objects, viewer pan and precedence (§3.4, §11)

Quote: "Zoom to fit these objects. `"all"` fits the whole scene. Initial value: `"all"`."

Readings: "the whole scene" means (a) every object, hidden ones included, which keeps the framing stable and matches PLAN's "objects do not jump", or (b) only the visible ones, so the zoom changes whenever something appears.

Also unstated:
- whether `setStep` discards the viewer's pan and zoom and any `viz.fit`;
- whether `clearPoint` undoes `point(..., { zoom })`;
- whether camera moves animate.

Fix:

> `"all"` fits every object of the scene, including those hidden at this step. Every `setStep` moves the camera to the step's value, animated when the step animates, and discards the viewer's pan and zoom, `fit`, and the pointing zoom. `fit` and `point(..., { zoom: true })` hold the camera until the next `setStep`. `clearPoint()` returns to the step's camera.

### 12. SHOULD: layout stability is in PLAN but not in SPEC, and the table board needs it most (§8)

Where: PLAN §4 says "The layout is computed once for the whole scene". The spec does not say it.

What: a builder or the platform reading only the spec does not know that hidden objects keep their space. For tables it is also undefined:
- where an inserted row goes (at the end? sorted?);
- where an added column goes;
- whether the table has its final size at step 0, with an empty gap where `status` will appear, or grows;
- how wide a cell must be to show "the old value struck through next to the new one".

Fix: add §3.7:

> Layout is computed once from all objects of the scene, hidden ones included. Hidden objects keep their place, and nothing else moves when they appear. Inserted rows are appended after the last row; added columns after the last column. Space for later rows and columns is reserved from step 0, and the table frame grows into it with a transition. A column is as wide as its widest value, and an updated cell counts as its old and new values side by side.

### 13. SHOULD: marks from `apply` are ambiguous, and the table example depends on one reading (§8)

Quote: "An inserted row and an added column get the mark `added`. An updated cell gets `changed` … A deleted row stays visible with the mark `removed`. Marks stay until `mark` sets them to `"none"`."

Readings: `addColumn` marks (a) the column, with its cells drawn as part of it, or (b) the column and every cell in it.

The example depends on (a): `table-order-status.json` `steps[3]` clears `orders.status`, `orders#r1.status` and `orders#r3.status`. Under (b), `orders#r2.status` keeps an `added` mark that the author never clears.

The same question applies to `insert` (the row only, or its cells too) and to whether `update` also marks the row. And `mark: { "orders#r1": "none" }` on a deleted row makes it look alive again.

Fix:

> `addColumn` marks the column. Its cells have no mark of their own and are drawn with the column's. `insert` marks the row the same way. `update` marks each changed cell `changed` and nothing else. A deleted row keeps its removed look until it is hidden; setting its mark to `"none"` is a validation error.

### 14. SHOULD: cell values (`null` versus missing, formatting, `fill`) (§8)

Quote: "Cell values are string, number, boolean or null. A missing cell is shown empty."

Readings: `null` is drawn (a) empty, like a missing cell, or (b) as `NULL`. In a migration explainer the two mean different things; see `paid-at` of `r2` in the example.

Also undefined:
- number formatting (`1000` or `1,000`);
- booleans (`true` or ✓);
- whether `fill` is optional, and what happens without it.

Fix:

> A `null` cell is drawn as a dimmed `null` in monospace; a missing cell is drawn empty. Numbers are drawn exactly as JSON writes them, booleans as `true` and `false`. `fill` is optional; without it the new cells are missing.

### 15. SHOULD: text limits are not marked hard or soft, some are missing, and `badge` is undefined (§3.2, §3.4, §3.5, §5, §8)

Quotes: "up to 60 characters" (title), "Text up to 90 characters" (callout), "up to 32 characters" (sublabel), "optional, up to 18 characters" (packet label), "One to three tables".

What: only the §3.5 table says what is an error, so a model cannot tell whether a 19-character packet label fails validation. I hit exactly this in the trial scene. `badge` has no length, look or position.

No limits at all for:
- badge, scene title, summary;
- callouts and packets per step;
- groups, lanes;
- scenes per deck.

Fix: give every text field and count a row in the §3.5 table, with a recommended and a hard value. For example:

| Field | Recommended | Hard |
|---|---|---|
| label | 28 | 60 |
| sublabel | 32 | 60 |
| badge | 12 | 24 |
| step title | 60 | 100 |
| callout | 90 | 160 |
| packet label | 18 | 32 |
| say | 320 | 600 |
| callouts per step | 3 | 6 |
| packets per step | 4 | 8 |
| scenes per deck | 8 | 20 |
| tables | — | 1 to 3 |

Define the badge: "a short pill on the top-right corner of the object".

### 16. SHOULD: the PLAN's performance target is above the SPEC's hard limits

Where: PLAN §5 stage 1, "60 fps on a scene of 40 nodes and 80 edges"; SPEC §3.5, hard limits of 30 nodes and 60 edges.

What: the performance scene fails validation, so stage 1's done criterion cannot be met as written.

Fix: either set the target at the hard limits (30 nodes, 60 edges) or raise the hard limits to 40 and 80.

### 17. SHOULD: the selection payload lacks facts the agent will be asked about (§10)

Missing:
- `sublabel`, often the most telling text ("POST /orders", "Postgres, read-only");
- the flat `index`, which is what the platform's timeline uses;
- the step's `title` and chapter;
- for edges and messages, `style` and direction;
- for cells, `value` and the struck-through `previous`; for rows, `cells`;
- packets crossing the object at this step. "What is that moving thing?" is an obvious question, and packets cannot be selected;
- callouts attached to the object;
- whether the object is in focus. `dimmed: false` means either "focused" or "this step has no focus".

Also, the label of an edge that has none is unspecified.

Redundant: nothing harmful. `sceneTitle`, `board` and `say` are repeated in `text`, which is what `text` is for.

Fix: add to each item:
- `sublabel`;
- `style`, `from` and `to` (edges and messages);
- `value` and `previous` (cells), `cells` (rows);
- `state.emphasis: "focused" | "dimmed" | "normal"`, replacing `dimmed`;
- `state.packets: { label, tone }[]`, the packets on this edge or passing this node at this step;
- `state.callouts: string[]`.

At the top level add `index`, `part` and `stepTitle`. An edge without a label falls back to `"<from label> → <to label>"`. Put the new facts into `text` as well.

### 18. SHOULD: relation roles are missing for three boards, and edge direction is lost (§10)

Quote: "`relations` roles: `sends-to`, `receives-from`, `inside`, `contains`, `connects` (for an edge: its two ends), `row-of`, `column-of`, `cell-of`."

What:
- `connects` drops which end is the source.
- There is no role for a stage's previous or next stage, for a participant's messages, or for a message's sender and receiver.
- For a cell it is unclear whether `cell-of` points to the row, the column, or both.
- The direction of a role is not stated.
- It is not stated whether relations include hidden objects and undrawn messages.

Fix:

> A relation reads "the selected item <role> the target". Roles:
> - node or participant: `sends-to`, `receives-from`, with `via` set to the edge or message id;
> - edge or message: `from`, `to`;
> - any object: `inside`, `contains`;
> - stage: `after`, `before`, for its neighbouring stages;
> - row: `row-of`; column: `column-of`;
> - cell: `cell-of`, listed twice, once for its row and once for its column.
>
> Only objects visible at the current step are listed.

### 19. SHOULD: `interact` with `hover` will pause the show whenever the pointer crosses the board (§11)

Quote: "`{ kind: "select" | "pan" | "zoom" | "hover" }` … The platform uses it to pause the show."

What: the board sits next to the browser pane, so the pointer passes over it all the time. It is not said whether hover fires on every mouse move, once per object entered, or after a dwell. It is also not said which kind keyboard actions (Tab, Escape) report.

Fix:

> `interact` fires for select (click, shift-click, rectangle, keyboard, Escape), pan and zoom, at most once per gesture. Hover does not fire `interact`. A separate `hover` event `{ id | null }` fires when the pointer rests on an object for 500 ms.

### 20. SHOULD: interaction gestures conflict and are expensive to build (§10, §11)

Quotes:
- §10: "selects by dragging a rectangle on empty space, moves with Tab and arrows"
- §11: `interactive: true, // selection, pan, zoom`

What:
- A drag on empty space is both pan and rectangle selection. Builders will pick opposite modifiers.
- Wheel can mean zoom or page scroll.
- Arrow keys as spatial navigation are costly to build, and they collide with the platform's own keys: left and right for previous and next step is the natural binding.
- Rectangle selection is already on the cut list.

Fix:

> A drag on empty space pans. A shift-drag on empty space draws a selection rectangle; this can be cut. Wheel and pinch zoom around the pointer. Tab and Shift-Tab move keyboard focus through visible objects in definition order. Enter or Space selects, Escape clears. The board does not use arrow keys.

### 21. SHOULD: lifecycle holes: async layout, hidden container, destroy (§11)

What:
- Layout engines that handle groups (ELK) are async, while `createViz` is synchronous and throws on invalid input. Can `setStep` and `select` be called right after it?
- Measuring text in a `display: none` or zero-size container, such as a pane not yet shown, returns zero widths and breaks the layout.
- Behaviour after `destroy()`, and when `destroy()` is called twice, is undefined.
- `motion` cannot be changed after creation.

Fix:

> `createViz` validates synchronously and returns at once. `viz.ready: Promise<void>` resolves after the first picture is drawn. Every method may be called before that and takes effect in call order. Text measurement does not depend on the container being visible. While the container has zero size nothing is drawn, and the picture appears when the container gets a size. `destroy()` is idempotent; other methods throw after it. `setMotion(motion)` exists, like `setTheme`.

### 22. SHOULD: `point`, `select` and `fit` say nothing about id scope or invalid ids (§11)

What:
- In a deck, ids are unique only within a scene (§3.1, §9), so which scene do these calls address?
- What happens with unknown or hidden ids: throw, ignore, or show the object anyway? The agent will sometimes invent an id, or point at the replica before it appears.
- Does a second `point` replace the first?
- What type is `opts.zoom`?
- With several ids, where does the `opts.text` bubble go?

Fix:

> Ids refer to the scene of the current step. Unknown ids and ids that are not visible are skipped. `point`, `select` and `fit` return `{ applied: string[], skipped: { id, reason }[] }` and never throw on ids. A new `point` replaces the previous one. `opts.zoom` is a boolean, default `false`. The bubble attaches to the first applied id.

### 23. SHOULD: animated transitions do not say what "new" is measured against (§6, §8, §11)

Quotes:
- §6: "The messages newly passed by the cursor at this step are drawn in with animation"
- §8: the old value is struck through "during that step"
- §11: `opts.animate` can be forced to `true` on a jump.

Readings: "newly" is relative to (a) step N−1 of the scene, or (b) the step that was on screen before. Under (b), an animated jump from step 0 to step 4 draws every message up to the cursor in sequence; under (a), only step 4's.

Fix:

> What is new at step N (messages the cursor passes, updated cells, packets) is found by comparing step N with step N−1 of the same scene, never with what was on screen. An animated transition goes from the picture on screen to the picture of step N, and plays step N's new items.

### 24. SHOULD: the platform cannot know how long a step needs (§11)

What: the platform owns the clock and moves on when the narration ends. If the narration is shorter than the step's animation, the viewer never sees the last packet land. For example, the trial scene's `steps[1]` sends two packets over five edges, which takes about 4.5 to 7 s for one run.

Fix: add `minMs` to each `viz.steps` entry:

> `minMs`: the time the entry animation and one full run of the step's packets and new messages take with full motion. The platform should not start the next step sooner.

### 25. SHOULD: CSS variables "on the root element" (§12)

Quote: "Colours come from CSS variables on the root element so the platform can restyle."

Readings:
- (a) The document's `:root`. Two instances, or a host page with its own theme, then collide, and `setTheme` on one instance changes all of them.
- (b) The element the library creates.

Fix:

> The library declares its `--rv-*` variables on its own root element, `.rv-root[data-theme]`, and sets nothing on `:root`. The platform restyles with a selector on that element, for example `.pane .rv-root { --rv-bg: … }`.

### 26. SHOULD: status values have no defined meaning (§3.4)

Quote: "`status` values: `"idle"` (default), `"active"`, `"busy"`, `"ok"`, `"error"`, `"off"`."

What: the model has to guess the difference between `active` and `busy` (I had to in the trial scene), and builders will draw them differently. Statuses also last, because `set` lasts: a status meant as "right now" stays until someone resets it. In the trial scene I reset the limiter's status three times by hand, and a model will forget.

Fix: add one line for each value:
- `idle`: nothing happening.
- `active`: handling the current request; accent outline.
- `busy`: slow or overloaded; amber with a spinner.
- `ok`: finished successfully; green tick.
- `error`: failed; red with a cross.
- `off`: disabled or skipped; greyed out, dashed.

Then add: "A status lasts until a later step changes it. Reset `active` when the work moves on."

### 27. SHOULD: there is no way to send packets in parallel (section D)

What: fan-out (cache invalidation to several instances, a webhook to several subscribers, one request split across two services) can only be drawn as trips one after another, which tells the wrong story.

Fix: add a packet field `"with": "previous"`, meaning the packet starts together with the previous one. It is cheap: the sequencer works in groups instead of single packets.

### 28. SHOULD: the table board cannot drop a column or show column types (section D, §8)

What: expand-and-contract migrations end by dropping the old column, and the board cannot show that; `hide` does not read as "dropped". Column types and constraints (`text NOT NULL`) are the point of many migrations, and columns have no sublabel.

Fix: add `{ "table": "t", "removeColumn": "col" }`, after which the column stays with the `removed` mark, like a deleted row. Allow `sublabel` on columns, drawn under the header in monospace.

### 29. SHOULD: the examples skip features that the stage definitions of done rely on (examples)

What: no example uses any of these:
- `camera`, a step `title`, `direction: "down"`;
- `apply.delete`;
- a deck;
- a hidden group;
- parallel edges with explicit ids;
- a self-message or an `async` message;
- a pipeline without lanes or with `at: "end"`;
- `mark` on a sequence message.

Stage 1 is done "when all flow examples play correctly", so whatever the examples skip may go unbuilt or untested. The stage 6 morning demo is a deck, and there is no deck example.

Fix:
- Add one deck example that joins two existing scenes.
- Use `camera`, `title` and `direction: "down"` in the flow examples.
- Use `delete` in the table example.
- Add an async self-message to the sequence example.

### 30. SHOULD: pipeline item position, partial lanes, and the PLAN's "items" (§7)

Quote: "The item token sits on the cursor stage."

What:
- Where is the token at `"start"` (before the first stage? hidden?) and at `"end"`? `pipeline-recapp.json` `steps[0]` is at `"start"`.
- When `lanes` is given, must every stage have a lane? If not, where do the others go?
- PLAN stage 3a says "items moving through", plural, but the spec has one `item`.

Fix:

> At `"start"` the item waits to the left of the first stage; at `"end"` it sits to the right of the last stage. If `lanes` is present, every stage must name a lane; otherwise it is a validation error.

Change PLAN 3a to "the item moving through".

### 31. NIT: rows and cells do not fit §3.1 and §3.2

Quotes: "Every object has an `id` …", and in §3.2, `label` is "yes (optional for edges)". But rows have no label, and cells have no definition at all.

Fix:

> Rows have no `label`. Cells are derived objects with no fields of their own: no `note`, `ref`, `data` or `hidden`. Steps and the selection name them by their derived id. Row and column ids are unique within their table; derived ids are unique within the scene.

### 32. NIT: `hidden` on a sequence message (§3.2, §6)

What: §3.2 gives every object `hidden`, but §6 says `show` and `hide` do not apply to messages.

Fix: "`hidden` on a message is a validation error; use `at`."

### 33. NIT: "Two edges with the same `from` and `to` need explicit ids" (§5)

Readings: both edges need an id, or all but one.

Fix: "… then each of them needs an explicit `id`."

### 34. NIT: deck and input details (§9, §10, §11)

What:
- How `createViz` tells a deck from a scene.
- Whether scenes inside a deck repeat `version`.
- Whether "step 4 of 7" in `text` counts within the scene or the deck.
- Whether `validateScene` returns the normalised input, with defaults and derived edge ids filled in.
- What `listSteps` does with invalid input.

Fix:

> An input with `scenes` is a deck, and scenes inside it leave out `version`. In `text`, step numbers count within the scene, and decks add "scene 2 of 3". `validateScene().value` is normalised: defaults are filled in and every edge has its id. `listSteps` throws `VizValidationError` on invalid input.

### 35. NIT: the step numbering base is never stated (§3.3, §10, §11)

Fix: add one sentence to §3.3: "Steps are numbered from 0 everywhere in the data and the API. Only `text` counts from 1."

### 36. NIT: the same id in `show` and `hide` of one step; the sequence cursor moving back (§3.3, §6)

Fix:

> Naming the same id in both `show` and `hide` of one step is a validation error. The sequence cursor may move back; messages past it disappear without animation.

### 37. NIT: `ref` and `data` details (§3.2)

What: is `ref.file` relative to the repository root? Does `line` count from 1? What format may `data` keys have?

Fix:

> `file` is relative to the repository root, and `line` counts from 1. `data` keys are any text of 1 to 40 characters.

### 38. NIT, buildability: thirteen kinds, each with its own silhouette (§5, §12)

Cost: 13 shapes, tuned for legibility in two themes.

Cheaper form: six silhouettes plus a small glyph in the corner for each kind. The result is still "recognisable without reading".

| Silhouette | Kinds |
|---|---|
| box | service, function, worker, agent, client, generic |
| cylinder | database, cache, storage |
| pipe | queue |
| person | user |
| dashed cloud | external |
| page | file |

### 39. NIT, buildability: build the validator and the JSON Schema from one source (PLAN stage 4)

What: stage 4 asks for a JSON Schema "generated from the types".

Cheaper form: in stage 1, write the structural part of the validator with a schema library that emits JSON Schema, such as TypeBox, or zod with zod-to-json-schema. That gives strict rejection of unknown fields, the TypeScript types and the schema in one go. The cross-reference checks from findings 3 and 4 stay hand-written. Add this as a note to PLAN stage 1.

## C. Trial scene report

I chose the flow board, because "internal services bypass the limiter" is a fact about topology and the call order is short enough for packets. The scene has 6 nodes, 5 edges, 2 groups and 7 steps, and passes the mechanical check.

Moments I had to guess:

1. Whether `focus` brightens the edges between focused nodes. I listed the edges, two or three extra ids per step (finding 9).
2. Whether a request packet followed by a reply packet in the same step plays in that order. This relies on "one after another" meaning "after the previous arrives". Read as a staggered start, Redis' reply would leave before the request arrives (finding 6).
3. Whether the badge "k-42: 101" appears before the request reaches Redis. If changes apply at step start, it does, which spoils the point of the step (finding 6).
4. Whether I may set a status on the edge `limiter->redis` to show traffic. I did not know, so I used node statuses only (finding 5).
5. `active` versus `busy` versus `ok`. I chose `ok` for "allowed" and `error` for "refused" (finding 26).
6. Whether the packet label "429 Retry-After: 23" (19 characters) is an error. I shortened it to "429 Retry-After" and moved the number into a callout (finding 15).
7. Whether a callout may sit on an edge (`internal->gateway`), and where it is drawn (finding 5).
8. Whether one packet may go there and back (`client → gateway → limiter → redis → limiter → gateway`). I split it into two packets, since a packet has only one label anyway (finding 10).
9. Statuses last, so I reset the limiter's and the gateway's statuses by hand in `steps[2]`, `steps[5]` and `steps[6]`. A model will forget this (finding 26).
10. Whether `part` is drawn on the board. If it is, `steps[4]` and `steps[5]` with a `title` may show two captions (finding 8).
11. The format of `data` keys (`windowSeconds`) and the root that `ref` paths are relative to (finding 37).

Not spec problems: one client shows "a counter" rather than "a counter per key", and a second client would cost two more nodes. Choosing between flow and sequence needs the stage 4 guide.

## D. Expressiveness

| Case | Can the format show it well? | Smallest missing piece |
|---|---|---|
| Cache invalidation | Mostly. A single instance works: packets for hit and miss, a badge on the cache, the error tone for a miss. Broadcasting the invalidation to N app instances reads wrong, because packets are strictly sequential. | Parallel packets, `"with": "previous"` (finding 27) |
| Retry with backoff | Yes. On the sequence board: attempts, 503 replies, and a self-message "wait 400 ms". On the flow board: a badge "retry 2 of 3", as `flow-order-emails.json` does. The wait reads like a call, and "up to 3 times" lives only in the narration. | A self-message `"style": "wait"`, drawn as a labelled gap on the lifeline. Loop frames are not needed for the MVP |
| Database migration, expand and contract | Partly. Adding a column, backfilling and inserting work. Dropping the old column and showing types and constraints do not. The deploy order can be a pipeline scene in a deck. | `removeColumn` and a column `sublabel` (finding 28) |
| Feature flag rollout | Yes, once two gaps are closed. On a pipeline (1% → 10% → 50% → 100%), a rollback needs `status: null` (finding 7). On a flow board, showing the traffic share needs `set.label` on edges (finding 5). | Findings 5 and 7 |
| Webhook flow | Yes. A sequence: provider → endpoint (verify signature) → store the event id → enqueue → 200, then the async worker. A duplicate delivery is a second scene, or the messages repeated. | Nothing blocking; an `alt` frame later |

## E and F in one line each

E: with findings 2, 17 and 18 fixed, the payload is enough. Today it is enough for a node on a flow board, but not for table parts (no values), for "what is moving here" (packets), or after a step change (stale).

F: with findings 1, 2, 19, 21, 22 and 24 fixed, the platform can embed without guessing. Today it has to guess how the `setStep` promise settles, when the selection is stale, whether hover pauses the show, and when the board is ready.

VERDICT: changes required
