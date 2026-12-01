# How to compose a visual

This file is read by the model. The generation code puts each section into the prompt of the stage that needs it. What holds for one template only is in `<template>.md` next to this file.

## Choosing visuals

- Start from the person's request. Each visual answers one question the person would ask about this work: "How does a login work now?", "Why were some orders charged twice, and what stops it now?", "What happens to the rows that already exist?".
- Every part of the story that has nothing to click gets a picture: a stretch of narration over a blank stage loses the viewer. Work with one mechanism needs one or two visuals; work that fixes several mechanisms gets one visual per mechanism, each showing that mechanism, and a summary at the end if it helps. One table that lists five mechanisms is not a picture of any of them.
- The first visual answers the request directly. Supporting visuals come after it.
- Show behaviour, not a file list: what runs, what calls what, what travels, what data changes.
- Pick the template by the question, not by the kind of code:
  - things that send work or data to each other (services, workers, queues, databases, caches, outside APIs, or functions inside one component), several parts that now call one shared part, such as a helper that three handlers call or a class split in two whose parts different callers use, and where a screen keeps a choice and what reads it back, such as a folded sidebar remembered across reloads: `flow`;
  - the order of calls between a few parties, such as a protocol, a handshake, an auth exchange, the calls of a retry: `sequence`;
  - one thing going once through stages in a fixed order, without going back, such as the stages of handling a request, a rollout, a chain of filters; a retry that repeats one stage is a status on that stage: `pipeline`;
  - rows and values before and after, such as what a migration or a backfill does to existing rows, a fix that changes stored values, which rows a delete takes along or refuses, or a few options compared field by field: `table`;
  - the life of one thing through the statuses the code gives it, with its ways back, such as one item with a stored status followed through its retries: `states`;
  - when things happen and how long they take, from a trace, a log or a schedule, such as the waits between the retries of one call: `timeline`;
  - measured numbers before and after, from a benchmark or the agent's report: `chart`;
  - the few lines that matter and what changed in them: `code`;
  - what was asked set against what was done, at the end of a request with several parts: `checklist`;
  - the shape of stored or exchanged data: tables or types, their fields, keys and relations: `schema`;
  - the files a change moved, split or touched, a component tree, a call tree: `tree`;
  - what piles up in a queue, a cache, a rate window or a batch and moves on, such as messages that go to a retry queue and end in a dead-letter list: `buckets`;
  - the structure of a screen and the states the live page does not show now, such as an error, a dialog, or a panel folded or dismissed: `layout`;
  - a walk over a graph from its seeds, such as dependency resolution, pricing tokens through the pools that link them, or a setting that spreads through groups, with the queue, the values written at the nodes and the links that fail: `graph-walk`;
  - what is inside one composite thing, such as an invoice and its meters or an order and its lines, the rule that adds the parts up and the decision taken from the total: `anatomy`;
  - arithmetic that is the point, such as a window, a budget, a size or a cost computed from a rate or a count, revealed term by term with its units: `formula`;
  - where a position falls along a continuous range, such as a timeout that cuts off the slow requests or a size limit that rejects the large files, from a measured distribution: `range`;
  - one value per iteration judged by a rule with a memory, such as an enter rail and a looser stay rail, a circuit breaker or a promotion gate: `threshold-rails`;
  - one stretch measured on two scales in different units, tied by a rate, such as time and blocks, time and log lines, or seconds and frames: `ruler`;
  - the branches and commits of a repository, how far a branch is ahead of or behind the one it forks from, and which commits landed or were replaced: `branch-map`.
- A bug fix: show the path where the bug happened, then the same path with the fix. A template without a time axis of its own fits before and after in one visual: chapters "Before" and "After" on the same objects, with marks, statuses and badges telling them apart.
  - Where a template differs:
    - `sequence` is itself a time axis: every message is drawn below the one before it, and the cursor cannot skip. A second chapter would be drawn after the first, as if the fixed calls ran after the bug. So before and after in a sequence are two visuals: one sequence of how it went wrong, one of how it goes now. One sequence is enough only when the two differ in a few messages, which are then marked removed and added in that one order.
    - `timeline` has a time axis too, but shows before and after in one visual: the same spans move to their new times with `times`, or the two runs are two groups when their steps differ.
    - `states` puts the token back at the start with `at` for the chapter "After", on the same states and transitions.
    - `code` shows one pane as a diff, with the removed and the added lines, or two panes, before and after.
    - `chart` shows two series, before and after, or two categories of a stacked plot.
- A performance fix: show where the time went before and what is no longer done now. Numbers only when the context gives them, such as a benchmark in the agent's report.
  - `chart` for the measured numbers, before and after.
  - `timeline` for a trace with times: what ran when, before and after.
