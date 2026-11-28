# Core status

Edited only by the core orchestrator. Times are UTC.

| Stage | State | Thread | Commit | Notes |
| --- | --- | --- | --- | --- |
| S0 Foundation | accepted | orchestrator | 9459a0c | Pipeline runs end to end on a test thread: brief 18 s, show script 13 s, 6 snapshots, repair of a broken step verified |
| S1 Demo project and end-to-end harness | accepted 22:44 | S1 · Demo project and end-to-end harness | 2971943 | Built in 35 min, two review rounds (2 must-fix, 10 should-fix, 20 minor, all fixed). 59 unit tests, e2e passes in about 60 s. RECAPP now picks the product port and never adopts a running process |
| S2 Web app for the player | accepted 00:00 | S2 · Web app for the player | f867fb1 | Built in 32 min, one review round (7 should-fix, 9 minor, 2 visible defects, all fixed). React app in `web/`, player logic in `src/player/` with tests, 157 unit tests, e2e about 70 s. Snapshots now carry a before-frame, captions go sentence by sentence |
| S3 Spoken narration | todo | | | |
| S4a Live session on the server | accepted 01:16, waits for the merge with S4b | S4a · Live session on the server | branch t3/live-session-server at 28329ff | Built in 40 min, three review rounds (4 must-fix, all fixed). Wake about 1 s, restore 2 to 4 s with the data reset, sleep leaves nothing running, also with a tab open. Page cannot leave the product. 342 unit tests |
| S4b Live page in the web app | in review, fixes since 01:10 | S4b · Live page in the web app | branch t3/live-page-stage, holds S4a | Built in 60 min. Review: 3 must-fix (restore arrival, Back while going live, wheel leaves the show), sent back |
| S5a Questions and answers on the server | accepted 00:35, merged 01:25 | S5a · Questions and answers on the server | f35477e | Built in 25 min, three review rounds (4 must-fix on access and on what the copy may read, all fixed). Answers in 3 to 9 s. Brings the access rule for the whole process |
| S5b Ask tab in the web app | accepted 01:25, merged | S5b · Ask tab in the web app | f35477e | Built in 45 min, two review rounds (no must-fix, 5 should-fix, all fixed). The question keeps the moment of its first character, moment links seek, one return point. 265 unit tests on core, e2e about 3 min |
| S6 Change requests | in review, fixes since 02:30 | S6 · Change requests | branch t3/recapp-change-requests-s6 | Built in 57 min. Carrying out the demo change takes 17 to 34 s, the recap of it about 45 s. Review: 1 must-fix (the confirmed text was not pinned to what is sent), 7 should-fix, sent back. 298 unit tests |
| S7 Visuals plugged in | building since 02:10 against the preview | S7 · Visuals plugged in | | Opus 5.5 xhigh, own worktree. Embeds `origin/visuals` at the preview commit efcc000 (flow template only) |
| S8 Install flow and the recap of the night | todo | | | |
