# Review A: chat-to-recap (http://127.0.0.1:4871/)

Seconds below are wall-clock seconds from the click on Watch demo. The player's own clock runs about 2 s behind (my 30 s = player 0:28).

## Part 1: the blind viewing

Record: captions every second, a screenshot every 3 s, 1280x720, nothing touched. The show ran 1:51 on the player's clock; "That's recapp." filled the screen at 113 s, and at 117 s the page scrolled itself to the last screen ("You deserve better than a wall of text. Install from GitHub").

What I saw, in short: hero "Let recapp speak for itself" → 0–13 s a dark terminal window "Claude Code" with a typed request about a support inbox, a list of file edits, then pages of report text scrolling ("It wrote back three pages. Nobody reads that."), then `/recapp` typed and a "Preparing your recap" bar → 14–33 s a table "Your requests: You asked / What came back / Status" filling in Done, Done, Partly done, with notes "Not tested: the exact time limit" and "Never opened in a browser" → 34–80 s a support inbox app ("Hollow Oak Support") with a "Live app · pause and click anything" badge; a "You" bubble asks "What happens if I search for refund?", the app searches, opens Priya's ticket, assigns it to Maya; a "You" bubble types "Put Assignee above Status. It matters more to us."; a green toast "Change sent to Claude Code" → 81–99 s a box-and-arrow diagram of "how the server does it", one box opens to show four steps inside → 99–111 s the ticket page again, a joke ("Can you make me a coffee too?" / "I wish… the coffee is on you"), "Your turn: click around, open a box, or ask me anything" → 113 s "That's recapp."

**1. After the first 10 seconds: what does this product do?**
When you have an AI write software for you, recapp replaces the long text report the AI writes at the end with a live, narrated tour of what was actually built.

**2. After 30 seconds: who is it for, and what problem does it take away?**
For whoever asks an AI coder to build features and has to sign off on the result, including someone who doesn't read code. It takes away reading three pages of report to find out what was done, what is only half done, and what nobody checked: the table told me in five seconds that two things are done, one is partly done, and the app was never opened in a browser.

**3. Is the app on screen a video or a live app? At which second did you know, and what told you?**
A live app. I knew at 34 s, because the narrator said so ("the real app, running live in this page, not a video") and a badge said "Live app · pause and click anything". I was told, not shown: in my untouched pass the mouse pointer moving by itself made it look exactly like a screen recording. The address in the top right changing to `/?q=refund` and `/tickets/1054` was the only on-screen hint, and I would not have noticed it on my own.

**4. Can you talk or type to it? At which second did you know? What would happen if you did?**
Yes. At 37 s a "Type a question" button and a microphone button appeared, and at 42 s the narration said "Or stop me and ask, by voice or by typing." At 46 s the show gave an example: the question appears in a "You" bubble, the narrator answers and does it in the app (it typed "refund" into the search and the list dropped to three tickets). So if I asked, it would answer by showing me in the app.

**5. Can you do anything with the diagrams? How do you know?**
You can click a box to open it and see what is inside. A badge said "Diagram · click any box to open it" (81 s), the show opened the "Ticket list" box itself at 87 s, and the narration said "Every box opens like that. Pause me and click one yourself." What the diagram was about (server requests, tab counts, overdue worked out per request) meant nothing to me.

**6. What happens when you ask for a change? Where does it go?**
It goes back to the AI coder that built the app: "That's a change, so I hand it to the agent that built it, with this screen attached", with a green toast "Change sent to Claude Code. Ticket page: put Assignee above Status." (75–78 s). The show never came back to say whether the change was made.

**7. What can you ask it? Name three different kinds of things.**
"What happens if I…" questions that it answers by doing them in the app (search for refund); change requests (put Assignee above Status); and off-topic things it politely declines (the coffee). Asking "how does it work inside" probably brings up a diagram, but the show didn't do that by question; the narrator said "When a picture says it better, I draw one." No list or menu ever showed me the range.

**8. Where were you lost or bored?**
- 16–20 s: "I'm the agent that did the work, now showing it". Then who wrote the report at 5 s? At 75 s it says it hands changes "to the agent that built it", so it is not the agent that did the work after all. I lost track of who is talking: Claude Code, recapp, or a second AI.
- 34–70 s: a long stretch inside a support inbox. For a while I was watching a ticketing product (searching, assigning) and had to remind myself that the product being pitched is the narrator, not Hollow Oak.
- 81–99 s: the diagram. "Every click on the page asks the server for the ticket list", "count the tabs, every filter but its own", "Urgent 1 h · High 4 h · Normal 1 day". Bored and lost; this is engineering, not a buyer's view. At 96 s it panned so the box was cut off on the left ("cket list").
- 102–111 s: the same static ticket page for ten seconds under the coffee joke.

