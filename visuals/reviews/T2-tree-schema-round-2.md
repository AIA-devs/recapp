# Review: templates `tree` and `schema`, round 2

Reviewer: independent. I wrote neither contract nor the first review. I read `visuals/SPEC.md` 0.16 in full. 0.16 differs from 0.15 only in the new second paragraph of 3.7 and the version line (`git show 94376fb -- visuals/SPEC.md`). I also read `visuals/spec/tree.md` and `visuals/spec/schema.md` as they stand (both still name SPEC 0.14), the first review `visuals/reviews/T2-schema-tree-round-1.md`, the four examples `visuals/examples/tree-*.json` and `schema-*.json`, and the trial scenes `visuals/reviews/T2-trial-tree.json` and `T2-trial-schema.json`.

**Yardstick.** SPEC 0.16, 3.7, as the orchestrator set it during this review:
- Placement and routing are the builder's choice wherever a contract does not fix them. This covers where the entities of `schema` stand, how a relation runs between its ends, and the node-and-connector picture of the `tree` look. For these I do not count "two builders draw different routes" as a finding. Instead I check four things: that the file states the requirements a picture must meet, that each can be checked on a screenshot, that none contradicts another, and whether the exact rule is sound where the file fixes more geometry than 3.7 asks for.
- Everything else gets the strict yardstick: the rows of the `list` look and the action that moves them, which action carries a node, time, state, the selection payload, and the place of every fact on an object.

**Conventions.**
- Step indexes start at 0, as in `steps[3]`.
- Times are in milliseconds. e(u) is the curve `cubic-bezier(0.42, 0, 0.58, 1)` of 3.8, and e(0.5) = 0.5.
- Row positions are in row heights, counted from the top of the list. "[a–b]" is the part of a row that is drawn after clipping.
- A dimmed object is at 35 %, so the linear `focus` fade at progress p puts a brightening object at 35 + 65 p %.

## 0. Mechanical check

My checkers are temporary and live in this session's scratchpad: `treecheck.py`, `schemacheck.py`, `carry_enum.py` and `mutants.py`, in `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/4f9423be-b9f5-41d4-9334-21b15879084a/scratchpad/`. They follow the two files to the letter, together with the common rules of SPEC 0.16.

- **`treecheck.py`** checks:
  - unknown fields on the scene, nodes and steps;
  - the id pattern, and ids unique over all depths;
  - `look` and `kind`;
  - `collapsed` only on a node with children;
  - `expand` and `collapse`: unknown or childless nodes, a node in both, and the warnings for a no-op;
  - `show` with a hidden ancestor, checked after the lasting fields;
  - `set` keys and status values;
  - `focus`, `pulse`, `callout` and `camera` only on drawn nodes;
  - every limit.

  It then computes E(n, N), visibility, folded nodes and R(n, N); the carrier of every node whose visibility changes, under the three rules of §9.1; and the action list and `minMs` of every step. In the `list` look it also simulates the `rows` action at 21 times from u = 0 to u = 1, as §9.1 "What each action draws" says, with clipping. At each time it checks that no drawn part of a row overlaps another, that u = 0 is the picture of step N−1, and that u = 1 is the jump to step N.
- **`schemacheck.py`** checks:
  - unknown fields;
  - derived field and relation ids, collisions, and explicit ids where two relations share their ends;
  - `kind`, `key` (`"none"` only in `alter`) and `cardinality`;
  - `type` length and line breaks;
  - the new error, a nullable field without `type`, both in the definition and after `alter`;
  - the new warning, a `type` that carries its own nullability;
  - a nullable primary key;
  - `alter` targets and keys, empty patches, and no-op entries;
  - `show` of a field whose entity is hidden, or of a relation with an end that is not drawn;
  - focus, pulse, callout and camera only on drawn objects;
  - the warning for a relation that ends at a removed object;
  - every limit.

  It also computes the action list and `minMs`. It finds the side of every relation end from a longest-path layering of the entity graph (direction right), and lists the shared ends of §8 with the glyph and the look of each relation at every step.
- **Seeded faults** (`mutants.py`): 15 on tree scenes and 15 on schema scenes.
  - Tree, among them: an id used twice, an unknown kind, an unknown node field, `collapsed` on a leaf, `expand` of a leaf, `expand` of an unknown node, a node in both `expand` and `collapse`, focus and a callout under a collapsed folder, `show` under a hidden ancestor, `open` in a tree step, and both tree warnings.
  - Schema, among them: `nullable` without `type` in the definition and after `alter`; the three spellings of the new warning (`string | null`, `Address?`, `text NULL`); a nullable primary key; `alter` on an entity; an empty patch; `cardinality` on a field; `"key": "none"` in a definition; a relation from an object to itself; two relations with the same ends and no id; `show` of a field whose entity is hidden; `status` on a field; the removed-end warning.
  - **All 30 are reported.**
- **`carry_enum.py`** enumerates the carry rules (A.3).

**Result: no errors and no warnings** in `tree-refund-files.json`, `tree-orders-call-tree.json`, `T2-trial-tree.json`, `schema-order-refunds.json`, `schema-user-addresses.json` and `T2-trial-schema.json`. Every `rows` action of the two `list` scenes passes the frame checks. The action lists of all eight worked steps (four in each §15) match the checkers action for action and in the same order.

What the checkers see beyond validation are findings about the files: TR1, TR4, SC2 and SC5 below.

---

# Part A. `tree`

## A.1 The findings of round 1

