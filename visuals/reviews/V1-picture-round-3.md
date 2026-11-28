# V1 review, the picture, round 3

Last reviewer of the picture of stage V1, after the rework of the layout, the composited camera and the new callout placement. I wrote none of the code and none of the earlier reviews. Judged against `visuals/SPEC.md` 0.24 (above all section 13, 3.7 and 3.8), `ARCHITECTURE.md` sections 5 and 6, `reviews/V1-picture-round-2.md` and `reviews/V1-logic-round-3.md`. Checkout at `161178b` (code of `63b0f9f`).

Pictures of the faults are in `visuals/reviews/V1-picture-round-3/` (12 files). My tests are `visuals/test/review4-picture-{lines,packets,fold,browser}.test.ts`, with two small fixtures in `visuals/test/fixtures/review4/`. "Step n" is the flat step as in `shots/`; "at t ms" is `seek(n, t)`; sizes are the container in CSS pixels; text sizes are measured on screen in Chromium.

## What I ran

- `npm ci`, `npm run build`: clean, and `dist/visuals.js` came out byte-identical to the committed one.
- My own Chromium probe of every flow scene of `examples/`, `test/fixtures/model-written/` and `test/fixtures/review-picture/` (without the two `dense-30x60` scenes at the hard limits), every step at its end, at 1280 × 720, 640 × 720 and 390 × 700 (light; dark at 1280 × 720 for every step of the three examples and the two model-written scenes): 1 screenshot and a geometry pass per frame (text boxes and sizes, text over text or cut by the edge, lines sampled every 3 px against node fills, foreign text, foreign frames and each other, arrow tips against node fills, callout boxes, leaders and dots). I looked at every 1280 × 720 picture in contact sheets, and at the 640 and 390 pictures of every scene that the pass or the sheets flagged.
- Motion: `seek` every 40 ms through every step of `flow-order-emails`, `api-created-at` and `frontend-time-format` (packets: place, opacity, jumps, what they cover; outlines during the open and close; camera transform), screenshots at the moments named below; the camera on the library's clock at rate 0.1 with screenshots inside and after the move, compared with `seek` at the same time; frame times at rate 1 on the four camera steps of the main example.
- Determinism: all 35 flow scenes at the three shapes laid out twice in one Node process and again in a second process in reverse order (105 layouts, identical); five scenes drawn twice in Chromium and again in a second browser (15 SVGs, identical).
- `scripts/layout-metrics.ts` at the three sizes, `scripts/callout-metrics.ts --list`, and the candidates of `layoutCandidates` for every scene and shape.
- `npx vitest run` once (load average 15 to 29 on 4 cores throughout): 33 files, 670 tests, **635 pass, 35 fail**. 28 failures are my review4 tests, all intended, each named under its finding. The other 7 are timeouts at the default 5 s (one 30 s) in `budget`, `review2-logic-budget`, `validate` and `viz`; run again alone, those 7 passed and one sibling in `review2-logic-budget` timed out instead. They are the load, not the code; the hard-limit budget tests sit close to 5 s on a busy machine and could carry their own timeout. `tsc --noEmit` and `eslint` are clean on my files.

Not reported, as in the earlier rounds: room in a frame kept for hidden members, the 1.35 zoom cap, the placeholder card, selection and the viewer's view (V2), scenes over the size budget unless something breaks that the budget does not cover.

## The builder's report, claim by claim

