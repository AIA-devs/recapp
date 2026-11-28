# V1 review, logic and API, round 2

Second-round reviewer of the logic half of stage V1: validation, state, time, the playback API, the frame other templates plug into, and the delivery layer. Read against `visuals/SPEC.md` 0.19, `visuals/PLAN.md` sections 3, 4, 6 and 7 (V1, V2), the core's contract in `docs/PLAN.md` on `origin/core` (with the answers of 2026-11-27 22:10), `visuals/reviews/V1-logic-round-1.md`, `visuals/ARCHITECTURE.md`, `visuals/INTEGRATION.md` and the code. Date 2026-11-28.

**Gates.** `npm run build`: clean, `dist/visuals.js` 352.69 kB (95.02 kB gzip), and `dist/visuals.js`, `catalog.json` and `catalog/flow.json` came out byte-identical to the files on disk. `npm run lint`: clean. `npm test` before my changes: 466 of 468 pass, 2 fail, and `review-logic-time.test.ts` does not load. That matches what the builder reported. After the point-2 changes below: 15 files and 487 of 487 tests pass. With my new files `test/review2-logic-{open,budget,delivery,frame}.test.ts`: 520 tests, **13 failing**, all of them mine and all intended. Each one is named under its finding. `tsc` and `eslint` are clean on every test file I touched.

## Point 3: the findings of round 1

| R1 | Finding | State | Checked by |
|---|---|---|---|
| B1 | Callout place depends on when the step was first drawn | **Resolved.** Placements come from `view.obstacles(step)` and `view.anchor(id, { step, frame: null })`, cached per step and size, and drawn at `anchor(id, { step, frame })` | `review-logic-time` › "a direct seek, a seek through 0 ms and an animated step draw the same callout" (passes once the file loads), and random routes in `review-logic-state` |
| B2 | Containers that change from step to step | **Resolved.** `StateHooks.containers(id, lasting)` and `StepGraph` feed visibility, focus, the lit container, the `show` check and the reasons. A change of container is carried by the template | `review-logic-frame` › "visibility and focus use the container of the current step" (with the hook, see point 2); `review2-logic-frame` › buckets |
| B3 | View places cannot depend on the step | **Resolved in the interface.** `bounds` and `anchor` take `{ step, frame }`, and the runtime asks for the from-region at N−1 and the to-region at N. ARCHITECTURE has rows for 3 and 13, but row 13 describes the camera wrongly (S6) | Code reading, `review2-logic-frame` |
| S1 | `setStep` or `seek` from a `step` handler | **Resolved.** The step's state is complete before `step` fires | `review-logic-api` › "every promise settles…", "a pause called from the step handler holds" |
| S2 | Loss of size leaves the promise pending | **Resolved** (`resize` settles) | `review-logic-api` › "does not leave an animated setStep pending" |
| S3 | Switching motion replays a settled step | **Resolved.** `t` moves to the new run end plus the time already past the old one | `review-logic-api` › "a step drawn without animation in reduced motion does not replay…" (rewritten, see point 2) |
| S4 | Hints for edge ids | **Resolved.** An unknown `a->b` names the lines that join a and b. The word used is "line" (N5) | `review-logic-validation` › both hint tests |
| S5 | `"focus": []` | **Resolved** (`min(1)`). `pulse: []` and `show: []` still pass, which is harmless | `review-logic-validation` › "an empty focus list is reported" |
| S6 | What `status: null` returns to; status carried by a template action | **Resolved.** Derived values sit in a base layer, and `carries(id, key, context)` names the action that carries them | `review-logic-frame` › "a pipeline-like template…" |
| S7 | Template hints on shared checks; "works" | **Resolved.** `nameable` returns `{ message, hint }`, and the list for `show`/`hide` gives type names | `review-logic-frame` › both point-12 tests |
| S8 | Shared checks in the flow folder | **Resolved.** `countLimit`, `derivedLineId` and `checkParallelLines(noun, field)` are in `core/check-common.ts` | Code reading |
| S9 | Builder test at its time limit | **Resolved** (`{ timeout: 30000 }`) | Three full runs with no timeout |
| N1 | Stacking order of a cross-fade | **Resolved** | `review-logic-state` › "a status that changes from error to off…" |
| N2 | Dead and duplicated code | **Partly resolved.** `easeInOut`, `gateOf`, the second `capitalise` and the double blank line are gone, and `line` is now checked against `ends` in `seal`. `ObjectType.label` is still declared and never read (N6) | grep |
| N3 | Empty `set` key gets the data-key hint | **Resolved** | `review-logic-validation` |
| N4 | Inner node told to be shown | **Resolved** | `review-logic-validation` |
| N5 | One arrival per segment | **Resolved** (`arrives: string[]`) | `review2-logic-frame` › timeline |
| N6 | Message timing carries `arrives` | **Resolved** (removed) | Code reading |
| N7 | Frames requested while nothing moves | **Partly resolved.** A paused clock and reduced motion stop the frames. A `busy` node that is not drawn, outside an open node, still keeps them running, because `frame.ts:120` reads `visible`, not `drawn`. Frames also continue 1100 ms past every run (`viz.ts`, `tick`) | Code reading |
| N8 | Internal exceptions become a scene issue | **Resolved** in the way round 1 allowed: the message says it is a fault of the library | Code reading |
| N9 | `core` depends on the template registry | **Not resolved.** The builder's reason (the reviewers' tests import from the core paths) does not hold: point 2 lets the reviewers' files change, and the imports could move to a module that binds the default registry. The leak is cosmetic today. I keep it as a NIT (N7 below) and would not hold the stage for it | Code reading |
| N10 | A `seek` before the size arrives is lost | **Resolved** | `review2-logic-delivery` › "a seek made before the container has a size…" |

