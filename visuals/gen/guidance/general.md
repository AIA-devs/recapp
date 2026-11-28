# How to compose a visual

This file is read by the model. The generation code puts each section into the prompt of the stage that needs it. What holds for one template only is in `<template>.md` next to this file.

## Choosing visuals

- Start from the person's request. Each visual answers one question the person would ask about this work: "How does a login work now?", "Why were some orders charged twice, and what stops it now?", "What happens to the rows that already exist?".
- Most work needs one or two visuals. Use three or four only when the work has separate parts that each need their own picture, such as a new background job and a data migration.
- The first visual answers the request directly. Supporting visuals come after it.
- Show behaviour, not a file list: what runs, what calls what, what travels, what data changes.
- Pick the template by the question, not by the kind of code:
  - things that send work or data to each other (services, workers, queues, databases, caches, outside APIs, or functions inside one component): `flow`;
  - the order of calls between a few parties, such as a protocol, a handshake, an auth exchange, a retry: `sequence`;
  - one thing going through stages in a fixed order, such as the life of a job, the stages of handling a request, a rollout: `pipeline`;
  - rows before and after, such as a migration, a backfill, a fix that changes stored values, or a few options compared side by side: `table`.
- A bug fix: show the path where the bug happened, then the same path with the fix. How depends on the template, because a template either has a time axis or does not:
  - `flow`, `pipeline` and `table` have no time axis of their own, so before and after fit in one visual: chapters "Before" and "After" on the same objects, with marks, statuses and badges telling them apart.
  - `sequence` is itself a time axis: every message is drawn below the one before it, and the cursor cannot skip. A second chapter would be drawn after the first, as if the fixed calls ran after the bug. So before and after in a sequence are two visuals: one sequence of how it went wrong, one of how it goes now. One sequence is enough only when the two differ in a few messages, which are then marked removed and added in that one order.
- A performance fix: show where the time went before and what is no longer done now. Numbers only when the context gives them, such as a benchmark in the agent's report.
- A data change: show real columns with a few example rows that fit the real types, and the operation step by step.
- Frontend-only work: the show opens the real page in a browser, so do not draw the screen. Draw only what the browser cannot show: where a setting is stored, which components read it, the order of events. One small visual is often enough.
- Do not make a visual about tests, renames, formatting, dependency bumps or docs unless the person asked about them. Say in `skipped` what you leave out.
- Read the agent's report for caveats: what was not tested, a tradeoff, a limit, a second fix made on the way, a change of behaviour for existing users. Each one goes into the `mustShow` of a visual or is named in `skipped`. None is dropped silently.
- Each visual tells a short story of four to eight beats. A beat is one idea the narrator says while the picture shows it.

### Good and bad plans

Good: the person asked "some orders get charged twice when the payment provider is slow, fix it". Two `sequence` visuals. The first, "Why a slow payment was charged twice": the beats walk through the checkout calling the provider, the provider answering late, the client giving up and sending the charge again, and the provider charging twice. The second, "The retry after the fix": the same participants, the retry now carries the same idempotency key, the messages that carry it are marked `added`, and the provider gives the first result back instead of charging again.

Bad: one `flow` visual of "the payments architecture" with every class of the package, no request in it, and beats that describe the classes one by one. It does not answer the question and shows nothing that moves.

Bad: three visuals that each repeat the same request path with a different detail. Merge them into one with chapters.

## Objects

Fields every object can have:

| Field | Meaning |
|---|---|
| `id` | Required. Matches `^[a-z][a-z0-9-]*$`, unique in the visual. Short, taken from the code's name: `api`, `charge`, `users-table`. Steps address objects by it |
| `label` | Required, except on edges. What a developer calls the thing, as the code writes it when it has a name: `PaymentClient.charge`, `POST /login`, `user`. At most 28 characters |
| `note` | One or two sentences: what this object does in this work, from the code. Not drawn; shown on hover and given to the agent when the viewer selects it. At most 200 characters |
| `ref` | Where it lives in the code: an array of `{ "file", "line", "symbol" }`. `file` is the path from the repository root, `symbol` is the name as the code writes it, `line` counts from 1: the line of the definition, or for a call or a statement, the line of that statement with the containing function as `symbol`. Up to three entries. Things outside the repository have no ref |
| `data` | A flat map of up to six facts a viewer may want on a click: a timeout, a limit, a type, a setting's name. Keys up to 40 characters, values string, number or boolean, values at most 24 characters |
| `change` | What this work did to the object: `"added"`, `"changed"` or `"removed"`. Drawn as a mark from the start. Leave it out for objects the work did not touch |
| `hidden` | `true`: not drawn until a step reveals it with `show`. For objects that enter the story later. Allowed only on nodes, edges, groups, participants and tables |