| Claim | Holds? | Evidence |
|---|---|---|
| Folded rows read as a serpentine, lines between neighbouring rows are short | **For chains, yes.** `chain-9-right`, `kinds-status-marks`, `r2-chain-10-right`: the drop from one row to the next is one gap long. Not for several drops from one node (they lie on each other, B2) nor for the line that closes a cycle (runs round the far side, S2) | probe, `lines-on-each-other-640.png`, `cycle-line-long-way.png` |
| Candidates are scored by their lines | Yes (`lineQuality`), but the score cannot see lines that lie on each other (`properCross` ignores collinear runs), a line counts as long only above (w + h)/2, and text may be a third smaller where the contract allows a fifth (S1) | `layered.ts:1829`, `:1849`, `:115` |
| Every hop has room: 0 of 276 without | True as measured, but the measure is "room > 0": **63 of 276 hops give the packet 16 to 24 px of travel** for its 1200 ms, the main example's among them; the packet reads as parked (B1). The extent at a bent hop end is underestimated (S5) | `layout-metrics.ts` with a histogram added in a copy |
| Camera moves at 60 fps on the examples; sharp again when a move ends | **Yes.** `flow-order-emails` steps 3 to 6 at rate 1: 60.0, 60.0, 60.0, 58.8 fps, 0 or 1 frame over 25 ms, under load. The layer is dropped at the end, on `pause` and on any `seek` (a seek into the middle of a move draws sharp). A zoom-out draws what comes into view. Until the end the picture is soft and its lines heavier, then snaps (N1) | `camera-move-soft-then-snaps.png` |
| At 390 × 700 a callout covers a node in 1 of 70 cases | **Yes**, the one case is `callouts-packets` step 1 (six callouts). But `callout-metrics` looks at the bubble only: leaders cross text or run through nodes in 22 callouts at 390 × 700, 7 of them on the model-written scenes, and in 5 at 1280 × 720, 3 of them within the recommended limits, one on the deck example (S4) | `callout-leaders-1280.png` |
| Known: limit scenes with groups over the budget, `groups-4-down` four long lines, two scenes split a frame | Over budget: confirmed (8.5 and 6.3 px). Four long lines: confirmed. "Two scenes": true at 1280 × 720 by the estimate; in Chromium three (`r2-group-chain` too); **at 640 × 720 four scenes and at 390 × 700 five**, one group in three frames and one frame part with nothing drawn in it (S6) | `groups-split-narrow.png` |

## Round 2, finding by finding

| Round 2 | Now |
|---|---|
| B1 packets invisible for much of their flight | **gone**: full opacity at every 40 ms sample of every flight, with a halo |
| B2 callouts cut by the picture edge, leader through a label | box **gone** (no bubble outside the picture at any size); leaders through text remain: S4 |
| B3 edge labels and group titles under 11 px | **gone**: every label is drawn at one size (13 px base); the model-written scenes draw all labels at 13.1 and 11.1 px |
| S1 wrap lanes in bundles | **partly**: the serpentine removed the outer bundles of chains; new: drops on one line (B2), cycles the long way (S2) |
| S2 double outline in the open morph | **gone**: one outline at every 40 ms sample of the open and the close |
| S3 a half-width pane | **partly**: the main example at 640 × 720 is 11.0 px with 81 % of the height (was 7.3 px, 39 %); at phone width chains are 6 px: S3 |
| S4 a group never cut | **changed**: groups are now cut into parts (S6); the 2D placement is ordered |
| S5 person ports below the figure | **gone**: the eight lines of `callouts-packets` leave the figure, 5 px apart |
| S6 frame rate of camera and open | **gone** on the examples |
| S7 leader under another bubble | **gone** within the recommended limits; one leader through a bubble on `r2-limit-right` at 640 × 720 |
| S8 host `transition` rule | **gone**: `.rv-root, .rv-root * { transition: none; animation: none }` |
| N2 cross-fade clones the scene each frame | **not gone**: N4 |
| N1, N3, N5, N6 | not rechecked |

## Findings

Sorted most severe first. Every finding names what the fix should achieve; the tests named are mine and fail today.

### B1. BLOCKING: packets hide the label of the edge they ride, and on short hops they hardly move

**What is wrong.** A packet is 21 px high, centred on its line, and its halo hides what is under it. Edge labels sit beside the line, inside that band, so every packet covers the lower half of the label of its own edge as it passes it, and on a short hop for the whole hop. The packets repeat every R + 1500 ms, so on a step with packets the label is hidden for much of the time the step is shown. At the same time the layout gives a hop only `PACKET.travel` = 16 px of travel beyond the packet's own extent (`layout.ts:67`, `:139`): 63 of the 276 hops of all flow scenes give 16 to 24 px, so the packet sits on the label and creeps.

