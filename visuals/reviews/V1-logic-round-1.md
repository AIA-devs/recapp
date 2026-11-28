# V1 review, logic and API, round 1

Reviewer of the logic half of stage V1: validation, state, time, the playback API, and the frame other templates plug into. Read against `visuals/SPEC.md` 0.13, `visuals/PLAN.md` sections 3, 4 and 7 (V1), `visuals/reviews/V0-round-4.md` section 2, `visuals/ARCHITECTURE.md` and the code in `visuals/src` and `visuals/test`. Date 2026-11-28.

My tests are in five new files, `visuals/test/review-logic-{validation,state,time,api,frame}.test.ts`. They type-check and lint clean. **15 of them fail against the current code**; each failing test is named under its finding. Everything else they check passes and is listed in the coverage paragraphs at the end.

## Findings

Sorted most severe first. B is BLOCKING, S is SHOULD, N is NIT.

### B1. A callout's place depends on the moment the step was first drawn, so the picture at (N, t) is not a pure function (3.8)

- **Where.** `src/runtime/viz.ts:558-590` (`drawNotes`): the placement of a callout is computed once and cached under `step|callout key|size`, against `placed.view.obstacles(frame)` of the frame being drawn at that moment. `src/templates/flow/view.ts:585` (`obstacles`) leaves out every node and edge whose `visible` in that frame is below 0.5.
- **What goes wrong.** In a step that shows an object and pins a callout near it, the callout starts at T0 = 0 while the object fades in from 0 to 800. If the step is first drawn early (an animated `setStep`, which is the normal forward playback, or a `seek` to a small `ms`), the object is not yet an obstacle, the callout takes the free place, and keeps it after the object has appeared, covering it. A core that seeks straight to a later moment gets a different place. Seen with a scene where `top` is shown above `mid` and the callout is on `mid`: after `seek(1, 2000)` alone the note's box sits at (747.8, 335); after `seek(1, 0)` or `seek(1, 100)` and then `seek(1, 2000)` it sits at (512.5, 260.25), over `top`. The same happens on every revisit of the step at the same size, since the cache key does not change. This also breaks the V2 acceptance line that a page that drives an example only through `seek` draws the same frames as the library's own playback, and section 13, "Callouts do not cover the object they point at" and "never overlaps".
- **Reproduce.** `review-logic-time.test.ts` › "a callout is placed by the picture of its step, not by the moment it was first drawn".
- **Fix should achieve.** The place of a callout of step N depends only on the scene, N and the container size. For example, compute obstacles from the settled frame of step N (and of step N−1 for the callouts that leave), never from the frame at t.

### B2. A template cannot change which container holds an object from step to step (3.10 point 3, second sentence)

- **Where.** Containers are fixed when the index is built: `SceneObject.containers` and `ObjectIndex.partsOf` (`src/core/objects.ts`, sealed in `seal()`). Every reader uses the fixed list: `computeVisible` (`src/core/fold.ts:78`), `ancestorsOf`/`computeEmphasis` (`src/core/state.ts:93`, `:107`), `visibilityCarrier` (`src/core/seeds.ts:15`) and `RefChecker.blockedBy`/`reason` (`src/core/refs.ts:93`). No hook gives the container at step N. The `gate` hook gets only `(id, lasting)`, so it cannot even approximate "drawn only while the current container is drawn", because it does not see whether that container is hidden.
- **Who needs it.** SPEC 0.11 added the sentence for `visuals/spec/buckets.md` section 4: an item's container is the bucket that holds it at the step. Focus (rule 2 and the lit container), visibility and the appear/disappear carrier must then use the bucket of step N. A buckets builder would have to edit five shared files, at the same time as other template builders. ARCHITECTURE 4.1, row 3, does not mention it.
- **Reproduce.** `review-logic-frame.test.ts` › "visibility and focus use the container of the current step": an item moved from `b1` to `b2` by a lasting field stays dimmed when `b2` is focused, and stays visible when `b2` is hidden.
- **Fix should achieve.** A hook such as `containers(id, lasting)` that defaults to the static list. Visibility, focus, the carrier of appear and disappear, the "container is hidden" check of `show`, and the reasons in issues all read it. Also decide what carries an item that becomes visible or not because its container changed. That decision belongs to the template, through the same `{ kind: "template" }` carrier that `gate` uses.

