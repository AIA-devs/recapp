# Lanes: a team board with a work-in-progress limit

An agent (Claude Code, Opus) built this app in one thread from four messages: three requests and one fix. The recap the visitor watches is a recap of that thread. The app is real and runs on this page: plain HTML, CSS and JavaScript, no backend, no build step, nothing saved.

## The four messages, verbatim

1. Make a simple board for my team: To do, Doing, Done, and we drag cards between columns. A card is a task plus whoever's on it, and we need to be able to add new ones. There are six of us, so put in realistic cards, I don't want it to look empty when I show it around. It's a demo for now: no backend, no accounts, just static files I can drop on Vercel. Half the team lives on their phones, so moving a card has to work there too. Make it look like a real product, not a tutorial.
2. Nobody should have more than 3 things in Doing at once.
3. If someone tries to drag a fourth card into Doing, stop it and tell them why. And make the column look full, so it's obvious before they even try. And yes, give someone three in Doing so I can actually see it.
4. One thing: it should always open on the demo board. Don't keep changes after a reload. I'll be showing this to a lot of people and everyone should start from the same cards.

The "And yes" in message 3 answers the agent's own offer at the end of its second reply: it had pointed out that nobody in the demo data had more than one card in Doing, so the limit would never show, and offered to give someone three.

Message 4 is a fix. Until then the agent had, on its own, saved the board in the browser (localStorage), so a reload brought back earlier changes. After message 4 it removed saving entirely.

## What was built

The app is called Lanes. The board is "Sprint 24", "Product team · Nov 23 – Dec 4". The agent chose these names; they were not asked for.

### Message 1: the board

- Three columns: To do, Doing, Done. Each header shows the number of cards in it. Done cards are greyed and get a green check.
- A card shows the task, a key like PRD-118, and the person on it (first name and an initials avatar). A card can be unassigned ("Nobody" in the picker, "Unassigned" on the card).
- Adding: the "New card" button in the top bar, the "+" in each column header, or "Add card" at the bottom of each column. A window opens with Task (required, up to 200 characters), Assignee (six people or Nobody) and Status (To do, Doing, Done). "Create card" puts the new card at the top of the chosen column with the next key (the first new card is PRD-128). Enter in the Task field saves; Shift+Enter makes a new line. An empty task shows "Give the task a name." and is not saved.
- Clicking a card (or Enter or Space on a focused card) opens the same window to edit it: change the text, the person or the status, or Delete. A deleted card can be brought back with Undo in the message at the bottom for 5 seconds.
- Dragging with a mouse starts after the pointer moves 4 px. A dashed slot shows where the card will land, and the column under the pointer is highlighted. Near the edge of the board or of a column the view scrolls by itself. Escape cancels a drag. After a move a message says, for example, "PRD-124 moved to Doing".
- On touch screens a drag starts after pressing and holding a card for about 0.2 seconds (220 ms). Moving the finger more than 8 px before that counts as a swipe, which scrolls. On narrow screens (760 px and less) the columns sit in a row you swipe through, and the card window slides up from the bottom. A card's status can also be changed by tapping it and choosing a column.
- Six people, each with a role and a colour: Maya Chen (Product designer), Daniel Okafor (Backend engineer), Sofia Rossi (Content & lifecycle), Liam Novak (Mobile engineer), Priya Raman (Product manager), Jonas Weber (Platform engineer). Their avatars are in the top bar.
- The footer shows "15 cards · 4 done" (it updates) and a "Reset demo data" link, which asks for confirmation and puts back the original cards without reloading.

### Message 2: at most 3 in Doing per person

- The agent read "Nobody should have more than 3 things in Doing" as a limit per person, not per column. The Doing column as a whole can hold any number of cards; one person can have at most 3 of them.
- The limit is the constant `DOING_LIMIT = 3` at the top of `app.js`.
- The header of Doing says "Max 3 per person".
- It is checked on both ways of moving a card: dragging, and the card window (changing the status, changing the person, or creating a new card in Doing).

### Message 3: stop the fourth card, say why, look full