**Where, at 1280 × 720.**
- `flow-order-emails` step 5, 840 to 1960 ms: `order.created` moves 16 px between Events and Mailer and covers `consume` the whole time (`packet-on-label-barely-moving.png`). Step 4 at 1400 ms: `order.created` on `publish`, the whole hop; at 2600 ms: `201 Created` on `HTTPS`, the whole hop; step 7 at 2240 ms: `email` arrives over the name "Customer" (`packet-on-label-main-example.png`). Steps 1, 2 and 6 the same for 560 to 840 ms of their hops.
- `deck-catalog-cache` step 3: `price?` 16 px of travel, `19.90` 22 px; `frontend-time-format` step 5: `hour12 = false` moves 14 px in 1200 ms; `flow-two-databases`: every packet of steps 0 to 4 passes over the label of its edge for 90 to 360 ms.

**What a careful person draws.** The label of an edge that carries a packet sits clear of the packet's band, so the viewer reads "consume" while the event crosses; and the gap between two nodes that exchange a packet is long enough for the packet to be seen to leave one and reach the other, about its own length at least.

**The fix should achieve:** on every edge that carries a packet, the packet's box with its halo never overlaps that edge's label, and never the name of the node it reaches; every hop gives at least 40 px of travel at scale 1 (better: the packet's own length); `layout-metrics` reports the travel, not only whether the room is positive. Tests: `review4-picture-packets` › "every hop lets the packet travel at least 40 units" (fails on the main example, the deck and `frontend-time-format`) and "a packet never covers the label of the edge it rides" (fails on all five scenes).

### B2. BLOCKING: lines lie on each other

**What is wrong.** When two or more edges leave one node for the next row, each is routed as a serpentine drop from an anchor at the same layer (`layered.ts:1620`), so their vertical runs share one x (y for `down`). The gutter lanes keep the horizontal parts apart, nothing keeps the verticals apart. The score does not see it: `lineQuality` counts proper crossings only. A dashed line under a solid one disappears; the viewer sees one line that forks.

**Where** (Chromium, within 2.5 px):
- `flow-order-emails`, every step, 640 × 720 and 390 × 700: `INSERT` (solid) runs on `publish` (dashed accent) for 120 px, so the async publish line is lost under it. At 1280 × 720, `send` and `email` share 39 px of the vertical right of Email service.
- `deck-catalog-cache` flow scene, every step, 390 × 700: GET, SELECT, UPDATE and evict on one strip of the left margin, 108 to 186 px each (`deck-390-four-lines-in-one.png`).
- `api-created-at`, 640 × 720: from step 6 on, up to seven lines from the route handlers in one vertical, 220 to 500 px.
- `r2-open-stubs` 640 × 720: INSERT on publish for 300 px; `inner-8-depth2-right` 640 × 720: INSERT on charge, 104 px; `long-text-down` 1280 × 720: two lines on the bottom, 480 px (`lines-on-each-other-640.png`).

**What a careful person draws.** Each line in its own lane, a lane gap apart, ordered so that the lines do not cross, splitting where they leave the node.

**The fix should achieve:** no two lines run within 2 px of each other for more than 12 px, away from 14 px around a shared end, at any container shape; and the score counts shared length, so the chooser sees it. Test: `review4-picture-lines` › "lines share no more than 12 units" (7 cases, among them the minimal fixture `review4/two-drops.json` at 390 × 700).

### B3. BLOCKING: the step title is drawn over the picture's text in a narrow container

**What is wrong.** `flow-order-emails` step 5 (title "In the background", camera on Events, Mailer and Email service), from 800 ms on: at 640 × 720 the step title lies on the title of the Backend frame, "In the background" over "Backend", 571 px² of text over text; at 390 × 700 over the Backend title and the Orders API label (`step-title-over-frame-title.png`). At 1280 × 720 the frame lands just below the title. `fitView` keeps the named region below the title inset (`camera.ts:29`), but what is around that region, here the title bar of the named node's own group, may lie in the band of the title.

**What a careful person draws.** The step title on clear ground: the camera includes the frame title of a named node's group, or the picture is not drawn under the title band.

**The fix should achieve:** at the end of every step, at any container size, no text of the picture lies under the step title. Test: `review4-picture-browser` › "the step title never lies on other text" (640 × 720 and 390 × 700, in Chromium on `dist/visuals.js`, so it passes only after a rebuild).

### S1. SHOULD: text may be a third smaller for easier lines, the contract allows a fifth

`SPACING.textMuchSmaller` is 0.67 (`layered.ts:115`), used for the eligible candidates (`:1952`) and to skip folds (`:1941`); `ARCHITECTURE.md` section 5 says the same. SPEC 0.24 section 13: easier lines win "unless its text is much smaller, which means more than a fifth smaller". With the estimating measure, which the size budget and every Node consumer use, `r2-chain-10-right` at 16:9 gets two rows at zoom 0.938 (12.2 px) instead of three at 1.35 (17.6 px), 31 % smaller, with no group involved; Chromium happens to pick three rows there. The other scenes where it matters today (`flow-order-emails`, `frontend-time-format`, `r2-group-chain`, `combos` at 640 × 720) are covered by the one-frame rule, because the larger candidate splits a group. **The fix should achieve:** 0.8 in both places and in the architecture text. Test: `review4-picture-fold` › "the chosen layout's text is at least 0.8 of the largest that passes the budget".

### S2. SHOULD: a line that closes a cycle runs round the far side of the picture

The lane for a line between rows that are not neighbours, or for a back edge, is put on the side given by the parity of the rows, and the line leaves and enters on that side, whatever the distance (`layered.ts` `laneOn`, `joining`). `flow-order-emails` at 640 × 720: `email` from Email service (bottom left) to Customer (top left) goes left, down, across the bottom, up the whole right side and back across the top: 1295 px on screen, 1529 units for ends 720 apart; a line up the left side is about half that (`cycle-line-long-way.png`). `r2-chain-12-long-right` at 1280 × 720: `next upload` 1.53 picture widths; `r2-group-chain`: `into the group` round the right side; my fixture `review4/cycle-chain.json`: 1550 units for ends 437 apart. **The fix should achieve:** such a line takes the shorter side, leaving and entering on the side that faces it, so that it is not much longer than the distance between its ends along both axes plus a lane on each side. Test: `review4-picture-lines` › "is not much longer than the way between its ends" (bound: that distance + 200 units).

### S3. SHOULD: at phone width a chain is drawn at 6 px in a quarter of the height

At 390 × 700: `chain-9-right` 6.0 px with 24 % of the height used, `r2-chain-8-right` 6.1 px and 24 %, `r2-chain-10-right` 6.1 px and 30 %, `kinds-status-marks` 7.2 px and 45 %, `hub-12-down` 4.7 px and 21 % (`phone-chains-small-text.png`). At 640 × 720 the deck's flow scene: 11.8 px with 20 % of the height. The causes, from `layered.ts`: plans are built only from the widths of the first r ranks (`:1719`), so a narrow first node (a person) rules out two nodes per row; at most 6 rows (`foldMax`, `:109`) in a container twice as tall as wide; a drop leaves its row through an extra layer after its source and enters the next through an extra layer before its target, and the rows do not line up, so a row of two stages is 509 units wide where the stages and one gap need about 330 (the estimate adds both outer lanes on top, `:1797`); and a rank wider than the picture (the hub's six spokes) never wraps. **What a careful person draws:** one or two stages per row down the phone, the hub's spokes in two rows of three. **The fix should achieve:** plans with a fixed number of ranks per row, more rows when the container is tall, rows of a serpentine that line up and drops that turn at the edge of their node; at least 0.73 zoom (9.5 px) for `chain-9-right` and `r2-chain-8-right` at 390 × 700 (one node per row with today's spacing already gives 0.75; the aim is 11 px). Test: `review4-picture-fold` › "at 390 × 700 is drawn at a zoom of 0.73 or more".

