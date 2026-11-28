# V1 review, the picture, round 2

Second-round reviewer of the picture half of stage V1: layout, drawing, the visual language, motion as it looks, themes, speed. I wrote neither the code nor the first reviews. Judged against `visuals/SPEC.md` 0.19 (sections 3.4, 3.5, 3.7, 3.8, 3.9 with the size budget, 5, 9 and 13), `visuals/reviews/V1-picture-round-1.md` and `ARCHITECTURE.md`.

Pictures of every fault that is not gone are in `visuals/reviews/V1-picture-round-2/` (19 files). My new stress scenes are `visuals/test/fixtures/review-picture/r2-*.json` (12 files, all pass `validateScene`). Step numbers are flat indexes as in `shots/`; "at 50 %" means `seek(n, round(minMs × 0.5))`. All pictures are 1280 × 720 unless said otherwise.

What I ran: `npm run build` (clean), `npm run shots` (740 pictures, no page errors), then `npm run shots -- r2-` for my scenes (448 more, no page errors). I looked at all 1188 pictures: every light picture in 2 × 2 or 3 × 3 contact sheets, every dark picture in 5 × 5 sheets, and single frames or crops at 2 to 4 × wherever something looked wrong. I drove the playground (`vite --port 5617`) with a Playwright script: step clicks, play and pause, a scrubber click and a drag, rates 0.25 and 2, eleven jumps in random order, next and prev after a jump, a theme switch 50 ms into a packet, a motion switch, resizes during an animation to 600 × 900, 2400 × 900, 900 × 1600, 320 × 400 and 200 × 200, and quick example switches. No console errors, one `.rv-root`, one style element at the end. Other threads ran headless browsers on the same 4-core machine throughout (load 4 to 6), so every frame rate below is pessimistic.

Not reported, as in round 1: room kept in group frames for hidden members, the placeholder card, the 1.35 camera cap, and selection, hover, keyboard focus, pointing, the viewer's pan, zoom and opening, which V1 does not draw.

## Round 1, finding by finding

