# Template `branch-map`

Template file for `visuals/SPEC.md` version 0.33, written under SPEC 3.10. It extends the common rules only in the ways SPEC 3.10 allows, and states each one (section 15). "3.4", "3.10 point 7", "SPEC section 13" and so on are parts of SPEC; a bare "section 7" is a section of this file. Examples: `visuals/examples/branch-map-local-fixes.json`, `visuals/examples/branch-map-open-branches.json`. Asked for by figure request A.8 of `docs/tasks/figures.md` (branch `figures`).

## 1. What it is for

Where work stands in version control, as lanes: the trunk (`main`) runs left to right on top, and a few branches fork from it below, each a lane of commit dots with a short sha and a short label. Each branch shows how far it is ahead of the branch it forks from and how far behind, chips for its state (not pushed, needs rebase, merged, probably replaced, abandoned), brackets over a run of its commits, and links from a commit to the one that landed or replaced it. Typical subjects: a local branch that has fallen behind main, the open branches around a piece of work and which of them still matter, a fix that landed in main under another commit.

Another template fits better when:

- the files a change touched are the point: `tree`; the lines inside them: `code`;
- open items with their state and how sure the agent is, without the branch geometry: `checklist`;
- when the commits were made and how long things took: `timeline`.

### Common cases

- **Commits nobody needs to read** are one **run**: a commit with `count` and no `sha`, drawn as one dot labelled `7 commits`. The counters count it as its `count`.
- **"Main gained eight since"** is the branch's `behind` counter, which the template computes from the commits drawn on main after the fork. Draw those commits, or a run for them, after the base commit; hide them at first and show them when the narration says it, and the counter goes up.
- **Merged** is a commit on the trunk with `merge`: the merge connector joins the branch's last commit to it, and the branch's counters disappear. A squash merge is not a merge in git: draw the commit that landed with a link of kind `landed` from the branch's last commit, and a chip.
- **Probably replaced** is a link of kind `replaced` from the branch's commit to the commit that made it unneeded, with a chip of tone `unsure` that says how it was checked.
- **Abandoned** is a chip of tone `strong` and the status `off` on the branch.
- **Not built, not tested** is a badge or a callout on the branch: the template has no status for a claim nobody checked.

## 2. Scene content

```jsonc
{
  "template": "branch-map",
  "branches": [
    { "id": "main", "label": "main", "commits": [
      { "id": "design", "sha": "3fa91c2", "label": "design merged" },
      { "id": "main-more", "count": 7 },
      { "id": "reorg-fix", "sha": "7c0d2e9", "label": "reorg fix" }
    ] },
    { "id": "fixes", "label": "fix/sync-failures", "sublabel": "local, 26–27 Nov", "base": "design", "commits": [
      { "id": "fx-carry", "sha": "b27d9e1", "label": "own failures" }
    ] }
  ],
  "chips": [ { "id": "unpushed", "branch": "fixes", "label": "not pushed" } ],
  "brackets": [ { "id": "the-fixes", "branch": "fixes", "from": "fx-carry", "to": "fx-carry", "label": "the fix" } ],
  "links": [ { "id": "same-area", "from": "fx-carry", "to": "reorg-fix", "kind": "related", "label": "same files" } ]
}
```

**Scene fields** added to SPEC section 4:

| Field | Required | Meaning |
|---|---|---|
| `branches` | yes | At least one. The first is the **trunk**; the others fork from a branch above them |
| `chips` | no | Default `[]` |
| `brackets` | no | Default `[]` |
| `links` | no | Default `[]` |

**Branch**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `sublabel` | no | A short second line under the branch's name, such as `local, 26–27 Nov` |
| `base` | yes, except on the trunk | The id of the commit it forks from, on a branch listed before it. The trunk has none |
| `commits` | yes | At least one, oldest first |

**Commit**: the common fields of 3.2 with `label` optional, plus:

| Field | Required | Meaning |
|---|---|---|
| `sha` | yes, except on a run | 4 to 40 characters of `0-9a-f`. Drawn as its first 7 |
| `count` | no | A whole number of at least 2: this dot stands for that many commits, a **run**. A run has no `sha` |
| `merge` | no | The id of a branch whose last commit this commit merges. That branch forks from this commit's branch, at a commit before this one |

