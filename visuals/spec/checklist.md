# Template `checklist`

Template file for `visuals/SPEC.md` version 0.19, written under SPEC 3.10. It extends the common rules only in the ways SPEC 3.10 allows, and states each one. "3.4", "3.10 point 7", "SPEC section 13" and so on are parts of SPEC; a bare "section 7" is a section of this file. Examples: `visuals/examples/checklist-order-emails.json`, `visuals/examples/checklist-dark-mode.json`.

## 1. What it is for

What was asked and what was done. The left column lists what the person asked for, each with a result: done, partly, not done, done differently, or dropped. The right column lists the work the agent did, with lines from each piece of work to the asks it answers. Open risks sit below. A tally at the top sums up the results. Steps walk through the asks and reveal their results one at a time.

Another template fits better when:

- the point is how the built thing works: `flow`, `sequence` or `states`;
- the point is which files changed: `tree`; what changed inside them: `code`;
- the point is a number before and after: `chart`.

### Common cases

- **One result per step** reads best: the narrator names the ask, the box is ticked. Tick several asks in one step only when one sentence covers them.
- **How an ask was answered** goes into its `outcome`, which appears with the result. `details` say what was asked, and are drawn from the start.
- **Done differently.** When the work does what was asked in another way, the result is `changed`, whether or not the person agreed; the `outcome` says what was done instead and whether they agreed.
- **Dropped by agreement.** An ask the person agreed to drop is `dropped`, neither `changed` nor `not-done`.
- **An ask that is not done** needs no risk of its own: its result already says so. Add a risk only for what could go wrong in what was done or left out.
- **Marks on work items.** All work in a checklist is new, so leave `change` out on a work item that is simply new. Use it only for work that changed or removed something that existed before.
- **Work nobody asked for** is a work item with no `answers`. It is drawn with the words `not asked`.

## 2. Scene content

```jsonc
{
  "template": "checklist",
  "asks": [
    { "id": "email", "label": "Send a confirmation email", "result": "done" },
    { "id": "retry", "label": "Retry when sending fails", "details": ["Up to three times"], "outcome": "Three attempts with backoff" }
  ],
  "work": [
    { "id": "worker", "label": "Mailer worker", "answers": ["email"], "ref": [ { "file": "worker/src/mailer.ts" } ] },
    { "id": "backoff", "label": "Retry with backoff", "answers": ["retry"] }
  ],
  "risks": [
    { "id": "twice", "label": "A retry may send twice", "level": "medium", "about": ["backoff"] }
  ]
}
```

**Scene fields** added to SPEC section 4:

| Field | Required | Meaning |
|---|---|---|
| `asks` | yes | At least one: what the person asked for, in the order they asked |
| `work` | no | What the agent did. Default `[]` |
| `risks` | no | What is still open or could go wrong. Default `[]` |

**Ask**: the common fields of 3.2 except `change`, plus:

| Field | Required | Meaning |
|---|---|---|
| `details` | no | One to three short lines on what was asked, drawn under the label from step −1 |
| `result` | no | How the work answered it: `"done"`, `"partly"`, `"not-done"`, `"changed"` or `"dropped"`. Left out: not judged yet, drawn as an empty box |
| `outcome` | no | One short line on how the work answered the ask. Drawn under the details, in the middle tone, only while the ask has a result; it fades in with the `check` action that gives it one. Its space is reserved from step −1, the same in every ask (section 7) |

An ask has no `change` field: what the work did to an ask is its result. A `mark` on an ask is allowed by 3.4 and draws as on any body; use it only for what the work did to the ask, which is rare.

The five results mean:

| Result | Meaning |
|---|---|
| `done` | Done as asked |
| `partly` | Part of it is done; `outcome` should say which part is missing |
| `not-done` | Not done; `outcome` may say why |
| `dropped` | Not done, because the person decided or agreed that it is not needed; `outcome` should say why |
| `changed` | Done, but differently from how it was asked; `outcome` should say what was done instead and whether the person agreed |

