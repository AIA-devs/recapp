# Founder's report: builder's report (04:05 UTC, branch demo/founder-report at 17046c4, port 4874)

The fixes of the independent review are in, except its point 4. The final A is voiced; a fresh naive viewer gave it 12 of 14 with no zero. Tests 1148 of 1148.

## What was done after the review of A (which gave 13 of 14)

1. Where a change goes: at 0:35 "…ask for a change, and I hand it to the agent that built this". At Maya's request near the end a change card of three steps appears on the stage: "In your list of changes", "Sent to Claude Code, the agent that built it", "A new recap comes when it's done", with the voice ("You send it, and it goes straight to Claude Code…"). It is a card of the show, not the real Changes panel: writing the change into the real list would pause the show. The third prepared question puts a change into the real panel.
2. A question does not dead-end: three prepared questions with recorded answers, of three kinds: about the result ("Why is Nadia on top?"), an action on the app ("Show me only the late ones.", which goes to the step of the show that does it), a change ("Pause the clock…", which lands in the real Changes panel, "Review and send 1 change"). The buttons are on pause, in the empty Ask panel and under a failed free question; the error text points at them. "The copy of the thread" is "recapp" everywhere a viewer sees it, and the answer's label "Agent" is "recapp".
3. Fifteen seconds cut from the start: the audience in one sentence ("It's for anyone who hands work to an AI, coder or not"), the table of requests as one frame, the "reload" phrase gone. The live app comes on at 0:24 instead of 0:42.
5. The box "Your inbox" is no longer opened by the show, only by the viewer. The overlapping "days later" label is gone.
6. On pause the caption is shown whole. With the side panel open "Type a question" leaves the bottom bar and the caption has room. "Review and send" is dimmed with nothing to send. "Skip intro" lands on the greeting.
7. The narrator is recapp; Claude Code builds ("the agent that built it").

## Not done

- Point 4, showing rather than telling that the app is live. The builder made a beat "Your turn: click anything · 6" with a pause and a countdown; after it the show's clock jumped ahead about thirty times, also with a manual pause at that place, cause not found, so the feature was removed. A fresh viewer still believes it "on the word".
- A has no scripted `open` any more (a consequence of point 5); `camera` and `focus` remain. This departs from Andrei's standing requirement.
- The black screen at 0 to 3 s: the scroll from the hero in `landing/app.js`, outside the stage.
- The designer's cut in B and all of C are on the draft voice. Hints for table cells are text only.
- D was not made.

## Variants

| | URL | Length | Idea | Score |
|---|---|---|---|---|
| A | default page, `?demo=cd434c07` | 2:04, real voice | Maya's report in outcomes, the live app, the path of Priya's money, a decision and a change | own viewers 10, 9, 12; independent 13; after the fixes 12 |
| B | `?demo=103628e1` | 2:04 | A plus a choice of role in the first 6 s: "I build it" leads to main's show, "I design it" to the designer's cut (2:07, `2163889b`) | 12 (before the review fixes) |
| C | `?demo=5a3b8abf` | 2:28, draft voice | The report is the first screen; a click on a row opens its part | 11 (twice, before the review fixes) |

Viewers' own words, A after the fixes:
1. "when an AI builds software for you, recapp shows you the result running and lets you ask about it or ask for changes, instead of giving you pages of text"
2. "for anyone who hands work to an AI, coder or not… to check the work you'd have to run it yourself"
3. "Live… at 25.6 s from the badge… I believe it only because I'm told"

B: one viewer did not understand whether he had to choose something in the first seconds. The developer's cut behind the role choice throws jargon at once ("curl", "server-side").

## The builder's recommendation

A for the jury: the best and most stable score, fully voiced, one story from start to end. For the merge: the wording of A, and the role choice of B as an option.

## Player changes

New files: `src/player/cues.ts`, `src/player/cues.test.ts`, `src/tour/cues.ts`, `web/src/player/Cues.tsx`, `web/src/player/Prepared.tsx`, `web/src/player/cues.css`.
Small edits: `src/presentation.ts`, `src/tour/show.ts`, `src/tour/show.test.ts`, `src/pipeline/script.ts`, `src/visuals/fill.ts`, `src/voice/own.ts` (prepared answers join the recorded lines), `web/src/player/Player.tsx`, `web/src/player/Visual.tsx`, `web/src/player/embed.ts` (`autoplay=1`), `web/src/ask/AskTab.tsx`, `web/src/changes/ChangesTab.tsx`, `web/src/changes/ChangeCard.tsx`, `src/landing/static/questions.ts`, `src/landing/functions/ask.ts`.

New show.json fields:
- beat `chip`: a tag over the stage, `""` removes it;
- beat `question` and `asker`: a bubble with the viewer's line, for example "Maya asks";
- beat `change: {text, step 1–3}`: the change card;
- `roles` on the intro: the choice of role;
- `links` on a point with a diagram: a click on a part of the diagram starts the linked point;
- `prepared: [{question, answer, play?, change?}]` on a point: prepared questions.

Landing build: `--also <home>=<knowledge>`; the `ask` and `transcribe` functions answer for every recap of the build, so questions after a role change do not get a 404.

Preview: the unit on 4874 serves a published copy from `.recapp/publish`; after a build `landing/` and `dist/` are copied there with nothing deleted, so old recap ids keep working during a rebuild.

## Voice

3,869 characters of 4,000 in the night, 58 recordings (counted by the cache).
