---
name: recapp
description: Start RECAPP for this thread. It prepares a recap of the work done here (what was asked, what was built, how to show it) on a local page. Use when the user types /recapp or asks for a recap, walkthrough or demo of what this thread did. Anything written after /recapp is the user's instruction for the recap, passed word for word: what to cover, how to tell it, pull or merge request links; "short" or "full" also sets its length.
argument-hint: "[short|full] [run] [pull or merge request link] [what to cover and how]"
---

Run `recapp start` in the project directory. If the command is not found, tell the user that RECAPP is not set up and that the Install section of github.com/AIA-devs/recapp sets it up.

What the user wrote after /recapp: $ARGUMENTS

If that is empty, run the command as it is: the recap covers the whole thread, and its length follows the size of the work.

Otherwise everything they wrote is their instruction for the recap. Pass all of it, word for word, as `--focus=` with one argument in single quotes right after the equals sign (write a single quote inside it as `'\''`). Do not leave anything out of it, not even words about length, and do not shorten, reword or explain it. For example `/recapp only the login page` runs `recapp start --focus='only the login page'`, and `/recapp https://github.com/acme/shop/pull/12 explain only the back end` runs `recapp start --focus='https://github.com/acme/shop/pull/12 explain only the back end'`.

Words that say how long the recap should be also set its length, in whatever language they are written: for "short", "brief", "quick" or "in a minute" add `--length short`, for "full", "detailed" or "in detail" add `--length full`, and keep those words in the focus too. For example, `/recapp short` runs `recapp start --length short --focus='short'`, and `/recapp short, only the login page` runs `recapp start --length short --focus='short, only the login page'`.

The text may hold GitHub pull request links or GitLab merge request links: RECAPP reads them itself. The word "run" right before a link tells RECAPP to merge that pull or merge request into its target branch and start the product from that code, so keep it exactly where they put it. If they point at a pull or merge request without its link, such as "this PR" or "run this MR", and this thread opened or worked on it, put its link in: right after "run" when they wrote it, otherwise in front of their words. That is the only change you make to their words.

Give the user the address it prints and tell them the recap is being prepared. If `recapp start` says RECAPP cannot read a link, tell them that message as it is. Then end your turn: RECAPP reads this thread only after you finish, so it is waiting for you to stop. Do not write your own summary of the work.