## Point 2: the disputed tests, and every change to the `review-logic-*` files

Decisions:

- **The deck in `review-logic-time.test.ts`: the test is wrong against 0.19.** Its steps[3] names `db` in `focus` and `callout` while `api` is open, which 3.6 and section 5 (0.18) make an error. The code rejects it correctly.
- **The containers test in `review-logic-frame.test.ts`: the test is wrong.** It was written before the hook existed and gives its template no way to say which bucket holds `x`. With `containers` passed, it passes.
- **The motion-switch test in `review-logic-api.test.ts`: the test is wrong.** The instance under test had run 134 ms on its clock past the run end, and the reference instance 0 ms, so the pulse ring of `publish` was at a different phase. Pictures at different t may differ. Compared with an instance that went through the same clock in full motion, it passes, and it would still catch a replay: under the old behaviour t sat inside the full run.
- **The test that times out under load: not a code fault.** I gave the slow DOM tests explicit timeouts.

Changes, file by file. Each keeps what the test was written to catch.

`review-logic-time.test.ts`
1. The deck: the appear/disappear step (`hide q`, `show x`, `focus db`, callout, title) now comes before the open step instead of after it, so that it runs with `api` closed. A new step runs while `api` is open (`focus ["v"]`, a callout on `v`, a title), so the closing step still follows a step that has a focus, a callout and a title. Scene 1 now has 7 steps.
2. Expected rows: the open step is index 3 and gains `focus [] 800+800`, because the step before it has `focus ["db"]` and 3.8 counts the dimming of every object (0.17). There is a new test for step 4 (`focus [v] 0+800`, `callout:0 [v] 0+300`, `title [] 0+300`). The closing step is index 5 with unchanged rows. The "nothing new" steps are 0 and 6, the second scene is at 7 and 8, the reduced-motion timeline of the second scene is at 7, and the camera retime is on step 3, with the new focus row. I computed every row by hand from 3.8 before running the tests. All of them hold.
3. "What leaves": it moves to step 5 and uses the texts of the new step 4. The dimming is now checked on `web->api`, a stub at step 4 and a line at step 5, so drawn at both. `web` is not drawn at step 4: it fades in with the `open` action at its brightness of step 5 (3.8, "Appearing under focus").
4. The busy-dots frame moves to step 3, the step that makes `h` busy.
5. A 30 s timeout on the callout DOM test.

