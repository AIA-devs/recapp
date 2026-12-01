# Visuals library: architecture

How the code in `visuals/src` is put together, what data moves between its parts, and exactly how a new template is added. The contract is `visuals/SPEC.md`; this file explains the code that implements it. Section numbers below refer to the spec.

## 1. Commands

| Command | What it does |
|---|---|
| `npm run build` | Type check, build `dist/visuals.js` (one ES module, no bundler needed, no network requests, importable in Node without a DOM), then write `catalog.json` and `catalog/<name>.json` (`scripts/catalog.ts`) |
| `npm test` | Vitest, no browser. DOM tests use happy-dom with a fake clock (`test/host.ts`) |
| `npm run test:browser` | Builds, then runs `scripts/browser.ts` in headless Chromium: click, shift-click, edge labels, drag, wheel, keyboard, opening and closing by the viewer and with the back control, a rectangle over inner objects, a page that uses only `mount`, `goTo` and `destroy`, and a page that drives an example only through `seek`, frame by frame against the library's own playback. Screenshots of the selection signs in both themes go to `shots/browser/` |
| `npm run lint` | ESLint over `src`, `test`, `scripts`, `playground`, zero warnings allowed |
| `npm run playground` | Vite dev server for `playground/`: example picker, steps, scrubber, play and pause, rate, theme, motion, the step's `say` and actions |
| `npm run shots` | Builds, then screenshots every example in `examples/` and every scene in `test/fixtures/model-written/` (as `model-<name>`) and in `test/fixtures/review-picture/` (as `stress-<name>`) whose scenes this build draws: step −1, then every step in both themes, at 25 %, 50 % and 75 % of the run and at its end, into `shots/<name>/<step>-<theme>-<moment>.png`. `npm run shots -- <filter>` shoots only matching names |
| `npm run perf` | Builds, then plays a generated scene at the hard limits of one level (30 nodes, 60 edges, 8 groups, 8 packets and 6 callouts per step), the reviewers' two hard-limit scenes, a two-level open scene and `flow-order-emails` in headless Chromium, and reports creation time, frame cost, frame rate and the frames over 25 ms during focus fades, camera moves and opening |
| `npx tsx scripts/layout-metrics.ts` | The layout numbers of the listed scenes at `"all"`: label px, size estimate, total line length in label sizes, lines longer than half the picture's width plus height, crossings, frames drawn in parts, bands, and the share of the picture used; and the packet hops without room over every flow scene of `examples/` and both fixture folders. `--root <tree>` measures another source tree (an older commit), `--size WxH` another container, `--only <name>` one scene, `--candidates <name>` every candidate the layout weighed |
| `npx tsx scripts/preview.ts --out <dir> [--size=WxH] <scene.json>[#16] …` | Screenshots step −1 of each scene through `dist/visuals.js` (build first); `#16` cuts labels to 16 characters |

## 2. Modules