- A data change: show the operation step by step on what it changes.
  - `table` when the values of rows are the point: real columns with a few example rows that fit the real types.
  - `schema` when the columns, types and keys themselves are the point.
- Frontend-only work: the show opens the real page in a browser, so do not draw what the open page shows. Draw what the browser cannot show: where a setting is stored, which components read it, the order of events. One small visual is often enough.
  - A `layout` may show the structure of the screen and the states the page does not show right now: an empty result, an error, a dialog, a disabled button, a panel folded or dismissed.
- Do not make a visual about tests, renames, formatting, dependency bumps or docs unless the person asked about them. Say in `skipped` what you leave out.
  - A `tree` is the exception for a move, a split or a rename the person asked for, and for a call tree.
  - A `checklist` is the exception at the end of a request with several parts. It is the last visual, after one that shows how the work behaves; the first only when the person asks what was done.
  - A `code` visual may show a test in a pane of its own when the context says the test ran.
- Read the agent's report for caveats: what was not tested, a tradeoff, a limit, a second fix made on the way, a change of behaviour for existing users. Each one goes into the `mustShow` of a visual or is named in `skipped`. None is dropped silently.
- Each visual tells a short story of four to eight beats. A beat is one idea the narrator says while the picture shows it. An algorithm may take up to twenty beats, one per iteration or meaningful group of iterations.
- Algorithms and math get pictures of the algorithm and the math themselves, not boxes about them:
  - Show the state the algorithm keeps, not the components that run it. For a walk over a graph that is the graph, the current node, the queue or frontier, the visited set and the value written at each node; for a cache the slots; for a retry the attempts on a time axis; for a threshold the value against the thresholds over iterations.
  - One step is one iteration, or one meaningful group of iterations. Up to sixteen nodes and twenty steps, with the camera keeping it readable.
  - When a fix changes an algorithm, play the old behaviour and then the new one on the same picture, with the same ids, so that only the difference moves: chapters "Before" and "After".
  - Math is a derivation revealed term by term: the formula, then each value substituted at the beat that says it, then the result, with units. A conversion between two scales, such as seconds and blocks, is two aligned scales.
  - A counterfactual, "without that rule, thousands of rows would drop to zero", is drawn as a faded or dashed version of the bad outcome beside the real one, and removed at the next step.
  - Drill-down follows the narration: when it moves from the whole to one part, the camera goes into that part and opens it; when it comes back, the part closes.
- Every number the narration says is on the picture at the beat that says it: a badge, a cell, a callout, a value on an axis.
- Numbers, ids, addresses and file or symbol names come from the context: the thread, the code, the commits. Never invent a production number. When the picture needs example data the context does not have, such as a small graph to show how a walk works, the visual is marked illustrative, the made-up part is labelled as an example, and the narration does not present it as measured. What the agent did not verify keeps its caveat on the picture.

### Good and bad plans

Good: the person asked "some orders get charged twice when the payment provider is slow, fix it". Two `sequence` visuals. The first, "Why a slow payment was charged twice": the beats walk through the checkout calling the provider, the provider answering late, the client giving up and sending the charge again, and the provider charging twice. The second, "The retry after the fix": the same participants, the retry now carries the same idempotency key, the messages that carry it are marked `added`, and the provider gives the first result back instead of charging again.

Good: the person asked "send the confirmation email from a queue, so that checkout does not wait for the mail provider". One `flow` visual, "Checkout no longer waits for the email": the beats follow one order from the checkout handler to the new queue, the worker taking the message and calling the provider, the checkout answering without waiting, and a failed send going back to the queue.

Bad: one `flow` visual of "the payments architecture" with every class of the package, no request in it, and beats that describe the classes one by one. It does not answer the question and shows nothing that moves.

Bad: three visuals that each repeat the same request path with a different detail. Merge them into one with chapters.

## Objects

Fields every object can have:

| Field | Meaning |
|---|---|
| `id` | Required. Matches `^[a-z][a-z0-9-]*$`, unique in the visual. Short, in lower case with hyphens, taken from the code's name: `api`, `charge`, `users-table`, `customer-id` for `customer_id`. Steps address objects by it |
| `label` | Required unless the template's guidance says otherwise. What a developer calls the thing, as the code writes it when it has a name: `PaymentClient.charge`, `POST /login`, `user`. At most 28 characters, or the lower limit the template gives |
| `note` | One or two sentences: what this object does in this work, from the code. Not drawn; shown on hover and given to the agent when the viewer selects it. At most 200 characters |
| `ref` | Where it lives in the code: an array of `{ "file", "line", "symbol" }`. `file` is the path from the repository root, `symbol` is the name as the code writes it, `line` counts from 1: the line of the definition, or for a call or a statement, the line of that statement with the containing function as `symbol`. Up to three entries. Things outside the repository have no ref |
| `data` | A flat map of up to six facts a viewer may want on a click: a timeout, a limit, a type, a setting's name. Keys up to 40 characters, values string, number or boolean, values at most 24 characters |
| `change` | What this work did to the object: `"added"`, `"changed"` or `"removed"`. Drawn as a mark from the start. Leave it out for objects the work did not touch, and where the template's guidance says otherwise |
| `hidden` | `true`: not drawn until a step reveals it with `show`. For objects that enter the story later. Allowed on the objects the template's guidance names |

`badge` is not a field of any object: a badge comes from `set` in a step, in step 0 for one that holds from the start.

What a template changes in these fields:

- `flow`: an edge needs no `label`. `hidden` is allowed on nodes, edges and groups.
- `sequence`: `hidden` is allowed on participants only; messages are drawn by the cursor.
- `pipeline`: no object can be hidden.
- `table`: `hidden` is allowed on tables only.
- `states`: labels of states and transitions up to 16 characters, sublabels up to 20, the `item` up to 16. A transition needs no `label`. `hidden` is allowed on states and transitions.
- `timeline`: `hidden` is allowed on groups, spans and events, never on lanes: put lanes in a group and hide the group. Times are measured or scheduled numbers from the context, not code, and have no `ref`.
- `chart`: `hidden` is allowed on tiles, the plot, series, categories and thresholds, never on values: a value is drawn while it has a number. The numbers come from the context and have no `ref`. A tile takes `change` only for a measure that is new or newly measured.
- `code`: a pane's `label` is the file path, shortened to 28 characters, with the full path in `ref`. A line has `text` instead of a label and takes no `ref`; it can be hidden or named only when it has an `id`. In an after pane, `change` goes only on the lines the story points at.
- `checklist`: asks and risks come from the request and the agent's report, not from the code, and have no `ref`. An ask takes no `change`, and neither does a work item that is simply new: `change` goes only on work that changed or removed something that existed. Links between asks and work cannot be hidden.
- `schema`: the fields of a new entity and the values of a new enum take no `change` of their own: the entity's says it.
- `tree`: in the `tree` look, labels and sublabels up to 20 characters. A folder whose files changed takes no `change` of its own.
- `buckets`: items are example items, have no `ref` and cannot be hidden: an item is drawn while a drawn bucket holds it.
- `layout`: the root region, `screen`, cannot be hidden.

How to choose objects:

- One object per real thing, at the level of detail that answers the question: services and stores for "how does it fit together", functions for "what happens inside", tables and columns for data.
- Keep the picture small enough to take in at once: as few objects as the story needs, within the sizes the template's guidance gives. Those sizes are limits, not targets. Leave out what the story does not need. The validator warns when a picture is over the size budget, the size at which its labels would be drawn under 11 px in a picture of 1280 by 720.
- Fold helpers into their owner: a closure, a callback, a private helper, or two methods of one class are usually one object, with the details in its `note` and `data`.
- Before and after: show both on the same objects, with chapters, marks, statuses and badges. Draw a separate object for the old and the new version only when the work really replaced one thing with another.
  - In a `sequence`, before and after are two visuals (see "Choosing visuals").
  - In `code`, before and after are one pane as a diff, or two panes, as the template's guidance says: there the old and the new lines are separate on purpose.
- Every object that lives in the repository gets a `ref` you checked by reading the file.
- Put what a viewer may ask about into `note` and `data`, not into the label.
- Mark the work: everything the diff added, changed or removed and that is shown carries `change`, unless the template's guidance says otherwise. Context the work did not touch carries none.

## Steps

Fields every step can have:

| Field | Kind | Meaning |
|---|---|---|
| `say` | — | What the narrator says at this step, one to three sentences |
| `part` | — | Starts a chapter with this title, such as "Before", "The fix", "After". At most 32 characters |
| `title` | momentary | A short caption drawn in a corner for this step only. At most 60 characters |
| `show` | lasting | Ids of hidden objects to reveal |
| `hide` | lasting | Ids of objects to hide |
| `set` | lasting | Map from id to a patch: `status`, `badge`, `label`, `sublabel`, as far as the object takes them. `null` returns a key to its value in the definition |
| `mark` | lasting | Map from id to `"added"`, `"changed"`, `"removed"` or `"none"` |
| `camera` | lasting | Ids to zoom to, or `"all"`. Starts as `"all"` and stays until a later step changes it |
| `focus` | momentary | Ids to keep bright; everything else is dimmed for this step |
| `pulse` | momentary | Ids that get an attention ring for this step |
| `callout` | momentary | `[{ "at": id, "text": string }]`: short notes pinned to objects. At most 90 characters each |