`review-logic-frame.test.ts`
6. The B2 test passes `containers: (id, lasting) => (id === "x" ? [lasting.holder] : undefined)`.

`review-logic-api.test.ts`
7. The motion-switch reference is an instance that enters step 3 in full motion without animation and runs the same 150 ms of host time, 134 ms of it on the clock.
8. 30 s timeouts on five DOM tests.

`review-logic-state.test.ts`
9. The reference fold now computes `drawn` by section 5: the innermost open node, its inner objects and its visible stubs. The comparison with the engine includes `drawn`. The generator picks `focus`, `pulse`, `callout` and `camera` from drawn objects, and packet edges from edges with both ends drawn. Under 0.19 the old generator made scenes that the validator rightly rejects, and they were dropped without a word. The first test now also asserts that `validateScene` rejects none of the generated scenes. Round 1 reported that, but no test asserted it.
10. `canonical()` normalises the instance prefix in ids (`rv12s0-hatch`), as `picture()` already does. The url of the error hatch differs between two instances, and should.
11. 60 s timeouts on the two fold tests.

`review-logic-validation.test.ts`: unchanged. Every test in it already agrees with 0.19.

## Findings

Sorted most severe first.

### B1. BLOCKING. A packet may cross what is not drawn while a node is open (3.6, section 5)

- **Where.** `src/templates/flow/check.ts:161` and `:171` test `state.visible`, and `src/templates/flow/state.ts` (`resolveHops`, called from the `moment` hook with `context.visible`) picks edges from `visible`.
- **What goes wrong.** Since 0.18, everything outside the innermost open node "is not drawn … and counts as not visible for 3.6", and `send` is one of the fields 3.6 limits to visible objects. The validator still accepts `{ "open": "api", "send": [{ "path": ["web", "api", "db"] }] }`, and also a packet along a stub (`["web", "api"]`), whose other end is not drawn. The packet is then drawn at full opacity along the top-level routes, inside the picture of the open frame and over its inner flow (`seek(0, 1600)`: `rv-packet` at `translate(177.67 40.89)`, opacity 1). `focus`, `pulse`, `callout` and `camera` are checked against `drawn`, so only `send` slipped through. `visuals/STATUS.md` tells the core that `validateVisual` reports exactly this case, so the core's check during preparation lets such visuals through.
- **Reproduce.** `review2-logic-open.test.ts` › "a packet may not pass nodes that are not drawn while a node is open" and "a packet may not travel along a stub, whose other end is not drawn".
- **Fix should achieve.** Every node of a path, and the edge used for each hop, is checked against `state.drawn`, with the reason and hint `RefChecker.visible` already gives (`while "api" is open, only its inside and its own edges are drawn`). `resolveHops` uses drawn edges too.

### S1. SHOULD. A `show` or `hide` at the step a node opens or closes gets its own `appear` or `disappear` (3.8)