**Chip**: the common fields of 3.2 plus `branch` (required, a branch id) and `tone`: `"plain"` (default), `"strong"` for a state that needs action (needs rebase, abandoned), or `"unsure"` for a claim the agent could not confirm (probably replaced).

**Bracket**: the common fields of 3.2 plus `from` and `to` (required: commit ids on one branch, `from` at or before `to`). It groups the commits from `from` to `to`.

**Link**: the common fields of 3.2 with `label` optional, plus `from` and `to` (required: ids of two different commits) and `kind`: `"landed"` (the work of `from` is in `to`, such as a squash merge or a cherry-pick), `"replaced"` (`to` probably makes `from` unneeded), or `"related"` (default). The label says how sure, such as `file lists only`.

**Ids.** Every object has an author id, unique in the scene. A sha is not an id: it may start with a digit, and two objects never share one. Name a commit after what it does: `fx-carry`, `reorg-fix`.

**Order of the scene** (for 3.8 and the selection): branches in array order, each followed by its commits in order; then chips, brackets and links, each in array order.

**Columns.** Every commit has a column, a whole number from 0, computed once from the definition with hidden commits included:

- the trunk's first commit: 0;
- the first commit of another branch: the column of its `base` + 1;
- every later commit: the column of the commit before it on its branch + 1; a commit with `merge` takes the larger of that and the column of the merged branch's last commit + 1.

The rules of section 13 make this computation end. The columns never change.

**Counters.** At every step, every drawn branch other than the trunk that no drawn commit merges has two counters, derived and not objects:

- **ahead**: the sum, over its drawn commits, of 1 for a commit and `count` for a run;
- **behind**: the same sum over the drawn commits of the branch its `base` is on that come after `base` on that branch.

They are written `9 ahead · 8 behind`. A merged branch, and the trunk, show none.

## 3. Object types (SPEC 3.10 point 1)

| | branch | commit | chip | bracket | link |
|---|---|---|---|---|---|
| Fields | 3.2 plus `sublabel`, `base`, `commits` | 3.2 plus `sha`, `count`, `merge` | 3.2 plus `branch`, `tone` | 3.2 plus `from`, `to` | 3.2 plus `from`, `to`, `kind` |
| `label` | required | optional; the selection label is the drawn sha, or `<count> commits` for a run | required | required | optional; the selection label is `"<from> → <to>"` with the drawn shas or run labels |
| `hidden`, and named in `show` and `hide` | yes | yes | yes | yes | yes |
| `set` patch keys | `status` with only `idle`, `ok`, `error`, `off`; `badge`; `label`; `sublabel` | `status` except `busy`; `label` | `label` | `label` | `status` with only `idle`, `active`, `error`, `off`; `label` |
| `mark`, `focus`, `pulse`, `callout`, `camera` | yes; a callout sits at its name in the label column | yes; at the dot, on the side away from the lane below | yes; beside the chip, towards the lanes | yes; under its label | yes; at its label, or its midpoint |
| Tab order | first, with each branch followed by its drawn commits | after its branch | after every branch and commit | after the chips | last |
| Item `type` | `branch` | `commit` | `chip` | `bracket` | `link` |

Statuses keep the meanings of 3.4 and typically read: on a branch, `ok` its checks pass, `error` they fail, `off` abandoned or stale; on a commit, `active` the commit the story is at, `ok` built and tested, `error` broken, `off` reverted. A commit has no badge: the dot is too small to carry one; say it with a chip, a bracket or a callout. Extra item fields and relations are in section 9.

## 4. Lines, containers, never dimmed (SPEC 3.10 points 2, 3, 5)

- **Line.** A link is a line (3.10 point 2) whose ends are its two commits: it is drawn only when both are, focus rules 3 and 4 apply to it, it has an `appear` or `disappear` of its own when an end does, and it looks as lines look in SPEC section 13 (section 12).
- **Not objects.** The lane line of a branch, its fork connector and its counters are parts of the branch; the merge connector of a commit with `merge` is part of that commit. They cannot be selected and dim with their owner.
- **Containers.** A branch holds its commits, its chips and the brackets on its commits. By focus rule 2, focusing a branch keeps all of them bright, and they move with the branch's `appear` or `disappear`.
- **Never dimmed** (3.10 point 5): nothing beyond SPEC 3.4.

## 5. Step fields (SPEC 3.10 point 4)

