# V1 review, the picture, round 1

Reviewer of the picture half of stage V1: layout, drawing, the visual language, motion as it looks, themes, the playground, speed. Judged against `visuals/SPEC.md` (0.13 when the review started, 0.17 when it ended; 0.14 to 0.17 change nothing judged here, and 0.16 confirms that placement and routing are the builder's choice as long as section 13 holds), `PLAN.md` section 4 and stage V1, and `ARCHITECTURE.md`.

Pictures that show the faults are in `visuals/reviews/V1-picture-round-1/`. Stress scenes are in `visuals/test/fixtures/review-picture/` (18 files, all pass `validateScene`). Step numbers are flat indexes, as in `shots/`. "At 50 %" means `seek(n, round(minMs × 0.5))`, as `npm run shots` does. All pictures are 1280 × 720 unless said otherwise.

Not reported, as agreed: room kept in group frames for hidden members, the placeholder card, the 1.35 camera cap, and selection, hover, keyboard focus and pointing, which V1 does not draw.

## Findings

### B1. BLOCKING: packets travel beside their line, so they sit on neighbouring lines, labels and frames

A packet is drawn `PACKET_OFFSET` = 12 px beside its line on horizontal runs, and half its own width plus 4 px beside it on vertical runs (`src/templates/flow/view.ts:21`, `:616`). The near edge of an 18 px capsule is then 3 px from its line on horizontal runs; on vertical runs a packet with a label is 30 to 70 px away from it. Wherever lines run closer than that, which is at every fan, every node side with several ports and every pair `a->b`/`b->a`, the packet is drawn on another edge and reads as travelling that edge.

- `flow-two-databases`, step 1 at 50 %: "big query" travels SELECT from Reports but sits on the INSERT line from Orders API, under the INSERT label. `packet-on-insert-line-down.png`.
- `flow-two-databases`, step 0 at 50 %: "order" sits on the corner of the Data frame next to its title, 30 px from INSERT. `packet-on-group-title-down.png`. Step 3 at 75 %: "big query" sits on the "replication" label. Step 4 at 50 %: "changes" reaches Replica at its top-left corner, 60 px from the replication line.
- `flow-order-emails`, step 3 at 75 %: "order.created" (createOrder → publishEvent) sits on edge 2 to saveOrder and beside its label "2". `packet-on-neighbour-inner.png`. This is the fault seen in the builder's `3-light-75.png`.
- `flow-order-emails`, step 4 at 75 %: "201 Created" covers the end of the label HTTPS. `packet-over-edge-label.png`. Step 2 at 25 %: "order" starts over the label "publish".
- `deck-catalog-cache`, step 5 at 50 %: "evict" sits on the SELECT line and the Postgres cap; at 75 % it covers the SELECT label. Step 4 at 50 %: "19.90" covers SELECT.
- `model-api-created-at`, step 1 at 50 %: "title, description" covers "POST /items/". Step 6 at 50 %: "model_validate" covers "response_model=ItemPublic" and the tilde of Item / User. Step 7 at 75 %: "newest first" sits on the User.model_validate line.
- `gen/runs/review-proxy-client-ip/.../xff-peer-check`, step 2 at 50 %: the packet sits between "trusted hop?" and "visit(v)" and covers "visit(v)".
- Stress: `parallel-down` step 1 at 50 % ("cb" over the label "request"); `long-text-down` step 1 at 50 % (a 32-character packet floats 70 px left of its line, beside a callout); `callouts-packets` step 1 at 50 % (pkt 1 covers "to 2", pkts 3 to 7 lie across the neighbouring lines of the fan; `fan-lines-and-packets.png`).

The fix should make the line a packet travels obvious at any spacing the layout produces: the packet stays on its own line, centred on it or at most a small offset from it, and it never covers another edge's line or label, a group frame or its title. Packets are momentary, so passing over their own line's label is acceptable. Covering anything else is not.

### B2. BLOCKING: packets slide under node bodies; their labels are cut, and they show through nodes that have no opaque body

Packets are drawn in a layer below the nodes (`view.ts:461`), and each hop is extended into the node rectangle by half the packet's width (`view.ts:622`), so that the body hides the packet as it arrives. A multi-hop path jumps from the end of one piece to the start of the next (`PiecewisePath.atDistance`, `src/layout/geometry.ts`) while the packet is hidden. Under the ease of 3.8 a packet moves slowest at both ends of its path, which is exactly where its label is cut, so the label is cut for a large part of every flight. This rests on an opaque body, which many nodes do not have:

- The label is cut by the node it leaves or reaches in every example. `flow-order-emails` step 5 at 50 % ("order.c" at Mailer, the fault seen in the builder's `5-dark-50.png`), and at 75 % ("l email", which also touches the mark glyph of "send"). `packet-label-cut-by-node.png`. Also step 1 at 75 % (only a pink sliver at Orders API), step 4 at 50 % ("order.cr"), step 6 at 50 % ("etry"), and every step of the model scenes.
- A dimmed node is drawn at 35 % opacity, so the packet under it shows through and its label runs over the node's label. A node with status `off` has no fill, so the packet is drawn over its label. A person and a cloud have no body over most of their rectangle, so the packet slides over the person's name and the cloud's label. `packet-through-dimmed`, step 1 at 1750, 2500 and 3500 ms: `packet-over-dimmed-off-person.png`. The jump between hops is visible at these nodes.
- `flow-two-databases` step 4 at 75 %: the outline of the hidden data packet shows as a dark bar along the bottom edge of Reports.

The fix should achieve two things: a packet's label is never cut and never drawn over or under another object's text, and the way a packet enters and leaves a node works for every kind, status and focus. For example the packet could stop at the boundary and fade, or be drawn above the nodes and end at the outline.

### B3. BLOCKING: wide scenes are drawn far too small to read, and most of the picture is empty

The layered layout puts every rank of the longest path in its own column, or row for `down`, and never takes the 16 : 9 picture into account. The camera then fits `"all"` at whatever zoom that needs, with no lower bound (`src/runtime/camera.ts:31`). Zoom at the end of each step, measured from the world transform:

| Scene | Nodes on the level | Zoom at `"all"` | Node label | Edge label |
|---|---|---|---|---|
| `model-frontend-time-format` (model-written) | 10 | 0.45 | 6 px | 5 px |
| `chain-9-right`, `chain-9-down` | 9 | 0.58, 0.56 | 8 px | 6.5 px |
| `kinds-status-marks` | 13 | 0.43 | 6 px | 5 px |
| `long-text-right` | 6 | 0.61 | 8 px | 7 px |
| `dense-30x60-right`, `-down` (hard limits) | 30 | 0.33, 0.37 | 4.5 px | 4 px |
| `flow-order-emails` | 8 | 0.84 | 11 px | 9.7 px |

The model scene has 10 nodes and 11 edges, inside the recommended limits, and nine of its ten steps (all but the drill-down) are an unreadable strip across the middle of a picture that is about 85 % empty (`tiny-text-model-scene.png`). It is the most realistic scene in the set: the narrator talks over a picture nobody can read. A chain of nine (`tiny-text-chain-9.png`) is the same. At the hard limits the picture is a band of bundled lines (`dense-30x60-all.png`). Lines and outlines keep a width of 1.35 to 2 px at any zoom (non-scaling stroke), so at 0.4 they outweigh the text.

The fix should achieve this: a scene within the recommended limits, at `"all"` in 1280 × 720, shows its labels at a readable size (around 11 px or more) and uses the height of the picture. A layout that folds long chains into several rows or columns, or that balances the number of ranks against the width of the layers for the picture's aspect, would do it. At the hard limits, at least the steps' cameras should give readable text. Today `dense-30x60-down` step 2, which names two nodes, still ends at a zoom of 0.48.

### B4. BLOCKING: an inner flow whose shape differs from its node is drawn far below full size when the node is open

`layout.ts:78` scales the inner flow into the node's place, which is sized for the node's own label (136 × 50 or similar), and the camera fits that place. An inner flow that is taller or longer than 2.7 : 1 is therefore drawn small inside a large, mostly empty frame.

- `inner-8-depth2-down`, step 1 at the end: eight inner nodes in a column of 50 × 18 px boxes with 3 px text, in the middle of a frame that fills the picture. `inner-flow-unreadable-down.png`.
- `inner-8-depth2-right`, step 1: inner labels at 9 px, edge labels at 7 px, and the frame two-thirds empty.

SPEC section 5 asks for both "scaled down to fit inside that place" and "a camera that fits an open node fills the picture with it, so the inner flow is drawn near full size". For any inner flow larger than one row of two or three nodes, these two cannot both hold. The fix should achieve that an opened node shows its inner flow near full size, about 1 to 1.35 times, whatever its shape. That may need the orchestrator, for example a node with `inside` whose place takes the aspect of its inner flow, or a camera for an open node that fits the inner content.

### B5. BLOCKING: the title bar of an open frame lies partly outside the frame; the outline crosses the title and the signs

The open frame is `rectPath(0, 0, w, h, 9)` in node units (`view.ts:145`), so its corner radius grows with the camera: 45 px at a zoom of 4.9, and more at greater zoom. The title bar, its rule and its signs are sized by the inner scale (`view.ts:160`, `:260` to `:295`), which gives a bar of about 20 px. In `inner-8-depth2-right` step 1 the error glyph and the "O" of "Order service" sit outside the dashed outline, the outline runs through the title text, the "3 failures" badge straddles the outline, and the rule sticks out beyond the frame on both sides (`open-frame-title-outside.png`). Section 13 puts the status glyph before the title and the badge at the right end of the title bar, inside the frame, and text must never overlap.

The fix should achieve that the frame's outline, corner radius, title bar, rule and signs are drawn at one consistent scale, so that the whole title bar is always inside the outline at every zoom and depth.

### B6. BLOCKING: while a node is open, the levels around it and the error hatch are magnified with the camera, to giant cut words and bands

The camera zoom for an open node is 3.8 to 7.7 at depth 1 and 47 to 72 at depth 2 (measured). Only the inner level is held to 1.35. Everything else in world units grows with the camera.

- Outer edge labels and nodes around the frame are drawn at 3 to 40 times their size and cut by the picture's edge. `model-frontend-time-format` step 1: a 30 px "+ render" is cut at the right edge, and at 50 % a giant "TimeFormatSe…" (`outer-labels-giant-open.png`). `inner-8-depth2` step 2: "e3" and "e4" at 40 px. `combos` step 1: "Dimmed one", "pay", "write" and "Ledger" at about 40 px.
- The error hatch is a `userSpaceOnUse` pattern 6 units wide (`src/runtime/viz.ts:203`), so it scales with the zoom. On an open node with status error it covers the whole frame with 6 px stripes at a zoom of 7.7, and at depth 2 it becomes grey bands 40 px wide that dominate the picture (`hatch-and-labels-scaled-depth2.png`; `inner-8-depth2-right` steps 1 to 3). A hatch should not change with the zoom.

The fix should achieve that no text or pattern is drawn larger than the cap allows at any depth: outer labels and lines stay at a readable size, or step back while a node is open, and the hatch keeps its screen spacing at every zoom and on every level.

### B7. BLOCKING: a dimmed object composites its parts separately, so the body's outline shows through the badge and glyphs and reads as a strike-through

`NodeView.draw` sets the 35 % opacity on the body group and the signs group separately (`view.ts:209`, `:210`). The two layers are then transparent to each other. On a dimmed node with a badge, the top outline of the body runs visibly through the badge text: in `combos` step 0, "3 errors" on "Dimmed one" looks struck through, in both themes (`dimmed-badge-struck-person-badge.png`, `two-visuals-hatch.png`). The dashed mark outline also runs through the tilde and the error disc. In this visual language a strike-through means "removed", so the viewer is told something false. Section 13 says that focus dims the whole object, signs included, and that states stay distinct in combination.

The fix should achieve that a dimmed object looks like the bright object at 35 % as one picture, with nothing inside it showing through anything else. One group opacity per object does that.

### B8. BLOCKING: lines run through group frames they do not belong to and over frame titles

Every route is a cubic between consecutive slots, tangent to the main direction, with no test against nodes or frames between the slots (`src/layout/layered.ts:464`, `:467`). Its diagonal sweep cuts what lies near the slots.

- `groups-4-right`, step −1: "D to B" crosses the frame of Zone C and runs straight through the title text "Zone C". `line-through-group-title.png`.
- `model-api-created-at`, step −1 and all later steps: "session.commit" grazes the top-right corner of Item / User, and visibly enters its frame when the node is opened (step 3). `line-clips-node-corner.png`.
- `groups-4-down` step 1: "B to D" runs along the inside of Zone C's right border.

The fix should achieve that a line keeps clearance from every node that is not its end and from every frame it does not enter, and never crosses a frame's title bar.

### B9. BLOCKING: callouts cover other objects' text, and leaders cross labels

The obstacles a callout avoids are node rectangles, edge labels and edge lines (`view.ts:585`). Group titles, badges, glyphs and packets are not among them, and a candidate whose leader crosses a label can still win (`src/runtime/hud.ts:139`, `:151`).

- `model-api-created-at`, step 9, both themes: "Columns: ID, title, description. No created_at" covers the whole title "Frontend (React)" (`callout-covers-group-title.png`).
- `deck-catalog-cache`, step 5, every moment, both themes: the leader of "Added after the failed canary" runs through the label UPDATE, and the bubble covers the UPDATE line, the corner of Admin panel and, at 25 % and 50 %, the packet "new price" (`callout-leader-through-label.png`).
- `model-frontend-time-format`, step 1: "Rendered by ShareNav on shared pages" sits on the "renders" line.

The fix should achieve that a callout and its leader never cover or cross any text in the picture: group titles, badges, edge labels and packet labels included. It should look further out, with more rings and both sides, before it accepts any crossing.

### S1. SHOULD: arrowheads are detached from their lines whenever glyphs stop growing, and edges end on the bounding box instead of the silhouette

- The line is shortened by `ARROW` = 8 world units (`src/render/line.ts:56`). The arrowhead is scaled down about its tip once the zoom passes 1.7 (`line.ts:165`, `DECOR_MAX`). In open-node views the outer edges therefore end up to 35 px before their arrowhead: `flow-order-emails` step 3 at the left side of the Orders API frame (`arrow-detached-open-frame.png`), and `model-api-created-at` step 3 at Item / User. This is the fault seen in the builder's `3-light-75.png`. Shorten the line by the length of the arrow as drawn.
- Edges end on the node rectangle. On a person, and on a cloud in direction `down`, that is empty space. Customer's edges in `flow-order-emails` start and end 25 to 40 px right of the figure (`edge-end-person-and-wobble.png`). The arrow into Spoke 12 (`hub-12-down`) stops 8 px above the cloud's bumps (`arrow-detached-cloud.png`). A line should touch the silhouette it points at.

### S2. SHOULD: opening and closing a node makes its name unreadable for half the move

During the first half of `open`, the label shrinks to the frame-title size multiplied by the inner scale (`view.ts:260`), but the camera has barely zoomed yet. In `flow-order-emails` step 3 the name "Orders API" is 2 to 6 px from about 200 to 600 ms, and the inner nodes fade in while they are 2 px tall (`open-morph-0-900ms.png`). Closing does the same in reverse: `model-api-created-at` step 4 at 25 % shows a 4 px "Item / User" over a full-size sublabel. The frame itself stays in place and does not jump, which is correct. The fix should keep the label's size on screen continuous across the morph, interpolated together with the camera.

### S3. SHOULD: ports crowd arrowheads together and collide with the corner signs

`assignPorts` spaces ports by `min(18, (side − 26) / (n − 1))` (`layered.ts:916`). Six edges into the 50 px side of Hub service lie 4.8 px apart, which is less than an arrowhead's width, and become one serrated blob (`hub-12-right`, `hub-arrowheads-badge.png`). In direction `down` the ports share the top side with the status glyph and the badge: the badge "12 links" hides two of the six arrowheads, and the busy chip sits on the line "in 1" (`hub-12-down`). The fix should keep ports at least an arrowhead apart, growing the side when needed, and keep them clear of the corner signs, or the signs clear of them.

### S4. SHOULD: parallel runs of lines lie on top of each other

`callouts-packets`: the lines to Node 5, 6 and 7 run as vertical strands 1 to 3 px apart for about 150 px (`fan-lines-and-packets.png`). `deck-catalog-cache` steps 3 to 5: "evict" and SELECT cross at a shallow angle and stay within 3 px of each other for about 40 px (`lines-overlap-select-evict.png`). `dense-30x60-down`: about ten backward edges bundled in one gutter. Neighbouring runs should keep a minimum spacing.

### S5. SHOULD: the badge of a person covers the head

The badge anchor is `cx + 26` at y 9 (`view.ts:72`). Any badge wider than about 30 px extends over the head: "VIP" in `combos` and "b 0" in `kinds-status-marks` (`dimmed-badge-struck-person-badge.png`). Together with the status dot and the mark glyph, the figure becomes hard to recognise. The badge should sit clear of the figure.

### S6. SHOULD: two visuals on one page share one hatch pattern, so the error hatch disappears in one of them

Each instance adds an unscoped rule `.rv-root .rv-hatch-fill { fill: url(#rv-hatch-rvN) }` (`src/render/theme.ts:69`, `viz.ts:195`). The last style element in document order wins for every root. With a light and a dark visual on one page, both use the same pattern, whose stroke takes the theme of the instance that owns it, and the dark visual's hatch becomes dark stripes on a dark body, which cannot be seen (`two-visuals-hatch.png`; measured: both computed fills are `url("#rv-hatch-rv1")`). The core shows several visuals per piece of work. The hatch should be bound to its own instance.

### S7. SHOULD: the host page's text styles leak into the picture and break every measurement

`.rv-root` resets the font family but not the other inherited text properties, and not its own box model. A page with `body { letter-spacing: .12em; word-spacing: 6px; font-style: italic; text-transform: uppercase }` and `div { padding: 12px; border: 4px solid }` produces: every node label wider than its box (18 texts overflowing in `flow-order-emails` step 4), callout text running out of its bubble onto Postgres, badge and packet text out of their pills, and a red border with padding around the picture, with a viewBox of 1248 × 688 drawn into an svg of 1240 × 680 (`hostile-page-css.png`). Fonts set by `svg text {}` and `box-sizing` alone did no harm. The root should reset the inherited text properties (letter-spacing, word-spacing, font-style, font-variant, text-transform, text-shadow) and its padding, border and margin, because the canvas measurement assumes their defaults.

### S8. SHOULD: frame time during focus fades and camera moves misses 60 fps on the hard-limit scenes

My measurement, headless Chromium at 1280 × 720 on a shared machine with 4 cores and load 2.6, playing steps on the library clock:

| Scene | Creation (sync / to first frame) | fps | Frames over 25 ms | Max |
|---|---|---|---|---|
| `dense-30x60-right` (a label on every edge) | 522–668 / 567–736 ms | 50.2 | 83 of 1091 | 150 ms |
| `dense-30x60-down` | 580–979 / 637–1057 ms | 53.2 | 117 of 1158 | 100 ms |
| `inner-8-depth2-right` | 25–96 / 40–137 ms | 57.4 | 100 of 2737 | 67 ms |
| `flow-order-emails` | 18–105 / 34–147 ms | 59.1 | 53 of 3740 | 50 ms |

`npm run perf` (run with `npx tsx scripts/perf.ts`, see point 6) gave 58.8 fps, 9 of 708 frames over 25 ms, a max of 66.7 ms and a creation time of 710 ms. The long frames are not spread out. They come in runs during the first 800 ms of steps with a `focus` change (about 90 objects change opacity, each with two separately composited groups, see B7) and during every camera move: `flow-order-emails` steps 3, 4 and 5 have 33 ms frames throughout their camera action. Steps with packets, pulses or busy dots redraw every frame for as long as they are shown, as the repeats require. The JavaScript cost per frame is small (p95 2.2 to 2.8 ms), so the time goes to style, paint and raster. PLAN V1 asks for 60 fps at the hard limits. Reducing what each frame repaints would fix it: one opacity per object, and a camera that does not force a full re-raster of the SVG every frame. Creation at 0.5 to 1 s for 30 nodes is mostly layout and is worth a look too.

### S9. SHOULD: middle-tone text is weak in the light theme, and packet labels are weak in both

Contrast ratios computed from the resolved tokens:

- The label of an `off` node and a struck removed label use the middle tone, at 2.99 : 1 on the background and 2.73 : 1 on a group fill, in the light theme only (4.48 in the dark theme).
- The request packet's label (paper on accent) is 4.19 in light and 4.30 in dark. The response label (accent on surface) is 4.19 in light and 3.28 in dark. They are 10.5 px text that moves.

Everything else is good: labels 16.0 and 12.2, sublabels 7.5 and 8.2, edge labels 6.9 and 9.9, notes 16.0. Middle-tone text used for labels and packet labels should reach about 4.5 : 1 in both themes.

### S10. SHOULD: with reduced motion, a camera change passes through an empty picture

The camera's fade is `|u − 0.5| × 2` (`src/core/object-frames.ts:134`). The whole scene fades out to the background and back in, so at 100 ms the picture is blank (`flow-order-emails` step 4 in reduced motion; `reduced-camera-blank.png`). For viewers who asked for less motion, a blink of an empty picture at every camera change is worse than a cut. A cross-fade between the two views would keep the content on screen. Everything else in reduced motion matches 3.8: still packets at the end of their path with the path highlighted, fades of 200 ms, the pulse ring still.

### S11. SHOULD: long edges wobble

Consecutive dummy slots that differ by a few pixels produce an S-bump every half-rank (`layered.ts:464`). The dotted "email" edge in `flow-order-emails` and Customer → Web shop look hand-drawn and uneven (`edge-end-person-and-wobble.png`). Long edges should run straight wherever their slots allow.

### N1. NIT: the `active` status is a ring, not a filled dot

`statusGlyph("active")` draws an accent disc with a paper dot in its centre. At small sizes, as on frame titles, it reads as a ring "o". Section 13 says a filled accent dot.

### N2. NIT: the accent is used for decoration

`.rv-title-rule` (`theme.ts:115`) draws an accent bar beside every step title. Section 13 keeps the accent for meaning.

### N3. NIT: the pulse ring is a rounded rectangle around the bounding box

On a cloud or a person (`flow-order-emails` steps 6 and 7), the ring looks like a selection box rather than a ring that grows from the body.

### N4. NIT: dead and duplicated code, numbers without a name

- Unused: `objectRect`, `decoratedRect` and `toScene` in `flow/layout.ts`, `FlowLayout.bounds`, `setStyle` in `render/svg.ts`, and the class `.rv-dot-accent`.
- The cross-fade of two layers for marks and labels (`[from, 1 − p], [to, p]` with a cached class) is written out six times across `NodeView`, `GroupView` and `LineView`. Ring drawing is duplicated in `NodeView` and `GroupView`.
- Numbers without a name in `view.ts`: the shape offsets of cloud and person (15, 14, 0.58, 42, 7, 24.5, 26, 19), the title-bar layout (`8 * g + 8 * g`, `+ 8 * g + 7 * g`, `6 * g + 8 * g`, `14 * g`), the packet's height of 18, cross room of 12 and still offset of +14, and the ring growth (3 + 13 × phase, alpha 0.75). The callout scores in `hud.ts` (40, 200, 20, 30, 12, 900, 400). Arrow half-width 4.6 in `line.ts`.

None of this is fitted to the example scenes. It is the geometry that B5, S1 and S5 trip on.

### N5. NIT: the playground's clock and scrubber drift from the picture

- A click on the scrubber, rather than a drag, seeks the picture, but the thumb and the clock snap back to the old estimate, because `input` and `change` fire before the frame loop runs. Measured: the clock showed 3500 ms while the picture was at about 175 ms.
- On step −1 the clock runs to 903 ms with the thumb at 90 % although nothing moves.
- The clock is an estimate kept by the playground, not the library's time.
- Step buttons repeat the chapter name: "1 Placing the order", "2 Placing the order".

## What was covered, point by point

**1. Run it.** `npm run build` and `npm run shots` ran cleanly at the start: 296 pictures with no page errors. I looked at every step of every target at 25, 50, 75 % and the end through 2 × 2 contact sheets, and at single frames enlarged where something looked wrong. The light theme was covered for every step of all five targets. The dark theme was covered for steps 1 to 7 of `flow-order-emails` and for sampled steps of the other four (two-databases 1, 3 and 4; deck 3 to 5; api-created-at 2, 6, 7 and 9; time-format 1 and 5). Dark pictures matched the light ones fault for fault. I drove the playground (`npm run playground` on port 5391) with a Playwright script: play, pause, scrub by clicks, rate 0.25 and 2, eleven jumps in random order, next after a jump, a theme switch during a packet and back, motion switch, a resize mid-step, viewports of 600, 2400, 320 × 400 and 200 × 200, and quick example switches. There were no console errors, one root, and no leaked style. During the review another thread added `test/review-logic-state.test.ts`, which does not type-check. Since `npm run build` type-checks `test/`, `npm run build`, `shots` and `perf` now fail before building. My later measurements used the `dist/visuals.js` built at 23:50, which is newer than every file in `src/`.

**2. More scenes.** Drawn through the library: the three model-written flow scenes (`api-created-at`, `frontend-time-format`, and `xff-peer-check` from `gen/runs`) and my 18 stress scenes: 30 nodes and 60 edges with a label on every edge (right and down); a chain of nine (right and down); a hub with twelve edges (right and down); four groups with edges between all of them (right and down); an inner flow of eight with depth 2, a group and a callout (right and down); 60-character labels and a 40-character word, patched labels, a 24-character badge and a 32-character packet (right and down); `a->b` with `b->a` and three parallel edges with statuses (right and down); every kind with every status, mark, badge and edge style; combinations (a dimmed node that is changed with status error and a badge; an external node that is added; an open node with a status, a mark and a badge on its title bar; a removed and off node); six callouts with eight packets; and a packet through dimmed, off, person and cloud nodes. All were shot at 50 % and at the end in light, and `kinds-status-marks` and `combos` also at 3300 × 360 in both themes to judge the glyphs at full size. Not drawn: a group with more than two members on every rank; `direction: down` inside a `right` inner flow.

**3. Judging against section 13.** The kinds have six recognisable silhouettes with their glyphs. The mark outline styles, mark glyphs, status glyphs, badge pill, hatch, `off` without fill, removed strike, edge styles, edge status at the midpoint with the label moved aside, edge mark colours and glyph before the label, the packet tones, and the frame-title order (status, title, mark, badge) are all drawn as the section says, in both themes, and stay apart in combination, except where B7 (the dimmed badge), S5 (the person's badge) and N1 (the active ring) say otherwise. No text was wrapped inside a word, no edge label sat on a node, and no colour outside the four was found: there are no hard-coded colours in `src`. The faults are in B1 to B6, B8, B9 and S1 to S5, S11.

**4. Motion as it looks.** I took sequences with `seek` every 16, 50, 60 and 250 ms for `flow-order-emails` steps 3, 4 and 7, `deck-catalog-cache` step 3 (the scene cross-fade), `inner-8-depth2-right` step 2 and `packet-through-dimmed` step 1. I compared neighbouring frames numerically (mean difference of every pair at 16 ms) and found no flicker. The ramps are smooth; the one spike was a pixel-format artefact. Objects appear before packets start on them (T1). Waiting changes appear when the packet has gone under the node. The camera moves smoothly. At the end of every step of every scene, every object the camera names, or the open node, lies fully inside the picture (checked by script on all 24 flow scenes, every step). The open morph keeps the frame in place, apart from S2. The three faults from the builder's pictures are B1 (packet on the neighbouring line), S1 (arrowhead at the open frame) and B2 (label cut by the node). Reduced motion was checked on `flow-order-emails` steps 4 and 7 in both themes; see S10.

**5. Themes.** Light and dark are both designed, not inverted: the dark surface is lighter than its background, the dark group fill is darker than the surface, callouts flip to paper on ink, and the accent is lifted toward paper in dark. Contrast was computed from the resolved tokens (S9). The accent carries meaning everywhere except the title rule (N2). Dimmed accent outlines in dark read as a muted burgundy. That is an allowed mix, but close to looking like a second hue.

**6. Speed.** See S8. `npm run perf` itself could not run after the other thread's test file broke the type check, so I ran `npx tsx scripts/perf.ts` against the existing `dist`, plus my own measurement with long-frame times, creation times and a scrub and theme switch. The machine was shared (4 cores, load 2.6), so the absolute numbers are pessimistic. The pattern of where frames are lost is not.

**7. Robustness of drawing.** Zero-size container: `setStep` resolved at once with `completed: true` and set `step`, `ready` stayed pending, and when the container was given 640 × 360 the step was drawn without animation. Correct. A resize during an animation, both in the playground and in my harness, continued the animation and re-placed callouts. Correct. Two visuals with different themes: see S6. `destroy`: no `.rv-root`, no added style, no canvas left in the page, no animation frame requested after it, methods throw after it, and a second `destroy` is quiet. Measurement in a container that is `display: none` gives exactly the same node sizes as in a visible one. Host CSS: see S7. Not tested: `theme: "auto"` and `motion: "auto"` following a system change, and an iframe.

**8. The code of layout and rendering.** I read `layout/layered.ts` (ranks, slots, ports, routes), `templates/flow/{layout,sizing,view,frame,style}.ts`, `render/*` and `runtime/{viz,camera,hud}.ts`. Attribute writes are cached per element, so a settled frame writes almost nothing. The per-frame work that could be done once is small (the camera bounds and the obstacle unions are allocated each frame). Correctness faults in the code are B1 (`view.ts:616`), B2 (`view.ts:461`, `:622`), B5 (`view.ts:145`, `:160`, `:260`), B6 (`viz.ts:203`), B7 (`view.ts:209`), B8 (`layered.ts:464`), B9 (`view.ts:585`), S1 (`line.ts:56` against `:165`), S3 (`layered.ts:916`), S6 (`theme.ts:69`), S7 (`theme.ts:4`) and S10 (`object-frames.ts:134`). Dead and duplicated code and numbers without names are in N4. Nothing fitted to the example scenes was found.

VERDICT: changes required
