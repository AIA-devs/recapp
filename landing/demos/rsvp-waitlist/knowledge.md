# Larkspur Supper Club RSVP page: what was built and how it works

## What this is

A coding agent (Claude Code, Opus) built a static RSVP page for a fictional supper club, the Larkspur Supper Club: a rooftop dinner on Friday, December 4 at 7:30pm with 12 seats. The founder sent three messages in one thread. The agent wrote three files: `index.html`, `styles.css` and `script.js`. It took about five minutes of agent time in total. Nothing was committed to git.

The agent was not allowed to run any shell command in that session (every command needed an approval nobody gave), so it never opened the page in a browser and never ran even a syntax check. The recap's recording is the first time the page was clicked through in a real browser; every step in the show ran and worked.

Source files of the app as served on this site:

- `landing/demos/rsvp-waitlist/app/index.html`: the markup (hero, table card, form, confirmation, cancel controls).
- `landing/demos/rsvp-waitlist/app/styles.css`: the look (night sky, round table, gold and lavender accents).
- `landing/demos/rsvp-waitlist/app/script.js`: all the logic.

## The founder's three messages, verbatim

Message 1:

> Hey! I need an RSVP page for our supper club this Friday (Dec 4). It's the Larkspur Supper Club, rooftop dinner at 7:30pm, only 12 seats. People should leave their name and email and get a confirmation that they're in.
>
> 10 people already said yes in our group chat, add them so it doesn't look empty: Maya Chen, Theo Okafor, Priya Raman, Jonas Weber, Lucía Ortega, Sam Whitfield, Hana Sato, Marcus Bell, Ingrid Larsen, Omar Haddad.
>
> Keep it a simple static page for now (plain HTML/CSS/JS, no server stuff), we'll put it on Vercel. Make it look really nice, it goes out to our list tomorrow morning.

Message 2:

> Looks gorgeous. English please, my cofounder reads these too.
>
> No server for now. Just keep the RSVPs in the browser so it works when I click through it tonight, we'll hook up a real backend next week.
>
> And when it's full, people should be able to join a waitlist instead and see their place in line.

Message 3:

> Last thing: if someone cancels, the first person on the waitlist should get the seat automatically, and the page should show that it happened.

## What was built for each message

### Message 1: the RSVP page

- A dark "rooftop at night" page: twinkling stars, a round table with a flickering candle and 12 seats around it, serif headings (Cormorant Garamond) and Inter for body text. Date, time and "On the rooftop" are shown; there is no street address because none was given.
- The 10 group-chat guests hold seats 1 to 10. Their initials sit in the seat circles and their full names appear as chips under "2 seats left".
- A form "Save your seat" with name and email and the button "Count me in".
- In the first version the agent refused to show a fake "You're in": it pointed out that a static page saves RSVPs nowhere, left an empty form endpoint, and offered two options (a form service such as Formspree, or a Vercel function with storage). The first reply was in Russian because of a standing instruction in the agent's environment; the founder then asked for English.

### Message 2: browser storage and the waitlist

- RSVPs are kept in the browser's localStorage, as the founder asked, so the page works for a click-through on one device.
- When all 12 seats are taken, the form becomes "Join the waitlist" with the button "Put me on the waitlist" and tells the visitor their place before they join ("you'll be 1st in line if a seat opens up").
- After joining, the confirmation says "You're 1st on the waitlist, Noah." with a "#1" badge, and the table card says "The table is full. 1 person is on the waitlist."
- Entering an email that is already on the list shows that person's existing place again instead of adding a duplicate.
- "RSVP for someone else" clears the current person so several people can be added from one browser while testing. Adding `?reset` to the address clears all saved RSVPs.

### Message 3: cancellation and automatic promotion

