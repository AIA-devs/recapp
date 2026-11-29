# Demo variants: night of 2026-11-29

Six branches that explore how the demo on the landing page should explain RECAPP to a person who knows nothing about coding agents. Nothing here is merged into `main`: this folder is the index, the branches hold the code.

## Why

An investor close to the hackathon jury watched the landing demo and understood nothing. He thought it was a video, did not see that the app in the frame was live, that the microphone was for him, that diagrams open, or who the product is for. Five builders each took one way to fix that, changing only the demo (the player and the show it plays), never the first or the last screen of the landing. Independent reviewers then watched each result blind, in the role of that investor. A sixth builder merged the five branches and made one show from the parts that worked.

## Where to look first

`demo/best-of` is the final candidate. It holds all five branches merged into one player, its own show, and a pitch stage.

| Branch | What it is | Default recap | Blind score |
|---|---|---|---|
| `demo/best-of` | The combined show, and the pitch stage `7b3c1bc4` | `b3618249` | 14/14 watching, 10/14 acting (being fixed, see Open) |
| `demo/chat-to-recap` | The intro is a chat with Claude Code: the request, a wall of text, `/recapp` typed | `d2612931` | 13/14 |
| `demo/hands-on` | The show hands the viewer a turn, waits, and reacts to what they did | `6861e210` | 13/14 |
| `demo/founder-report` | A report in outcomes for people who do not code; a choice of role | `cd434c07` | 13/14 |
| `demo/ask-recapp` | Prepared answers about RECAPP as chips; a stage for the pitch | `668a5798` | 12/14 |
| `demo/talk-to-it` | A staged viewer, Maya, interrupts with five kinds of requests | `f264b99c` | 11/14 before its fixes, 13/14 in its own test after |

The score is from the blind test in `REVIEW.md`: seven questions, two points each, answered by a viewer who was given only the URL. Each branch has up to four variants in one build, opened as `/?demo=<id>`; all of them, with their ids, are in `variants.json` and in each report.

## What the night showed

1. A viewer believes the app is live only after their own click. In every review of a show that only said "this is the real app, not a video", the viewer wrote that they took it on trust: a cursor that moves alone reads as a screen recording. The first appearance of the app must hand the viewer a turn.
2. The show has to wait for that click. A window of 2 to 5 seconds was missed by people; 8 seconds with a card, a ring on the target and a button "Show me instead" worked. A viewer who does nothing must still see the same result, done by the show.
3. The chat with Claude Code is the fastest way to say what the product is. With the wall of text scrolling and `/recapp` typed, viewers named the product correctly within 10 seconds.
4. A second voice that asks questions teaches the viewer that they can ask, but only when the microphone is handed over right after her first question, in words and on screen. Left to the end, viewers took her for a character of the script.
5. What the viewer is invited to do must work for them. The combined show lost four points when the reviewer typed the very request the staged viewer made a few seconds later and was refused.
6. Words: the narrator is recapp, the builder is Claude Code ("the agent that built it"). "I'm the agent that did the work" confused viewers. Outcomes first, no "endpoint", "curl" or "server".
7. Where a change goes must be shown, not said: the change lands in the real Changes list, goes to Claude Code, and its result appears on the app.
8. A question must never dead-end: prepared answers as buttons, and a failed free question points at them.
9. The diagram is the hardest part of every show. One sentence, one opened box, plain words.
10. The first screen of the landing says nothing about the product ("This was supposed to be a landing page, but…"). Two reviewers asked for one line about the product before Watch demo. This was outside the limits of the night.

## Files here

- `BRIEF.md`: the task every builder got: the reason, the limits, the setup, the blind test.
- `REVIEW.md`: the instructions of the independent reviewers.
- `reports/<branch>.md`: each builder's own report: the variants with their ids, what changed in the player, the new `show.json` fields, the files touched, what is not done.
- `reviews/<branch>.md`: the independent reviews, with the viewer's own words and the defects found.
- `variants.json`: every variant with its id, length, voice and score.

## How to run a branch

```
git fetch origin && git checkout demo/best-of
npm install && npm run build
node dist/landing/preview.js --port 4876 --host 0.0.0.0
```

The built landing is committed on each branch (`landing/demo`, `landing/product`), so the preview needs no keys. Open `/` for the default show and `/?demo=<id>` for another variant. Typed and spoken questions need the `ask` function with an Anthropic key, as on the deployed landing; without it prepared questions answer and a free question says it cannot be answered. Rebuilding a show needs a tour home with the ElevenLabs key; each report names its build commands.

## New `show.json` fields, by origin

All are kept working on `demo/best-of`.

- chat-to-recap: an intro of kind `chat` (look `terminal` or `web`), `tag` on a point, beats `hold`, `ask`, `card`, `wait`.
- hands-on: `turn` on a say beat (`expect` page, open, ask or change; `hint`, `wait`, `reacts`, `skip`, `mark`, `auto`), `mark` on any beat, `hands` at the top level.
- talk-to-it: a `viewer` beat with a scripted `answer` (page actions, `point`, `change`, `apply`), `chips` and `field` on a say beat.
- founder-report: beats `chip`, `question` with `asker`, `change`; `roles` on the intro; `links` and `prepared` on a point.
- ask-recapp: points with `ask`, `also`, `then`; beats `chips`, `asked`, `note`; the knowledge file about RECAPP itself, `landing/demos/support-inbox/recapp.md`; `--also` in the landing build for several recaps in one build.

## Open

- `demo/best-of`: the acting viewer's own typed question and typed change were refused on the preview where the staged viewer's were accepted. A fix round is running; this file is updated when it lands.
- Free questions and typed changes on the deployed landing go through the `ask` function. Nobody could test that path in the night: the machine had no Anthropic key.
- The voice path was checked only with a fake microphone.
- Four ways to show a change remain in the merged code (`card`, `change`, `note`, the staged change); the final show uses one.
- Variants B to D of most branches play on a draft voice (a placeholder sound): read their captions.
