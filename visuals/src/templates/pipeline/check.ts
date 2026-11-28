import { checkObjectFields, checkStepCount, countLimit, warnLength } from "../../core/check-common.js";
import { formatPath, type IssueSink, type PathPart } from "../../core/issues.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { CheckContext } from "../../core/template.js";
import { didYouMean, quote, quoteList } from "../../core/words.js";
import { PIPELINE_LIMITS } from "./limits.js";
import { END, PipelineModel, START } from "./model.js";
import type { PipelineSceneInput } from "./schema.js";
import { pipelineHooks } from "./state.js";
import type { PipelineScene } from "./types.js";

function checkStructure(model: PipelineModel, scene: PipelineScene, sink: IssueSink): void {
  for (const duplicate of model.index.duplicates) {
    sink.error([...duplicate.path, "id"], `The id ${quote(duplicate.id)} is already used at ${formatPath(duplicate.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  }
  countLimit(sink, ["stages"], scene.stages.length, PIPELINE_LIMITS.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const lanes = scene.lanes;
  if (lanes !== undefined) countLimit(sink, ["lanes"], lanes.length, PIPELINE_LIMITS.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane.");
  warnLength(sink, ["item"], scene.item, PIPELINE_LIMITS.item, "The item");
  const laneIds = (lanes ?? []).map((lane) => lane.id);
  const stageIds = scene.stages.map((stage) => stage.id);
  if (lanes !== undefined && lanes.length === 0) {
    sink.error(["lanes"], "\"lanes\" is empty.", "Remove \"lanes\" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.");
  }
  (lanes ?? []).forEach((lane, i) => checkObjectFields(sink, ["lanes", i], lane));
  scene.stages.forEach((stage, i) => {
    const path: PathPart[] = ["stages", i];
    checkObjectFields(sink, path, stage);
    if (stage.id === START || stage.id === END) {
      sink.error([...path, "id"], `A stage may not have the id ${quote(stage.id)}: "at": ${quote(stage.id)} names the place ${stage.id === START ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${quote(`${stage.id}-${stage.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((word) => word !== stage.id && word.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`);
    }
    if (stage.lane === undefined) {
      if (lanes !== undefined && lanes.length > 0) {
        sink.error([...path, "lane"], "Missing \"lane\": the scene has \"lanes\", so every stage names the lane that holds it.", `Add "lane" with one of ${quoteList(laneIds)}, or remove "lanes" from the scene.`);
      }
      return;
    }
    if (lanes === undefined) {
      sink.error([...path, "lane"], `No lane with id ${quote(stage.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${quote(stage.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (laneIds.includes(stage.lane)) return;
    if (stageIds.includes(stage.lane)) {
      sink.error([...path, "lane"], `${quote(stage.lane)} is a stage, not a lane.`, laneIds.length > 0 ? `Lanes: ${quoteList(laneIds)}.` : "Add the lane to \"lanes\".");
      return;
    }
    if (lanes.length > 0) sink.error([...path, "lane"], `No lane with id ${quote(stage.lane)}.`, didYouMean(stage.lane, laneIds) ?? `Lanes: ${quoteList(laneIds)}.`);
  });
}

function checkCursor(model: PipelineModel, scene: PipelineScene, sink: IssueSink): void {
  const places = [START, END, ...model.stages];
  scene.steps.forEach((step, i) => {
    const at = step.at;
    if (at === undefined || model.isPlace(at)) return;
    const path: PathPart[] = ["steps", i, "at"];
    const object = model.get(at);
    const takes = `"at" takes "start", "end" or the id of a stage: ${quoteList(model.stages.filter((id) => id !== START && id !== END))}.`;
    if (at === "") {
      sink.error(path, "\"at\" is empty.", takes);
      return;
    }
    if (object?.type === "lane") {
      sink.error(path, `${quote(at)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${quoteList(model.stagesOf(at))}. ${takes}`);
      return;
    }
    sink.error(path, `No stage with id ${quote(at)}.`, didYouMean(at, places) ?? takes);
  });
}

export function checkPipeline(_input: PipelineSceneInput, scene: PipelineScene, ctx: CheckContext): void {
  const sink = ctx.sink;
  const model = new PipelineModel(scene);
  checkStructure(model, scene, sink);
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  checkStepCount(sink, scene.steps.length, ctx.inDeck);
  checkCursor(model, scene, sink);
  const machine = new StepMachine(model.index, scene.steps, pipelineHooks(model));
  const refs = machine.refs(sink);
  scene.steps.forEach((step, index) => refs.checkCommon(index, step));
}
