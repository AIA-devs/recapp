# recapp: what it is, who it is for, how it works

You gave a coding agent, Claude Code, a big task. It worked for an hour and answered with pages of text that nobody reads. You type /recapp as the next message in the same chat, and you get a recap: the agent that did the work walks you through it by voice, in a real browser, on the real running app. It clicks through what was built and draws diagrams when a picture says it better. You can interrupt at any moment, by voice or by typing, to ask, try the app yourself, or say what should change. recapp runs on your own machine with your own Claude Code, and it is free for now. Today it works with Claude Code only, and the app it shows has to run in a browser.

## What recapp is

- The name is recap plus app.
- It is like a call with a senior developer who did the work. During a recap you can:
  - ask anything, and get the answer shown on the app, not only told;
  - ask it to do something on the app, such as "what happens if I search for refund?", and watch it happen;
  - click the app yourself, or click a diagram and go inside it;
  - say what you want changed, and the change goes back to the coding agent that has the context for it.

## Who it is for

- Founders, designers and developers who work with Claude Code, in the terminal or on the web at claude.ai/code, and get large amounts of agent work back.
- A developer uses it to review the work and see how it works inside.
- A founder or a designer often cannot run the project or read the code. recapp runs it for them, shows it and explains it. They get a report on the work that was done, and they correct it by talking.
- The main pain: people cannot understand what the agent gives back, so they ask it to explain again and again.
- Why now, from a market report of November 2026: agents started more than 40% of pull requests on GitHub in September 2026, and one study found that 40% of agent pull requests were reviewed only by the person who started the agent.

## What happens after you type /recapp

1. The agent runs `recapp start` and gives you a link on your own machine, such as localhost port 4821. Open it: the page shows the preparation as it goes.
2. When the thread finishes its turn, recapp makes a copy of it: a fork of the same Claude Code session. Your thread is not touched. The copy holds the whole conversation, so it knows what you asked and what was done.
3. The copy writes the brief: each of your requests with its status (Done, Done differently, Partly done, Not done or Not verified) and how it was checked, the decisions the agent made without asking you, and the risks. Only what you wrote counts as a request.
4. The copy writes the show: a few points, each with narration, steps in the browser, and an animated diagram where there is nothing to click, such as a rule on the server.
5. recapp starts the real app on a free port, with the command the copy names. It drives a real browser through the show, takes a snapshot after every action, and then stops the app.
6. With a voice set up, recapp records the narration.
7. The show is ready. A normal thread takes a couple of minutes. A long night of work can take ten minutes or more.
8. While you watch, the real app runs again in the player's frame and follows the show. Click it and the app is yours, in the state the show was in. "Back to the show" returns you.
9. Questions go to the copy. It can read the code, look at the live app and act on it while you watch, and point at parts of a diagram. The answer is spoken, then the show goes on from the sentence you interrupted.
10. When you ask for a change, the copy writes it down with the moment and a picture of the page, and changes nothing. You review the list, edit or remove items, and send it. You see the exact text each agent will get.
11. Each change goes to a coding agent on your machine that has the context for it: usually the thread you recapped, sometimes another Claude Code session working in the same project, and a new agent when none fits. Afterwards you can get a recap of just those changes.

## What it costs to run

- recapp is free for now.
- The work runs on your own Claude Code. The copy that prepares the recap and answers your questions is Claude Code, on the same Claude account your thread uses. recapp adds no charge of its own.
- The voice uses ElevenLabs, with your own key: the narration and the transcription of your spoken questions go through your ElevenLabs account.
- Every sentence is recorded once and kept, so playing a show again costs nothing. At most 12,000 characters are spoken per recap.
- ElevenLabs is the only voice service built in. Other services and local voices are not built.
- Without a voice key everything else still works, at no voice cost: the show plays with subtitles, and you type your questions.

## How to install it

You need Node 20 or newer and Claude Code. recapp is not on npm yet, so it is installed from its repository on GitHub:

```sh
git clone https://github.com/akireev13/recapp.git
cd recapp
npm install
npm run build
npm link
recapp install
```

- `recapp install` adds the /recapp skill to Claude Code. If a thread that was already open does not see it, start a new thread.
- To turn on the voice, put your ElevenLabs key in the file `~/.recapp/elevenlabs.key`, readable by you only, and reload the page.
- The code is public on GitHub. It has no licence yet.

## What stays on your machine

- recapp runs locally: a process on your machine and a page on localhost. There is no account and no server run by recapp.
- Recaps are kept in the folder `~/.recapp` on your machine. `recapp status` lists them.
- The copy is Claude Code, so your thread and project go to Anthropic the same way they already do when you use Claude Code. Nothing new goes anywhere else.
- With the voice on, the narration text and your spoken questions go to ElevenLabs under your key. The key never reaches the browser. What you say is not kept, unless you turn on a debug setting.
- Changes happen only on your word. Your Claude Code permission rules apply, and an agent that carries out changes never runs with permissions bypassed.
- By default only your own machine can open a recap. Another machine needs the link with a viewer key.

## What it cannot do yet

- Claude Code is the only agent supported. recapp sits above the agent, with an adapter for each, so others can follow; none is built yet.
- It works with Claude Code threads on the same machine as recapp. The docs do not cover sessions that run in the cloud, such as Claude Code on the web.
- The app has to run in a browser, over http. Native desktop apps and mobile apps are not supported. Apps served over https are not supported yet. An app whose pages use more than one port cannot go in the live frame.
- A project with nothing to click gets narration and diagrams, without a live app.
- The voice is tuned for English.
- It can be wrong: it is the same agent telling you about its own work. So each request says how it was checked, "Not verified" is a status, and you can try the real app yourself instead of trusting the narration.

## How it is different

- From a video or a screen recording: the show plays like a video, but the app is real and running. You can click it, interrupt, ask, and ask for changes.
- From a written summary: the recap is built around your own requests and what came of each, with how each was checked, not around a list of code changes. It shows on the real app instead of telling, and it answers follow-up questions from the agent that holds the whole thread.
- From tools that watch or supervise agents while they run: agent managers launch and watch parallel sessions, tracing tools serve the people who build agents, and approval checks stop an agent before it acts. recapp comes after the agent has finished. It explains the finished work, and it turns your corrections into the agent's next work.
- From what coding agents give back today: pull requests, short summaries, screenshots and silent demo recordings. A market scan of November 2026 found no major coding agent that speaks to the person about its finished work; where voice appears, it carries instructions to the agent. A few small tools narrate over code changes, one way. None was found that combines the agent's own session with a narrated show on the real app that you can stop, question and correct.

## The business

- recapp is free for now. There are no paid plans.
- There are possible ways to sell it later. None of them is built, and none is decided:
  - a hosted version;
  - a recap link that an agency sends to its client instead of a written report;
  - a version that runs in a company's own cloud.

## About this page

- The show on this page is a recap of a real Claude Code thread about an invented product, Hollow Oak Support. The notes about the demo have the details.
- The app in the frame is the real app, running live in your own browser with data of its own. It is not a video: click it and use it.
- There is no agent behind this page. A change you ask for here is noted in your list, but nothing is sent and nothing on the page changes. On your own machine, recapp would hand it to the coding agent that has the context for it.
- On this page, answers come from Claude through an API, reading notes about the demo and about recapp. On your own machine, answers come from the copy of your own thread, which holds the whole conversation and can read the code.
