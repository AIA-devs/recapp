# Core status

Edited only by the core orchestrator. Times are UTC.

| Stage | State | Thread | Commit | Notes |
| --- | --- | --- | --- | --- |
| S0 Foundation | accepted | orchestrator | 9459a0c | Pipeline runs end to end on a test thread: brief 18 s, show script 13 s, 6 snapshots, repair of a broken step verified |
| S1 Demo project and end-to-end harness | accepted 22:44 | S1 · Demo project and end-to-end harness | 2971943 | Built in 35 min, two review rounds (2 must-fix, 10 should-fix, 20 minor, all fixed). 59 unit tests, e2e passes in about 60 s. RECAPP now picks the product port and never adopts a running process |
| S2 Web app for the player | accepted 00:00 | S2 · Web app for the player | f867fb1 | Built in 32 min, one review round (7 should-fix, 9 minor, 2 visible defects, all fixed). React app in `web/`, player logic in `src/player/` with tests, 157 unit tests, e2e about 70 s. Snapshots now carry a before-frame, captions go sentence by sentence |
| S3 Spoken narration | todo | | | |
| S4a Live session on the server | in review, fixes since 00:10 | S4a · Live session on the server | branch t3/live-session-server, merged with core at b85e11e | Built in 40 min. Wake 0.7 to 2 s, restore 1 to 2.5 s, sleep leaves nothing running. Review: 2 must-fix (idle sleep, Host check), 8 should-fix, 8 minor, sent back |
| S4b Live page in the web app | building since 00:10 | S4b · Live page in the web app | | Opus 5.5 xhigh, own worktree on top of the S4a branch |
| S5a Questions and answers on the server | accepted 00:35, waits for the merge with S5b | S5a · Questions and answers on the server | branch t3/ask-questions-server at fd8d819 | Built in 25 min, three review rounds (4 must-fix on access and on what the copy may read, all fixed). Answers in 3 to 9 s. Brings the access rule for the whole process: known Host, viewer key for other machines, copy reads the project only. 121 unit tests |
| S5b Ask tab in the web app | building since 00:03 | S5b · Ask tab in the web app | | Opus 5.5 xhigh, own worktree |
| S6 Change requests | todo | | | |
| S7 Visuals plugged in | waiting for `visuals/` on main | | | |
| S8 Install flow and the recap of the night | todo | | | |
