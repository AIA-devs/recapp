# Task for the RECAPP agent: a visual for every step, real visuals for algorithms and math, and figure requests

## 0. Context

The viewer watched recap `5fb53d0b` ("'Unsure prices' in the new indexer: what the local branch fixes",
4:53, 7 points, 51 beats; stored at `~/.recapp/recaps/5fb53d0b/recap.json`). The narration and audio are
good. The pictures are not: most of the show is a black stage with a centred title and a caption, and the
two parts that most need a picture (a graph walk over tokens and pools, and the arithmetic of the
fixes) are told with words only.

What I want: **every step of the story has a picture, and algorithms and math get pictures that show the
algorithm or the math itself**, not a box diagram about it. When the narration talks about a pool, the
camera should go into that pool in the token graph and show what is inside it. When it talks about the
BFS, the viewer should see tokens as nodes and pools as edges, the queue, and the walk happening hop by hop.

This file has:
1. why the current pipeline produces what it produces (with code references),
2. what to change in RECAPP (coverage, algorithm/math visuals, drill-down, honesty),
3. a new feature: **figure requests**, so that the library learns which figures are missing,
4. a point-by-point storyboard of recap `5fb53d0b` as the acceptance test,
5. acceptance criteria.

Appendix A at the end holds 9 figure requests written by hand from this recap, in the format the new
feature should write (section 3). Create them as test fixtures (`<slug>.json` + `<slug>.md` + `index.json`)
and use them as the seed set.

## 1. Why the recap looks like this (diagnosis)

| # | Cause | Where | Effect in `5fb53d0b` |
|---|---|---|---|
| D1 | At most **3 animated visuals per show** | `src/visuals/fill.ts:9` `MAX_VISUALS = 3`, enforced in `selectWanted` (`fill.ts:72`) | Points 0, 3, 4, 6 (≈ 97 s of 293 s) are a black title card with captions (see the screenshot of point 4 "Base restarts and the startup pass" at 3:03) |
| D2 | Visuals are opt-in per point and only "for a point whose subject cannot be seen on a page" | `src/pipeline/script.ts:32` (`animated()`) | The model chose visuals for 3 points and `kind: "none"` for the rest |
| D3 | The show is written first, the visual is fitted afterwards, one visual per point | `script.ts:38`, `fillPrompt` in `fill.ts:97` | Point 2 tells **five** different mechanisms (carry-over, empty-pool verdict, Ekubo drain, hysteresis, BFS order) with **one** table; the table can only show "before/after" text cells, not the mechanism |
| D4 | Size guidance: "three to eight nodes … three to seven steps" | `fillPrompt`, `fill.ts` ("What makes a good visual") | Too small for an algorithm walk (a BFS over 8–14 tokens needs 10–20 steps) |
| D5 | The library builds only 4 templates: `flow`, `sequence`, `pipeline`, `table` | `visuals/STATUS.md`, `visuals/catalog.json` | Nothing in the catalog can draw a graph walk, a range/histogram, a threshold over iterations, a time axis, a formula, a branch map or a checklist. `chart`, `timeline`, `states`, `tree`, `code`, `checklist`, `buckets`, `schema`, `layout` have accepted contracts in `visuals/spec/` but are not built |
| D6 | No way for the model to say "the figure I need does not exist" | — | The model silently degrades to `table`/`flow`/`mermaid`/`none`, and nobody learns what was missing |

## 2. What to change

### 2.1 Coverage: a picture for every step

- **Remove the per-show cap of 3** (D1). Replace it with a budget that scales with the show: every point
  gets a visual unless it is a pure transition shorter than ~6 s. Keep a hard upper bound only as a
  safety limit for build time and cost (for example 12 scenes per show), and make it configurable
  (`RECAPP_MAX_VISUALS`).
- **Change the rule in `animated()`** (D2): a visual is the default for every point that has no `do`
  beats; `kind: "none"` must be justified. A point with `do` beats keeps the page, plus a visual beside it
  where the logic behind the page is the subject.
- **Several scenes per point** (D3). A point may carry an ordered list of scenes; each scene owns a run of
  beats. Point 2 of this recap should be 5 scenes + the summary table at the end, not one table.
  (If you prefer to keep one scene per point, then let the script stage split such a point into several
  points instead; the outcome for the viewer is the same.)
- **No dead air.** No beat longer than ~8 s plays over an unchanged picture, and the black title card
  is shown at most ~2.5 s at the start of a point. A `say` beat that is not tied to a step still gets a
  `focus`, `pulse`, `callout` or `camera` move on the current picture.
- **Every number said aloud appears on screen** at the moment it is said (a badge, a tile, a callout, a
  table cell, an axis value). In this recap: 17 pools, 36 Ekubo pools, ~104k pools, $1M, $50k / $100k,
  1–2 %, 2 s vs 0.2 s, 43,200 blocks, 2.4 h, 3,186 blocks, 11 min, +8 commits, 9 commits, 24 files.

