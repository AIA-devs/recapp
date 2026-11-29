# Hands on: builder's report (03:20 UTC, branch demo/hands-on at 37643f1, port 4872)

## Variants

| | URL | Length with no action | What it tests | Own naive viewer |
|---|---|---|---|---|
| A | `?demo=6861e210` (default page) | 2:25, real voice | The show waits 8 to 10 s: a "Your turn" card, a ring on the target, a timer bar. It reacts with a recorded line to what the viewer did and skips "I'll do it"; with no action it does it itself. | 12/14 |
| B | `?demo=6abd0795` | 2:10, draft voice | Invite and go on after 2 s, no card, only the standing signs | 13/14 |
| C | `?demo=24378184` | 2:10, draft voice | B plus a checklist "Try it yourself" of four items that tick off, each with a line | 13/14 |
| D | `?demo=3ca4a612` | 2:21, draft voice | A show of about 90 s, then a free "Your turn" stage of 45 s: hints, a field, "I'm done" | 12/14 |

No zero in any variant. The first run of A on the old script gave about 11/14; after it the app comes on at about second 18 instead of 47, the table with curl is gone, and a late click still counts. In all variants the viewer does not see at once how to type or talk (question 4 scores 1). The second lost point: question 5 in D (a click on the diagram outside a turn "broke" for the viewer) and question 7 in A (the viewer saw only two kinds of questions).

The viewers' sentences, variant A:
1. "It's a tool where an AI that writes software for you walks you through what it built, out loud, on the working app, instead of handing you a long written report."
2. "It's for founders, designers and developers who get an AI to build software for them. It takes away the pages of report nobody reads, so you see and hear what you got."
3. "It's a live app, not a video. It told me so at 22 to 25 seconds, and when I clicked a ticket myself it opened the one I picked."

Variant B, question 3: "It's a live app, not a video: I clicked a ticket at 29 seconds, that exact ticket opened, and the narrator said 'You opened that yourself.'" Variant C: "…told so at 23 to 27 seconds, but I only believed it at about 29 seconds, when I clicked a ticket I chose…"

## The builder's recommendation

A for the jury:
- It is the only variant where a question has a field right in the card. In B the viewer did not find where to type.
- A passive viewer still sees everything in 2:25.
- The high scores of B and C exist only because the scripted viewer answered in 1 to 4 seconds. All four viewers said a person would miss a window of 2 to 5 seconds.
- The checklist of C covers the top right of the app.
- In the free stage of D a passive viewer watched an empty timer bar for 50 seconds.

For the common show: the `turn` beats of A.

## Player changes

New files: `src/turns.ts` (parsing and checking of `turn` and `hands`, `turnTexts`, `questionMatches`), `src/player/turns.ts` (turn windows, where to go on), `src/player/turns.test.ts`, `web/src/player/TurnLayer.tsx` (card, ring, signs, checklist, reactions), `web/src/player/turnHub.ts`, `web/src/player/turns.css` (`app.css` untouched).

Small edits (2 to 31 lines): `src/presentation.ts`, `src/tour/show.ts`, `src/visuals/fill.ts`, `src/pipeline/script.ts`, `src/voice/own.ts`, `src/voice/routes.ts`, `src/landing/site.ts`, `src/landing/static/backend.ts`, `src/landing/static/questions.ts`, `web/src/player/Player.tsx`, `ReturnToShow.tsx`, `Visual.tsx`, `web/src/live/LiveStage.tsx`, `web/src/ask/ConversationProvider.tsx`, `web/src/voice/engine.ts`, `guide.ts`, `MicButton.tsx`. Full list: `git diff origin/main --stat -- src web`.

