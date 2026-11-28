# Visuals library: architecture

How the code in `visuals/src` is put together, what data moves between its parts, and exactly how a new template is added. The contract is `visuals/SPEC.md`; this file explains the code that implements it. Section numbers below refer to the spec.

## 1. Commands

| Command | What it does |
|---|---|
| `npm run build` | Type check, build `dist/visuals.js` (one ES module, no bundler needed, no network requests, importable in Node without a DOM), then write `catalog.json` and `catalog/<name>.json` (`scripts/catalog.ts`) |
| `npm test` | Vitest, no browser. DOM tests use happy-dom with a fake clock (`test/host.ts`) |
| `npm run lint` | ESLint over `src`, `test`, `scripts`, `playground`, zero warnings allowed |
| `npm run playground` | Vite dev server for `playground/`: example picker, steps, scrubber, play and pause, rate, theme, motion, the step's `say` and actions |
| `npm run shots` | Builds, then screenshots every example in `examples/` and every scene in `test/fixtures/model-written/` (as `model-<name>`) and in `test/fixtures/review-picture/` (as `stress-<name>`) whose scenes this build draws: step −1, then every step in both themes, at 25 %, 50 % and 75 % of the run and at its end, into `shots/<name>/<step>-<theme>-<moment>.png`. `npm run shots -- <filter>` shoots only matching names |
| `npm run perf` | Builds, then plays a generated scene at the hard limits of one level (30 nodes, 60 edges, 8 groups, 8 packets and 6 callouts per step), the reviewers' two hard-limit scenes, a two-level open scene and `flow-order-emails` in headless Chromium, and reports creation time, frame cost, frame rate and the frames over 25 ms during focus fades, camera moves and opening |

## 2. Modules

```
src/
  index.ts                 public exports: createViz, validateScene, listSteps, VizValidationError,
                           mount, validateVisual (section 12 of the spec)
  delivery.ts              mount, goTo with its 900 ms bound, validateVisual with paths against the Visual
  catalog.ts               catalog.json and catalog/<name>.json from the registry and the templates' schemas
  core/                    everything that is the same for every template, and has no DOM
    issues.ts              Issue, IssueSink, issue paths ("steps[3].send[0].path[1]"), VizValidationError
    words.ts               quoting, "did you mean", numberText (3.10 point 8)
    limits.ts              the limits table of 3.9
    schema.ts              shared zod pieces: ids, ref, data, change, patches, callouts,
                           the common step fields, sceneSchema(template, content, steps), the deck
    zod-issues.ts          turns zod issues into issues a model can repair from
    check-common.ts        recommended-limit warnings, step counts
    validate.ts            validateScene: scene or deck, unknown and not-yet-drawn templates
    define.ts              defineTemplate: structural parse, normalise, cross-reference check, size budget (3.9)
    template.ts            the interfaces a template implements (section 4 below)
    objects.ts             ObjectType, SceneObject, ObjectIndex: types, containers, lines
    state.ts               ObjectState, show/hide/set/mark folding, focus (3.4)
    fold.ts                foldStates: the state of every step, step -1 included (3.3, 3.5)
    seeds.ts               the actions every template shares, and who carries a visibility change
    timeline.ts            schedule: T0, T1, packets, messages, movers, waiting changes, ties,
                           retime, reduced motion, repeats (3.8)
    object-frames.ts       the picture of every object at t, what leaves, titles, callouts, camera
    machine.ts             StepMachine: wires an ObjectIndex and a template's hooks into all of the above
    refs.ts                RefChecker: the reference checks of 3.4 and 3.6, with hints
    curve.ts, frame.ts     cubic-bezier(0.42, 0, 0.58, 1), camera regions, tweens
    program.ts             a scene or deck as flat steps, the `scene` action, listSteps
  layout/
    geometry.ts            points, rects, cubic curves, polylines, piecewise paths
    layered.ts             layered layout with groups, label slots, folding into bands for the picture's
                           shape, ports, routed bends, usable by any graph template
  render/                  DOM, shared by every template
    fonts.ts, measure.ts   text styles, canvas text measurement, wrapping
    svg.ts                 element creation and cached attribute writes
    text.ts                TextBlock: wrapped, struck, cross-faded text
    glyphs.ts              kind glyphs, status glyphs, mark glyphs, the open sign, the chevron
    facts.ts               GlyphSlot, BadgeSlot, dimming, body outlines: one place for each fact
    line.ts                LineView: the whole look of a line (section 13, "Edges and messages")
    theme.ts               the four colours and the shared classes, on `.rv-root[data-theme]` only
  runtime/
    viz.ts                 createViz: the clock, setStep/seek/retime, events, deck cross-fade, resize
    camera.ts              fitting a region, the zoom path between two views
    hud.ts                 the step title and callouts, drawn in screen space and placed clear of objects
  templates/
    registry.ts            one export line per template
    index.ts               TEMPLATES (what this build draws), SPEC_TEMPLATES (what the spec plans)
    placeholder.ts         drawn for a planned template that this build does not draw yet
    flow/                  the flow template (section 5)
```