- Under the Doing header there is a row of chips, one for each person who has at least one card in Doing, with their count: "1/3", "2/3". A person at the limit gets a red chip: "Jonas · Full". People with nothing in Doing get no chip.
- Dragging: the moment you pick up a card whose person already has 3 cards in Doing, a red banner with a lock appears at the top of Doing ("Jonas already has 3 cards in Doing. Finish one first.") and Doing turns red. Over Doing the drop slot turns red and repeats the reason. If you drop it there anyway, the card slides back where it was and the same message pops up at the bottom ("Jonas already has 3 cards in Doing. Finish one first."). Nothing changes.
- Card window: choosing Doing for a person who already has 3 there shows "Jonas already has 3 cards in Doing. Finish one first or pick someone else." under Status at once, and Save (or Create card) does nothing until the status or the person is changed.
- Demo data: Jonas has three cards in Doing, so the limit is visible from the start. His fourth card, PRD-125, waits in To do for anyone to try.

### Message 4: always open on the demo board

- Nothing is saved anywhere. The board lives in the page's memory only: every load or reload, in any browser, starts from the same 15 demo cards. Moves, new cards and edits last until the page is reloaded.
- The "Reset demo data" link was kept: it resets without a reload, for example between viewers.

## The key logic, precisely

`app.js`:

- `doingCount(personId, excludeId)` counts the cards in Doing assigned to that person, leaving out the card being moved.
- `overDoingLimit(cardId, assignee, col)` decides whether a move is refused. It returns false (allowed) when the target column is not Doing, when the card has no person, or when the card is already in Doing with the same person (reordering inside Doing). Otherwise it refuses when `doingCount(assignee, cardId) >= 3`.
- So: a person with 0, 1 or 2 cards in Doing can take one more. A person with 3 cannot take a fourth. Moving a card out of Doing (to To do or Done) is always allowed and frees a place at once: the chip drops back, for example from "Jonas · Full" to "2/3", and the person can then take another card, such as PRD-125. Reassigning a card that is already in Doing to someone who is full is refused too. Unassigned cards never count and are never refused.
- The drag check runs when the drag starts (`startDrag`), so the banner shows before the card reaches Doing; the drop is refused in `finishDrag`. The window check is `checkLimit`, run on every change of person or status and again on Save.

## The demo data at the start

- To do (5): PRD-118 Write the onboarding email sequence for trial users (Sofia); PRD-121 Add CSV export to the Reports page (Daniel); PRD-124 Audit colour contrast on the Settings screens (Maya); PRD-125 Set up alerts for failed payment webhooks (Jonas); PRD-127 Draft the Q1 roadmap for Thursday's review (Priya).
- Doing (6): PRD-109 Redesign the pricing page for annual plans (Maya); PRD-112 Move auth sessions to the new token service (Jonas); PRD-115 Push notifications not arriving on Android 14 (Liam); PRD-110 Rotate production database credentials before the audit (Jonas); PRD-116 Interview five customers who churned in October (Priya); PRD-113 Upgrade the CI runners to Node 22 (Jonas).
- Done (4): PRD-101 Ship dark mode in the mobile app (Liam); PRD-103 Move staging to the new Postgres cluster (Daniel); PRD-104 Update help-centre articles for the new billing flow (Sofia); PRD-107 Fix timezone bug in the weekly digest email (Daniel).
- Doing per person at the start: Maya 1 of 3, Liam 1 of 3, Priya 1 of 3, Jonas 3 of 3 (Full), Daniel 0, Sofia 0.

## What the show does on the board

1. Creates "Fix the invoice PDF for EU customers" for Daniel in To do (it becomes PRD-128).
2. Opens Maya's PRD-124, chooses Doing, saves: allowed, Maya goes from 1/3 to 2/3.
3. Opens Jonas's PRD-125, chooses Doing: the reason appears under Status and Save does nothing.

The show cannot drag: its recorded steps are clicks. Dragging is there for the visitor to try.

## The brief's statuses

