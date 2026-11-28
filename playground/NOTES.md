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

## Found while building the playground

None yet.
