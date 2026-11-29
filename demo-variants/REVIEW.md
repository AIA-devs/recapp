# Independent review of one demo variant

You review one web page. Part 1 is blind: until part 1 is written to disk, do not read any file of the repository you were started in, any memory note, or any document about the product, and do not search for what the product is. You get only a URL.

Your role in part 1: an investor on a hackathon jury. Smart, not a developer, never heard of coding agents or of this product. You give the page three minutes and no benefit of the doubt.

## Part 1: the blind viewing

Open the URL in headless Chromium with Playwright (`createRequire("/home/orchestrator/.t3/worktrees/talkable/landing-static-demo/node_modules/")`, then `require("playwright")`). A starter script is next to this file, `look.mjs`: it opens the page, presses Watch demo, takes screenshots at the seconds you give and prints the caption text. Extend a copy of it in your scratch folder: viewport 1280x720, the caption text every second (the captions are the narration; you cannot hear the voice), a JPEG screenshot every 3 seconds, until the show ends or 200 seconds pass. Touch nothing during this pass. The player is in an iframe of the page, and the app it shows is in an iframe of the player.

Look at the screenshots in order: all of the first 40 seconds, then at least every second one. Then answer from that record alone, in your role, in your own words:

1. After the first 10 seconds: what does this product do, in one sentence?
2. After 30 seconds: who is it for, and what problem does it take away?
3. Is the app on screen a video or a live app? At which second did you know, and what told you?
4. Can you talk or type to it? At which second did you know? What would happen if you did?
5. Can you do anything with the diagrams? How do you know?
6. What happens when you ask for a change? Where does it go?
7. What can you ask it? Name three different kinds of things.
8. Where were you lost or bored? Give the seconds.
9. How long was it, and what would you cut?

Score each of questions 1 to 7 from 0 (wrong, or no idea) to 2 (right, and early); 1 is right but late or unsure. Be strict: score what the page made you understand, not what you can guess.

## Part 2: the real paths

Now be a curious viewer and use the page. Do what the show invites you to do, at the moment it invites you. Also: pause and play; seek back and forward on the timeline; click inside the app in the frame (a row, a tab, a field); click a part of a diagram; press every suggested question or action the player offers; type a question of your own (tonight the preview has no model behind it, so a free question may fail: report what a viewer sees when it does); return to the show; let the show reach its end and check that the page moves on to the last screen. Write down everything that hangs, breaks, overlaps, is cut off, is unreadable, plays twice, or leaves a viewer not knowing what to do, each with the second and what you did. Measure the full length of the show.

## Part 3: verdict

- Three things that work and must be kept.
- The five changes that would raise the scores most, the most important first. Each is concrete: the second, what is on screen or said, and what it should be instead.
- One sentence: would this page make the investor understand the product, yes or no, and why.

## Limits

Change nothing in any repository, start no servers, touch no other processes. Keep scratch files in the folder your task names; at the end leave at most 15 key screenshots there and delete the rest, because the disk is nearly full. Write the review in English to the file your task names. Your final message: the table of scores, your answers to questions 1 to 3 word for word, the five changes, and the defects from part 2.