- **Where.** `src/core/seeds.ts:19-36` (`levelCarrier`, `visibilityCarrier`). It returns `{ kind: "template" }` when the gate or the container changes, but not when the template's `drawn` hook does.
- **What goes wrong.** 3.8: "An object that becomes visible or not because the open node changes has no `appear` or `disappear`, even when the step names it in `show` or `hide`: the `open` action carries it." For `{ "open": "api", "hide": ["x"] }` the schedule is `camera`, `open`, `disappear:x (800, 800)`, `disappear:web->x (800, 800)`, with `minMs` 1600 instead of 800. In the frame, `x` and `web->x` stay at full opacity from 400 to 800 ms, after everything else outside has faded and the frame of `api` stands in place, and then fade out from 800 to 1600. The mirror case, `{ "open": null, "show": ["x"] }`, gives `appear:x (800, 800)`. That moves T1 to 1600, so a packet of that step starts 800 ms late and `minMs` grows by 800.
- **Reproduce.** `review2-logic-open.test.ts` › "an object hidden at the step a node opens has no disappear…", "an object shown at the step a node closes has no appear, and its packet does not wait for one", "the object hidden as the node opens fades out in the first half…".
- **Fix should achieve.** An object whose `drawn` value comes from the `drawn` hook at either step, that is, an object that is visible but not drawn at N−1 or at N, is carried by the template (the `open` action), whatever `show` and `hide` say. Its fade then follows the halves of the `open` action.

### S2. SHOULD. While a node is open, showing one of its edges moves the camera at t = 0, with no action (3.4, 3.7, 3.8)

- **Where.** `src/templates/flow/view.ts:608` (`frameBounds`) adds only the stubs drawn at that step. The region stays `open:api`, so `commonSeeds` makes no `camera` action, and `commonFrame` uses p = 1.
- **What goes wrong.** Take `api` open at steps[0] and its hidden edges shown at steps[1]. The world transform is `scale(1.35)` at the end of step 0 and `scale(1.15157)` from t = 0 of step 1 on: a jump with no action carrying it. The frame at (1, 0) is then not "the state of step N−1", and section 13 asks for smooth camera moves. For the top level, `"all"` fits every object, hidden ones included (3.4), and 3.7 says nothing moves when hidden objects appear. The open frame should follow the same rule.
- **Reproduce.** `review2-logic-open.test.ts` › "showing an edge of the open node moves the camera only with an action, never at t = 0".
- **Fix should achieve.** `"all"` while a node is open fits the frame with the stubs of all its edges, hidden ones included. The region then never changes without its value changing.

### S3. SHOULD. The catalog schemas accept what the validator rejects on structure (section 12)

- **Where.** `src/templates/flow/schema.ts` (`nodes`, `edges`, `groups` without `.max`), `src/core/schema.ts` (`dataSchema` without a maximum number of entries), and `src/catalog.ts`. The per-step `stepSchema` cannot hold the number of steps, and nothing else in the file does.
- **What goes wrong.** Checked with ajv on `catalog/flow.json`: the schemas accept 31 nodes on a level, 61 edges, 9 groups, 13 `data` entries, `inside` three levels deep, 0 steps and 25 steps. `validateVisual` rejects every one of them. All are hard limits of 3.9 that JSON Schema can state as `maxItems`, `maxProperties` or `minItems`, except the depth, which needs the recursion unrolled. None of them is a cross-reference rule of 3.5 or 3.6. A core, or a model under constrained decoding, that trusts the schemas produces visuals that fail later. In the other direction I found nothing: every flow example and fixture, and the edge cases I tried, gets the same verdict from both.
- **Reproduce.** `review2-logic-delivery.test.ts` › "nodes, edges and groups of a level have the hard counts of 3.9", "data has at most 12 entries", "the number of steps, 1 to 24, is stated somewhere the core can check".
- **Fix should achieve.** The hard counts live in the zod schemas, so the validator and the catalog share one source. The step count reaches the core in some form: a `maxItems`/`minItems` it can apply to `steps`, or a stated field in the template file.

### S4. SHOULD. Every new template must edit `scripts/catalog.ts` and a builder test (3.10 frame, PLAN rule 5)

