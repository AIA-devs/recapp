import { describe, expect, it } from "vitest";
import { validateScene } from "../src/scenes.js";
import { validateVisual } from "../src/delivery.js";
import { clone, example, expectError, expectValid, expectWarning, type Json } from "./helpers.js";
import { pipelineFixture, pipelineScene, plainPipeline, withSteps } from "./pipeline-fixtures.js";

function stages(scene: Json): Json[] {
  return scene["stages"] as Json[];
}

function errorsOf(input: unknown) {
  const result = validateScene(input);
  return result.ok ? [] : result.issues;
}

describe("pipeline: the contract's example and the fixtures", () => {
  it("the example passes with no warning, the size budget included", () => {
    const result = expectValid(example("pipeline-recapp"));
    expect(result.warnings).toEqual([]);
  });

  it("normalises without inventing fields: no lanes stay absent, item stays as written", () => {
    const result = expectValid(plainPipeline());
    if (!result.ok) return;
    const value = result.value as unknown as Json;
    expect(value["lanes"]).toBeUndefined();
    expect(value["item"]).toBe("Job 7");
    expect(value["version"]).toBe(1);
    expect(stages(value)[0]).toEqual({ id: "receive", label: "Receive" });
  });

  it.each(["chain-12", "lanes-jumps", "limit-16x5", "limits-8x3", "limits-8x3-long", "long-text-hard", "long-text-recommended", "retry", "statuses-marks", "twice"])("fixture %s is valid", (name) => {
    expectValid(pipelineFixture(name));
  });
});

describe("pipeline: lanes (section 7)", () => {
  it("with lanes, every stage names a lane", () => {
    const scene = pipelineScene();
    delete stages(scene)[2]?.["lane"];
    const issue = expectError(scene, "stages[2].lane", /Missing "lane": the scene has "lanes", so every stage names the lane that holds it/);
    expect(issue.hint).toBe('Add "lane" with one of "api", "worker", or remove "lanes" from the scene.');
  });

  it("a stage names a lane that does not exist, with a suggestion", () => {
    const scene = pipelineScene();
    (stages(scene)[2] as Json)["lane"] = "workr";
    const issue = expectError(scene, "stages[2].lane", /No lane with id "workr"\./);
    expect(issue.hint).toBe('Did you mean "worker"?');
  });

  it("a stage names a lane that is far from any, and the hint lists the lanes", () => {
    const scene = pipelineScene();
    (stages(scene)[2] as Json)["lane"] = "database";
    expect(expectError(scene, "stages[2].lane", /No lane with id "database"/).hint).toBe('Lanes: "api", "worker".');
  });

  it("a stage names a stage as its lane", () => {
    const scene = pipelineScene();
    (stages(scene)[2] as Json)["lane"] = "queue";
    expect(expectError(scene, "stages[2].lane", /"queue" is a stage, not a lane\./).hint).toBe('Lanes: "api", "worker".');
  });

  it("a stage names a lane while the scene has no lanes", () => {
    const scene = plainPipeline();
    (stages(scene)[1] as Json)["lane"] = "api";
    expect(expectError(scene, "stages[1].lane", /No lane with id "api": the scene has no "lanes"\./).hint).toMatch(/Add "lanes" with a lane whose id is "api", or remove "lane" from this stage/);
  });

  it("empty lanes are an error of their own, not one per stage", () => {
    const scene = plainPipeline();
    scene["lanes"] = [];
    const issues = errorsOf(scene);
    expect(issues).toHaveLength(1);
    expect(issues[0]?.path).toBe("lanes");
    expect(issues[0]?.message).toBe('"lanes" is empty.');
    expect(issues[0]?.hint).toMatch(/Remove "lanes" for a pipeline without lanes/);
  });

  it("a lane with no stage is allowed and drawn", () => {
    const scene = pipelineScene();
    (scene["lanes"] as Json[]).push({ id: "spare", label: "Spare" });
    expectValid(scene);
  });
});

