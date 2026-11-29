# Best of: builder's report (04:40 UTC, branch demo/best-of at 2c8f30f, port 4876)

The final candidate is built, voiced and pushed; all 1186 tests pass. The naive viewer scores below (13/14 passive, 12/14 acting) were taken on the draft voice before the last fixes and were not run again after them.

## Addresses

- The show, default page: `http://claude-box:4876/` (recap `b3618249`), unit `recapp-demo-best-of`.
- The pitch stage with the real voice: `http://claude-box:4876/?demo=7b3c1bc4`.
- The five directions' shows on the same player: `?demo=d2612931` (chat), `6861e210` (hands-on), `f264b99c` (talk-to-it), `cd434c07` (founder), `668a5798` (ask-recapp).
- Build: `landing/demos/best-of/build.sh real` (the script itself was not run on this tree; the same commands were run by hand).

## Length

With the real voice and nothing touched: the app comes on at second 26, the viewer's first turn at 30; the stop "Your turn" at 2:22; after 20 s of silence "That's recapp." at 2:45 and the last screen of the landing at 2:50. Empty waiting: 14 s (8 + 6), not counting the stop at the end. Measured before the last build, which added the voiced line "What was never tested?".

## The script

1. The chat with Claude Code, web look, 12 s: "You asked an AI coder for three features." "It wrote back three pages. Nobody reads that." "So you type slash recapp, and it shows you the work instead, live." (heard at 7 to 11 s).
2. The report as one frame (table "You asked / You got / Still open", `focus` on the third row): "I'm recapp. I read everything Claude Code did, and now I show it to you." "The report, for founders, designers and developers: three requests done, one case never tested."
3. The live app, tag "Live app · click anything": "Here's what it built: a support inbox for a coffee company." Turn: "This is the real app, running in your browser. Not a video. Click any ticket. Go on." A card, a ring on the row, 8 s. After a click: "You opened that yourself. It's the real app, and it's yours to click any time." Otherwise: "I'll open one for you: Priya's." and "And back to the inbox." Then "Stop me any time, by voice or by typing. Ask why something works, ask me to show you something, or ask for a change." and "Listen to Maya, a founder." Maya, by voice: "What happens if I search for refund?" The search runs on the app: "Three tickets. The tabs count them: two open, one solved." The hand-over: "You can do what Maya just did: tap the microphone, or type.", with a field and an arrow to the microphone.
4. The change: "Late replies are marked in red. Want something changed? Say so." (rings on the labels). Maya: "Hmm, red feels alarming. Can that label be amber?" "Sure, I'll write that down." The real Changes list opens with the card. "It goes to Claude Code, the agent that built this, with the whole context. A few minutes later:" Working, then Done, the labels turn amber. "Done. Look: amber."
5. The diagram in plain words, tag "Boxes open · click one to go inside": "When a picture says it better, I draw one." "Here's what happens behind the screen when you open the inbox." "All the sorting happens in this one box." (`focus`). Turn: "Diagrams open, too. Click the box to go inside." 6 s. After a click: "That's it, you're inside. Four steps run here every time you open the inbox." Otherwise: "I'll open it. Inside, four steps run every time you open the inbox." (`open`). "This one checks the clock every time, so a late reply can't hide." (`camera`).
6. The stop: "That was one recap, of one job. Yours will show your own app." "Your turn: pick a question, or just ask." The show stands. Six chips, the field, the lit microphone and Finish. Chips: What was never tested? (answered on the app) · Is this a video? · How does it work? · Who is it for? · What does it cost? · How do I get it? Three more prepared answers are recognised when typed. "That's recapp." and the last screen come only on Finish or after 20 s of silence.

## Naive viewers (draft voice, before the last fixes)

| | Passive | Acting |
|---|---|---|
| Total | 13/14 | 12/14 |
| Is the app live | 2 | 2 |
| Lost | question 7: 1 | questions 4 and 5: 1 each |