### 2.2 Algorithms and math get algorithm and math pictures

Add guidance to the fill prompt (and to `visuals/gen/guidance/general.md`), roughly:

- **Show the state the algorithm keeps, not the components that run it.** For a graph walk that is the
  graph, the current node, the frontier/queue, the visited set and the value written at each node. For a
  cache it is the slots; for a retry it is the attempts on a time axis; for a threshold it is the value
  against the thresholds over iterations.
- **One step = one iteration** (or one meaningful group of iterations). Algorithm scenes may have up to
  24 steps (the engine limit); raise the "3–7 steps / 3–8 nodes" guidance for algorithm scenes to
  "up to 20 steps / up to 16 nodes", and use the camera to stay readable.
- **Before and after on the same layout.** When a fix changes an algorithm, play the old behaviour and
  then the new one on the *same* picture (same positions, same ids), so only the difference moves.
  Use `part: "Before"` / `part: "After"` chapters.
- **Math is a derivation, revealed term by term.** A formula appears, then the values are substituted,
  then the result, each at the sentence that says it. Units are shown. A conversion between two scales
  (seconds ↔ blocks) is drawn as two aligned rulers.
- **Counterfactuals are ghosts.** "Without that rule, thousands of pools would drop to zero" is drawn as a
  faded/dashed version of the bad outcome next to the real one, then removed.