**Work item**: the common fields of 3.2 plus `details` and `answers`, an array of ask ids (default `[]`) that this work answers. A work item that answers nothing is work nobody asked for; it is drawn without lines and with the words `not asked` (section 12). Leave `change` out on a work item that is simply new; use it only for work that changed or removed something that existed before, such as `buttons` in `checklist-dark-mode.json`.

**Risk**: the common fields of 3.2 plus `details`, `level` (`"low"`, `"medium"` or `"high"`, optional) and `about`, an array of ask and work ids (default `[]`) the risk concerns. `about` is not drawn; it gives the agent the context.

**Links.** For every ask id a in the `answers` of a work item w there is a derived object, a **link**, with the id `"<a>-><w>"`, for example `"retry->backoff"`. A link has no fields of its own. An ask may appear only once in one `answers`.

**Ids.** Asks, work items and risks have author ids, unique in the scene.

**Order of the scene** (for 3.8 and the selection): asks, work items and risks in array order, then the links in the order of the work items and, within one, of its `answers`.

**The tally** is not an object: it is the line of counts at the top of the picture, derived at each step (section 5). **The headers** `Asked`, `Work` and `Open risks` are not objects either.

## 3. Object types (SPEC 3.10 point 1)

| | ask | work | risk | link |
|---|---|---|---|---|
| Fields | 3.2 except `change`, plus `details`, `result`, `outcome` | 3.2 plus `details`, `answers` | 3.2 plus `details`, `level`, `about` | none of its own |
| `id` | required | required | required | derived |
| `label` | required | required | required | none; the selection label is `"<ask label> → <work label>"` |
| `sublabel` | no: use `details` | no | no | no |
| `hidden`, and named in `show` and `hide` | yes | yes | yes | no: a link follows its ends |
| `set` patch keys | `badge`, `label`; no `status`: an ask shows its result | `status`, `badge`, `label` | `badge`, `label` | none |
| `mark`, `focus`, `pulse`, `callout`, `camera` | yes | yes | yes | yes |
| Tab order | first, in `asks` order | after the asks | after the work items | last, in the order of the scene |
| Item `type` | `ask` | `work` | `risk` | `link` |

**Callouts.** A callout on an ask sits left of its body; on a work item, right of its body; on a risk, right of its body. A callout on a link sits at its midpoint, as on any line (SPEC section 13); it is the only callout drawn in the gap between the columns. Callouts on asks, work items and risks never sit in that gap.

Extra item fields and relations are in section 9.

## 4. Lines, containers, never dimmed (SPEC 3.10 points 2, 3, 5)

- **Line.** A link is a line (3.10 point 2) whose ends are its ask and its work item. So it is drawn only when both are, focus rules 3 and 4 apply to it, it has an `appear` or `disappear` of its own when it becomes visible or not because its ask or its work item did, and it looks as lines look in SPEC section 13. Focusing an ask and the work that answers it keeps the link between them bright.
- **Containers.** None.
- **Never dimmed** (3.10 point 5): the tally and the headers.

## 5. Step fields (SPEC 3.10 point 4)

| Field | Kind | Type | Meaning | Initial value |
|---|---|---|---|---|
| `check` | lasting | map ask id → result \| `null` | Set the result of asks. `null` returns the ask to the `result` of its definition | The `result` of each ask's definition, or none |

`check` is applied first in the step; then the common `show`, `hide`, `set`, `mark`, `camera`. A value is one of the five results of section 2.

**The tally** at step N counts the asks that are drawn at step N. It reads `<n> asked`, followed by ` · <count> <word>` for every result that at least one of them has, in this order: `done`, `partly`, `changed`, `dropped`, `not done`, and `to check` for asks without a result. Example: `5 asked · 3 done · 1 changed · 1 to check`.

**A jump to step N** shows the results, the outcomes of asks that have a result, and the tally of step N.

## 6. Visibility and references (SPEC 3.5, 3.6, 3.10 point 9)