- **Where.** `scripts/catalog.ts:9` hard-codes `[["flow", "flow-two-databases.json"]]`, and `buildCatalog` throws `No example for the template "<name>"` for any registered template without an entry. `test/delivery.test.ts:177` hard-codes the same map and asserts `templates.length ≤ 8`, a limit the core dropped on 2026-11-27 at 22:10 (`docs/PLAN.md` on `core`).
- **What goes wrong.** ARCHITECTURE 4.2 step 3 says "Add one line to `src/templates/registry.ts`. Nothing else … changes." In fact `npm run build` fails until the builder also edits `scripts/catalog.ts`, and the ninth registered template fails a builder test. Several builders will edit these two shared files at the same time.
- **Fix should achieve.** The template names its catalog example itself, for example a field of `TemplateSpec`, or a rule such as "the first file `examples/<name>-*.json`". The test reads the registry and drops the `≤ 8`.

### S5. SHOULD. The shared frame freezes the dimming of what disappears (3.8, What leaves)

- **Where.** `src/core/object-frames.ts:84`: `wasDrawn && !isDrawn && visible > 0 ? dimValue(prev, id)`.
- **What goes wrong.** 3.8 exempts only appearing objects from the `focus` action ("Appearing under focus"), and otherwise says the dimming changes with the `focus` action. Two accepted contracts restate this for disappearing objects: `spec/tree.md` 9.1 ("Nodes that disappear fade out while the `focus` action changes their dimming, as every object does (3.8)") and `spec/buckets.md` 9.1 (the same for an item that leaves). The core instead keeps the dimming of step N−1 for the whole fade: in `{ focus: [db] }` then `{ focus: [web], hide: [db] }`, `db` at t = 400 is at visibility 0.5 with dim 0, where the focus action is half done. Every template that follows its contract has to override `dim` in its own frame, for objects the core computes.
- **Reproduce.** `review2-logic-open.test.ts` › "an object that disappears while the focus changes fades out with its dimming carried by the focus action".
- **Fix should achieve.** Disappearing objects mix `prev` and `cur` dimming with the `focus` action, as objects drawn at both steps do.

### S6. SHOULD. ARCHITECTURE 4.1 row 13 tells a template builder something that does not make the camera follow the rows

- **Where.** `ARCHITECTURE.md` 4.1, row 13: "the view gives different bounds at N−1 and N, so the camera follows the move with no `camera` action". `src/core/object-frames.ts:143` sets `p = 1` when there is no `camera` action, and `runtime/viz.ts` `cameraFor` then uses only `bounds(to, { step: N, frame })`.
- **What goes wrong.** A tree builder who gives bounds by step, as the row says, gets a camera that jumps to the places of step N at t = 0 while the rows still move. What works is for the view's `bounds` to read the rows' progress from `at.frame`. That also covers the case of 3.10 point 13 with a `camera` action: new region at the places of N−1 while the camera moves, then carried by the rows. Under reduced motion the template must also set `common.camera.fade` from the rows action if the camera is to cross-fade with them (tree 9.2). None of this is written down. The same row also calls the `region` hook necessary, which it is not.
- **Fix should achieve.** The row says exactly this: bounds depend on `at.frame`, `p` is 1 without a `camera` action, and what to do under reduced motion. Better still, a test template in `test/` that moves rows and checks the camera.

### S7. SHOULD. Scenes within the recommended limits are drawn under 11 px and get the size warning (3.9, section 13)

