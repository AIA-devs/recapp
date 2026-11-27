# Core status

Edited only by the core orchestrator. Times are UTC.

| Stage | State | Thread | Commit | Notes |
| --- | --- | --- | --- | --- |
| S0 Foundation | accepted | orchestrator | 9459a0c | Pipeline runs end to end on a test thread: brief 18 s, show script 13 s, 6 snapshots, repair of a broken step verified |
| S1 Demo project and end-to-end harness | accepted 22:44 | S1 · Demo project and end-to-end harness | this commit | Built in 35 min, two review rounds (2 must-fix, 10 should-fix, 20 minor, all fixed). 59 unit tests, e2e passes in about 60 s. RECAPP now picks the product port and never adopts a running process |
| S2 Web app for the player | building since 22:46 | S2 · Web app for the player | | Opus 5.5 xhigh |
| S3 Spoken narration | todo | | | |
| S4 Live page, viewer input, sleep and wake | todo | | | |
| S5 Questions and answers | todo | | | |
| S6 Change requests | todo | | | |
| S7 Visuals plugged in | waiting for `visuals/` on main | | | |
| S8 Install flow and the recap of the night | todo | | | |