- Asks, work items and risks are drawn when they are not hidden.
- A link is drawn as a line: when its ask and its work item are drawn.
- A header is drawn exactly when at least one item under it is drawn: `Asked` over the asks, `Work` over the work items, `Open risks` over the risks.

References follow 3.6 unchanged. `check` may name asks that are not visible, like `set`. `about` and `answers` are scene data, not step references; they may name hidden objects.

## 7. Layout (SPEC 3.7)

- **Top to bottom:** the tally, left-aligned with the left edge of the ask column; then two columns, asks on the left and work items on the right, under the headers `Asked` and `Work`; then the risks, in one of two arrangements. **Beside**: a third column right of the work column, or of the ask column when there is no work item, under the header `Open risks`, one under another. **Below**: the header `Open risks` and the risks under the taller column, one under another, each as wide as both columns and the gap together. The layout takes the arrangement that draws the picture larger in the container (3.7): the one for which the smaller of the container's width over the picture's width and its height over the picture's height is larger; on a tie, below.
- **Order.** Each column and the risks keep array order. Authors list work items in the order of the asks they answer, so that the lines cross little; the library does not reorder them.
- **Items** are boxes of the same width within a column, sized for the longest label, details, outcome and `not asked` over all steps (3.7). Text wraps inside the box and is never cut. Every ask reserves the same outcome space under its details, from step −1: as many lines as the longest outcome of any ask needs at the column's width, or none when no ask has an outcome. The space stays empty while an ask's outcome is not drawn, so the column does not show before a step which asks have one.
- **Links** are curves from the right edge of an ask to the left edge of a work item, in the gap between the columns.
- **Headers.** Each header's place is reserved from step −1. A header appears and disappears together with the first item under it that appears or the last that disappears, within that item's `appear` or `disappear`, and has no action of its own.
- **Without work items** there is no right column and no links. **Without risks** there is no risk column or band.
- **Size at `"all"`.** For the size budget of SPEC 3.9 the validator estimates the picture from the scene alone, in multiples of the label size, with these constants: a character 0.55; a glyph 1.1; a text line 1.3; padding and gaps 1.2; the space for the links 6; a callout margin 16.6. The estimate measures both arrangements and takes the one that is larger in a picture of 1280 by 720.
  - An item is as wide as 0.55 × the characters of its longest line + 2.4, plus 1.1 on an ask or a risk for its glyph. Its lines are its label, with ` not asked` after it on a work item that answers no ask, each detail, and on an ask its outcome. Labels count at their longest over all steps (3.7).
  - An item is 1.3 × its lines + 1.2 tall, where an ask counts one line for the outcome space whenever any ask has an outcome (section 7, Items).
  - A column is as wide as its widest item, and 1.3 for its header + its items + 1.2 between them tall.
  - Beside: the width is 2.4 + the ask column + 6 + the work column + 2.4 + the risk column, without the work column and the 6 of the links when there is no work item, and without the risk column and its 2.4 when there is no risk, + 16.6 when a step pins a callout to an ask, + 16.6 when a step pins one to a work item, and, with the risks beside, + 16.6 when a step pins one to a risk; with the risks below, a risk's callout shares the margin of the work items.
  - Beside: the height is 2.4 + 2.5 for the tally + the tallest column.
  - Below: the width is 2.4 + the ask column + 6 + the work column, + the callout margins; the height is 2.4 + 2.5 for the tally + the taller of the ask and the work column + 1.2 + 1.3 for the header `Open risks` + the risks, 1.2 apart, each 1.3 × its lines + 1.2 tall, a line wrapping at the text room of a risk as wide as both columns and the gap, that is that width less 2.4 and 1.1.

  The picture so measured is then counted as SPEC 3.9 says: without its own padding of 2.4, at 11 px a label size, with the runtime's padding of 36 px on each side and the inset of the longest step title, against 110 by 60 label sizes in 1280 by 720; the arrangement taken is the one drawn larger there.

  A scene within the recommended limits of section 11 stays readable because the columns share the width of the picture and no column holds more items than its height allows; the estimate counts both.