**9. How long was it, and what would you cut?**
1:51 of show plus about 6 s of page around it: about 117 s from click to the last screen. I would cut the diagram's inside view (87–96 s), keeping one sentence about the diagram, and shorten the assignment step (60–69 s). The coffee joke is charming but costs 10 s on a static screen.

### Scores

| Question | Score | Why |
|---|---|---|
| 1. What it does | 2 | Clear by 11 s: wall of text in, "shows you the work instead, live" out. |
| 2. Who / problem | 2 | Problem clear by 27 s from the Done / Partly done / never tested table; "no code reading needed" names the reader. |
| 3. Video or live | 2 | Said at 34 s with a badge; told rather than proven, but unambiguous. |
| 4. Talk or type | 2 | Buttons at 37 s, said at 42 s, example at 46 s. |
| 5. Diagrams | 2 | Badge and a demonstrated open at 81–87 s, invitation at 96 s. |
| 6. Changes | 2 | 75 s, with a toast that names where it went; outcome never shown. |
| 7. What to ask | 1 | Only two real kinds shown (do-it-in-the-app and change); the third is a joke; no list of possibilities. |

Total: 13 / 14.

## Part 2: the real paths

Measured length: the player says 1:51. From the click on Watch demo: about 2 s of scroll into the player, the show to 1:51 (113 s on my clock, "That's recapp."), and the page moves itself to the last screen at about 117 s. The end-of-show handoff works every time (seen three times).