| # | Class | Status | Reason, where not fully resolved |
|---|---|---|---|
| T1 | BLOCKING | resolved | §6 cites 3.10 point 1. §9.1 has the three carry rules, and §16 row 1 is rewritten. The exhaustive check of A.3 finds exactly one carrier for every node whose visibility changes. The sentence the author added after the rules ("…at the brightness they have at step N") is a new problem, TR1, and is not part of T1 |
| T2 | SHOULD | resolved | §1, §8, §8.1, §8.3, §9.1 (`rows`), §9.2 and §9.3 are as proposed. SPEC 0.14 adopted the camera sentence into 3.10 point 13. All three `rows` actions of the example and both of the trial pass the frame checks (A.2). Three wording points remain (TR3) |
| T3 | SHOULD | resolved | §7, "Which mark a node is drawn with" |
| T4 | SHOULD | resolved | §8.2 callout slot, §8.3 regions. One geometric case is left over under SPEC 0.16 (TR6) |
| T5 | SHOULD | resolved | §8.3, the list region with its part of the margin. One case below the last row is left (TR5) |
| T6 | SHOULD | resolved | `tree-orders-call-tree.json` steps[5] now has `"camera": ["load-customers", "query-in"]`; the sentence is in §1 |
| T7 | SHOULD | resolved | §1, untouched files, moves, new files, line counts |
| T8 | NIT | partly resolved | §16 is as proposed. Line 3 says SPEC 0.14, which is now 0.16 (TR7) |
| T9 | NIT | resolved | §8.2 Blocks, g at least the badge overhang |
| T10 | NIT | resolved | §7, and steps[4] of the call tree has no focus |
| T11 | NIT | resolved | §10 |
| T12 | NIT | resolved | §1; the example's steps[4] no longer has a camera |
| T13 | NIT | resolved | §13, connector in the middle tone |

## A.2 The rows of the `list` look, by the letter

These are the rules as a builder reads them.
- **Folded.** A node is folded at step N when some ancestor a has E(a, N) = `false`.
- **Rows.** The nodes that are not folded take rows 0, 1, 2, … in the order of the scene; that row is R(n, N).
- **`rows` action.** A node with a row at both steps moves from R(n, N−1) to R(n, N) by e(u).
- **Folding block.** The nodes that fold under C, their outermost ancestor collapsed at N, keep their offsets from C's bottom edge. They rise by e(u) × H, where H is the number of their rows at N−1, and are clipped at that edge.
- **Unfolding block.** The nodes that unfold under A, their outermost ancestor collapsed at N−1, start H rows above their places of step N, measured from A's bottom edge. They come down by e(u) × H, with the same clip.
- **Camera.** Camera lists and `"all"` use the places of step N, and `rows` carries the camera (SPEC 3.10 point 13).

### `tree-refund-files.json`, every step

| Step | Change | Rows at step N | `rows` targets | Frame at u = 0.5 | End |
|---|---|---|---|---|---|
| −1 | — | 10. src 0, billing 1, refunds-ts 2, invoice-ts 3, credit-note-ts 4, api 5, routes-ts 6, migrations 7, src-other 8, test 9. Folded: migration-sql, refunds-test | — | — | — |
| 0, 1, 2 | no fold | as at −1 | no `rows` | — | — |
| 3 | `expand: [migrations]` | 11. migrations 7, migration-sql 8, src-other 9, test 10 | migration-sql, src-other, test | migration-sql top at 7.5, clipped at 8, drawn [8–8.5], its lower half. src-other [8.5–9.5], test [9.5–10.5] | = jump; no overlap |
| 4 | `expand: [test]` | 12. refunds-test 11 | refunds-test | refunds-test top at 10.5, drawn [11–11.5]; nothing else moves | = jump; no overlap |
| 5 | `collapse: [billing]` | 9. src 0, billing 1, api 2, routes-ts 3, migrations 4, migration-sql 5, src-other 6, test 7, refunds-test 8 | refunds-ts, invoice-ts, credit-note-ts, api, routes-ts, migrations, migration-sql, src-other, test, refunds-test | refunds-ts [0.5–1.5], fully under billing. invoice-ts drawn [2–2.5]. credit-note-ts [2.5–3.5]. api [3.5–4.5] … refunds-test [9.5–10.5] | = jump; no overlap |

The camera is `"all"` throughout. `rows` carries it from 10 to 11 rows at step 3, from 11 to 12 at step 4, and from 12 to 9 at step 5. There is no `camera` action, as §15 says.

### `T2-trial-tree.json`

- **steps[4]**, `expand: [test-orders]`. There are 18 rows: service-test 15, export-test 16, test-other 17. The targets are service-test, export-test and test-other.
  - At u = 0.5, service-test has its top at 14 and is wholly under the row of test-orders. export-test is drawn [15–16] and test-other [16–17].
  - The callout of the step on test-orders, "Same tests, new place, one new file", wraps to two lines and stays level with row 14.
- **steps[5]**, `collapse: [export]`. There are 15 rows: export 1, api 2, … test-other 14. There are 16 targets, all in the order of the scene.
  - At u = 0.5, export-index is under export, export-csv is drawn [2–2.5], export-pdf [2.5–3.5], and api through test-other at their rows minus 1.5.
  - The leaving callout of step 4 follows its row from 14 to 11 while it fades out from 0 to 300.

Both end at the jump picture with no overlap.

### Five cases made to break it

One scene, `look: "list"`, with root `r` and these children in order:

```
s (collapsed: s1, s2)
f (f1, f2, f3)
h (collapsed: h1 hidden, h2)
c (collapsed: c1)
p (q (q1, q2), p2)
m (m1)
z
```

