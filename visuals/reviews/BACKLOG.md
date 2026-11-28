# Backlog

Findings left open after a review, one line each, with the review they come from.

## sequence

- N1 (V4 round 1), partly done: a narrow plan (two-line heads of 64 px, gaps of 12) brings the example to 9.2 px at 390×700, but six participants still draw at 4 to 6 px there; a sequence for a phone needs cameras or at most four participants, which the guidance could say.
- N2 (V4 round 1): above the hard limits of 10 participants and 40 messages the schema answers with the shared hint "Remove entries or split the content into more steps or scenes"; the template's own hint is never reached. The mechanism is shared (`core/zod-issues.ts`), so it is left to the core of the engine.

## table

- N3 (V5 round 1), partly done: the table's count warnings now carry a hint, but `countLimit` in `core/check-common.ts` still passes its hint to errors only, so flow's count warnings have none; left to the core of the engine.
- N4 (V5 round 1): a cell's own mark glyph is centred on the outline's bottom-left corner, half outside the cell, right by section 13; drawn just inside, it would overlap the first characters of a left-aligned value at a row of 1.8 label sizes, so moving it needs a place the contract gives.
- N5 (V5 round 1): an empty string is drawn like a missing cell (an update from or to "" shows no struck or new value), and an update from 1 to "1" counts as a change and draws "~~1~~ 1"; both wait for a sentence in section 8.
