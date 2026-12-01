import { z } from "zod";
import { commonObjectShape, idSchema, labelSchema, objectRefSchema, sceneSchema, sublabelSchema } from "../../core/schema.js";
import { BM_LIMITS, LINK_KINDS, TONES } from "./limits.js";

const text = (max: number) => z.string().min(1).max(max);
const hiddenSchema = z.boolean().optional().describe("true: not drawn until a step lists it in \"show\"");

export const commitSchema = z.strictObject({
  id: idSchema.describe("A short name of what the commit does, never its sha"),
  sha: z.string().optional().describe("4 to 40 characters of 0-9a-f, drawn as its first 7. Required except on a run"),
  count: z.number().optional().describe("At least 2: this dot stands for that many commits, a run. A run has no sha"),
  merge: objectRefSchema.optional().describe("The id of a branch whose last commit this commit merges"),
  label: text(BM_LIMITS.commitLabel.hard).optional().describe("Only on the commits the narration names"),
  hidden: hiddenSchema,
  ...commonObjectShape,
});

export const branchSchema = z.strictObject({
  id: idSchema,
  label: labelSchema.max(BM_LIMITS.branchLabel.hard).describe("The branch name as git writes it"),
  sublabel: sublabelSchema.optional().describe("A short second line, such as \"local, 26–27 Nov\""),
  base: objectRefSchema.optional().describe("The id of the commit it forks from, on a branch listed before it. Not on the trunk"),
  hidden: hiddenSchema,
  commits: z.array(commitSchema).describe("Oldest first, at least one"),
  ...commonObjectShape,
});

export const chipSchema = z.strictObject({
  id: idSchema,
  branch: objectRefSchema.describe("The id of its branch"),
  label: text(BM_LIMITS.chipLabel.hard),
  tone: z.enum(TONES).optional().describe("\"plain\" (default), \"strong\" for a state that needs action, \"unsure\" for a claim that was not confirmed"),
  hidden: hiddenSchema,
  ...commonObjectShape,
});

export const bracketSchema = z.strictObject({
  id: idSchema,
  branch: objectRefSchema.describe("The id of its branch"),
  from: objectRefSchema.describe("The first commit of the group"),
  to: objectRefSchema.describe("The last commit of the group, at or after \"from\" on the same branch"),
  label: labelSchema,
  hidden: hiddenSchema,
  ...commonObjectShape,
});

export const linkSchema = z.strictObject({
  id: idSchema,
  from: objectRefSchema.describe("The id of a commit"),
  to: objectRefSchema.describe("The id of another commit"),
  kind: z.enum(LINK_KINDS).optional().describe("\"landed\": the work of \"from\" is in \"to\"; \"replaced\": \"to\" probably makes \"from\" unneeded; \"related\" (default)"),
  label: labelSchema.optional().describe("How sure, such as \"file lists only\""),
  hidden: hiddenSchema,
  ...commonObjectShape,
});

export const branchMapContentShape = {
  branches: z.array(branchSchema).min(1).max(BM_LIMITS.branches.hard).describe("The first is the trunk; the others fork from a commit of a branch above them"),
  chips: z.array(chipSchema).optional(),
  brackets: z.array(bracketSchema).optional(),
  links: z.array(linkSchema).optional(),
};

export const branchMapSceneSchema = sceneSchema("branch-map", branchMapContentShape, {});

export type BranchMapSceneInput = z.infer<typeof branchMapSceneSchema>;