### S4. SHOULD: callout leaders cross text and run through nodes, and dots land on text

Section 13: "their leaders cross no text". At 1280 × 720 (`callout-leaders-1280.png`):
- `deck-catalog-cache` step 5, the example: "Added after the failed canary" sits above-left of Catalog API; its leader runs through the corner of Catalog API and across SELECT to a dot on the label `evict`, while the space below `evict` is empty.
- `api-created-at` step 9: the leader of "Columns: ID, title, description…" runs through the frame title "Frontend (React)"; the leader of "created_at?: string | null" crosses the frame and POST /items/.
- `frontend-time-format` step 9: the leader and its dot lie on the badge "next render" of formatDate, which reads "n•xt render".

At 390 × 700 seven more on the model-written scenes (`api-created-at` step 5 and two callouts of step 9, `frontend-time-format` steps 1, 4, 5 and 6) and one on `inner-8-depth2-right`. Causes: a leader through text costs 1e6, below any covering (1e8, `hud.ts:23`), so the placer prefers any number of crossings to covering a corner of a node; a leader through a node body is not looked at; the dot is the nearest point of the anchor rect, which can be under the badge or the label (`hud.ts:165`). **The fix should achieve:** a leader through text or through another node counts like covering, so the bubble goes further away instead; the dot sits on the body outline clear of badge, corner signs and label text; `callout-metrics` counts leaders and dots. Test: `review4-picture-browser` › "callout leaders cross no text and no other node" (the three cases above).

