---
name: recapp
description: Start RECAPP for this thread. It prepares a recap of the work done here (what was asked, what was built, how to show it) on a local page, or only of the work in one pull request when a pull request link is given. Use when the user types /recapp, with or without a pull request link, or asks for a recap, walkthrough or demo of what this thread did.
---

Run `recapp start` in the project directory. If the command is not found, tell the user that RECAPP is not set up and that `node dist/cli.js install` in the RECAPP folder sets it up. If the user gave a GitHub pull request link with /recapp, add `--pr <link>` to whichever start command you run, so the recap covers only the work in that pull request.

Give the user the address it prints and tell them the recap is being prepared. Then end your turn: RECAPP reads this thread only after you finish, so it is waiting for you to stop. Do not write your own summary of the work.