- **Reserved from step −1.** Every item, hidden ones included; the width of the longest tally over all steps; and, left of the ask column and right of the work column and of the risks, the width of the widest callout that any step pins there, so that the camera's fit never cuts one.
- **What never moves.** Every item, link and header. Only results, outcomes and the tally text change.

## 8. Time (SPEC 3.10 points 6 and 7)

### 8.1 Movers

None.

### 8.2 Action kinds

In the order of actions with the same start these kinds come between `token` and the table kinds, in this order: `check`, `tally`.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `check` | `check:retry` | Each entry of the step's `check`, in the order of the map | The ask | At T1 | 300 ms |
| `tally` | `tally` | The tally text differs between step N−1 and step N | nothing | At T1 | 300 ms |

T1 is the common value of 3.8: T0 + 800 when the step has `appear` actions, otherwise T0, so a result is ticked after the work that answers it has appeared. Within the kind `check`, actions are listed in the order of the entries of `check`.

**What each action draws.**

- `check:a`: the result glyph of ask a cross-fades, linearly, from the old result to the new one. When the ask gets a result and had none, its outcome fades in with it; when it loses its result, the outcome fades out. An entry that changes nothing draws nothing, but it is still an action.
- `tally`: the tally text cross-fades, linearly, to its new text. The old and the new text share the same left edge.

### 8.3 What leaves, repeats, loops, other modes

- **What leaves.** Nothing beyond the common rules of 3.8.
- **Repeats** and **loops**: this template adds none.
- **Without animation and with reduced motion** the common rules of 3.8 apply. With reduced motion `check` and `tally` are 200 ms fades at their start.

