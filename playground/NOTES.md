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

## Found while building the playground

None yet.