At step −1 its rows are: r 0, s 1, f 2, f1 3, f2 4, f3 5, h 6, c 7, p 8, q 9, q1 10, q2 11, p2 12, m 13, m1 14, z 15. The steps are:

0. `focus: [f1]` with a callout;
1. `expand: [s]` and `collapse: [f]`;
2. `expand: [h]`;
3. `show: [h1]`;
4. `expand: [c]` and `focus: [c1]`;
5. `camera: [m1]`;
6. `collapse: [p, q, m]`;
7. `camera: "all"` and `expand: [p]`.

| Case | Step | Rows at step N | Carried by | Frame at u = 0.5 | End, overlap |
|---|---|---|---|---|---|
| 1. A folder folds while a sibling above it unfolds | 1 | s 1, s1 2, s2 3, f 4, h 5, c 6, p 7 … z 14 | s1, s2: `expand:s`; f1 to f3: `collapse:f` (rule 1) | s1 under s. s2 [2–3]. f moves from 2 to 4 and is at [3–4]. The block of f rises from f's moving bottom edge: f1 under f, f2 drawn [4–4.5], f3 [4.5–5.5]. h [5.5–6.5] | = jump; none |
| 2. A hidden node inside a block that unfolds | 2 | h 5, h1 6 (empty), h2 7, c 8 … z 16 | h2: `expand:h`. h1 is not drawn at either step, so it has no action, but it is a `rows` target | H = 2. h1's empty row is under h. h2 is drawn [6–7], where h1's empty row will be. c [7–8] | = jump: an empty row 6 and h2 at 7; none. Step 3: `appear:h1` (rule 3), no `rows` |
| 3. A folder collapsed at −1 holds a node that a later step focuses | 4 | c 8, c1 9, p 10 … z 17 | c1: `expand:c`. It fades in bright: it is in the focus list of step 4 | c1 drawn [9–9.5], its lower half. p [9.5–10.5] | = jump; none. The same scene with `focus: ["c1"]` at steps[2] is reported: "not drawn at step 2: its ancestor c is collapsed", the §14 row |
| 4. Two nested folders both fold in one step | 6 | p 10, m 11, z 12 | q, q1, q2 and p2: `collapse:p`, the outermost (rule 1). `collapse:q` carries nothing; q's chevron turns while q fades out with `collapse:p` | One block under p, H = 4: q and q1 under p, q2 drawn [11–12], p2 [12–13]. m moves from 15 to 11 and is at [13–14]. m1 drawn [14–14.5]. z [14.5–15.5] | = jump; none |
| 5. A camera list names a node that gets folded | 6 | as case 4 | m1: `collapse:m` | m1 has no row at step 6. Its camera place is the row of m, its only collapsed ancestor, which moves from 15 to 11. With no `camera` action, `rows` carries the fit from row 16 to row 11 by e(u). Here H = 1, so the fit follows m1's sliding row exactly: both are at 16 − 5e(u) | = jump: row 11; none |

Then step 7. Its `camera` action runs from 0 to 800 and fits `"all"` with the places of step 6, 13 rows. `expand:p` and `rows` then run from 800 to 1600 and carry the fit to 15 rows: q 11, p2 12, m 13, z 14. q stays collapsed, so q1 and q2 stay folded. `minMs` is 1600. The frame at u = 0.5 has p2 drawn [11–12], m [12–13] and z [13–14], with no overlap.

**Two further cases**, both passing:
- a fold above an unfold: f folds and s unfolds below it, while f moves up;
- a hidden and collapsed folder: its child folds and slides under the empty row.

**Verdict on the rows: one layout at every step, one frame at every time, the same end picture by animation and by a jump, and no row drawn over another,** under the reading of "relative to the bottom edge of C's row" in which that edge moves with C's row. The other reading leaves an empty band (TR3).

## A.3 Which action carries a node

The three rules are complete and exclusive.
- **Rule 1 points the right way.** If an ancestor changes its expanded state and x changes its visibility, the ancestor changes in the same direction as x. An expand means x was folded at N−1, so x appears; a collapse means x is folded at N, so x disappears. So the `expand` or `collapse` action rule 1 names always points the right way.
- **Rule 2's ancestor is named.** Say rule 1 does not hold, and a is the outermost ancestor that changes its visibility. Then none of a's own ancestors changes its expanded state or its visibility. So a's `hidden` changes, so a is named in `show` or `hide` and falls under rule 3 itself.
- **Rule 3's node is named.** Say neither rule 1 nor rule 2 holds. Then x's parent is drawn and expanded alike at both steps, so x's own `hidden` changes.

**Enumeration.** The scene is p → q → (x, x2), p → y, plus a root z. I tried every combination of:
- `hidden` on p, q and x at step −1;
- `collapsed` on p and q;
- none, `show` or `hide` on each of p, q and x;
- none, `expand` or `collapse` on each of p and q;

in both looks. That gives 9,936 valid scenes. For every node whose visibility changes:
- exactly one rule applies: rule 1 for 4,530 nodes, rule 2 for 2,280 and rule 3 for 3,856;
- the action that carries it is in the list;
- its direction matches;
- every own `appear` or `disappear` belongs to a rule-3 node.

In the `list` look every `rows` action also passed the frame checks.

Some combinations that a builder might get wrong:

| Step −1 | Step | Result |
|---|---|---|
| x hidden, q collapsed | `show: [x]`, `expand: [q]` | `expand:q` carries x; no `appear:x` (rule 1, as `open` in SPEC 3.8) |
| q hidden and collapsed | `show: [q]`, `expand: [q]` | `appear:q` (rule 3); `expand:q` carries x and x2 |
| q hidden, p collapsed | `show: [q]`, `expand: [p]` | `expand:p` carries q, though q is named in `show`; also y |
| all drawn | `hide: [q]`, `collapse: [q]` | `disappear:q` (rule 3); `collapse:q` carries x and x2 |
| all drawn | `hide: [p]` | x, x2, q and y move with `disappear:p` (rule 2) |
| q collapsed | `collapse: [p]`, `expand: [q]` | x is folded at both steps, so it has no action. `collapse:p` carries q and y. `expand:q` turns q's chevron while q fades out |
| q collapsed | `show: [x]` (x hidden) | nothing: x is not drawn at either step and is prepared (§6) |
| q collapsed, x drawn | `hide: [x]`, `expand: [q]` | x is not drawn at either step, so it has no carrier. In the `list` look x gets an empty row and is a `rows` target |

**SPEC 0.15**, the new sentence in 3.10 point 3, changes nothing here. A node never changes its parent. A node drawn at step N−1 and at step N therefore has all its ancestors drawn at both steps, so no ancestor of it has an `appear` or `disappear`. §9.1 already applies the rules only to "every node x whose visibility changes".

## A.4 Time

**Three steps the file does not work out.**

`tree-refund-files.json` **steps[4]** (`expand: [test]`, `set`, `focus`). There is no camera action, so T0 = 0. The callout of step 3 fades out from 0 to 300.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `set:refunds-test` | refunds-test | 0 | 800 |
| `focus` | refunds-test | 0 | 800 |
| `expand:test` | test | 0 | 800 |
| `rows` | refunds-test | 0 | 800 |

`minMs` = 800. `refunds-test` is carried by `expand:test` (rule 1). It fades in bright, the brightness it has at step 4, while its cross and hatch fade in with `set`.

`tree-orders-call-tree.json` **steps[4]**. T0 = 0. The title of step 3 fades out from 0 to 300.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `set:handler` | handler | 0 | 800 |
| `set:load-customers` | load-customers | 0 | 800 |
| `focus` | — | 0 | 800 |
| `pulse:handler` | handler | 0 | 300 |

`minMs` = 800. The focus ends, so `list-orders`, `query-orders` and `render` go from 35 % to 100 %.

`tree-orders-call-tree.json` **steps[5]**. The camera goes from `"all"` to [load-customers, query-in], so T0 = 800. The pulse ring of step 4 fades out from 0 to 300.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `camera` | load-customers, query-in | 0 | 800 |
| `focus` | load-customers | 800 | 800 |
| `callout:0` | query-in | 800 | 300 |

`minMs` = 1600. The callout sits in the slot of `query-in`, inside the camera's region.

**§15, Worked timing.** All four tables agree with the checker, action for action and in order. The numbers in the prose are right:
- test at 9.5 and the lower half of migration-sql at steps[3];
- api at 3.5 and the drawn halves at steps[5];
- `"all"` going from 10 to 11 rows and from 12 to 9.

Two sentences need a change:
- steps[5]: "their dimming moves with the focus action". This matches SPEC 3.8 but contradicts §9.1 (TR1).
- steps[3] of the call tree lists a `focus` action that exists only because the dimming of nodes that are not drawn changes, and the file does not say so (TR4).

## A.5 Conformance to SPEC 0.16: only what is wrong

| Where | What |
|---|---|
| Line 3 | It names SPEC 0.14 (TR7) |
| §9.1, after the three rules | "Nodes fade in and out … at the brightness they have at step N (3.8, Appearing under focus)". For nodes that fade out, this changes how the `focus` action acts. 3.10's last paragraph allows no such change, and SPEC 3.8 says "Appearing under focus" only for objects that appear (TR1) |
| §8.2 under 3.7 (0.16) | The `tree` look fixes exact geometry that 3.7 would leave to the builder: blocks, levels, slots and connectors. The rule is sound but for one case, and the requirement that would cover that case is not stated (TR6). The `list` look is not placement: its rows fall under 3.10 point 13, which asks for an exact rule, and the rule given is sound (A.2) |
| §9.2, reduced motion | 3.10 point 13 makes `rows` carry the camera; the reduced form of `rows` does not say what the camera does (TR3) |

Points 1 to 13 of 3.10 are otherwise stated and conform. The place of each fact (the list row as a table row, the tree node as a body) conforms.

## A.6 Findings

Totals: 0 BLOCKING, 1 SHOULD, 6 NIT.

### TR1. SHOULD: a node that fades out has two brightnesses (§9.1, §15 steps[5]; SPEC 3.8)

Where:
- §9.1: "Nodes fade in and out as 3.8 says, at the brightness they have at step N (3.8, Appearing under focus)."
- §15, `tree-refund-files.json` steps[5]: "The three files are at 50 % of the `collapse` fade, and their dimming moves with the `focus` action."
- SPEC 3.8: "Appearing under focus. An object that appears at step N fades in at the brightness it has at step N … The `focus` action does not act on it." And under What leaves: "The dimming changes with the `focus` action."

What:
- `seek(5, 400)` in `tree-refund-files.json`: refunds-ts, invoice-ts and credit-note-ts are dimmed at step 4 (focus on refunds-test) and normal at step 5. The `collapse` fade is at 50 %.
  - By §9.1, they are drawn at 50 % × 100 % = 50 %.
  - By §15 and SPEC 3.8, they are drawn at 50 % × 67.5 % = 33.75 %.
- SPEC gives the step-N brightness only to objects that appear. §9.1 extends it to objects that disappear, which is a change to time that 3.10 does not allow.

Proposed wording. In §9.1 replace the paragraph after the three rules with:

> Nodes that appear fade in at the brightness they have at step N, and the `focus` action does not act on them (3.8, Appearing under focus). Nodes that disappear fade out while the `focus` action changes their dimming, as every object does (3.8). In the `tree` look a node's connector fades with it. Within the kinds `appear` and `disappear`, nodes named in the step come first, in the order named (3.8).

### TR2. NIT: the callout of a row that unfolds first stands beside another row (§9.1 `rows`; §15 steps[3])

Where: §9.1, "A callout follows the row of its node."; §15 steps[3], "Its callout follows its row."

What:
- Only nodes are clipped, so by the letter a callout is not.
- In `tree-refund-files.json` steps[3], at 0 the row of migration-sql lies wholly under the row of `db/migrations`. So "Runs once, on deploy" fades in level with `db/migrations`, with its pointer at that row. It is fully drawn at 300, while its row is only e(0.375) ≈ 0.29 of the way down, and it reaches its own row at 800.
- A leaving callout of step N−1 on a node that folds does the same in reverse.
- There is one picture, but for most of its fade-in the callout points at the wrong file.

Proposed wording. In §9.1, `rows`, replace "A callout follows the row of its node." with:

> A callout follows the row of its node. While that row is clipped, the callout and its pointer are clipped with it, at the same edge, across the callout margin.

### TR3. NIT: three sentences about `rows` leave a reading open (§9.1 `rows`, §8.1 Camera, §9.2)

1. **Which bottom edge.** "keep their places relative to the bottom edge of C's row" does not say whether the edge is the moving one.
   - Case 1 of A.2: f moves from row 2 to row 4 while its block folds. If the block keeps the edge of step N−1, then at u = 0.5 the block ends at row 4.5 and h begins at 5.5, which leaves an empty band one row tall.
   - If the edge moves with f's row, the two are contiguous, as the checker found.
2. **The camera place of a folded node.** §8.1 relies on SPEC's "the row of the object that folds it". With nested collapsed folders only the outermost one has a row, so both readings give the same row. The file can name it.
3. **Reduced motion.** §9.2 gives the reduced `rows` as a cross-fade and says nothing of the camera it carries.

Proposed wording.
- §9.1, `rows`: replace "keep their places relative to the bottom edge of C's row and move up by e(u) × H" with:

  > keep their places relative to the bottom edge of C's row, which moves with that row by the rule above, and move up by e(u) × H

- In the same item, replace "relative to the bottom edge of A's row" with:

  > relative to the bottom edge of A's row, which moves with that row

- §8.1, **Camera**: "A camera list and `"all"` use the places of step N. A folded node in a camera list takes the row of its outermost ancestor that is collapsed at step N. The rows carry the camera as SPEC 3.10 point 13 says."
- §9.2, reduced motion: after "from the rows of step N−1 to those of step N" add:

  > ; the camera it carries goes to its fit of step N with the same cross-fade, without moving.

### TR4. NIT: the `focus` action of the call tree's steps[3] exists only because nodes that are not drawn change (§9.1; §15)

Where: §15, `tree-orders-call-tree.json` steps[3], the row `focus | load-customers, load-customer | 0 | 800`.

What:
- Of the nodes drawn at both steps, none changes its dimming:
  - list-orders, query-orders and render are dimmed at steps 2 and 3;
  - handler, load-customer and query-customer are bright at both.
- Only load-customers and query-in change. They are dimmed at step 2 under the focus on load-customer and bright at step 3. They appear at step 3, so the `focus` action does not act on them (3.8).
- A builder who compares the dimming of drawn nodes only builds no `focus` action. Its id is then missing from `viz.steps` and from `retime`.
- SPEC 3.8 ("The dimming changes between step N−1 and N") does not say which objects count. The library counts every object (`src/core/seeds.ts`, as round 1 noted).

Proposed wording.
- §9.1, before **What each action draws**:

  > For the `focus` action (3.8) the dimming of every node counts, drawn or not, as the focus rules of 3.4 give it at each of the two steps.

- §15, steps[3], after the table:

  > The `focus` action exists because the dimming of `load-customers` and `query-in`, which are not drawn at step 2, changes. It changes no drawn node: those two fade in at their brightness of step 3.

The orchestrator may want the first sentence in SPEC 3.8, for every template.

### TR5. NIT: a callout that reaches below the last row lies outside `"all"` (§8.1 Callout margin, §8.3 Regions)

Where: §8.3, "in the `list` look, a node's whole row and the part of the callout margin level with it … `"all"` fits the regions of every node".

What:
- A callout wraps inside a margin 28 characters wide. On the last row, a callout of two lines, or one moved down by whole rows, reaches below the list.
- Every region ends at the bottom of the last row. A list whose height is more than 9/16 of its width is fitted by height, so the picture then ends there and cuts the callout. The trial's 18 rows are such a list with any usual row height.
- Regions decide the camera, so this falls under the strict yardstick.
- The `tree` look has no such gap: its slot is as tall as its tallest stack.

Proposed wording. Add to §8.1, **Callout margin**:

> Where a callout of some step reaches below the last row of that step, the margin reaches as far. The deepest such reach over all steps is reserved from step −1 and belongs to the region of the last row at every step.

### TR6. NIT: in the `tree` look the exact block rule lets a connector cross its parent's own callout box; state requirements instead (§8.2; SPEC 3.7 of 0.16)

Where: §8.2.
- Blocks: "The width w(n) is centred in the block of n, with the body at its left end … the blocks of its children … centred as one group in the block of n."
- Callout slot: "a box 20 characters … wide and as tall as the tallest stack of its callouts at any step … top-aligned with the body."
- Connectors: "a straight line from the bottom centre of the parent's body to the top centre of the node's body".

