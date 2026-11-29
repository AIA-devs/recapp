# Hollow Oak Support: Maya's report on three changes

Maya Ortiz runs customer support at Hollow Oak Coffee, a small coffee roaster that sells beans by subscription. She is not a developer: she cannot read code and cannot run the inbox on her laptop. She asked Claude Code, in the web interface, for three changes to the support inbox her team uses, and Claude Code answered each with pages of text. She then typed /recapp as her next message, and the show on this page is the recap she got: the founder's cut, a report in the words of her business, with the real app shown live. The company, its team, its customers and its tickets are invented for this demo; the work on the inbox is a real Claude Code thread (model Sonnet), the app is the one it left, and every step in the show ran in a real browser.

recapp is for anyone who hands work to a coding agent and gets a lot back. A founder like Maya gets a report: what she asked for, what she got, what is not finished and what needs her decision, and she can correct it by talking. A designer sees the result: the screens and their states. A developer can go inside: how it works, file by file. This show is Maya's cut, so it speaks in outcomes. When a visitor asks how it works inside, answer as you would a developer, with the details below.

The browser steps in the show were recorded from the real app as the thread left it: a small Node server and plain HTML, CSS and JavaScript, no dependencies, no build step. On this page the app also runs live in the frame of the show, in the visitor's own browser with data of its own that starts from the seed; there is no agent behind the show.

## How to answer on this page

- The visitor is most likely not a developer. Answer in plain words about customers, the team and money first; give technical details (the server, the API, the files) only when asked how it works inside.
- When the visitor wants to see something, show it on the live app with act_on_page rather than only describing it: for example open the late tickets, search for a customer, or open a ticket.
- When the visitor asks for a change, such as pausing the clock at night and on weekends, or different answer times, note it in their list of changes and say that, in their own project, it would go to the agent that built this.

## The three messages, as Maya sent them

1. Hi! I run support at Hollow Oak Coffee, and I don't code, so please keep it simple for me. Our inbox has twenty-something tickets and it grows every week, and I scroll forever to find one. I want to find any ticket by typing anything I remember: the customer's name or email, the subject, or a word they wrote. Let me see open, waiting and solved tickets separately, with how many are in each, and only the urgent ones when I need to. If I send a teammate a link, they should see exactly what I'm looking at. If nothing matches, tell me and let me clear it. Please check it really works before you tell me it's done.
2. Thank you, that's much better. Next: nobody knows whose ticket is whose, so some get answered twice and some never. Let us give each ticket to someone on the team or leave it with nobody, show in the list who has each one, and give me quick views of my tickets and of tickets nobody has, with counts. Only people on the team can get a ticket. Tickets someone already answered should start with whoever answered last.
3. Last one. We promise customers an answer within an hour for urgent tickets, four hours for high, a day for normal and two days for low. Right now nobody notices when we break that promise. Show me which tickets are late and how long the customer has been waiting, put them at the top, and let me see only the late ones with a count. Once we reply, the mark should go away by itself.

## How the thread worked

- The agent checked its work by starting the app (`npm start`) on its own port and calling it with curl, and stopped the server before ending each turn. It had no browser, so no page was ever opened in the thread: everything was checked through the server's API.
- Some commands needed an approval that nobody gave: a scripted edit, curl addresses with `&` in quotes, a command with `-o`, and a direct test of the overdue limits with made-up tickets. The agent then edited with its file tools and retried curl with plain unquoted addresses, so some combinations were not run.
- It added no libraries and committed nothing. All three changes are uncommitted in the working tree, and it put the data back to the seed at the end of each turn.

## The inbox before the thread

