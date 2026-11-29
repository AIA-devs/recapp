# Talk to it: builder's report (04:25 UTC, branch demo/talk-to-it at fa89195, port 4873)

Variant A is fixed after the independent review and voiced; it is the default page. The builder's last naive viewer (same script, draft voice) gave it 13 of 14. B, C and D are rebuilt on the same fixes and play from start to end, but were not tested by a naive viewer. `npm test`: 1145 of 1145.

## Variants

All in one build at `?demo=<id>`. Length from Play to the last screen.

| | id | Length | What it tests |
|---|---|---|---|
| A | `f264b99c` (default, voiced) | 2:05 | Maya (a second voice, Matilda) cuts in five times. Right after her first question the show hands the microphone to the viewer: a card with a field and an arrow to the microphone. At the end "Now you" with three chips |
| B | `6b7567d0` | about 2:19 | Maya types, the letters appear in the caption, no second voice |
| C | `9356e135` | about 1:46 | A short cut with three interruptions: the search, the change, the diagram |
| D | `81912f42` | about 2:33 | No staged voice: the questions are chips the viewer presses; after 5 s of nothing a question asks itself |

The earlier A that the independent reviewer watched stays at `fa99e5ac`, also voiced.

## Naive viewer on A

Earlier runs: 11, 11, 11, 13, 12; the independent review of the old version: 11. The last run: 13, everything at 2 except the diagrams (1: "I know I can click because I was told, and the show opened a box itself").

1. "recapp walks you through what an AI built for you by showing it running and letting you ask questions out loud, so you don't have to read the AI's long written report."
2. "it is for someone who had an AI agent build software for them, like Maya… It saves them from reading the agent's 'pages of text'."
3. "I was told at t=17: 'It's the real app, not a video.'" The search for refund at 25 to 31 s convinced him.
4. "I knew for sure at t=32", from the "Your turn" card.

## Fixed after the review

1. The microphone goes to the viewer at about 27 s: "You can do what Maya just did: tap the microphone, or type.", the microphone lit, a card with a field and an arrow next to it. In the captions and in the Ask history Maya is "Maya" everywhere and the viewer is "You". The narrator speaks to the viewer.
2. The first seconds: one finished sentence, "I'm recapp. I show you what your AI agent built, live, and you can talk back." (about 4 s), then "No more reading the pages of text it sends back." The app is on screen by about 10 s.
3. Nothing is repeated: every interruption lands at the end of a sentence and the show goes on with the next.
4. Seeking during Maya's question cancels it. Next and Previous point work. The clock, "Back to the show at …" and the end card count the time of the interruptions; the difference from real time is about 6 s.
5. The diagram: the cut left edge is gone, the box texts are in plain words ("It decides a ticket is late by comparing the wait with what Maya promised."), the show opens the box "The ticket list" itself and shows a callout over "Work out overdue". The real card of a box cannot be opened from code (the visuals library shows it only on a real click), hence the callout.
6. The long answer is two sentences. The chips come back after an answer (3, 2, 1, then the show ends).
7. The builder is Claude Code ("the agent that built this") everywhere.
8. The change is visible: Maya asks to make the red "Overdue" labels amber; at "Done. Look: amber." all five labels in the app change colour.

A new version is built under its own id and the default is switched only after it is voiced and checked.

## The builder's recommendation

A for the jury. For the merge into the common show: two interruptions, "What happens if I search for refund?" and the amber change, with the hand-over of the microphone after the first.

## Player changes

New files: `src/staged.ts` (format and parsing), `src/landing/static/staged.ts` (a scripted answer played through the real tools: the page, the diagram, the list of changes), `web/src/player/Staged.tsx` and `staged.css` (timed start, chips, the card with a field, the clock), `web/src/voice/staged.ts` (staged speech), `src/staged.test.ts`.

Small edits: `src/presentation.ts`, `src/tour/show.ts`, `src/visuals/fill.ts`, `src/voice/view.ts` (two events, `typed` and `stagedStopped`), `src/ask/types.ts` (`Question.who`), `src/landing/static/questions.ts`, `backend.ts`, `changes.ts`, `src/landing/site.ts` (writes `staged.json`, the flag `--keep-recaps`), `src/landing/build.ts`, `web/src/player/Player.tsx`, `Captions.tsx`, `ReturnToShow.tsx`, `web/src/voice/MicButton.tsx`, `VoiceProvider.tsx`, `voice.css`, `web/src/ask/AskTab.tsx`, `web/src/voice/engine.ts` (21 lines, calls into the new module), tests `show.test.ts`, `view.test.ts`, `site.test.ts`; the fake app `landing/demos/support-inbox/static/{app.js,common.js,styles.css}` (the looks `amber` and `names`).

New show.json fields:
- Beat `viewer`, placed after the beat it cuts into: `{ "viewer", "who", "after", "typed", "chip", "wait", "goOn", "answer": [...] }`.
- Answer steps: `say`; page actions (`goto`, `click`, `fill`, `select`, `hover`, `press`) with `text`; `point` + `visual` + `within` + `text`; `change` + `understood`; `panel`; `progress` + `result`; `apply`; `wait`.
- On a say beat: `chips` and `field` (the heading of the "your turn" card).

## Voice

3,888 characters of 4,000 in the night (60 clips, by the voice cache): 3,370 for the first voiced A, of which 1,613 went to the agent's own lines for clicks on the table and the diagram; 518 after the review. Voicing B, C and D would cost 0, 15 and 183 new characters.

## Open

- B, C and D were not tested by a naive viewer. C is longer than 90 s.
- The diagrams stay at 1: the viewer knows boxes can be clicked from the words and from the show opening one, and does not click himself.
- "A few minutes later" and the change's status moving without "Review and send" still read as staged.
