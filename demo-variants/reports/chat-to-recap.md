# Chat to recap: builder's report (03:25 UTC, branch demo/chat-to-recap at d8dfa33, port 4871)

All fixes of the independent review are in variant A and carried to B, C and D. Full test suite passes (1155 of 1155). The fixes were not scored again by a fresh naive viewer; the independent 13/14 was measured before them.

## Review fixes

1. "Your turn" at the end really stops: the show pauses, opens the question field with the cursor in it, and shows a card with three examples: "What was never tested?", "Show me the overdue tickets", and the change "Make the overdue badges orange". It goes to the outro only on Finish or after 25 s with nothing done; any click or key stops that count. The change example lands in the Changes tab.
2. "Type a question" pauses the show, opens the panel and focuses the field.
3. The scripted change appears in the Changes list ("Noted… waiting to be sent"); the card says "Added to your changes for Claude Code" and ends with "Next: Claude Code makes it, and your next recap shows you the result."
4. The narrator is recapp: "I'm recapp. I read everything Claude Code did, and now I show it to you." Claude Code is the builder everywhere, including the /recapp menu text, the table line and knowledge.md.
5. The diagram is one sentence ("Every overdue mark is worked out fresh each time, so it can't go stale"), one opened box and one zoom. A clicked box opens the question field and shows Back to the show.
6. The Live app chip moved into the top bar; the raw address is hidden in the landing frame; the change card moved to the bottom right; the scripted "You" bubble shows only while the show plays; diagram and table texts no longer mention 400/404, npm run reset or curl; the Send dialog shows `/tickets/1054` instead of a local address.
7. Showing that it is live: right after the inbox appears the show stops: "Click any ticket and see for yourself. I'll wait." A compact card "Your turn: click any ticket" with a Continue button and an 8 s countdown. A click hands over the app, and Back to the show goes on past the wait.

Left for the base fix: the stale app after Back to the show, Replay off screen, Next point resuming a paused show.

## Variants

| Variant | URL | Length | What it tries | Voice |
|---|---|---|---|---|
| A, terminal | default page, `?demo=d2612931` | 1:44, plus up to 33 s of waits | The Claude Code chat drawn as a terminal; the wall of text turns into the recap | real |
| B, web look | `?demo=c2ffbd25` | 1:44, plus waits | The same show drawn like a chat at claude.ai/code | real, all lines from A's recordings |
| C, viewer starts | `?demo=7b742bbb` | 2:00 | The viewer presses Run /recapp at about 6 s; the show really waits there | draft |
| D, short cut | `?demo=faa4b184` | 1:58 | An opening of about 10 s: "three pages, or three minutes with me" | draft |

Own naive viewer rounds on A: about 9, 10, 11, 11 of 14; the independent review gave 13.

Openings test of B, C and D (first 45 seconds, questions 1 to 3, one viewer): B about 2, 2, 1 ("the request is a readable plain-English chat bubble"; it showed "live" earliest); C about 1, 1, 1 (slowest; the button felt fake, since fixed); D about 1, 2, 1 (the line starts with a dangling "Or", and "me" is never explained).

## The builder's recommendation

B for the jury: it has all of A's fixes and lines, is fully voiced, its readable chat bubble made the product clearest in the openings test, and much of the audience works in claude.ai/code rather than a terminal. A is the safe fallback.

## New show.json fields

- Point: `chat`, an intro of kind chat (look, agent, project, request, work lines, worked time, answer, command, menu hint, preparing line); `tag`, a chip in the top bar.
- Beat: `chat`, the part of the chat it plays (ask, answer, invite or recapp); `hold`, extra milliseconds after the line.
- Beat: `ask`, an unspoken question of the viewer marked "You".
- Beat: `card`, a change added to the Changes list.
- Beat: `wait`, the show stops; it takes `ms`, `hint`, `button`, `ask` and `examples` (each with an optional `change`).

## Files

New modules: `src/player/chat.ts`, `src/player/wait.ts` (both with tests), `web/src/player/ChatIntro.tsx`, `chat.css`, `web/src/player/StageNotes.tsx`, `stage-notes.css`, `web/src/player/Turns.tsx`, `turns.css`.
Small edits: `Player.tsx` (about 40 lines), `src/presentation.ts` (types, `hold` in the beat length), `src/tour/show.ts` (parsing, with tests), `src/visuals/fill.ts`, `src/pipeline/script.ts`, `src/pipeline/narration.ts` (skips "You" lines), `src/player/intro.ts` (3 lines), `src/landing/static/changes.ts` (page path instead of the local address), `Captions.tsx` (the "You" mark), `MicButton.tsx` (Type a question), `theme.css` (a few tokens), `docs/REFERENCE.md`.
Content: `landing/demos/support-inbox/chat/*.json`, `knowledge.md`, the built landing. `app.css` untouched.

Note for the merge: this branch has its own `web/src/player/Turns.tsx` and `turns.css` and a `wait` beat, while hands-on has `TurnLayer.tsx`, `turns.css` and a `turn` on a say beat. They solve the same thing.

## Voice

3,456 new characters by the build logs (2,808 for the first voiced A, 41 for the shorter first line, 607 for the fixes); about 1,600 of the 2,808 went to click lines for the "Your requests" table.

## Open

- The ask function of this landing is built for A; questions asked in B, C or D are answered from A's show.
- `voice/answer` and `ask/routes` timing tests failed once each under load and pass on rerun.