How to choose objects:

- One object per real thing, at the level of detail that answers the question: services and stores for "how does it fit together", functions for "what happens inside", tables and columns for data.
- Keep the picture small enough to take in at once: up to about ten main objects, and within the sizes the template's guidance gives. Those sizes are limits, not targets. Leave out what the story does not need.
- Fold helpers into their owner: a closure, a callback, a private helper, or two methods of one class are usually one object, with the details in its `note` and `data`.
- Before and after: show both on the same objects, with chapters, marks, statuses and badges. Draw a separate object for the old and the new version only when the work really replaced one thing with another. In a sequence, before and after are two visuals (see "Choosing visuals").
- Every object that lives in the repository gets a `ref` you checked by reading the file.
- Put what a viewer may ask about into `note` and `data`, not into the label.
- Mark the work: everything the diff added, changed or removed and that is shown carries `change`. Context the work did not touch carries none.

## Steps

Fields every step can have:

| Field | Kind | Meaning |
|---|---|---|
| `say` | — | What the narrator says at this step, one to three sentences |
| `part` | — | Starts a chapter with this title, such as "Before", "The fix", "After". At most 32 characters |
| `title` | momentary | A short caption drawn in a corner for this step only. At most 60 characters |
| `show` | lasting | Ids of hidden objects to reveal |
| `hide` | lasting | Ids of objects to hide |
| `set` | lasting | Map from id to a patch: `status`, `badge`, `label`, `sublabel`. `null` returns a key to its value in the definition |
| `mark` | lasting | Map from id to `"added"`, `"changed"`, `"removed"` or `"none"` |
| `camera` | lasting | Ids to zoom to, or `"all"`. Starts as `"all"` and stays until a later step changes it |
| `focus` | momentary | Ids to keep bright; everything else is dimmed for this step |
| `pulse` | momentary | Ids that get an attention ring for this step |
| `callout` | momentary | `[{ "at": id, "text": string }]`: short notes pinned to objects. At most 90 characters each |

How steps work:

- A step is a state. Lasting fields stay until a later step changes them. Momentary fields belong to their own step only.
- Statuses: `idle` (default), `active` (handling the current request), `busy` (slow or overloaded), `ok`, `error`, `off` (disabled or skipped). Edges and messages accept only `idle`, `active`, `error`, `off`. A status lasts, so set it back with `"status": null` when the story moves on.
- A badge is a short pill on the object, at most 12 characters, such as `"retry 2/3"` or `"+1 row"`.
- `show` and `hide` take nodes, edges, groups, participants and tables. Showing what is not hidden is a mistake. Never name one id in both `show` and `hide` of a step.
- `focus`, `pulse`, `callout` and `camera` may name only objects that are visible at that step, after the step's own `show` and `hide`. `show`, `hide`, `set` and `mark` may name hidden objects, to prepare them.
- Focus: an object is bright when it is listed, when its container is listed, when it is an end of a listed edge or message, or when it is an edge whose both ends are listed. Everything else is dimmed.
- Use `camera` when a scene is over the recommended limits and the step is about one part of it: zoom to the objects of that step, and go back with `"camera": "all"` for the overview and the closing step. Labels must stay readable, 11 px or more in a frame of 1280 by 720: prefer short labels and fewer objects, and two visuals to one long chain.
- The first step orients the viewer: what the picture is, with little or no movement. Then follow the story in the order things happen. The last step shows the result or the consequence.
- Four to ten steps. At most four packets and three callouts in one step.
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