- A list of 24 tickets with the columns Ticket (number, subject, last message), Customer, Status, Priority and Updated, under a line such as "24 tickets · 11 open".
- The list was sorted by latest activity, newest first, with no owners and no clock. Nadia Petrova's refund for a broken grinder (#1038), waiting since her last message 40 hours earlier, was 19th of 24, below the first screen; Priya Raman's double charge (#1054) was first only because it was the newest, and would sink as new tickets came in.
- A ticket page with the conversation, a reply box ("Send reply") and a Status dropdown. Replying to an open ticket makes it pending; this was there before.
- The tickets and the team are kept in `data/inbox.json`, created from `seed.json` on first start with the times moved so that the seed's moment is now. `npm run reset` puts the inbox back to the seed. Node 20 or newer, no dependencies.

## What was built

### Message 1: search and filters

- A search box, "Search subject, customer or conversation", and a priority dropdown next to it: All priorities, Urgent, High, Normal, Low.
- Status tabs above the list: All, Open, Pending, Solved, each with a count.
- Search covers the subject, the customer's name and email, and every message in the conversation. Case does not matter. Several words are combined with AND: every word must appear somewhere in the ticket, so "refund grinder" narrows the results.
- The filtering is on the server: `GET /api/tickets` takes `q`, `status` and `priority` and returns the tickets with the counts. A status or priority that does not exist gets a 400, for example "Status must be one of: open, pending, solved".
- The counts follow the search and the priority, but not the status tab itself, so each tab shows how many tickets it would list. Searching "refund" gives 3 tickets: 2 open, 0 pending, 1 solved.
- The address keeps the filters as `?q=…&status=…&priority=…`. The page restores them on load and on back and forward. Typing in the search box waits 200 ms, then searches and replaces the history entry; changing a tab or the priority adds a history entry. A bad value in a shared link falls back to "all" on the page. A slow, older answer cannot overwrite a newer one.
- When nothing matches, the list says "No tickets match these filters." with a Clear filters button, which resets every filter.
- The line under the title became "N tickets", or "N tickets found" while filtering; it no longer says how many are open, because the Open tab shows that.

### Message 2: assigning tickets

- On the ticket page, under Status in Details, an Assignee dropdown: Unassigned, Maya Ortiz (you), Sam Patel, Lena Fischer, Jordan Brooks. A change saves at once and "Saved" appears for a moment.
- The server saves it: `POST /api/tickets/<id>/assignee` with a team member's id, or null to unassign. Anyone not on the team, such as "mallory", "customer" or a number, is refused with a 400, "Assign the ticket to someone on the team". An unknown ticket gets a 404, "There is no such ticket".
- In the inbox a new Owner column shows the owner's initials in a coloured circle, with the full name on hover, and "—" for an unassigned ticket. The column is hidden on screens narrower than 900 px, like the Customer and Updated columns.
- A new row of tabs above the status tabs: All tickets, Mine, Unassigned, each with a count, kept in the address as `?view=mine` or `?view=unassigned` (any other view is a 400). Mine means tickets assigned to Maya Ortiz, the current user in the seed; there is no login. The view counts follow the search, the priority and the status; the status counts follow the view.
- Starting owners: a ticket starts with the last team member who replied in it; a ticket only the customer has written in starts unassigned. `npm run reset` restores this. A data file saved before this change, without the field, gets the same starting owners the first time it is read.
- Testing found a bug: unassigning a ticket was undone on the next load, because the default owner was filled in whenever the value was empty (`??=` also fires on null). It was fixed so only a missing value gets the default, and unassigning and the reset were checked again.
- Replying does not change the owner.

### Message 3: overdue tickets

- The limits are `ANSWER_WITHIN` in `store.js`: urgent 60 minutes, high 4 hours, normal 24 hours, low 48 hours.
- A ticket is overdue when it is open, the last message is from the customer, and that message is older than the limit for its priority. "Longer than" is read literally: exactly at the limit still counts as on time.
- The server works it out on every list request, from the messages and the current time, and stores nothing. Each ticket in the list comes back with `overdue` and `waitingMinutes`.
- Overdue tickets are sorted first, the longest wait at the top; the rest by latest activity, newest first.
- An overdue row gets a red badge after the subject, such as "Overdue · waiting 6 h", and a faint red tint. The badge's tooltip says "The customer has been waiting longer than our answer time for this priority". The wait is rounded down: under an hour in minutes, under a day in hours, then in days, so 40 hours shows as "waiting 1 day".
- An Overdue toggle with a count sits beside All tickets, Mine and Unassigned. It is kept in the address as `?overdue=1` (any other value is a 400, "Overdue must be 1, or left out"); pressing it again turns it off, and Clear filters resets it. Its count follows the search, priority, status and view, and the other counts follow it.
- A reply clears the mark with nothing else to do: after a reply the team wrote last, and replying to an open ticket also makes it pending. In the thread a reply to #1048 cleared it and the overdue count went from 5 to 4.
- The marks are not refreshed while the page stays open: they are worked out each time the list is asked for, so a reload or a filter change updates them.

## The key logic, precisely

In `store.js`:

- `filterTickets(tickets, { q, status, priority, view, overdue, me, now })` first keeps the tickets of the chosen priority where every search word matches (`matchesSearch`). Then it applies the status, the view and the overdue filter. Each group of counts (`counts` for the status tabs, `viewCounts` for All tickets, Mine and Unassigned, `overdueCount`) is computed with every filter except its own.
- `waitingMinutes(ticket, now)` returns the whole minutes the customer has waited when the ticket is overdue, or null.
- `overdueFirst` sorts overdue first by longest wait, then the rest by `updatedAt`, newest first.
- `setAssignee(id, assignee)` refuses an assignee who is not in the team list.
- `loadInbox` reads `data/inbox.json` from disk on every request.

In `server.js`, `GET /api/tickets` checks the query values, calls `filterTickets`, maps each ticket through `summary` (which adds `overdue` and `waitingMinutes`) and sorts with `overdueFirst`.

## The people and the data

The team (the current user is Maya):

- Maya Ortiz, Support lead (you)
- Sam Patel, Customer support
- Lena Fischer, Billing and wholesale
- Jordan Brooks, Customer support

24 tickets, #1031 to #1054: 11 open, 6 pending, 7 solved; 3 urgent, 5 high, 9 normal, 7 low.

- Open: #1054 Charged twice for my November box (Priya Raman, urgent); #1053 Bag arrived torn, beans all over the box (Daniel Kim, high); #1052 Pause my subscription while I travel in December (Hannah Weiss, normal); #1051 Wholesale pricing for our café (Marco Bellini, normal); #1050 Can't log in after resetting my password (Tom Alvarez, high); #1048 Delivery stuck at the depot since Monday (Greg Novak, urgent); #1045 Discount code WELCOME15 doesn't work (Sofia Martins, normal); #1041 Wrong roast in my box (Emma Davis, high); #1038 Refund for a broken grinder (Nadia Petrova, urgent); #1032 Order confirmation never arrived (Ahmed Hassan, low); #1031 Missing scoop in the starter kit (Isabel Rossi, low).
- Pending: #1049 Grind size for an AeroPress? (Aisha Bello, low); #1046 Is there a decaf option for the subscription? (Ben Carter, low); #1044 Gift subscription never reached my sister (Ruth Okafor, high); #1043 Invoice with our VAT number (Jens Larsen, normal); #1039 Replacement burr for the hand grinder (Victor Hale, normal); #1033 Coffee for our office of 40 people (Rachel Stein, normal).
- Solved: #1047 Change delivery address for the next box (Linda Park, normal); #1042 Please cancel my subscription (Oliver Grant, normal); #1040 Can I switch to every two weeks? (Chloe Nguyen, low); #1037 Do you ship to Canada? (Liam O'Connor, low); #1036 Subscription renewed after I cancelled (Grace Lee, high); #1035 Beans taste stale (Patrick Moore, normal); #1034 Add a second delivery address (Yuki Tanaka, low).

Starting owners: Maya 3 (#1046, #1037, #1034), Sam 4 (#1038, #1049, #1042, #1039), Lena 4 (#1044, #1043, #1036, #1033), Jordan 3 (#1047, #1040, #1035), unassigned 10 (every open ticket except #1038, which Sam answered before the customer wrote again).

At the start, 5 tickets are overdue, all open and unassigned except #1038:

| Ticket | Priority | Limit | Customer waiting | Badge |
| --- | --- | --- | --- | --- |
| #1038 Refund for a broken grinder | urgent | 1 h | 40 h | waiting 1 day |
| #1041 Wrong roast in my box | high | 4 h | 30 h | waiting 1 day |
| #1045 Discount code WELCOME15 doesn't work | normal | 24 h | 26 h | waiting 1 day |
| #1050 Can't log in after resetting my password | high | 4 h | 6 h | waiting 6 h |
| #1048 Delivery stuck at the depot since Monday | urgent | 1 h | 80 min | waiting 1 h |

Open tickets that are not overdue: #1054 (urgent, 35 min), #1053 (high, 2 h 10 min), #1052 (normal, 3 h), #1051 (normal, 5 h), #1032 (low, 4 h), #1031 (low, 30 h). #1047 has the customer writing last but is solved, so it is not overdue.

Counts on the inbox at the start: All 24, Open 11, Pending 6, Solved 7; All tickets 24, Mine 3, Unassigned 10; Overdue 5.

The search "refund" finds #1038 Refund for a broken grinder (subject), #1054 Charged twice for my November box (Priya asks for a refund in her message) and #1036 Subscription renewed after I cancelled (in the conversation). With Urgent: #1038 and #1054. With Urgent and Open: the same two.

## What the show does

The show is Maya's report, about two and a half minutes long:

1. An intro typed on black: what recapp is, Maya's story, and who recapp is for (founders get a report, designers the screens, developers the code).
2. The report as a table: find any ticket fast (done), know whose ticket is whose (done), catch broken promises (done, with one gap: the red marks do not refresh by themselves), and one decision that is Maya's (do nights and weekends count?).
3. The live inbox: types "Priya" in the search, opens #1054 (Priya Raman, charged $32 twice, nobody owns it) and gives it to Lena Fischer, who does billing ("Saved"); goes back to the inbox and turns on Overdue: 5 tickets, Nadia Petrova's refund (#1038) on top, which was 19th of 24 in the old list.
4. A picture of Priya's $32: her ticket arrives; before the changes it had no owner, sank under newer tickets, and days later she would dispute the charge with her bank (a dispute takes the money back by force and costs the shop a fee); now it has an owner (Lena) and a clock (urgent: one hour, 25 minutes left), and if the hour is missed it jumps to the top in red; so Lena refunds her today and Priya stays a subscriber at $32 a month.
5. Maya's decision as a table: a message on Friday at 11 pm is late at midnight if urgent and at 3 am on Saturday if high while the clock always runs; with office hours, 9 to 6 on weekdays, it would be late on Monday at 10 am and 1 pm. Her answer would go to the agent that built the inbox.

The variants of this page use the same story: one lets the visitor pick a role first (I build it, I design it, I run the business), one opens on the report, where each row plays its part of the show.

The recording starts from the seed every time. Every step above ran in a real browser (Chromium, 1280 by 800) when this recap was made, outside the agent's session; the agent itself never opened a page.

## The brief's statuses

| Item | Message | Status | How it was checked |
| --- | --- | --- | --- |
| Search and filters, counted tabs, priority dropdown, on the server, in the address, empty state | 1 | done | curl on the seed: 24 tickets (11 open, 6 pending, 7 solved); `q=refund` 3 tickets, 2 open, 0 pending, 1 solved; `q=PRIYA raman` found Priya's ticket; `priority=urgent` 3 tickets; `status=pending` 6; `q=zzzz` none; `status=bogus` 400. Status combined with q or priority was not run with curl, because the shell refused a quoted address with `&`. |
| Assignment, Owner column, Mine and Unassigned views, starting owners, reset | 2 | done | curl after a reset: 3 mine, 10 unassigned, #1038 with Sam. Assigning #1054 to maya worked; mallory, customer and a number gave 400; ticket 9999 gave 404; `view=everyone` gave 400. `q=refund&view=mine&status=open` returned only #1054 once it was Maya's. The unassign bug was found, fixed and checked again. An old data file without assignees was not tested. |
| Overdue: worked out on the server, badge, first in the list, filter with a count, cleared by a reply | 3 | partly done | curl on the seed: exactly 5 overdue (#1038, #1041, #1045, #1050, #1048), each checked by hand; tickets near their limits were not overdue; `priority=high&view=unassigned&overdue=1` gave #1041 and #1050; "delivery" listed its two overdue hits first; `overdue=yes` 400; a reply to #1048 cleared it, 5 became 4. Not tested: exactly at the limit (60 against 61 minutes) and a low-priority ticket going overdue, since no seed ticket is old enough. |

No page was opened in a browser during the thread: the layout, the Owner column, the badge, the tabs and the behaviour of the address and the back button were never seen by the agent.

## Decided without the person

- Search words are combined with AND: every word must appear in the ticket. Not specified.
- Each group of tabs counts with every filter except its own, so a tab shows what it would list.
- Inside the overdue group, the longest wait comes first; the rest by latest activity. The order inside the group was not specified.
- Overdue is a toggle that a second press turns off, and exactly at the limit counts as on time ("longer than the limit" read literally).
- An old data file without assignees gets the starting owners on first read, and an empty owner (null) is kept as a deliberate unassign.
- The old "… N open" line became "N tickets" or "N tickets found", because the Open tab shows that number.
- Mine and Unassigned sit in their own row of tabs, with Overdue beside them, above the status tabs.

## Known limits and risks

- Nothing was seen in a browser in the thread.
- Exactly at the limit and a low-priority ticket going overdue were not tested.
- Status combined with search or priority was not run with curl, although the code applies all of them together.
- An old data file without the assignee field was not tested.
- There is no login: "Mine" is always Maya.
- Overdue marks do not update while the page stays open.
- The limits are fixed in the code (`ANSWER_WITHIN`); they do not count business hours or weekends.
- Nothing is committed.

## Source files

- `landing/demos/support-inbox/app/server.js`: the HTTP server and the API (`GET /api/tickets`, `POST /api/tickets/<id>/replies`, `/status`, `/assignee`).
- `landing/demos/support-inbox/app/store.js`: the data, the filters and counts (`filterTickets`, `matchesSearch`), the overdue rule (`ANSWER_WITHIN`, `waitingMinutes`, `overdueFirst`), the starting owners and `setAssignee`.
- `landing/demos/support-inbox/app/public/index.html` and `app.js`: the inbox page, its tabs, filters, address and badges.
- `landing/demos/support-inbox/app/public/ticket.html` and `ticket.js`: the ticket page with the Assignee dropdown.
- `landing/demos/support-inbox/app/seed.json`: the team and the 24 tickets; `reset.js` puts them back.
