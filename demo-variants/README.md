# Demo variants: night of 2026-11-29

Six branches that explore how the demo on the landing page should explain RECAPP to a person who knows nothing about coding agents. On 2026-11-29 the final candidate, `demo/best-of`, was merged into `main` (commit eeb77be) and is what recapp.space shows; the other five branches are not merged. This folder is the index, the branches hold the code.

## Why

An investor close to the hackathon jury watched the landing demo and understood nothing. He thought it was a video, did not see that the app in the frame was live, that the microphone was for him, that diagrams open, or who the product is for. Five builders each took one way to fix that, changing only the demo (the player and the show it plays), never the first or the last screen of the landing. Independent reviewers then watched each result blind, in the role of that investor. A sixth builder merged the five branches and made one show from the parts that worked.

## Where to look first

`demo/best-of` is the final candidate. It holds all five branches merged into one player, its own show, and a pitch stage.

| Branch | What it is | Default recap | Blind score |
|---|---|---|---|
| `demo/best-of` | The combined show, and the pitch stage `9ed82f19` | `5f1be3a6` | 14/14 watching; acting 10/14 before its fixes, 13/14 in its own test after |
| `demo/chat-to-recap` | The intro is a chat with Claude Code: the request, a wall of text, `/recapp` typed | `d2612931` | 13/14 |
| `demo/hands-on` | The show hands the viewer a turn, waits, and reacts to what they did | `6861e210` | 13/14 |
| `demo/founder-report` | A report in outcomes for people who do not code; a choice of role | `cd434c07` | 13/14 |
| `demo/ask-recapp` | Prepared answers about RECAPP as chips; a stage for the pitch | `668a5798` | 12/14 |
| `demo/talk-to-it` | A staged viewer, Maya, interrupts with five kinds of requests | `f264b99c` | 11/14 before its fixes, 13/14 in its own test after |

The score is from the blind test in `REVIEW.md`: seven questions, two points each, answered by a viewer who was given only the URL. Each branch has up to four variants in one build, opened as `/?demo=<id>`; all of them, with their ids, are in `variants.json` and in each report.

## Recommendation

Show the jury the combined show of `demo/best-of`. A viewer who only watches understood everything, and a viewer who acts has their own click, question field and change accepted. At the pitch itself, put the pitch stage on the projector (`/?demo=9ed82f19`): it opens straight on "Ask me anything about recapp." with prepared answers about what it is, who it is for, the money, why now and who else does this. Before either goes in front of the jury, test the microphone with a real voice (see Open).

The combined show, in order: the chat with Claude Code and its wall of text, `/recapp`; a one-frame report (asked, got, still open); the live app at 0:27 with a turn, "Click any ticket"; Maya, a recorded viewer, asks aloud and the microphone is handed to the viewer with a field and two example questions; a change turn that takes the viewer's own words into the Changes list, or plays Maya's change and turns the labels amber when nobody types; a diagram with a turn to open a box; a stop with seven questions, prepared answers and Finish. It runs 2:48 for a viewer who touches nothing.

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

- Free questions on the deployed landing go through the `ask` function. After the merge both recaps of the build were tested on recapp.space with a typed question each: the model answered in about 2 s (45 and 41 words, a little over the forty the rules ask for). A typed change outside the change turn, and the spoken path through `transcribe`, were not tested.
- The voice path was checked only with a fake microphone.
- The merge into `main` took Ivan's three commits of that morning (no thinking lines, short answers); all 1186 tests pass on the merged commit. The paths were not walked again after the merge, and the real product outside the landing was not walked with the new player.
- The assistant's rule about prices differs from the earlier `main`: "say only what the documents say" instead of "say nothing about prices", which the prepared answer "What does it cost?" needs. To be confirmed by the team.
- Key words can match a viewer's free question to a near prepared answer that is not what they asked; a paraphrase can also miss ("Which part did nobody test?" was not matched to "What was never tested?").
- The app's frame is blank white for a second or two at the start of some prepared answers.
- The independent acting pass was not repeated after the fix round; the 13/14 is the builder's own viewer, and the orchestrator walked the click, the typed change and Finish by hand.
- Four ways to show a change remain in the merged code (`card`, `change`, `note`, the staged change); the final show uses one.
- Variants B to D of most branches play on a draft voice (a placeholder sound): read their captions.
