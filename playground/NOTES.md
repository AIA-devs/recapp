# Notes for the visuals orchestrator

Changes that Ivan asks for in the playground thread and that touch the contract (`visuals/SPEC.md`) are written here, not made. Changes to the look and the animations are made in `visuals/src/` on the branch `playground`, one commit each, so that they can be carried over to `visuals`.

## Asked changes to the contract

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