`core` never touches the DOM, so `validateScene`, `listSteps` and every state, action and frame can be computed and tested in Node. `render` and `runtime` are the only places with DOM code, and they touch it only when `createViz` is called.

## 3. Data flow

```
input JSON
  └─ validateScene ─ per scene: template.validate
        ├─ zod schema of the template (structure, unknown fields, hard text limits)
        ├─ normalise (defaults, edge ids)
        └─ check: model (ObjectIndex) ─ StepMachine.states ─ RefChecker + template checks
  └─ Program: per scene engine = template.engine(scene); flat steps of the deck
        └─ listSteps / viz.steps: seeds(step) ─ schedule ─ actions, minMs

createViz
  ├─ Program, and one view per scene: template.createView ─ layout, computed once
  └─ every frame: t on the library's clock (or from seek)
        ├─ engine.frame(step, t, timeline, motion)      pure: no layout, no DOM
        ├─ camera: view.bounds(from, step N−1) and view.bounds(to, step N) ─ fitView ─ interpolateView
        ├─ view.draw(frame, camera)                      DOM writes, cached per attribute
        └─ hud: titles and callouts, placed once per step and size from view.obstacles(step)
            and view.anchor(id, step): a pure function of the scene, the step and the size
```

- **State** (3.3). `foldStates` builds the state of step −1 and of every step once, in order, from the scene alone: the template's lasting fields first, then `show`, `hide`, `set`, `mark`, `camera`. Momentary fields are attached to their own step and never carried. A jump to any step reads the precomputed state, so forward, backward and random jumps cannot differ.
- **Visibility** (3.5). `computeVisible`: not hidden itself, every container visible, both ends of a line visible, and the template's `gate`. `placed` is the same without the gate, for the "container or end is hidden" check of `show`.
- **Actions** (3.8). `commonSeeds` gives `appear`, `disappear`, `set`, `mark`, `focus`, `pulse`, `callout`, `title` and `camera`; the template adds its own; `Program` adds `scene`. Each seed says how it is timed (`Timing`): `lead` (0, 800), `t0`, `t1`, `packet`, `message` or `mover`. `schedule` places them, applies `retime`, makes waiting changes wait for the earliest arrival at their object, switches to 200 ms fades for reduced motion, and sorts by start, kind order, the order the step names targets, then scene order.
- **Frame** (3.8). `objectFrames` gives every object its visibility factor (and whether it is appearing or disappearing), dimming, status, badge, label, sublabel and mark as tweens, and its pulse rings. `commonFrame` gives titles, callouts and the camera, with what leaves from step N−1. The template adds its own parts (flow: open frames, packets, busy dots).
- **Drawing.** The view owns the layout and the SVG. The runtime owns the camera transform, the HUD, the clock and the scene cross-fade. A view is made for the container's shape (`ViewEnv.aspect`); when the container changes shape, the runtime asks `view.fits(aspect)` and makes a new view if not, and the picture is redrawn without animation (3.7). With reduced motion a camera change is a cross-fade: during the 200 ms fade the runtime draws a copy of the view's `content`, taken after each frame is drawn, at the old camera under the live picture at the new one. The copy is taken per frame so that the picture at (N, t) is the same by every route.
- **Size budget** (3.9). After a template's checks pass, `defineTemplate` asks its `size(scene)` hook for the size of the picture at `"all"` in label sizes, with advice on what to shorten, leave out or show with cameras, and `checkSizeBudget` warns above 110 by 60.