### B3. The view cannot give step-dependent places, so rows that open and close (3.10 point 13) cannot be built, and anchors of moving objects are awkward

- **Where.** `src/core/template.ts:67-68`: `bounds(region)` and `anchor(id)` take no step, no t and no frame. `src/runtime/viz.ts` `cameraFor` calls `bounds(c.from)` and `bounds(c.to)` before `draw`. So a view whose layout depends on the step cannot fit the camera to the places of step N−1 (from) and step N (to), nor follow the rows while the 800 ms action moves them. Point 13 says "a camera list fits their places at the step it is applied". ARCHITECTURE 4.1 has no row for point 13.
- **Also affects** `visuals/spec/timeline.md` (accepted). A callout on a span sits above the span text, and `times` moves that text. With `anchor(id)` the view can only answer through state left over from the last `draw`. That works today only because `render` happens to call `draw` before `drawNotes`, and it is not a pure function.
- **Fix should achieve.** Pass the step and the frame (or the step and t) to `bounds` and `anchor`, and let the runtime ask for the from-region at step N−1 and the to-region at step N. Add rows for points 13 and 3 to ARCHITECTURE 4.1. This is an interface change in two shared files. It should land before the template builders start in parallel, not inside one of their threads.

### S1. `setStep` and `seek` called from a `step` handler leave a promise that never settles

- **Where.** `src/runtime/viz.ts:306-330` and `:340-353`. `changeStep` fires `step` synchronously, but `setStep` only afterwards sets `running = true` and `pending = …` for itself, and `seek` only afterwards sets `t`, `running = false` and draws.
- **What goes wrong.** A handler that calls `setStep(m)` gets a promise that is overwritten by the outer call and never resolves. The outer promise then resolves `{ completed: true }` on step m's run, though a later `setStep` arrived first (section 11: it must resolve with `completed: false`). A handler that calls `pause()` is undone at once (`paused` is `false` after `setStep` returns), against "takes effect in call order" and the `paused` rules. A handler that calls `setStep` during a `seek` has its step's clock and t overwritten by the seek.
- **Reproduce.** `review-logic-api.test.ts` › "every promise settles, the earlier one with completed false" and "a pause called from the step handler holds".
- **Fix should achieve.** Finish every state change of the call before firing `step`. A nested call then behaves as a later call: it settles the earlier promise with `completed: false`, and its own promise settles by the normal rules.

### S2. A container that loses its size during an animated step leaves the step's promise pending

- **Where.** `src/runtime/viz.ts:454` (`invalidate` returns while the size is 0, so `tick` never runs) and `:439` (`resize` does not settle).
- **What goes wrong.** `setStep(3)` animates, the container is collapsed to 0×0 (hidden tab, closed panel), and the promise stays pending until a size returns, possibly forever. Section 11 makes zero size resolve `setStep` at once, and on a new size the step is drawn at its end anyway (`resize` sets `t` to the run end).
- **Reproduce.** `review-logic-api.test.ts` › "does not leave an animated setStep pending".
- **Fix should achieve.** On losing the size, settle a pending run with `completed: true`.

### S3. Switching motion replays a step that had settled

- **Where.** `src/runtime/viz.ts:253` (`applyMotion`) keeps `t` and swaps the schedule.
- **What goes wrong.** A step entered without animation under reduced motion sits at the reduced run end, for example t = 3400 for `flow-order-emails` steps[3]. After `setMotion("full")` that t falls inside the full run, which ends at 4700. The last packet flies again and the waiting pulse plays again. A settled picture un-settles because of a setting change.
- **Reproduce.** `review-logic-api.test.ts` › "a step drawn without animation in reduced motion does not replay when motion becomes full".
- **Fix should achieve.** When t had reached the old run end, carry it to the new run end plus the time spent past it. Before the old run end, any rule is fine, as long as the picture stays a function of (N, t, motion).

### S4. The hints for edge ids send the model the wrong way

