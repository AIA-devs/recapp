# Core status

Edited only by the core orchestrator. Times are UTC.

| Stage | State | Thread | Commit | Notes |
| --- | --- | --- | --- | --- |
| S0 Foundation | accepted | orchestrator | 9459a0c | Pipeline runs end to end on a test thread: brief 18 s, show script 13 s, 6 snapshots, repair of a broken step verified |
| S1 Demo project and end-to-end harness | accepted 22:44 | S1 · Demo project and end-to-end harness | 2971943 | Built in 35 min, two review rounds (2 must-fix, 10 should-fix, 20 minor, all fixed). 59 unit tests, e2e passes in about 60 s. RECAPP now picks the product port and never adopts a running process |
| S2 Web app for the player | accepted 00:00 | S2 · Web app for the player | f867fb1 | Built in 32 min, one review round (7 should-fix, 9 minor, 2 visible defects, all fixed). React app in `web/`, player logic in `src/player/` with tests, 157 unit tests, e2e about 70 s. Snapshots now carry a before-frame, captions go sentence by sentence |
| S3 Spoken narration | todo | | | |
| S4a Live session on the server | accepted 01:16, waits for the merge with S4b | S4a · Live session on the server | branch t3/live-session-server at 28329ff | Built in 40 min, three review rounds (4 must-fix, all fixed). Wake about 1 s, restore 2 to 4 s with the data reset, sleep leaves nothing running, also with a tab open. Page cannot leave the product. 342 unit tests |
| S4b Live page in the web app | fixes done 02:33, now integrating with S5 on its branch | S4b · Live page in the web app | branch t3/live-page-stage at 93ad197, holds S4a | Two rounds. All 16 review items fixed, 419 unit tests. The same thread now merges `core` and joins the live page with questions |
| S5a Questions and answers on the server | accepted 00:35, merged 01:25 | S5a · Questions and answers on the server | f35477e | Built in 25 min, three review rounds (4 must-fix on access and on what the copy may read, all fixed). Answers in 3 to 9 s. Brings the access rule for the whole process |
| S5b Ask tab in the web app | accepted 01:25, merged | S5b · Ask tab in the web app | f35477e | Built in 45 min, two review rounds (no must-fix, 5 should-fix, all fixed). The question keeps the moment of its first character, moment links seek, one return point. 265 unit tests on core, e2e about 3 min |
| S6 Change requests | in review, fixes since 02:30 | S6 · Change requests | branch t3/recapp-change-requests-s6 | Built in 57 min. Carrying out the demo change takes 17 to 34 s, the recap of it about 45 s. Review: 1 must-fix (the confirmed text was not pinned to what is sent), 7 should-fix, sent back. 298 unit tests |
| S7 Visuals plugged in | building since 02:10 against the preview | S7 · Visuals plugged in | | Opus 5.5 xhigh, own worktree. Embeds `origin/visuals` at the preview commit efcc000 (flow template only) |
| S8 Install flow and the recap of the night | building since 02:40 | S8 · Install flow and large threads | | Opus 5.5 xhigh, own worktree. The recap of the night itself is started by the orchestrator at the end |

## Orchestrator notes, 02:40 UTC

What is left, in order:

1. Integration of S4 with S5, done by the S4b thread on `t3/live-page-stage`: merge `core`, one return point and one "back to the show" control, the Ask tab shows the live page when the copy acts, the real live page behind the copy's page tools (`src/ask/live.ts`), the shared access check on the live routes and the stream, the order of the e2e checks. Then review, merge into `core`, push.
2. S6 after its review fixes: its thread merges `core` (with the integration), then review of the merge, merge into `core`, push.
3. S7 the same way, when its thread reports.
4. S8 build thread: `recapp install`, the person's messages without automatic ones, large threads, a showcase home.
5. Last, by the orchestrator: write the night's report in the orchestrator thread, start the recap of that thread with `recapp start --session d31c142b-4d14-4f89-ba78-ebd84a51c6dd --cwd /home/orchestrator/.t3/projects/talkable --model claude-opus-5-5 --reset` against the process on port 4821 after restarting it on the final build, check that it plays, and give the people the link with the key from `~/.recapp/viewer-key`. Merge `core` into `main` and push.

Cut-off: from 04:00 UTC nothing new starts. The people sit down at 06:00 UTC.
