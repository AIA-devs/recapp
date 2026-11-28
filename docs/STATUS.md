# Core status

Edited only by the core orchestrator. Times are UTC.

| Stage | State | Thread | Commit | Notes |
| --- | --- | --- | --- | --- |
| S0 Foundation | accepted | orchestrator | 9459a0c | Pipeline runs end to end on a test thread: brief 18 s, show script 13 s, 6 snapshots, repair of a broken step verified |
| S1 Demo project and end-to-end harness | accepted 22:44 | S1 · Demo project and end-to-end harness | 2971943 | Built in 35 min, two review rounds (2 must-fix, 10 should-fix, 20 minor, all fixed). 59 unit tests, e2e passes in about 60 s. RECAPP now picks the product port and never adopts a running process |
| S2 Web app for the player | accepted 00:00 | S2 · Web app for the player | f867fb1 | Built in 32 min, one review round (7 should-fix, 9 minor, 2 visible defects, all fixed). React app in `web/`, player logic in `src/player/` with tests, 157 unit tests, e2e about 70 s. Snapshots now carry a before-frame, captions go sentence by sentence |
| S3 Spoken narration | todo | | | |
| S4a Live session on the server | accepted 01:16, merged 03:23 | S4a · Live session on the server | f7dbde7 | Built in 40 min, three review rounds (4 must-fix, all fixed). Wake about 1 s, restore 2 to 4 s with the data reset, sleep leaves nothing running, also with a tab open. Page cannot leave the product |
| S4b Live page in the web app, joined with questions | accepted and merged 03:23, review fixes of the join merged 04:13 | S4b · Live page in the web app | e8309d7 | Two rounds on the live page (16 items fixed), then the join with S5: one return point and one "back to the show" control, the stage shows the live page when the copy acts (once per answer, not after the viewer went back), the real live page behind the copy's page tools, the access check on the live routes and the stream. Review of the join: no must-fix, 3 should-fix, fixed. The vote checks of the e2e no longer depend on how the show is worded |
| S5a Questions and answers on the server | accepted 00:35, merged 01:25 | S5a · Questions and answers on the server | f35477e | Built in 25 min, three review rounds (4 must-fix on access and on what the copy may read, all fixed). Answers in 3 to 9 s. Brings the access rule for the whole process |
| S5b Ask tab in the web app | accepted 01:25, merged | S5b · Ask tab in the web app | f35477e | Built in 45 min, two review rounds (no must-fix, 5 should-fix, all fixed). The question keeps the moment of its first character, moment links seek, one return point. 265 unit tests on core, e2e about 3 min |
| S6 Change requests | accepted and merged 04:00, round 2 fixes merged 04:30 | S6 · Change requests | 9b1e957 | Built in 57 min, two review rounds (1 must-fix: the confirmed text was not pinned to what is sent; fixed with 15 more items; round 2: no must-fix, 4 should-fix, fixed). The copy carries out a confirmed request in 17 to 34 s with the person's permission mode capped at auto or acceptEdits; the confirmation pins the exact prompt; a recap of the changes is ready about 25 s after it is started |
| S7 Visuals plugged in | in review, fixes since 03:20, report due 04:25 | S7 · Visuals plugged in | branch t3/s7-plug-in-visuals-library | Built in 56 min against the preview of the library (flow template only). A recap with a visual prepares in 72 to 96 s. Review: 1 must-fix (the visuals stage could replace browser steps and narration unchecked), 5 should-fix, sent back. Also asked: a picture takes the whole stage when its point has no browser actions. Takes the updated build of the library (`origin/visuals` fec8f9c, 03:42) before its last run |
| S8 Install flow and the recap of the night | accepted and merged 04:25; 4 should-fix of the review are being fixed on the branch, due 05:00 | S8 · Install flow and large threads | 619cfd0 | `recapp install` and `uninstall`; only what the person wrote counts as a request (turns of harnesses are dropped by their opening, the copy names the rest); long threads: messages listed by their beginning, one answer schema for every call to the copy, limits of 45 min; `npm run showcase` prepares a RECAPP home with a finished recap of the demo thread. Review: no must-fix. 625 unit tests on `core`, e2e 353 s |

## Orchestrator notes, 04:38 UTC

What is left, in order:

1. S7: accepted at c06edc6 with the updated library build (`origin/visuals` fec8f9c). Its thread merges `core` (9b1e957) into the branch, report due 04:50. Then my tests, e2e and screenshots on `core`, merge, push.
2. S8 thread: 4 should-fix of the review (install must not follow a symlinked skill folder, the install check must not reach the person's own RECAPP, a total budget for the message list, one deadline for all attempts of a call and stopping the copy on shutdown), due 05:00. What is not ready by then stays for the morning.
3. Last, by the orchestrator: run `npm run showcase` in the main checkout so the product to show exists, restart the process on port 4821 on the final build, write the night's report in the orchestrator thread, start the recap of that thread with `recapp start --session d31c142b-4d14-4f89-ba78-ebd84a51c6dd --cwd /home/orchestrator/.t3/projects/talkable --model claude-opus-5-5 --reset`, check that it plays, and give the people the link with the key from `~/.recapp/viewer-key`. Merge `core` into `main` and push.

Not done tonight: S3, spoken narration. There is no key for a voice service yet.

For the visuals side: the core calls `listSteps(scene)` from the bundle in Node to learn each step's `minMs` without a page; please keep it exported and name it in the contract. At phone width a callout can cover the neighbouring node (seen in the core's player at 390 px with the build fec8f9c).

Cut-off: from 04:00 UTC nothing new starts. The people sit down at 06:00 UTC.
