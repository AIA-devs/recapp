import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { buildFunctions } from "./functions/build.js";
import type { Rewrite } from "./serve.js";
import { buildSite, SiteError } from "./site.js";

const ROOT = resolve(fileURLToPath(new URL("../../", import.meta.url)));

function rewriteOf(raw: string): Rewrite {
  const split = raw.indexOf("=");
  if (split <= 0) throw new SiteError(`--product-rewrite takes <source>=<destination>, such as /tickets/:id=/ticket.html, not ${raw}`);
  return { source: raw.slice(0, split), destination: raw.slice(split + 1) };
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      home: { type: "string" },
      recap: { type: "string" },
      "no-functions": { type: "boolean", default: false },
      knowledge: { type: "string", multiple: true, default: [] },
      project: { type: "string" },
      product: { type: "string" },
      "product-storage": { type: "string" },
      "product-rewrite": { type: "string", multiple: true, default: [] },
    },
  });
  if (!values.home) throw new SiteError("Give the RECAPP home that holds the recap: npm run landing:build -- --home <path> [--recap <id>]");
  const built = await buildSite({
    home: resolve(values.home),
    recapId: values.recap ?? null,
    repoRoot: ROOT,
    project: values.project ?? null,
    product: values.product ? { folder: resolve(values.product), storage: values["product-storage"] ?? null, rewrites: values["product-rewrite"].map(rewriteOf) } : null,
    functions: values["no-functions"] ? null : (options) => buildFunctions({ ...options, knowledge: values.knowledge.map((path) => resolve(path)) }),
  });
  const functions = built.functions.length > 0 ? built.functions.map((file) => relative(ROOT, resolve(ROOT, file))).join(", ") : "not built";
  const product = built.pages > 0 ? `the product's ${built.pages} pages with the driver in landing/product` : "no live product";
  console.log(`Landing built for recap ${built.recapId}: ${built.snapshots} snapshots, ${built.recordings} recordings, ${built.bridge} lines back to the show; functions ${functions}; ${product}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof SiteError ? error.message : error instanceof Error ? (error.stack ?? error.message) : String(error));
  process.exit(1);
});
