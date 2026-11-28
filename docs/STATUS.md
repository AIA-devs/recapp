# Core status

Edited only by the core orchestrator. Times are UTC.

| Stage | State | Thread | Commit | Notes |
| --- | --- | --- | --- | --- |
| S0 Foundation | accepted | orchestrator | 9459a0c | Pipeline runs end to end on a test thread: brief 18 s, show script 13 s, 6 snapshots, repair of a broken step verified |
| S1 Demo project and end-to-end harness | accepted 22:44 | S1 · Demo project and end-to-end harness | 2971943 | Built in 35 min, two review rounds (2 must-fix, 10 should-fix, 20 minor, all fixed). 59 unit tests, e2e passes in about 60 s. RECAPP now picks the product port and never adopts a running process |
| S2 Web app for the player | accepted 00:00 | S2 · Web app for the player | f867fb1 | Built in 32 min, one review round (7 should-fix, 9 minor, 2 visible defects, all fixed). React app in `web/`, player logic in `src/player/` with tests, 157 unit tests, e2e about 70 s. Snapshots now carry a before-frame, captions go sentence by sentence |
| S3 Spoken narration | todo | | | |
| S4a Live session on the server | accepted 01:16, merged 03:23 | S4a · Live session on the server | f7dbde7 | Built in 40 min, three review rounds (4 must-fix, all fixed). Wake about 1 s, restore 2 to 4 s with the data reset, sleep leaves nothing running, also with a tab open. Page cannot leave the product |
| S4b Live page in the web app, joined with questions | accepted and merged 03:23; 3 should-fix from the review of the join are being fixed on the branch | S4b · Live page in the web app | f7dbde7 | Two rounds on the live page (16 items fixed), then the join with S5: one return point and one "back to the show" control, the stage shows the live page when the copy acts, the real live page behind the copy's page tools, the access check on the live routes and the stream. Review of the join: no must-fix. 531 unit tests, e2e 389 s on `core` |
| S5a Questions and answers on the server | accepted 00:35, merged 01:25 | S5a · Questions and answers on the server | f35477e | Built in 25 min, three review rounds (4 must-fix on access and on what the copy may read, all fixed). Answers in 3 to 9 s. Brings the access rule for the whole process |
| S5b Ask tab in the web app | accepted 01:25, merged | S5b · Ask tab in the web app | f35477e | Built in 45 min, two review rounds (no must-fix, 5 should-fix, all fixed). The question keeps the moment of its first character, moment links seek, one return point. 265 unit tests on core, e2e about 3 min |
| S6 Change requests | review fixes done on the branch, now merging `core` with the live page | S6 · Change requests | branch t3/recapp-change-requests-s6 | Built in 57 min. Carrying out the demo change takes 17 to 34 s, the recap of it about 45 s. Review: 1 must-fix (the confirmed text was not pinned to what is sent), 7 should-fix, sent back at 02:30 |
| S7 Visuals plugged in | in review, fixes since 03:20 | S7 · Visuals plugged in | branch t3/s7-plug-in-visuals-library at a76f946 | Built in 56 min against the preview of the library (flow template only). A recap with a visual prepares in 72 to 96 s. Review: 1 must-fix (the visuals stage could replace browser steps and narration unchecked), 5 should-fix, sent back. Also asked: a picture takes the whole stage when its point has no browser actions |
| S8 Install flow and the recap of the night | building, report due 04:30 | S8 · Install flow and large threads | branch t3/install-long-thread-recap | Committed so far: only the person's messages count as requests, one answer schema for every call to the copy and longer limits, a showcase home (`npm run showcase`), `recapp install`. A trial recap of the orchestrator thread from this branch: brief in 63 s, show in 24 s, 21 messages of the person kept, the automatic ones left out |

## Orchestrator notes, 03:36 UTC

What is left, in order:

1. S4b thread fixes the 3 should-fix of the join on `t3/live-page-stage`; then merge into `core` again, push.
2. S6: its thread merges `core` (with the live page), reports by 04:00; then my tests, e2e and screenshots, merge into `core`, push.
3. S7: its thread fixes the review findings and merges `core`, reports by 04:05; then the same checks, merge, push.
4. S8: reports by 04:30 with `core` merged; then the same checks, merge, push. The single answer schema of S8 has to accept what S7 adds to the show.
5. Last, by the orchestrator: run `npm run showcase` in the main checkout so the product to show exists, restart the process on port 4821 on the final build, write the night's report in the orchestrator thread, start the recap of that thread with `recapp start --session d31c142b-4d14-4f89-ba78-ebd84a51c6dd --cwd /home/orchestrator/.t3/projects/talkable --model claude-opus-5-5 --reset`, check that it plays, and give the people the link with the key from `~/.recapp/viewer-key`. Merge `core` into `main` and push.

Not done tonight: S3, spoken narration. There is no key for a voice service yet.

Cut-off: from 04:00 UTC nothing new starts. The people sit down at 06:00 UTC.