### S5. SHOULD: packets cover nodes at the end of a bent hop and beside vertical runs

`frontend-time-format` step 9 at 1840 ms: `timeFormat` ends inside formatDate, over its sublabel "src/lib/date.ts"; step 6 at 1360 ms: `dateLocale` rides over the left edge and sublabel of formatDate, a node it does not touch; `api-created-at` steps 5 to 7: `saved Item`, `user row`, `created_at DESC` and `newest first` ride over models and ItemPublic (`packets-over-nodes.png`). Causes: `trackFor` takes the packet's extent from the direction over the last 6 px of the hop (`view.ts:24`, `:793`), and corners are 8 px arcs, so after a bend a wide capsule is measured by its height; on a vertical run the corridor keeps half the packet's height clear, but a horizontal capsule needs half its width. **The fix should achieve:** the ends of each hop computed from the packet's box against the outlines, and vertical runs of packet-carrying edges kept half a packet width plus the clearance from other nodes. Test: `review4-picture-packets` › "a packet never covers a node other than the two its hop joins" (fails on both model-written scenes).

### S6. SHOULD: at narrow shapes the groups fall apart far more than reported

At 640 × 720: `flow-order-emails` draws Backend in three frames; `groups-4-right` draws each of its four groups in two; `api-created-at` draws Frontend and Backend in two each, and one Frontend part holds only members hidden until steps 8 and 9, so until step 8 the picture shows an empty box titled "Frontend (React)"; `r2-group-chain` in three. At 390 × 700 five scenes, `combos` among them (`groups-split-narrow.png`). With them come the lines of B2. This is the placement in two dimensions that is already ordered; **the fix should achieve** that the target covers 640 × 720 and 390 × 700 as well, and that no frame part is drawn whose members are all hidden. What a good placement looks like is in the next section.

### S7. SHOULD: the two metric scripts do not measure what the claims rest on

`layout-metrics.ts`: a hop counts as without room only at ≤ 0 px (63 hops have under 24); the extents come from the end direction, so it shares the flaw of S5; it lays out with the estimating measure at 16:9 unless `--size` is given; "long lines" starts at (w + h)/2, which lets a line of 78 % of a 16:9 width count as short; crossings ignore lines on each other. Its packet numbers did match mine: 276 hops, least room 16.0 px at all three shapes. `callout-metrics.ts`: counts bubbles over node bodies and edge labels at the end of each step; not leaders, dots, group titles, badges or the step title. **The fix should achieve:** the scripts report travel per hop, shared line length, leaders and dots, at the three shapes, so that the next claims rest on them.

### N1. NIT: a camera move is soft and heavy-lined, then snaps

While the camera moves, the scene stays drawn at the starting zoom and the layer is scaled (`viz.ts:627`). Zooming in, this is an upscale: `flow-order-emails` step 5 (0.90 → 1.35) at 790 ms shows soft text and lines 1.5 times their weight; at 800 ms the picture is redrawn sharp and the lines thin at once (`camera-move-soft-then-snaps.png`, 3 × crop). Drawing the layer at the larger of the two zooms, so that the move is a downscale, would keep it sharp and the weights steady.

### N2. NIT: arrows into a person from below end under its name

`groups-4-down`, 1280 × 720: "C to A", "B to A" and "D to A" end 15 to 20 px below the figure of Zone A node 1, at the bottom of its name. It reads, as the name belongs to the node; ports on the sides of the figure would be closer to section 13.

### N3. NIT: the even-margin tolerance of `test/layout.test.ts`

