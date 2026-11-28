# Core status

Edited only by the core orchestrator. Times are UTC.

| Stage | State | Thread | Commit | Notes |
| --- | --- | --- | --- | --- |
| S0 Foundation | accepted | orchestrator | 9459a0c | Pipeline runs end to end on a test thread: brief 18 s, show script 13 s, 6 snapshots, repair of a broken step verified |
| S1 Demo project and end-to-end harness | accepted 22:44 | S1 · Demo project and end-to-end harness | 2971943 | Built in 35 min, two review rounds (2 must-fix, 10 should-fix, 20 minor, all fixed). 59 unit tests, e2e passes in about 60 s. RECAPP now picks the product port and never adopts a running process |
| S2 Web app for the player | accepted 00:00 | S2 · Web app for the player | f867fb1 | Built in 32 min, one review round (7 should-fix, 9 minor, 2 visible defects, all fixed). React app in `web/`, player logic in `src/player/` with tests, 157 unit tests, e2e about 70 s. Snapshots now carry a before-frame, captions go sentence by sentence |
| S3 Voice: spoken narration and voice questions | building since 07:00 on 2026-11-28, two threads in parallel | S3a · Spoken narration, S3b · Voice questions | skeleton on `core` | Andrei chose ElevenLabs on 2026-11-28 and gave a key. The orchestrator wrote the shared skeleton in `src/voice/` (provider, key, speech cache, recordings route; a sentence is spoken in about 0.4 s and heard back in about 0.45 s). S3a: narration stage, timeline from real lengths with 2 s between points, no stop at the end of a point, audio in the player. S3b: questions asked by voice and spoken answers |
| S4a Live session on the server | accepted 01:16, merged 03:23 | S4a · Live session on the server | f7dbde7 | Built in 40 min, three review rounds (4 must-fix, all fixed). Wake about 1 s, restore 2 to 4 s with the data reset, sleep leaves nothing running, also with a tab open. Page cannot leave the product |
| S4b Live page in the web app, joined with questions | accepted and merged 03:23, review fixes of the join merged 04:13 | S4b · Live page in the web app | e8309d7 | Two rounds on the live page (16 items fixed), then the join with S5: one return point and one "back to the show" control, the stage shows the live page when the copy acts (once per answer, not after the viewer went back), the real live page behind the copy's page tools, the access check on the live routes and the stream. Review of the join: no must-fix, 3 should-fix, fixed. The vote checks of the e2e no longer depend on how the show is worded |
| S5a Questions and answers on the server | accepted 00:35, merged 01:25 | S5a · Questions and answers on the server | f35477e | Built in 25 min, three review rounds (4 must-fix on access and on what the copy may read, all fixed). Answers in 3 to 9 s. Brings the access rule for the whole process |
| S5b Ask tab in the web app | accepted 01:25, merged | S5b · Ask tab in the web app | f35477e | Built in 45 min, two review rounds (no must-fix, 5 should-fix, all fixed). The question keeps the moment of its first character, moment links seek, one return point. 265 unit tests on core, e2e about 3 min |
| S6 Change requests | accepted and merged 04:00, round 2 fixes merged 04:30 | S6 · Change requests | 9b1e957 | Built in 57 min, two review rounds (1 must-fix: the confirmed text was not pinned to what is sent; fixed with 15 more items; round 2: no must-fix, 4 should-fix, fixed). The copy carries out a confirmed request in 17 to 34 s with the person's permission mode capped at auto or acceptEdits; the confirmation pins the exact prompt; a recap of the changes is ready about 25 s after it is started |
| S7 Visuals plugged in | accepted and merged 04:47 | S7 · Visuals plugged in | 57a7013 | Built in 56 min against the preview of the library, then moved to the updated build (`origin/visuals` fec8f9c): the `flow` template only. The copy picks a template and fills it, the result is checked by the library and repaired up to twice; browser steps and narration cannot be changed by that step. A picture (library visual or Mermaid) takes the whole stage when its point has no browser actions, shares it with the page otherwise, and makes room for the page while the live page is in use. Two review rounds (2 must-fix, fixed). Open: after a repaired browser step the remaining `show` beats play at the end of the point; the side picture is 44% of the stage, not 45%; no fingerprint of the library build is stored with a visual |
| S8 Install flow and the recap of the night | accepted and merged 04:25, review fixes merged 04:53 | S8 · Install flow and large threads | 814997b | `recapp install` and `uninstall` (refuse a linked skill folder); only what the person wrote counts as a request (turns of harnesses are dropped by their opening, the copy names the rest); long threads: messages listed by their beginning within one budget, one answer schema for every call to the copy, one deadline of 45 min per call, the copy is stopped when RECAPP stops; `npm run showcase` prepares a RECAPP home with a finished recap of the demo thread. One review round, no must-fix, 4 should-fix, fixed |

## Orchestrator notes, 2026-11-28 07:00 UTC

The night's build is closed: every stage except the voice is on `core` and on `main`, 688 unit tests pass.

In work now: S3, the voice, asked for by Andrei in the morning. Rules and interfaces are in `docs/PLAN.md`, "S3" and "Voice interface (S3)". Each part is reviewed like the stages of the night, then merged into `core` and pushed to `core` and `main` together.

Open from the night, none of them in the way of watching a recap:

- The process on port 4821 was found stopped at 06:43 UTC, some time after 05:30, with nothing in its log and no memory kill. Cause not found. It now logs why it stops.
- `origin/visuals` has a newer build of the library (63b0f9f, 05:50 UTC) that is not merged yet; it goes in with S3a's last run.
- S7: after a repaired browser step the remaining `show` beats play at the end of the point; the side picture is 44% of the stage, not 45%; no fingerprint of the library build is stored with a visual.
- S6: a process that leaves both the group and the marker is not stopped; while the copy works only its instructions keep it from RECAPP's own local-only routes.
- A recap cannot be cancelled from the page. Products served over https are not supported. Claude Code is the only agent.

For the visuals side: the server finds a selected element among the nodes, edges and groups of a `flow` visual only; with more templates that lookup should go through the library.

The microphone in a browser works only on https or localhost. The people open RECAPP as `http://claude-box:4821`, so for voice questions from another machine RECAPP needs https in front of it (for example `tailscale serve`, which the orchestrator may not set up without Andrei's word), or an ssh tunnel to localhost.