| Round 1 | Now | Evidence (same scene, step and moment) |
|---|---|---|
| B1 packets beside their line | **gone** | Packets travel centred on their own line in every example. The fix introduced B1 below: where a packet would cover anything, it fades out |
| B2 packets under node bodies, labels cut | **gone** | Packets are drawn above the nodes and stop at the outline. Not cut at any node kind, status or dimming (`packet-through-dimmed` step 1) |
| B3 wide scenes far too small | **partly** | Node labels: `model-frontend-time-format` 12.1 px (was 6), `chain-9` 16.2 and 18.2 (was 8), `kinds-status-marks` 16.3 (was 6). Edge labels and group titles on the model scenes are still 9.8 to 10.3 px (B3 below). `dense-30x60` is still 4 to 5 px and now gets the size-budget warning: `dense-30x60-all.png` |
| B4 inner flow far below full size | **gone** | `inner-8-depth2-down` step 1: inner labels 13.3 px, the frame hugs the flow |
| B5 title bar outside the frame | **gone** | Frames, title bars, rules and signs are at one scale at every depth |
| B6 outer levels and hatch magnified | **gone** | Nothing outside the open node is drawn; the hatch keeps its screen spacing at depth 2 |
| B7 dimmed object composited in parts | **gone** | `combos` step 0: "3 errors" on the dimmed node reads clean at 50 % and at the end |
| B8 lines through frames and titles | **gone** | `groups-4-right` step −1, `model-api-created-at` all steps |
| B9 callouts cover text | **partly** | The three round-1 cases are gone. New cases on a model-written scene: B2 below |
| S1 arrowheads detached, edges end on the box | **partly** | Open-frame arrows and the cloud are fixed. A person with several edges on one side gets ports below its figure, so the lines start in empty space: S5 below |
| S2 name unreadable during the morph | **partly** | The name stays at its size. The morph has other faults now: S2 below |
| S3 ports crowd arrowheads | **gone** | `hub-12-right`, `hub-12-down` |
| S4 parallel runs on top of each other | **partly** | The fan in `callouts-packets` and SELECT/evict in `deck-catalog-cache` are fixed. `dense-30x60-*` still bundle (`dense-30x60-down-bundles.png`), and the fold adds bundles of its own at the recommended counts: S1 below |
| S5 badge of a person covers the head | **gone** | `combos`, `kinds-status-marks` |
| S6 two visuals share one hatch | **gone** | Measured: the light root fills with `#rv1s0-hatch`, the dark root with `#rv2s0-hatch` |
| S7 host page styles leak in | **partly** | The round-1 hostile CSS no longer changes anything (viewBox 1280 × 720, text intact). A host `transition` rule still leaks: S8 below |
| S8 frame time at the hard limits | **not gone** | `npm run perf`: 14.1 to 23.0 fps during focus, camera and open on the hard-limit scenes (the builder's own account). The examples now lose frames during camera moves: S6 below |
| S9 weak middle-tone and packet text | **gone** | `off` label 5.40 : 1 (light), 5.92 (dark); request packet 5.34 and 5.57; response 6.05 and 4.80 |
| S10 reduced-motion camera blinks empty | **gone** | `flow-order-emails` step 5, reduced: a cross-fade at 0, 50, 100, 150, 200 ms, never blank |
| S11 long edges wobble | **gone** | Routes are straight runs with rounded corners |
| N1 active status is a ring | **gone** | A filled accent disc, `glyphs.ts:73` |
| N2 accent on the title rule | **gone** | `.rv-title-rule` uses `--rv-frame-line` |
| N3 pulse ring is a box | **gone** | Rings follow the silhouette |
| N4 dead code, numbers without a name | **partly** | The dead code is gone and the shape numbers are named (`PERSON`, `CLOUD`, `PACKET`, `FRAME`, `STUB`). The new layout and callout code has unnamed numbers again: N3 below |
| N5 playground clock and scrubber | **partly** | A scrubber click now sets thumb, clock and picture together (770 ms in all three); step −1 shows 0 ms; steps are named. The clock is still the playground's estimate, not the library's time |

| Round-1 picture | Now |
|---|---|
| `arrow-detached-cloud.png` | gone |
| `arrow-detached-open-frame.png` | gone |
| `callout-covers-group-title.png` | gone |
| `callout-leader-through-label.png` | gone (the leader now passes 15 px left of SELECT) |
| `dense-30x60-all.png` | **not gone**: `dense-30x60-all.png` (warned by the size budget) |
| `dimmed-badge-struck-person-badge.png` | gone |
| `edge-end-person-and-wobble.png` | gone |
| `fan-lines-and-packets.png` | gone (the same scene has a different fault: `person-fan-lines-from-void.png`, S5) |
| `hatch-and-labels-scaled-depth2.png` | gone |
| `hostile-page-css.png` | gone for that CSS; a `transition` rule still leaks: `host-transition-rule-seek.png` |
| `hub-arrowheads-badge.png` | gone |
| `inner-flow-unreadable-down.png` | gone |
| `line-clips-node-corner.png` | gone |
| `line-through-group-title.png` | gone |
| `lines-overlap-select-evict.png` | gone |
| `open-frame-title-outside.png` | gone |
| `open-morph-0-900ms.png` | **partly**: the name is readable; `open-morph-double-outline-200ms.png`, `open-morph-mark-on-title-300ms.png` |
| `outer-labels-giant-open.png` | gone |
| `packet-label-cut-by-node.png` | gone |
| `packet-on-group-title-down.png` | gone (the packet now fades there instead, B1) |
| `packet-on-insert-line-down.png` | gone (fades instead, B1) |
| `packet-on-neighbour-inner.png` | gone |
| `packet-over-dimmed-off-person.png` | gone |
| `packet-over-edge-label.png` | gone |
| `reduced-camera-blank.png` | gone |
| `tiny-text-chain-9.png` | gone (18.2 px) |
| `tiny-text-model-scene.png` | **partly**: node labels 12.1 px, edge labels 10.3 px; `edge-labels-under-11px-model-scene.png` shows the same on the other model scene |
| `two-visuals-hatch.png` | gone |

## Findings

### B1. BLOCKING: packets are invisible for a large part of their flight

The fix for round-1 B1 makes a packet fade out wherever its rectangle would touch anything other than its own line and ends: another edge's line or label, a group outline or title, a node, the open frame (`src/templates/flow/view.ts:734` `field`, `:809` `blocked[i] = field.hits(...)`, `:852` `opacity: packet.opacity * endFade * clear`, `TRACK.fadeClear` 12 at `:24`). A line that merely crosses the path counts, and so does every neighbouring line at a node side with several ports, which are 22 units apart while a packet is 18 high plus margins. On real scenes the packet is therefore gone near most nodes and at every crossing.

Measured by sampling the opacity every 25 ms of every flight on the three examples and the two model-written scenes (all within the recommended limits): packets are under 50 % opacity for **45 %** of their flight and under 10 % for **31 %**.

- `model-api-created-at` step 1, the step's only packet, "title, description": under 10 % for 79 % of its 1200 ms; it shows for about 250 ms around 600 ms and is gone again before it reaches `create_item` (`packet-invisible-most-of-flight.png`, frames at 150 to 900 ms). Steps 7 and 8 "skip 0, limit 100": 85 % and 83 % invisible. Step 7 "newest first": 67 %.
- `flow-order-emails` step 5 "send email": invisible from Mailer until 2400 ms, visible in the middle of the line, gone again before Email service (`packet-appears-midline-main-example.png`, 2100 to 3100 ms). It reads as a packet that appears out of nowhere halfway and is lost before it arrives, and the waiting change on Email service then fires with nothing in view. Step 5 "order.created" and step 6 "retry": 56 to 63 % under half opacity.
- `model-frontend-time-format` steps 3 and 8 "setHour12(false)", step 5 "hour12 = false": 63 % under half opacity.

3.8 says a packet is drawn from its start to its end, and section 13 makes packets the moving sign of what travels; the narrator speaks over exactly this motion. The fix should achieve that a packet is plainly visible for nearly all of its flight (as a measure: at full opacity for at least 80 % of it, and visible at both ends of each hop so that it is seen to leave and to arrive). Crossing another line at an angle and passing over a frame outline are harmless and should not fade it; the cases round 1 named (sitting along a neighbouring line, on another edge's label, on a frame title) are better solved by spacing and routing, or by drawing the packet with a halo of the background so that what is under it stays legible, than by hiding the packet.

### B2. BLOCKING: callouts are placed partly outside the picture, and a leader runs through a node's text

`model-frontend-time-format` (model-written, 10 nodes, 11 edges, no size-budget warning):

- Step 9, every moment, both themes: the callout on `formatDate` sits at the left edge with its text cut: "is labels wait for the next data / nder; tooltips update at hover" (`callout-cut-left-edge.png`).
- Step 6, every moment, both themes: the callout on `formatDate` hangs off the bottom edge ("Axis labels, BarChart tooltips, / annotations" cut), and its 130 px leader runs straight through the `useLocale` node, across its sublabel "timeFormat" (`callout-cut-bottom-leader-through-label.png`).
- The same happens on my 12-node scenes: `r2-limit-down` step 1 and `r2-limit-groups-down` step 1, a callout cut at the bottom-left.

Cause: in `src/runtime/hud.ts:20` a pixel outside the picture costs `PLACE.outside` = 50 while touching any obstacle costs `PLACE.hard` = 1e6, so a bubble of 250 × 40 entirely off-screen (500 000) beats one that touches a single label; the picture bounds (`viz.ts:640`) are a soft cost, not a limit. Section 13 says text is never cut and never overlaps. The fix should achieve that a callout is always wholly inside the picture and its leader crosses no text; when no free place exists near the anchor, look further out across the whole picture, and only then accept covering lines or empty node area, never text and never the picture edge.

### B3. BLOCKING (or a ruling): edge labels and group titles are drawn under 11 px on scenes within the size budget

The readability rule and the size budget are both built on the node label (13.5 px): `SPACING.readableZoom = 11 / 13.5` (`src/layout/layered.ts:102`) and `unit = TEXT.label.size` (`src/templates/flow/budget.ts:28`). Edge labels and group titles are 11.5 px, sublabels 11 to 11.5 px. So a scene exactly at the budget draws its node labels at 11 px and its edge labels at 9.4 px. Measured at `"all"` in 1280 × 720, on scenes that get no size-budget warning:

| Scene | Node label | Edge label | Group title | Sublabel |
|---|---|---|---|---|
| `model-api-created-at` | 11.5 | **9.8** | **9.8** | 9.4 |
| `model-frontend-time-format` | 12.1 | **10.3** | **10.3** | 9.8 |
| `groups-4-right` | 12.5 | **10.7** | **10.7** | – |
| `long-text-right` | 11.4 | **9.7** | – | 9.7 |

The two model-written scenes are the ones that count here (their only warnings are a sublabel of 33 and 38 characters, a long note and a long summary); `long-text-right` is above the recommended label length and `groups-4-right` has two steps, so those two only show that the gap is general. `edge-labels-under-11px-model-scene.png`. Section 13 says such a scene "draws its labels at 11 px or more", and an edge's `label` and a group's `label` are labels by 3.2. In these scenes the edge labels carry the story ("session.commit", "response_model=ItemPublic"). The fix should achieve that every label, edge labels and group titles included, is at least 11 px whenever the size budget passes: either measure the budget and the fold's target in the smallest label size, or draw edge labels and group titles at the node label's size. If the orchestrator rules that "labels" in section 13 means node labels only, this becomes a SHOULD.

### S1. SHOULD: the fold's wrap lanes bundle into strands that cannot be followed, and can take a camera's edge off the picture

Every edge between two bands gets its own lane in the right margin, its own lane in the left margin and its own lane in the gutter, `SPACING.laneGap` = 14 apart (`layered.ts:1443`, `:1467`, `:1468`). The scenes at the recommended counts (12 nodes, 16 edges, labels of 28 characters, my `r2-limit-*`) wrap 6 to 10 edges, so the gutters and both margins carry 6 to 10 parallel strands 8 px apart on screen, in mixed styles, that the eye cannot follow from one end to the other (`limit-12x16-right-8px.png`, `limit-12x16-groups-down-6px.png`). With a camera list the problem gets worse: `r2-limit-right` step 3 names Public API gateway and Stock level cache, which the fold put in different bands; the edge between them leaves the gateway to the right and off the picture, and enters the cache from the left edge, with six unrelated lanes between them (`fold-gutter-camera-limit-right.png`). On the main example the fold is mild but already sends "HTTPS" and the back edge "email" around the whole Backend group; "email" is about three picture widths long (`fold-lines-around-picture.png`).

These scenes are over the size budget, hence SHOULD. Direction stays readable on folded chains (rows continue like lines of text, columns like newspaper columns: `chain-9-right`, `chain-9-down`), lines around the fold go through no frame and over no label in any picture, and no fold splits a group (S4 is the price of that). The fix should achieve that wrapped edges between the same pair of bands share or merge lanes, that lanes keep a spacing the eye can follow at the zoom the scene is drawn at, and that a fold does not separate the ends of an edge that a step names together, or that its camera then shows the route.

### S2. SHOULD: the open and close morph shows double outlines, a glyph over the title, and the scene through the growing frame

`flow-order-emails` step 3, `open-morph-double-outline-200ms.png` and `open-morph-mark-on-title-300ms.png`:

- 100 to 350 ms: the old dashed body outline fades linearly while the growing frame outline fades in (`view.ts:260`), so two dashed outlines are drawn, one inside the other, and the frame's fill comes in with the same ramp (`:247`), so the fading Backend group, its title and the neighbouring nodes show through the frame.
- 100 ms: the name "Orders API" sits on the node's top border line.
- 250 to 350 ms: the mark glyph (the changed tilde) covers the last letter of the title, "Orders AP~". The glyph moves linearly from the body corner to the place after the final title (`markOpen`, `:322`, built from the final width `titleWidth` at `:279`) while the label moves and shrinks on its own path. Closing shows the same: `inner-8-depth2-right` step 4 at 25 %, "Order servic~", and `r2-open-depth2` step 4 at 25 %.
- From 400 ms the empty frame stands alone until the inside fades in; that is the contract and reads well.

What is drawn once the node is open is right: the frame hugs the inner flow, the path title at depth 2 wraps inside the bar (`r2-open-depth2`), stubs sit on the side of their edge with the edge's label, mark and status (changed, added, removed with strike, active chevron, error cross, off slash), five stubs on one side are spaced, and a stub to a hidden node appears only when that node is shown (`r2-open-stubs` steps 1 and 2). The fix should achieve one outline at every moment of the morph, a frame that hides what is behind it as soon as it covers it, and the mark glyph placed relative to the label's current right end.

### S3. SHOULD: in a pane that is not wide, the picture does not use the container's shape

3.7 lets the layout use the container's shape so that the picture fills it, and `layoutAspect` steps the shape in 1.25 ratios, but the only lever is cutting rows of a `right` flow (or columns of a `down` flow) between units. Measured smallest node label and the share of the height used:

| Scene | 1280 × 720 | 640 × 720 (a pane beside a browser) | 1280 × 400 | 400 × 700 |
|---|---|---|---|---|
| `flow-order-emails` | 13.4 px, 61 % | **7.3 px, 39 %** | 10.9 px, 53 % | **4.2 px, 23 %** |
| `flow-two-databases` | 16.8, 81 % | 16.8, 81 % | 8.1, 70 % | 10.6, 52 % |
| `model-api-created-at` | 11.5, 55 % | 6.8, 80 % | 9.0, 78 % | 3.9, 48 % |
| `model-frontend-time-format` | 12.1, 79 % | 6.8, 48 % | 9.8, 66 % | 4.3, 42 % |
| `r2-chain-12-long-right` | 11.0, 58 % | 8.0, 68 % | 8.2, 50 % | 4.6, 40 % |

`pane-640x720-order-emails.png`: the main example in a 640 × 720 pane uses 39 % of the height at 7.3 px; the Backend group alone is wider than the pane and cannot be cut. The fix should achieve that a scene within the budget stays near 11 px in a half-width pane, for example by letting a `right` flow stack its ranks downward when the container is taller than wide, as `down` would.

### S4. SHOULD: a group is never cut by a fold, so a long group caps the zoom

`rankNodes` puts breaks only between units, and a group is one unit (`layered.ts:298`). `r2-group-chain` (12 nodes, a chain of six inside one group, six outside): 9.5 px, 32 % of the height, one row (`group-cannot-fold.png`). `model-api-created-at` uses 55 % of the height for the same reason (its Backend group spans the ranks). The size-budget warning on `r2-group-chain` advises shortening labels, leaving out nodes or using `inside`, but not the change that would help, splitting or dropping the group. The fix should achieve that a long group can continue in the next row as a frame in two parts, or that the warning names the group as the cause.

### S5. SHOULD: a person with several edges on one side draws lines that start in empty space

`callouts-packets` step −1 and every step: Node 0 is a person with eight outgoing edges. `growForPorts` grows its box to fit eight ports, `assignPorts` spreads them over the whole height, and `attachFor` for a person returns, below the shoulders, the side of the label (`src/templates/flow/layout.ts:172`), so the edges to Nodes 4 to 7 leave from blank space 40 to 160 px below the figure and its name (`person-fan-lines-from-void.png`). Round 1 asked that a line touch the silhouette it belongs to. The fix should achieve that every port of a person lies on the figure, spreading edges along the figure's side or merging them into a short trunk.

### S6. SHOULD: frame rate drops during camera moves and opening on the examples, and collapses at the recommended counts with groups

On the examples and model scenes, focus fades now hold 58 to 60 fps. Camera moves and opening do not: 44.6 to 52.5 fps with 14 to 30 % of frames over 25 ms (table below). The main thread spends 1.6 to 5.4 ms per frame on these scenes (script 0.6 to 1.3 ms, style 0.1 ms, layout 0.05 to 1.8 ms), so the rest of each 20 to 33 ms frame is paint and raster: every camera frame changes the transform of the world group (`viz.ts:599`), and the whole SVG is rasterised again. At the recommended counts it is much worse: `r2-limit-groups-down` (12 nodes, 16 edges, 4 groups) runs focus fades at 17.6 fps and camera moves at 11.4 fps, with 5 ms of script per frame. The fix should achieve 60 fps with under 5 % long frames during camera and open on the examples, for instance by rasterising the scene once per zoom level and moving it as a composited layer during the move.

### S7. SHOULD: with six callouts, a leader runs under another callout

`r2-callouts-full` step 1, 12 nodes and six callouts (above the recommended three): the leader of "Product pages read stock from the cache…" runs under the bubble "Validation happens before any write." and out at its bottom, so it looks as if that bubble points at the other one (`six-callouts-leader-under-bubble.png`). `place` checks a new bubble against the bubbles already placed but checks no leader against them, new or old (`hud.ts:145`). The fix should test each leader against every other bubble, both ways.

### S8. SHOULD: a host page's `transition` rule animates the picture

A page with `* { transition: all .6s ease }` (common in site templates): `seek(5, minMs)` from step 1 shows step 1's dimming and camera for about 0.6 s, sliding towards step 5 (`host-transition-rule-seek.png`, 1.5 s after the seek; measured `transition-duration: 0.6s` on `.rv-world` and a node at opacity 0.73). 3.3 says a jump is instant, and seek must draw exactly the frame asked for. `.rv-root *` resets text properties (`src/render/theme.ts:37`) but not `transition` and `animation`. The fix should reset `transition` and `animation` to none on the root and its descendants.

### N1. NIT: one node more reflows the whole folded picture

Chains of the same nodes: 8 give two rows of four, 9 give three rows of three, 10 give rows of 4, 3, 3; Stage 4 moves from the first row to the second and back (`fold-reflow-chains-8-9-10-12.png`). Each scene is stable in itself, as 3.7 requires, but two scenes of a deck that differ by a node look unrelated. Prefer the plan that changes least as nodes are added, for example filling rows to a fixed rank count chosen from the aspect.

### N2. NIT: the reduced-motion camera cross-fade clones the whole scene on every frame

`crossFade` runs `placed.view.content.cloneNode(true)` and replaces the snapshot on every rendered frame while the fade runs (`src/runtime/viz.ts:607`, `:609`). `ARCHITECTURE.md` section 3 says it shows the content through a `<use>`. Clone once per camera change, or use the `<use>`.

### N3. NIT: numbers without a name and duplicated constants in the new code

- `layout.ts`: `+ 14 + … + 12` in `titleNeed`, `badge - 8 + 4` and `GLYPH_ROOM + 3` in `reserveFor`, `+ 16` in `badgeWidth` and `groupTitleWidth`, `24` and `+ 8` in `groupTitleWidth`, `+ 8` in `pitchOf`.
- `layered.ts`: the fold margin `1.02` written twice (`:1625`, `:1674`) and `slackCross * 0.5`; `SPACING.zoomCap` 1.35 duplicates `CAMERA.maxScale` (`camera.ts:17`), and `referencePad` restates the camera's padding.
- `view.ts`: `inflate(rect, 10)` and `inflate(..., 6)` in `rectOf`.

### N4. NIT: a callout's anchor dot sits on an edge's mark glyph

`deck-catalog-cache` step 5: the leader of "Added after the failed canary" ends with its dot on the plus glyph of "evict", half covering it. Anchor an edge callout beside the label block, not on its glyph.

### N5. NIT: the removed-edge line is 2.99 : 1 against the light background

`--rv-mid` on `--rv-bg` in the light theme (4.48 in dark). Graphics want 3 : 1; one step darker is enough.

### N6. NIT: the playground

The clock is still the playground's own estimate (`playground/main.ts:201`); after resizing to 600 px wide the header overlaps the step list and takes its clicks.

## Section 13 as a whole

Checked on `kinds-status-marks` (13 kinds, every status, mark, badge and edge style, alone and combined over seven steps), `combos`, `r2-open-stubs` and every example, in both themes, at 50 % and at the end, and crops at 3 to 4 ×. The six silhouettes with their kind glyphs, the mark outlines (solid accent, dashed accent, dashed middle with strike) and mark glyphs on the bottom-left, status glyphs on the top-left (filled accent dot, moving busy dots, tick, cross on an ink disc, slash), error hatch, `off` without fill, the badge pill on the top-right, the open sign on the bottom-right, the frame-title order (status, title, mark, badge), edge styles, edge marks and the status glyph at the midpoint with the label moved aside, and the five packet tones are all as section 13 says and stay apart in combination. A dimmed object is one picture at 35 % (one opacity per object). There are no hard-coded colours in `src` outside the four tokens; the accent carries meaning only. Light and dark are designed separately, not inverted. Text contrast, resolved from the tokens:

| Text or mark | Light | Dark |
|---|---|---|
| Label on a body | 16.0 | 12.2 |
| `off` label on the background / on a group fill | 5.40 / 4.93 | 5.92 / 5.43 |
| Sublabel on a body | 7.48 | 8.24 |
| Edge label on the background / on a group fill | 6.85 / 6.25 | 9.87 / 9.05 |
| Frame path title on the open fill | 7.05 | 9.46 |
| Request and event packet text | 5.34 | 5.57 |
| Response packet text | 6.05 | 4.80 |
| Data and error packet text, callout text | 16.0 | 12.2 to 16.0 |
| Removed line, middle tone on the background | 2.99 | 4.48 |
| Accent line on the background | 3.84 | 3.93 |

What section 13 still loses is in B1 (packets), B2 (text cut by the picture edge), B3 (labels under 11 px), S2 and S5.

## Readable at a glance

At `"all"` in 1280 × 720, step −1, measured on the drawn text (font size times the screen transform), with the share of the picture's width and height that the content uses:

| Scene | Nodes / edges / groups | Size-budget warning | Zoom | Node label | Edge label | Group title | Sublabel | Width / height used |
|---|---|---|---|---|---|---|---|---|
| `flow-order-emails` | 7 / 7 / 1 | none | 0.995 | 13.4 | 11.4 | 11.4 | 10.9 | 93 % / 61 % |
| `flow-two-databases` | 4 / 4 / 1 | none | 1.248 | 16.8 | 14.4 | 14.4 | 14.4 | 36 % / 81 % |
| `deck-catalog-cache` (flow scene, step ends) | 5 / 5 / 0 | none | 1.35 | 18.2 | 15.5 | – | – | – |
| `model-api-created-at` | 10 / 11 / 2 | none | 0.853 | **11.5** | 9.8 | 9.8 | 9.4 | 93 % / 55 % |
| `model-frontend-time-format` | 10 / 11 / 1 | none | 0.893 | 12.1 | 10.3 | 10.3 | 9.8 | 91 % / 79 % |
| `r2-limit-right` (28-character labels) | 12 / 16 / 0 | 142 × 73 | 0.631 | 8.5 | 7.3 | – | 6.9 | 91 % / 83 % |
| `r2-limit-down` | 12 / 16 / 0 | 153 × 78 | 0.577 | 7.8 | 6.6 | – | 6.3 | 94 % / 82 % |
| `r2-limit-groups-right` | 12 / 16 / 4 | 162 × 82 | 0.543 | 7.3 | 6.2 | 6.2 | 6.0 | 93 % / 81 % |
| `r2-limit-groups-down` | 12 / 16 / 4 | 168 × 103 | 0.449 | 6.1 | 5.2 | 5.2 | 4.9 | 82 % / 84 % |
| `r2-callouts-full` | 12 / 16 / 0 | 132 × 66 | 0.646 | 8.7 | 7.4 | – | 7.1 | 93 % / 77 % |
| `r2-chain-12-long-right` | 12 / 13 / 0 | 111 wide | 0.812 | 11.0 | 9.3 | – | – | 93 % / 58 % |
| `r2-chain-12-long-down` | 12 / 13 / 0 | 62 high | 0.775 | 10.5 | 8.9 | – | – | 69 % / 87 % |
| `r2-group-chain` | 12 / 12 / 1 | 121 wide | 0.702 | 9.5 | 8.1 | 8.1 | – | 93 % / 32 % |
| `r2-chain-8-right`, `chain-9-right`, `r2-chain-10-right` | 8–10 chain | none | 1.23, 1.35, 1.19 | 16.5, 18.2, 16.1 | 14.1, 15.5, 13.7 | – | – | 33 %, 57 %, 51 % high |
| `groups-4-right` | 8 / 12 / 4 | none | 0.927 | 12.5 | 10.7 | 10.7 | – | 93 % / 45 % |
| `groups-4-down` | 8 / 12 / 4 | 119 wide | 0.730 | 9.9 | 8.4 | 8.4 | – | 93 % / 78 % |
| `long-text-right` | 6 / 6 / 0 | none | 0.844 | 11.4 | 9.7 | – | 9.7 | 93 % / 42 % |

- On the scenes within the recommended limits (the examples and the model-written scenes): the smallest node label is **11.5 px** and the smallest label of any kind **9.8 px**, both on `model-api-created-at` (edge labels and group titles, B3). On the hand-written examples everything is 10.9 px or more (the sublabels of `flow-order-emails`; its labels 11.4 px). Among all scenes without a budget warning, the smallest node label is 11.4 px (`long-text-right`, above the recommended label length).
- The size budget agrees with the drawn node labels everywhere: every scene without the warning draws them at 11.4 px or more, every scene with it under 11 px, and `r2-chain-12-long-right`, 111 wide against 110, at exactly 11.0. It does not cover edge labels and group titles (B3). A scene at exactly the recommended counts with labels of 28 characters is over the budget in every variant (142 to 168 wide), so the budget, not the count limits, decides what is readable; the model gets a warning for it.
- The height: chains fold and use it (57 to 87 %). Scenes whose length is in a group (`model-api-created-at`, `r2-group-chain`) do not fold and use 55 % and 32 % (S4). Other container shapes: S3.

## Speed

`npm run perf` (exit 1, "Below the 60 fps target on at least one scene"), load 4 to 6 on 4 cores:

| Scene | Creation | Playback fps | Frames over 25 ms | During focus, camera, open | Library callback p95 |
|---|---|---|---|---|---|
| generated 30 nodes, 60 edges, 8 groups | 490 ms | 46.4 | 77 of 558 | 23.0 fps, 63.6 % over 25 ms | 9.7 ms |
| `dense-30x60-right` | 370 ms | 39.8 | 84 of 546 | 14.7 fps, 89.6 % | 6.4 ms |
| `dense-30x60-down` | 490 ms | 38.5 | 93 of 528 | 14.1 fps, 87.9 % | 8.2 ms |
| `inner-8-depth2-right` | 201 ms | 56.9 | 32 of 708 | 37.9 fps, 48.3 % | 2.3 ms |
| `flow-order-emails` | 213 ms | 55.2 | 47 of 673 | 48.2 fps, 19.2 % | 2.1 ms |

My measurement: `setStep(n, { animate: true })` through every step twice with 300 ms between, on the library clock, frame intervals from `requestAnimationFrame`, each frame classed by the actions running at that moment; main-thread time from the CDP performance counters, per frame. Same load.

| Scene | Creation (sync / ready) | All frames | Focus fades | Camera moves | Opening | Packets | Main thread per frame (script, layout) |
|---|---|---|---|---|---|---|---|
| `flow-order-emails` | 245 / 260 ms | 57.7 fps, 3.4 % over 25 ms | 58.6, 2.0 % | **47.8, 23.8 %** | **47.7, 24.5 %** | 59.1, 1.0 % | 4.6 ms (1.0, 1.2) |
| `flow-two-databases` | 96 / 104 ms | 60.0, 0.1 % | 60.0, 0 % | – | – | 59.9, 0.1 % | 1.8 ms (0.6, 0.05) |
| `deck-catalog-cache` | 80 / 82 ms | 60.0, 0 % | 60.0, 0 % | – | – | 60.0, 0 % | 1.6 ms (0.6, 0.06) |
| `model-api-created-at` | 189 / 205 ms | 59.4, 0.9 % | 59.4, 0.8 % | 52.5, 14.4 % | 52.5, 14.4 % | 59.8, 0.3 % | 3.4 ms (1.0, 0.5) |
| `model-frontend-time-format` | 165 / 181 ms | 58.4, 2.6 % | 58.1, 3.4 % | **44.6, 30.3 %** | **44.6, 30.3 %** | 59.8, 0.3 % | 3.7 ms (1.1, 0.7) |
| `r2-open-stubs` | 508 / 537 ms | 57.2, 3.3 % | 59.7, 0.5 % | 47.7, 17.1 % | 47.7, 17.1 % | 59.4, 0.7 % | 5.4 ms (1.3, 1.8) |
| `r2-limit-right` (12 / 16) | 157 / 174 ms | 50.0, 10.7 % | 35.9, 49.1 % | 20.7, 81.5 % | – | 51.8, 9.2 % | 6.2 ms (1.7, 0.8) |
| `r2-limit-groups-down` (12 / 16 / 4) | 519 / 568 ms | 37.6, 21.4 % | 17.6, 84.5 % | 11.4, 75.8 % | – | 38.0, 22.5 % | 16.5 ms (5.1, 1.7) |

During motion (focus, camera and open together) the examples run at 54.7 fps (`flow-order-emails`), 60.0 (`flow-two-databases`, `deck-catalog-cache`), 58.2 (`model-api-created-at`) and 55.4 (`model-frontend-time-format`). Where the time goes: on the examples the main thread uses 2 to 5 ms of each frame, and focus fades are now cheap (one opacity per object fixed round-1 S8's main cause); the long frames sit in camera moves and the open morph, where the whole SVG is rasterised again on every frame (S6). At the recommended counts with groups, the scripted part alone reaches 5 ms and every kind of motion drops under 20 fps. Steps with packets, pulses or busy dots draw every frame for as long as they are shown, as the repeats require; that costs nothing visible on the examples.

## What else was checked and holds

- **Folded chains:** direction readable, lines around the fold cross no frame and no label in any picture, groups are never split (S4 is the cost).
- **Packets at ports:** where a packet is visible it is centred on its line and never on another; it fades where it would cover, which is B1.
- **The open view:** described under S2; stubs, path titles, statuses and marks on stubs are correct, and the camera fits the frame with its stubs.
- **Callouts under a hard constraint:** three callouts on a full picture find free places (`r2-callouts-full` steps 0 and 2); six do too, apart from S7. The picture edge is the failure (B2).
- **One opacity per object:** marks, glyphs and badges of a dimmed object fade as one (`combos`, `kinds-status-marks` steps 3 to 6, `r2-open-stubs` step 2).
- **Robustness:** two visuals in two themes keep their own hatch; the round-1 hostile CSS changes nothing; a resize during an animation continues it; a theme switch 50 ms into a packet switches at once; reduced motion cross-fades the camera and draws still packets as 3.8 says.

VERDICT: changes required