- **Where.** The budget itself is right: `src/templates/flow/budget.ts` measures the real layout and agrees with the drawing. What it measures is the layout (`src/templates/flow/layout.ts`), which is the picture half.
- **What goes wrong.** `test/fixtures/review-picture/groups-4-down.json`, padded to 4 steps so that it is within every recommended limit (8 nodes, 12 edges, 4 groups, labels of at most 13 characters), is estimated at 118 × 59 and gets the warning. Its labels are drawn at 10.23 px at `"all"` in 1280 × 720 (zoom 0.758 × 13.5 px). The other reviewer's new fixtures show the same: `r2-group-chain` 121 wide, drawn at 10.05 px; `r2-chain-12-long-right` 111 wide, 10.90 px; `r2-chain-12-long-down` 62 high, 10.46 px. Section 13 promises 11 px within the recommended limits, and the warning then tells a model to shorten labels of 13 characters. The rest is as asked: every example and both model-written scenes stay within the budget (`api-created-at` is closest, at 108.9 wide and 11.09 px drawn), and the hard-limit scenes get the warning (both dense fixtures, the generated 30/60/8 scenes in both directions, and the `r2-limit-*` fixtures). Drawn label size is about 0.94 of the predicted `min(1280 / W, 720 / H)` when the width binds and 0.90 when the height binds, because of the camera's padding and title inset. So a picture just under 60 high can still be drawn under 11 px without a warning.
- **Reproduce.** `review2-logic-budget.test.ts` › "a scene within the recommended limits of 3.9 does not get it".
- **Fix should achieve.** The layout keeps such scenes at 11 px or more. That fix belongs to the picture half, and the other reviewer should own it. Then the 110 × 60 margin should cover the runtime's padding, or the estimate should include it.

### N1. NIT. `validateVisual` ignores a field beside `template`, `data` and `steps`

`src/delivery.ts` (`shapeIssues`). `{ template, data, steps, summary: "…" }` passes and the summary is lost without a word. Section 4: unknown fields anywhere are an error. `review2-logic-delivery.test.ts` › "reports a field beside template, data and steps".

### N2. NIT. A `data` with `scenes` turns the visual into a deck

`src/delivery.ts` (`sceneOf`) spreads `data` into the scene, and `isDeckInput` then sees `scenes`. The issues name `data.nodes`, `data.edges`, `template` and `steps` as unknown fields, instead of `data.scenes`. `review2-logic-delivery.test.ts` › "a data with scenes is reported on data.scenes…".

### N3. NIT. INTEGRATION.md: where it is wrong, silent or misleading for a newcomer

I built a page from its HTML block alone, in headless Chromium (`/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/bf072e2b-3948-41c8-b832-e39629be0d4d/scratchpad/site/letter.html`). It loads with one request for the module, no console errors, and leaves nothing in the page. Everything it promises held: step −1 on mount, the picture filling a 960 × 540 container, `goTo` ending within 900 ms (a packet still in flight at 850 ms, gone at 1000 ms), `setRate(4)` winning when it is faster (gone at 700 ms, the repeat back at 1000 ms), `RangeError` for steps 2 and −2, and `destroy` leaving no element, no style and no animation frame. The rough edges:
- The "complete example" calls `goTo(0, { animate: true })`, then `goTo(1, …)`, then `destroy()`, all at load. A page built from it shows an empty box, and the animated `goTo` is cut off at once. Say that the three calls are separate moments of the show.
- The example visual gets a warning ("The scene has 2 steps; 4 to 10 read best."), right below the advice to hand warnings to the copy.
- It is silent on the error `mount` throws (`VizValidationError` with `issues`, exported), on what `validateVisual(...).value` is (the normalised scene, not a `Visual`), on restyling through `.rv-root[data-theme]` and the `--rv-*` variables (section 13), and on `goTo` throwing after `destroy`.

### N4. NIT. ARCHITECTURE: a stale paragraph, and a hazard it does not mention

After the table of section 4, the paragraph "The view implements `SceneView`: … `bounds(region)` …, `anchor(id)` …, `obstacles(frame)` …, `draw(frame, zoom)`" contradicts the table above it. Row 7 does not warn that a mover's `self` shares the arrival map with object ids, so a `self` equal to an object id makes changes on that object wait.

### N5. NIT. The hint for an edge id calls the edge a "line"

`src/core/refs.ts` (`lineHint`): 'The line between "api" and "db": "write" (from "api" to "db"). Use its id.' A flow scene has edges. The `ObjectType` could carry its noun.

### N6. NIT. Small leftovers