The passive viewer (answered in Russian), in translation: 1. "When the AI programmer has finished, this thing shows and voices what it really did instead of three pages of text report." 2. "For founders, designers and developers who order work from an AI coder. It removes the report nobody reads: you see what is done and what was not checked." 3. "A live app, I knew at 35 to 38 s… I did not click myself: I take it on trust."

The acting viewer: 1. "it turns the long text an AI programmer writes after a job into a live, narrated show of what was actually built." 2. "it's for founders, designers and developers (said at 21 s). It saves you reading a 'wall of text' and tells you what is done and what was never tested." 3. "Live app… I believed it at 41, when the ticket I clicked opened and the page said 'You opened that yourself.'"

Fixed after those runs: a free question that cannot be answered is refused aloud and the show goes on by itself after a few seconds, and the card with Finish comes back at the end (question 4); the kinds of questions are named before Maya and the chip about the work comes first (question 7); 20 s of silence at the end instead of 45; "three requests done" instead of "two". Question 5 for the acting viewer (the diagram comes late) was left.

## The merge

All five branches are merged in their final state, and each direction's show builds and plays to the end. One implementation was kept where they overlapped:
- The "Live app" tag and the diagram tag: one render in the top bar; the text comes from `tag`, `chip` or `hands.signs`.
- A question asked for the viewer: labelled "People ask" or a name (Maya), never "You".
- One "Type a question" button in the player bar.
- Chips: the mechanism of ask-recapp; prepared questions of both kinds show in the Ask panel and under a failed question.
- `chips: true` are the chips of ask-recapp, `chips: [...]` those of talk-to-it (inside `offers`).
- `--also` takes `<home>[:id][=knowledge]`; the functions answer for every recap of the build.
- Turns: `turn` (hands-on) inside the show, `wait` (chat-to-recap) for the stop at the end; styles in `turns.css` and `wait.css`.

Not unified: four ways to mark a change remain in the code (`card`, `change`, `note` and the staged change); the final show uses one, the staged change with the real Changes list. The `question`/`asker` bubble of founder-report is still its own component.

## Fixes in the base player

- Back to the show: the app returns to the show's moment when the viewer had moved between pages (the "touched" flag was lost on a page change).
- Replay from the last screen: the page scrolls to the player (checked with the space key and with an answer started from the last screen; a mouse click on Replay was not checked).
- The last screen lands exactly, with no strip of the player (1440 instead of 1342 in a 720 window).
- Watch demo: the player's position is held for 8 s after the press; 12 loads of 12 exact. The jump itself could not be reproduced and its cause was not found.
- Keys work right after Watch demo.
- Next point does not start a standing show.
- A failed free question points at the prepared ones.
- Texts for the jury: the page path instead of 127.0.0.1 in the send dialog; a "Demo only" mark instead of a repeated "Not carried out"; the address bar in the frame is hidden.
- A pause in the intro shows "Paused · click to go on"; the chat intro pauses on a click.
- The stop for questions holds until Finish.

## Voice

The ElevenLabs counter rose from 15,433 to 16,527: 1,094 credits, about 2,200 characters of new speech of 6,000 (the show, the pitch stage, service lines). Maya's lines and all lines of the other branches came from their caches.

## Not done

- The voice path was checked only with a fake microphone.
- Free questions get an honest refusal on the preview (no Anthropic key).
- A change typed by the viewer does not reach the Changes list and gets the same refusal.
- Small things: cut neighbouring boxes at the edges of a zoomed diagram; the show's cursor rests on the heading "Inbox"; the hint "Click to go inside" stays after the viewer's click.
- A local branch `t3/fix-landing-scroll-focus` remains; its commit is in `demo/best-of`.

## After the independent review (05:35 UTC, head 46da81e)

