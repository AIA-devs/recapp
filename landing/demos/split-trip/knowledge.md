# Lisbon Tab: what was asked, what was built, how it works

Lisbon Tab is a static web app for five friends on a trip to Lisbon (Maya, Leo, Sofia, Tom, Priya). It keeps a list of shared expenses, shows each person's balance and works out who pays whom with the fewest transfers. A Claude Code thread built it overnight from the three messages below. The thread could not run shell commands (starting a server, Node or a browser was blocked in its session), so it checked its work only by reading the code and doing the sums by hand.

## The three messages, verbatim

1. "Five of us are in Lisbon from Thursday: me (Maya), Leo, Sofia, Tom and Priya. Every trip ends in a mess of who paid for what, so build us a small web app for it.

   Anyone can add an expense: what it was, how much, who paid, and who it's for (usually all of us, sometimes just a few). Everyone sees the full list. Just the shared list for now, we'll get to the money maths later.

   No sign-up, no server, nothing to install. Static files I can throw on any host and open on a phone or a laptop. The signal in Alfama is terrible, so it has to work offline: nothing loaded from the internet. Keep the code clean, no comments. Euros. Make it look good, we're really going to use it.

   Put in what we've already spent so it isn't empty:
   - Airbnb in Alfama, 4 nights, €960, Maya paid, all five
   - Dinner at Time Out Market, €186.50, Leo paid, all five
   - Tram 28 tickets, €29.50, Sofia paid, for Sofia, Tom and Priya
   - Car rental for Sintra, €284, Priya paid, everyone except Leo
   - Pena Palace tickets, €80, Priya paid, everyone except Leo
   - Pastéis de nata, €14.40, Tom paid, all five
   - Fado night, €135, Sofia paid, for Maya, Leo and Sofia"
2. "Looks great. Now show each person's balance: who's up and who owes, and by how much. I want to glance at it and know where I stand."
3. "Yes, last thing: add a Settle up that tells us exactly who pays whom, with as few transfers as possible. We'll sort it all out on the last night over dinner."

## What was built for each message

### 1. The expense list

- "Add expense" opens a form: what it was, how much, who paid (one of the five), who it is for (any of the five, at least one). Everyone is ticked by default; a link toggles between "Everyone" and "Clear". Who paid defaults to the last payer chosen on that device, otherwise Maya.
- Amounts accept `12,50` and `12.50` (also `1.234,56` and `1,234.56`), at most two decimals, more than €0 and at most €1,000,000. Errors are shown for a missing description, a bad amount or nobody ticked.
- Each line reads like "Priya paid · for everyone except Leo" or "Sofia paid · for Sofia, Tom & Priya", newest first, with coloured initials.
- Tapping an expense opens it for editing. Delete takes two taps (the button turns into "Tap again to delete").
- The header shows "Spent together" (the sum of all expenses) and the number of expenses.
- The seven expenses from the message are built in. They appear only in a browser that has no saved list yet.
- Sharing: there is no live shared list (see below). "Share list" builds a link that holds the whole list; opening the link on another device merges it into that device's list.
- Offline: a service worker (`sw.js`) caches the app's six files after the first visit over http or https, so it opens with no signal afterwards. Nothing is loaded from the internet, not even fonts. Dark mode follows the system setting.

### 2. Balances

- A Balances section above the expenses has one row per person: the net amount (+ gets back, − owes), what they paid, their share, and a bar for how far up or down they are. Rows are sorted from most up to most owing.
- Tapping a name marks that person as "You" on that device. The header then shows "You get back €X", "You owe €X" or "You're all square". Before that it says "Which one are you? Tap your name under Balances."

### 3. Settle up

- A button under Balances reads "Settle up · N transfers" (or "Everyone's square"). It opens the list of transfers, "X pays Y €amount", largest first. The ones involving "You" are highlighted and show "You".
- "Copy as text" copies "Lisbon settle-up" followed by lines like `Tom → Maya: €318.61`.
- Nothing records a payment: there is no "Mark paid". The thread offered it as a next step.

## The key logic, precisely

- An expense is stored as `{ id, title, cents, payer, for, at, upd }`, amounts in whole cents. A deleted expense stays as `{ id, del: true, at, upd }` so the deletion travels through share links. The list lives in the browser's localStorage under `lisbon-tab:expenses:v1`; the remembered payer under `lisbon-tab:payer`, "which one are you" under `lisbon-tab:me`.
- The five people are fixed in the code, in this order: Maya, Leo, Sofia, Tom, Priya. There is no way to add or rename people in the app.
- Shares: an expense of `cents` for `n` people gives each `floor(cents / n)`; the leftover cents (fewer than `n`) go one each to the first people in the fixed order among those it is for. Example: Tram 28, €29.50 for Sofia, Tom and Priya: Sofia €9.84, Tom €9.83, Priya €9.83. So balances always add up to exactly zero and every device computes the same numbers.
- Balance = paid − share. Positive gets back, negative owes.
- An expense someone paid only for themselves adds the same amount to their paid and to their share, so their balance, everyone else's and Settle up do not change. It still shows in the list and counts in "Spent together".
- Settle up: take everyone whose balance is not zero. The app checks every subset (a dynamic programme over all subsets of people) to split them into as many groups as possible whose balances add up to zero. Inside each group, the person who owes most pays the person owed most as much as one of them needs, and this repeats until the group is square (ties go by the fixed order). The number of transfers is then (people with a non-zero balance) − (number of zero-sum groups), which is the true minimum. With five people this is instant; the work grows as 3 to the power of the number of people.
- Share link: `<page address>#list=` followed by `z` and the list as JSON compressed with deflate-raw in base64url (or `j` and plain base64url JSON where the browser cannot compress). Opening it merges by id: a new id is added, an existing one is replaced only when the incoming copy was updated later (`upd`). The page then shows "Merged N new expenses and M updates" or "Already up to date" and removes the list from the address.

