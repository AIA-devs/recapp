import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { fromVisual, isVisualShape, scenePathToVisualPath } from "../forms.js";
import { checkRefs } from "../refs.js";
import type { Form, Issue, RefCheck } from "../types.js";
import { isRecord } from "../util.js";
import { loadValidator, validateForm } from "../validator.js";
import { formArg, main, userPath, validatorArg } from "./args.js";

const HELP = `Validate a scene or a visual written by hand, and print what to fix.

npm run validate -- <file.json> [--form scene|visual] [--repo <dir>] [--base <commit>] [--json] [--validator auto|dist|src|stand-in]

  --form       the form of the file; found from its shape when left out (a visual has only template, data and steps)
  --repo       also check every ref against this repository: the file exists, the symbol is in it, the line is near it
  --base       with --repo: the commit before the change, where refs of removed objects are looked up
  --json       print the result as JSON

Exit code: 0 when valid with every ref found, 1 when not, 2 on a usage error.`;

function line(issue: Issue): string {
  return `  ${issue.path || "(root)"}: ${issue.message}${issue.hint ? `\n    hint: ${issue.hint}` : ""}`;
}

void main(async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      form: { type: "string" },
      repo: { type: "string" },
      base: { type: "string" },
      json: { type: "boolean" },
      validator: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help || positionals.length !== 1) {
    console.log(HELP);
    return values.help ? 0 : 2;
  }
  const file = userPath(positionals[0] as string);
  let input: unknown;
  try {
    input = JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    console.error(`Could not read ${file} as JSON: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
  const form: Form = formArg(values.form) ?? (isVisualShape(input) ? "visual" : "scene");
  const { validator } = await loadValidator(validatorArg(values.validator) ?? "auto");
  const result = validateForm(validator, form, input);
  let refs: RefCheck[] = [];
  if (values.repo) {
    const scene = form === "visual" ? (isVisualShape(input) && isRecord(input.data) ? fromVisual(input) : null) : input;
    if (scene) {
      const repo: { root: string; base?: string } = { root: userPath(values.repo) };
      if (values.base) repo.base = values.base;
      refs = await checkRefs(scene, repo);
    }
  }
  const broken = refs.filter((ref) => !ref.ok).map((ref) => ({ path: form === "visual" ? scenePathToVisualPath(ref.path) : ref.path, message: ref.problem ?? "broken ref", ...(ref.hint ? { hint: ref.hint } : {}) }));
  const ok = result.ok && broken.length === 0;
  if (values.json) {
    console.log(JSON.stringify({ file, form, validator: validator.name, ok, valid: result.ok, issues: result.ok ? [] : result.issues, warnings: result.warnings, refs }, null, 2));
    return ok ? 0 : 1;
  }
  console.log(`${file} (${form}), checked by ${validator.name}`);
  if (result.ok) console.log("Valid.");
  else console.log(`${result.issues.length} issue${result.issues.length === 1 ? "" : "s"}:\n${result.issues.map(line).join("\n")}`);
  if (result.warnings.length > 0) console.log(`${result.warnings.length} warning${result.warnings.length === 1 ? "" : "s"}:\n${result.warnings.map(line).join("\n")}`);
  if (values.repo) console.log(broken.length === 0 ? `All ${refs.length} code references found.` : `${broken.length} of ${refs.length} code references do not match the repository:\n${broken.map(line).join("\n")}`);
  return ok ? 0 : 1;
});
