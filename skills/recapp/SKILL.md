---
name: recapp
description: Start RECAPP for this thread. It prepares a recap of the work done here (what was asked, what was built, how to show it) on a local page. Use when the user types /recapp or asks for a recap, walkthrough or demo of what this thread did. Anything written after /recapp, such as a pull request link, the part of the work to cover or how to show it, is a request the recap follows.
argument-hint: "[run] [pull request link] [what to cover or how to show it]"
---

Run `recapp start` in the project directory. If the command is not found, tell the user that RECAPP is not set up and that `node dist/cli.js install` in the RECAPP folder sets it up.

What the user wrote after /recapp: $ARGUMENTS

If that is empty, run the command as it is: the recap covers the whole thread. Otherwise add `--focus=` with their words, word for word, as one argument in single quotes right after the equals sign, for example `recapp start --focus='https://github.com/acme/shop/pull/12 recap this PR'` (write a single quote inside it as `'\''`). The words are a request RECAPP follows: what the recap covers, such as the pull requests whose links they hold or a feature or part of the work, how to show it, such as without graphics or shorter, or both. The word "run" right before a link tells RECAPP to start the product from that pull request's code, so keep it exactly where they put it. If they point at a pull request without its link, such as "this PR" or "run this PR", and this thread opened or worked on it, put its link in: right after "run" when they wrote it, otherwise in front of their words. Do not otherwise change, shorten or explain their words.

Give the user the address it prints and tell them the recap is being prepared. Then end your turn: RECAPP reads this thread only after you finish, so it is waiting for you to stop. Do not write your own summary of the work.