```
src/
  index.ts                 public exports: createViz, validateScene, listSteps, VizValidationError,
                           mount, validateVisual (section 12 of the spec)
  scenes.ts                validateScene, listSteps, programFrom with this build's templates: the only place
                           that hands the registry to core
  delivery.ts              mount, goTo with its 900 ms bound, onSelect, validateVisual with paths against the Visual,
                           describeElement
  catalog.ts               catalog.json and catalog/<name>.json from the registry and the templates' schemas
  core/                    everything that is the same for every template, and has no DOM
    issues.ts              Issue, IssueSink, issue paths ("steps[3].send[0].path[1]"), VizValidationError
    words.ts               quoting, "did you mean", numberText (3.10 point 8)
    limits.ts              the limits table of 3.9
    text-units.ts          the text constants of 3.9 (UNITS), uiUnits and monoUnits: the width of a text in label sizes
    schema.ts              shared zod pieces: ids, ref, data, change, patches, callouts,
                           the common step fields, sceneSchema(template, content, steps), the deck
    zod-issues.ts          turns zod issues into issues a model can repair from
    check-common.ts        recommended-limit warnings, step counts
    validate.ts            validateSceneWith(input, templates): scene or deck, unknown and not-yet-drawn templates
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
    program.ts             a scene or deck as flat steps, the `scene` action; given an engine for each scene
    selection.ts           the selection hook a template fills (SelectionSource, ItemFacts, Drill), the payload and
                           its text (section 10), which element onSelect names, describeIn
    view-state.ts          restate: a step's state with another value of a lasting field (the viewer's open node)
  layout/
    geometry.ts            points, rects, cubic curves, polylines, piecewise paths
    layered.ts             layered layout with groups, label slots, folding into bands for the picture's
                           shape, ports, routed bends, usable by any graph template
  render/                  DOM, shared by every template
    fonts.ts, measure.ts   text styles, canvas text measurement, wrapping
    estimate.ts            estimateMeasure: the width of each character as Chromium draws it, for every layout-based estimate
    svg.ts                 element creation and cached attribute writes
    text.ts                TextBlock: wrapped, struck, cross-faded text
    glyphs.ts              kind glyphs, status glyphs, mark glyphs, the open sign, the chevron
    facts.ts               GlyphSlot, BadgeSlot, dimming, body outlines: one place for each fact
    line.ts                LineView: the whole look of a line (section 13, "Edges and messages")
    signs.ts               selection, hover, keyboard focus and pointing drawn in screen space for any Shape;
                           the back control, the rectangle, the hover note and the pointing bubble
    theme.ts               the four colours and the shared classes, on `.rv-root[data-theme]` only
  runtime/
    viz.ts                 createViz: the clock, setStep/seek/retime, events, deck cross-fade, resize
    camera.ts              fitting a region, the zoom path between two views
    hud.ts                 the step title and callouts, drawn in screen space and placed clear of objects
    viewer.ts              Viewer: the selection, the viewer's view (opened nodes, pan, zoom, fit), pointing, hover,
                           keyboard focus, hit testing, the select event and onSelect
    input.ts               Input: pointer, wheel, pinch and keyboard gestures, a click that enters a node, one interact per gesture
  templates/
    registry.ts            one export line per template
    index.ts               TEMPLATES (what this build draws), SPEC_TEMPLATES (what the spec plans)
    placeholder.ts         drawn for a planned template that this build does not draw yet
    flow/                  the flow template (section 5)
```

`core` imports no template: `scenes.ts` passes it the registry (`TemplateCatalog`, `EngineFor`). A test can therefore build a `Program` with a template of its own and play it with `createVizFromProgram`, as `test/rows-template.ts` does. `core` never touches the DOM, so `validateScene`, `listSteps` and every state, action and frame can be computed and tested in Node. `render` and `runtime` are the only places with DOM code, and they touch it only when `createViz` is called.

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
        └─ viewer: view.shapes(at) ─ the signs of section 13 in screen space, hit testing