What works:
- Pause and play (button and Space) stop and resume voice, captions and the clock cleanly.
- Seeking on the timeline lands on the clicked moment, and the app in the frame is rebuilt to match when you seek (search results at 0:57, Priya's ticket at 1:04, fresh unassigned data after a replay). Previous point / Next point jump by chapter.
- At 0:37 ("Click any ticket, and the show waits for you") clicking "Wrong roast in my box" opens the real ticket, the show pauses within a second, the caption stays, and a clear purple "Back to the show at 0:39" button appears in the transport bar.
- A free typed question pauses the show and fails cleanly: the panel shows "Failed" and "The answer failed. Questions cannot be answered on this page right now." with a "Back to the show at 1:10" button. Back to the show replays the beat from 1:07.
- The microphone without a device: "No microphone was found. Connect a microphone, then try again. The text panels work as they are." plus a Try again button. Clear.
- Clicking a diagram box (Save the owner, Tickets file) highlights it, opens a short description card, pauses the show, and the narrator says "You picked Save the owner. What do you want to know about it?"
- Changes tab, "Add a change by hand": the change is listed as "Noted" with a thumbnail; "Review and send" shows an honest dialog ("This is a demo of recapp with no agents behind it, so nothing you send is carried out…"), and after Send the item reads "Not carried out: this demo has no agents."

Defects, worst first:
1. **The app doesn't come back after "Back to the show" (0:33–0:54).** I clicked "Discount code WELCOME15" at 0:38, then "Back to the show". The show jumped back to 0:33 and played "Here's your inbox", "Click any ticket…", "What happens if I search for refund?", "I search for refund.", "Three tickets…", all over the ticket page I had opened, with the narrator's pointer moving over nothing. The inbox with the search came back only at 0:54. Same with "Wrong roast" (resumed at 0:37 while still on /tickets/1041; "I search for refund" played at 0:51 over the ticket page). This breaks the one moment the show invites you to touch it.
2. **The show's own change never reaches the Changes list (1:13–1:18).** The toast says "Change sent to Claude Code · Ticket page: put Assignee above Status." Open the Changes tab right after: "Nothing is waiting to be sent." and "Nothing in the project changes until you review this list and send it." Toast and panel contradict each other in the most important claim of the show.
3. **"Your turn" has no turn (1:48–1:51).** "Your turn: click around, open a box, or ask me anything" appears with the "Type a question" button, and about 3 s later the show ends: "That's recapp." fills the frame and the page scrolls away to the last screen. My click on "Type a question" at that moment hit a button that had already been removed. The invitation is impossible to take.
4. **"Type a question" doesn't pause or focus (0:37).** It opens the side panel, but the show keeps talking and the cursor is not in the field: what I typed straight after went nowhere. The panel itself says "The show pauses while you ask". The pause comes only after you click into the field and type.
5. **A diagram question with no way to answer (1:36).** After clicking a box the narrator asks "What do you want to know about it?", but there's no field on screen, no "Type a question" button (hidden while paused) and no "Back to the show" button, unlike the app pause. About 4 s later the caption quietly goes back to "Pause me and click one yourself." The viewer is left on a paused diagram with only the small play button.
6. **Replay on the last screen plays off-screen.** The last screen is 622 px tall in a 720 px window, so the bottom 98 px of the player (its "Replay" link, later its transport bar) peek in above it. Clicking that Replay restarts the show from 0:00 with voice, but the page stays at the bottom: you hear the show while seeing the yellow "You deserve better" screen with a strip of controls on top.
7. **Overlaps.**
   - The "Live app · pause and click anything" badge sits on the app's sixth row and hides "#1054" of Priya's ticket, the ticket the show then opens (0:34–1:00).
   - The "Change sent to Claude Code" toast spills out of the app frame and covers the app's user name "Maya Ortiz" (1:16).
   - While you're paused, the scripted "You: Put Assignee above Status. It matters more to us." bubble stays on screen next to your own failed question, so it looks like your question.
   - In the diagram a chip is stuck under the "Inbox page" box, leaving a stray purple "s" at its right edge (1:36).
   - At 1:33 the zoom pans the "Ticket list" box half off-screen ("cket list").
8. **Pointer and words don't match (0:58).** "Here's Priya's ticket" plays while the pointer rests on Nadia Petrova's row. Small, but it is the "show, don't tell" moment.
9. **Developer noise shown to viewers.** The Send dialog shows "with the product at http://127.0.0.1:44545/tickets/1054"; diagram cards say "refused with a 400; an unknown ticket gets a 404" and "npm run reset puts it back"; the top-right corner shows raw paths "/?q=refund", "/tickets/1054".
10. **Next point resumes playback** when the show was paused; Previous point keeps it paused. Inconsistent, minor.

## Part 3: verdict

Three things to keep:
- The first 30 seconds: the wall of terminal text, "Nobody reads that", `/recapp`, then a three-row table that fills in "Done, Done, Partly done" with "Not tested: the exact time limit" and "Never opened in a browser". It explains the product and the problem faster than any sentence.
- The real app with "Click any ticket, and the show waits for you" and the purple "Back to the show at 0:39" button: the pause on click is instant and obvious.
- The honest failure states: the failed question, the missing microphone and "Not carried out: this demo has no agents" are clear and never leave a spinner.

The five changes that would raise the scores most:
1. **0:39 "Back to the show": put the app back where the show left it before the narration resumes.** Today the narrator says "I search for refund" and "Three tickets" over the ticket I opened, for up to 20 s. Restore the inbox (or replay from the beat start with the app reset) the moment Back is pressed.
2. **1:48 "Your turn": let the show stop and wait there** with the "Type a question" field open and focused and one or two example questions as buttons ("What wasn't tested?", "Show me the overdue filter"). Move "That's recapp." and the scroll to the last screen to a click on "Finish" or an idle timeout of 20 s or more, not 3 s. That also lifts question 7: today a viewer sees only two kinds of question.
3. **1:16 "Change sent to Claude Code": make the toast and the Changes tab agree.** Either the scripted change appears in the Changes list as "Sent at 1:13", or the toast says "Added to your changes" and the narration shows it being reviewed and sent. Then show the result in one line ("Claude Code moved Assignee above Status"), so question 6 gets an ending.
4. **0:16 and 1:15: settle who is talking.** "I'm the agent that did the work" and "I hand it to the agent that built it" contradict each other. Say, for example, "I'm recapp. I read everything Claude Code did, and I'm showing it to you", and keep "Claude Code" as the builder everywhere.
5. **1:21–1:37: cut the diagram to one sentence and one click,** in buyer words ("Every overdue mark is worked out fresh, so it can't go stale"). Drop "count the tabs, every filter but its own" and the "Urgent 1 h · High 4 h…" card. When a box is clicked (1:36), show the question field and a "Back to the show" button like the app pause does. That saves about 10 s and removes the stretch where I was lost.

Would this page make the investor understand the product? Yes: by 30 seconds the wall of text versus the honest Done / Partly done table tells me what recapp does and why I'd want it, and the live app proves the claim. What would lose them is the second half, where the "Your turn" promise and the "change sent" claim don't hold up when touched.