The review gave 14 of 14 to a viewer who only watches and 10 of 14 to one who does what the show asks: his own typed question and typed change were refused where the staged viewer's were accepted. The fixes are in a new default recap, `5f1be3a6`; the earlier cut stays at `?demo=b3618249`. The pitch stage is now `?demo=9ed82f19` and opens straight on the stage, with no Watch demo press. The builder's third acting viewer gave 13 of 14 with "is it live" at 2. The orchestrator then walked the acting path in a browser: a click on a ticket got "You opened that yourself."; a change typed in the viewer's own words got "Noted as a change", landed in the real Changes list with a thumbnail and "Review and send 1 change"; Finish ended exactly on the last screen. A question typed as a paraphrase ("Which part did nobody test?") was not matched to "What was never tested?" and got the short refusal, with the example questions on screen.

Length untouched, real voice: the app at second 27, the first turn at 30, the stop at 2:31, "That's recapp." at 2:44, the last screen at 2:48. Waits: 8 + 5 + 6 s, and 12 s at the end.

What changed in the script:
- The report line matches the table: "The report, for founders, designers and developers. Three requests: two done, one with a case never tested."
- Maya is marked on screen: "Maya is a recorded viewer, here as an example". The controls of a real interruption are hidden for her; the statuses read "Maya asks" and "Answering Maya".
- The hand-over card has a field and two examples: "What was never tested?", "Show me only the urgent tickets".
- The change is a turn: "Want something changed? Say it, or type it.", with a field and the hint "Make the overdue label amber". When the viewer writes: "Noted, in your own words. It waits on your list of changes: when you send the list, it goes to Claude Code, the agent that built this.", and Maya is skipped. Otherwise: "Maya has one." and her amber change as before.
- The stop at the end: seven chips, the field, the microphone, Finish with a countdown of 12 s.

How each case behaves:
- A change at the change turn: taken without the model, typed or spoken, written into the real Changes list in the viewer's words, with a recorded reaction. The same on the deployed landing.
- A free question outside a turn: a prepared answer is looked for first (the exact wording or a key word); otherwise the question goes to the `ask` function as before, which answers on the deployed landing with its key.
- The function cannot be reached: one spoken line, "I can't answer that one on this demo page. Pick one of the questions on screen.", and the show goes on from the same place; at the end the card with Finish comes back.
- A free change outside the turn: goes to `ask` as before; without a key it gets the same line.

Also done: a click on a step inside an opened box shows a card "Ask about it, or go on" with Back to the show, and the show goes on after 15 s; Next and Previous point land on the start of a point with the stage following, and the length no longer changes; the strip of questions and the "Your turn" card are not shown together; the status during a turn reads "Your turn"; after any answer at the end the card with Finish and a fresh countdown comes back; "How do I get it?" ends on the last screen with its Install button; questions are matched to prepared answers by key words; the pitch stage has a field to type, every answer returns to the questions, and "How do I get it?" stays on the stage. Three prepared answers were added: the late tickets, the tickets with no owner, "What is Claude Code?".

Not done:
- The app's frame is blank white for a second or two at the start of some answers.
- Key words can swap the viewer's question for a near prepared one: "Who decides when a ticket counts as late?" got the answer about late tickets under "You asked: Show me the late tickets". "How long does it take to set this up on my own project?" got the refusal although "How do I get it?" was next to it.
- A question asked on pause should leave the show paused: the code is written, not checked in a run.
- The pressed mark on a chip was added but not seen in the builder's run.
- One viewer reported that after a refusal at the end the countdown did not come back until he pressed Finish.
- The full test run (1186 pass) was before the last two commits; after them only the touched suites were run.

Voice in this round: about 360 characters; in the night for this branch about 2,550 of 6,000.

## Last change (06:00 UTC, head e013821)

The orchestrator found that on the stage with questions (the pitch stage and any end screen with chips) the microphone and the label "ASK RECAPP" sat on the heading in a window 720 px high. The stage now lays the heading above the questions as one centred column (`web/src/player/answers.css`); the player bundle was rebuilt with `landing/demos/hands-on/web.sh`. Checked at 1280x720 and 1920x1080, and the main show still plays. The tests were not run again for this style-only change.