describe("pipeline: ids and fields", () => {
  it("stages and lanes share one id space", () => {
    const scene = pipelineScene();
    (stages(scene)[3] as Json)["id"] = "api";
    expect(expectError(scene, "stages[3].id", /The id "api" is already used at lanes\[0\]\./).hint).toMatch(/stages and lanes together/);
  });

  it("two stages with one id", () => {
    const scene = plainPipeline();
    (stages(scene)[3] as Json)["id"] = "run";
    expectError(scene, "stages[3].id", /already used at stages\[2\]/);
  });

  it("a stage cannot be hidden: the field is unknown", () => {
    const scene = plainPipeline();
    (stages(scene)[0] as Json)["hidden"] = true;
    expectError(scene, "stages[0].hidden", /Unknown field "hidden"/);
  });

  it("a lane cannot carry a sublabel", () => {
    const scene = pipelineScene();
    ((scene["lanes"] as Json[])[0] as Json)["sublabel"] = "x";
    expectError(scene, "lanes[0].sublabel", /Unknown field "sublabel"/);
  });

  it("an id written with capitals", () => {
    const scene = plainPipeline();
    (stages(scene)[0] as Json)["id"] = "Receive";
    expect(expectError(scene, "stages[0].id", /"Receive" is not a valid id/).hint).toMatch(/"receive"/);
  });

  it("an unknown field on the scene", () => {
    expectError({ ...plainPipeline(), nodes: [] }, "nodes", /Unknown field "nodes"/);
  });

  it("at least one stage", () => {
    expectError({ ...plainPipeline(), stages: [] }, "stages", /needs at least 1 entry/);
  });
});

describe("pipeline: the cursor at", () => {
  it("takes start, end and stage ids", () => {
    expectValid(withSteps(plainPipeline(), [{ at: "start" }, { at: "queue" }, { at: "end" }, { at: "start" }]));
  });

  it("an unknown stage, with a suggestion", () => {
    const issue = expectError(withSteps(plainPipeline(), [{ at: "quue" }]), "steps[0].at", /No stage with id "quue"\./);
    expect(issue.hint).toBe('Did you mean "queue"?');
  });

  it("a misspelt end", () => {
    expect(expectError(withSteps(plainPipeline(), [{ at: "ned" }]), "steps[0].at", /No stage with id "ned"/).hint).toBe('Did you mean "end"?');
  });

  it("nothing close: the hint lists what at takes", () => {
    expect(expectError(withSteps(plainPipeline(), [{ at: "deploy-to-production" }]), "steps[0].at").hint).toBe('"at" takes "start", "end" or the id of a stage: "receive", "queue", "run", "store".');
  });

  it("a lane is not a place for the item", () => {
    const issue = expectError(withSteps(pipelineScene(), [{ at: "worker" }]), "steps[0].at", /"worker" is a lane, not a stage, so the item cannot stand on it\./);
    expect(issue.hint).toMatch(/^Name a stage of that lane: "run", "store"\./);
  });

  it("an empty at, with the places it takes", () => {
    expect(expectError(withSteps(plainPipeline(), [{ at: "" }]), "steps[0].at", /^"at" is empty\.$/).hint).toBe('"at" takes "start", "end" or the id of a stage: "receive", "queue", "run", "store".');
  });

  it("a stage may not have the id start or end, with a hint to rename it", () => {
    const scene = plainPipeline();
    (stages(scene)[0] as Json)["id"] = "start";
    (stages(scene)[0] as Json)["label"] = "Start the runner";
    (stages(scene)[3] as Json)["id"] = "end";
    expect(expectError(scene, "stages[0].id", /^A stage may not have the id "start": "at": "start" names the place before the first stage\.$/).hint).toBe('Rename the stage, for example "start-runner", and use the new id in the steps.');
    expect(expectError(scene, "stages[3].id", /names the place after the last stage/).hint).toBe('Rename the stage, for example "end-store", and use the new id in the steps.');
  });
});

