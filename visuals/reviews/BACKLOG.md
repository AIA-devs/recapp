# Backlog

Findings left open after a review, one line each, with the review they come from.

## sequence

- N1 (V4 round 1), partly done: a narrow plan (two-line heads of 64 px, gaps of 12) brings the example to 9.2 px at 390×700, but six participants still draw at 4 to 6 px there; a sequence for a phone needs cameras or at most four participants, which the guidance could say.
- N2 (V4 round 1): above the hard limits of 10 participants and 40 messages the schema answers with the shared hint "Remove entries or split the content into more steps or scenes"; the template's own hint is never reached. The mechanism is shared (`core/zod-issues.ts`), so it is left to the core of the engine.

## pipeline

- N1 (V4 round 1): a callout's leader can end where a connector enters its stage (side middle); the HUD's leader end should avoid connector ends, or stage anchors should keep it off the middle of a side.
- N2 (V4 round 1): a U-turn connector leaves the lane frame even where the next stage sits directly below in the same band; it could stay inside the band or drop straight.
- N3 (V4 round 1): in the one-column layout the resting token sits on the connector below its stage, and the start slot and left swing push the column right of centre.
- N4 (V4 round 1): a token move that goes down from column 0 into a lower lane passes briefly over the end of a lane title (transient, under the token's halo).

## table

- N3 (V5 round 1), partly done: the table's count warnings now carry a hint, but `countLimit` in `core/check-common.ts` still passes its hint to errors only, so flow's count warnings have none; left to the core of the engine.
- N4 (V5 round 1): a cell's own mark glyph is centred on the outline's bottom-left corner, half outside the cell, right by section 13; drawn just inside, it would overlap the first characters of a left-aligned value at a row of 1.8 label sizes, so moving it needs a place the contract gives.
- N5 (V5 round 1): an empty string is drawn like a missing cell (an update from or to "" shows no struck or new value), and an update from 1 to "1" counts as a change and draws "~~1~~ 1"; both wait for a sentence in section 8.

## chart, states, tree, buckets, layout, schema

- Timeline S1 and checklist S1 (T3 new contracts round 1): the size estimates of `chart`, `states`, `tree`, `buckets`, `layout` and `schema`, written at SPEC 0.19, still lack the runtime's padding (6.2 wide, 6.0 tall) and the band of the step title with the example chip, which SPEC 3.9 counts since 0.20 and 0.32; `timeline` and `checklist` section 7 have them now. Each file gets them when its template is next reopened.

## composition

- Across S1 (T3 new contracts round 1): `composition.md` section 13.2 point 5 and its four examples still count the stub text of a node at 0.55 a character, as written at SPEC 0.25, where SPEC 3.9 ("Text in an estimate") would count a capital letter or a digit 0.7 and grow each example by about 1.5; the new edge row of section 22.6 already measures with Text. The section follows 3.9 when it is next reopened.
