# Core status

Edited only by the core orchestrator. Times are UTC.

| Stage | State | Thread | Commit | Notes |
| --- | --- | --- | --- | --- |
| S0 Foundation | accepted | orchestrator | 9459a0c | Pipeline runs end to end on a test thread: brief 18 s, show script 13 s, 6 snapshots, repair of a broken step verified |
| S1 Demo project and end-to-end harness | accepted 22:44 | S1 · Demo project and end-to-end harness | 2971943 | Built in 35 min, two review rounds (2 must-fix, 10 should-fix, 20 minor, all fixed). 59 unit tests, e2e passes in about 60 s. RECAPP now picks the product port and never adopts a running process |
| S2 Web app for the player | accepted 00:00 | S2 · Web app for the player | f867fb1 | Built in 32 min, one review round (7 should-fix, 9 minor, 2 visible defects, all fixed). React app in `web/`, player logic in `src/player/` with tests, 157 unit tests, e2e about 70 s. Snapshots now carry a before-frame, captions go sentence by sentence |
| S3 Spoken narration | not done | | | Moved behind the other stages on 2026-11-27 and not started: there is no key for a voice service. The show plays with captions |
| S4a Live session on the server | accepted 01:16, merged 03:23 | S4a · Live session on the server | f7dbde7 | Built in 40 min, three review rounds (4 must-fix, all fixed). Wake about 1 s, restore 2 to 4 s with the data reset, sleep leaves nothing running, also with a tab open. Page cannot leave the product |
| S4b Live page in the web app, joined with questions | accepted and merged 03:23, review fixes of the join merged 04:13 | S4b · Live page in the web app | e8309d7 | Two rounds on the live page (16 items fixed), then the join with S5: one return point and one "back to the show" control, the stage shows the live page when the copy acts (once per answer, not after the viewer went back), the real live page behind the copy's page tools, the access check on the live routes and the stream. Review of the join: no must-fix, 3 should-fix, fixed. The vote checks of the e2e no longer depend on how the show is worded |
| S5a Questions and answers on the server | accepted 00:35, merged 01:25 | S5a · Questions and answers on the server | f35477e | Built in 25 min, three review rounds (4 must-fix on access and on what the copy may read, all fixed). Answers in 3 to 9 s. Brings the access rule for the whole process |
| S5b Ask tab in the web app | accepted 01:25, merged | S5b · Ask tab in the web app | f35477e | Built in 45 min, two review rounds (no must-fix, 5 should-fix, all fixed). The question keeps the moment of its first character, moment links seek, one return point. 265 unit tests on core, e2e about 3 min |
| S6 Change requests | accepted and merged 04:00, round 2 fixes merged 04:30 | S6 · Change requests | 9b1e957 | Built in 57 min, two review rounds (1 must-fix: the confirmed text was not pinned to what is sent; fixed with 15 more items; round 2: no must-fix, 4 should-fix, fixed). The copy carries out a confirmed request in 17 to 34 s with the person's permission mode capped at auto or acceptEdits; the confirmation pins the exact prompt; a recap of the changes is ready about 25 s after it is started |
| S7 Visuals plugged in | accepted and merged 04:47 | S7 · Visuals plugged in | 57a7013 | Built in 56 min against the preview of the library, then moved to the updated build (`origin/visuals` fec8f9c): the `flow` template only. The copy picks a template and fills it, the result is checked by the library and repaired up to twice; browser steps and narration cannot be changed by that step. A picture (library visual or Mermaid) takes the whole stage when its point has no browser actions, shares it with the page otherwise, and makes room for the page while the live page is in use. Two review rounds (2 must-fix, fixed). Open: after a repaired browser step the remaining `show` beats play at the end of the point; the side picture is 44% of the stage, not 45%; no fingerprint of the library build is stored with a visual |
| S8 Install flow and the recap of the night | accepted and merged 04:25, review fixes merged 04:53 | S8 · Install flow and large threads | 814997b | `recapp install` and `uninstall` (refuse a linked skill folder); only what the person wrote counts as a request (turns of harnesses are dropped by their opening, the copy names the rest); long threads: messages listed by their beginning within one budget, one answer schema for every call to the copy, one deadline of 45 min per call, the copy is stopped when RECAPP stops; `npm run showcase` prepares a RECAPP home with a finished recap of the demo thread. One review round, no must-fix, 4 should-fix, fixed |

## Orchestrator notes, 05:10 UTC

Every stage except S3 is on `core`, and `main` is moved to the same commit. 673 unit tests pass.

The end-to-end run on the final tree (fresh demo thread, 591 s) passed every check except one: at phone width the live page did not come up after a tap on the page. The S4b thread found a real fault, on phones only: about 13 ms after a tap the browser sends its own click to the same spot, and when the "Back to the show" button of the opening cover was under the finger, that click pressed it. Fixed at 05:30 (014c9b2): the frame cancels the browser's late click for taps it handles itself, the check no longer depends on timing, and a new step taps where the cover's Back sits. 674 unit tests, e2e 559 s with a fresh demo thread, one passing run.

The process on port 4821 still runs the build from 04:55, without that fix; it is restarted on the new build when nobody is watching.

Left open, none of them in the way of watching a recap:

- S3, spoken narration: no key for a voice service.
- S7: the three items in its row above; the e2e has no check of the live page starting from a point whose picture has the whole stage.
- S6: a process that leaves both the group and the marker is not stopped; while the copy works only its instructions keep it from RECAPP's own local-only routes.
- A recap cannot be cancelled from the page.
- Products served over https are not supported. Claude Code is the only agent.

For the visuals side: the core calls `listSteps(scene)` from the bundle in Node to learn each step's `minMs` without a page; please keep it exported and name it in the contract. At phone width a callout can cover the neighbouring node (seen in the core's player at 390 px with the build fec8f9c). The server finds a selected element among the nodes, edges and groups of a `flow` visual only; with more templates that lookup should go through the library.

The recap of the night: started by the orchestrator from its own thread with `recapp start --session d31c142b-4d14-4f89-ba78-ebd84a51c6dd --cwd /home/orchestrator/.t3/projects/talkable --model claude-opus-5-5` against the process on port 4821. The product it shows is RECAPP itself on the showcase home (`npm run showcase`).
