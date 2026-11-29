# Night of 2026-11-29: five directions for the landing demo

Shared brief for the five builders and their reviewers. The orchestrator is the T3 thread "Landing Page Demo Redesign Variants". Read this whole file before you start.

## Why

Andrei and Ivan explained RECAPP to an investor who is close to the hackathon jury. He understood nothing. In Andrei's words:

- He did not understand what the product is, how it works or why anyone needs it, and started talking about automation and agents that deploy.
- He thought the demo was a video. He did not see that it is a real app in a real browser frame that he can click.
- He did not understand that the microphone is there so he can talk to it.
- He did not understand that the diagrams can be clicked and entered.
- He did not see who it is for.

The landing demo is what the jury opens. It has to make a person who knows nothing about coding agents understand the product in the first seconds.

## What RECAPP is (say it this way)

You gave a coding agent (Claude Code) a big task. It worked for an hour and answered with pages of text. Nobody reads that. You type `/recapp` as the next message in the same chat, and you get a recap: the agent that did the work walks you through it by voice, in a real browser, on the real running app. It clicks through what was built, draws diagrams when a picture says it better, and you can interrupt at any moment, by voice or by typing, like a call with a senior developer who did the work:

- ask anything and get an answer, shown on the app, not only told;
- ask it to do something on the app ("what happens if I search for refund?") and watch it happen;
- click the app yourself, click a diagram and go inside it;
- say what you want changed, and the change goes back to the coding agent that has the context;
- ask for something it cannot do ("make me a coffee") and get a polite, human refusal.

Who it is for: founders, designers and developers who work with Claude Code (the terminal or the web interface at claude.ai/code) and get large amounts of agent work back.

- A developer wants to review the work and see how it works inside.
- A founder or a designer cannot run the project locally and cannot review code. RECAPP runs it for them, shows it and explains it. They get a report on the work that was done and can correct it by talking.

The main pain: today people cannot understand the output an agent gives them, and they have to ask it to explain again and again.

Words to use and avoid: say "recap", "the agent that built it", "the real app". Never say changes go to a "recapp team": a change goes to the coding agent that has the context for it. Do not call the product open source in the show. The show is in English.

## What Andrei asked of this thread

Ivan's agent, on another machine, makes variants of the landing page. This thread changes the landing less and the demo more:

- The demo must be the most representative thing we have: it explains the product itself, clearly, with no filler.
- It must talk to the viewer and get them to act: "try this", "now click that", "ask me".
- One idea of his: at the pitch the system answers questions about itself, and the team just stands there.
- About three minutes at most, short and sharp, and the first seconds must already say what the product is.
- The demo's product is fake, so the app shown in the player, its content and the story may be changed freely.

## Hard limits

- Change only the middle of the landing: the demo, that is, the player in the stage and what it plays. The first screen (hero with the birds) and the last screen (the green call to action card) stay exactly as they are: do not touch `landing/index.html` outside the stage, `landing/styles.css` for the hero and the call to action, `landing/birds.css`.
- The visual design stays: the same dark player, colours, fonts and components. New elements (a prompt, a chip, a chat scene) are built from the existing tokens and look native. The intro of the show may be replaced, also with an animated scene.
- New behaviour of the player is allowed and expected. Drive it from `show.json` (new beat kinds or flags) so that variants are different shows on one build of the player.
- Each variant fits in 3:00, and a viewer who knows nothing understands what the product is within the first 10 to 15 seconds.
- The landing is static (Vercel): no agent behind the show. Questions go to the `ask` function (`src/landing/functions/`, Claude Sonnet through the API) with `knowledge.md`, which can look at and act on the live app in the frame, and collect changes.
- Earlier decisions that still hold: Andrei rejected "a tour about recapp" made as an explainer with meaningless box diagrams. Visuals must carry real content. Andrei requires in a landing show at least one diagram drill-down (`open`), one camera zoom (`camera`) and one dimming (`focus`). In the current player every `do` and `show` beat is spoken, so their texts are short sentences and no `say` repeats them. The last beat is `{ "say": "That's recapp.", "outro": true }`.
- Global rules of this server apply (`~/.claude/CLAUDE.md`): no code comments, no AI attribution in commits, no pull requests, commit messages in English in the style of the repository's log.

## Setup

Your worktree was created from an old commit. First:

```
git fetch origin && git checkout -B demo/<your-slug> origin/main
```

Work only in your worktree, on your branch. Never push to `main` or `core`. Push your branch often: `git push -u origin demo/<your-slug>`. Commit and push a checkpoint at least every 40 minutes, because the orchestrator follows your progress by `git log origin/demo/<your-slug>`.

Reference checkout of `main` (read only, other threads use it): `/home/orchestrator/.t3/worktrees/talkable/main-merge`.

- If your worktree has no `node_modules`, link the shared one instead of installing: `ln -s /home/orchestrator/.t3/worktrees/talkable/landing-static-demo/node_modules node_modules`. The disk is 85% full: install nothing large, and delete the caches and recordings you make.
- Copy the tour home with the voice cache: `mkdir -p .recapp && cp -r /home/orchestrator/.t3/worktrees/talkable/main-merge/.recapp/support-inbox-tour .recapp/`. It is git-ignored and holds the ElevenLabs key file. Never print, commit or copy the key anywhere else.
- The current demo: `landing/demos/support-inbox/` (`show.json`, `knowledge.md`, `app/` the real app, `static/` its static copy for the landing). The built landing is committed in `landing/demo` and `landing/product`.
- Build recipe for the current demo:
  1. `npm run build`
  2. `ELEVENLABS_API_KEY=$(cat .recapp/support-inbox-tour/elevenlabs.key) node dist/tour/build.js --home .recapp/support-inbox-tour --show landing/demos/support-inbox/show.json`
  3. `node dist/landing/build.js --home .recapp/support-inbox-tour --recap a6326ef1 --knowledge landing/demos/support-inbox/knowledge.md --project "Hollow Oak Support" --product landing/demos/support-inbox/static --product-storage hollow-oak: --product-rewrite "/tickets/:id=/ticket.html"`
  4. Preview as Vercel serves it: `node dist/landing/preview.js --port <port> --host 0.0.0.0`, the landing at `/`, the player alone at `/r/<recap id>?embed=landing&t=<ms>`.