**Accepted at 33.** The only case above 31 is `api-created-at` Backend, 42 against 10 units, and the wider margin carries `session.commit` between the title and the members, so the space is used. But the test runs only at 16:9; at 640 × 720 and 390 × 700 `r2-group-chain` has a 34-unit top margin with nothing in it. Measure the margin after the lanes that run in it, and at the three shapes.

### N4. NIT: the reduced-motion cross-fade still clones the scene on every frame

`viz.ts:654` (round 2 N2).

## What a good placement of the grouped scenes looks like

The grouped scenes are where the picture loses most, and the ordered 2D work is the remedy. What it should produce, scene by scene (`grouped-scenes-1280-empty-height.png`):

- **`flow-order-emails`** (a cycle through one group). Today at 1280 × 720 it is one row at 11.7 px with 37 % of the height used, and `email` runs the full width back to Customer; a fold at 15.1 px exists but cuts Backend. Better: Backend as one frame of two rows, Orders API → Postgres above, Events → Mailer below (`publish` drops one row, `consume` runs right); Customer and Web shop left of the frame on the upper row; Email service right of Mailer or under it; `email` back along the lower edge and up the left side to Customer, the only long line. About 15 px at 1280 × 720. At 640 × 720 the same block stacked: Customer → Web shop on top, the 2 × 2 Backend frame, Email service below, `email` up the left.
- **`frontend-time-format`** (11.1 px, 34 % of the height). Two rows already; the three-row candidate at 16 px cuts `lang.ts`. Keep `lang.ts` (getDateLocale, setHour12) as one frame in one row and cut the rows elsewhere.
- **`api-created-at`** at 640 × 720. Frontend as a column frame on the left (Items page, Admin page, types.gen.ts), Backend as a 2 × 3 frame on the right (the four route handlers, then models and schemas), PostgreSQL under it; every line from a handler in its own lane inside the frame.
- **`groups-4-right`** at 640 × 720. The four zones as a 2 × 2 grid of frames, each a column of its two nodes; lines between neighbouring zones short, the A–D and B–C diagonals the only long ones.

## Readable at a glance, and the use of the picture

Smallest label of any kind (node, edge, frame) on screen at `"all"`, and the share of width and height the content uses:

| Scene | 1280 × 720 | 640 × 720 | 390 × 700 |
|---|---|---|---|
| `flow-order-emails` | 11.7 px, 91 % / 37 % | 11.0, 58 / 81 | 10.0, 71 / 81 |
| `flow-two-databases` | 17.6, 34 / 76 | 17.6, 68 / 76 | 10.5, 67 / 47 |
| `deck-catalog-cache` (flow scene) | 17.6, 63 / 29 | 11.8, 85 / 20 | 12.7, 76 / 66 |
| `api-created-at` | 13.1, 92 / 59 | 9.5, 86 / 81 | 6.7, 65 / 88 |
| `frontend-time-format` | 11.1, 93 / 34 | 9.2, 80 / 75 | 5.4, 77 / 45 |
| `chain-9-right` | 13.6, 89 / 25 | 10.6, 86 / 41 | **6.0**, 79 / 24 |
| `groups-4-right` | 13.9, 92 / 40 | 11.5, 85 / 82 | 8.2, 76 / 86 |

Every scene within the budget draws every label at 11 px or more at 1280 × 720. The weak cells are the grouped scenes (S6, the section above) and the phone (S3).

## Section 13 as a whole, and what else holds

- Within the recommended limits, at the three shapes: no text cut by the picture edge at the end of any step, except unnamed objects outside a camera region; no named object cut by a camera; no line through a node, a foreign label or a foreign frame; arrows touch their nodes (N2 aside); one frame part per group at 1280 × 720 except as reported; no bubble outside the picture or over another bubble.
- Packets: drawn at full opacity for their whole flight, centred on their line, no jump other than the designed step across a node they pass, never drawn twice; still packets under reduced motion as in round 2.
- The open and close morph: one outline at every 40 ms sample, the frame hides what it covers, the name stays readable.
- The camera: smooth (the largest step between 40 ms samples is in the middle of the move), the composited frames match `seek` at the same time, the layer is dropped at the end, on `pause` and on `seek`, and a zoom-out draws what comes into view.
- Same scene, same picture: identical layouts and SVGs, twice and in a second process or browser.
- Dark theme: every step of the three examples and of the two model-written scenes; the same four colours, nothing illegible.

VERDICT: changes required