What:
- **It is sound everywhere else.** The rule is a tidy block layout. A connector runs between two points inside its parent's block, so it cannot reach another block. Badges are kept out of the gap by the g rule.
- **The failing case.** Take a parent with one child, a body 80 px wide and one line tall (`f()`), g = 16 px, a box of 20 characters (about 140 px) and a level gap of 40 px.
  - The child is centred at w(n) / 2 = 118 px from the body's left edge. The body's centre is at 40 px, and the box begins at 96 px.
  - When the box is Δ taller than the body, the connector reaches x = 96 px at a depth of 56 / 78 of its drop (Δ + 40 px). So it enters the box above the box's bottom once Δ > 102 px.
  - Two stacked callouts of 90 characters give about ten lines, which is well over that.
- **What this breaks.** A line then runs across a callout (SPEC 13: "Callouts do not cover the object they point at", "Text is never cut, never overlaps").
- **What 0.16 asks.** Under 0.16 the placement here is the builder's, and no rule of time or of the selection depends on it. Regions use the body and the slot wherever they stand. So instead of a more exact rule, the file should state the requirements and keep its rule only as one way to meet them.

Proposed wording. In §8.2 replace the bullets **Levels**, **Blocks** and **Connectors** with:

> - **Placement** is the builder's (SPEC 3.7) and meets these requirements:
>   - The nodes of one depth stand in one row, top-aligned, and the rows go down by depth.
>   - The children of a node stand below it, left to right in their order.
>   - The subtrees of two nodes of one depth, with their callout slots, never interleave or overlap.
>   - Every place is computed once from every node, hidden ones and those under collapsed nodes included (8.3).
>   - No badge lies over another body, slot or connector.
> - **Connectors.** For every node with a parent, a straight line from the bottom of the parent's body to the top of the node's body. It belongs to the child. It crosses no body, callout slot, badge or label.

Keep the bullets **A node** and **Callout slot**, but drop "In the block rule" if the block rule goes.

### TR7. NIT: the version line, and the two SPEC changes since 0.14 (line 3, §16)

Proposed wording.
- Line 3: "Contract of one template under `visuals/SPEC.md` version 0.16."
- After the table of §16, add:

  > SPEC 0.15 (3.10 point 3) changes nothing here: a node never changes its parent, so no node is drawn at both steps while an ancestor of it appears or disappears. Under SPEC 0.16 (3.7) the rows of the `list` look are fixed exactly, as 3.10 point 13 asks (8.1, 9.1); the placement of the `tree` look is the builder's, under the requirements of 8.2.

VERDICT: accept

---

# Part B. `schema`

The contract was accepted in round 1. I checked only what the author changed or added beyond the reviewer's wording. For each change I asked whether it gives one picture and one payload, contradicts nothing in the file or in SPEC, and, for placement and routing, states requirements that can be checked (SPEC 0.16).

## B.1 What changed