- The landing picks a recap with `?demo=<8 hex id>`, and `landing/demo/data/` holds one folder per recap. Put all variants of your direction in one build, reachable as `http://claude-box:<port>/?demo=<id>`, unless that proves impossible.
- Code: the player is `web/src/` (React) with its logic in `src/player/`; the show format is `src/tour/show.ts` and `src/presentation.ts`; the visuals library is `visuals/` (Ivan's, change it only if you must). Tests: `npm test`.

### Voice budget (strict)

ElevenLabs has about 27,000 characters left for the whole team until the pitch. A three minute show is about 2,700 characters.

- Draft with the fake voice, which costs nothing: find how in `src/voice/config.ts` (`RECAPP_VOICE=fake`), and check with `curl -s -H "xi-api-key: $(cat .recapp/support-inbox-tour/elevenlabs.key)" https://api.elevenlabs.io/v1/user/subscription | jq .character_count` before and after a build that it spent nothing.
- Lines already in the voice cache cost nothing. Reuse the lines of the current show where they fit.
- Each direction may spend at most 4,000 characters of new real speech in the whole night. Spend them once, on your main variant, after its script passed the naive viewer test below. The other variants stay on the fake voice unless the orchestrator says otherwise. Report what you spent.

### Running a preview that survives

A process started from your shell dies when your session goes idle. Start previews as systemd user units, and stop only your own:

```
NODE=$(node -e 'console.log(process.execPath)')
systemd-run --user --unit=recapp-demo-<slug> --collect --working-directory="$PWD" -E PATH="$(dirname $NODE):$PATH" -E LANG=C.UTF-8 $NODE dist/landing/preview.js --port <port> --host 0.0.0.0
```

Check that your port is free first (`ss -ltnp`). Never touch ports 4821, 4822, 4885, 4886, 4887, the folder `~/.recapp`, or units and processes you did not start. Do not kill other agents' processes.

Your task names one public port for the static preview (what Andrei opens) and a range of four test ports for anything else you run. Stop your test processes when you are done with them.

The static preview has no Anthropic key tonight, so typed and spoken questions fail there unless the orchestrator tells you a key has arrived. To test real questions, serve the same tour home with the real product on your test ports: `RECAPP_HOME=<your tour home> RECAPP_PORT=<port> RECAPP_EMBED_PORT=<port> RECAPP_HOST=127.0.0.1 RECAPP_CHANGES=collect node dist/cli.js serve` (the copy answers through the Claude subscription; use `--model sonnet` where a model is asked). See how unit `recapp-main-demo.service` is set up (`systemctl --user cat recapp-main-demo.service`) and how `landing/config.local.js` points the landing at it. The functions also have a test double for the Anthropic API (`src/landing/functions/testing.ts`, `ANTHROPIC_BASE_URL`).

## The naive viewer test

This is how every variant is judged, by you and by an independent reviewer the orchestrator starts. The viewer is the investor: smart, not a developer, has never heard of Claude Code, gives the page three minutes and no benefit of the doubt.

Run it with a fresh subagent that gets only the URL and the questions, never your explanation of the product. It opens the landing in a headless browser (Playwright is installed, Chromium is in `~/.cache/ms-playwright`), presses Watch demo, and records what a viewer gets: a screenshot every 2 to 3 seconds and the caption text on screen (the captions are the narration). Then it answers from that record alone:

1. After the first 10 seconds: what does this product do, in one sentence?
2. After 30 seconds: who is it for, and what problem does it take away?
3. Is the app on screen a video or a live app? At which second did you know, and what told you?
4. Can you talk or type to it? At which second did you know? What would happen if you did?
5. Can you do anything with the diagrams? How do you know?
6. What happens when you ask for a change? Where does it go?
7. What can you ask it? Name three different kinds of things.
8. Where were you lost or bored? Give the seconds.
9. How long was it, and what would you cut?

Score each of questions 1 to 7 from 0 (wrong or no idea) to 2 (right, and early). A variant is good at 12 of 14 with nothing at 0. Walk the real paths yourself too before you call anything done: press Play, pause, seek, click the app, click a diagram, ask a question, come back to the show. A demo that hangs is worse than no demo.

## What to deliver

- Variant A of your direction first: complete, watchable end to end, tested with a naive viewer, fixed, then voiced. Aim to have it watchable (fake voice) by 03:00 UTC and final by 05:00 UTC.
- Then up to three more variants (B, C, D) that each change one real decision, not wording. Fewer and better beats more and weaker.
- Everything committed and pushed on your branch, previews running on your ports.
- Final report to the orchestrator: for each variant its URL, length, what it tries, the naive viewer scores and the viewer's own sentences for questions 1 to 3, what you changed in the player, the ElevenLabs characters you spent, what is not done, and which variant you would show the jury and why.
- If you finish early, improve your weakest score. Do not wait for answers: decide, note the decision in your report, and go on.
