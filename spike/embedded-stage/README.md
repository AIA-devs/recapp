# Spike: the stage as the real product embedded in the viewer's page

Run it: `npm run build:server`, then `node spike/embedded-stage/measure.mjs` (prints every number below) or `node spike/embedded-stage/serve.mjs` and open `http://<machine>:4930/` to watch the four steps. Ports 4930 to 4935 by default.

## Answer

Feasible, and good enough to become the main stage. "Ran" means `measure.mjs` proved it in headless Chromium on the landing demo; "reasoned" means not run.

**Architecture.** One proxy port per recap, in the RECAPP process: the product keeps its root path and gets an origin of its own. The proxy adds a driver script to every HTML page; the recap page embeds the proxy in an iframe, commands the driver with `postMessage`, and draws the cursor, the click ring, the typed keys and a drawn option list over the frame. The overlay ignores the pointer, so the viewer uses the page natively at any moment.

**Proved by running**
- Four steps (click, type key by key, native select, button) on the real page with a drawn cursor, also with the stage scaled to 0.6. Typing goes through `execCommand("insertText")`, so the page receives trusted `input` events.
- A command there and back takes 0.1 ms; an action 3 to 8 ms. The screencast needs 41 to 48 ms from key to the next frame inside the server alone, 69 KB per frame, before the network and both directions of travel. The viewer's own input in the frame has no RECAPP in its path.
- The outline for "look" comes from the driver in 4 to 6 ms, in the shape of today's aria text (2.6 k characters against Playwright's 2.9 k).
- Reload takes 54 ms and replaying the four steps 137 ms, of which 8 ms is acting and the rest is waiting for quiet.
- The proxy passes WebSockets and server-sent events without buffering, rewrites redirects, drops cookie `Domain`, hides RECAPP's cookie from the product, sends the product its own `Host` and `Origin`, and removes `X-Frame-Options` and `frame-ancestors`, also under a nonce `script-src`.
- A proxy under a path breaks the landing demo at once: `/styles.css`, `/app.js`, `/icon.svg` answer 404. It would also put the product on RECAPP's origin.
- Security hole to close first: cookies ignore ports, so the product's page reaches RECAPP's `/api` and the live WebSocket with the viewer key attached (ran: GET, POST and WebSocket arrive allowed). It cannot read the answers, the key (`HttpOnly`) or the parent page. Fix: `Access.check` must refuse a foreign `Origin`, as `localOnly` already does.

**Reasoned**
- Synthetic input cannot trigger CSS `:hover`, open the native select popup, drag natively, pick files, or reach cross-origin iframes inside the product (payment widgets). Keys carry no default action; the driver imitates Enter, Tab, Space, Backspace and Escape.
- Framework inputs: `execCommand` gives real input events; the fallback is the native value setter plus `input`, the way testing libraries do it. Not run against React.
- The agent's picture: the driver sends the serialized DOM and the server's Chromium renders it, or the server opens the same proxy address in headless Chromium with the same driver. The second also serves when no viewer tab is open, and for recording.
- State: cookies and storage are per browser, so two viewers are separate; the product's data on the server is shared, as today. Products on different ports of one host share cookies with each other.
- The show: locate, move the cursor, act, wait for quiet; narration waits on a slow step; seeking back shows the snapshot at once, then reloads and replays underneath; a failed step falls back to its snapshot.
- https: a public https address needs https on the product's port too, or a sub-domain per recap.
- Cannot be embedded: products that sign in through an outside provider, need a secure context on a plain-http machine name (service workers, clipboard, camera), bust frames in script, or are not web pages. For what coding agents usually build, local web apps on a port, I expect this to be rare.
- Alternative: a better stream (WebRTC, higher frame rate) lowers the delay but stays video; native selects, text selection, scrolling and sharpness stay wrong.

| | Screencast today | Embedded |
|---|---|---|
| Viewer's input delay | 41 to 48 ms in the server, plus network both ways (ran) | none added (ran) |
| Driven action | Playwright in the server | 3 to 8 ms, drawn cursor (ran) |
| Native select, selection, scroll | no | yes |
| Look: outline | Playwright aria | driver, 4 to 6 ms (ran) |
| Look: picture | screenshot | rendered from serialized DOM (reasoned) |
| CSS hover, file dialogs, drag | yes | no (reasoned) |
| No viewer tab | works | headless Chromium loads the same frame (reasoned) |

**Work.** About three stages: the proxy and the `Origin` check; the driver with tests against Playwright's locators on real apps; the stage in the player with the show, seeking and failure. Then `look` and `act` through the viewer's tab.

**What stays.** Starting and stopping the product, sleep and wake, reset, replay order, `LiveStatus`, the guard's rules, snapshots for seeking and fallback, and headless Chromium for recording and for the agent without a viewer. The screencast, the input relay and the frame pacer go.