| Change | Verdict |
|---|---|
| **The path of a relation** (§8 Placement, Where a relation ends, The line of a relation; §13 Cardinality glyph) | **Fixed exactly in the file:** the facing rule, a straight horizontal part of at least 16 px at each end, the glyphs on it at 8 px and 12 px from the end, the label at the midpoint of the route, and placement by the flow layout. Under 0.16, the placement and the route between the straight parts are routing. Placement by one flow level is sound and deterministic. The straight parts and the glyphs on them are places of facts, and they give one picture. Moving the route's end points is not sound as an exact rule: the flow layout keeps a route clear of other nodes only for the end points it chose itself, and nothing keeps the moved last segment out of a wider entity of the same layer. **Requirements missing:** that a line runs through no frame, margin or label, and that two lines do not run along each other (SC4) |
| **A relation within one entity**: a loop right of the frame, past the margin, and the node sized for it (author's own) | **Not sound.** Two loops on one entity have their vertical lines at the same distance and lie on top of each other. A relation that leaves the right edge from a row between the loop's rows crosses the loop's vertical line, and its label when the row is level with it (SC4) |
| **Shared ends**, where m counts the different glyphs on a side (author's own reading) | **Two pictures**, on the strict yardstick, because the place of the mark is the line. The glyph can change with `alter`, and the shared part belongs to relations with different marks, dimming and visibility. The trial shows it (SC2) |
| **The null column, the new error and the new warning** | One picture and one payload. Everything agrees: §2 (`type` and `nullable`), §5 ("After every step a nullable field has a `type`"), §7, §10 (`nullable`, `previous.nullable`, "Nullable." and "not nullable"), §13 (Null sign), §14 and §1 (enum values have no `type`). Two small points: the gap between the type and null columns, and the spelling the warning matches (SC6) |
| **A rename**: the old label struck through for one step, in a field row and in a header, and `previous.label` | One payload. **The picture moves:** the new label, and in a header the mark glyph, stand in another place at the rename step than at the next step, and nothing says how they get there (SC1) |
| **Callouts that move down by whole rows**, and the margin as part of the entity's region | The placement is the builder's within the stated requirement: it covers no straight part and no earlier callout. The **region** is strict, because the camera depends on it, and its height is not stated (SC5) |

The new sentence after the action table, "Objects fade in and out … at the brightness they have at step N (3.8, Appearing under focus)", cites a SPEC 0.14 rule and is therefore also new. It has the same problem as tree TR1 (SC3).

## B.2 Time

**`schema-order-refunds.json` steps[5].** The camera goes from [orders] to `"all"`, so T0 = 800. The callout of step 4 and the struck `text` of `orders.status` fade out from 0 to 300.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `camera` | — | 0 | 800 |
| `appear:order-status` | order-status | 800 | 800 |
| `appear:status-type` | status-type | 800 | 800 |
| `focus` | order-status, status-type | 800 | 800 |
| `pulse:order-status.refunded` | order-status.refunded | 800 | 300 |

`minMs` = 1600. The four values move with `appear:order-status`, and the pulse ring starts at 800 while its entity fades in. Since round 1, `order-status.refunded` has no mark of its own, as §1 now says for a new enum.

**`schema-user-addresses.json` steps[3].** T0 = 0. Step 2's callout fades out from 0 to 300. Step 2 struck nothing, because it changed only a key and a cardinality.

| Action | Targets | Start | Duration |
|---|---|---|---|
| `appear:addresses.label` | addresses.label | 0 | 800 |
| `focus` | addresses.label | 0 | 800 |

`minMs` = 800. The `?` of `label` is in the null column of its row and fades in with the row, bright.

**`T2-trial-schema.json`**, every step, from the checker: `minMs` 0, 800, 800, 800, 1600, 800, 1600.

**§15.** All four worked steps agree with the checker, action for action and in order.

## B.3 Mechanical check

There are no errors and no warnings in the two examples or the trial (section 0). The shared-ends listing finds one shared end, in the trial:
- `payment-order` and `refund-order` both end at `orders.id` on the left edge of `orders`, and both draw "one" there, so §8 gives them one end point and one glyph.
- At steps 1 and 2, `refund-order` is marked `added` (accent) and bright, and `payment-order` has no mark and is dimmed.
- At steps −1 and 0, `refund-order` is hidden.

The two examples have no shared end and no loop.

## B.4 Findings

Totals: 0 BLOCKING, 4 SHOULD, 2 NIT.

### SC1. SHOULD: a rename moves the new label, and in a header the mark glyph (§5 Renamed, §8 Name and Width, §13 Struck old label; `schema-user-addresses.json` steps[4] and [5])

Where:
- §5: "shows, during step N, its old label struck through, in the middle tone, just before the new one."
- §8, **What never moves**: "Only types, null signs, key glyphs, cardinality glyphs, labels, badges and the signs of section 13 change."

What:
- `schema-user-addresses.json`:
  - At step 3 the name cell of `user-response.address` reads `address`, from the left of the name column.
  - At step 4 it reads `~~address~~ addresses`, so `addresses` starts one old label and a gap to the right.
  - At step 5 the struck label fades out from 0 to 300, and a jump to step 5 draws `addresses` at the left of the column (3.3).
- Nothing says how `addresses` gets from its place at step 4 to its place at step 5: a jump at 0, a slide, or a cross-fade. The file also says labels do not move.
- The type column does not have this problem. It is right-aligned, so the new type keeps its place and the struck one stands before it.
- In a header, "the mark glyph after the label" is pushed right by the struck label at the rename step and comes back at the next.

Proposed wording.
- §5, **Renamed fields and entities**:

  > A field whose label differs between step N−1 and step N shows, during step N, its old label struck through, in the middle tone, just after the new one. The new label takes the place the old one had, so no label moves when the struck one comes or goes. An entity whose label differs does the same in its header.

- §8, **Name**: "…counts as the new label, a gap and the old one side by side."
- §8, **Header**: add "The label has a slot as wide as the widest label cell of the header over all steps (Width). The mark glyph sits right after that slot, so it never moves."
- §9.1: "`set:x` that changes the label of a field or an entity cross-fades the label from the old text to the new one at its place, and draws the struck old label just after it, fading in, linearly, over the first 300 ms of the action."
- §13, **Struck old label**: "just after the new one".

### SC2. SHOULD: a shared end has no single look, and the sharing changes with `alter` (§8 Shared ends; `T2-trial-schema.json`)

Where: §8, "Relations that end on the same side of the same row or header and draw the same cardinality glyph at that end share one end point and one glyph; their lines part where their straight parts end … When they draw m different glyphs, each glyph gets one end point…"

What:
- **The look of the shared part.** The place of a relation's mark, status and dimming is its line (SPEC 13, "The mark colours the line"), and the cardinality glyph is drawn "in the colour of the line" (§13). A straight part and glyph shared by relations with different looks have no single picture.
- **The trial shows it.** `payment-order` and `refund-order` share the end at `orders.id` (B.3).
  - At step 1, `refund-order` appears, accent and bright. `payment-order` is ink and dimmed.
  - The shared straight part and glyph could be accent or ink, bright or dimmed, and could fade in with `appear:refund-order` or stay as they were. Nothing decides.
- **`alter` changes the grouping.** `alter` changes cardinalities, and with them the glyph at an end. Take `address-owner` in `schema-user-addresses.json` steps[2], where its `from` glyph goes from a bar to a crow's foot. If another relation shared that end, the two would share an end point at step 1 and need two at step 2.
- **So end points would move,** against 3.7 and "What never moves". Or else two different glyphs would sit on one point, which is what round 1 S7 wanted to avoid.

Proposed wording. Replace the bullet **Shared ends** with:

> - **Shared ends.** Relations that end on the same side of the same row or header share one end point and one glyph when their glyph at that end is the same at every step of the scene. Every other relation there has an end point of its own.
>   - **Positions.** With m end points on that side, the k-th, k = 1 … m, in the order of the scene of the first relation that uses it, lies at k / (m + 1) of the height of the row or header, from the top; a single end point lies at the middle. End points are computed once (3.7) and do not move when `alter` changes a cardinality.
>   - **Look.** A shared straight part and its glyph are drawn while at least one of the relations that share them is drawn. They take the colour of the mark those drawn relations have at that step when they all have the same mark, and ink otherwise. They are bright when at least one of those relations is bright. They fade in with the first of them to appear and fade out with the last to disappear.
>   - **The rest of the line.** Everything beyond the shared part belongs to each relation, and the lines part where the straight parts end.

### SC3. SHOULD: an object that fades out has two brightnesses (§9.1 `appear` and `disappear`; SPEC 3.8)

Where: §9.1, "Objects fade in and out as 3.8 says, at the brightness they have at step N (3.8, Appearing under focus); this template draws nothing else during them."

What: this is the same as tree TR1. SPEC 3.8 gives the step-N brightness to objects that appear; for an object that disappears, "the dimming changes with the `focus` action". Example: a field whose entity is hidden at a step that ends a focus on it. By this sentence it is drawn at its fade × 100 %; by SPEC at its fade × (35 + 65 p) %. No worked step of §15 shows it, but every `hide` at a step that changes the focus does.

Proposed wording. Replace that sentence with:

> Objects that appear fade in at the brightness they have at step N, and the `focus` action does not act on them (3.8, Appearing under focus). Objects that disappear fade out while the `focus` action changes their dimming, as every object does (3.8). This template draws nothing else during `appear` and `disappear`.

### SC4. SHOULD: the exact path of a relation is not sound for loops and for moved end points; state requirements (§8 The line of a relation; SPEC 3.7 of 0.16)

Where: §8.
- "Between the outer ends of the two straight parts the line follows the route that the placement gives the relation's edge, with the route's first and last points moved to those outer ends."
- "For a relation within one entity, both straight parts run right from the frame, past the callout margin when there is one, for at least 16 px; a vertical line joins their outer ends, with the label right of its midpoint."

What:
- **Two loops on one entity lie on top of each other.** Take `employees` with `manager_id → id` and `mentor_id → id`.
  - The `to` ends at `id` draw the same glyph, so they share one end point.
  - The straight parts of both loops run to the same distance, so the two vertical lines lie on one x, one over the other.
  - Their labels sit right of two midpoints that can be less than a line apart.
  - The limits allow it: three relation ends per field are recommended, six are the hard limit.
- **Straight parts cross the loop room.** A relation that leaves the right edge from a row between a loop's two rows runs through the loop's vertical line. When its row is level with the loop's label, it runs through the label.
- **Moved end points.** The flow layout keeps an edge's route clear of other nodes only for the end points it chose itself. Moving the first and last points by up to half an entity's height tilts the last segment, and nothing keeps it out of a wider entity of the same layer.
- **What 0.16 asks.** The route between the straight parts is placement and routing, the builder's under 0.16. The file should state what any route must meet, not a more exact recipe. Keep exact what carries a fact: the row an end is at, the facing side, the straight parts, and the glyphs on them.

Proposed wording. Replace the bullet **The line of a relation** with:

> - **The line of a relation.** From each of its two ends the line runs straight and horizontally out of the frame, away from the entity, for at least 16 px, and the cardinality glyph sits on that straight part (section 13). Between the straight parts the path is the builder's (SPEC 3.7) and meets these requirements:
>   - it runs through no entity frame, no callout margin and no label;
>   - it does not run along another relation's line, except on a shared straight part (Shared ends); it may cross another line at a point;
>   - its label sits beside the line near the middle of the part between the two straight parts, on no frame, margin, line or other label.
>
>   A relation within one entity leaves and enters the right edge of its entity and runs in a room right of the callout margin, which the entity's node includes (Placement). Two such loops of one entity, and their labels, never touch.

### SC5. NIT: the height of the callout margin in a region is not given (§8 Regions; `T2-trial-schema.json` steps[5])

Where:
- §8, Regions: "an entity, its frame and its callout margin when it has one".
- §8, Placement: the node is "as tall as its frame and every callout of it that reaches below the frame at some step".

What:
- The trial's steps[5] keeps the camera of steps[4] on `payments`. It pins "Replaced by the refunds table" (29 characters) to `payments.refunded`, the last row, so the callout wraps to two lines and reaches below the frame.
- If the margin is as tall as the frame, the second line is outside the region. A 16:9 fit of this wide region leaves room below, so it shows here, but no rule keeps it in the picture.
- Regions decide the camera, so they must be exact.

Proposed wording. In **Regions**, replace "an entity, its frame and its callout margin when it has one" with:

> an entity, its frame and its callout margin when it has one, where the margin reaches from the top of the header down to the bottom of the entity's node (Placement), so it holds every callout of the entity at every step

### SC6. NIT: the version line, the null column's gap, and the warning's spelling (line 3, §8, §14, §16)

Proposed wording.
- Line 3: "Contract of one template under `visuals/SPEC.md` version 0.16."
- After the table of §16, add:

  > SPEC 0.15 (3.10 point 3) changes nothing here: a field never changes its entity. Under SPEC 0.16 (3.7) the placement of entities and the path of a relation between its straight parts are the builder's, under the requirements of section 8. The end points, the straight parts with their glyphs and the regions are fixed exactly, because a fact or the camera depends on them.

- §8, **Type and nullability**: add "The null column directly follows the type column, with no gap, so a nullable field reads `text?`." Without this sentence one builder draws `text?` and another `text ?`.
- §14, the third warning: "it ends with `?`; or it contains `|` followed by `null` or `undefined`, with or without spaces; or `Optional[` or `Option<`; or the word `NULL` in any case". As written, `string|null` gives no warning.

VERDICT: accept