## The real demo data

### The seven expenses from the first message (total €1,689.40)

| Person | Paid | Share | Balance |
| --- | --- | --- | --- |
| Maya | €960.00 | €368.18 | gets back €591.82 |
| Priya | €364.00 | €333.01 | gets back €30.99 |
| Leo | €186.50 | €277.18 | owes €90.68 |
| Sofia | €164.50 | €378.02 | owes €213.52 |
| Tom | €14.40 | €333.01 | owes €318.61 |

Settle up · 4 transfers: Tom pays Maya €318.61, Sofia pays Maya €213.52, Leo pays Maya €59.69, Leo pays Priya €30.99. No smaller group cancels out, so four is the minimum.

If every share were paid back directly, person to person, after netting what each pair owes each other, there would be ten debts: Tom → Maya €189.12, Leo → Maya €154.70, Sofia → Maya €147.00, Priya → Maya €101.00, Tom → Priya €88.12, Sofia → Priya €81.17, Priya → Leo €37.30, Tom → Leo €34.42, Leo → Sofia €7.70, Tom → Sofia €6.95. The app does not compute these; the recap's diagram shows them only to compare with the four transfers.

### After the expense added in the recap (total €1,788.88, 8 expenses)

The recap adds "Groceries at Pingo Doce", €99.48, Leo paid, for all five. €99.48 does not split evenly by five: Maya, Leo and Sofia €19.90 each, Tom and Priya €19.89 each.

| Person | Paid | Share | Balance |
| --- | --- | --- | --- |
| Maya | €960.00 | €388.08 | gets back €571.92 |
| Priya | €364.00 | €352.90 | gets back €11.10 |
| Leo | €285.98 | €297.08 | owes €11.10 |
| Sofia | €164.50 | €397.92 | owes €233.42 |
| Tom | €14.40 | €352.90 | owes €338.50 |

Settle up · 3 transfers: Tom pays Maya €338.50, Sofia pays Maya €233.42, Leo pays Priya €11.10. Leo and Priya form a group that cancels out on its own, which is why it is three and not four.

## Statuses in the brief, and how each was checked

| Request | Status | How it was checked |
| --- | --- | --- |
| Add an expense: what, how much, who paid, who for | Not verified | Not run in a browser by the thread; a helper it sent to test could not start a server or a browser either. Checked only by reading the code. |
| Everyone sees the full list | Done differently | Each device keeps its own copy, shared by link. The merge and link code was only read, never tried between two devices. |
| Static files, any host, offline, nothing from the internet | Not verified | Offline loading and the service worker were never tested. |
| The seven expenses already in | Not verified | Total and every split worked out by hand from the code. |
| Looks good, clean code, no comments | Not verified | No screenshots were taken by the thread. There are no comments in the code. |
| Each person's balance | Not verified | Balances worked out by hand; they add up to zero. |
| Settle up with the fewest transfers | Not verified | The four transfers for the seven expenses worked out by hand against the code. |

Outside the thread, while this recap was prepared, the app was driven in a real headless Chromium: the seven expenses, adding the groceries, the balances and Settle up showed exactly the numbers above. Nobody has tested offline mode, share links between two devices, a real phone, iPhone Home Screen use or dark mode.

## Decided by the agent without being asked

- Sharing works by a link that carries the whole list, not a live shared list, because a live list needs a server and the request was no server and no sign-up.
- The leftover cent of an uneven split goes to whoever comes first in the order Maya, Leo, Sofia, Tom, Priya, so every device shows the same balances and they add up to zero.
- Editing, deleting with two taps, remembering who paid last, and "which one are you" (tap your name under Balances) were added because mistakes have to be fixable during the trip and the header can only show "where I stand" if the app knows who you are.
- A row of the five names in the header was replaced by your own balance line, to see your standing at a glance.
- The README advises iPhone users to use a normal Safari tab, not "Add to Home Screen": links from the chat open in Safari, and a Home Screen app keeps separate data.
- A service worker and a web app manifest were added for offline use, and the cache version was raised (v1 to v3) with each update so devices pick up new versions.
- Settle up tries every grouping of people instead of only pairing the largest debts greedily, so the count is the true minimum.

## Known limits and risks

- Nothing was run in a browser by the thread itself. Layout on phones, dark mode, offline mode and share-link merging are untested.
- Devices agree only if people keep sharing and opening the latest link. Before the last dinner everyone has to merge the newest list, or Settle up differs between phones.
- If two people edit the same expense on different devices, the later edit wins and the other is dropped without warning.
- The list lives only in the browser's storage. Clearing site data, a private window, or Safari clearing data for a site not visited for a while loses it on that device.
- Offline works only after one online visit over https (or localhost); opening `index.html` from disk does not turn it on.
- The share link holds the whole list and grows with every expense; some chat apps may cut very long links.
- On iPhone, a Home Screen app and Safari keep separate lists.
- The five names are fixed in the code, the currency is euros only, and there is no "Mark paid".

## Source files

All in `landing/demos/split-trip/app/`:

- `index.html`: the page, the add/edit form, the Settle up and Share dialogs.
- `app.js`: everything else: seed data, storage, the form, balances (`computeBalances`), Settle up (`computeTransfers`, `settleGroup`), share links (`encodeShare`, `decodeShare`, `importFromHash`, `merge`).
- `styles.css`: the look, including dark mode.
- `sw.js`: the offline service worker.
- `manifest.webmanifest`, `icon.svg`: name "Lisbon Tab" and icon.