### 8.4 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera` or `scene` action, else 0. `camera` and `scene` run from 0 to 800.
2. T1 = T0 + 800 when the step has an `appear` action, else T0.
3. Every common action starts at T0 and lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`. `check` and `tally` run from T1 to T1 + 300.
4. `minMs` is the latest end.

## 9. Selection (SPEC 3.10 points 1 and 10)

**Extra item fields:**

| Type | Field | Meaning |
|---|---|---|
| ask, work, risk | `details` | Array of strings, `[]` when there are none |
| ask | `result` | Its result at this step, or `null` when not judged |
| ask | `outcome` | Its outcome when it is drawn at this step, otherwise `null` |
| work | `answers` | Ask ids from the definition |
| risk | `level` | Or `null` |
| risk | `about` | Ids from the definition |
| link | `from`, `to` | The ask id and the work item id |

**Relations.** Only objects that are drawn are listed (SPEC section 10).

| Selected | Roles |
|---|---|
| ask | `answered-by` every work item that answers it, with `via` set to the link id; `has-risk` every risk whose `about` names it |
| work | `answers` every ask it answers, with `via` set to the link id; `has-risk` every risk whose `about` names it |
| risk | `about` every object its `about` names |
| link | `from` its ask, `to` its work item |

**Text patterns** (3.10 point 10). Type words: `Asked item`, `Work item`, `Risk`, `Link`.

- A line after the first sentence of the text (SPEC section 10), before the items: `Checklist at this step: 5 asked · 3 done · 1 changed · 1 to check.`
- After the focus sentence of an ask's first line: `Result: done.`, `Result: partly done.`, `Result: not done.`, `Result: done differently.`, `Result: dropped.` or `Result: not judged yet.`; then, when the outcome is drawn, `Outcome: Unit tests added, no end-to-end test.`
- For a work item that answers no ask: `Not asked for.`
- For a risk: `Level: medium.`
- On an item's first line, after the sentences above, each detail follows in order as `Detail: Up to three times.`; on an ask, after the result and the outcome; on a work item, after `Not asked for.`
- Relations are written `Answered by: Retry with backoff.`, `Answers: Retry when sending fails.`, `Risks: A retry may send twice.`, `About: Retry with backoff.`, and for a link `From: Retry when sending fails. To: Retry with backoff.`

## 10. Numbers as text (SPEC 3.10 point 8)

The only numbers this template computes are the counts of the tally, which are whole numbers written without separators.

## 11. Limits (SPEC 3.10 point 11)

| What | Recommended | Hard |
|---|---|---|
| Asks | up to 7 | 1 to 20 |
| Work items | up to 8 | 24 |
| Risks | up to 4 | 8 |
| `details` of one item | up to 2 | 3 |
| A detail, characters | 48 | 100 |
| `outcome`, characters | 48 | 100 |
| `answers` of one work item | up to 3 | 8 |
| `about` of one risk | up to 2 | 6 |
| Estimated size of the picture at `"all"`, section 7, in label sizes | up to 110 wide and 60 tall | — |

## 12. Visual language (SPEC section 13)

| Thing | Look |
|---|---|
| Ask | A body: mark on the outline with its glyph on the bottom-left corner, badge on the top-right corner, selection and the other rings outside. The result glyph sits where a kind glyph sits, left of the label inside the body (SPEC section 13). Details are smaller, in the middle tone, under the label; the outcome is a further line under the details, in the middle tone and in italics. An ask has no status glyph |
| Result glyph | A square box, the size of a kind glyph. Not judged: an empty box in the middle tone. `done`: an ink box with a tick. `partly`: an ink box with its lower-left half filled in ink. `not-done`: a box filled with the accent with a cross in the paper tone, the one result drawn in the accent, because what is missing needs attention first. `changed`: an ink box with a bent arrow. `dropped`: an ink box with a slash, as in the status `off` |
| Work item | A body, with every fact where SPEC section 13 puts it: status glyph on the top-left corner, badge top-right, mark on the outline with its glyph bottom-left. No kind glyph. A work item that answers no ask shows `not asked` in the middle tone after its label |
| Risk | A body. A warning triangle with `!` sits in the kind glyph place, with one, two or three small ink dots under it for `low`, `medium` and `high`, none without `level`. Badge and mark as on any body |
| Link | A line, drawn by the rules of SPEC section 13 for edges: solid, with no arrowhead, the mark colouring it, the mark glyph a quarter of the way from the ask since a link has no label, halos along it for selection and the rest |
| Tally | One line of text in ink. Before the count of each result, that result's glyph, small; before the count of `to check`, the empty box; none before `asked`. Never dimmed. Not an object |
| Headers | `Asked`, `Work`, `Open risks`, in the middle tone. Never dimmed. Not objects |

## 13. Validation (SPEC 3.10 point 12)

| Problem | Example message | Hint |
|---|---|---|
| `answers` names no ask | `Work item "backoff" answers "rety", which is not an ask.` | `Did you mean "retry"? Asks: email, retry, fast, tests.` |
| An ask twice in one `answers` | `Work item "worker" lists "email" twice in "answers".` | `List it once.` |
| `about` names no ask or work item | `Risk "twice" is about "mailer", which is neither an ask nor a work item.` | `Did you mean "worker"?` |
| A `check` key is not an ask | `"check" names "worker", a work item.` | `Results belong to asks. Give "worker" a status with "set" instead.` |
| An unknown result | `Unknown result "missed".` | `Use "done", "partly", "not-done", "changed" or "dropped".` |
| An unknown `level` | `Unknown level "critical".` | `Use "low", "medium" or "high", or leave "level" out.` |
| `change` on an ask | `Ask "email" has "change".` | `An ask's result says what the work did. Remove "change", and use "check" for the result.` |
| `status` on an ask | `An ask has no status.` | `Use "check" to set its result.` |
| `show` or `hide` names a link | `A link cannot be shown or hidden by itself.` | `Show or hide its ask or its work item.` |