The recap's brief splits the four messages into 11 items: 3 done, 8 not verified. The reason for every "not verified" is the same: in the agent's session every command needed an approval nobody gave, so it could not open the page, run a server, run a browser or even check the JavaScript syntax. It checked its work only by reading the code.

| Item | Message | Status | How it was checked |
| --- | --- | --- | --- |
| Board with To do, Doing, Done, cards dragged between columns | 1 | not verified | Not run in a browser; code read only. |
| A card is a task plus the person on it, and new cards can be added | 1 | not verified | Not run; code read only. |
| Realistic cards for a team of six | 1 | not verified | Seed data read in app.js; never seen on screen. |
| Static files only, no backend or accounts, ready for Vercel | 1 | done | The project folder was read: index.html, styles.css, app.js and a README, no dependencies. Nothing was deployed. |
| Moving a card works on phones | 1 | not verified | Not tested on any phone or emulator. The riskiest part. |
| Looks like a real product, not a tutorial | 1 | not verified | Nobody looked at it in a browser in the session. |
| Nobody has more than 3 cards in Doing | 2 | not verified | Not run; code read only. |
| A fourth card dragged into Doing is stopped, with the reason | 3 | not verified | Not run; code read only. |
| Doing looks full before anyone tries | 3 | not verified | Not run; code read only. |
| Someone has three cards in Doing in the demo data | 3 | done | Seed data read in app.js. |
| Always open on the demo board, keep nothing after a reload | 4 | done | A code search found nothing that touches localStorage or saves. Not run in a browser. |

What was run later, outside the agent's session: when this recap was prepared, the board was opened in a real desktop browser (Chromium, 1280 by 800), and the three steps above (adding a card, Maya's card going into Doing, Jonas's fourth refused in the card window) ran as described. A mouse drag of PRD-125 into Doing was also tried there: the card went back and the message appeared; a drag of PRD-124 went through; after a reload the board was back to 15 cards. No phone or touch drag has been tried by anyone.

## Decided without the person

- The name Lanes, "Sprint 24 · Product team · Nov 23 – Dec 4", invented people with roles and PRD-numbered tasks: to make it look like a real product, as asked.
- Press-and-hold (about 0.2 s) to start a drag on touch screens: without it, scrolling a column on a phone would keep picking up cards by accident.
- Cards assigned to Nobody are not counted toward the limit: the limit is per person, and an unassigned card belongs to nobody.
- Someone already at 3 can still reorder their cards within Doing: reordering adds no work in progress.
- The limit is enforced in the card window too, not only when dragging: otherwise the window would be an easy way around it.
- Jonas Weber is the one with three cards in Doing: it had to be someone, and his platform tasks read naturally as parallel work.
- Cards can be deleted, with Undo. Not asked for; added to make the board feel complete.
- The "Reset demo data" link was kept after message 4, although a reload already resets: it resets between viewers without reloading, asks for confirmation first, and can be removed.
- Before message 4, the agent had saved the board in each browser's localStorage on its own; message 4 asked for the opposite, and saving was removed.

## Known limits and risks

- Nothing was run in the agent's session: no browser, phone or syntax check.
- Touch dragging on real iOS and Android is the least certain part.
- The styles use newer CSS (`:has()`, `color-mix()`), so older browsers may draw parts of it wrongly.
- Nothing is shared between people: there is no backend, and each browser has its own temporary copy of the board.
- Every change disappears on reload. That is what message 4 asked for, but it may surprise people.
- The limit is fixed at 3 for everyone; it can only be changed in the code (`DOING_LIMIT`). There is no per-person limit, no limit on To do or Done, and no limit on the Doing column as a whole.
- Nothing was committed to git, and nothing was deployed by the agent.

## Source files

- `landing/demos/wip-board/app/index.html`: the page, the card window (a `<dialog>`) and the message area.
- `landing/demos/wip-board/app/styles.css`: the look, the phone layout (760 px and less), the red states for the limit.
- `landing/demos/wip-board/app/app.js`: everything else: people, demo data, rendering, dragging, the card window and the limit (`DOING_LIMIT`, `doingCount`, `overDoingLimit`, `checkLimit`, `startDrag`, `finishDrag`).