`ObjectType.label` is declared and never read (`src/core/objects.ts:9`). `budget.ts:39` repeats 110 and 60 instead of using `SIZE_BUDGET`. `frame.ts:120` keeps the frames running for a busy node that is not drawn. `tick` requests frames for 1100 ms after every run.

### N7. NIT. `core` still imports the template registry (round 1 N9)

`src/core/validate.ts` and `src/core/program.ts` import `templates/index.js`. See the table above.

### N8. NIT. `mount` validates the visual twice

`mountWithHost` calls `validateVisual`, and then `createVizWithHost` calls `validateScene` on the same scene. The size estimate is cached, so this costs only the checks.

## What I covered, point by point

**Point 4, the frame for other templates.** Using only ARCHITECTURE and the code, I wrote a small machine for each of four contracts in `review2-logic-frame.test.ts`. All seven of its tests pass.

- **Buckets.** The `containers` hook gives an item the bucket of the step. The `gate` returns false for an item in no bucket. Focus brightens the items of a focused bucket and dims an item that left it. A change of bucket is carried by the template (`enter` and `leave`), and an item leaves with its bucket's `disappear` when only the bucket changes. A `move` of two segments is a `mover` at T1 (after `appear`), and a `set` on the bucket where a segment ends waits for it.
- **Tree.** `gate` (parent expanded) plus the static containers give "drawn through `hidden` and its ancestors together". An expanding ancestor carries a node even when the step names it in `show`, which is rule 1 of tree 9.1, and a hidden root carries its whole tree. `rows` and the camera that follows them are possible only through `bounds(…, { frame })` (S6).
- **Timeline.** The now line is a `mover` whose one segment arrives at every span and event at the new `now`, and changes on all of them wait. A label that moves with `times` uses `anchor(id, { step, frame })`, while placement uses the settled step.
- **Chart.** A value is gated by having a number. It comes in with its series' `appear` when the series appears (`entering: "appear"`, `visible` 0.5 halfway), and a ghost lasts one step through `moment` and `context.previous`. Bars that grow during `appear` read `entering` and `visible` in the view. For a value whose number and series both arrive at one step, the core's carrier ranks the gate first (template) while chart 8.2 wants the series' `appear`, so the template's `carried` callback has to look up that `appear` itself. That needs no shared edit.

The thirteen points of 3.10 and what carries each: 1 object types, `ObjectType` (`hideable`, `patch`), with `gate` for visibility by a field value, `drawn`/`drawnReason` for "visible but not drawn", and the `carried` callback. 2 lines, `ends`, with `seal` checking `line`. 3 containers, `containers` (static) and the `containers` hook. 4 step fields, the `lasting` hook with its base layer, `moment` with `context.previous`, `leaveOpacity`, and `region`/`resetsCamera`. 5 never dimmed, the template's own frame lists. 6 action kinds, `kinds` and `seeds` with `Timing`, `carries`, and `entering` for the look of `appear`. 7 movers, `Timing` `mover` with `segments[].arrives`, `self` and `waitFor`. 8 numbers, `numberText`. 9 references, `nameable(id, field)` (no step, so step-dependent narrowings like buckets' "no callout on a moving item" go in the template's own check, which is fine). 10 selection text, V2. 11 limits and size, `countLimit`, `checkParallelLines`, `derivedLineId` and the `size` hook. 12 validation errors, `ctx.sink`. 13 rows, `bounds` and `anchor` with `{ step, frame }`, plus a `t0` seed (S6).

Places where a builder would copy shared code, edit a shared file beyond the registry line, or cannot do what 3.10 allows: `scripts/catalog.ts` and `test/delivery.test.ts` (S4); overriding the dimming of what disappears (S5); the camera of point 13, possible but documented wrongly (S6); the drawn-hook carrier (S1, flow only today). The mover `self` hazard is N4. Not judged: selection item types, Tab order and relation roles, which are V2.