## 4. The template interface

A template is a folder `src/templates/<name>/` and one line in `src/templates/registry.ts`:

```ts
export { flow } from "./flow/index.js";
export { states } from "./states/index.js";
```

Its `index.ts` calls `defineTemplate` (`core/define.ts`) with a `TemplateSpec` (`core/template.ts`):

| Member | What it is |
|---|---|
| `name`, `summary`, `example` | The template name, the summary the catalog uses, and the file in `examples/` that is the catalog's example. `scripts/catalog.ts` reads all three from the registry, so a new template edits no shared file |
| `schema` | `sceneSchema(name, contentShape, stepShape)` from `core/schema.ts`. It is strict, emits JSON Schema with `z.toJSONSchema`, and lives in the template's folder so its catalog file can be emitted on its own |
| `normalise(parsed)` | Fills defaults. Returns the normalised scene that `validateScene` hands back |
| `check(parsed, scene, ctx)` | Cross-reference checks. Build the model, a `StepMachine`, call `machine.refs(sink).checkCommon(i, step)` for every step, then check the template's own fields |
| `engine(scene)` | A `SceneEngine`: `stepCount`, `kinds`, `seeds(step)`, `frame(step, t, timeline, motion)`, `leaving(step, t, motion)`, `createView(env)`. Build it on a `StepMachine` |
| `css` | Optional CSS for the template's own classes, under `.rv-root`, using the `--rv-*` tokens only. The runtime adds it after the shared theme, so a template never edits `render/theme.ts` |
| `size(scene)` | Optional. The size of the picture at `"all"` in label sizes, estimated without a DOM, with the advice for a scene that is too wide and one that is too high (3.9, 3.10 point 11). Flow: `flow/budget.ts` |

The view (`SceneView` in `core/template.ts`) answers per step, so a template whose places depend on the step can be built:

| Member | What it is |
|---|---|
| `element`, `world`, `content` | The view's group; the group the runtime moves with the camera; the group inside it that holds the picture (shown a second time during a reduced-motion camera cross-fade) |
| `bounds(region, { step, frame })` | The rect a camera region fits at that step, and the scale of what is in it |
| `anchor(id, { step, frame })` | Where a callout on `id` points at that step |
| `obstacles(step)` | What a callout must not cover at that step: rects of text (labels, titles, badges, glyphs, packet paths) and lines |
| `fits(aspect)` | Whether the view's layout still serves a container of that shape |
| `draw(frame, camera)` | Draw the frame; `camera` gives the zoom now, at the start and at the end of the move, and the move's progress |


### 4.1 Where each point of 3.10 plugs in

