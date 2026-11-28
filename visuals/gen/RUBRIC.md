# Rubric for a generated visual

A reviewer judges every visual of a simulator run by these points. Each point says what to check and what counts as a fail. A point fails when its fail condition holds even once. A visual passes the rubric when no point fails.

"Judged by" says who can judge the point: `model` points are also given to the generating model in its self-check stage, `simulator` points are checked by code and shown in the report, `reviewer` points need a person looking at the screenshots and the repository. The reviewer gives the final verdict on every point.

The report of a run (`report.html` or `report.md`) has everything needed: the case, the outline, each visual with its objects and the source line behind every code reference, its steps with narration next to the screenshots (or, for a template the library draws only as a placeholder, the state of each step as text), the validation log with what every repair changed, the limits the kit counted, and an empty verdict table built from this file.

Points about the set of visuals (C1, C3, C4) are judged for the whole run, not for one visual alone: a fact another visual shows counts as shown. Points that need a picture (the picture half of S2, R1 to R4) are "n/a" for a template the library draws as a placeholder; the report marks them so.

## Truth

### T1. Every object exists in the code
Judged by: model, reviewer
Check: For each object (a node, participant, stage, lane, table, column, state, span, pane, block, line, entity, field, region, bucket and the like), find the thing in the repository at the new version, or at the commit before the change for what the work removed, or find the code that talks to it when it is outside (a database server, a browser, a third-party API). Only a template whose guidance gives it objects that are not code may have them, and then their source must hold them: an ask or a risk is in the request or the agent's report, a measured number or time is in the context, and an example item stands for what the code really handles. In any other template, an object that stands for the request, the report or a measurement fails this point.
Fail: An object stands for something that is not in the code and that the code does not talk to, such as "Business logic", or a service, table or field with a made-up name; or an ask, a risk or a number that the context does not give.

### T2. Every connection happens in the code
Judged by: model, reviewer
Check: For each line between objects, find what it stands for in the code, in the direction drawn: for an edge, a message or a packet path, the call, write, publish, return or read; for a transition, the code that moves the thing from one state to the other on that event; for a relation, the key or the type that holds the reference; for a link from an ask to a piece of work, the work that answers that ask. Moves of items between buckets and the token's route count as lines too.
Fail: An arrow, a packet, a transition, a relation or a move that the code does not have, a message order that differs from the order the code runs in, or a link to work that does not answer the ask.

### T3. Every code reference points at a real place
Judged by: simulator, reviewer
Check: The automatic check proves that the file exists (for removed things at the commit before the change or at the new version, whichever has the line at the definition or the statement; the report says "before the change" when it used the older one), that the symbol is defined in that file (a definition keyword, a name followed by `(` only when the line ends in `{` or `:`, an assignment, a declaration or a quoted name; a call or an import is not a definition), that a qualified symbol's definition lies inside its owner (the owner's block, a line that names the owner such as `Owner.prototype.name =`, or the owner as a path segment), and that the line is at that definition, within six lines of it and still in the owner, or inside its body. A reference of a removed thing when the caller gives no commit before the change is marked "not checked", not broken. It cannot prove that the reference belongs to the right object: read the source line shown next to each object and open two references.
Fail: One reference the check marks broken, or a reference that is found but stands for another thing than its object.

### T4. Change marks match the diff
Judged by: model, reviewer
Check: Compare every `change` and `mark` with the diff. A mark stands for lines the diff added, changed or removed, or for behaviour the diff changed without touching the object's own lines (such as a call whose arguments are the same but which now runs at another moment); a behaviour mark is explained in the object's `note`. Every shown thing the diff touched carries a mark at some step.
Fail: A mark on something whose lines and behaviour the diff did not change, a behaviour mark without a note that says what changed, a missing mark on a shown thing the diff touched, or "added" on something that existed before.

### T5. Every stated fact is supported
Judged by: model, reviewer
Check: Read every note, data value, badge, callout, title, label and `say`. Each fact in them is in the code, the diff, the agent's report or the person's request, or is how a platform the code names behaves (such as PostgreSQL sorting nulls first in a descending order) and the reviewer can confirm it in that platform's documentation. Numbers appear only when the context gives them. Example rows of a table fit the real column types.
Fail: An invented number, timing, behaviour, consequence or claim of testing; a platform fact that is wrong or about a platform the code does not use; or a table value that cannot exist in the real column.

## Coverage

### C1. The request is answered
Judged by: model, reviewer
Check: Read the person's request, then all the visuals of the run. At least one of them shows how the work does what was asked, or why it could not.
Fail: After the visuals the person would still ask "so what did you do about my request?".

### C2. The main change is shown
Judged by: model, reviewer
Check: Find the line or function in the diff that carries the change. It is an object of a visual or the subject of at least one step, and its effect is visible.
Fail: The visual explains the code around the change but not the change itself.

### C3. Nothing important is left out silently
Judged by: model, reviewer
Check: Everything the agent's report flags (a second bug fixed on the way, a tradeoff, a limit, something not tested, a change of behaviour for existing users) is either shown or named in the outline's `skipped`.
Fail: A risk or behaviour change from the report that appears nowhere.

### C4. No padding
Judged by: model, reviewer
Check: Each visual of the run answers a question of its own, and each object and step serves the story.
Fail: Two visuals that tell the same thing, a visual about code the work did not touch and the request does not need, or objects that no step uses and the work did not change.

