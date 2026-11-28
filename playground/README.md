# Visuals playground

A web page for looking at and playing everything the visuals library draws. It is a tool for Ivan to review the pictures and the animations and to point at what should change. It is not part of the product.

## Run it

```
cd playground
npm ci
npm run start
```

It serves on `http://127.0.0.1:5190`. `npm run start` does nothing when the playground already runs on that port. The T3 project has a script "Playground" that runs the same command and opens the preview.

The page loads the library from `/lib/visuals.js`, which the server reads from `visuals/dist/visuals.js` on every request. After `npm run build` in `visuals/` the open page reloads by itself.

`npm run sync` copies the visuals a model wrote and the designer's export into the project (see "Where the scenes come from"). `npm test` runs the logic tests. `npm run shots -- "name|#/s/flow/order-emails?step=4"` takes screenshots of the running playground into `shots/`.

## The same embedding as the product

The product's show page (`web/src/player/` on `main`) loads the library with a dynamic `import("/lib/visuals.js")`, mounts a visual with `mount(container, visual, { theme, fullLength: true, onSelect })` into `figure.visual > div.visual-canvas`, plays a step with `goTo(step, { animate: true })`, and uses `viz.seek`, `viz.pause`, `viz.resume` and `viz.setTheme`. The playground does the same, in `src/product/`:

- `library.ts` is the product's loader, with the wider types the playground needs.
- `VisualView.tsx` follows the product's `Visual.tsx`: the same mount call, the same container, the same theme switch.
- `Stage.tsx` and `stage.css` are the product's stage: the visual on the whole stage (`diagram`) or beside the browser frame (`split`), with the product's frame ratio of 1280 by 800, its split of 0.55 and its phone rules.
- `theme.css` holds the product's design tokens. The product passes its paper, ink and accent to the library through the `--rv-*` variables; "Colours: Product" does the same, and "Colours: Library" shows the library's own colours.

What the playground adds on top: step back, the time slider inside a step, the speed, the reduced motion switch and the fixed stage sizes. These use `mounted.viz` (`seek`, `setRate`, `setMotion`).

Two kinds of scenes cannot be mounted the product's way and are drawn with `createViz` instead; the "Scene" tab of the panel says so: a deck (several scenes in a row), and a template this build does not draw (the library's placeholder card).

## Addresses

Every scene has a short address, such as `flow/order-emails`, `sequence/stress/combos` or `gen/auth-pkce/pkce-login`. Steps count from 1 as a person counts them; "before step 1" is the picture with no step applied (step −1 in the library's API). A full ref reads `flow/order-emails step 4 t=1.20s packet:0`: the scene, the step, the time inside the step, and an action of that step.

"Copy ref and link" copies the ref and a link that opens the same moment in the same view. The "Go to" field in the header takes a ref, a part of a scene's name, or a catalog number.

## Keys

Space plays and pauses. Right arrow plays the next step, Shift with right arrow jumps to its end, left arrow goes to the previous step, Home to the picture before the first step. R plays the step again. C copies the ref and the link.

## Where the scenes come from

- `visuals/examples/` and `visuals/test/fixtures/`: read in place.
- `playground/data/generated/`: the visuals a model wrote from real repositories, copied by `npm run sync` from the generation runs, each with what the person asked and the model's plan.
- `playground/public/media/`: the designer's export (screenshots and a video), copied by `npm run sync`. It is 126 MB and is not committed.
