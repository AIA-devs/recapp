# Visuals playground

A web page for looking at and playing everything the visuals library draws. It is a tool for Ivan to review the pictures and the animations and to point at what should change. It is not part of the product.

## Run it

```
cd playground
npm ci
npm run start
```

It serves on `http://127.0.0.1:5190`, and on the same port of the machine's Tailscale address when it has one, so that a laptop in the same tailnet can open it (`PLAYGROUND_TAILNET=0` turns that off). `npm run start` does nothing when the playground already runs on that port. The T3 project has a script "Playground" that runs the same command and opens the preview.

The server is started detached and writes to `playground/.server.log`. To stop it, kill the process that listens on the port: `ss -ltnp | grep :5190`.

The page loads the library from `/lib/visuals.js`, which the server reads from `visuals/dist/visuals.js` on every request. After `npm run build` in `visuals/` the open page reloads by itself.

`npm run sync` copies the visuals a model wrote and the designer's export into the project (see "Where the scenes come from"). `npm test` runs the logic tests. `npm run check` opens the running playground in a headless browser and checks every section. `npm run shots -- "name|#/s/flow/order-emails?step=4"` takes screenshots of it into `shots/`.

## Sections

- **Templates**: every example, stress scene and review scene of `flow`, `sequence`, `pipeline` and `table`, the deck, and the examples of the templates that are not built yet.
- **Animations**: one tile for each kind of action, numbered A01 and up, each a tiny scene that plays and starts over (`src/data/animations.ts`).
- **Signs**: sheets of every kind of node, status, mark and badge and their combinations, numbered S01 and up, each in both themes (`src/data/signs.ts`).
- **By the model**: the visuals a model wrote, case by case, with what the person asked and the model's plan in the panel.
- **Gallery**: the designer's export, with the video.

## The same embedding as the product

The product's show page (`web/src/player/` on `main`) loads the library with a dynamic `import("/lib/visuals.js")`, mounts a visual with `mount(container, visual, { theme, fullLength: true, onSelect })` into `figure.visual > div.visual-canvas`, plays a step with `goTo(step, { animate: true })`, and uses `viz.seek`, `viz.pause`, `viz.resume` and `viz.setTheme`. The playground does the same, in `src/product/`:

- `library.ts` is the product's loader, with the wider types the playground needs.
- `VisualView.tsx` follows the product's `Visual.tsx`: the same mount call, the same container, the same theme switch.
- `Stage.tsx` and `stage.css` are the product's stage: the visual on the whole stage (`diagram`) or beside the browser frame (`split`), with the product's frame ratio of 1280 by 800, its split of 0.55 and its phone rules. `stage.css` also holds the product's `.player-top`, `.rail` box and the rules of a window narrower than 860 px.
- `rail.ts` is the product's `src/layout/rail.ts` as it is (the rule that decides whether a rail fits), and `PlayerTop.tsx` is the product's `useRail` and the `div.player-top` around the stage, with a placeholder in place of the rail: the product's box and one line saying it is the product's rail. The microphone, the points and the buttons are not rebuilt.
- `theme.css` holds the product's design tokens: the dark colours are those of `web/src/theme.css` on `main` at `94d09e1` (the product is dark only), the light ones are the light theme of the Figma design (`diagram/*`, `bg/*`, `line/default`), with the light status colours kept from before. The product passes its paper, middle, ink and accent to the library through the `--rv-*` variables, the same in both themes; "Colours: Product" does the same, and "Colours: Library" shows the library's own colours.

The copy follows `main` at `540d38c` (the stage and the rules above come from there; `Visual.tsx`, `library.ts` and the rules of `.stage`, `.visual` and `.browser` are the same as at `8e43037`).

**What the rail means for the size of a diagram.** When the container has room beside a frame of 1280 by 800 that is as tall as the container, the product draws a rail there (at least 260 px, not counting the 12 px gap), and the stage no longer takes the whole width: it is as wide as that frame. So on a 1440 by 900 window with the list of scenes closed, a diagram on the whole stage is 960 by 631 instead of 1414 by 631, and a diagram beside the browser is 425 by 356 instead of 630 by 513. With the list of scenes open there is no room for a rail and nothing changes. The size of the container is always shown above the stage. Sizes of the stage:

- **Product** (the usual view, `size=fit`): the product's layout. The rail comes and goes by the rule in `rail.ts`, as the window and the list change.
- **Wide** (`size=full-width`): the stage takes the whole width, with no rail. For looking closely.
- **1280×720, 960×540, 640×360**: a fixed container, with no rail.
- **Phone**: the product's narrow layout, one column, the visual above the browser frame. A window narrower than 860 px gets the same layout, as in the product.

Not as in the product: the details panel here is a column beside the stage and takes width from it; in the product it lies over the rail and the stage does not move.

What the playground adds on top: step back, the time slider inside a step, the speed, the reduced motion switch and the stage sizes. These use `mounted.viz` (`seek`, `setRate`, `setMotion`).

Two kinds of scenes cannot be mounted the product's way and are drawn with `createViz` instead; the "Scene" tab of the panel says so: a deck (several scenes in a row), and a template this build does not draw (the library's placeholder card).

## Clicks and the agent's question

The playground wires the picture as the product does: `onSelect` keeps what the viewer selected, `select` with `null` clears it, and `interact` (any gesture of the viewer on the picture) pauses playback.

- A click on a node that has an inner picture enters it. The cursor over such a node is a magnifier. The back control at the left of the frame title, Backspace, or a double-click on empty space goes back out.
- A click on any other object selects it, and a stand-in for the product's agent takes the place of the narration: "What do you want to know about “Mailer”?" with a field. Enter shows what the product would send to the agent: the question and the `text` of the selection. Escape, Close or a click on empty space closes it. The real agent stops talking and asks by voice; that is the platform's part, not the playground's.
- In `sequence`, `pipeline` and `table` selection is not built yet: a click selects nothing and asks nothing, but it still pauses playback.
- While the picture has keyboard focus, the keys it uses (Tab, Enter, Space on a focused object, Escape, Backspace) go to the picture; Space still plays and pauses when no object of the picture has keyboard focus.

`flow/playground/clickable-nodes`, first in the flow list under "Made in the playground", shows both cases: the Orders API and the Mailer were changed and can be entered; the customer, the web shop and Postgres did not change, and the new queue and the outside email service have nothing inside worth showing, so a click on them asks.

## Addresses

Every scene has a short address, such as `flow/order-emails`, `sequence/stress/combos`, `gen/auth-pkce/pkce-login`, `anim/packet-request` (also A06) or `sign/flow-kinds` (also S01). A file of the gallery is `gallery/<path>`, and a moment of the video adds `t=1:25`. Steps count from 1 as a person counts them; "before step 1" is the picture with no step applied (step −1 in the library's API). A full ref reads `flow/order-emails step 4 t=1.20s packet:0`: the scene, the step, the time inside the step, and an action of that step.

"Copy ref and link" copies the ref and a link that opens the same moment in the same view. The "Go to" field in the header takes a ref, a part of a scene's name, or a catalog number.

## Keys

Space plays and pauses. Right arrow plays the next step, Shift with right arrow jumps to its end, left arrow goes to the previous step, Home to the picture before the first step. R plays the step again. C copies the ref and the link.

## Where the scenes come from

- `visuals/examples/` and `visuals/test/fixtures/`: read in place.
- `playground/data/generated/`: the visuals a model wrote from real repositories, copied by `npm run sync` from the generation runs, each with what the person asked and the model's plan.
- `playground/public/media/`: the designer's export (screenshots and a video), copied by `npm run sync`. It is 126 MB and is not committed.
