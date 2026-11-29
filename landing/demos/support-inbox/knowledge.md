# Hollow Oak Support: search, assignment and overdue tickets

A real Claude Code thread (model Sonnet) added three features to Hollow Oak Support, the support inbox of Hollow Oak Coffee, a small coffee roaster that sells beans by subscription. The company, its team, its customers and its tickets are invented; the inbox before the thread and the three messages were written by the recapp team for this demo. The thread itself is real and unedited: three messages from the person, the agent's work after each, in just under five minutes (19:21 to 19:26 UTC on November 28, 2026).

The show on this page is the recap of that thread, as the person who sent the messages would get it. The visitor is asked to imagine being the developer of Hollow Oak Support. The browser steps in the show were recorded from the real app as the thread left it: a small Node server and plain HTML, CSS and JavaScript, no dependencies, no build step. On this page the app also runs live in the frame of the show, in the visitor's own browser with data of its own that starts from the seed; there is no agent behind the show.

## The opening of the show

The show opens with a drawing of the Claude Code chat in the player, before the recap starts: the person's request in one short message (the three real messages, shortened), the agent's tool calls flicking by, "Worked for 4m 52s · 130 tool uses" (the real totals of the thread), then the agent's three real answers joined into one long report that scrolls past, about three pages. The person then types /recapp as the next message, and the recap opens. The narrator of the show is recapp, which read everything Claude Code did in the thread; the builder is Claude Code, "the agent that built it", and changes go back to it. The point of the opening: nobody reads pages like that, so the agent that did the work shows it instead, on the real app, and the person can interrupt it by voice or by typing. In some versions of the show the chat is drawn like the web interface at claude.ai/code instead of the terminal, or the visitor presses Run /recapp themselves.

## The three messages, verbatim

1. Hi! This is the support inbox we use at Hollow Oak Coffee. With twenty-something tickets it was fine, but we get more every week, and scrolling the whole list to find one is getting old. Could you add search and filters to the inbox? Search should find a ticket by its subject, the customer's name or email, or anything written in the conversation. Status as tabs above the list (All, Open, Pending, Solved) with how many tickets are in each, and priority as a dropdown next to the search. The counts should follow the search and the priority: if I search for "refund", the tabs should tell me how many refund tickets are open, pending and solved. Do the filtering on the server, not in the browser, the list will only get longer. And keep the search and the filters in the address, so I can send a teammate a link to exactly what I'm looking at, and reloading or going back doesn't lose it. If nothing matches, say so and offer a way to clear the filters. No new libraries, keep it as simple as the rest of the code, and please check that it actually works before you tell me it's done.
2. Great, that's already much better. Next thing: right now nobody knows whose ticket is whose. On the ticket page, let us assign the ticket to someone on the team, or leave it unassigned. In the inbox, show who has each ticket, initials are fine. And give me a quick way to see only my tickets: "Mine" and "Unassigned" views with counts, like the status tabs, that work together with the search and the other filters and are kept in the address too. Save the assignment on the server, and refuse anyone who isn't on the team. Tickets someone on the team has already answered should start assigned to whoever answered last, the rest unassigned, and npm run reset should put it back that way. Check it, and don't leave the server running.
3. Last one, and it's mostly on the server. We promise customers an answer within an hour for urgent tickets, four hours for high, a day for normal and two days for low. I want the inbox to show when we've broken that promise. A ticket is overdue when it's open, the last message in it is from the customer, and they've been waiting longer than the limit for its priority, counted from that last message. Work it out on the server every time the list is asked for, don't store it, so it's always right. In the list, mark overdue tickets with how long the customer has been waiting, put them at the top, and add an "Overdue" filter with a count like the others. Once we reply, the mark should go away on its own. Check it with curl against the seed data, and don't leave the server running.

## How the thread worked

- The agent was told to check its work by starting the app (`npm start`) on its own port and calling it with curl, and to stop the server before ending each turn. It had no browser, so no page was ever opened in the thread: everything was checked through the server's API.
- Some commands needed an approval that nobody gave: a scripted edit, curl addresses with `&` in quotes, a command with `-o`, and a direct test of the overdue limits with made-up tickets. The agent then edited with its file tools and retried curl with plain unquoted addresses, so some combinations were not run.
- It added no libraries and committed nothing. All three changes are uncommitted in the working tree, and it put the data back to the seed at the end of each turn.

## The inbox before the thread

- A list of 24 tickets with the columns Ticket (number, subject, last message), Customer, Status, Priority and Updated, under a line such as "24 tickets · 11 open".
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

## What the show does in the app

1. Opens the inbox: 24 tickets, the five overdue ones at the top.
2. Searches "refund": 3 tickets; the tabs say Open 2, Pending 0, Solved 1.
3. Opens #1054 (Priya Raman, charged twice, unassigned) and assigns it to Maya Ortiz: "Saved".
4. Goes back to the inbox and clicks Mine: 4 tickets now, #1054 on top with Maya's initials, MO, in the Owner column.
5. Clicks All tickets and points at the first overdue badge: #1038, "Overdue · waiting 1 day", owner Sam Patel (SP).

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