None. Steps change a branch map with the common fields: `show` and `hide` for commits, branches, chips, brackets and links, `set` for statuses and labels, `mark`, and the momentary fields. The counters follow the commits that are drawn.

**A jump to step N** shows every object by its visibility at step N and the counters of step N. Nothing in this template lasts one step only.

## 6. Visibility and references (SPEC 3.5, 3.6, 3.10 point 9)

- A branch is drawn when it is not hidden. A commit, a chip or a bracket is drawn when it is not hidden and its branch is drawn.
- A link is drawn when it is not hidden and both its commits are drawn.
- **Commits are drawn from the oldest.** At every step, a commit that is not drawn is followed on its branch by no drawn commit. Hiding the newest commits and showing them later is how a branch grows.
- **A branch needs its base.** At every step where a branch other than the trunk is drawn, its `base` commit is drawn.
- **A merge needs its branch.** At every step where a commit with `merge` is drawn, the last commit of the merged branch is drawn.

References follow 3.6 unchanged.

## 7. Layout (SPEC 3.7)

- **Lanes** are rows, top to bottom in `branches` order. A label column left of the lanes holds, for each branch, its badge on the lane's line of commit labels, its status glyph and name on the dot line, and its sublabel on the line of shas: each on its own line, so the column is as wide as the longest of the three over all steps.
- **Columns** run left to right. A column is as wide as the widest of: 2.4 label sizes; the drawn sha, in the monospace font, of every commit in it that has one; and the longest label, over all steps, of every commit in it, a run without `label` counting `<count> commits`; plus a gutter of 1.2 on its right. The gutters are where connectors run.
- **A lane**, top to bottom: a text line for the labels of its commits, each centred on its column; the dot line, with the lane line and the dots; a text line for the shas, each centred under its dot, a run having none; then its brackets, each a bracket line and a text line. Brackets of one lane whose columns overlap take different lines, each the first free one in `brackets` order.
- **The lane line** of the trunk runs from its first drawn commit to its last drawn commit; of another branch, from its first drawn commit to its last drawn commit, with the fork connector before it.
- **The fork connector** of a branch leaves its base's dot downward into the gutter right of the base's column, runs down it to the branch's dot line and turns right into its first commit. **The merge connector** of a commit with `merge` leaves the merged branch's last dot to the right along that branch's dot line to the gutter left of the merging commit's column, runs up it to the merging lane and turns right into the commit.
- **Gutters.** Every connector in a gutter has a track of its own, so no two connectors lie on each other; they are ordered so that they do not cross. A gutter holds at most three connectors (section 11).
- **Links** run between their two dots, routed by the builder (SPEC 3.7), with an arrowhead at `to` and the label at the midpoint.
- **The head column**, right of the last column, holds for each lane its counters on the dot line and its chips under them, one per line, in `chips` order. It is as wide as the widest counters text and chip of any lane at any step.
- **Lines under text.** Connectors, links and bracket lines are lines under text (SPEC section 13): drawn below every text, glyph, chip and badge, with a halo of the paper tone round a text they pass under. Lines cross no dot.
- **Reserved from step −1.** Every column, lane, text line, bracket line, chip place and head column, hidden objects included.
- **What never moves.** Everything. Objects appear and disappear in their places.
- **Regions**, used by `camera`, `fit`, `point` and the selection rectangle: a branch, its row from the label column to its head column; a commit, its dot with its label and sha; a chip, its pill; a bracket, its line with its label; a link, its line with its label.
- **Size at `"all"`.** For the size budget of SPEC 3.9 the validator estimates the picture from the scene alone, in multiples of the label size. Text is measured as SPEC 3.9 "Text in an estimate" says: Text(s) in the UI font, Mono(s) in the monospace font. The other constants are: a glyph 1.1; a text line 1.3; padding and gaps 1.2; the least column 2.4; a bracket line 0.6. Labels, sublabels and badges count at their longest over all steps.
  - The label column is 1.1 + the widest, over all branches, of Text(the name), Text(the badge) + 1.2 for its pill, and Text(the sublabel), + 2.4 wide.
  - A column is the widest of 2.4; Mono(the drawn sha) of every commit in it that has one; Text(the label) of every commit in it that has one; and Text(`<count> commits`) of every run in it without a label; + 1.2.
  - The head column is 1.2 + the widest of: Text(the longest counters text of any branch at any step); and, for every chip, Text(its label) + 2.4, + 1.1 when its tone is `unsure`.
  - The width is 2.4 + the label column + 1.2 + the columns + the head column + 2.4 + 6.2.
  - A lane is 1.3 + 1.3 + the larger of 1.3 + 1.9 × its bracket lines and 1.3 × its chips, + 1.2 tall.
  - The height is 2.4 + the lanes + 1.2 between neighbouring lanes + 6.0 + T, with T for the step title: 0 when no step has a `title`, 2.9 when the longest has at most 60 characters, 4.5 otherwise, and with `illustrative` as SPEC 3.9 says.
  - The 6.2 and the 6.0 are the 36 px that the runtime leaves on each side of a picture of 1280 by 720. The estimate is compared with the budget as SPEC 3.9 "Comparing with the budget" says.

  A column of a sha alone is 5.4 wide, and one with a label of 16 characters about 10. Within the recommended limits of section 11, about ten columns, a few of them labelled, stay within 110 wide; fourteen columns, labels on every commit, long branch names and long chips are what the estimate catches. The two examples:

  | Example | Label column | Columns | Head column | W | H |
  |---|---|---|---|---|---|
  | `branch-map-local-fixes.json` | 13.05, the sublabel `local, 26–27 Nov` | 8, 60.5 | 11.4, `9 ahead · 8 behind` | 97.15 | 23.6, two lanes of 7.0 |
  | `branch-map-open-branches.json` | 12.85, `feat/event-design` | 7, 56.9 | 17.65, the chip `abandoned, 24 dirty files` | 99.6 | 38.7, five lanes of 5.1 |

