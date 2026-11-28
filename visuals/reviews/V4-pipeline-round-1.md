# V4 review: the pipeline template, round 1

Reviewer: independent review sub-agent. Reviewed: the template `pipeline` on branch `t3/visuals-pipeline-template`, commit `204f0c8` (built on visuals `161178b`, contract 0.24), merged into a checkout of `265fdd2`. I judged it against SPEC 0.25. The changes from 0.24 to 0.25 concern the composition, and no pipeline rule changed.

## Verdict: changes required

| | Count |
|---|---|
| BLOCKING | 4 |
| SHOULD | 5 |
| NIT | 6 |
| Contract sentences proposed (gaps, builder's choice judged right) | 4, plus the ones inside B1, S2 and S3 |
| Review tests | 12 in `test/review-pipeline-contract.test.ts`, **6 fail** |

The three findings that matter most:

1. **B2.** A badge within the hard limit covers the stage's status glyph and overlaps the next stage's badge, so the badge text is cut.
2. **B3.** A lane that the item comes back to is drawn as two frames with the same title, even where one frame fits at least as readably.
3. **B1.** Stage ids `start` and `end` are accepted. `"at": "start"` and `"at": "end"` then name the places and never the stage, so the picture is wrong without any error.

What holds up: validation of section 7 (except B1), with good messages and hints. The state is a pure function of N (jump and play agree). Every action list I computed by hand matches 3.8. Reduced motion works. Seeking into the token's move, across a row turn included, never puts the token on a stage, a label or a glyph. Marks and statuses show in every combination. Both themes are correct. The example and every fixture that passes the budget draw at 11 px or more at 1280×720. Delivery is complete.

## How I checked

- `npx vitest run --maxWorkers=2` (full suite, once): 1078 tests, 1077 pass. `review2-logic-budget.test.ts › a generated scene at the hard limits of one level gets it, right` timed out at 5 s under a load average of about 28, and passes alone (2.0 s). The four "Timeout calling onTaskUpdate" errors are the same load. `tsc --noEmit` and `eslint --max-warnings 0` on the template and its tests are clean. In `gen/`, the two changed test files pass (27 tests).
- Validation: about 50 scenes of my own, each breaking one rule (`at` on a lane, an unknown id, `""`, a number; `show`/`hide` on a stage or a lane; `hidden`, `sublabel` on a lane; a lane `status`; empty `lanes`; a stage without a lane; a stage naming a stage as its lane; shared ids; 17 stages, 6 lanes, a 61-character item; unknown step fields `send`, `open`, `apply`; and others).
- Time: `listSteps` against 3.8 and section 7 by hand for the example and `review-pipeline/cursor-routes.json`: forward, over three stages, to `"end"`, back to `"start"`, with a camera (T0 = T1 = 800), with title, focus, set and mark, the same place again, and back over several stages. I also checked reduced motion and retime.
- Picture: my own Playwright probe on `dist/visuals.js` in Chromium (system UI font here: DejaVu Sans). It seeks to a step and a time, takes a screenshot, and measures every drawn text: font size in px, overlaps, cut by the edge, token against stage bodies, text and glyphs. Scenes: the example at every step at 1280×720 in both themes and at 640×720 and 390×700; all builder fixtures and mine at every step at 1280×720, at the last step in dark, and at 640×720 and 390×700; 40 moments in the middle of moves (row turns, lane changes, the column layout, moves back), and reduced motion. That is 300 pictures in all. I did not run `npm run shots`, because the probe covered more.
- Size budget: 217 generated scenes (4 to 16 stages, 0 to 3 lanes, alternating or in blocks, labels of 12 to 28 characters, sublabels of 0 to 32) that pass the estimate within 15 % of the budget, each drawn at 1280×720 and measured.
- Delivery: `catalog/pipeline.json` and `catalog.json` compared with a fresh `buildCatalog`. The example went through `validateVisual` and `mount`. The summary was compared with the guidance. `vite build` into a scratch directory, compared with the committed `dist/visuals.js`.

## BLOCKING

### B1. Stage ids `start` and `end` are accepted, and then the cursor cannot say what the author meant

`review-pipeline/stage-named-start.json` (stages `start`, `test`, `end`; steps `at: start`, `at: test`, `at: end`) validates with no error. In the picture:

- step 0, `"at": "start"`, leaves the item before the first stage, and the stage `start` stays idle;
- step 2, `"at": "end"`, shows every stage `ok` with the token after the last stage, and the stage `end` is never active;
- the `token` action of step 2 lists `targets: ["end"]`, the stage, although 3.8 gives a move to `"end"` no target (`state.ts` uses `isStage`, `model.position` uses the place).

A model that names its stages "start" and "end" is likely, for a CI run or a request. It gets a false picture and no issue that tells it why. The contract does not forbid these ids, so this is a gap the builder should have raised.

- **Contract sentence (section 7):** "A stage may not have the id `start` or `end`: `at` uses these words for the place before the first stage and the place after the last."
- **What the fix must achieve:** an error on `stages[i].id`, with a hint such as: `Rename the stage, for example "start-runner": "at": "start" names the place before the first stage.` Until the contract has the sentence, the same error closes the hole.
- **Tests:** `review V4: validation › a stage may not be called "start"…`, `…"end" either…` and `…"at": "end" has no target…` (all three fail).

### B2. Badges within the hard limit cover the status glyph and each other

`review-pipeline/badges-hard.json` has four short stages with badges of 21 to 24 characters (the limit is 24, so the scene validates with warnings) and statuses ok, busy, error and off. At 1280×720 in both themes, and at 640 and 390, the probe and the screenshot show:

- each badge is wider than its stage and runs left over the status glyph on the top-left corner. The tick, the busy dots, the error cross and the off slash are hidden under the pill on all four stages;
- the badge of `Get` ("retried four times today") and the badge of `Put` overlap in the gap between the stages. "today" is cut.

See `V4-pipeline-round-1/02-badges-over-glyphs-and-each-other-1280.png`. This breaks section 13: one place for each fact ("any combination shows every fact"), and text is never cut and never overlaps. 3.7 says badges move nothing, but the layout is computed once from every step's badges. The flow layout already reserves badge room (`flow/layout.ts`, `badgeWidth`, `BADGE_ROOM`), and the pipeline does so only for lane badges (`bandRight`).

- **What the fix must achieve:** for every badge a stage has at any step, the pill does not reach the status glyph slot of its own stage (pill left ≥ stage x + glyph radius + a small clearance) and does not reach any other badge, glyph or stage. This can come from a wider column, or from a wider gap after the column, for the widest badge. That one rule also keeps neighbouring pills apart, because each pill then stays inside its own column plus the 8 px overhang.
- **Test:** `review V4: the picture › a badge within the hard limit covers neither…` (fails at 16:9 on `get`).

### B3. A lane that the item comes back to is drawn in two frames where one fits

`test/fixtures/pipeline/limits-8x3.json` (8 stages, 3 lanes; the lane `team` holds `approve`, 4th, and `verify`, 8th) passes the budget. At 1280×720 it draws the runs fold with four bands: CI runner, **On-call engineer**, Kubernetes cluster, **On-call engineer**. One lane appears as two lanes with the same title (`01-lane-in-two-frames-limits-8x3-1280.png`). The same happens at 640×720 (`08-…`).

A placement with every lane as one frame exists with the same columns and fewer bands: CI runner (build, test, push in columns 0 to 2), On-call engineer (approve in column 3 and verify in column 0, in one row), Kubernetes cluster (migrate, canary, promote in columns 3 to 1). That is three bands instead of four, so its text is at least as large. Section 13 says "A group is drawn as one frame wherever such a placement allows it, and in parts only otherwise". The brief lists "a lane drawn in parts where it could be whole".

The cause is in the two folds the builder chose. `blocks` cuts every lane into blocks. `runs` starts a new part whenever the lane changes, so a lane that comes back gets a second part even when its band has free columns. In one column (390×700) a returning lane cannot be whole, and that is fine.

- **What the fix must achieve:** among the readable candidates, a placement with every lane as one band whenever one exists. Example: a "whole lanes" fold with one band per lane in author order, columns from the serpentine of the stage order, and a second row inside a band only where two of its stages share a column. `limits-8x3` at 16:9 (estimating measure) and at 1280×720 in Chromium then draws three frames with labels of at least 11 px. Check that the whole-lane candidate also wins for `lanes-jumps`, `statuses-marks` and the example.
- **Test:** `review V4: the picture › limits-8x3 at 16:9: the lane the item returns to stays one frame…` (fails: `team` has 2 parts).

### B4. A `set` of another key on a stage takes its derived status away from the token

3.8 says the `token` action "carries the stage statuses the cursor derives". In a step that moves the cursor past `queue` and sets only `queue`'s badge (`{ at: "run", set: { queue: { badge: "3 jobs" } } }`), `queue`'s status change idle → ok rides `set:queue` instead. `core/object-frames.ts` takes the object's own `set:<id>` action for every key as soon as one exists, and asks the template's `carries` hook only when there is none.

With the default schedule both start at T0 = T1, so nothing shows. With `retime(n, { token: 1000 })`, which the core uses to follow the narration, `queue` turns ok during 0 to 800 ms, before the token starts. That is a wrong time. It also happens with `label` or `sublabel` patches.

- **What the fix must achieve:** a stage's derived status follows the token whenever the step's patch for that stage has no `status`. The own `set` action carries only the keys its patch names. The fix is in `core/object-frames.ts`, a shared file, so it goes through the orchestrator (ARCHITECTURE 4.2, point 3).
- **Test:** `review V4: time › the token carries the status the cursor derives even on a stage whose badge a step sets` (fails: `p` is 1 at t = 900 with the token retimed to 1000).

## SHOULD

### S1. The size estimate is not a safe bound in Chromium

Of the 217 generated scenes that pass the estimate within 15 % of the budget, **20 are drawn at 1280×720 with labels under 11 px** (10.74 to 10.97) and sublabels just under 10 px (9.92 to 9.99). The worst cases are 6 to 7 stages alternating over 3 lanes, 12 stages over 2 lanes, and 16 stages over 3 lanes. Three are kept as `test/fixtures/review-pipeline/budget-edge-*.json`. For example, `budget-edge-7x3-alternating` is estimated at 107.7 × 38.8 label sizes and drawn at 10.74 px (`04-passes-budget-drawn-at-10.7px.png`).

The Chromium layout is about 4.7 % wider than the estimated one. The estimating measure is narrower than the UI font here (DejaVu Sans, bold for labels, lane titles and the item). The item's text counts three times in the width: the start slot, the end slot, and the minimum column width. The undershoot is small and depends on the font, but section 13 promises 11 px for every scene that passes.

The builder's note is confirmed and harmless. The example is estimated as one row (`blocks/7`, zoom 0.934), while Chromium draws `runs/4` (14.8 px). The browser chooses the fold with the larger text, so that difference never lowers the size.

- **What the fix must achieve:** a scene that passes the estimate is drawn at 11 px or more in Chromium with DejaVu Sans. One way is to estimate with a pessimistic measure or a margin of at least 5 % on the text widths. The three `budget-edge-*` fixtures then either warn or draw at 11 px or more. The flow uses the same estimating measure, so the orchestrator may want the same check there.

### S2. On a move over several stages, every status changes from the start of the move

Section 7 gives a stage before the cursor `ok`, and 3.8 lets the token carry those statuses. The builder fades them all over the one 800 ms move. On a move from `fraud` to `"end"`, at t = 300 the token is still at the row turn, but the ticks of `Write the ledger`, `Send to the bank` and `Notify the user` already show (`03-statuses-ahead-of-the-token-t300.png`). The picture says the last stages finished before the item reached them.

This is right by the letter of the contract but not by "motion with meaning" (section 13), so it is a gap.

- **Contract sentence (section 7), for example:** "When the token passes several stages in one move, the status the cursor derives for each stage changes while the token reaches that stage; a stage the token leaves changes from the start of the move."
- **What the fix must achieve:** then, in a seek into a multi-stage move, no stage ahead of the token shows its new status.

### S3. `set`, `mark` and `pulse` on the stage where the token arrives do not wait for it

This is right by the contract: section 7 declares no waiting, and 3.10 point 7 makes waiting optional. But the guidance teaches "set the failing stage to `error` at the step where it fails", usually in the same step as `at` on that stage. The hatch, the cross and the pulse then appear at T0, while the token is still on its way (`retry.json` step 2, `cursor-routes` step 5).

- **Contract sentence (section 7):** "A `set`, `mark` or `pulse` on the stage where the token's move ends waits for the move, as a waiting change waits for a packet (3.10 point 7)."
- **What the fix must achieve:** after that sentence, the builder declares the arrival (`arrives: [stage]` on the mover). The step's `minMs` then grows by 300 ms where it applies.

### S4. With lanes, the recommended limits often fail the budget, and the warning's advice does not help

With 3 lanes and an item that changes lane at every stage (a sign-in, a request crossing services), the estimate is over the budget for **every** 8-stage scene, even with 12-character labels. A 6-stage scene is over with labels of 20 characters, or of 12 with sublabels.

`review-pipeline/lanes-alternating.json` (8 stages, 3 lanes, every text within the recommended lengths) is drawn at 6.9 px at 1280×720, with the top and bottom thirds of the picture empty. Its warning advises "Make the pipeline narrower: shorten the longest stage labels…". Shortening does not get it under the budget, so a model following the advice loops. The guidance teaches "up to three lanes" and "at most eight stages" without this caveat.

- **What the fix must achieve:** the warning names what does help when the width comes from the number of stages in one row of lanes ("use fewer stages, or let the item change lane less often"). The guidance states the measured cap for alternating lanes (the builder measures it, about 5 to 6 stages). The whole-lane fold of B3 may lift some of these cases. The builder re-measures after it.

### S5. The `blocks` fold puts neighbouring stages at opposite ends of the picture

In `blocks`, the line from the last stage of one block to the first stage of the next runs down beside every lane row in between. In `limit-16x5` (over the budget, 5 lanes) the line from `validate` to `dedupe` spans almost the full height. The step camera on the three neighbours `validate`, `dedupe` and `write` then shows them at **8.6 px** (`07-camera-on-neighbours-8.6px.png`).

Over the budget, 3.9 and 13 rely on the steps' cameras to keep the text they show readable. Here they cannot, because the layout separates neighbours. 13 also says the line that joins two rows is short.

- **What the fix must achieve:** a block turn joins adjacent rows. One way is to order the lanes of every second block in reverse, so that the turn connects the same lane, or adjacent lanes. A camera on three consecutive stages of `limit-16x5` then shows them at 11 px or more.

## NIT

- **N1. A callout leader lands on a connector's arrowhead.** `lanes-alternating` step 3: the callout on `consent` sits on the left, and its leader dot is exactly where the connector from `authorize` enters (`06-callout-leader-on-arrowhead.png`). Leaders end at the middle of a stage's side, which is where connectors enter. Either anchor stage callouts away from connector ends, or treat connector ends as obstacles for the leader's end.
- **N2. U-turn connectors leave the lane frame where a straight drop would do.** When the next stage sits directly below (runs fold at a lane change or a turn in the edge column), the connector goes out past the band edge and comes back (`08-u-turn-outside-lane-640.png`; `badges-everywhere` at 1280: `Render` to `Sign`). A U-turn could at least stay inside the band.
- **N3. In the one-column layout the token sits on the connector, and the column is pushed right.** At 390×700 the resting token covers the line between its stage and the next. The start slot and the left swing leave about a quarter of the width empty beside a 9 px picture. The column could be centred, with the start place above the first stage. This is minor, because the picture is limited by its height.
- **N4. During a move from column 0 down into a lower lane, the token briefly passes over the end of a lane title.** Seen in `lanes-jumps` step 2: the token travels down through "Our application server". It is transient, and the token has its halo.
- **N5. `"at": ""` gives "must not be empty" with no hint.** The other `at` errors list the places. This one could too.
- **N6. The guidance says "Stages run in array order, left to right".** With folding, every second row reads right to left. Say "in reading order; a long pipeline continues in the next row".

## The builder's choices, judged

| Choice | Judgment |
|---|---|
| The token waits on a track below and left of the first stage | **Right.** Section 7 says "to the left", and 13 says "just below the cursor stage, outside its body". |
| At `"end"` the token sits after the last stage in the reading direction of its row | **Right picture, gap in the contract.** Section 7 says "to the right of the last stage", which is wrong for a row read right to left (`05-token-at-end-left-of-last-stage.png`; the arrows make the left side read as "after"). Sentence: *"At `"start"` the token waits before the first stage and at `"end"` after the last stage, each in the reading direction of its row; when the stages continue in a next row, that row reads the other way."* |
| When the cursor moves back, the token fades out, then in | **Right, gap.** 3.10 point 7 only defines a move that travels. Sentence: *"When the cursor moves back, the token does not travel: it fades out at its old place during the first half of the `token` action and fades in at the new place during the second half; with reduced motion both fades run together in 200 ms."* |
| Derived statuses change with the token over its one 800 ms move | **Right by the letter of 3.8, misleading on moves over several stages.** See S2, and B4 for the case where it does not hold. |
| `set`, `mark`, `pulse` do not wait for the token | **Right by the contract, gap.** See S3. |
| Connectors are not objects | **Right.** Section 7 defines stages and lanes only. Dimming them as the dimmer of their two stages matches focus rule 4. Gap sentence: *"Each stage after the first has an arrow from the stage before it. The arrows belong to the picture and are not objects: steps cannot name them, and an arrow is dimmed unless both its stages are bright."* |
| Rows read alternately left to right and right to left | **Right.** Section 13 requires the line that joins two rows to be short. The guidance wording needs N6. |
| A narrow container gets one column | **Right.** 13 says the layout uses the height. See N3. |
| A fold either cuts all lanes into blocks or folds a lane inside its own frame | **Fault.** It misses whole-lane placements for a lane the item returns to (B3), and the block turn separates neighbours (S5). |
| Own errors for empty `lanes`, `at` naming a lane, `show`/`hide` naming a stage or a lane | **Right.** One error each, with hints that repair the scene: the lane's stages for `at`; "move the item with `at`, set a skipped stage to `off`" for `show`/`hide`. One error is missing: B1. |

One more gap: **section 7 states no size estimate.** 3.9 says the others are estimated "as their section or file says", and 3.10 point 11 asks for it. The builder estimates from its layout, as the flow does. Sentence: *"**Size at `"all"`.** For the size budget of 3.9 the pipeline is estimated as the flow is, from the layout this build draws for 16:9 with the estimating measure, the token's places included (before the first stage, and after the last when a step names `"end"`)."* Together with S1, the orchestrator may want to say how pessimistic that measure is.

## Delivery and the builder's edits outside its folder

- `catalog/pipeline.json` and `catalog.json` are byte-equal to a fresh `buildCatalog`. The file has the core's five keys and is 8.6 kB. Its `summary` equals the `## Summary` of `gen/guidance/pipeline.md` and the entry in `catalog.json`. The example passes `validateVisual` with no warning, mounts, and `goTo` reaches every step (review test passes). `dataSchema` and `stepSchema` come from the template's zod schema. `at` is a string, which is right, since the place names are checked by `validateScene`.
- Outside `src/templates/pipeline/` the builder touched: `src/templates/registry.ts` (one line), `catalog.json`, `catalog/pipeline.json`, `playground/main.ts` (adds the pipeline fixtures to the list), `scripts/shots.ts` (one source line), the fixtures and tests of the template, the four earlier tests, and `dist/visuals.js`. The builder did not name the last file, but it is the build output section 12 requires, and it is byte-identical to a fresh `vite build` of the merged source. Nothing else was touched.
- The four earlier tests changed only what a second drawn template requires:
  - `review3-logic-delivery` now expects the index to list every registered template, flow first;
  - `validate.test` skips every drawn template instead of only `flow`;
  - `review3-offered` uses `table` as the template the catalog does not offer, and lists the offered ones;
  - `review3-prompts` checks that the outline mentions no template the library does not offer, instead of "only flow".

  Each keeps its original intent.

## Files

- Report: `visuals/reviews/V4-pipeline-round-1.md`.
- Screenshots: `visuals/reviews/V4-pipeline-round-1/01-…08-…png` (all 1280×720 except 08, which is 640×720; all under 70 kB).
- Tests: `visuals/test/review-pipeline-contract.test.ts`, 12 tests, 6 fail (B1 ×3, B2, B3, B4).
- Fixtures: `visuals/test/fixtures/review-pipeline/`:
  - `cursor-routes.json`: every route of the cursor;
  - `stage-named-start.json`: B1;
  - `lanes-alternating.json`: S4, N1;
  - `badges-everywhere.json`: recommended badges with every status and mark;
  - `badges-hard.json`: B2;
  - `budget-edge-7x3-alternating.json`, `budget-edge-6x3-alternating.json` and `budget-edge-16x3.json`: S1. They are reproducible in Chromium only.