**Point 5, what 0.18 and 0.19 changed.** Visibility while open (`drawn` = innermost open node, its inner objects and its visible stubs) matches my reference fold on 60 random scenes (point 2, item 9). References: `focus`, `pulse`, `callout`, `camera` and `open` follow section 5. `send` does not (B1). `"all"` while open fits the frame and its drawn stubs (S2). The `camera` action fires when the innermost open node changes, with the right targets: I checked switches between nested and sibling nodes. `open` targets close innermost first and open outermost first. The open action carries inner and outer objects in its two halves, except for `show` and `hide` at that step (S1). The `focus` action counts undrawn objects. Objects that appear through the open action fade in at their brightness of step N. On the size budget: the hook, the flow estimate from the real layout at 16:9, the wording (it names the measure over, the budget, and what to shorten, leave out or show with `camera`), the path `""`, which `validateVisual` keeps, the examples, the model-written scenes and the hard-limit scenes, all as asked, apart from S7. On the container's shape: the layout is rebuilt only when the rounded aspect changes, and the picture at (N, t) after a resize to another shape and back equals a fresh instance's at that size (`review2-logic-delivery` › resize test).

**Point 6, time and purity.** Under 0.19 the hand tables of V0 round 4 section 2 still hold, because none of their steps uses an outside object while `api` is open. `flow-order-emails` steps[3] and [4] match row by row, and so do `flow-two-databases` steps[2] and the deck's flat steps 3 and 5. Only the frame facts of `seek(3, 7100)` change: now only `api`'s frame, its four inner nodes and three inner edges, and the stubs `web->api`, `api->db` and `api->queue` are drawn, and `db` with its badge is not. At steps[4], what the close brings back fades in during the second half at its step-4 brightness. Both checks are in `review2-logic-open`. The frame at (N, t) is the same by every route I tried: a direct seek, through 0 ms, animated playback, random routes on 6 random scenes, motion switches, a seek before the size arrives, and a resize and back. Callout places are among the things compared (round 1 B1). I did not run `npm run shots` or `npm run perf`.

**Point 7, the delivery layer.** In headless Chromium I mounted every example as a `Visual`. The three flow visuals (including the flow scene of the deck) showed step −1 and took 12 random `goTo` calls with mixed `animate`, then every step in order, with no `error` event and no console error, and `destroy` left the container empty. Every other template's visual makes `mount` throw `VizValidationError` with one issue on `template`, whose hint lists what the build draws. `goTo` meets `max(r, minMs / 900)` with the repeats at rate r, `fullLength` keeps the full schedule, and an animated `goTo` backwards or to a retimed step ends within 900 ms with the picture of `seek(n, minMs + rest)`. Out of range is a `RangeError`. In Node 22 the module imports without a DOM and without a `package.json` beside it. `validateVisual`, `validateScene` and `listSteps` run there, and `mount({}, …)` throws `TypeError`. Path mapping is right for shape, zod, cross-reference and budget issues, apart from N1 and N2. The two catalog files have the core's format: the index has only `name` and `summary`, and the template file has `name`, `summary`, `dataSchema`, `stepSchema` and `example` with `data` and `steps`. `catalog/flow.json` is 13 628 bytes. For the schemas against the validator see S3. INTEGRATION.md is under N3. `onSelect` is accepted and never called, as planned.

**Point 8, code quality of the round-1 fixes.** The new pieces (`StepGraph`, the base layer in `foldStates`, `carries`, `Narrowing`, `checkParallelLines`, the per-step obstacle and placement caches) are small and read clearly. `core` and `layout` touch no DOM. `flow/budget.ts` imports `render/fonts.ts` and `render/measure.ts`, but only their pure parts, so validation runs in Node. I found nothing fitted to the test scenes. Leftovers are in N6, the double validation in N8. `foldStates` resets every object to its base layer before the template's `lasting` hook, so the hook sees derived values and never `set` values. That is right, but ARCHITECTURE row 4 should say it in one sentence.

VERDICT: changes required