**Warnings:** an ask whose result is `done` at a step where no drawn work item answers it (`"retry" is done at step 4, but no work item drawn there answers it.`); a `check` entry that changes nothing; an ask whose result is `partly`, `changed` or `dropped` at some step and that has no `outcome` (`"tests" is partly done at step 5 but has no "outcome" saying what is missing.`); an estimated size of the picture over the recommended limit (`At "all" the picture is about 120 label sizes wide, so its labels are drawn under 11 px in a picture of 1280 by 720. Shorten the longest details and outcomes, pin callouts to fewer items, or use fewer asks or work items.`).

## 14. Worked timing

Computed by hand from section 8 and SPEC 3.8, then compared with a script that follows this file. Times in milliseconds.

### `checklist-order-emails.json` steps[1] (two work items and four links appear, one ask is ticked)

T0 = 0. `show` names `queue` and `worker`. Their four links are lines and become visible because an end did, so each gets its own `appear`, after the named objects, in the order of the scene: `fast->queue`, `email->queue`, `email->worker`, `retry->worker`. The header `Work` appears within `appear:queue`, the first item under it. T1 = 800. The tally goes from `6 asked · 6 to check` to `6 asked · 1 done · 5 to check`. `email` has no outcome, so nothing fades in under it.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:queue` | queue | 0 | 800 | 800 |
| `appear:worker` | worker | 0 | 800 | 800 |
| `appear:fast->queue` | fast->queue | 0 | 800 | 800 |
| `appear:email->queue` | email->queue | 0 | 800 | 800 |
| `appear:email->worker` | email->worker | 0 | 800 | 800 |
| `appear:retry->worker` | retry->worker | 0 | 800 | 800 |
| `focus` | email, queue, worker | 0 | 800 | 800 |
| `check:email` | email | 800 | 300 | 1100 |
| `tally` | — | 800 | 300 | 1100 |

`minMs` = 1100.

### `checklist-order-emails.json` steps[4] (done differently, with its outcome)

T0 = 0. `iface` and its link `provider->iface` appear: T1 = 800. The outcome of `provider` fades in with `check:provider`, from 800 to 1100. The tally goes from `6 asked · 3 done · 3 to check` to `6 asked · 3 done · 1 changed · 2 to check`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:iface` | iface | 0 | 800 | 800 |
| `appear:provider->iface` | provider->iface | 0 | 800 | 800 |
| `set:provider` | provider | 0 | 800 | 800 |
| `focus` | provider, iface | 0 | 800 | 800 |
| `title` | — | 0 | 300 | 300 |
| `check:provider` | provider | 800 | 300 | 1100 |
| `tally` | — | 800 | 300 | 1100 |

`minMs` = 1100.

### `checklist-dark-mode.json` steps[2] (a work item with a status appears, partly done)

T0 = 0. `chart-theme` and its link `charts->chart-theme` appear: T1 = 800. The outcome of `charts` fades in from 800 to 1100. The tally goes from `6 asked · 4 done · 2 to check` to `6 asked · 4 done · 1 partly · 1 to check`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:chart-theme` | chart-theme | 0 | 800 | 800 |
| `appear:charts->chart-theme` | charts->chart-theme | 0 | 800 | 800 |
| `set:chart-theme` | chart-theme | 0 | 800 | 800 |
| `focus` | charts, chart-theme | 0 | 800 | 800 |
| `check:charts` | charts | 800 | 300 | 1100 |
| `tally` | — | 800 | 300 | 1100 |

`minMs` = 1100.

### `checklist-dark-mode.json` steps[3] (a result with nothing appearing)

T0 = 0 and nothing appears, so T1 = 0 and the result changes at once, with the outcome of `emails`. The tally goes to `6 asked · 4 done · 1 partly · 1 dropped`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | emails | 0 | 800 | 800 |
| `callout:0` | emails | 0 | 300 | 300 |
| `title` | — | 0 | 300 | 300 |
| `check:emails` | emails | 0 | 300 | 300 |
| `tally` | — | 0 | 300 | 300 |

`minMs` = 800.