| 3.10 | Where |
|---|---|
| 1. Object types | `ObjectType` in `core/objects.ts`: `line`, `hideable`, and the `patch` keys with the statuses allowed. `line` must agree with `ends`; `ObjectIndex.seal` throws when it does not. `RefChecker.checkCommon` enforces `show`/`hide` and `set` from it, with hints. An object type that is visible only while a lasting field gives it a value: return `false` from the `gate` hook while it has none. `visibilityCarrier` then reports `{ kind: "template" }`, no `appear` or `disappear` is seeded, and the template's frame supplies the progress through the `carried(id, appearing)` callback of `machine.objectFrames`. An object that is visible but not drawn at a step (flow: everything outside an open node) is left out by the `drawn` hook; `state.drawn` is what references, `appear`/`disappear` and the picture use, and `drawnReason` explains it in issues. Tab order, selection item type and relation roles arrive with selection in V2 |
| 2. Lines | Give the object `ends`. Visibility, focus rules 3 and 4, and its own `appear`/`disappear` when an end changes are then automatic. Draw it with `LineView` (`render/line.ts`) |
| 3. Containers | List the container ids in `containers`. When the container of an object depends on the step, return it from the `containers(id, lasting)` hook; `StepGraph` then answers `containers` and `parts` for that step, and visibility, focus at any depth, the lit container, the "container is hidden" check of `show` and the reasons in issues all read it. A visibility change caused by a change of container is carried by the template (`{ kind: "template" }`). A part drawn at both steps keeps its own actions |
| 4. Step fields | Add them to the step shape of the schema. Lasting fields: the `lasting(previous, step, objects, index)` hook, applied before `show`, `hide`, `set`, `mark`, `camera`. What a lasting field derives (a status, a label) goes in the base layer; a key cleared with `set: { key: null }` returns to it. Before the `lasting` hook runs, every object is reset to its base layer, so the hook sees derived values and never `set` values. Momentary fields and one-step looks: the `moment(step, context)` hook, which receives `context.previous`, the state of step N−1. It leaves as momentary fields do: `leaveOpacity(t, motion)`. `resetsCamera` and `region` let a lasting field change the camera (flow's `open`) |
| 5. Never dimmed | Draw those things outside the per-object dimming: frames carry them in their own lists (flow's `packets`), and the HUD is never dimmed |
| 6. Action kinds | The `kinds` hook lists the template's kinds in order; `kindOrder` puts them between `token` and the table kinds. The `seeds` hook returns them with a `Timing` of `t0`, `t1` or `mover` (or `lead`, `packet`, `message` where the spec says so). To draw objects in its own way during `appear` and `disappear`, read `ObjectFrame.entering` and `visible` in the view. A status or mark change carried by one of the template's own actions: the `carries(id, key, context)` hook names the action |
| 7. Movers | `Timing` `{ at: "mover", segments: [{ duration, arrives: [ids] }], self }`. It starts at T1 (after any `appear`); every segment end is an arrival at each object it lists, and the end of the move is an arrival at `self`. A `set`, `mark` or `pulse` on that object waits automatically (`waitFor`). A change made by a template field waits too when its seed sets `waitFor`. `retime` keeps waiting changes on their arrival. A message's timing has no arrival. Ids in `arrives` and `self` share one map with object ids: a `self` that equals an object id makes changes on that object wait for the end of the move, so give a mover its own id |
| 8. Numbers as text | `numberText` in `core/words.ts` |
| 9. References | The `nameable(id, field)` hook of `RefChecker` narrows what a field may name, with its own message and hint. Unknown ids written `a->b` get a hint naming the lines that join `a` and `b` |
| 10. Selection text | V2 |
| 11. Limits | `core/limits.ts` for shared limits and the size budget; `countLimit`, `derivedLineId` and `checkParallelLines` in `core/check-common.ts`; the template's own limits in its folder, hard ones in the schema and recommended ones as warnings in `check`. The size budget: the `size` hook above |
| 12. Validation errors | `ctx.sink.error(path, message, hint)` in `check`. Paths are arrays; `formatPath` writes them. `validateVisual` rewrites them against the `Visual` |
| 13. Rows that open and close | Places that depend on the step live in the view, which answers `bounds` and `anchor` with `{ step, frame }`. The runtime fits the camera's start to `bounds(from, { step: N−1, frame })` and its end to `bounds(to, { step: N, frame })`, and moves between them by `common.camera.p`, which is 1 when the step has no `camera` action. So for a camera that follows rows moved by the template's own action (a `t0` seed of 800 ms), the view's `bounds` must read the rows' progress from `at.frame` and return the places of that moment: then the camera rides the rows with no `camera` action. With a `camera` action, `bounds` returns the new region at the places of N−1 while the camera moves and the rows carry it after that, as 3.10 point 13 says. Under reduced motion the camera cross-fades only if the template sets `common.camera.fade` from its rows action. No `region` hook is needed |

Last paragraph of 3.10, one place for each fact: draw bodies with the shared pieces of `render/facts.ts` (outline per mark, `GlyphSlot` for the status on the top-left and the mark on the bottom-left, `BadgeSlot` on the top-right, `dimOpacity` on the whole object), lines with `LineView`, and keep the classes of `render/theme.ts`. Section 13 is then met without new code.

### 4.2 Adding a template, step by step

1. Write the template's section of the spec first (`visuals/spec/<name>.md`), or have it.
2. Create `src/templates/<name>/` with `schema.ts`, `types.ts`, `normalise.ts`, `model.ts` (object types and the `ObjectIndex`), `state.ts` (the `TemplateHooks`), `check.ts`, `frame.ts`, `engine.ts`, `view.ts`, and `index.ts` calling `defineTemplate`. `flow/` is the worked example of every file; `test/machine.test.ts` shows a small template built only from the shared hooks, with a mover and a gated object.
3. Add one line to `src/templates/registry.ts`. Nothing else in `core`, `render` or `runtime` changes. If the template needs a shared change, it is a change to the contract and goes through the orchestrator.
4. Put its example scenes in `examples/`. The playground lists them, and `npm run shots` shoots them once the template is registered.
5. Tests go in `test/<name>-*.test.ts`. Copy the shape of `test/state.test.ts`, `test/actions.test.ts` and `test/frame.test.ts`: state at every step by every route, the action list and `minMs` of every step, frames at chosen moments, and the validation rules with a passing and a failing case each.

Templates that the spec plans but this build does not draw (`SPEC_TEMPLATES` minus the registered ones) validate with one warning on `template`, have only `title` actions, and are drawn as a placeholder card, so a deck that contains one still plays.

## 5. The flow template

| File | What it does |
|---|---|
| `schema.ts` | Nodes, edges, groups, `inside` (recursive), packets, `open` |
| `normalise.ts` | `direction`, `style`, edge ids, packet `tone`, empty `edges` and `groups` |
| `model.ts` | `FlowModel`: the `ObjectIndex` with the three object types, levels, the edges that join two nodes |
| `state.ts` | Hooks: `open` as the lasting field, packets as the moment, `gate` (inner objects need their node open), `drawn` (while a node is open, only the innermost open node, its inside and its stubs are drawn, SPEC 0.18), the camera region of an open node, the `open` and `packet` seeds |
| `check.ts` | Structure (duplicate ids, edge ends, levels, groups, depth, limits), then every step through `RefChecker` plus `open` and `send` |
| `frame.ts` | Object frames from the machine, plus the open morph (first half: the outside fades and the body becomes the frame; second half: the inside and the stubs fade in), the form of each edge (line or stub), packets with repeats, busy dots |
| `sizing.ts` | Node boxes for the longest label and sublabel at any step; edge label boxes with room for the mark glyph and the status glyph |
| `layout.ts` | Every level laid out by `layout/layered.ts` for the container's shape (rounded to steps of 1.25 around 16:9, so a small resize changes nothing). Every level is at scale 1: the frame of an open node hugs its inner flow at full size, centred on the node, with a title bar for the path of node labels and room for its stubs. Silhouette attach points, corner reserves for ports, packet corridors per edge |
| `budget.ts` | The size estimate of 3.9: the layout for 16:9 with the estimating measure, for the top level and every frame a step opens, in the picture the runtime draws: padding and the step-title inset included |
| `view.ts` | Six silhouettes, kind glyphs, corner signs, the open frame and its title bar at one scale, stubs, groups, packets. One opacity per object. The error hatch is a pattern of this instance, held at its screen spacing at every zoom |
| `style.ts` | The packet tones |

`layout/layered.ts` in short:

1. **Ranks, groups first.** Every group, and every node outside a group, is a unit. Units are ranked along the main direction by longest path, with cycles broken by depth-first search in scene order; then the members of each group are ranked inside it. A group occupies a contiguous band of ranks. Units with no edges are spread over the ranks instead of stacked in one.
2. **Folding.** With the container's shape given, the ranks may be cut into bands stacked across the main direction (rows for `right`, columns for `down`). A cut may fall inside a group: the group is then drawn as a frame in two parts, one in each band, each with the title. The candidate plans fill bands greedily up to a common width, cutting at the last unit boundary when that keeps the band at least 60 % full, so that adding a node at the end changes the last band only. The plan with the best predicted zoom at `"all"` wins; within 2 %, the one with fewer edges between bands, then fewer cuts inside groups, then fewer bands. A fold must gain 8 % once the labels already reach 11 px. An edge between bands leaves its band at the far end, runs in a lane outside the picture and through the gutter between the bands, and enters the next band at its start. For `right` its label sits on the gutter run, so that a fold does not add a label column to the band.
3. **Slots.** Every edge gets a slot in each half-rank it crosses, as wide as the corridor its packets need. Its label takes the slot nearest its middle, so a label never shares space with a node or another label, and the line runs straight under the whole width of its label (beside it, for `down`).
4. **Groups as rigid blocks.** The members of a group, with the slots of edges inside it, are placed relative to each other first; the block then moves as one. A line that passes a block stays on one side of it. For `down`, the title of a frame keeps its own span in the first rank of the frame, so lines enter the frame beside the title, not through it.
5. **Order and position.** Barycentre sweeps with crossing counts and adjacent swaps; cross positions by constrained relaxation toward neighbours; then long edges are pulled straight onto the ports at their ends wherever their neighbours leave room.
6. **Ports.** Edges at one side of a node are at least 20 apart, clear of the corner signs (status, mark, badge, open sign); the node's side grows when they do not fit. A person keeps its ports on its figure and spreads them closer instead. Each edge ends on the node's silhouette, not its box.
7. **Routes.** Straight runs with rounded corners. A bend happens only between ranks, outside every node and label it would touch and outside every frame it does not belong to; bends that share a gap get lanes ordered so they do not cross each other.

Packets travel centred on their own line, drawn above the nodes, at full opacity for their whole flight. The fraction of 3.8 is taken of the part of each hop a packet can occupy, from the outline of the node it leaves to the outline of the node it reaches, less half the packet; at a node it passes, the packet steps across the node. A halo of the background around the packet keeps what it passes over legible around it. Slots along edges that carry packets are widened so that packets ride clear of neighbouring lines. With reduced motion a still packet sits at the end of its path, against the outline of its last node.

Text wraps only at spaces. A word wider than the wrap width keeps its line, and the box around it grows.

`test/fixtures/model-written/` holds flow scenes written by the generation kit's model. They have longer labels and less tidy structure than the hand-written examples; the layout tests and `npm run shots` (as `shots/model-<name>/`) use them.

## 6. Time, clock and performance notes

- The clock is the only source of `t`. `seek` sets it and stops it; `resume`, and a `setStep`, `next` or `prev` that changes the step, start it. Frames are requested only while something moves (the run, its repeats, loops), so a settled picture costs nothing.
- `viz.steps` is built from `Program.stepInfo` with the retiming of each step; the current step keeps the retiming it started with until its next `seek` or step change.
- Attribute writes go through a per-element cache (`render/svg.ts`), so a frame writes only what changed. Lines keep one width at any zoom (`vector-effect: non-scaling-stroke`). Every level is drawn at scale 1 and the camera caps the zoom at 1.35, so no glyph or text grows past that.
- Callout placement runs once per step and container size, against `view.obstacles(step)` in screen space. A callout lies wholly inside the picture. Covering text, covering its own object, crossing text with its leader, and crossing another callout or another callout's leader are excluded unless nothing else is possible; it tries five distances in sixteen directions around the object, then a grid over the whole picture.
- The layout of a 30-node level takes about 0.1 to 0.2 s; the size estimate of a scene is cached by its content, so validating the same scene again is free. `mount` validates once and hands the validated scene to the runtime.
- Text sizes come from `TEXT` in `render/fonts.ts`; the CSS reads them from there. The smallest label (13 px: node, edge and frame labels, packet labels and stub names) sets the size budget: a scene passes when, at `"all"` in 1280 × 720 with the runtime's padding and step-title inset, that label is drawn at 11 px or more; sublabels and badges are 12 px, so they are then at 10 px or more. `core/picture.ts` holds the reference picture, its padding and the zoom cap for the runtime and the layout alike.

## 7. Delivery to the core

`src/delivery.ts` is SPEC section 12: `mount(container, visual, options)`, `goTo` (with the 900 ms bound or `fullLength`), `validateVisual` (issue paths against the `Visual`; a template this build does not draw is an error). `src/catalog.ts` builds `catalog.json` and `catalog/<name>.json` from the registry: `dataSchema` is the template's scene schema without `template` and `steps`, `stepSchema` its step schema, both through `z.toJSONSchema`, and the example is `examples/flow-two-databases.json` split into `data` and `steps`. How the core embeds it: `INTEGRATION.md`.