## Fit

### F1. The template fits the question
Judged by: model, reviewer
Check: Compare the question of each visual with the summaries of the templates the run offered (the `## Summary` of each `guidance/<name>.md`, the same text as the catalog's) and with "Choosing visuals" in `guidance/general.md`.
Fail: Call order told in a flow when the order is the point, a branching process in a pipeline, row values drawn as nodes, a sequence of more than six parties, a thing that goes back to an earlier stage told as a pipeline, times that are the point told without a time axis, a file list where behaviour was asked for, or a template the catalog in use does not offer.

### F2. The picture is small enough
Judged by: model, reviewer
Check: The report lists every limit the kit counts against the recommended values of `visuals/SPEC.md` section 3.9 and of the template's contract (`visuals/spec/<name>.md`, section Limits): twelve nodes and sixteen edges on one level, six participants, fourteen messages, eight stages, two tables, eight rows, six columns; for the other templates, such as three to eight states, eight lanes, four tiles, two panes of thirty lines, seven asks, two to six entities, thirty tree nodes, two to five buckets of at most eight slots, twenty-four regions; four to ten steps. The library's size-budget warning counts here too.
Fail: A limit broken without a reason the story needs it.

## Steps

### S1. One idea per step
Judged by: model, reviewer
Check: Each step's `say` makes one point, and the picture changes for one reason.
Fail: A step that tells two unrelated things, or changes two regions of the picture for two different reasons.

### S2. The narration matches the picture
Judged by: model, reviewer
Check: For each step, everything `say` names is visible in that step's end screenshot and is the thing in focus, moving, pulsing or called out; nothing moves that `say` does not mention.
Fail: `say` talks about one thing while the packet, the cursor or the focus is on another, or names something that is not visible at that step.

### S3. The order tells the story
Judged by: model, reviewer
Check: The first step orients, the steps follow the order things happen in the code, and the last step shows the result or the consequence.
Fail: The story jumps back and forth without a chapter that says why, or starts in the middle without orientation.

### S4. The narration can be spoken
Judged by: model, reviewer
Check: Read every `say` aloud. One to three sentences, plain words, no colours, no description of the drawing, no file paths, no line numbers, no code read symbol by symbol, no filler.
Fail: "marked in green", "the dashed box", "src/app/api/route.ts", "as we can see", or a sentence that cannot be said in one breath.

### S5. States are reset
Judged by: model, reviewer
Check: Follow every status, badge and mark through the steps: each is cleared or changed when it stops being true.
Fail: A status such as `active` or `error`, or a badge, that stays after the story has moved past the moment it describes.

### S6. Limits are respected
Judged by: simulator, reviewer
Check: The kit counts, for every template, what SPEC 3.9 and the template's contract limit, and its own rule of one to three sentences per `say`: at most 320 characters per `say`, four packets and three callouts per step, labels of 28 characters or the template's lower limit (16 for states, 20 in the tree look), sublabels of 32 (20 for states), notes of 200, six `data` entries, three `ref` entries, values of 24 characters, and each template's own counts and texts, such as lines of code of 80 characters, details and outcomes of 48, a field type of 24, a unit of 6, and spans no shorter than a hundredth of the axis. It does not estimate the size of the picture: the library's size-budget warning does, and the kit treats that warning as a breach. The report lists every breach; the repair loop tries to fix them, and an improvement is thrown away when it has a breach the version before did not have, even if it fixes another one.
Fail: A breach listed in the report that the story does not justify.

## Readability

### R1. Text is never cut or overlapping
Judged by: reviewer
Check: Look at every screenshot of every step.
Fail: A label, badge, callout or edge label that is cut, overlaps another text, or sits on a node.

### R2. The subject of each step is visible
Judged by: simulator, reviewer
Check: In each end screenshot, the object the step is about is in the picture, not dimmed, and large enough to read. The simulator measures the smallest node label of every step at 1280 by 720 and flags steps under 11 px, the floor of SPEC section 13, "Readable at a glance".
Fail: A flagged step, or an object outside the picture, too small to read, or dimmed while the narration talks about it.

### R3. Labels are recognisable
Judged by: reviewer
Check: A developer who knows the codebase recognises each object from its label alone.
Fail: Generic labels such as "Handler" or "Service" where the code has a name, or labels so long the object becomes hard to read.

### R4. The first picture orients
Judged by: reviewer
Check: The screenshots before the first step and of step 1 show the whole cast of the story.
Fail: The viewer cannot tell from the first picture what the visual is about.

## Validity

### V1. The visual is valid
Judged by: simulator
Check: The report's validation result for the final visual, in both forms.
Fail: Any error from the library's validator after the repair rounds, or a scene and a visual form that disagree.

### V2. The repair converged
Judged by: simulator, reviewer
Check: The validation log: how many repair rounds were needed, and what each one changed in the model's own words, next to the issues it answered.
Fail: Three repair rounds used and the visual still invalid, or a repair that removed content the visual must show instead of fixing it.

### V3. The page renders without errors
Judged by: simulator
Check: The report's render section: every step drawn, no console error, no thrown error, `mount` with `goTo` over all steps works.
Fail: Any page error, console error or failed step.
