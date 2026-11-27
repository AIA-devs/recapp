# Core status

Edited only by the core orchestrator. Times are UTC.

| Stage | State | Thread | Commit | Notes |
| --- | --- | --- | --- | --- |
| S0 Foundation | accepted | orchestrator | 9459a0c | Pipeline runs end to end on a test thread: brief 18 s, show script 13 s, 6 snapshots, repair of a broken step verified |
| S1 Demo project and end-to-end harness | accepted 22:44 | S1 · Demo project and end-to-end harness | 2971943 | Built in 35 min, two review rounds (2 must-fix, 10 should-fix, 20 minor, all fixed). 59 unit tests, e2e passes in about 60 s. RECAPP now picks the product port and never adopts a running process |
| S2 Web app for the player | building since 22:46 | S2 · Web app for the player | | Opus 5.5 xhigh |
| S3 Spoken narration | todo | | | |
| S4a Live session on the server | building since 23:18 | S4a · Live session on the server | | Fable 5.2 high, own worktree |
| S4b Live page in the web app | waits for S2 | | | |
| S5a Questions and answers on the server | building since 23:18 | S5a · Questions and answers on the server | | Opus 5.5 xhigh, own worktree |
| S5b Ask tab in the web app | waits for S2 | | | |
| S6 Change requests | todo | | | |
| S7 Visuals plugged in | waiting for `visuals/` on main | | | |
| S8 Install flow and the recap of the night | todo | | | |