## 8. Time (SPEC 3.10 points 6 and 7)

### 8.1 Movers

None.

### 8.2 Action kinds

In the order of actions with the same start this kind comes between `token` and the table kinds.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `count` | `count:fixes` | A branch drawn at steps N−1 and N whose counters text differs between them, appears, or disappears because a drawn commit now merges it or no longer does | The branch | At T1 | 300 ms |

T1 is the common value of 3.8: T0 + 800 when the step has `appear` actions, otherwise T0, so a counter changes after the commits that change it have appeared. Within the kind, actions are listed in the order of the scene.

**What each action draws.** `count:b`: the counters text of b cross-fades, linearly, from the old text to the new one, or fades in or out.

**`appear` and `disappear` in this template** (3.10 point 6). A commit that appears fades in while the stretch of lane line from the drawn commit before it grows to it along the curve of 3.8; a commit with `merge` grows its merge connector from the merged branch's last dot the same way. A branch that appears grows its fork connector and its lane line from its base along that curve while its commits, chips, brackets and counters fade in. Disappearing is the reverse. Start and duration stay those of 3.8.

### 8.3 Waiting changes

None.

### 8.4 What leaves, repeats, loops, other modes

- **What leaves.** Nothing beyond the common rules of 3.8.
- **Repeats** and **loops**: this template adds none.
- **Without animation and with reduced motion** the common rules of 3.8 apply. With reduced motion the growing lines of `appear` are drawn whole and fade, and `count` is a 200 ms fade at its start.