How steps work:

- A step is a state. Lasting fields stay until a later step changes them. Momentary fields belong to their own step only.
- Statuses: `idle` (default), `active` (handling the current request), `busy` (slow or overloaded), `ok`, `error`, `off` (disabled or skipped). The template's guidance says which statuses each of its objects accepts. A status lasts, so set it back with `"status": null` when the story moves on.
  - `flow`: edges accept only `idle`, `active`, `error`, `off`.
  - `sequence`: messages accept only `idle`, `active`, `error`, `off`.
  - `states`: no `active` on a state, and a transition accepts only `idle`, `error`, `off`: the token shows where the thing is.
  - `timeline`: groups and lanes take no status, a span takes every status but `active`, since the now line shows what runs, and an event only `idle`, `ok`, `error`, `off`.
  - `chart`: only tiles and values take a status, and a value only `idle`, `ok`, `error`, `off`.
  - `code`: only blocks take a status; a line takes no `set` at all.
  - `checklist`: asks, risks and links take no status; an ask shows its result.
  - `schema`: a field takes no status, and a relation only `idle`, `active`, `error`, `off`.
- A badge is a short pill on the object, at most 12 characters, such as `"retry 2/3"` or `"+1 row"`.
- `show` and `hide` take the objects that may be hidden (see the template's guidance). Showing what is not hidden is a mistake. Never name one id in both `show` and `hide` of a step.
- `focus`, `pulse`, `callout` and `camera` may name only objects that are visible at that step, once all of the step's lasting fields are applied, the template's own fields included. `show`, `hide`, `set` and `mark` may name hidden objects, to prepare them, and so may the template's own fields that its guidance names.
  - `buckets`: no `camera` on an item, and no `callout` on an item that moves, enters or leaves at that step: pin it to its bucket, or to the item at the next step.
  - `code`: steps name only the ids the author gave, panes, blocks and lines with an `id`, never a line by its number.
- Focus: an object is bright when it is listed, when a container of it is listed at any depth, when it is an end of a listed line (an edge, a message, a transition, a relation, a link), or when it is a line whose both ends are listed. Everything else is dimmed.
- Use `camera` when a scene is over the recommended limits and the step is about one part of it: zoom to the objects of that step, and go back with `"camera": "all"` for the overview and the closing step. Labels must stay readable, 11 px or more in a frame of 1280 by 720: prefer short labels and fewer objects, and two visuals to one long chain. Some templates have rules of their own for the camera; their guidance gives them.
- The first step orients the viewer: what the picture is, with little or no movement. Then follow the story in the order things happen. The last step shows the result or the consequence.
- Four to ten steps. At most three callouts in one step.
  - In a `flow`, at most four packets in one step.
- One idea per step. Two ideas make two steps.

## Narration

- `say` is spoken aloud: one to three short sentences, at most 320 characters.
- Talk like a colleague at a whiteboard: "When the provider is slow, the client now sends the same key again, so the customer is charged once."
- Say what the picture shows at that moment, in the same order. If `say` names a thing, that thing is visible in this step and is the one in focus, moving, pulsing or called out.
- Never mention colours or describe the drawing ("the pink box", "the dashed line", "on the left"). Name the thing itself: "the new replica", "the refresh call". If a sign must be named, name it as a sign: "marked with a plus".
- No file paths, no line numbers, no code that has to be read out symbol by symbol. Names a person can say are fine: "the charge call", "the retry handler".
- No filler: no "as we can see", "let's take a look", "in this step".
- Claim only what the context and the code support. Do not say tests passed, things got faster or a bug is gone unless the context says so.
- When you describe how it worked before, check it against the old code: the lines the diff removed. Do not describe the old behaviour from the new code.
- Use "only", "never", "always", "nowhere" and "every" only when the code proves them.
- When the behaviour has variants (an option, a flag, a branch, a configuration), check every claim for each variant, and name the variant a claim holds for.
- No characters a narrator cannot say, such as a replacement character or an escape sequence: say what they are in words.
- Do not explain the picture's signs ("the marked stages are new", "the two rows show"). Talk about the work.
  - In a `chart`, the first step may say what one bar or one point stands for, such as one test run: that names the measure, not the drawing.
  - In a `timeline`, the first step may say what one bar stands for, such as one request: that names the measure, not the drawing.