- The confirmation has "Can't make it? Cancel my RSVP" (or "Leave the waitlist" for someone waiting), followed by an inline check "Give up your seat? The first person on the waitlist will get it." with "Yes, cancel" and "Keep it".
- When a seated guest cancels, the first person on the waitlist gets a seat automatically and everyone else on the waitlist moves up one place.
- The page shows it: a banner on the table card, "A seat opened up — Noah Fischer moved up from the waitlist and is now at the table.", a lavender ring on the promoted guest's seat, and a note to the person who cancelled, "Your RSVP is cancelled, Daniel. Your seat went to Noah Fischer from the waitlist."
- If the promoted guest enters their email again, their confirmation says "You're in" with the note "A seat opened up — you moved up from the waitlist".

## The key logic, precisely (script.js)

- `TOTAL_SEATS = 12`. `GUESTS` is a hard-coded array of the 10 group-chat names. `OPEN_SEATS = TOTAL_SEATS - GUESTS.length`, which is 2.
- All state is one object in localStorage under the key `larkspur-rsvp-2026-12-04`: `{ entries, current, lastPromotion }`.
  - `entries`: an array of `{ name, email, at, promotedAt? }` in sign-up order.
  - `current`: the email whose confirmation this browser is showing, or null.
  - `lastPromotion`: `{ name, email, at }` of the latest person moved up, or null.
- Who has a seat is not stored. It comes from the position in `entries`: the first `OPEN_SEATS` entries (indexes 0 and 1) are seated, everyone after them is on the waitlist, and a waitlist place is `index - OPEN_SEATS + 1`.
- Submitting the form: the name is trimmed and must be at least 2 characters ("Please tell us your name."); the email is trimmed, lowercased and checked with a simple pattern ("That email doesn't look quite right."). If no entry has that email, a new entry is appended. Either way `current` becomes that email and the confirmation for it is shown. A repeat email is matched by email only; the name typed the second time is ignored.
- Cancelling (`cancel`): the entry is removed from `entries`. Because places come from positions, everyone behind it moves up one by itself. If the person was seated and there is still someone who now falls inside the first two, that person (`entries[OPEN_SEATS - 1]`) gets `promotedAt` and becomes `lastPromotion`. If nobody was waiting, the message is "Your RSVP is cancelled, <first name>. Your seat is open again." A waitlisted person who leaves sees "You've left the waitlist, <first name>." and no one is promoted.
- The seat circle is drawn as the 10 `GUESTS` followed by the seated entries, in order. Seats are positions, not reserved chairs: if the guest in seat 11 cancels, the guest in seat 12 is drawn in seat 11 and the promoted person in seat 12.
- The banner shows only `lastPromotion`, the most recent move. It is cleared only when that promoted person cancels, or by `?reset`.
- Everything happens synchronously in one browser tab, one action at a time.

## The demo data in the show, step by step

1. Start: seats 1 to 10 are Maya Chen, Theo Okafor, Priya Raman, Jonas Weber, Lucía Ortega, Sam Whitfield, Hana Sato, Marcus Bell, Ingrid Larsen, Omar Haddad. `entries` is empty. "2 seats left".
2. Elena Petrova, elena.petrova@gmail.com, RSVPs: entries = [Elena]. She is in seat 11 and sees "You're in, Elena." "1 seat left".
3. "RSVP for someone else", then Daniel Kim, daniel.kim@fastmail.com: entries = [Elena, Daniel]. Seat 12. "No seats left".
4. "RSVP for someone else": the form is now "Join the waitlist". Noah Fischer, noah@fischer.studio, joins: entries = [Elena, Daniel, Noah]. He sees "You're 1st on the waitlist, Noah." with "#1".
5. Daniel types his name and email again and presses "Put me on the waitlist"; because his email is already on the list, his own confirmation "You're in, Daniel." comes back. He presses "Can't make it? Cancel my RSVP", then "Yes, cancel".
6. entries = [Elena, Noah]. Noah is now at index 1, so he is seated in seat 12. The banner reads "A seat opened up — Noah Fischer moved up from the waitlist and is now at the table." and Daniel sees "Your RSVP is cancelled, Daniel. Your seat went to Noah Fischer from the waitlist." The waitlist is empty again and the form invites the next person to be 1st in line.

## Answers to likely "what if" questions, from the code