### 8.5 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera` or `scene` action, else 0. `camera` and `scene` run from 0 to 800.
2. T1 = T0 + 800 when the step has an `appear` action, else T0.
3. Every common action starts at T0 and lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`. `count` runs from T1 to T1 + 300.
4. `minMs` is the latest end, and 0 for a step with no action.

## 9. Selection (SPEC 3.10 points 1 and 10)

**Extra item fields:**

| Type | Field | Meaning |
|---|---|---|
| branch | `trunk` | `true` for the first branch |
| branch | `base` | The base commit's id, or `null` on the trunk |
| branch | `commits` | Ids of its commits, in order |
| branch | `ahead`, `behind` | Its counters at this step, or `null` when it shows none |
| branch | `mergedBy` | The id of the drawn commit that merges it, or `null` |
| commit | `branch` | Its branch's id |
| commit | `sha` | The `sha` as written, or `null` for a run |
| commit | `count` | 1, or the run's `count` |
| commit | `merge` | The merged branch's id, or `null` |
| commit | `position` | Its place on its branch, counted from 1, a run counting one |
| chip | `branch`, `tone` | With the default filled in |
| bracket | `branch`, `from`, `to` | Ids |
| bracket | `commits` | Ids of the commits it groups |
| link | `from`, `to`, `kind` | With the default filled in |

**Relations.** Only objects that are drawn are listed (SPEC section 10).

| Selected | Roles |
|---|---|
| branch | `forks-from` its base commit; `contains` its drawn commits and chips; `merged-by` the commit that merges it |
| commit | `inside` its branch; `after` the drawn commit before it on its branch, or its branch's base for the first commit; `before` the drawn commit after it; `base-of` every drawn branch that forks from it; `merges` the branch it merges; `in` every drawn bracket that groups it; for every drawn link that starts at it, by kind, `landed-as`, `replaced-by` or `related-to` the other end, and for every drawn link that ends at it, `landing-of`, `replaces` or `related-to`, each with `via` set to the link id |
| chip | `on` its branch |
| bracket | `on` its branch; `groups` its drawn commits |
| link | `from`, `to` |

**Text patterns** (3.10 point 10). Type words: `Branch`, `Commit`, `Chip`, `Bracket`, `Link`; for a run, `Run`. After the focus sentence of an item's first line (SPEC section 10):

- branch: `The trunk.`; or `Forks from 3fa91c2 "design merged" on "main".`, then `9 ahead and 8 behind "main".` when it shows counters, or `Merged by e41b2c0 "merge design".`;
- commit: `Commit b27d9e1, 2 of 7 on "fix/sync-failures".`; run: `7 commits shown as one, 2 of 3 on "main".`; then `Merges "feat/event-design".` when it has `merge`;
- chip: `On "fix/sync-failures".`, then `Needs action.` for `strong` or `Not certain.` for `unsure`;
- bracket: `Groups 5 commits on "fix/sync-failures": b27d9e1 to f61a0b3.`;
- link: `6f66b51 "hook read paths" is probably replaced by f3312f8 "reads vs reorgs".`, with `landed as` for `landed` and `is related to` for `related`.

Relations are written `Forks from: design merged.`, `Contains: …`, `Base of: fix/sync-failures.`, `In: the five fixes.`, `Replaced by: reads vs reorgs (file lists only).`, with labels, or the drawn sha for a commit without one.

## 10. Numbers as text (SPEC 3.10 point 8)

The template computes the counters and the label of a run without `label`: whole numbers, written with a comma between groups of three digits when they have four digits or more. A sha is text, not a number.

## 11. Limits (SPEC 3.10 point 11)

| What | Recommended | Hard |
|---|---|---|
| Branches, the trunk included | up to 4 | 1 to 8 |
| Commits of one branch, a run counting one | up to 10 | 24 |
| Columns | up to 14 | 30 |
| Commits with a `label` | up to 8 | — |
| A commit's `label`, characters | 16 | 28 |
| A branch's `label`, characters | 32 | 60 |
| Chips of one branch | up to 2 | 4 |
| A chip's `label`, characters | 24 | 40 |
| Brackets | up to 3 | 6 |
| Links | up to 3 | 8 |
| Connectors in one gutter | up to 2 | 3 |
| Estimated size of the picture at `"all"`, section 7, in label sizes | up to 110 wide and 60 tall | — |

## 12. Visual language (SPEC section 13)

| Thing | Look |
|---|---|
| Branch | Its label cell in the label column is drawn like a timeline lane's: the mark is a bar on its left edge with the mark glyph in it, the status glyph before the name, the badge on the line above it, the sublabel under it in the middle tone (section 7, "Lanes"); selection, hover, keyboard focus and pointing inset in the cell. Its lane line is solid ink, 2 px on the trunk and 1.5 px on other branches; with `off` the lane line and the name are in the middle tone. Connectors are drawn like its lane line |
| Commit | A dot, a body 1.1 label sizes across, filled in ink. The mark is a ring just outside the dot in the mark's line style and colour, with the mark glyph on the bottom-left of its box. The status changes the dot itself: `active`, filled with the accent; `ok`, a paper dot with an ink ring and a tick inside; `error`, an ink disc with a cross in the paper tone; `off`, a paper dot with a middle-tone ring and a slash. Selection and the other rings outside the mark ring. The label above in ink, the sha below in the monospace font in the middle tone |
| Run | A capsule as wide as two dots with three paper dots inside it, otherwise a commit |
| Chip | A pill body. `plain`: an ink outline on the paper fill; `strong`: filled in ink with the text in the paper tone; `unsure`: an ink outline with a `?` glyph before the text. The mark is on its outline with the glyph on its bottom-left corner. Rings outside |
| Bracket | A thin ink line under the sha line from the left edge of its first commit's dot box to the right edge of its last, with a short end tick up at each end, and its label centred under it. It is drawn as a line: the mark colours it, the mark glyph sits just before its label, halos along it for selection and the rest |
| Link | A line, drawn by the rules of SPEC section 13 for edges, with an arrowhead at `to`. The pattern carries the kind only: `landed` solid, `replaced` dashed, `related` dotted. The mark colours the line, the status glyph sits at its midpoint, the label beside it |
| Counters | Text in the middle tone, in the system UI font, in the head column on the dot line of its branch. Not an object |

## 13. Validation (SPEC 3.10 point 12)

| Problem | Example message | Hint |
|---|---|---|
| `base` on the trunk | `The trunk "main" has "base".` | `The first branch is the trunk and forks from nothing. Remove "base", or move the branch down.` |
| A branch other than the trunk without `base`, or whose `base` is not a commit of a branch listed before it | `Branch "hooks" forks from "reads-fix", which is on a branch listed after it.` | `List "hooks" after the branch of "reads-fix", or fork it from an earlier commit.` |
| A branch without commits | `Branch "hooks" has no commits.` | `Give it at least one commit. A branch with nothing of its own is a chip on the commit's branch.` |
| `sha` missing on a commit, or present on a run, or not 4 to 40 characters of `0-9a-f` | `Commit "fx-carry" has the sha "B27D9E1".` | `Write the sha in lower case: "b27d9e1".` |
| The same sha twice | `Commits "fx-carry" and "carry-again" have the same sha "b27d9e1".` | `A commit is drawn once. Use a link to show where else its work is.` |
| `count` below 2 or not whole | `Run "main-more" has "count" 1.` | `A single commit has a sha instead of a count.` |
| `merge` names a branch that does not fork from this commit's branch, forks at or after this commit, is the trunk, or is merged twice | `Commit "design-merge" merges "hooks", which forks from "design-merge" itself.` | `A merge commit comes after the commit its branch forks from, on the same branch.` |
| A chip's `branch`, a bracket's or a link's commit names nothing of the right type | `Chip "rebase" is on "fix", which is not a branch.` | `Did you mean "fixes"? Branches: main, fixes.` |
| A bracket's `from` and `to` on different branches, or `to` before `from` | `Bracket "the-fixes" runs from "fx-order" back to "fx-carry".` | `Write the older commit in "from".` |
| A link from a commit to itself | `Link "same" joins "reorg-fix" to itself.` | `A link joins two different commits.` |
| A hidden commit followed by a drawn one on its branch | `"fx-carry" is hidden at step 2 but "fx-empty" after it on "fixes" is drawn.` | `Commits are drawn from the oldest. Show "fx-carry" at step 2 or earlier.` |
| A drawn branch whose base is not drawn | `Branch "fixes" is drawn at step 0 but its base "design" is hidden.` | `Show "design" in this step or earlier.` |
| A drawn merge commit whose merged branch's last commit is not drawn | `"design-merge" is drawn at step 1 but "design"'s last commit "d-docs" is not.` | `Show the branch first, or hide the merge commit until it is.` |
| More than three connectors in one gutter | `Four branches fork from "base", but a gutter holds three connectors.` | `Fork one of them from another commit, or leave one out.` |
| `status` not allowed on the object, `busy` on a commit | `A commit cannot have the status "busy".` | `Use "active", "ok", "error" or "off".` |
| `badge` on a commit | `A commit has no badge.` | `Put the text in a chip, a bracket or a callout.` |

**Warnings:** a commit with `merge` whose branch also has a `landed` link to it (`"design-merge" merges "design" and a link says "d-docs" landed as it. Keep one.`); three connectors in one gutter, over the recommended two (`Three branches fork from "base", so three connectors run in the gutter after it. Fork one of them from a later commit, or leave one out.`); and an estimated size of the picture over the recommended limit (`At "all" the picture is about 124 label sizes wide, so its labels are drawn under 11 px in a picture of 1280 by 720. Label fewer commits, draw the commits nobody names as a run, or shorten the chips.`).

## 14. Worked timing

Computed by hand from section 8 and SPEC 3.8. Times in milliseconds.

Columns of `branch-map-local-fixes.json` by section 2: `design` 0, `main-more` 1, `reorg-fix` 2; the seven dots of `fixes`, six commits and the run `fx-rest` of three, 1 to 7. Of `branch-map-open-branches.json`: `base` 0; `design`'s commits 1 to 3; `design-merge` max(0 + 1, 3 + 1) = 4; `main-more` 5; `reads-fix` 6; `hook-fix` 5; `experiment`'s commits 5 and 6; `rewrite`'s 1 and 2. No gutter holds more than two connectors: right of column 0 the fork connectors of `design` and `rewrite`, right of column 3 the merge connector of `design-merge`, right of column 4 the fork connectors of `hooks` and `experiment`. `branch-map-open-branches.json` has five branches, one over the recommended four, because its story is the four branches around main; it validates with that one warning.

### `branch-map-local-fixes.json` steps[1] (a branch appears with its counters)

T0 = 0. `show` names `fixes`: one `appear`, which carries its seven dots, nine commits with the run, its fork connector, its lane line and its counters `9 ahead · 0 behind`; `main-more` and `reorg-fix` are still hidden, so nothing is behind. The counters come in with the branch, so there is no `count` action. Step 0 focused `design` and `in-prod`, step 1 focuses `fixes`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:fixes` | fixes | 0 | 800 | 800 |
| `focus` | fixes | 0 | 800 | 800 |

