# Notes for the visuals orchestrator

Changes that Ivan asks for in the playground thread and that touch the contract (`visuals/SPEC.md`) are written here, not made. Changes to the look and the animations are made in `visuals/src/` on the branch `playground`, one commit each, so that they can be carried over to `visuals`.

## Asked changes to the contract

### Every node answers a click; one click enters a node with an inside

Ivan, on `flow/order-emails`: every stage must be clickable. A stage the work changed is entered, as the show enters it with `open`; a stage with nothing new pauses the show, and the agent asks what the viewer wants to know about it. The model that writes the scene decides for every node which of the two it is.

Built on the branch of this thread: the viewer of V2 merged, and in `visuals/src/runtime/input.ts` one click on a node with `inside` selects it and opens it. Against `visuals/SPEC.md` 0.31 these sentences would have to change:

- **Section 5, "The viewer"**: "The **viewer** can open a node with a double-click on it, and go back one level with a double-click on empty space or with the back control …" becomes "The **viewer** opens a node with a click on it, and goes back one level with a double-click on empty space or with the back control …". The rest of the paragraph stays.
- **Section 10, Gestures, first point**: "Click selects one object." becomes "Click selects one object; a click on a node that has `inside` and is not open also opens it."
- **Section 10, Gestures, second point**: "A double-click on a node that has `inside` selects the node as a click does and opens it (section 5). Its first click fires `interact` with kind `select` when it happens, and `onSelect` is called for that click; the double-click then fires `interact` once more, with kind `open`. Nothing waits to see whether a click becomes a double-click." becomes "A click on a node that has `inside` and is not open selects it and opens it (section 5). It fires `interact` once, with kind `open`, and `onSelect` describes the node open, with its id in `openPath`. A second click within 400 ms and 6 px of it belongs to the same gesture and does nothing, so a double-click there is one click. A shift-click on such a node only adds it to or removes it from the selection. Nothing waits to see whether a click becomes a double-click."
- **Section 10, Gestures, third point**: "A double-click on empty space, while a node is open, is one gesture: it goes back one level and keeps the selection, apart from the ids that stop being drawn." becomes "While a node is open, a double-click on empty space goes back one level: its first click clears the selection and fires `interact` with kind `select`, as any click on empty space does, and its second click goes back and fires `interact` with kind `open`." Keeping the selection would need the first click to wait, or a selection that comes back after `select` reported `null`; the core would then hold no selection while the picture shows one.
- **Section 10, Gestures, fifth point**: "Enter or Space on a focused node with `inside` that is already the only selected object opens it; Backspace goes back one level." becomes "Enter or Space on a focused node with `inside` opens it, as a click does; Backspace goes back one level."
- **Section 10, Gestures, new point**: "Over an object that answers a click the pointer shows the cursor `pointer`, and over a node that a click opens the cursor `zoom-in`; the hover sign of section 13 is drawn on both."
- **Section 11, `interact`**: "a double-click on a node with `inside` counts as a click and then an opening (section 10)" becomes "a click that opens a node counts as one opening (section 10)".
- **Section 12, `describeElement`**: it describes the step's own view, so for a node with `inside` that is closed at that step it gives the node closed, as a shift-click selects it, while a plain click gives the node open (`openPath` holds it, and the text says "It is open …"). Either add "A node with `inside` that a click opened is described open; `describeElement` describes it closed", or let `describeElement` describe such a node open. The core's server does not use `describeElement` yet (checked on `main` and `core`), so nothing breaks today.

**What belongs to the platform** (`main` and `core`), not to the library:

- The agent that stops talking and asks by voice "What do you want to know about …?", and takes the viewer's spoken question. The library only reports: `interact` at once for every gesture (the core already pauses on it), and `onSelect` with the element.
- Which of the two cases a selection is: the element of a click that entered a node has its own id in `payload.openPath`; for every other element it does not. The playground's stand-in uses exactly that test (`playground/src/ask/question.ts`). The core's `onSelect` already stores the entered node too, which is useful context for a later question.
- What is sent to the agent with the question: the `text` of the selection, as the playground shows on Enter.

**What the writing model is told**: `visuals/gen/guidance/flow.md` now has the rule (separate commit of this thread): every node is either entered or asked about; a node the work changed and that has parts worth showing gets `inside`; a node with nothing new, and a changed node with nothing to show inside (an outside service, a plain store or queue) gets none; within the limits of 3.9.

**What of the V2 review (`visuals/reviews/V2-round-1.md`) is still open.** Contract 0.30 already took in its sentences, so the code is behind the contract on most of these:

