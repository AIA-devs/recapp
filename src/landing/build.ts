import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { buildFunctions, type OtherRecap } from "./functions/build.js";
import type { Rewrite } from "./serve.js";
import { buildSite, SiteError, tourRecapId } from "./site.js";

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
      also: { type: "string", multiple: true, default: [] },
    },
  });
  const also: OtherRecap[] = [];
  for (const raw of values.also) {
    const split = raw.indexOf("=");
    if (split <= 0) throw new SiteError(`--also takes <home>=<knowledge file>, the home of another recap whose questions the functions answer too, not ${raw}`);
    const home = resolve(raw.slice(0, split));
    also.push({ home, recapId: await tourRecapId(home), knowledge: [resolve(raw.slice(split + 1))] });
  }
  if (!values.home) throw new SiteError("Give the RECAPP home that holds the recap: npm run landing:build -- --home <path> [--recap <id>]");
  const built = await buildSite({
    home: resolve(values.home),
    recapId: values.recap ?? null,
    repoRoot: ROOT,
    project: values.project ?? null,
    product: values.product ? { folder: resolve(values.product), storage: values["product-storage"] ?? null, rewrites: values["product-rewrite"].map(rewriteOf) } : null,
    functions: values["no-functions"] ? null : (options) => buildFunctions({ ...options, knowledge: values.knowledge.map((path) => resolve(path)), also }),
  });
  const functions = built.functions.length > 0 ? built.functions.map((file) => relative(ROOT, resolve(ROOT, file))).join(", ") : "not built";
  const product = built.pages > 0 ? `the product's ${built.pages} pages with the driver in landing/product` : "no live product";
  console.log(`Landing built for recap ${built.recapId}: ${built.snapshots} snapshots, ${built.recordings} recordings, ${built.bridge} lines back to the show, ${built.own} of the agent's own lines; functions ${functions}; ${product}.`);
  if (built.unspoken.length > 0) {
    const characters = built.unspoken.reduce((sum, text) => sum + text.length, 0);
    console.warn(`${built.unspoken.length} of the agent's own lines have no recording and show as text only (${characters} characters). Run "recapp narrate ${built.recapId}" on this home with the voice set up, then build again.`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof SiteError ? error.message : error instanceof Error ? (error.stack ?? error.message) : String(error));
  process.exit(1);
});