`minMs` = 800.

### `branch-map-local-fixes.json` steps[2] (main gains commits, the counter follows)

T0 = 0. Two commits of the trunk appear: T1 = 800. `behind` goes from 0 to 7 + 1 = 8.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:main-more` | main-more | 0 | 800 | 800 |
| `appear:reorg-fix` | reorg-fix | 0 | 800 | 800 |
| `focus` | main-more, reorg-fix | 0 | 800 | 800 |
| `count:fixes` | fixes | 800 | 300 | 1100 |

`minMs` = 1100. The counters text cross-fades from `9 ahead · 0 behind` to `9 ahead · 8 behind`.

### `branch-map-open-branches.json` steps[2] (a chip and a link appear)

T0 = 0. `show` names the chip `superseded` and the link `replaced`; both ends of the link are drawn. Step 1 focused `design` and `design-merge`; step 2 focuses the two ends of the link, which keeps it bright by focus rule 4.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:superseded` | superseded | 0 | 800 | 800 |
| `appear:replaced` | replaced | 0 | 800 | 800 |
| `focus` | hook-fix, reads-fix | 0 | 800 | 800 |

`minMs` = 800. No counter changes: `hooks` is `1 ahead · 5 behind` before and after.

## 15. What this file adds under SPEC 3.10

