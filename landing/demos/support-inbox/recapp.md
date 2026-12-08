# recapp: what it is, who it is for, how it works

A developer builds a feature with an AI coding agent, and then has to demo it: to product, to design, to other teams, in meeting after meeting. recapp's AI gives the demo instead of the developer. With one command, /recapp, it builds the demo from the code change and returns a link. The link opens a running copy of the app, where an AI voice guide clicks through the new feature and explains it. Viewers can interrupt with a question and get an answer, or ask for a case nobody planned, and the guide runs it in the app. Bugs and change requests go back to the developer as Jira or Linear tickets, with a screenshot. One link replaces the repeated demos and the follow-up calls.

## What recapp is

- The name is recap plus app.
- In one line: one link instead of a demo meeting.
- It is a live demo, not a video. The app in the demo is a running copy of the real app, and the guide is an AI that speaks.
- During a demo a viewer can:
  - ask anything, and get the answer shown on the app, not only told;
  - ask the guide to do something on the app, such as "what happens if I search for refund?", and watch it happen;
  - ask for a case nobody planned, such as a failed payment, and the guide runs it;
  - click the app themselves, or click a diagram and go inside it;
  - say what should change, and the request goes back to the developer as a ticket.

## Who it is for

- Developers and software product teams that ship with AI coding tools. A developer who works alone can use it too.
- The developer creates the demo with one command. Product managers, designers and other engineers watch it, ask questions and send requests back.
- recapp starts with small and mid-size B2B software companies, where one developer already demos the same feature to several teams.
- The problem, with its sources:
  - On teams with heavy AI use, developers complete 66% more features (Faros AI Engineering Report, 2026). Each feature is still demoed by hand.
  - A recording does not help, because a recording cannot answer questions: they come back as long chat threads or another call.
  - Three in four developers answer questions they have already answered, and 47% spend 30 minutes or more a day answering questions (Stack Overflow survey, 2024).

## How it works

1. When the feature is ready, the developer types /recapp in the chat with the coding agent. That is the one command.
2. recapp makes a copy of the agent's session: a fork of the same thread. The developer's thread is not touched. The copy holds the whole conversation, so it knows what was asked and what was done.
3. The copy writes the brief: each request with its status (Done, Done differently, Partly done, Not done or Not verified) and how it was checked, the decisions the agent made on its own, and the risks.
4. The copy writes the demo: a few points, each with narration, steps in the browser, and an animated diagram where there is nothing to click, such as a rule on the server.
5. recapp starts a running copy of the app and drives a real browser through the demo.
6. recapp records the narration in an AI voice.
7. The developer gets a link and sends it to colleagues, instead of booking a meeting with each team.
8. A viewer opens the link. The app runs live in the player's frame and follows the demo. Click it and the app is yours, in the state the demo was in. "Back to the show" returns you.
9. A viewer can interrupt at any moment, by voice or by typing. The guide answers by voice and shows the answer on the app, runs a case nobody planned, and can point at parts of a diagram. Then the demo goes on from the sentence that was interrupted.
10. When a viewer reports a bug or asks for a change, the guide writes it down with the moment and a screenshot of the page. The viewer reviews the list, edits or removes items, and sends it.
11. Each item goes back to the developer as a Jira or Linear ticket, with the screenshot attached.

## What it costs

- recapp is a subscription, priced per developer.
- A developer who works alone takes one seat.
- A team takes a seat for each developer who creates demos. In a company the buyer is usually the head of engineering or product.
- The viewers are product managers, designers and other engineers. They open the link.
- There is no public price yet.

## How to get it

- recapp is in private beta. It is not open for self-serve sign-up, and there is nothing to download.
- To ask for access, leave a work email in the form at the bottom of this page. The team writes back.

## Where recapp is today

- A working prototype, built by the two founders since 27 November 2026.
- About 30 demos generated so far, on the founders' own work.
- Both founders use it in their own engineering work, and one or two teammates see the demos as a private beta.
- recapp is pre-revenue and pre-launch: no paying customers, no paid pilots and no investors yet. Next come the MVP and the first design partners.
- recapp is still being built, so not every part described here is ready for every team. The team says what is ready when it answers a request for access.
- The founders are Ivan Zhukau, co-founder and CEO, and Andrei Kireyeu, co-founder and CTO. Both are based in Batumi, Georgia. recapp was founded in 2026.

## What it works with, and what it cannot do yet

- Claude Code is the coding agent supported today. Other coding agents come next; none is built yet.
- The app has to run in a browser. Native desktop apps and mobile apps are not supported.
- A project with nothing to click gets narration and diagrams, without a live app.
- The voice is tuned for English.
- The guide can be wrong: it is built from the agent's own account of its work. So each request says how it was checked, "Not verified" is a status, and a viewer can try the running app instead of trusting the narration.

## How it is different

- From a video or a screen recording, and from tools that make a narrated demo video from a pull request: a video cannot answer. recapp's guide runs the feature in a running copy of the app, answers questions and runs a case nobody planned.
- From live AI demo agents built for sales: those are set up once per product and show buyers the released product. recapp builds a new demo from every code change, including features that are not released yet, for colleagues inside the company.
- From a written summary of the change: the demo shows the feature on the app instead of describing it, and it answers follow-up questions.
- The loop is closed: bugs and change requests go back to the developer as tickets, with a screenshot.

## About this page

- The demo on this page was built from a real Claude Code thread about an invented product, Hollow Oak Support. The notes about the demo have the details.
- The app in the frame is a running copy of that app, live in your own browser with data of its own. It is not a video: click it and use it.
- Nothing on this page reaches a developer. A change you ask for here is noted in your list and collected as feedback for the recapp team; no ticket is created and nothing on the page changes.
- On this page, answers come from Claude through an API, reading notes about the demo and about recapp.
- The Privacy page says what this website receives. How the product handles a customer's code and data is not published yet; the team answers that when it replies to a request for access.