New show.json fields:
- `turn` on a `say` beat: `expect` (`page`, `open`, `ask` or `change`), `hint`, `wait` (ms), `reacts` (the recorded reaction), `skip` (how many "I'll do it" beats to skip), `place` (for a click on the app), `node` (for a diagram node), `question`, `match` (words by which the viewer's own question gets the recorded answer), `change`, `mark` (css of the element for the ring), `free`, `quiet`.
- `hands` at the top level: `signs` ("Live app · click anything", "Boxes open", the "Ask me" button by the microphone), `checklist`, `tried` (lines for checklist items), `offline` (an honest line when the demo page cannot answer).

How a turn behaves:
- A click, an opened node, a question (typed, a chip or by voice) and a change are recognised without the model.
- A late click counts until the show has done the action itself.
- While the reaction is spoken the frame already catches up with the show, so the narration does not run over the viewer's ticket.
- A change opens the Changes tab with the viewer's words.
- A question not about the suggested one goes to the agent; when the page cannot reach it, an honest line is spoken and the show goes on.
- The voice path was checked with a fake microphone in Chromium, not with a real one.

Build scripts: `landing/demos/hands-on/make.py` (generates `a` to `d.json`), `build.sh` (all variants into one landing; A is built last so the ask functions serve it), `web.sh` (rebuilds only the player).

## Voice

Only A: 1,434 characters of narration, 476 of four reactions, 156 of the offline line: 2,066 of 4,000. The account counter rose by 410.

## Open

- Tests: 1145 of 1146 in the last full run; `dist/ask/routes.test.js` passes alone.
- The ask and transcribe functions are built for one recap; in production a free question in B, C or D gets the offline line.
- Product behaviour left alone: a click on the app or a diagram outside a turn pauses the show; after "Back to the show" the narration is a couple of seconds ahead of the frame.
- Technical labels in the diagram (GET /api/tickets and the like) remain; changing them means re-recording about 40 "You picked…" lines.
- Viewers called the intro on the black screen "a wall of text"; the chat intro probably replaces it.
- In 2 of 6 loads the page jumped past the player after "Watch demo". This is landing code outside the stage and was not touched.
- The last two changes (matching a question against the suggested one, the offline line) were made after the viewer runs and not tested by a naive viewer again.

## After the independent review (03:35 UTC, head 8b9103e)

All eight points fixed in `demo/hands-on`, each pushed on its own; A is now 2:14 with no action (was 2:24). Checked with Playwright on the built A, not by a naive viewer again.

1. A click on another node or on empty space of the diagram during a turn no longer stops the show: the pause lifts by itself and the countdown goes on.
2. Passive change: a turn has the flag `auto`. When the viewer stays silent the show types "Make the overdue badge orange" into the card and sends it; then everything is as for a viewer: "✓ Noted as a change", the Changes panel opens, the reaction is spoken, then "That's recapp."
3. The card and the ring disappear the moment the show starts doing the action itself; a late click still counts. The ring is recomputed every frame and follows a scrolled row.
4. The first turn waits 8 s, the others 6 s.
5. With the panel open the player bar gives the caption room: below 980 px the label by the microphone and the point's title go; below 860 px "Back to the show" keeps only its icon. The caption at "Noted…" is about 390 px instead of 50.
6. "She was charged twice, and nobody has it. I'll give it to Maya: that's you."
7. Rings on Nadia's row and its overdue badge during "Look at the top row", "Broken promises…", the question turn and its answer. Any beat can take `mark`.
8. The label "Ask me" appears only after the intro has faded. Not touched: the black first second with fragments of buttons, which is the landing scrolling past the hero while the player's veil waits for the start message; it lives in `landing/app.js`, the same place as the jump past the player. The simplest fix: send `recapp:play` before the scroll, not after.

New fields: `turn.auto` (the turn types and sends its own `question`), `mark` on any beat (css selectors separated by commas, each match gets a ring). Shared files: one line in `Player.tsx`, a couple of lines each in `src/tour/show.ts`, `src/visuals/fill.ts`, `src/presentation.ts`.

Voice for the whole night of this direction: 1,891 characters of real speech (the earlier figure of 2,066 counted cached lines).

Tests under load average 29: 1140 of 1147; six files pass when run alone; "all tries of one ask share one time limit" (`src/agents`, untouched) fails under load because a fake process with a 500 ms limit cannot start in time.