- **Where.** `src/core/refs.ts:69` (`exists`) suggests by edit distance over all ids.
- **What goes wrong.** (a) Writing the derived id `"api->db"` for an edge that has the explicit id `"write"` gives "Did you mean "api"?". (b) Writing `"api->web"` for the edge `"web->api"` gives "Did you mean "api->db"?", which names a different edge. These are the two most likely slips of a model with edge ids. Section 11 asks that a model can repair its scene from the issues alone.
- **Reproduce.** `review-logic-validation.test.ts` › "naming an edge by its derived id when it has an explicit id points to the explicit id" and "naming an edge against its direction points to the edge that exists".
- **Fix should achieve.** For an unknown id of the form `<a>-><b>`, look up the edges that join a and b and name their ids and directions.

### S5. `"focus": []` is accepted and dims every object

- **Where.** `src/core/schema.ts:64` allows an empty list; `computeEmphasis` then dims everything.
- **What goes wrong.** The resulting `focus` action has `targets: []`, which 3.8 reserves for "empty when the focus ends", so the two cases cannot be told apart in `viz.steps`. A model that writes `[]` almost surely means no focus. `camera` already requires at least one id.
- **Reproduce.** `review-logic-validation.test.ts` › "an empty focus list is reported, since it dims every object".
- **Fix should achieve.** Reject it (`min(1)`, with a hint to leave `focus` out), or at least warn. Do the same for `pulse` and `show`/`hide` if the orchestrator wants consistency (those are harmless).

### S6. A template cannot say what `status: null` returns to (SPEC 3.4, the pipeline's derived status)