| Point | Where |
|---|---|
| 1 Object types | Branch, commit, chip, bracket and link: sections 2 and 3 |
| 2 Lines | The link: section 4. Connectors and lane lines are parts of their owners |
| 3 Containers | A branch holds its commits, chips and brackets: section 4 |
| 4 Step fields | None: section 5 |
| 5 Never dimmed | None |
| 6 Action kinds | `count`: section 8.2; how commits and branches are drawn during `appear`: section 8.2 |
| 7 Movers | None |
| 8 Numbers as text | The counters and run labels: section 10 |
| 9 References | No narrowing. Section 6 adds three rules on what may be drawn together, checked like the rules of 3.5 |
| 10 Selection text | Section 9 |
| 11 Limits | Section 11, the size estimate in section 7 |
| 12 Validation errors | Section 13 |
| 13 Rows that open and close | None |
| 14 A camera that follows objects that move | None |

The look of every fact on every object type is in section 12.

## 16. Catalog summary

For `visuals/catalog.json` and the `## Summary` of the guidance file, word for word. The guidance file is staged at `visuals/gen/guidance/next/branch-map.md` and moves to `visuals/gen/guidance/branch-map.md` when the template is built, together with its entry in `visuals/gen/src/templates.ts`: the kit treats every `guidance/*.md` as a template it knows.

Branches and commits of a repository as lanes: the trunk and a few branches forking from it, commit dots with short shas and labels, how far each branch is ahead of and behind the branch it forks from, chips such as not pushed, needs rebase, merged, probably replaced or abandoned, and links from a commit to the one it landed as or that replaced it. Not for the files a change touched (tree) or the lines that changed (code), or for open items with their state when the branches do not matter (checklist).