selection, without a DOM
  engine.selection (the template's hook) ─ scopeAt(step, open) ─ buildPayload ─ text
        ├─ viz: select, getSelection, the select event, onSelect after a gesture (runtime/viewer.ts)
        └─ describeElement(visual, id, step): the same element for the core's server (delivery.ts)
```

- **State** (3.3). `foldStates` builds the state of step −1 and of every step once, in order, from the scene alone: the template's lasting fields first, then `show`, `hide`, `set`, `mark`, `camera`. Momentary fields are attached to their own step and never carried. A jump to any step reads the precomputed state, so forward, backward and random jumps cannot differ.
- **Visibility** (3.5). `computeVisible`: not hidden itself, every container visible, both ends of a line visible, and the template's `gate`. `placed` is the same without the gate, for the "container or end is hidden" check of `show`.
- **Actions** (3.8). `commonSeeds` gives `appear`, `disappear`, `set`, `mark`, `focus`, `pulse`, `callout`, `title` and `camera`; the template adds its own; `Program` adds `scene`. Each seed says how it is timed (`Timing`): `lead` (0, 800), `t0`, `t1`, `packet`, `message` or `mover`. `schedule` places them, applies `retime`, makes waiting changes wait for the earliest arrival at their object, switches to 200 ms fades for reduced motion, and sorts by start, kind order, the order the step names targets, then scene order.
- **Frame** (3.8). `objectFrames` gives every object its visibility factor (and whether it is appearing or disappearing), dimming, status, badge, label, sublabel and mark as tweens, and its pulse rings. `commonFrame` gives titles, callouts and the camera, with what leaves from step N−1. The template adds its own parts (flow: open frames, packets, busy dots).
- **Drawing.** The view owns the layout and the SVG. The runtime owns the camera transform, the HUD, the clock and the scene cross-fade. While a camera move plays (0 < p < 1, the clock running, no scene cross-fade, full motion), the runtime keeps the world transform at the camera the move starts from and moves the whole `svg.rv-svg` with a CSS transform and `will-change: transform`, so the browser composites the move instead of painting the picture again in each frame; the HUD group inside the svg gets the inverse transform, so titles and callouts stay put. At the end of the move, on `pause` and on `seek`, the world transform takes the real camera and the CSS transform and `will-change` are removed, so the picture is rasterised sharp again. During the move the picture is the raster of its first frame, scaled, so a zoom-in is slightly soft until it ends. A view is made for the container's shape (`ViewEnv.aspect`); when the container changes shape, the runtime asks `view.fits(aspect)` and makes a new view if not, and the picture is redrawn without animation (3.7). With reduced motion a camera change is a cross-fade: during the 200 ms fade the runtime draws a copy of the view's `content`, taken after each frame is drawn, at the old camera under the live picture at the new one. The copy is taken per frame so that the picture at (N, t) is the same by every route.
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
| `shapes(at)` | Optional, for selection: where each drawn object is, see 4.2 |
| `back(at)` | Optional, for templates with a drill: the left end of the title bar of the innermost open frame, where the runtime puts the back control |


### 4.1 Where each point of 3.10 plugs in

| 3.10 | Where |
|---|---|
| 1. Object types | `ObjectType` in `core/objects.ts`: `line`, `hideable`, and the `patch` keys with the statuses allowed. `line` must agree with `ends`; `ObjectIndex.seal` throws when it does not. `RefChecker.checkCommon` enforces `show`/`hide` and `set` from it, with hints. An object type that is visible only while a lasting field gives it a value: return `false` from the `gate` hook while it has none. `visibilityCarrier` then reports `{ kind: "template" }`, no `appear` or `disappear` is seeded, and the template's frame supplies the progress through the `carried(id, appearing)` callback of `machine.objectFrames`. An object that is visible but not drawn at a step (flow: everything outside an open node) is left out by the `drawn` hook; `state.drawn` is what references, `appear`/`disappear` and the picture use, and `drawnReason` explains it in issues. Tab order, the selection item type, extra item fields, relation roles and the label of an object with none: the selection hook of 4.2 |
| 2. Lines | Give the object `ends`. Visibility, focus rules 3 and 4, and its own `appear`/`disappear` when an end changes are then automatic. Draw it with `LineView` (`render/line.ts`) |
| 3. Containers | List the container ids in `containers`. When the container of an object depends on the step, return it from the `containers(id, lasting)` hook; `StepGraph` then answers `containers` and `parts` for that step, and visibility, focus at any depth, the lit container, the "container is hidden" check of `show` and the reasons in issues all read it. A visibility change caused by a change of container is carried by the template (`{ kind: "template" }`). A part drawn at both steps keeps its own actions |
| 4. Step fields | Add them to the step shape of the schema. Lasting fields: the `lasting(previous, step, objects, index)` hook, applied before `show`, `hide`, `set`, `mark`, `camera`. What a lasting field derives (a status, a label) goes in the base layer; a key cleared with `set: { key: null }` returns to it. Before the `lasting` hook runs, every object is reset to its base layer, so the hook sees derived values and never `set` values. Momentary fields and one-step looks: the `moment(step, context)` hook, which receives `context.previous`, the state of step N−1. It leaves as momentary fields do: `leaveOpacity(t, motion)`. `resetsCamera` and `region` let a lasting field change the camera (flow's `open`) |
| 5. Never dimmed | Draw those things outside the per-object dimming: frames carry them in their own lists (flow's `packets`), and the HUD is never dimmed |
| 6. Action kinds | The `kinds` hook lists the template's kinds in order; `kindOrder` puts them between `token` and the table kinds. The `seeds` hook returns them with a `Timing` of `t0`, `t1` or `mover` (or `lead`, `packet`, `message` where the spec says so). To draw objects in its own way during `appear` and `disappear`, read `ObjectFrame.entering` and `visible` in the view. A status or mark change carried by one of the template's own actions: the `carries(id, key, context)` hook names the action |
| 7. Movers | `Timing` `{ at: "mover", segments: [{ duration, arrives: [ids] }], self }`. It starts at T1 (after any `appear`); every segment end is an arrival at each object it lists, and the end of the move is an arrival at `self`. A `set`, `mark` or `pulse` on that object waits automatically (`waitFor`). A change made by a template field waits too when its seed sets `waitFor`. `retime` keeps waiting changes on their arrival. A message's timing has no arrival. Ids in `arrives` and `self` share one map with object ids: a `self` that equals an object id makes changes on that object wait for the end of the move, so give a mover its own id |
| 8. Numbers as text | `numberText` in `core/words.ts` |
| 9. References | The `nameable(id, field)` hook of `RefChecker` narrows what a field may name, with its own message and hint. Unknown ids written `a->b` get a hint naming the lines that join `a` and `b` |
| 10. Selection text | `ItemFacts` in 4.2: `noun` and `where` make the first sentence, `sentences` adds the template's own, `told` names the roles the first sentence already tells |
| 11. Limits | `core/limits.ts` for shared limits and the size budget; `countLimit`, `derivedLineId` and `checkParallelLines` in `core/check-common.ts`; the template's own limits in its folder, hard ones in the schema and recommended ones as warnings in `check`. The size budget: the `size` hook above |
| 12. Validation errors | `ctx.sink.error(path, message, hint)` in `check`. Paths are arrays; `formatPath` writes them. `validateVisual` rewrites them against the `Visual` |
| 13. Rows that open and close | Places that depend on the step live in the view, which answers `bounds` and `anchor` with `{ step, frame }`. The runtime fits the camera's start to `bounds(from, { step: N−1, frame })` and its end to `bounds(to, { step: N, frame })`, and moves between them by `common.camera.p`, which is 1 when the step has no `camera` action. So for a camera that follows rows moved by the template's own action (a `t0` seed of 800 ms), the view's `bounds` must read the rows' progress from `at.frame` and return the places of that moment: then the camera rides the rows with no `camera` action. With a `camera` action, `bounds` returns the new region at the places of N−1 while the camera moves and the rows carry it after that, as 3.10 point 13 says. Under reduced motion the camera cross-fades only if the template sets `common.camera.fade` from its rows action. No `region` hook is needed |

Last paragraph of 3.10, one place for each fact: draw bodies with the shared pieces of `render/facts.ts` (outline per mark, `GlyphSlot` for the status on the top-left and the mark on the bottom-left, `BadgeSlot` on the top-right, `dimOpacity` on the whole object), lines with `LineView`, and keep the classes of `render/theme.ts`. Section 13 is then met without new code.

### 4.2 Selection: the one hook a template fills

Selection, the payload of section 10, `onSelect`, `select`, `point`, `fit`, Tab, hover and `describeElement` all come from one hook in two parts. The engine gives the facts, the view gives the places. Nothing else in `core`, `render` or `runtime` knows a template's object types.

**The engine: `selection: SelectionSource`** (`core/selection.ts`), a member of `SceneEngine`:

| Member | What it gives |
|---|---|
| `state(step, id?)` | The `StepState` of the step: `machine.state(step)`. `id` names the object it is asked for, so that a scene of several templates can answer with the state of that object's template |
| `order(drawn)` | The Tab order of what is drawn (section 10, Gestures). It also orders the items of the payload and decides which element `onSelect` names |
| `label(id, state)` | The label at the step, or the label section 10 gives an object without one (an edge is `"<from> → <to>"`) |
| `facts(id, at)` | One item's `ItemFacts`, see below; `undefined` for an id that is not selectable |
| `picture()` | Optional: the words in parentheses in the first sentence of the text; the scene's `template` when left out (a composition writes `flow beside code`) |
| `drill` | Optional: only for a template whose lasting field opens what holds objects, as `open` does in flow |

`facts(id, at)` receives `at`: the step, its state, `drawn` (what the picture draws, with the viewer's view applied), `openPath` and `label(id)`. It returns:

| Field | Meaning |
|---|---|
| `type`, `kind` | The item type of section 10 and, for nodes and participants, the kind |
| `note`, `ref`, `data` | From the definition of the object |
| `extra` | The extra item fields of the type: edge and message `style`, `from`, `to`; cell `value`, `previous`; row `cells` |
| `relations` | The roles of section 10, each `{ role, id, label, via?, viaLabel? }`. List a target only when `at.drawn` has it |
| `packets` | What moves along or through the object at this step: `{ label, tone }[]`. A template with no packets leaves it out |
| `mark` | Optional: the mark the object is drawn with, when that is not its own (a table cell takes its row's or its column's, section 8); `state.mark` of the item |
| `noun`, `where`, `sentences`, `told`, `after` | The text pattern (3.10 point 10). The first sentence is `<noun> "<label>" (id <id>), "<sublabel>", <where…>.`; the core adds status, badge, mark and focus, then the note, the code, the facts, the template's `sentences`, one sentence per relation role not named in `told`, the packets, the callouts, and last the lines of `after` |

Status, badge, mark, emphasis, callouts, `sublabel`, the header and the narration come from the state and the scene, so the template does not repeat them.

A scene of several templates (`visuals/spec/composition.md`, a later stage) needs no change to this hook: its engine gives a `SelectionSource` that sends each id to the source of the object's template, adds `template` and `panel` to the item through `extra`, `tied-to` and the other new relations to `relations`, the tie lines through `after`, orders Tab panel by panel, and names the picture with `picture()`. `describeElement` (`describeAt`) and `point` use the drill: an object the viewer reaches only by opening or closing nodes is described in the view that draws it, and `point` opens a path but never closes a node.

**The view: `shapes(at)`** (`core/template.ts`), a member of `SceneView`, returns every drawn object as one or more `Shape`s in world coordinates, in paint order, bottom first. Hit testing takes the last shape under the pointer, so lines listed after their groups win over the group, and nodes listed after their lines win over the line's end.

| Form | For | Signs (section 13) |
|---|---|---|
| `{ form: "body", rect, radius }` | Bodies and frames: nodes, groups, participants, stages, lanes, tables | Rings and brackets outside the rect |
| `{ form: "line", points, areas }` | Lines: edges, messages. `areas` are extra rects that select the line, such as its label | Halos along the points, brackets across the ends |
| `{ form: "inset", rect }` | Table parts: rows, columns, cells | Rings inside the rect: selection and hover 4 picture units in, between a cell's own mark outline (2 in) and its value; focus and pointing at the edge |

A frame of the template that carries `objects: Map<id, { visible }>` (every frame built on `machine.objectFrames` does) fades the signs with the object. The signs, the rectangle, the hover note, the pointing bubble and the back control are drawn by the runtime (`render/signs.ts`), so every template looks the same.

**The drill** (flow only so far): `openable(id)`, `holders(id)` (the nodes that must be open for `id` to be drawn, outermost first), `open(step)` (the innermost node the step opens), `drawn(step, open)` and `frame(step, t, timeline, motion, view)`, the frame with the viewer's open node, morphing from `view.from` to `view.to` by `view.p`. `core/view-state.ts` `restate` re-derives a step's state for another lasting value, so `drawn` is a few lines.

**Flow as the model** (`templates/flow/select.ts`): `flowSelection(engine)` with `order` (levels by depth, then groups, nodes, edges), `labelOf`, and one facts function per object type (`nodeFacts`, `edgeFacts`, `groupFacts`); `flowShapes(engine, layout, at)` reads the layout's rects, frames, group parts, edge routes and stubs; `FlowViewer` is the drill. The engine sets `this.selection = flowSelection(this)` and the view adds `shapes(at) { return flowShapes(this.engine, this.layout, at); }`.

`sequence`, `pipeline` and `table` each have their `select.ts` the same way, without a drill. The table lists for each table its body, then its columns, rows and cells as inset shapes, so a value selects its cell, the header its column, the left gutter its row and the title bar the table. For a template without a drill, such as `sequence`, the whole hook is about this much:

```ts
readonly selection: SelectionSource = {
  state: (step) => this.machine.state(step) as AnyState,
  order: (drawn) => [...participants, ...messages].filter((id) => drawn.has(id)),
  label: (id, state) => state.objects.get(id)?.label ?? id,
  facts: (id, at) => (isMessage(id) ? messageFacts(id, at) : participantFacts(id, at)),
};

shapes(at: ViewAt): Shape[] {
  return [...this.participantRects(at).map(([id, rect]) => ({ id, form: "body", rect, radius: 9 })), ...this.messageLines(at).map(([id, points, label]) => ({ id, form: "line", points, areas: [label] }))];
}
```

Tests: `test/selection.test.ts` shows the payload of every object type of flow and the Tab order without a DOM, `test/selection-sequence.test.ts`, `selection-pipeline.test.ts` and `selection-table.test.ts` the same for those templates with their gestures (helpers in `test/selection-rig.ts`); `test/viewer.test.ts` drives the gestures in happy-dom and checks that `describeElement` and `onSelect` give the same element for every object.

### 4.3 Adding a template, step by step

1. Write the template's section of the spec first (`visuals/spec/<name>.md`), or have it.
2. Create `src/templates/<name>/` with `schema.ts`, `types.ts`, `normalise.ts`, `model.ts` (object types and the `ObjectIndex`), `state.ts` (the `TemplateHooks`), `check.ts`, `frame.ts`, `engine.ts`, `view.ts`, and `index.ts` calling `defineTemplate`. `flow/` is the worked example of every file; `test/machine.test.ts` shows a small template built only from the shared hooks, with a mover and a gated object.
3. Give the engine a `selection` member and the view a `shapes` method (4.2).
4. Add one line to `src/templates/registry.ts`. Nothing else in `core`, `render` or `runtime` changes. If the template needs a shared change, it is a change to the contract and goes through the orchestrator.
5. Put its example scenes in `examples/`. The playground lists them, and `npm run shots` shoots them once the template is registered.
6. Tests go in `test/<name>-*.test.ts`. Copy the shape of `test/state.test.ts`, `test/actions.test.ts` and `test/frame.test.ts`: state at every step by every route, the action list and `minMs` of every step, frames at chosen moments, and the validation rules with a passing and a failing case each.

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

1. **Ranks, two ways.** `units`: every group, and every node outside a group, is a unit; units are ranked along the main direction by longest path, with cycles broken by depth-first search in scene order, and the members of each group are ranked inside it, so a group occupies a contiguous span of ranks and its frame is compact. `global`: every node is ranked on its own, across groups, which gives fewer ranks and shorter lines when groups interleave. Both end with median balancing: a node moves to the median rank its neighbours want, within the ranks its edges allow. Units with no edges are spread over the ranks instead of stacked in one.
2. **Folding.** With the container's shape given, the ranks may be cut into bands stacked across the main direction (rows for `right`, columns for `down`). The bands read as a serpentine: every second band runs the other way (it is laid out mirrored, with the group titles kept at the start of their frames), so the line that joins a band to the next is short. An edge between neighbouring bands drops through the gutter from a port pinned at the end of its source's rank to one pinned at the start of its target's rank; an edge that skips bands runs in a lane outside the picture and through the gutters. A cut may fall inside a group: the group is then drawn as a frame in parts, one in each band, each with the title. Candidate plans fill bands greedily up to a common width, cutting at the last unit boundary when that keeps the band at least 60 % full.
3. **Choosing.** For each rank mode, the single band and the best estimated folds are laid out for real and scored by their lines: total length (in label sizes), lines longer than half the picture's width plus height (40 each), proper crossings (10 each), frames drawn in parts (80 each) and the empty area of frames (0.15 per label size squared, beyond three times what their nodes cover). Text size counts only as a condition: among the candidates whose labels reach 11 px at `"all"` in the reference picture, those within 0.67 of the largest text are eligible, and the one with the easiest lines wins; scores within 5 % (plus 4) count as equal, and then the larger text wins. When nothing reaches 11 px, the largest text wins, with ties within 5 % broken by the lines. A fold is laid out only when the single band misses 11 px or the fold's estimate is 1.5 times larger. Above 20 nodes only one rank mode is tried (`units` when there are groups) with one fold. For scoring, a route is the polyline through the ends of its pieces (corners are 8 px arcs).
4. **Slots.** Every edge gets a slot in each half-rank it crosses, as wide as the corridor its packets need. Its label takes the slot nearest its middle, so a label never shares space with a node or another label, and the line runs straight under the whole width of its label (beside it, for `down`).
5. **Groups as rigid blocks.** The members of a group, with the slots of edges inside it, are placed relative to each other first; the block then moves as one. A line that passes a block stays on one side of it. For `down`, the title of a frame keeps its own span in the first rank of the frame, so lines enter the frame beside the title, not through it.
6. **Order and position.** Barycentre sweeps with crossing counts and adjacent swaps; cross positions by constrained relaxation toward neighbours; then long edges are pulled straight onto the ports at their ends wherever their neighbours leave room.
7. **Ports.** Edges at one side of a node are at least 20 apart, clear of the corner signs (status, mark, badge, open sign); the node's side grows when they do not fit. A person keeps its ports on its figure and spreads them closer instead. Each edge ends on the node's silhouette, not its box.
8. **Room for packets.** An edge that carries packets asks for a run (`LayoutEdge.run`): the length between the outlines of its ends is at least the packet's extent along the line (its width for `right`, its height for `down`), its clearance at both ends and 16 px to travel. The main positions of the ranks grow where a run needs it, so every hop of every packet path has room (section 13, Packets); `scripts/layout-metrics.ts` counts the hops without it.
9. **Routes.** Straight runs with rounded corners. A bend happens only between ranks, outside every node and label it would touch and outside every frame it does not belong to; bends that share a gap get lanes ordered so they do not cross each other.

Packets travel centred on their own line, drawn above the nodes, at full opacity for their whole flight. The fraction of 3.8 is taken of the part of each hop a packet can occupy, from the outline of the node it leaves to the outline of the node it reaches, less half the packet; at a node it passes, the packet steps across the node. A halo of the background around the packet keeps what it passes over legible around it. Slots along edges that carry packets are widened so that packets ride clear of neighbouring lines. With reduced motion a still packet sits at the end of its path, against the outline of its last node.

Text wraps only at spaces. A word wider than the wrap width keeps its line, and the box around it grows.

`test/fixtures/model-written/` holds flow scenes written by the generation kit's model. They have longer labels and less tidy structure than the hand-written examples; the layout tests and `npm run shots` (as `shots/model-<name>/`) use them.

## 6. Time, clock and performance notes

- The clock is the only source of `t`. `seek` sets it and stops it; `resume`, and a `setStep`, `next` or `prev` that changes the step, start it. Frames are requested only while something moves (the run, its repeats, loops), so a settled picture costs nothing.
- `viz.steps` is built from `Program.stepInfo` with the retiming of each step; the current step keeps the retiming it started with until its next `seek` or step change.
- Attribute writes go through a per-element cache (`render/svg.ts`), so a frame writes only what changed. Lines keep one width at any zoom (`vector-effect: non-scaling-stroke`). Every level is drawn at scale 1 and the camera caps the zoom at 1.35, so no glyph or text grows past that.
- Callout placement runs once per step and container size, against `view.obstacles(step)` in screen space. A callout lies wholly inside the picture. It tries five distances in sixteen directions around the object, then a grid over the whole picture (32 px, finer in a small picture: a 24th of its shorter side, at least 8 px). The costs are in tiers: covering its own object, covering an object its step focuses on or crossing it with the leader, and covering another callout or another callout's leader are excluded unless nothing else is possible; then covering any node, label, sign, frame title or packet (each object covered, then the area covered); then its leader crossing text; then crossing lines; then distance. So a callout covers nothing when a place without that exists, and otherwise the fewest objects, as little of them as it can. When every place at the full wrap width (236 px) covers something, it tries 176, 132 and 100 px. `scripts/callout-metrics.ts` counts, in Chromium, the callouts that cover a node, an edge label or a focused object at 390 × 700, 390 × 300 and 1280 × 720, and `npm run shots` shoots the examples and the model-written fixtures at the two narrow sizes.
- The layout of a 30-node level lays out a single band and one fold and scores both: about 0.12 to 0.22 s in Node, warm (0.07 to 0.1 s before the candidates); validating the hard-limit scene cold takes about 0.5 to 0.75 s on a loaded machine; the size estimate of a scene is cached by its content, so validating the same scene again is free. `mount` validates once and hands the validated scene to the runtime.
- Text sizes come from `TEXT` in `render/fonts.ts`; the CSS reads them from there. The smallest label (13 px: node, edge and frame labels, packet labels and stub names) sets the size budget: a scene passes when, at `"all"` in 1280 × 720 with the runtime's padding and step-title inset, that label is drawn at 11 px or more; sublabels and badges are 12 px, so they are then at 10 px or more. `core/picture.ts` holds the reference picture, its padding and the zoom cap for the runtime and the layout alike.

## 7. Delivery to the core

`src/delivery.ts` is SPEC section 12: `mount(container, visual, options)`, `goTo` (with the 900 ms bound or `fullLength`), `onSelect` (called by the viewer after a gesture that changed the selection), `validateVisual` (issue paths against the `Visual`; a template this build does not draw is an error), and `describeElement(visual, id, step?)`, which builds the same element as `onSelect` from the template's selection hook, without a DOM. `src/catalog.ts` builds `catalog.json` and `catalog/<name>.json` from the registry: `dataSchema` is the template's scene schema without `template` and `steps`, `stepSchema` its step schema, both through `z.toJSONSchema`, and the example is `examples/flow-two-databases.json` split into `data` and `steps`. How the core embeds it: `INTEGRATION.md`.