- **Drill-down follows the narration.** When the narration moves from the whole graph to one pool, the
  camera zooms into that edge and opens it (like `flow`'s `inside`/`open`) to the pool's anatomy; when the
  narration comes back, it closes. A graph template therefore needs `inside` on both nodes **and edges**.

### 2.3 Templates

1. Build the accepted contracts that this recap needed, in this order: **`chart`** (tiles, thresholds),
   **`timeline`** (passes over time), **`checklist`** (open items, next steps), **`states`**, **`tree`**.
2. Add new generic templates from the figure requests in Appendix A, highest priority first:
   **`graph-walk`** (+ edge drill-down), **`anatomy`** (a composite object with sides, a computed total
   and a decision), **`range`** (a distribution over a range with a moving cursor),
   **`threshold-rails`**, **`ruler`** (two aligned scales), **`formula`**, **`branch-map`**; and two
   extensions of accepted contracts: **`pass-timeline`** (state carried between recurring runs, on top of
   `timeline`) and **`status-board`** (confidence chips and a "your call" group, on top of `checklist`).
   They must be **domain-neutral**: "token/pool" is the example, not the vocabulary of the template.
   Each goes through the same contract → review → build process as the existing ones
   (`visuals/SPEC.md` 3.10, `visuals/spec/*.md`, size budget 3.9).
3. Composition (V7, `visuals/spec/composition.md`): allow `graph-walk` + `anatomy` and `graph-walk` +
   a queue/`buckets` panel side by side, tied with `tie`. A BFS without its queue on screen is half a BFS.

### 2.4 Honesty of pictures

- Numbers, ids, addresses, file/symbol refs come from the thread, the code or the commits. Never invent a
  production number.
- When the picture needs example data that the thread does not have (for example a small token graph to
  show how BFS works), the scene is marked **illustrative**: a visible chip "example" on the picture,
  `illustrative: true` in the scene data, and the narration does not present it as measured. Real names
  may be used for real things (WBNB, Ekubo, the hub token `0x85E4…` from the commit message), but the
  graph around them is labelled as an example.
- What the agent did not verify keeps its caveat on screen (badge "not run here", "compared file lists
  only", "not found by SHA").

## 3. New feature: figure requests (non-blocking)

Goal: while it builds a recap, the model may say "the best figure for this would be X, which the library
does not have", describe X precisely, and still finish the recap with the best figure that exists. These
descriptions are collected in a folder that I send to the visuals library project.

### 3.1 Rules

- **Never a bottleneck.** The requests come in the *same* model calls RECAPP already makes (the show
  call in `src/pipeline/script.ts` and the fill call in `src/visuals/fill.ts`) as an extra optional field
  of their answer schemas. No extra model call, no retry, no waiting. An invalid request is dropped with a
  warning in the stage note. A request never changes whether or how a visual renders.
- **Always render with the best existing template.** A request carries `fallbackUsed`: the template
  actually used for that beat range, and `lostByFallback`: what the viewer does not see because of it.
  A request with no fallback is rejected.
- **Only when it matters.** A request is allowed when the best existing template loses something the
  narration relies on (an algorithm's state, a quantity on an axis, a drill-down). Max 5 requests per
  recap.
- **Reuse before inventing.** The model is given the list of existing request slugs and their one-line
  summaries (from the index, names only, ≤ 50 entries, so the prompt stays small) and must reuse a slug
  when its figure is the same one.

### 3.2 Request fields (JSON, validated with the same schema tooling as visuals)

```jsonc
{
  "slug": "graph-walk",                 // ^[a-z][a-z0-9-]*$, reuse an existing slug when it is the same figure
  "name": "Graph walk (BFS/DFS) with frontier and drill-down",
  "summary": "≤ 200 chars, generic, no project vocabulary",
  "whatItShows": "the picture, in 3–8 sentences",
  "dataSketch": { },                    // a JSON sketch of the scene data: objects, fields, limits
  "steps": ["the step actions it needs, e.g. visit, enqueue, fail-edge, taint, open-edge"],
  "whyNotExisting": [{ "template": "flow", "missing": "no queue/visited state, no edge drill-down" }],
  "fallbackUsed": "flow",
  "lostByFallback": "the viewer does not see the order of the walk or which tokens became uncertain",
  "example": { "recap": "5fb53d0b", "point": 2, "beats": [1, 5], "narration": "the sentence(s) it illustrates" },
  "priority": 1                          // 1 = the recap is much worse without it, 3 = nice to have
}
```

### 3.3 Storage

- Folder: `$RECAPP_HOME/figure-requests/` (default `~/.recapp/figure-requests/`), overridable with
  `RECAPP_FIGURE_REQUESTS_DIR`.
- One figure = one slug = two files: `<slug>.json` (the latest full request) and `<slug>.md` (human
  readable, the same sections as the requests in Appendix A). A repeated request **appends** a
  "Seen in" entry (recap id, date, point, narration, fallback used) instead of overwriting.
- `index.json`: `{ "<slug>": { "name", "summary", "count", "firstSeen", "lastSeen", "recaps": [], "fallbacks": {"flow": 3} } }`.
- Writes are atomic (tmp + rename) and serialised per slug; a write failure is logged and does not fail
  the recap.
- CLI: `recapp figures` lists slugs by count; `recapp figures --export <dir>` copies the folder (md +
  json + index) for sending to the library project. The recap's stage note says "2 figure requests
  (graph-walk, range)".

### 3.4 Tests

- A fill answer with 0, 1 and 6 requests (the 6th is dropped), an invalid one (dropped, warning), one
  without `fallbackUsed` (dropped).
- The same slug from two recaps → one `.md` with two "Seen in" entries, `count: 2`.
- An unwritable folder → the recap still finishes, the note says requests were not saved.
- The show and fill prompts stay within their current size + the index summary (≤ 50 slugs).
- Seed: the 9 requests of Appendix A load into an empty folder and produce a valid `index.json`.

## 4. Acceptance storyboard: recap `5fb53d0b`, point by point

Rebuild this recap (`recapp start --session <the thread's session>` or a fixture from `recap.json`) and
check each point against this storyboard. Times are from the current timeline. "Now" = what it shows today.

### P0 "Where things stand" (0:00–0:28) — now: black title card
- **branch-map**: `main` with "+8 since", the local branch `fix/indexer-unpriceable-sources` with 9 commit
  dots (26–27 Nov), badge "not pushed", badge "needs rebase".
- On `main`, a marker "unsure rule: in main, running on prod"; on the branch, a bracket "fixes how the rule
  went wrong".
- Callout "not built, not tested, not on a stand in this thread".
- Fallback until `branch-map` exists: `flow` with two groups (main / local branch) or `timeline`.

### P1 "How an unsure price works" (0:28–1:15) — now: a 6-box `flow`
- **graph-walk** (illustrative graph, 8–12 tokens): seeds (CEX-priced tokens) glow first; the walk goes hop
  by hop, the queue panel beside it (composition) shows what is next; each token gets its price label when
  visited. Refs: `discoverTokenPricesAt` (`indexer/internal/indexer/liquidity.go`).
- One price-source edge (pool) read **fails** — red ✕ with the error text "ring too short"
  (`poolPriceVerdict`, `liquidity.go:1186`).
- **Taint spreads**: tokens reachable only through the failed pool turn amber "uncertain"
  (`uncertainCatalogPrices`, `liquidity_bulk_resolvers.go:452`); tokens with another priced path stay green.
- **Drill into one pool** next to an uncertain token: camera zooms into the edge and opens **anatomy**:
  side A priced ($ value), side B "uncertain"; the total is not computable → decision "skip write, keep
  stored liquidity" (`errCatalogPriceUnknown`). Ghost counterfactual: "written as $0 → drops out of
  routing", then the ghost fades. Close the pool, back to the graph.
- **timeline**: the daily full pass saves the uncertain list → the 15-minute T passes start from it
  (arrow carrying the list from pass to pass).

### P2 "Four things that went wrong, and what changed" (1:15–2:45) — now: one 5-column table
Five scenes, each Before → After on the same layout, then the table as the summary that fills row by row:
1. **Failures carried over** (`57298d0`) — **timeline** of T passes on bsc prod, 26 Nov: four reads fail
   once at 22:33 UTC ("ring too short"); Before: the uncertain band is carried into every later T pass, a
   counter "17 pools refused" stays lit until the daily catalog. After: each T pass = saved catalog list +
   its own failures; the band ends after one pass.
2. **Empty pool = failed read** (`57f638e`) — **graph-walk**: 36 empty Ekubo edges flagged as failed →
   taint floods; a **chart** tile counts up to "~104k pools refused" (ETH catalog; ~9k in a T pass). After: the
   same edges get a grey "verdict: empty" mark, no taint, the tile drops.
3. **Ekubo pools with no active liquidity** (`c9e94a9`) — **range** figure: liquidity per tick range,
   the current price sits in a gap with zero active liquidity; positions above hold token0, below hold
   token1. Before: `GetReserves` returns `ErrNotEnoughLiquidity` → treated as a failed read → row frozen
   (badge "last updated Aug–Sep", "up to $1M"; ETH stand: 60 rows in the catalog, 25 per T pass).
   After: two drain swaps animate — the largest token1-in swap takes out the token0 above the price, the
   largest token0-in swap the token1 below (`GetSwappableAmounts`, `resolverReserves`, `liquidity.go:1214`);
   result tiles = the pool's real reserves, "matches the tick sum within 0.01 %"; an empty pool drains 0
   and is written down.
4. **Price source lost its standing** (`d62e101`) — **threshold-rails**: x = passes, y = known-side
   liquidity of one (pool, known token) pair; rails "enter ≥ $100k" and "stay ≥ $50k". Pass N qualifies;
   pass N+1 read fails (gap marker). Before: standing reset → pass N+2 judged at $100k while the value is
   between the rails → token unpriced (not uncertain) → its pools written down (ghost of rows dropping).
   After: the standing carries over the failed read → judged at $50k → still a source.
5. **Prices changed between passes** (`d8abfed`) — **graph-walk** zoomed to 4 nodes: token x reachable
   from a hub (1,500 pools, $2) and a thin token ($1, lower address). Before: two concurrent pair
   evaluations race (two packets), whichever finishes first prices x — play it twice with different
   winners → "$1 / $2". bsc stand 27 Nov: 2 tokens priced via `0x85E4…` instead of WBNB, 1–2 % off, in 2
   of 4 dual checks. After: the visit collects its new tokens, sorts them by known-side liquidity of the
   pools that priced them (deepest pair first, address on a tie), queues them → x = $2 every time.
6. **table** summary: the existing table, but each row's "after" cell fills at the end of its scene, and
   the commit column links to the commit; badge "tests named in commits, not run here".

### P3 "Base restarts and the startup pass" (2:45–3:19) — now: black title card (screenshot)
- **ruler**: a time ruler "24 h" over a block ruler. The cap was computed as 24 h × 3600 / 2 s =
  **43,200 blocks** (**formula** reveal); on Base at 0.2 s/block, 43,200 blocks = 8,640 s ≈ **2.4 h** —
  the block ruler shrinks under the time ruler. Side tiles: ava 0.92 s → 11 h, pol 1.5 s → 18 h.
- Restart 26 Nov 19:32 UTC: cursor 62,609,346 (2.6 h old) vs replay start 62,612,532 → a red gap of
  **3,186 blocks ≈ 11 min** of skipped Base events. After (`615e800`): the window is 24 h of block *time*;
  the gap closes.
- Coupling: **flow** or **checklist**: `c4d7119` (startup full pass off) and `615e800` (replay fix) linked
  with "ship together", because with the startup pass off the replay is the only thing covering the gap.
- **chart** tile: "Pools activated with liquidity change: No data → counted" (`d0ae1b5`).

### P4 "Other open items in the new indexer design" (3:19–4:01) — now: black title card
- **checklist** / status board with a confidence chip on each line:
  - event-driven design: merged into main (`c3a424b`, 26 Nov) ✓
  - `fix/indexer-hook-read-paths` `6f66b51`: probably replaced by main's `f3312f8` (+41 min) — chip "file
    lists compared only"
  - third verify cause `9de44c7`: waiting for the decision on a separate MR
  - active-pool re-evaluation experiment: 6 commits not in main by SHA — chip "not checked by content"
  - 2 open questions from 22 Nov (liquidity-add events vs the not-swappable backoff; bounded retry of a
    failed storage fetch in dex-core)
  - `rewrite/mr53-indexer`: 24 uncommitted files, untouched since 24 Nov → "looks abandoned"
- Fallback today: `table` (built), not `none`.

### P5 "The recap on the server, not localhost" (4:01–4:40) — now: `flow` (fine)
- Keep the flow; add trust-zone groups "internet" / "tailnet" / "loopback", and the three checks as
  response packets: with key → 303/opens; without key → data API 403; shutdown → 403. Badge "no autostart"
  on the forwarder.

### P6 "What I'd do next" (4:40–4:53) — now: black title card
- **pipeline**: rebase onto main → indexer tests through the machine queue → MR on "yes"; the two urgent
  fixes (`615e800` Base restart, `57298d0` bsc carry-over) as priority badges on the MR stage.

## 5. Acceptance criteria

1. Rebuilt `5fb53d0b`: every point has a visual; no picture is unchanged for more than ~8 s of narration;
   the black title card never shows longer than ~2.5 s.
2. P1 and P2 show a token graph with a moving walk (queue visible), a failed edge, the taint spreading, and
   one pool opened into its anatomy and closed again, in step with the sentences that talk about them.
3. Every number in the narration appears on screen at its sentence (list in 2.1).
4. Illustrative scenes carry the visible "example" chip; no invented production numbers.
5. Templates that are not built yet degrade to the best built one (never to `none` while a built template
   fits), and each such degradation that loses something the narration relies on produces a figure
   request in `~/.recapp/figure-requests/` (or reuses a slug and bumps its count).
6. Build time of a recap grows by no more than the extra fill work for the extra scenes; the figure
   requests add no model call.
7. Tests: the feature tests in 3.4, fill-prompt snapshot tests updated, and a fixture test that loads the
   9 seed requests.

## 6. Not in scope

- Changing narration style or voice (the audio is good as it is).
- Domain-specific templates: everything new is generic; the DEX/indexer vocabulary lives only in the
  examples.

## Appendix A. Seed figure requests (9)

### A.1 `graph-walk`: Graph walk with frontier, taint and edge drill-down

- priority 1; fallback used: `flow`; seen in recap `5fb53d0b`, point(s) 1, 2 (P1 b0-b7; P2 b4-b5, b10-b11)
- **Summary.** A graph of entities (nodes) and links (edges, possibly many per pair) walked step by step: current node, queue, visited set, values written at nodes, failed links and a status spreading from them.
- **What it shows.** Nodes are entities (here: tokens), edges are links between them (here: pools; several pools between one pair are one bundled edge with a count and a depth). The walk starts from seed nodes and visits them hop by hop; a side panel shows the queue in order and the visited set. A visited node gets a value label (here: its price). An edge can fail (red cross with a short error); a status (here: 'uncertain') then spreads to every node reachable only through failed edges, while nodes with another good path keep their status. Any edge or node can be opened (camera zooms in, then an inner scene such as `anatomy` replaces it) and closed again. Before/after chapters replay the walk on the same layout. Two concurrent evaluations can be drawn as racing packets to show order-dependence.
- **Step actions.** visit <node> (sets current, moves it from queue to visited); enqueue [<node>…] in a given order; value <node> <label>; fail <edge> <error text>; taint <status> from <edge> (engine computes reachability, or explicit list); race [<edge>,<edge>] winner <edge>; open <edge|node> / open null; ghost <outcome> / clear ghost; camera, focus, pulse, callout as in flow.
- **Why not existing.** `flow`: no queue/visited state, no node values, no taint propagation, packets cannot race, no drill-down on an edge, bundled multi-edges not supported. `tree`: a walk over a graph with cycles and shared children is not a tree.
- **Lost with the fallback.** The viewer does not see the walk order, which tokens became uncertain and why, or the race that made prices change between passes.
- **Narration it illustrates.** "On every pass, the indexer prices tokens by starting from tokens it already knows and walking through pools to new tokens. … Tokens that could only be priced through it are marked uncertain. … A token reachable from two parents took the price of whichever finished first."
- **Data sketch.**

```json
{"nodes": [{"id": "wbnb", "label": "WBNB", "role": "seed|normal", "value": "$612", "status": "ok|uncertain|unpriced"}], "edges": [{"id": "wbnb-x", "from": "wbnb", "to": "x", "count": 1500, "weight": "$4.1M", "inside": "<scene of template anatomy>"}], "queue": {"show": true, "label": "next to visit"}, "illustrative": true, "limits": {"nodes": 16, "edges": 30}}
```

### A.2 `anatomy`: Anatomy of one composite object with a computed total and a decision

- priority 1; fallback used: `flow`; seen in recap `5fb53d0b`, point(s) 1 (P1 b6-b8)
- **Summary.** Open one object and show its parts side by side, each with a value and a status, the formula that combines them into a total, and the decision taken from that total.
- **What it shows.** A card or a split shape for one object (here: a pool) with its parts (here: token A side and token B side). Each part shows a quantity, a unit price and a value, and a status (priced, unpriced, uncertain, failed). Below, the combination rule (here: liquidity = sum of priced sides) is evaluated, and a decision box shows the outcome against a threshold (here: written / not written, keeps stored value). The previous stored value is shown next to the new one. A counterfactual outcome can be drawn as a ghost (dashed) and removed. Designed to be opened from an edge or node of `graph-walk` or `flow`.
- **Step actions.** reveal <part>; set <part> status/value; evaluate rule (shows substituted values); decide <decision>; ghost <outcome> / clear ghost.
- **Why not existing.** `table`: a row cannot show a rule evaluated over its cells and a decision; no opening from a graph edge. `flow`: node 'inside' holds nodes and edges, not quantities and a formula.
- **Lost with the fallback.** 'Those pools skip the write and keep the liquidity they had' is a box label instead of the arithmetic that leads to it.
- **Narration it illustrates.** "Here's the rule for any pool whose value depends on one of those tokens. Those pools skip the write and keep the liquidity they had. Without that rule, one failed read would write thousands of real pools down to zero."
- **Data sketch.**

```json
{"title": "Pool 0xab…12 (V3, 0.05%)", "parts": [{"id": "a", "label": "WBNB side", "amount": "1,204", "price": "$612", "value": "$737k", "status": "priced"}, {"id": "b", "label": "X side", "amount": "3.1M", "price": "?", "status": "uncertain"}], "rule": "liquidity = Σ priced sides", "stored": "$1.48M", "threshold": {"label": "floor", "value": "$50"}, "decision": {"label": "skip write, keep stored", "tone": "ok"}, "illustrative": true}
```

### A.3 `range`: Distribution over a range with a cursor and drains

- priority 1; fallback used: `table`; seen in recap `5fb53d0b`, point(s) 2 (P2 b6-b7)
- **Summary.** Bars of a quantity over a continuous range (ticks, buckets, price bands) with a current-position cursor, what lies on each side of it, and animated removal from one side.
- **What it shows.** A horizontal axis is a range (here: price ticks). Bars show how much sits in each band (here: liquidity of positions); the bars above the cursor hold one asset, the bars below hold the other (two colours). A cursor marks the current position (here: the current price), and a highlighted band shows what is 'active' at the cursor (here: zero, the price sits in a gap). An action drains one side (an arrow sweeps the bars above the cursor away into a tile 'token0 = …'), then the other side. Result tiles show the totals, and a comparison line ('matches the tick sum within 0.01 %').
- **Step actions.** move cursor <at>; highlight active band; drain <above|below> into <tile>; set tile; compare <a> <b> <tolerance>.
- **Why not existing.** `chart`: chart (contract, not built) has bars over categories, but no continuous range, no cursor, no sides, no drain animation.
- **Lost with the fallback.** The viewer cannot see why a pool with zero active liquidity still holds tokens, or what 'the largest swap each way' takes out.
- **Narration it illustrates.** "Ekubo pools with no active liquidity at the current price were never revalued … Now the largest swap each way shows what the pool really holds."
- **Data sketch.**

```json
{"axis": {"label": "price (tick)", "from": -120, "to": 120}, "cursor": {"at": 0, "label": "current price"}, "bands": [{"from": -120, "to": -40, "value": 5.2, "side": "below", "unit": "token1"}, {"from": 20, "to": 90, "value": 3.1, "side": "above", "unit": "token0"}], "active": {"value": 0, "label": "active liquidity at price"}, "illustrative": true}
```

### A.4 `threshold-rails`: A value over iterations against entry/stay thresholds (hysteresis)

- priority 2; fallback used: `table`; seen in recap `5fb53d0b`, point(s) 2 (P2 b8-b9)
- **Summary.** One value plotted per iteration against two horizontal rails (enter and stay), with the object's standing as a band, failed iterations as gaps, and before/after replay.
- **What it shows.** x = iterations (here: passes), y = a measured value (here: known-side liquidity of one price-source pair). Two rails: 'enter ≥ $100k' and 'stay ≥ $50k'. A band under the points shows the standing (qualified / not). An iteration whose measurement failed is a gap marker with the error. The rail that applies at each iteration is highlighted. Before: the standing is lost at the gap, so the next point is judged against the enter rail and fails; consequences drawn as a ghost. After: the standing carries over the gap and the stay rail applies.
- **Step actions.** plot <point>; gap <x> <error>; apply rail <rail> at <x>; set standing <x> on|off; ghost consequence / clear.
- **Why not existing.** `chart`: chart has threshold lines but no per-iteration applied rule, no standing band, no failed-iteration gap.
- **Lost with the fallback.** '$50k vs $100k' is said but not seen; the viewer cannot see why one failed read wrote a token's pools down.
- **Narration it illustrates.** "A pool that qualified last time needs fifty thousand dollars; a new one needs a hundred thousand. One failed read reset that."
- **Data sketch.**

```json
{"x": {"label": "pass", "values": ["N", "N+1", "N+2"]}, "y": {"label": "known-side liquidity", "unit": "$"}, "rails": [{"id": "enter", "value": 100000, "label": "enter"}, {"id": "stay", "value": 50000, "label": "stay"}], "points": [{"x": "N", "y": 130000}, {"x": "N+1", "failed": "read failed"}, {"x": "N+2", "y": 72000}], "illustrative": true}
```

### A.5 `pass-timeline`: Recurring passes on a time axis with state carried between them

- priority 2; fallback used: `flow`; seen in recap `5fb53d0b`, point(s) 1, 2 (P1 b9-b10; P2 b2-b3)
- **Summary.** Periodic jobs on a time axis (a daily full pass, 15-minute passes) and a state set carried from one run to the next, drawn as a band whose size changes per run.
- **What it shows.** A time axis (here: one day, UTC) with two lanes: the daily full pass and the 15-minute T passes. A state set (here: the uncertain list) is a coloured band under the passes; arrows show which run seeds which (the full pass saves the list, T passes start from it). An event marker (here: 4 reads fail at 22:33 UTC, 'ring too short') adds to the band. Before: the band keeps growing/persisting across every later T pass, a counter '17 pools refused' stays lit until the next daily catalog. After: each T pass's band = saved list + its own failures only; the extra part ends after one pass.
- **Step actions.** run <lane> <at>; carry state <from run> <to run>; event <at>; grow|shrink state; set counter; part Before/After.
- **Why not existing.** `timeline`: timeline (contract, not built) draws durations of jobs, not a state set carried between runs. `pipeline`: one thing once through stages; no repetition on a time axis.
- **Lost with the fallback.** 'Each pass inherited the failures of every pass before it' cannot be seen; the fix (only its own failures) looks the same as before.
- **Narration it illustrates.** "The full pass saves the uncertain list, and fifteen-minute passes start from it. … On bsc prod, four reads failed once late in the evening, and the same seventeen pools were refused in every pass until the next daily catalog."
- **Data sketch.**

```json
{"axis": {"from": "2026-11-26T18:00Z", "to": "2026-11-27T06:00Z"}, "lanes": [{"id": "full", "label": "daily full pass", "runs": [{"at": "…", "label": "catalog"}]}, {"id": "t", "label": "T pass", "every": "15m"}], "state": {"label": "uncertain list", "seededBy": "full"}, "events": [{"at": "22:33Z", "label": "4 reads failed", "error": "ring too short"}], "counters": [{"id": "refused", "label": "pools refused", "value": 17}]}
```

### A.6 `ruler`: Two aligned scales (unit conversion) with a window and a gap

- priority 2; fallback used: `none`; seen in recap `5fb53d0b`, point(s) 3 (P3 b1)
- **Summary.** Two parallel rulers in different units (time and blocks), how a window computed in one maps to the other, and the gap that results.
- **What it shows.** Top ruler: wall-clock time (24 h). Bottom ruler: blocks. A window is computed under an assumption (2 s per block → 43,200 blocks) and drawn on the block ruler; then the real rate (0.2 s per block) is applied and the window's projection on the time ruler shrinks to 2.4 h. A cursor marks a stored position (here: the restart cursor 62,609,346, 2.6 h old) and the replay start (62,612,532); the space between them is a red gap labelled '3,186 blocks ≈ 11 min skipped'. After the fix the window is measured on the time ruler and covers the cursor.
- **Step actions.** show ruler; place window (unit); change rate (window projection animates); mark <id>; gap <from> <to>; part Before/After.
- **Why not existing.** `timeline`: one time axis only; no second scale with a variable rate. `chart`: no aligned dual axes, no projected window.
- **Lost with the fallback.** The whole point was a black title card: 'a day counted in blocks is 2.4 hours on Base' was only spoken.
- **Narration it illustrates.** "That day was counted in blocks, assuming a two-second block time. Base now makes a block every fifth of a second, so it replayed only about two and a half hours. The restart on the twenty-sixth skipped about eleven minutes of Base events."
- **Data sketch.**

```json
{"top": {"unit": "h", "from": -24, "to": 0}, "bottom": {"unit": "block", "from": 62569332, "to": 62612532}, "rate": {"assumed": "2 s", "real": "0.2 s"}, "window": {"blocks": 43200}, "marks": [{"id": "cursor", "at": 62609346, "label": "cursor (2.6 h old)"}, {"id": "start", "at": 62612532, "label": "replay start"}], "gap": {"from": "cursor", "to": "start", "label": "3,186 blocks ≈ 11 min"}}
```

### A.7 `formula`: Formula revealed term by term with substituted values and units

- priority 2; fallback used: `none`; seen in recap `5fb53d0b`, point(s) 3 (P3 b1)
- **Summary.** A short derivation: the formula, then each value substituted at the sentence that says it, then the result with units; optionally two variants (before/after) side by side.
- **What it shows.** One to four lines of math. Step 1 shows the symbolic formula (window_blocks = 24 h × 3600 / block_time). Step 2 substitutes the assumed value (2 s) and shows 43,200 blocks. Step 3 reinterprets with the real value (43,200 × 0.2 s = 8,640 s ≈ 2.4 h), the wrong assumption struck through. Units are typeset. Can be attached to another scene as a side panel (composition).
- **Step actions.** reveal <line>; substitute <symbol> <value>; strike <term>; highlight result.
- **Why not existing.** `code`: code (contract, not built) shows source lines, not typeset math with substitution. `table`: no expressions.
- **Lost with the fallback.** Numbers said aloud (43,200, 2.4 h) never appear on screen.
- **Narration it illustrates.** "That day was counted in blocks, assuming a two-second block time …"
- **Data sketch.**

```json
{"lines": [{"id": "f", "tex": "W = \\frac{24\\,h \\cdot 3600}{t_{block}}"}, {"id": "s1", "tex": "W = \\frac{86400\\,s}{2\\,s} = 43{,}200\\ \\text{blocks}"}, {"id": "s2", "tex": "43{,}200 \\cdot 0.2\\,s = 8{,}640\\,s \\approx 2.4\\,h"}]}
```

### A.8 `branch-map`: Branches and commits relative to main, with status chips

- priority 3; fallback used: `none`; seen in recap `5fb53d0b`, point(s) 0, 4 (P0 b0-b3; P4 b0-b5)
- **Summary.** A git-style lane picture: main and a few branches, commit dots with short labels, ahead/behind counts, and chips such as not pushed, merged, superseded, abandoned.
- **What it shows.** main as a horizontal lane with its recent merges; each branch forks from its base with its commit dots (sha + 3-word label); counters '9 ahead', '8 behind'; chips per branch: not pushed, needs rebase, merged as <sha>, probably superseded by <sha> (confidence), abandoned (dirty files, last touched). A step can highlight one commit and open its message summary.
- **Step actions.** show lane <branch>; highlight <sha>; chip <branch> <text>; link <sha> superseded-by <sha>.
- **Why not existing.** `table`: no fork/merge geometry, ahead/behind is just text. `flow`: commits are not services; no lanes.
- **Lost with the fallback.** 'nine commits, not pushed, main gained eight' and the open-items list were spoken over a black screen.
- **Narration it illustrates.** "All the unsure-price fixes are on this server, on one local branch: nine commits … Main has gained eight commits since then."
- **Data sketch.**

```json
{"main": {"commits": [{"sha": "c3a424b", "label": "event-driven design merged", "date": "2026-11-26"}, {"sha": "f3312f8", "label": "grouped reads vs reorgs"}]}, "branches": [{"name": "fix/indexer-unpriceable-sources", "base": "c3a424b", "commits": 9, "ahead": 9, "behind": 8, "chips": ["not pushed", "needs rebase"]}, {"name": "fix/indexer-hook-read-paths", "commits": 1, "chips": ["probably superseded by f3312f8 (file lists only)"]}]}
```

### A.9 `status-board`: Checklist / status board with confidence chips

- priority 3; fallback used: `none`; seen in recap `5fb53d0b`, point(s) 4, 6 (P4 b0-b5; P6 b0-b1)
- **Summary.** Open items as a list with state (done, waiting for decision, unknown, abandoned), the evidence behind each and how sure the agent is.
- **What it shows.** One line per item: an icon for its state, a short label, a ref (sha/branch), and a confidence chip ('verified', 'file lists compared only', 'not checked by content'). Items light up one by one with the narration; questions waiting for the user are grouped and marked 'your call'.
- **Step actions.** reveal <item>; set state; chip <item> <confidence>; group <items> <label>.
- **Why not existing.** `checklist`: an accepted contract exists (visuals/spec/checklist.md) but it is not built; check whether it covers confidence chips and 'your call' grouping, otherwise extend it.
- **Lost with the fallback.** Six open items with different certainty were spoken over a black screen.
- **Narration it illustrates.** "One branch about reads and reorgs looks replaced by a fix main got forty minutes later. I only compared which files they touch, not the code."
- **Data sketch.**

```json
{"items": [{"id": "design", "label": "event-driven design merged", "state": "done", "ref": "c3a424b", "confidence": "verified"}, {"id": "verifyfp", "label": "third verify cause", "state": "waiting", "ref": "9de44c7", "owner": "user"}, {"id": "rewrite", "label": "rewrite/mr53-indexer", "state": "abandoned", "note": "24 dirty files since 24 Nov"}]}
```