describe("pipeline: common step fields on stages and lanes (3.4, 3.6)", () => {
  it("show and hide name no stage and no lane, with a hint that says what to do instead", () => {
    for (const field of ["show", "hide"]) {
      const issue = expectError(withSteps(pipelineScene(), [{ [field]: ["run"] }]), `steps[0].${field}[0]`, new RegExp(`"run" is a stage, and a pipeline draws every stage and lane at every step, so "${field}" cannot name it\\.`));
      expect(issue.hint).toMatch(/Move the item with "at", set a skipped stage's status to "off"/);
      expectError(withSteps(pipelineScene(), [{ [field]: ["api"] }]), `steps[0].${field}[0]`, /"api" is a lane/);
    }
  });

  it("show of an unknown id says so first", () => {
    expectError(withSteps(pipelineScene(), [{ show: ["runn"] }]), "steps[0].show[0]", /No object with id "runn"/);
  });

  it("a stage takes all four patch keys", () => {
    expectValid(withSteps(pipelineScene(), [{ set: { run: { status: "busy", badge: "2 s", label: "Run job", sublabel: "worker.ts" } } }]));
  });

  it("a lane takes badge and label but no status and no sublabel", () => {
    expectValid(withSteps(pipelineScene(), [{ set: { worker: { badge: "3 nodes", label: "Workers" } } }]));
    expect(expectError(withSteps(pipelineScene(), [{ set: { worker: { status: "busy" } } }]), "steps[0].set.worker.status", /A lane has no "status" to set/).hint).toBe("A lane accepts: badge, label.");
    expectError(withSteps(pipelineScene(), [{ set: { worker: { sublabel: "x" } } }]), "steps[0].set.worker.sublabel", /A lane has no "sublabel" to set/);
  });

  it("mark, focus, pulse, callout and camera take stages and lanes", () => {
    expectValid(withSteps(pipelineScene(), [{ mark: { run: "added", api: "changed" }, focus: ["run", "api"], pulse: ["worker", "store"], callout: [{ at: "api", text: "Lane" }, { at: "run", text: "Stage" }], camera: ["worker"] }]));
  });

  it("an unknown id in focus, camera or callout", () => {
    expectError(withSteps(pipelineScene(), [{ focus: ["rn"] }]), "steps[0].focus[0]", /No object with id "rn"/);
    expectError(withSteps(pipelineScene(), [{ camera: ["rn"] }]), "steps[0].camera[0]", /No object with id "rn"/);
    expectError(withSteps(pipelineScene(), [{ callout: [{ at: "rn", text: "x" }] }]), "steps[0].callout[0].at", /No object with id "rn"/);
  });

  it("a status outside the list", () => {
    expectError(withSteps(pipelineScene(), [{ set: { run: { status: "failed" } } }]), "steps[0].set.run.status", /not allowed for "status"/);
  });
});

describe("pipeline: limits (3.9)", () => {
  const many = (count: number, lanes = false): Json => {
    const scene = lanes ? pipelineScene() : plainPipeline();
    scene["stages"] = Array.from({ length: count }, (_, i) => ({ id: `s${String(i)}`, label: `S${String(i)}`, ...(lanes ? { lane: "api" } : {}) }));
    return scene;
  };

  it("up to 8 stages read best, 16 is the hard limit", () => {
    expect(expectValid(many(8)).warnings.filter((w) => w.path === "stages")).toEqual([]);
    expectWarning(many(9), "stages", /9 stages in a pipeline; up to 8 reads best\./);
    expectValid(many(16));
    expectError(many(17), "stages", /"stages" has 17 entries; the limit is 16\./);
  });

  it("up to 3 lanes read best, 5 is the hard limit", () => {
    const lanes = (count: number) => {
      const scene = many(4, true);
      scene["lanes"] = Array.from({ length: count }, (_, i) => ({ id: i === 0 ? "api" : `l${String(i)}`, label: `Lane ${String(i)}` }));
      return scene;
    };
    expect(expectValid(lanes(3)).warnings.filter((w) => w.path === "lanes")).toEqual([]);
    expectWarning(lanes(4), "lanes", /4 lanes in a pipeline; up to 3 reads best\./);
    expectValid(lanes(5));
    expectError(lanes(6), "lanes", /"lanes" has 6 entries; the limit is 5\./);
  });

  it("the item: 28 characters read best, 60 is the hard limit", () => {
    expect(expectValid({ ...plainPipeline(), item: "x".repeat(28) }).warnings).toEqual([]);
    expectWarning({ ...plainPipeline(), item: "x".repeat(29) }, "item", /The item is 29 characters long; up to 28 reads best\./);
    expectError({ ...plainPipeline(), item: "x".repeat(61) }, "item", /"item" is 61 characters long; the limit is 60\./);
  });

  it("label, sublabel, badge and callouts follow the shared limits", () => {
    const scene = plainPipeline();
    (stages(scene)[0] as Json)["label"] = "y".repeat(29);
    (stages(scene)[1] as Json)["sublabel"] = "y".repeat(33);
    expectWarning(scene, "stages[0].label", /29 characters long; up to 28/);
    expectWarning(scene, "stages[1].sublabel", /33 characters long; up to 32/);
    expectError({ ...plainPipeline(), stages: [{ id: "a", label: "z".repeat(61) }] }, "stages[0].label", /the limit is 60/);
    expectWarning(withSteps(plainPipeline(), [{ set: { run: { badge: "b".repeat(13) } } }]), "steps[0].set.run.badge", /up to 12/);
    expectError(withSteps(plainPipeline(), [{ set: { run: { badge: "b".repeat(25) } } }]), "steps[0].set.run.badge", /the limit is 24/);
    const four = Array.from({ length: 4 }, () => ({ at: "run", text: "Note" }));
    expectWarning(withSteps(plainPipeline(), [{ callout: four }]), "steps[0].callout", /4 callouts in one step; up to 3/);
    expectError(withSteps(plainPipeline(), [{ callout: [...four, ...four] }]), "steps[0].callout", /the limit is 6/);
  });

  it("steps: 4 to 10 read best, 24 is the hard limit", () => {
    expectWarning(withSteps(plainPipeline(), [{ at: "run" }]), "steps", /1 step; 4 to 10 read best/);
    expectError(withSteps(plainPipeline(), Array.from({ length: 25 }, () => ({}))), "steps", /the limit is 24/);
  });

  it("the size budget warns, says which measure is over and what to do", () => {
    const result = expectValid(pipelineFixture("limit-16x5"));
    const warning = result.warnings.find((w) => w.path === "");
    expect(warning?.message).toMatch(/^At "all" the picture would be \d+ label sizes wide \(the budget is 110\) and \d+ label sizes high \(the budget is 60\), so its text would be drawn under 11 px in a picture of 1280 by 720\.$/);
    expect(warning?.hint).toMatch(/Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about 16 characters so that each stage stays one column wide \(the longest: "Drop duplicates", "Store raw file", "Claim the job"\)\./);
    expect(warning?.hint).toMatch(/Make the pipeline lower: keep labels to about 16 characters and sublabels to about 18 so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often\./);
    expect(warning?.hint).toMatch(/Steps whose "camera" names only a few stages still show those readable\./);
  });

  it("a scene with only one measure over names only that one", () => {
    const result = expectValid(pipelineFixture("limits-8x3-long"));
    const warning = result.warnings.find((w) => w.path === "");
    expect(warning?.message).toMatch(/label sizes high/);
    expect(warning?.message).not.toMatch(/label sizes wide/);
    expect(warning?.hint).not.toMatch(/narrower/);
  });
});

describe("pipeline: delivery (section 12)", () => {
  it("validateVisual writes paths against the Visual", () => {
    const scene = pipelineScene();
    (stages(scene)[1] as Json)["lane"] = "nowhere";
    const { template, steps, version: _version, id: _id, ...data } = clone(scene);
    const result = validateVisual({ template, data, steps });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0]?.path).toBe("data.stages[1].lane");
  });

  it("the build draws the pipeline, so a visual of it is no error", () => {
    const { template, steps, version: _version, id: _id, ...data } = example("pipeline-recapp");
    expect(validateVisual({ template, data, steps }).ok).toBe(true);
  });
});