- **Where.** `src/core/state.ts:71`: `applyPatches` sets `null` to `"idle"`, and `foldStates` runs it after the template's `lasting` hook with no hook after it.
- **What goes wrong.** SPEC 3.4: "for `status` that is `idle`, or on a pipeline the status derived from the cursor". A pipeline template that derives `ok` for stages before its cursor gets `idle` back after `set: { s1: { status: null } }`. The only way round it without editing `core` is to write into the state from the `moment` hook through its read-only map, or to rewrite patches in `normalise`. Either would leak into the normalised scene and into the payload of V2. The same frame gap shows in `objectFrames`: status, badge, label and sublabel tween only with `set:<id>`, so a derived status carried by the `token` action jumps at t = 0. A template can patch that in its own frame, but every such template will write the same code.
- **Reproduce.** `review-logic-frame.test.ts` › "a pipeline-like template that derives ok for a stage gets ok back after status null".
- **Fix should achieve.** A hook for the value a cleared key returns to, and a hook that names the action that carries a status or mark change that is not a `set` or `mark` entry (the pipeline token; the table's `insert`, `update` and `delete` marks).

### S7. Template-specific hints on the shared checks need a copy of `checkCommon`

- **Where.** `src/core/refs.ts:11` (`nameable` returns a message and no hint) and `:118` (the fixed message for types that `show`/`hide` do not take).
- **What goes wrong.** `checklist.md` section 13 ("A link cannot be shown or hidden by itself." / "Show or hide its ask or its work item.") and `timeline.md` section 13 ("Lanes cannot be hidden." with its own hint) need their own hint. Through `nameable` the hint is lost, so the builder must copy `checkCommon`. Also, the generated list says "works" for the type `work` (`${t.name}s`).
- **Reproduce.** `review-logic-frame.test.ts` › "a template can say why a type cannot be shown, with a hint, without copying the shared check" and "the shared hint for show and hide names the types in plain words".
- **Fix should achieve.** `nameable` returns `{ message, hint }`, and `ObjectType` carries a plural word, or a sentence, for these messages.

### S8. Shared checks live in the flow folder, so the next templates will copy them

- **Where.** `countLimit` is private in `src/templates/flow/check.ts:117`, yet ARCHITECTURE 4.1 row 11 sends templates to it. `checkParallelEdges` (`:42`) and `derivedEdgeId` (`src/templates/flow/normalise.ts:4`) are flow-only, but `states.md` has the same rule for transitions ("If several transitions share the same `from` and `to`, each of them needs an explicit `id`", derived id `<from>-><to>`), and `checklist.md` derives `<ask>-><work>`.
- **Fix should achieve.** Move `countLimit` and a generic "derived line id, and parallel lines need explicit ids" check into `core/check-common.ts`, before three builders write three copies.

### S9. One of the builder's tests is at its time limit and fails under load

- **Where.** `test/viz.test.ts:427`, "flow-order-emails: forward, backward and random jumps end in the same picture".
- **What goes wrong.** It takes 2.5 to 4.5 s alone on this 4-CPU machine, against Vitest's default of 5 s. With more test files running beside it (mine, and other threads in this checkout running suites at the same time, load average near 7), it timed out ("Test timed out in 5000ms") in 3 of my 4 full runs. The gate is meant to be the main check, and several threads run it in parallel.
- **Fix should achieve.** Give the test an explicit timeout, or make it cheaper (fewer random jumps per target, or reuse one instance).

### N1. The stacking order of a cross-fade depends on the route

`src/render/facts.ts:38-44`: `GlyphSlot.get` appends a glyph element the first time it is needed. During a status cross-fade (error at 0.5 and off at 0.5) the glyph on top therefore depends on which glyph was drawn first in the life of the instance. That changes the composited pixels of the overlapping semi-transparent glyphs. Apart from this and B1, random scenes drew identical content after random routes (16 scenes in a larger run of the same test; the kept test uses 6 to spare the shared suite). `review-logic-state.test.ts` › "a status that changes from error to off is drawn the same way after any route". Fix: create the glyphs in a fixed order, or reorder them on draw.

### N2. Dead and duplicated code

- `easeInOut` (`src/core/frame.ts:23`) and `gateOf` (`src/core/fold.ts:140`) are used nowhere.
- `ObjectType.line` and `ObjectType.label` (`src/core/objects.ts:7`, `:9`) are never read. ARCHITECTURE 4.1 presents `line` as what makes an object a line, but only `ends` does. A builder who sets `line: true` without `ends` gets an object that is not a line, with no error.
- `capitalise` exists twice (`src/core/refs.ts:18`, `src/core/zod-issues.ts:234`).
- `src/templates/flow/check.ts:16-17` has a double blank line.

### N3. An empty key in `set` or `mark` gets the data-key hint

`src/core/zod-issues.ts:224-226` answers every `invalid_key` with "Keys have 1 to 40 characters.", which is about `data`. `review-logic-validation.test.ts` › "a key of set or mark that is empty is not told about the 40 characters of data keys".

### N4. An inner object that is not hidden is told to be shown

`src/core/refs.ts:63`: for `handler` (not hidden, inside a node that no step opens) the hint reads 'Reveal it with "show" and open "api" with "open" first.' Following it only produces the warning "showing it changes nothing". `review-logic-validation.test.ts` › "an inner node that is not hidden is not told to be shown".

### N5. A mover can declare one arrival per segment

`src/core/timeline.ts:22`: `segments[].arrives` is one id. `timeline.md` section 8.3 makes every span whose `end`, and every event whose `time`, equals the new `now` wait for one move. That works only with zero-length extra segments, which is a trick a builder has to discover. Consider `arrives: string[]`.

### N6. Message timing carries `arrives`

`src/core/timeline.ts:21`: if the sequence builder fills it, a `set` on a participant waits for a message, which 3.8 does not say (V0 round 4 has `set:api` at 0 in `sequence-login.json` steps[3]). Drop the field, or document that it must stay `null`.

### N7. Frames keep being requested while nothing moves

`src/runtime/viz.ts:468`: frames keep coming while the clock is paused with a pending animated `setStep` (`|| this.pending`). `src/runtime/viz.ts:543`: frames also keep coming forever under reduced motion when the step has packets (`packetSpan !== null`), though nothing repeats there. This costs CPU, not correctness. ARCHITECTURE section 6 says a settled picture costs nothing.

### N8. `validateScene` turns internal exceptions into a scene issue

`src/core/validate.ts:117`: a crash in a checker becomes `{ path: "", message: "The input could not be checked: …" }`. A model cannot fix that, and a bug in a check then looks like a bad scene. Rethrow, or use a message that says it is the library's fault.

### N9. `core` depends on the template registry

`src/core/validate.ts` and `src/core/program.ts:6-7` import `templates/index.js` and `templates/placeholder.js`. ARCHITECTURE describes `core` as "everything that is the same for every template". This is harmless today, but `core` cannot be tested or reused without the templates. Passing the registry in would keep the boundary.

### N10. A `seek` made while the container has no size is lost when the size arrives

`src/runtime/viz.ts:450` moves t to the run end on the first size, even when the clock was stopped by a `seek` to an earlier moment. A core that seeks before layout gets (N, R) instead of (N, ms) until its next `seek`.

## What I covered, point by point

**1. Gates.** `npm run build` passes: `tsc` is clean and `dist/visuals.js` is 296.59 kB, 78.19 kB gzip, with no warnings. `npm test` passed with 378 tests before I added mine. `npm run lint` passes with zero warnings. `node` 22 imports `dist/visuals.js` without a DOM: `validateScene` and `listSteps` run, and `createViz({}, …)` throws `TypeError`. `visuals/probe.tmp.ts` is gone, and I found no other leftover file in `visuals/` (no `*.tmp*`, no `probe*`). With my files added, the suite has 15 intended failures, and S9 shows up under load. I did not run `npm run shots` or `npm run perf`.

**2. Validation.** I checked that 3.1 to 3.6, 3.9, 4, 5, 9 and the placeholder rule of 11 each have a passing and a failing test among `validate.test.ts`, `machine.test.ts` and mine. I tested every hard limit at its exact edge (value passes, value + 1 fails): text lengths, steps, scenes, nodes per level and in all, edges, groups, depth, packets, callouts, data entries and keys, ref entries. I tested the recommended limits of steps, scenes, nodes, edges, groups and depth at their edges too. All hold. I put unknown fields at ten levels in one scene (scene, step, inner level, inner node, inner edge, group, ref, patch, callout, packet), and each is reported at its own path with a useful hint. Wrong types, a missing `kind`, a misspelt kind (with "Did you mean"), arrays and `null` as input are reported well. So are ids colliding across levels (nodes and inner edges), parallel edges, a hidden parallel edge with a visible twin, a packet across levels, against the arrow, through a hidden edge, into a closed node, visiting a node twice and twice in a row, `with` on the first packet, and `open` on a hidden node, on a node without `inside`, on an inner node of a hidden node, and on an inner node (which opens its outer node). Duplicate scene ids, a non-object scene, a nested deck and `version: 2` inside a deck are also caught. Judging the hints by "can a model repair from them": most are good. The exceptions are S4, S5, N3 and N4. Not covered: the JSON Schema emission (catalog, V2) and `validateVisual` (V2).

**3. State.** `review-logic-state.test.ts` generates 60 random valid flow scenes, all of them accepted by `validateScene` (none rejected, so no false positive appeared). They have groups, hidden nodes, edges and groups, inner flows to depth 2 with inner groups, and parallel edges with ids. Their steps carry random `open` (including `null`), `show`, `hide`, `set` with every key and `null`, `mark` with `none`, `camera`, `focus`, `pulse`, `callout`, `title` and packets with `with`. The test compares every step, −1 included, with my own fold written from the text of 3.3 to 3.5: objects, visibility through groups, ends and open nodes, the camera with the reset on a change of `open`, the region, focus rules 1 to 4 with containers at any depth, the no-chaining sentence and lit containers, momentary fields, and the edge each packet hop takes. They are equal. A step's state is also unchanged when later steps are cut off. I found nothing wrong in state.

**4. Time.** `review-logic-time.test.ts` checks the hand tables of V0 round 4 section 2 that this build can draw. Those are `flow-order-emails` steps[3] and [4], `flow-two-databases` steps[2], and `deck-catalog-cache` flat steps 3 and 5; the sequence and table tables have no template yet. I computed eight more steps by hand on a deck of my own, and the library agrees with all of them. They cover: a step with nothing new (three of them, one the last step of a deck scene); two packets ending at one node with a `with` group of two, where a waiting change follows the earliest arrival at the end and not a pass through it; `open` and `camera` together, with a hidden inner node shown as its node opens and a path that visits a node twice; appear and disappear by name and through ends, with focus, a callout and a title in tie order; closing with the camera reset, focus ending and a mark that waits; and the first step of the second scene of the deck, with `scene`, appear, T1, packet and a waiting set. Retime is correct: the next group keeps its default start, waiting changes follow the earliest arrival after the move, a moved waiting change keeps 300 ms, and moving `camera` leaves T0 alone. Reduced motion is correct: 200 ms fades, waiting changes at T0, packets at their start. The frame side is correct too: one curve over a whole multi-edge path, the repeat formula S_k with the gaps between repeats, what leaves (callout and title over 300 ms, dimming until the `focus` action), pulse rings looping on the clock from their action, busy dots from 0 of the step, and reduced packets drawn still and never repeating. I found nothing wrong in time.

**5. The picture as a function of time.** The three `seek` moments of V0 round 4 match, checked at the frame level: packets, ring phase, dimming, open, camera progress, badges and statuses. On the library's clock with the fake timer, the picture at rate 0.5 and at rate 4, paused and resumed, after `setStep` and then `seek`, and after scrubbing back and forth equals a fresh instance's `seek` at the same t. Promises resolve at minMs / rate. After random routes (random `setStep`, real time, mid-step seeks) on random scenes, the drawn content equals a fresh instance's. The two exceptions are B1 (callout place) and N1 (stacking order). I compared SVG serialisations, not pixels; the other reviewer owns the screenshots.

**6. The API.** Covered and correct:
- the lifecycle: synchronous validation, `RangeError` for the first step, `ready`, zero size (resolve at once, draw at the end when the size comes), `destroy` twice, methods throwing after it, no frame, listener, element or style left, a pending promise settled `false`, unsubscribe after destroy;
- `setStep`: its range, `step` fired before return, the default of `animate`, step −1 never animating, an animated jump playing from N−1, interruption by `setStep` and by `seek`, and pending while paused;
- `next` and `prev` at the ends, firing nothing and leaving a stopped clock stopped;
- `seek` with NaN, ±Infinity, −1 and a string;
- the `setRate` edges 0.1 and 10;
- `retime`: all-or-nothing on one bad entry, unknown ids, bad `n`, `null`, `viz.steps` updated at once;
- `setTheme`, `setMotion` and `on` rejecting unknown values;
- the deck's `step` events.

Wrong: S1, S2, S3 and N10. Not in V1 by plan, so not covered: selection, `point`, `fit`, the viewer's view, `mount`, `goTo`.

**7. The frame for other templates.** I worked through `timeline.md`, `checklist.md` and `states.md` against ARCHITECTURE section 4 and the code.

What plugs in without shared edits:
- object types with `hideable` and per-type patch statuses (a span without `active`, an event with four statuses, an ask without status, a link with no keys);
- lines through `ends`, including the self-loop transitions of states;
- containers that never change: group → lane → span and event, at any depth, with the carrier of appear and disappear;
- lasting step fields in the `lasting` hook in the stated order (`times` then `now`; `at`/`via` then `tag`; `check`), and one-step looks through `moment` with the previous state (the taken plate), leaving with `leaveOpacity`;
- action kinds in the stated order between `token` and the table kinds (`time`, `now`, `now-off`; `check`, `tally`; `move`, `place`, `tag`) with T0 and T1 starts;
- movers with segments, where a `set`, `mark` or `pulse` waits on a segment end and `tag` waits on the mover's `self`; retime keeps them waiting;
- objects gated by a field value, which the template carries in and out;
- things never dimmed, which are template-drawn;
- the template's own CSS;
- the `scene` action and the placeholder, with no edit.

Where a builder has to copy shared code, edit a shared file, or cannot do what 3.10 allows: B2 (changing containers), B3 (step-dependent places, point 13 and moving anchors), S6 (what `null` returns to, and status or mark changes carried by a template action), S7 (template hints on the shared checks), S8 (`countLimit`, derived line ids and parallel lines), N5 (several arrivals for one move) and N6. Two smaller hazards: a mover's `self` id must not collide with an object id, so it should use a character that ids cannot contain; and `ObjectType.line` and `label` do nothing (N2). Selection item types, Tab order and relation roles arrive in V2, so I did not judge them.

**8. Code quality.** No code comments and no non-English text in `src`. No `Math.random`. `Date.now` and `performance.now` appear only in the browser host. The pure parts (`core`, `layout`) touch no DOM. The only history-dependent state I found is the callout cache (B1) and the lazily created elements (N1). Dead or duplicated code is in N2. A boundary leak is in N9. Error handling that hides failures is in N8. Long functions: `VizImpl.render` does the cross-fade, camera, HUD and notes in one place, and `checkStructure` in `flow/check.ts` is long. Both read clearly enough. I would not split them now.

VERDICT: changes required