- Closed here: B1 (a relayout drops the viewer's pan and zoom; test in `visuals/test/viewer.test.ts`), B2 (nothing waits any more: a click on a node is reported at once, a click on empty space too), S8 (one key opens: Enter or Space on a node with `inside`), N1 (with no node open, a double-click on empty space is two clicks).
- Open, in the code: B3 (the agent's bubble lies over text when `point` has opened a node); S1 (the stub sentence follows the step, not the view); S2 and S3 (a second `point` after one that opened a node, `clearPoint` after a zoomed `point` that applied nothing); S4 (pointing drops the viewer's selection); S5 (signs over the corner glyphs and the badge); S6 (the hover note lies over nearby text, seen again in `playground/shots/click-question-light.png`); S7 (the wheel and a swipe never reach the page); N2 (the empty inside of an open frame selects the frame instead of going back); N3 and N6 (`INTEGRATION.md`); N4 (the back control in the ring area of the open node); N5 (the note on what the seek comparison proves).
- Done since: selection in `sequence`, `pipeline` and `table` (ARCHITECTURE 4.2): a click, a shift-click, empty space, Escape, Tab, Enter and Space, the hover sign and the cursor, `select`, `point`, `fit` and `describeElement`, as section 10 has them; see the section below. S5 (signs over the corner glyphs and the badge) shows in these templates too: the selection ring and its brackets cross the status glyph, the badge and the mark glyph of a stage, a participant or a table, and the inset ring of a row or a column crosses the mark glyph of the row and of its cells.

### Selection in sequence, pipeline and table: what the contract leaves open

Built to sections 10 to 13 without a change to a sentence. Two places where the contract says nothing and the code chose:

- **A cell with no value.** Section 10 gives a cell the field `value`. A cell that is missing in its row (drawn empty, 8) has no value, and `null` would say the cell holds `null`. The payload leaves `value` out for such a cell, and its text says "It is empty: the row has no value in this column." Proposed sentence for section 10, "Extra item fields by type": "cell: `value`, left out when the cell is missing, and `previous` at the step that updated it, left out when the cell was missing before".
- **How far in the inset signs sit.** Section 13 says selection, hover, focus and pointing on a row, a column or a cell are drawn inset, and that a cell with a mark of its own draws its outline 2 px inside the cell. A selection ring at 2 px lay on that outline and hid it, so a selected changed cell no longer showed it was changed. The inset selection and hover ring now sit 4 picture units in, between the cell's outline and its text, with a thinner line; keyboard focus (rows and columns only, cells are not Tab stops) is a dotted ring at the edge of the object, and pointing a band along the edge. If the contract should fix the places, a sentence for section 13, "Tables": "Inset, the selection and hover ring sits between a cell's own outline and its value, keyboard focus at the edge of the row or column, and pointing along that edge."

How the viewer reaches the parts of a table: a click on the title bar selects the table, on the header of a column the column, on the left gutter of a row (where its mark bar is) or on the space right of its last cell the row, and on a value its cell, the most specific thing under the pointer. Tab reaches the table, its columns and its rows, as section 10 orders them; cells only by pointer or from code.

### A packet passes softly through the nodes of its path (2026-11-28)

Ivan, on `flow/review/r2-chain-8-right`: the token should not teleport from one side of a stage to the other; the stage it passes should light softly in the accent. Built on this branch in `visuals/src/templates/flow/passage.ts`, `frame.ts`, `view.ts`, `style.ts` and `core/timeline.ts` (`packetClock`). Tiles A54 to A57 of the animations show it.

**Times.** None changed: the `packet` action keeps its start and its duration (1200 ms per edge), groups, `minMs`, `runEnd`, repeats, and the moment a waiting change starts (the end of the packet's action). Only where the packet is inside that duration changes. Two things are drawn outside the packet's own action, both pure functions of the step and t: the light of the last node fades out over the 300 ms after the arrival (in the run and in every repeat), and the light of the first node rises over the first 300 ms of the flight.

**3.8, the packet paragraph.** Today:

> At time t it is at the fraction e(u) of the length of its whole path, where u = (t − start) / duration and e is the curve `cubic-bezier(0.42, 0, 0.58, 1)`. That length counts only where the packet can be seen: on each hop, the part of the line on which the whole packet lies between the outlines of the two nodes. At a node it passes, the packet goes from the end of one hop to the start of the next in no time, so it neither hides behind the node nor covers it. It does not slow down at the nodes it passes.

Proposed:

> At time t it is at the fraction e(u) of the length of its whole track, where u = (t − start) / duration and e is the curve `cubic-bezier(0.42, 0, 0.58, 1)`. The track is one continuous line: it starts inside the first node, follows each hop's line, crosses each node it passes from the point where one hop meets the outline to the point where the next hop leaves it (a curve that leaves along the first line and arrives along the second; where the path turns back, it goes in and comes back out the same way), and ends inside the last node. The packet is drawn only where it lies outside the nodes of its path: it slides in under the outline of a node and comes out from under it, and it never covers what is inside a node. The part of a node it passes in which the whole packet is hidden counts at half its length; every other part counts at its length. The track starts and ends where the packet has just slid wholly into its end node, plus, as far as the node has room, the length the packet travels in the first 8 % of its time, so that the slowest part of the curve is spent inside the node; where the node is too small to hide the packet, the track starts or ends with the back of the packet at the far side of the node, and the packet fades in or out over the part of it that sticks out. A packet passes the nodes of its path without stopping.
>
> **The light of a passage.** While a packet is in a node of its path, that node's body is washed with the accent. The light is the share of the packet that is inside the node, divided by the largest share the node can hold, through `smoothstep`: it rises as the packet slides in, is full while the packet is wholly inside, and falls as it comes out. On the first node it is multiplied by min(1, (t − start) / 300). On the last node it is full at the arrival and falls linearly to nothing over the next 300 ms. Two packets, or two passages of one path, light a node with the stronger of their lights. The light is momentary: it is not drawn at a step jumped to, nor after the step ends, and it does not repeat except with its packet.

The sentence of 3.8 on reduced motion does not change: the packet is drawn still, whole, just outside its last node, its path highlighted, and no node is lit.

**Section 13, "Packets".** Today:

> A packet is plainly visible for its whole flight: it is seen to leave its first node and to arrive at its last, and it is never hidden or faded because of what lies under or near it. The layout gives every hop of a packet's path room for this: the part of the line between the two outlines is longer than the packet by at least three label sizes, so the packet is seen whole on every hop and is seen to travel along it. A packet with its halo never covers the label of the edge it rides, nor the name of the node it reaches: that label sits clear of the packet's band.

Proposed:

> A packet is plainly visible for its flight between nodes: it is seen to come out of its first node, to go into and come out of every node it passes, and to go into its last. It is hidden only by the nodes of its own path, while it is inside them, and faded only as 3.8 says for an end node too small to hide it; it is never hidden or faded because of anything else under or near it. The layout gives every hop of a packet's path room for this: the part of the line between the two outlines is longer than the packet by at least three label sizes, so the packet is seen whole on every hop and is seen to travel along it. A packet with its halo never covers the label of the edge it rides, nor anything inside a node: the name of a node it reaches or passes is hidden from it by the node.

and one more entry in the list "One place for each fact", after selection:

> - a packet passing through a node washes the body's fill towards the accent, inside the outline and under every glyph, text, hatch and outline. It is drawn whole even when the node is dimmed (it belongs to the packet, which is never dimmed), and it is drawn on an off node too, which is then filled for as long as the light lasts. The person, which has no body to wash, washes its head and shoulders more strongly. Selection, hover, keyboard focus and pointing are all drawn outside the body, and a pulse is an ink ring, so the wash is never taken for any of them.

**Section 3.4 (never dimmed).** Add "the light of a passage" to "Packets, callouts, the step title, the pipeline item and the ties of a composition are never dimmed."

**Why this design.** Sliding under the outline is the most literal "drives into the stage": the motion never stops or jumps, and nothing is drawn over a node. A wash of the body is the one place on a node that no fact uses yet (outline: mark; corners: status, mark, badge, open sign; body: hatch for error, emptiness for off), it leaves the label readable, and it is inside the body while every sign of attention is outside it. Counting the hidden part at half its length keeps the packet longer on the lines, where it can be read, without changing any time. Ending a little deeper inside the end nodes takes the slowest part of the curve out of sight, so the packet no longer creeps half-inside the outline before it arrives.

**Tests changed for this rule.** `visuals/test/review3-logic-packet.test.ts` ("where a packet is on its path at a time" is replaced by "a packet passes through the node in the middle of its path softly"), `visuals/test/picture.test.ts` ("a packet is plainly visible for its whole flight": full opacity through the middle half of the flight, fades only at the ends). Added: `visuals/test/passage.test.ts`, two cases in `visuals/test/frame.test.ts` (the light at the start and after the arrival, in the run and in a repeat).

### Where the viewer is: the place, and `onSelect` after going back out (2026-11-28)

Three gaps between the library and the product (`web/src/player/Visual.tsx` on `main`): the open path existed only inside a selection payload, so the product did not know that the viewer was inside a node with nothing selected; going back out with the outer node still selected fired `select` but did not call `onSelect`, so the product kept the old text that said the node was open; and nothing said how to put the picture back as the step has it when the show goes on. Built on this branch: `visuals/src/core/place.ts`, a few lines in `visuals/src/runtime/viewer.ts` and `viz.ts`, tests in `visuals/test/place.test.ts`. Against `visuals/SPEC.md` 0.31:

- **Section 10, "The view", new paragraph after it**: "**The place.** The place says where the picture is opened: `{ sceneId, step, openPath, byViewer, text }`, or `null` when no node is open in what is drawn. `openPath` lists the open nodes, outermost first, as `{ id, label }`, with the labels the step gives them; its ids are those of the payload's `openPath`. `step` counts within the scene, as the payload's `step` does. `byViewer` is `true` when the view opens or closes nodes so that the innermost open node differs from the step's own, and `false` when the step's own state opens it. What `point` opens in the view is not part of the place, as it is not used for the selection. `text` is two sentences in the style of the selection's `text`: the first names the open nodes, outermost first, joined by " › ", with the picture, the scene of a deck, the step and the chapter as the first sentence of the selection's `text` gives them; the second is "The viewer opened it." or "The show opened it at this step." Example: `The viewer is looking inside "Orders API" in the picture "Order confirmation emails" (flow), at step 4 of 8. The viewer opened it.` The place is the same with or without a selection. In a template where nothing opens it is always `null`."
- **Section 10, "When the payload is emitted"**, add: "The `place` event follows the same moments: on a step change after `step` and after `select`, before `setStep` returns; on a gesture after `select` and before `interact`. It fires whenever the place differs from the last one emitted, including a change of `step` while a node stays open, and never when it is the same."
- **Section 11, the table of members**, after `viz.getSelection()`: "| `viz.getPlace()` | The current place (section 10) or `null` |".
- **Section 11, the table of events**, after `select`: "| `place` | place or `null` | The place changed: the viewer entered or left a node, a step opened or closed one, or a step change discarded the viewer's view (section 10) |". And in the list of event names wherever it is given: `step`, `error`, `select`, `place`, `interact`.
- **Section 11, the `setStep` point** ("Every `setStep`, including `setStep(viz.step)`, clears pointing and discards …"), add: "So `setStep(viz.step)`, and `mounted.goTo(viz.step, { animate: false })`, put the picture back as the step has it: the nodes the viewer opened are closed, those the viewer closed are open again, and `place` fires with the step's own place if it differs. This is how the core returns the picture to the show when the show goes on."
- **Section 12, `onSelect`**: "`onSelect` is called only after a gesture of the viewer that changes the selection and leaves it non-empty, that is, when `interact` fires with kind `select` or `open` and the selection has changed." becomes "`onSelect` is called only after a gesture of the viewer that leaves the selection non-empty and changes either the selection or the open path, that is, when `interact` fires with kind `select` or `open` and the selection or `openPath` has changed. Going back out with the back control or Backspace while the outer node stays selected calls it with that node described as it is now, with the shorter `openPath`; so does a click that enters a node already selected." The sentence "It is called for what the viewer's own gesture did, … never for a change that code or a step made in between" stays and covers the open path too: `point`, `clearPoint` and step changes never call it.
- **Section 12, `Mounted`**: add "`mounted.viz` is the visual itself, so `getPlace` and the `place` event are there too."

**What the product would do** (platform, not library): keep the last place beside the last element; send the place's `text` with a question when the viewer asks while inside a node with nothing selected; on the next point of the show call `mounted.goTo(step, { animate: false })` with the current step (or let the next step do it). The playground shows the line under the stage (`playground/src/player/Player.tsx`, `data-testid="place"`).

**A consequence in the playground's stand-in.** `playground/src/ask/question.ts` asks nothing for an element whose own id is in its `openPath` (a click that entered). Going back out with the node still selected now gives an element without it, so the stand-in asks about that node. That is what the product's own rule would do too; say if it should not.

### A packet takes 2.4 s for each edge (2026-11-28)

Ivan, watching a diagram in the live product: the packets fly too fast. Only the speed changes. Built on this branch: `TIMING.packetPerEdge` in `visuals/src/core/timeline.ts` goes from 1200 to 2400; it is the one place the number lives (flow's `state.ts` reads it, nothing else does). The 1200 of `TIMING.loop` (a pulse ring, the busy dots) is another thing and stays.

**3.8, the packet sentence.** Today:

> A packet takes 1200 ms for each edge of its path, whatever the length of the edge on screen.

Proposed:

> A packet takes 2400 ms for each edge of its path, whatever the length of the edge on screen.

Everything else in 3.8 stays as written and follows by itself: a group starts when every packet of the group before it has arrived (so a group that starts at T1 and flies k edges arrives at T1 + 2400 k), a waiting change starts at the arrival, the repeats are counted from P1 − P0 + 1500 with the new times, and `minMs` is the latest end. Not changed: 800 ms of a camera move, an `appear` and an ordinary action, 500 ms of a message, 800 ms of the pipeline token, 300 ms of a callout, a pulse and a title and of a waiting change, the 1500 ms before a repeat, reduced motion (packets do not move; they fade in 200 ms at their start, and a start in a later group is later too: with two groups of one edge a packet of the second group now fades in at 3200, not at 2400).

**3.8, the example.** Today:

> Example: `deck-catalog-cache.json` flat step 3 is `scene` (0, 800), `packet:0` (800, 2400), `set:cache` (3200, 300), with `minMs` 3500.

Proposed:

> Example: `deck-catalog-cache.json` flat step 3 is `scene` (0, 800), `packet:0` (800, 4800), `set:cache` (5600, 300), with `minMs` 5900.

**Other sentences that state a time that changes.** `visuals/SPEC.md`, `visuals/INTEGRATION.md`, `visuals/STATUS.md` and `visuals/spec/composition.md`; the other `visuals/spec/*.md` files speak of their own movers (`move` of states, `now` of timeline, 1200 ms each) and do not change.

- SPEC section 12 (the bullet on `fullLength: true`) and INTEGRATION (the bullet on `fullLength: true`): "often 2 to 5 seconds" becomes "often 2 to 8 seconds". The steps of `flow-order-emails` now run from 2.7 to 8.3 s (a step with three packets one after another and a pulse after them is the long one).
- STATUS ("Length of an animated `goTo`"): "A step of a visual often needs 2 to 5 seconds: a packet takes 1.2 seconds per edge." becomes "A step of a visual often needs 2 to 8 seconds: a packet takes 2.4 seconds per edge." The 900 ms bound of `goTo` is not a time of the packet and stays; only the rate it plays at, `max(r, minMs / 900)`, is now higher for the same step (for the step that ran 4700 ms: 8300 / 900, about 9.2, not 5.2).
- `spec/composition.md`, section 11.4: "arrives at T1 + 1200 k" becomes "arrives at T1 + 2400 k". Section 17, rule 4: "1200 ms for each edge (3.8)" becomes "2400 ms for each edge (3.8)".
- `spec/composition.md`, the hand tables (composition is not built yet, so no test states them; the numbers follow from the rule):
  - `composition-mailer-retry.json` steps[3]: `packet:0` (800, 2400, ends 3200), `tie:0` unchanged, `packet:1` (3200, 2400, ends 5600), `set:mailer` (5600, 300, ends 5900), `minMs` 5900; "arrives at `mailer` at 3200" becomes 5600.
  - `composition-refund-rows.json` steps[3]: `packet:0` (0, 2400, ends 2400), `insert:refunds#r3` (2400, 800, ends 3200), `tie:0` (3200, 300, ends 3500), `minMs` 3500; "arrives at 1200" becomes 2400. If the core moves `packet:0` to 1000, the packet runs 1000 to 3400, the insert 3400 to 4200, the tie 4200 to 4500.
  - `composition-refund-rows.json` steps[5]: `packet:0` (800, 2400, ends 3200), `update:refunds#r3.status` (3200, 800, ends 4000), `minMs` 4000; "arrives at 2000" becomes 3200.
  - `flow-webhook-signature-code.json` steps[5]: `packet:0` (800, 2400, ends 3200), `set:hooks` (3200, 300, ends 3500), `minMs` 3500.

**What was tuned to the old time in the passage of a node, and what was decided for each.**

- The fades of an end node that is too small to hide the packet (`fadeIn`, `fadeOut`) and the half weight of the part inside a node: these are lengths on the track, not times. They move with the flight. Unchanged.
- The 8 % of the time (`PASSAGE.settle`) that the track is made to spend inside an end node: a share of the flight, not milliseconds. Unchanged; it is now 192 ms, not 96 ms.
- The light of a node that is passed, and of the first node while the packet leaves it: a function of where the packet is, not of the clock. It rises and falls as the packet slides in and out, so it is slower now, with the packet. Unchanged.
- The 300 ms rise of the light of the first node (`PASSAGE.lead`): stays at 300 ms. It only keeps the light from switching on at the first frame; the light itself follows the packet's position and takes its time from there, so stretching the ramp would only delay the first node's light.
- The 300 ms fall of the light of the last node after the arrival (`PASSAGE.tail`): stays at 300 ms. A `set`, a `mark` or a `pulse` on the node where a packet arrives starts at the arrival and lasts 300 ms; the light now falls in step with that change. If the light lasted longer than the change that comes with it, the node would stay lit after what the packet brought has been drawn. The landing window (`duration + 300`) follows the new duration by itself.

**Tests.** 160 lines of expectations that follow from the packet's time were changed, in 10 files of `visuals/test/` (54 in `actions.test.ts`, 43 in `review-logic-time.test.ts`, 26 in `frame.test.ts`, 16 in `review3-logic-time.test.ts`, 8 in `review2-logic-open.test.ts`, 6 in `viz.test.ts`, 3 in `review3-logic-delivery.test.ts`, 2 in `review2-logic-delivery.test.ts`, 1 each in `review-logic-api.test.ts` and `review3-logic-state.test.ts`). 65 tests failed in the first run on the new number: 63 were edited, 1 (the built module in Node without a DOM) passed after `npm run build`, and 1 was only a timeout of the loaded machine and passed unchanged. Where a test looked at a moment that depended on the old time (a frame of a flight, a moment between the run and a repeat, a wait for the end of a run), the moment was moved to the same place of the new schedule (a frame at 0.45 of a repeating flight is now at 10880 ms, not 9500; the first repeat of step 3 starts at 9800, not 8600); the thing it checks was not changed. Where the moment belongs to a loop that is not the packet's (the 1200 ms ring of a pulse), the moment stayed and the expected phase of the ring moved. `signs.test.ts` scans 0 to 1200 ms for a packet crossing a ring and still finds one, so it is unchanged.

**Playground.** The notes of the tiles A06 ("2.4 s for one line") and A12 ("2.4 s for each") state the new time. The tile "A packet repeats while the step is shown" (A15) holds 8900 ms after the run instead of 6500: with a flight of 2.4 s and 1.5 s of pause, the second repeat ends 7800 ms after the run, so the tile now ends 1.1 s after it, as it did after the old second repeat (5400 + 1100).

### The viewer's signs and the hover note: what was settled (2026-11-28)

Five faults seen on screen after selection, clickable nodes and the soft passage were merged: a ring over a passing packet, a box ring around silhouettes that are not boxes, a selection dimmed with its object, a note left behind after entering a node or a step change, and signs and notes over glyphs, badges and text. Built in `visuals/src/render/signs.ts`, `runtime/viewer.ts`, `runtime/hud.ts` and the views of the four templates. Where the contract is silent or can be read two ways, this is what the code does, with the sentence proposed for it.

- **Whose signs focus dims.** Section 13 says "focus dims a whole object, signs included, to 35 % opacity", and "a selected object that is dimmed … still shows all four facts". Read here as the object's own signs: its mark, status glyph, badge and pulse. The viewer's signs (selection, hover, keyboard focus) and the agent's pointing belong to the viewer, not to the step, and keep full strength on a dimmed object, which stays dimmed under them. The code already drew them that way; the dimmed ring reported in the brief did not show at `anim/packet-through-dimmed` step 1 in this build, and a test now holds it (`visuals/test/signs.test.ts`, a node in flow and a message in sequence). Proposed: "focus dims a whole object and its own signs (mark, status, badge, pulse) to 35 % opacity; the viewer's selection, hover and keyboard focus and the agent's pointing are not dimmed".
- **A ring on a silhouette.** Section 13 says "a solid accent ring 4 px out" without saying out of what. Read as out of the silhouette's own outline: on a cylinder, pipe, person, cloud and page the ring, the hover ring, the dotted focus ring and the pointing halo follow the outline at their distances; on the person that is a contour around head and shoulders, not a box around figure and name. The brackets stay where they are on a box: at the corners of the node, 4 px out, so on a person they frame figure and name. On the small figure, brackets on the figure's own box fused with the ring. The dots of a focus ring on a silhouette are spaced along the outline, so they spread a little on tight curves. Proposed, in the selection point of section 13: "The rings and the halo follow the outline of the silhouette; the brackets stand at the corners of the node."
- **What signs leave whole.** Section 13 says that where a ring or a halo meets a glyph or a badge, "the glyph or the badge is drawn whole above it". Built as the sign stopping 1.5 px short of the glyph or badge, which looks the same because every glyph and badge is an opaque chip, and covers the brackets too. The same rule is extended to packets and to the pipeline token, which the contract does not name: a packet sliding into a node passes through the band where the ring is, and the ring stopped there fuses with an accent packet or cuts through its label. On a person, which hides a packet in two boxes rather than in its outline, only the part of the packet that is seen leaves a gap. Proposed: "Signs never cover a packet, the pipeline token, a glyph or a badge: where a ring, a halo or a bracket meets one, it stops short of it and the packet, token, glyph or badge is drawn whole."
- **When the hover note goes.** Section 10 says only "Resting the pointer on an object for 400 ms shows its `note`." Built: the note goes with the hover when the pointer leaves the object, and also when the picture changes under a still pointer: a step change, entering a node (by click, key or `point`), going back, or `clearPoint` closing what it opened. It comes back 400 ms after the pointer next moves onto an object. Proposed, after that sentence: "The note goes away when the pointer leaves the object and when the picture changes under it: a step change, opening or closing a node. It shows again when the pointer next rests on an object."
- **Where the hover note goes.** Section 13 already says the note is placed as callouts are. It now is: the callout search places it, without a leader, so it may sit on any side of its object, not only above. Nothing to change in the contract.

### The agent shows a component: `open` from code, and `select` and `point` as the agent uses them (2026-11-28)

When the viewer asks the agent "tell me about this component", the agent selects the component, or goes into it if it can be entered, and talks about it. There was no call that opens a node the way the viewer's click does. Built on this branch: `viz.open` in `visuals/src/runtime/viewer.ts` and `viz.ts`, the reason `"no-inside"` in `core/selection.ts`, tests in `visuals/test/agent.test.ts` and, for the four templates, `agentChecks` in `visuals/test/selection-rig.ts`. The playground shows a stand-in for it under the stage (`playground/src/ask/AgentShows.tsx`). Against `visuals/SPEC.md` 0.31:

- **Section 11, the table of members**, after `viz.getPlace()` (or after `viz.getSelection()`):

  | Member | Meaning |
  |---|---|
  | `viz.open(id)` | Open the node `id` in the view as the viewer's click on it does: that node and every node that contains it are open, the camera fits it in 400 ms of real time, and it becomes the selection. `viz.open(null)` closes what the view opened and returns the picture and the camera to the step's own. Not part of the step state: the next `setStep` discards it, as it discards the viewer's view |

- **Section 11, "Ids in `select`, `point` and `fit`"** becomes "Ids in `select`, `point`, `fit` and `open`", and the sentence on what they return: "The four methods return `{ applied: string[], skipped: { id: string, reason: "unknown" | "hidden" | "no-inside" }[] }` and never throw because of an id." Add: "`open` takes one id or `null`. It skips an unknown id as `"unknown"`, an object that is not a node with `inside` as `"no-inside"`, and a node that is not visible at the step as `"hidden"`. A node counts as visible for `open` when the viewer could reach it at this step by opening or closing nodes in the view, as for `describeElement`: an inner node of a closed node can be opened, and so can a node outside the node the step opened. `open(null)` returns empty lists."
- **Section 10, "The view"**, add after the sentence on `point`: "`open(id)` changes the view as the viewer's click on the node does: ids that stop being drawn are dropped from the selection, the selection becomes the node, and `select` fires once if the payload changed, then `place` if the place changed. It removes the pointing and its bubble; what an earlier `point` opened is then kept, and `clearPoint` no longer closes it. On the node that is already the innermost one open, it only makes the node the selection. `open(null)` closes what the view opened, what `point` opened included, removes the pointing, drops the ids that stop being drawn and moves the camera back to the step's value."
- **Section 10, "The place"** (the paragraph proposed above): `byViewer` is `true` after `open` when the innermost open node differs from the step's own, as after the viewer's click: the product cannot tell the agent's opening from the viewer's, and does not need to, since the viewer sees the same picture either way.
- **Section 11, `interact`**: "Not fired for calls made from code" stays and covers `open`.
- **Section 12, `onSelect`**: "`onSelect` is not called on step changes, on `select()` from code, or when the selection becomes empty" becomes "… on step changes, on `select()` or `open()` from code, or when the selection becomes empty".
- **Section 5, "The viewer"**, add at the end: "Code opens a node in the view with `viz.open` (section 11)."

**Settled while checking `select` and `point` for the agent** (no change to the code was needed; tests in all four templates):

- `select([id])` on a drawn object draws the selection, fires `select` once with the full payload of section 10 (the same as `describeElement` gives for that object at that step), and fires no `interact` and calls no `onSelect`. On an inner object of a closed node it is skipped as `"hidden"` and opens nothing.
- **`select` does not move the camera.** After a zoom, an object outside the camera's view is selected but stays unseen. The contract's camera rules for `select` stay; the agent that wants it seen calls `point([id], { zoom: true })` with it, or `fit([id])`. Proposed, in the row of `select`: "It does not move the camera; with `point(ids, { zoom: true })` the agent brings the objects into view."
- `point([id], { zoom: true })` brings the object into view, draws the halo and the bubble, and leaves the selection and its events alone; `clearPoint()` returns the camera to where it was.
- A step change removes the pointing and discards what `open` opened, and the selection follows the rules of section 10 for the new step.

**What the product's agent does** (platform): for a node with `inside` that the viewer asks about, `viz.open(id)`; for anything else `viz.select([id])` then `viz.point([id], { zoom: true })`; when the show goes on, `mounted.goTo(step, { animate: false })` with the current step, or `viz.clearPoint()`, `viz.open(null)` and `viz.clearSelection()` to put the picture back without a step change.

### Going into a node in the view moves as the show does: 800 ms (2026-11-28)

Ivan: going into a node jumps; he wants to see the way in. Built on this branch in `visuals/src/runtime/viewer.ts`, tests in `visuals/test/view-motion.test.ts`, frame strips with `playground/scripts/strip.ts`.

**What the jump was.** The viewer's way in and out already drew the same movement as the step's `open` action (3.8: outer objects fade and the node's body turns into its frame in the first half, the inner objects fade in in the second, the camera on the curve of 3.8), but in 400 ms instead of 800, and its clock started at the click. Under a controlled clock every way in and out was a movement, not a cut. In real time it read as one. The first frame after the click costs the browser 60 to 170 ms (attributes, style and paint of the opening level; measured on this machine), and nothing changed on screen in that time. The next frame then drew a movement already a fifth to two fifths done, which is most of its first half. So the node never visibly grew: the picture went from the small node to a large empty frame, then to the contents. The show's own way in takes 800 ms, so a first frame of that cost is a much smaller share of it, and the strip of it shows the node growing. The show's `open` does not cut, and nothing in it changed: no step timing, no `minMs`.

**What it is now.** Opening and closing a node in the view, by a click, Enter or Space, Backspace, the back control, a double-click on empty space, `viz.open(id)`, `viz.open(null)`, and `point` or `clearPoint` when they open or close a node, take 800 ms of real time, the duration of the `open` action. They move exactly as that action does, and the camera moves over the same 800 ms on the same curve. The clock of the movement starts at the first frame drawn after the change, not at the gesture, so the first frame shows where the movement begins. A way out that interrupts a way in, or the reverse, turns the movement around from where it is and takes the time already spent. Any other interruption starts the new movement from the picture of the last target. A step change or a `seek` to another step ends it at once (11, `setStep`). With reduced motion the end is drawn at once, as before. Pan, zoom, `fit`, `point` without opening, and the return of `setStep(viz.step)` keep their 400 ms. `select`, `place`, `interact` and `onSelect` fire at the gesture or the call, as before, so the selection and the place are true from the first moment of the movement. Escape clears the selection and does not leave a node (section 10), so it has no movement.

Proposed sentences:

- **Section 5, "The viewer"**, last sentence: "Both moves take 400 ms of real time." becomes "Opening and closing a node in the view move as the `open` action does (3.8): they take 800 ms of real time, counted from the first frame drawn after the gesture or the call, and the camera moves with them over the same 800 ms on the same curve. A move that goes back to where an unfinished move came from turns that move around and takes the time it had spent. A step change ends a move at once. With reduced motion the end is drawn at once."
- **Section 10, "The view"**, add: "What `point`, `clearPoint` and `open` open or close in the view moves as section 5 says for the viewer."
- **Section 11, the table of members**, row of `viz.open` proposed above: "the camera fits it in 400 ms of real time" becomes "it opens and the camera fits it as the viewer's click does (section 5)".

### Text is measured as the page draws it; a callout's dot stays off the label (2026-11-28)

Ivan, in the product's player (dark), on the demo's sequence "A drop-off text goes through the outbox", last step: the callout "No pacing: in a burst its own tries hit the 2 s limit" ran about one word past the right edge of its bubble, and the dot at the end of its leader sat on the label `sendSms`.

The cause of the first: the library wrapped and sized every text with widths from a canvas (`measureText` with the font `system-ui, …`), and drew it as SVG text. On macOS a canvas can resolve `system-ui` to another face than the page does (a known browser fault; Firefox bug 2020917 is one record of it), so the drawn text was about 10 % wider than measured. Not only callouts: head labels, badges, message and edge labels, the step title and the hover note all used the same widths. The playground on this Linux machine does not show it, because canvas and page both resolve the font to DejaVu Sans; it shows it when the canvas is made to resolve to another face.

Built on the branch `fix-callout-text-fits`: each visual measures text in a hidden SVG `text` inside its own root, with the same font, so a width is what that page draws, whatever font the page gives. When that text cannot be measured (the root not in the page, or not rendered) the canvas measure is used and the value is not kept. The anchor of a message label (sequence) and of an edge label (flow) is now the label's box with its change mark, 4 px larger on every side, as the table already did for its labels, so the leader's dot ends outside the text.

Against `visuals/SPEC.md` 0.31 these sentences would have to change:

- **Section 11, Lifecycle**: "Text measurement does not depend on the container being visible." becomes "Text is measured as the page draws it, in the visual's own SVG. While the container is not rendered (for example `display: none`) the library measures with a canvas instead; a picture laid out then may be off by the difference between the two until it is laid out again."
- **Section 13, the callouts point**: after "and their leaders cross no text" add "; the dot at the end of a leader lies on no text, and when the callout points at a label, it ends outside the label."

Not done: a visual mounted into a container that is not rendered keeps the canvas widths for its node and head labels until a resize lays it out again (callouts are measured when drawn, so they are always right). The product's page needs no change for this fix.

### A step's callouts while the view goes into a node (2026-11-28)

Seen in the demo (recap `00810b11`, the flow of point 2, step 1): the viewer enters `server.js` while the step's callout "One drop-off at a time" points at it; the callout stayed through the move and afterwards lay over the inside of the node. Built on branch `fix-callout-on-enter` in `visuals/src/templates/flow/select.ts`, `flow/view.ts`, `runtime/viz.ts`, `core/frame.ts`, `core/template.ts`, tests in `visuals/test/callout-view.test.ts`.

**What the contract says.** Callouts are momentary (3.3): a step's callouts belong to it and leave at the next step over 300 ms (3.8, "What leaves"). They may name only objects that are visible once the step's lasting fields are applied (3.6), so a step that opens a node can carry callouts only on that node or on what is drawn inside it, and the show's own `open` never has a callout on an object that stops being drawn. Section 13: callouts do not cover the object they point at and lie wholly inside the picture. Section 10, "The view": what is drawn is the step's state plus the viewer's view, and section 5 says that everything that stops being drawn while a node is open counts as not visible. Nothing says where a callout goes when the view, not the step, opens or closes a node.

**What the code did.** The view already faded out a callout whose object stops being drawn, with the other objects, and faded it back in on the way out. But it placed every callout as the step's own picture places it: its offset was computed once per step from the step's state and the step's camera, and when the object stayed drawn (the entered node itself, now its frame) the bubble kept that offset from the middle of the frame's title bar, which put it over the inside.

**What it does now.** A callout of the step whose object is drawn both before and after the move (the entered node, or an object inside a node the view leaves for an outer one that still draws it) fades out at its old place in the first half of the move and fades in at its new place in the second half, like the objects that leave and come. Its new place is found as section 13 says, in the picture the view shows at the end of the move: with the nodes, labels and lines of the opened node as obstacles and the camera that fits it. When the view goes back to the step's own picture, the callout returns to the place the step gives it. The hover note and the agent's bubble are placed against what the view draws too, not against the step's picture. With reduced motion the end is drawn at once.

Proposed, in section 10, "The view", after the sentence on `openPath`: "A callout of the step whose object stops being drawn when the view opens or closes a node fades out with the objects that leave, and fades in again when it is drawn again. A callout whose object stays drawn fades out in the first half of the move and fades in, in the second half, at a place found by section 13 in the picture the view shows, so it never covers the inside of the opened node."

**Checked, unchanged:** a badge, a status glyph and a mark belong to their node and fade with it; the step title is not tied to an object and stays, on its clear ground at the top; the selection ring of an object that stops being drawn goes at the click, since the id is dropped from the selection then (section 10), so it never lingers; packets are drawn only on the level that is drawn, as before.

### Mounting a diagram: what it costs, and doing it before the show needs it (2026-11-28)

Ivan sees the product's page stutter when the show changes to a diagram. A profile of the player put most of the busy stretch at that moment inside `mount`: schema validation, laying out with text measured one string at a time, and building the drawing. Built on the branch `fix-mount-cost`; measured with `visuals/scripts/mount-cost.ts` (time of `mount` per visual, with validation, text measuring, forced layouts and the first frame apart) on the four diagrams of the demo's recap `00810b11`, in headless Chromium on this machine, which was loaded far above its four cores the whole time (load 20 to 30), so absolute numbers are high and noisy; forced layouts are exact.

What changed inside the library, none of it in what is drawn:

- Text is measured in batches. A wrap measures all its candidate lines in one layout, and each template measures the texts it sizes (labels, sublabels, edge and message labels, cell values, column and table titles, packet labels, badges) for all its objects at once before it sizes them. Forced layouts in one `mount`: flow 102 to 18, sequence 132 to 21, pipeline 40 to 12, table 103 to 12. Widths are the same ones the page draws: the same font in a `text` of the visual's own measuring SVG.
- The container's size is read before the drawing is built, not after it, so the read forces no layout of a full drawing, and a container whose shape is not 16:9 no longer has its scene laid out twice.
- Widths are kept for the container and reused by the next visual mounted into it, until the page loads a font.
- `validateVisual` remembers its result for the same visual object while the object's JSON stays the same; `mount` of that object does not check it again. An object that changed is checked again, and an invalid visual is refused with the same issues.

Mount, median ms, before and after (one plain run; 4× is the CPU slowed 4×):

| visual | plain before | plain after | 4× before | 4× after |
|---|---|---|---|---|
| flow "Where one drop-off travels" | 61 | 37 | 297 | 177 |
| sequence | 38 | 35 | 194 | 181 |
| pipeline | 16 | 12 | 108 | 77 |
| table | 62 | 31 | 233 | 143 |

What is left in a cold `mount` is the layout itself, building the elements, and validation (2 to 11 ms plain). On a page that is busy otherwise this is still more than one frame. Making it smaller still means making the layout algorithms faster; the right answer for the show is to do it before the moment it is needed.

Against `visuals/SPEC.md` 0.31 these sentences would have to be added:

- **Section 12, `validateVisual`**: "It remembers its result for the visual object it was given while the object's JSON does not change; `mount` of that object then does not check it again."
- **Section 12, `mount`**: "A visual may be mounted ahead into a container that is rendered but not visible (`visibility: hidden`, not `display: none`); making the container visible and calling `goTo` then costs no layout of the scene."

What the product's page would call (no change to the library's API): when the show knows the next point is a diagram, during the point before it, `validateVisual(visual)` and `mount(hidden, visual, options)` into a second container that has the stage's size and `visibility: hidden`; at the change, swap the containers' visibility and call `goTo(n, { animate: true })`. Measured with `visuals/scripts/mount-ahead.ts`: the reveal is under 1 ms of script plus the paint of the picture (two frames). The product's page was not changed.

Not done: the library's frame callback while a diagram is shown (0.76 s per 17 s in the product's profile) was not looked at; the sequence's layout still runs once per candidate style, each with its own text batches.

### The palette of the Figma design (2026-11-28)

Ivan: take the colour palette from the product's new design in Figma (file `recapp`, page "03 Diagrams", section "Diagram language", node `86:1355`), violet and black for the accent, and draw every diagram in it. Built on the branch `visuals-figma-palette` in `visuals/src/render/theme.ts`, `visuals/src/templates/flow/style.ts` and `view.ts`. Figma defines both themes, from its variables `diagram/*`, `bg/*`, `ink/on-accent`:

| Token | Figma variable | Light | Dark | Used for |
| --- | --- | --- | --- | --- |
| `--rv-paper` | `diagram/paper` | `#ffffff` | `#111111` | node bodies, chips, the hover note, callout text |
| `--rv-middle` | `diagram/mid` | `#666666` | `#a1a1a1` | sublabels, labels of lines and groups, removed, hover ring |
| `--rv-ink` | `diagram/ink` | `#171717` | `#ededed` | labels, lines, kind glyphs, callouts, focus ring, pulse |
| `--rv-accent` | `diagram/accent` | `#2b16ff` | `#7f73ff` | added and changed, active, packets, token, selection, pointing |
| `--rv-canvas` | `bg/canvas` | `#fafafa` | `#0a0a0a` | the picture's background |
| `--rv-raised` | `bg/raised` | `#f2f2f2` | `#1a1a1a` | group frames, the table's title bar, an open node |
| `--rv-rule` | `diagram/line` | `#d4d4d4` | `#333333` | node outlines, group frames, lifelines, table rules |
| `--rv-accent-soft` | `diagram/accent-soft` | `#ebe9ff` | `#1b1742` | the wash of a packet's passage, halos along a line, the marquee |
| `--rv-on-accent` | `ink/on-accent` | `#ffffff` | `#0a0a0a` | text and glyphs on an accent or ink fill |

Against `visuals/SPEC.md` 0.31 these sentences would have to change:

- **Section 13, "Four colours"**: "Three neutral tones, from the paper to the ink, and one accent hue. Nothing else: no second hue for success, warning or error. Lighter and darker steps come from mixing these four, not from new colours. The default accent is a vivid pink." becomes "Three neutral tones, paper, mid and ink, and one accent hue, given for each theme. Nothing else: no second hue for success, warning or error. Around them stand five fixed tones of the same design: the canvas behind the picture, the raised fill of a frame, the rule of outlines and frames, the soft accent, and the colour drawn on an accent or ink fill. The default accent is violet: `#2b16ff` in the light theme and `#7f73ff` in the dark."
- **Section 13, "One place for each fact"**: "the body outline carries the mark: ink when there is none" becomes "the body outline carries the mark: the rule tone when there is none". Lines stay ink.
- **Section 13, "Themes"**: "light and dark, both designed from the same four colours, neither an inversion of the other" becomes "light and dark, each with its own paper, mid, ink and accent: the paper is the body of a node in that theme and the ink its text, so in the dark theme the paper is the dark tone". The sentence on the `--rv-*` variables gains: "The host sets `--rv-paper`, `--rv-middle`, `--rv-ink`, `--rv-accent`, `--rv-canvas`, `--rv-raised`, `--rv-rule`, `--rv-accent-soft` and `--rv-on-accent`; a host that changes the accent sets `--rv-accent-soft` and `--rv-on-accent` with it."
- **The light of a passage** (above, "A packet passes softly through the nodes of its path"): "washes the body's fill towards the accent" becomes "fills the body with the soft accent", and "The person … washes its head and shoulders more strongly" becomes "The person washes its head and shoulders the same way".

What changes for a host: the meaning of `--rv-paper` and `--rv-ink` in the dark theme is now the product's. `main` sets `.visual .rv-root[data-theme] { --rv-paper: var(--color-surface); --rv-middle: var(--color-muted); --rv-ink: var(--color-ink); --rv-accent: var(--color-accent) }` in `web/src/app.css`, with `#111111`, `#a1a1a1`, `#ededed` and `#7f73ff`: with this library that is exactly Figma's dark theme. With the library before this change the same rule drew the dark theme with a light background (`--rv-bg` was mixed from `--rv-ink`). The playground's `stage.css` now passes the same four as `main` does, in both themes.

### Dimmed things stay readable: focus dims to 72 % (2026-11-28)

The demo's integrator, on the product's dark page: dimmed things are nearly unreadable, the dimmed messages of a sequence dark grey on black. Figma's diagram page shows the same rule as the contract, "Focus dims everything else to 35 %" (the nodes "dimmed 35 %" in both themes). At 35 % a dimmed sublabel or line label falls to 1.6:1 on its surface in both themes, and the dark theme's accent text to 1.6:1. Built on the branch `fix-dark-readability`: `DIM_OPACITY` in `visuals/src/render/facts.ts` is 0.72, the one value every template and every line uses. It is the lowest value at which every dimmed text keeps about 3:1 on its surface in both themes: the worst cases are a middle-tone label on a group frame in the light theme (2.96:1) and an accent label on a group frame in the dark theme (3.10:1). Dimmed ink text keeps 7.2:1 (light) and 8.6:1 (dark), against 17.2:1 and 16.9:1 live.

Against `visuals/SPEC.md` 0.31 this sentence would have to change:

- **Section 13, the selection point**: "focus dims a whole object, signs included, to 35 % opacity" becomes "focus dims a whole object, signs included, to 72 % opacity, so that its text keeps about 3:1 on its surface in both themes".

The callouts were left as they are: Figma's page draws a callout as an ink bubble with text in the surface colour, in both themes ("callout · ink on paper, never over text"), which is what the library draws, so in the dark theme it is a light bubble. Two other looks for Ivan to choose from are in the report of this branch.

## Found while building the playground

None yet.
