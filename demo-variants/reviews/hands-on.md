# Hands-on review A: http://127.0.0.1:4872/

Viewport 1280x720, headless Chromium, no sound (the captions stand in for the narration). Times are wall-clock seconds after pressing **Watch demo**, unless marked as the player clock (`0:24 / 2:24`).

## Part 1: the blind viewing

### Pass 1a: touching nothing

What I saw, briefly:

- 0 s: a black screen with half-faded remains of the hero buttons (the landing scrolls away).
- 1–16 s: large typed text: "This is **recapp**. When an AI coding agent finishes a big job, it shows you what it built: by voice, on the real app. It's for founders, designers and developers who hand big jobs to Claude Code, and get back pages of text nobody reads." A small "Skip intro" sits bottom right.
- 17 s: the player fades in over the intro text; for about a second both are on screen at once, and "Skip intro" sits on top of the "Ask me" button. "Here's what it built: a support inbox for a coffee company." A chip says "Live app · click anything".
- 21–36 s: "This is the real app, running in your browser. Not a video. Click any ticket. Go on." A "YOUR TURN · Click any ticket in the inbox · Show me instead" card with a draining bar; the top row is ringed. Then 10 seconds of nothing but "Go on." on screen.
- 35 s: the show scrolls the inbox, and the purple ring now sits on the *second* visible row (#1041 "Wrong roast"), not on any ticket in particular. Its cursor then opens Priya's ticket (#1054). The "YOUR TURN" card is still showing on the ticket page at 38 s.
- 41–48 s: "Stop me any time, by voice or by typing. Ask why something works, ask me to show you something, or ask for a change." The mic button lights up.
- 48–56 s: "She was charged twice, and nobody has it. Give it to Maya: that's you. I assign it to Maya." The assignee dropdown changes to "Maya Ortiz (you)" and the app shows "Saved".
- 56–68 s: back to the inbox. "Look at the top row. Broken promises come first, with how long the customer has waited." Nothing on screen marks the top row.
- 68–90 s: "Now ask me something. Press the microphone, or type: why is this ticket on top?" A card with a text field, a "Send" button, a chip "Ask: 'Why is this ticket on top?'", and "or press the microphone below and say it". About 14 seconds of waiting. Then, at 83 s, the card still invites me while the voice answers its own question: "Here's the answer: it's overdue. Nadia's refund is urgent, and she has waited a day for a reply." Nothing on screen points at Nadia's row or the badge.
- 91–125 s: "When a picture says it better, I draw one." A dark diagram: boxes "Inbox page", "GET /api/tickets", "POST …/assignee", "data/inbox.json". One arrow label is cut to "ad" and overlaps a box. At 102 s the caption reads just "Diagrams", a cut-off of "Diagrams open, too". "YOUR TURN · Click the highlighted box to go inside", with a tooltip. Another 11-second wait, then "I'll open it." Inside: "Search and filter", "Count the tabs", "Work out overdue · never stored", "Sort · overdue first", plus badges "2 of 24" and "1 of 2". At 117–125 s the diagram zooms so far that its left side is cut off ("ET /api/tickets", "Search and filter" half off-screen).
- 126–147 s: back to the inbox. "Last thing. Tell me what you'd change in this inbox. Say it, or type it." A card with a field and a chip "Try: 'Make the overdue badge orange'". About 12 seconds of waiting, then "For example: make the overdue badge orange. I'd note it, and hand it to the agent that built this." Nothing visible happens to show it being noted.
- 147–150 s: "That's recapp." in big type, then the page scrolls to a lime screen: "You deserve better than a wall of text. Watch, explore, and refine what your AI builds. Install from GitHub". A "Replay" link floats in the black band above it.

The player clock reads 2:24 in total, and the last screen arrives about 150 s after the click. The console showed one 404 for a resource.

### Answers (pass 1a record only)

1. **After 10 seconds, what does it do?** When an AI that writes software finishes a job, recapp walks you through what it built, out loud, on the working app itself, instead of handing you a long text report.
2. **After 30 seconds, who is it for and what problem does it take away?** Founders, designers and developers who give big jobs to an AI coding tool (Claude Code). It takes away the pages of text report nobody reads, so you can see and check the result instead.
3. **Video or live app? At which second, and what told me?** Live. I was told at 21–24 s ("This is the real app, running in your browser. Not a video."), and the "Live app · click anything" chip had appeared at 17 s. Untouched, nothing *proved* it: a cursor clicking things looks just like a screencast. Only touching it in pass 1b proved it (see below).
4. **Can I talk or type to it? When did I know? What would happen?** Yes. I knew at 41 s ("Stop me any time, by voice or by typing"), and at 68 s the card with a text field and a microphone made it concrete. It would answer by voice. At 83 s it answers the suggested question itself, so I can guess what an answer looks like.
5. **Can I do anything with the diagrams?** Yes: click a box to go inside it. The "Boxes open · click one to go inside" chip at 91 s and the "Click the highlighted box" card at 102 s told me so. At 113 s the show opened it for me, so I saw what a click does. What the boxes *mean* ("GET /api/tickets", "POST …/assignee", "data/inbox.json") I did not understand.
6. **What happens when you ask for a change? Where does it go?** Only said in the conditional, at 144 s, six seconds before the end: "I'd note it, and hand it to the agent that built this." Untouched, I never saw a change being noted or a list of changes. So it goes back to the AI that built the app, but I take that on faith.
7. **What can you ask it? Three kinds.** Why something works ("why is this ticket on top?"); to show you something; a change ("make the overdue badge orange"). All three were named at 44 s.
8. **Where was I lost or bored?**
   - Bored: 26–36 s ("Go on." alone for 10 s), 70–83 s (14 s waiting on the question card), 102–113 s (11 s on the diagram card) and 129–141 s (12 s on the change card). Untouched, about 47 of the 150 seconds are an empty wait.
   - Lost: 0–1 s (a black screen with fragments of buttons); 17–18 s (the intro text and the player on top of each other); 35 s (the ring jumps to the wrong row); 83–90 s (the "your turn" card still invites me while the voice answers); 94–125 s (developer jargon in the diagram, a clipped arrow label, a cut-off zoom at 117 s); 144 s (the change is only described, never shown).
9. **How long, and what would I cut?** About 150 s to the last screen (2:24 on the player clock plus the outro). I would cut the waits on each "your turn" to about 5 s when nobody touches anything; drop the inner diagram step (117–125 s) or rename its boxes into plain words; and cut "Back to the inbox, / Look at the top row" into one line with the row actually marked. That would bring it to roughly 100 s.

### Scores (pass 1a)

| # | Question | Score | Why |
|---|---|---|---|
| 1 | What it does | 2 | Clear in one sentence by 6 s. |
| 2 | Who for, which problem | 2 | Said plainly by 15 s. |
| 3 | Video or live | 2 | Said at 21–24 s with a chip from 17 s; asserted, not proven, when untouched. |
| 4 | Talk or type | 2 | 41 s, made concrete at 68 s. |
| 5 | Diagrams | 2 | Chip at 91 s, card at 102 s, shown at 113 s. The *content* of the diagram was lost on me. |
| 6 | Asking for a change | 1 | Right, but only at 144 s, in the conditional, and never shown. |
| 7 | What can you ask | 2 | Three kinds named at 44 s. |
| | **Total** | **13 / 14** | |

### Pass 1b: doing what the show asks, when it asks

Same page from the start, still blind. I acted about two seconds after each request, as a viewer would.

| When | Request | Understood what to do? | What I did | Did the page react, and how |
|---|---|---|---|---|
| 21.6 s | Card "YOUR TURN · Click any ticket in the inbox", voice "Click any ticket. Go on." | Yes, clearly. | Clicked #1041 "Wrong roast", deliberately not the ringed row. | Yes, at once. The app opened ticket #1041 (the address shows `/tickets/1041`), a green "✓ YOU DID IT" chip appeared, the show paused, and the voice said "You opened that yourself. It's the real app, and it's yours to click any time. I'll take Priya's ticket from here." A "Back to the show at 0:24" button appeared. About 7 s later the show resumed by itself and moved to Priya's ticket, skipping its own "I'll open one for you". **This is the moment I believed it was live.** |
| 42 s | Voice "Give it to Maya: that's you." No card. | Half. It sounds like an instruction, but there is no "your turn" card, so I wasn't sure it was meant for me. | Set Assignee to "Maya Ortiz (you)". The app showed "Saved". | **No.** The show didn't notice. Next line: "I assign it to Maya." Its cursor then did the same thing again. It feels as if I was ignored. |
| 52 s | Voice "Look at the top row." | Yes (just look). | Looked. | Nothing marks the top row: no ring, no zoom. I had to guess which badge it meant. |
| 61 s | Card "YOUR TURN · Ask me why this ticket is on top", with a field, a Send button, a suggestion chip and the microphone. | Yes, clearly: three ways to do it. | Typed my own "why is this ticket on top?" and pressed Send. | Yes, at once. "✓ YOU ASKED 'why is this ticket on top?'", the show paused, and the voice said "Good question. Nadia's refund is overdue: it's urgent, we promise an answer within an hour, and she has waited a day. Broken promises go on top." It resumed by itself about 8 s later. The answer is better than the untouched one, but nothing on screen points at Nadia's row while it is given. While paused, the caption gets squeezed into a narrow column beside the "Back to the show" button. |
| 87.5 s | Card "YOUR TURN · Click the highlighted box to go inside", plus a tooltip "All the sorting happens here. Click to go inside". | Yes. | Clicked the highlighted "GET /api/tickets" box. | Yes, at once. "✓ YOU DID IT", the box zoomed open, and the voice said "That's it, you're inside. Four steps run here every time you open the inbox." Then it resumed. The tooltip "Click to go inside" stays on screen after I am already inside. |
| 118 s | Card "YOUR TURN · Tell me what you would change", with a field and a chip "Try: 'Make the overdue badge orange'". The card appears with "Last thing.", before the voice asks. | Yes. | Typed "make the overdue badge orange" and pressed Send. | Yes. "✓ NOTED AS A CHANGE", and a **Changes** panel slid in on the right: the change, a thumbnail of the inbox, "The change is waiting to be sent", and "Review and send 1 change". The voice said "Noted. It's on your list of changes, on the right. In your own project, it goes straight to the agent that built this, with the whole context." **But** the panel squeezes the caption into a column about 50 px wide, so this key line reads ". It's / on", "projec / t, it": broken mid-word and unreadable. |
| ~141 s | (end) | — | — | "That's recapp.", then the lime last screen at about 148 s. Touched or not, the show takes the same length. |

**Effect on the scores.** Acting on the requests would raise question 3 (proved by the reaction at 24 s) and question 6 (the change visibly lands in a list at 131 s, with where it goes said plainly) to 2 each. The interactive path is clearly the stronger one, but an investor who sits back and watches never sees it.

## Part 2: the real paths

Full length, untouched: **150.9 s** from **Watch demo** to the last screen (2:24 on the player clock, plus about 6 s of outro). Acting on every request doesn't change that much, because each answer replaces the show's own line.

### What works

- **Pause and play.** Both the button and Space work. The time holds while paused, and after a long pause, Play rewinds two seconds and says "Now, let's get back to the demo."
- **Seeking on the timeline.** A jump back to 0:17 and a jump forward to 1:48 both land coherently: the right screen, the right card and the right caption. Previous and next point jump to the starts of the chapters.
- **Clicking inside the app** while a card waits. The "Overdue" tab and a search for "refund" filtered the inbox to one ticket, and the app address followed (`?q=refund&overdue=1`). The show paused and waited. Clicking a ticket then gave "✓ YOU DID IT".
- **"Show me instead"** skips straight to the show doing it ("I'll open one for you: Priya's").
- **The chips.** "Ask: 'Why is this ticket on top?'" gives the full answer, "Back to the show" says "Okay, back to the demo." and moves on, and "Try: 'Make the overdue badge orange'" notes the change.
- **Adding a change by hand.** The change is listed with a thumbnail and its moment. "Review and send" opens an honest dialog: "This is a demo of recapp with no agents behind it, so nothing you send is carried out… On your own machine, Send hands each change to the local agent that has the context for it." After Send, the change is marked "Not carried out".
- **The microphone with none connected.** It shows "No microphone found. Connect one, then click the button again.", and the status reads "No microphone" in red.
- **Clicking a non-highlighted diagram box** shows a good plain explanation of that box. For example: "POST …/assignee: Saves the assignee chosen on the ticket page. Anyone who is not on the team is refused with a 400…"

### Defects

Times are wall seconds from **Watch demo** (player clock in brackets).

1. **The caption is crushed when the side panel is open.** At 131–137 s [2:18] I sent a change, and the Changes panel slid in. The caption column shrinks to about 50 px and breaks words: ". It's / on", "projec / t, it". The most important line of the show ("it goes straight to the agent that built this, with the whole context") is unreadable. The same happens with the panel open at any time (0:39: "Stop / me"). Screenshot: `hands-on/p2-136-change.jpg`.
2. **Clicking the wrong diagram box leaves the show silently stuck.** At 1:41 the card says "Click the highlighted box". Clicking "data/inbox.json" or "POST …/assignee" instead pauses the show ("Idle", ▶). The countdown bar freezes, the caption stops mid-sentence ("Click the box"), and there is **no "Back to the show" button**. It stayed like that for over two minutes. A click on empty diagram space (top right, at 1:50) does the same. Screenshot: `hands-on/r-19-click_NON_highlighted_POST_assignee.jpg`.
3. **Replay plays the show off-screen.** On the last screen, pressing **Replay** restarts the show (playing at 0:04, the narration running), but the page stays on the lime "You deserve better than a wall of text" screen. The only change is "Replay" turning into "Skip intro". You would hear the show and not see it. Screenshot: `hands-on/s-after-replay.jpg`.
4. **The free question fails in red.** "Why did you store the tickets in a JSON file and not a database?" in the Ask panel gives "Failed" and "The answer failed. Questions cannot be answered on this page right now." That was expected tonight, but the viewer gets no next step (for example "try one of the suggested questions" or "back to the show"). Screenshot: `hands-on/r-07-free_question_9s.jpg`.
5. **Stale "your turn" cards.** At 35–38 s, "Click any ticket in the inbox" stays up after the show has already opened Priya's ticket (also at 0:38 in the review dialog screenshot). At 83–90 s the question card, with its input still open, keeps inviting while the voice gives the answer. At 141–147 s the same happens with the change card. The label switches to "OR WATCH ME DO IT", but the card doesn't change. Screenshot: `hands-on/p1-084.jpg`.
6. **The ring lands on the wrong row.** At 35 s the inbox scrolls, and the purple ring stays at the same screen position, so it now frames #1041 "Wrong roast" while the show opens #1054. Screenshot: `hands-on/p1-036.jpg`.
7. **"Give it to Maya: that's you."** (48–52 s) sounds like a request, but no card comes. If you do it, the show ignores you ("I assign it to Maya.") and its cursor does it again. Screenshot: `hands-on/p2-047-assign-maya.jpg`.
8. **Explanations point at nothing.** "Look at the top row" (60 s) and both answers to "why is this ticket on top" (83–90 s untouched, and when asked) never mark Nadia's row or the "Overdue · waiting 1 day" badge.
9. **Diagram polish.** At 94–100 s an arrow label is clipped to "ad" and overlaps the GET box (`hands-on/p1-096.jpg`). At 106 s, inside the box, the tooltip "Click to go inside" is still showing (`hands-on/p3-box-106.2.jpg`). At 117–125 s the zoom cuts off the left side ("ET /api/tickets", "Search and filter" half off-screen; `hands-on/p1-120.jpg`). At 102 s the caption shows only "Diagrams".
10. **The intro-to-player crossfade.** At 17–18 s the intro text and the player are both on screen, and "Skip intro" sits over "Ask me" (`hands-on/p1-018.jpg`). At 0–1 s there is a black screen with fragments of the hero buttons.
11. **The caption jumps when paused.** Whenever "Back to the show at m:ss" appears, the caption moves right and wraps into two short lines, for example "Press the microphone, / or type: why is this".
12. **The review dialog shows an internal address.** "with the product at http://127.0.0.1:37955/tickets/1054" means nothing to a viewer. After Send, "Not carried out: this demo has no agents…" is printed twice (`hands-on/s-review.jpg`).
13. **Keyboard shortcuts need a click first.** Before you click into the player, Shift+→ does nothing (three presses at 25 s had no effect). Once the player has focus, Space and Shift+→ work.
14. **A failed resource on page load.** The console shows one 404 on every load, plus a 503 for the free question (expected).

## Part 3: verdict

### Three things that work and must be kept

1. **The "your turn" moments with an instant, personal reply.** "✓ YOU DID IT", then "You opened that yourself. It's the real app, and it's yours to click any time." The show pauses, then resumes on its own. This is what turns "not a video" from a claim into a fact.
2. **The first 16 seconds.** One sentence on what it does, one on who it's for and what pain it removes. Questions 1 and 2 both scored 2.
3. **The change flow.** "✓ NOTED AS A CHANGE", the Changes list with a picture and the moment, and the honest review dialog that says where it would go on your own machine.

### Five changes that would raise the scores most

1. **Show the change landing even when nobody types (138–147 s).** Today, untouched, the voice says "For example: make the overdue badge orange. I'd note it, and hand it to the agent that built this." and nothing happens. Instead, the show should type the example into the card itself, press Send, and show the same "✓ NOTED AS A CHANGE" and the Changes panel sliding in, then say "In your own project, this goes straight to the agent that built it." That would raise question 6 from 1 to 2 for the passive viewer.
2. **Cut every untouched wait to about 5 s** (26–36 s, 70–83 s, 102–113 s, 129–141 s; about 47 s of dead air in a 150 s show). The show would drop to about 105 s, with no lost content.
3. **Never let the side panel crush the caption** (131–137 s and any time the panel is open). Keep the caption full width above the timeline (or put it at the top of the panel), so "Noted. It's on your list of changes, on the right…" reads as one line, not "projec / t, it".
4. **Make the diagram readable for a non-developer and impossible to get stuck in (91–125 s).** Rename the boxes to plain words ("Inbox page" → "Ticket list loads", "GET /api/tickets" → "Sorting and counting", "POST …/assignee" → "Saving who owns a ticket", "data/inbox.json" → "Saved tickets"). Fix the clipped "ad" arrow label, keep the 117 s zoom inside the frame, and remove the stale tooltip. After a click on any non-highlighted box, show "Back to the show" (or resume after the explanation) instead of freezing silently.
5. **Point while explaining, and clear stale cues.** At 60–66 s ("Look at the top row") and at 83–90 s (the answer), ring Nadia's row and pulse the "Overdue · waiting 1 day" badge. Make the ring follow the row when the list scrolls (35 s). Hide the "your turn" card the moment the show starts doing the task itself (35 s, 83 s, 141 s). Either give "Give it to Maya" a card, or say "I'll give it to Maya" so it isn't read as a request.

### One sentence

**Yes:** within 15 seconds the investor knows what recapp does and for whom, and anyone who answers the first "Click any ticket" sees at once that it is a live app that listens. But someone who only watches is *told*, not shown, that it's live and that changes reach the agent, and the diagram minute is lost on a non-developer.