- Two people cancel "at once": there is no "at once". Cancellations are handled one after the other, and each removal moves everyone behind it up one. Two seated people cancelling with two people waiting moves both waiting people into seats, in order. With only one person waiting, the first cancellation promotes them and the second leaves a seat open. Across different visitors nothing interacts at all, because each browser has its own list.
- Someone on the waitlist cancels: they are removed and everyone behind them moves up one place. No seat changes and the banner stays as it was.
- The same person RSVPs twice with the same email: they get their existing seat or place back, no duplicate.
- A group-chat guest wants to cancel: not possible on the page, they have no email on file. The way is to delete their name from `GUESTS` in `script.js`; then `OPEN_SEATS` becomes 3 and the first person on the waitlist is seated on the next load, without the banner.
- Does the promoted person get notified? No. They only see it if they come back and enter their email, or if they look at the banner.
- Is an email sent? No, never. The confirmation is only on the page.
- Does the page call any server? No. The only outside request is loading the two fonts from Google Fonts.

## The brief: statuses and how each was checked

These are the statuses the brief gave from the thread. "Not verified" means the agent wrote it but never ran it.

| Request | Status | How it was checked |
| --- | --- | --- |
| An RSVP page for the Larkspur Supper Club: rooftop dinner, Friday Dec 4 at 7:30pm, 12 seats | Not verified | Not checked. The page was never opened in a browser, and even a JavaScript syntax check couldn't run. |
| Guests leave their name and email and get a confirmation that they're in | Done differently | The confirmation is on the page, not an email. Not checked in a browser; based on reading the code. |
| Add the 10 people from the group chat so the page doesn't look empty | Not verified | Not checked in a browser. |
| Make it look really nice | Not verified | Never viewed by the agent. The founder said "Looks gorgeous" after the first version. |
| A plain HTML/CSS/JS static page with no server, to deploy on Vercel | Done | Checked by reading the files. Not deployed. |
| Reply in English, since the cofounder reads the thread | Done | Visible in the thread. |
| Keep RSVPs in the browser so the founder can click through it tonight | Not verified | Not checked in a browser. |
| When the table is full, people can join a waitlist and see their place in line | Not verified | Not checked in a browser; based on reading the code. |
| When someone cancels, the first person on the waitlist gets the seat automatically, and the page shows it | Not verified | Not checked in a browser. The waitlist order was checked only by reading the code. |

The three requests shown at the start of the recap are: RSVP and confirmation (done differently), waitlist and place in line (not verified), cancelled seat to the first in line (not verified).

## What the agent decided on its own, and why

- An on-page confirmation instead of an email: a static page with no server can't send email.
- In the first version, no fake confirmation and an empty form endpoint, with a warning: a static page alone saves RSVPs nowhere. The founder then chose browser storage for now.
- The 10 group-chat guests can't cancel through the page: they have no email on file.
- Guests are identified by email, and a repeat email shows the existing RSVP: no duplicate seats or places, and a way to come back and cancel.
- The "RSVP for someone else" button and the `?reset` address: to add several test guests from one browser and start over.
- Cancelling asks "Yes, cancel / Keep it" first: so nobody gives up a seat by accident.
- The promotion banner shows only the most recent move: to keep the table card simple.
- Full guest names on the public page: that is what was given. Shortening them to "Maya C." was offered but not done.
- No street address, only "On the rooftop": none was given.

## Not verified, and the known limits

- The agent ran nothing: no browser, no syntax check. The recap's recording was the first real run.
- RSVPs live only in each visitor's own browser. Guests can't see each other's RSVPs, the 12-seat limit does not hold across people (every new visitor sees "2 seats left"), and the hosts receive nothing. It is fine for a click-through on one device; it needs the backend, or at least a form service, before it goes to the mailing list.
- No email is ever sent, to guests or to the hosts.
- A promoted guest is not told unless they come back to the page.
- The banner shows only the latest move and stays until that person cancels or the data is reset.
- Full names of the group-chat guests are visible on a public page.
- There is no street address.
- Fonts load from Google Fonts.
- Nothing is committed to git.
