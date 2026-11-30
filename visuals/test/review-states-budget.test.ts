// Review V10 of the states template, round 1: is the size estimate of section 7.4 a safe bound for the
// picture the runtime draws? SPEC 3.9 counts the runtime's padding and the step title, and SPEC 13 (and
// requirement 14 of section 7.2) promises 11 px labels at "all" in 1280 by 720 for every scene that passes.
// The drawn size is computed as the runtime fits the picture: the layout's bounds, 36 px of padding on each
// side, the title inset and the 1.35 cap, with the node measure. Chromium agrees and draws smaller still:
// labels at 9.3 px and sublabels at 8.6 px for the first scene, 9.5 px for the second.
// The two scenes were found by a random search over scenes within every recommended limit of section 11
// (about 1 in 100 of them); their labels are generated text of the lengths section 11 allows.
// See visuals/reviews/V10-states-round-1.md, B2.
import { describe, expect, it } from "vitest";
import { PICTURE } from "../src/core/picture.js";
import { TEXT } from "../src/render/fonts.js";
import { titleInset } from "../src/render/hud-layout.js";
import { estimateMeasure } from "../src/render/measure.js";
import { validateScene } from "../src/scenes.js";
import { computeStatesLayout } from "../src/templates/states/layout.js";
import { StatesModel } from "../src/templates/states/model.js";
import type { StatesScene } from "../src/templates/states/types.js";
import type { Json } from "./helpers.js";

// "right", 5 states, 12 transitions. Section 7.4 puts the picture at 105.0 by 41.7 with the padding and the
// title; the layout cannot place three plates, and its repair (layout.ts `repaired`, SIZE.grow = 24 px a round,
// five rounds) widens the space between layers 1 and 2 until the bounds are 124 label sizes wide.
const WIDENED_BY_REPAIR: Json = {
  version: 1, template: "states", title: "T", direction: "right", item: "epgtoc qdjmpe d", start: "s0",
  states: [
    { id: "s0", label: "tgisea mvbhhb n", sublabel: "gebjrs_ehnbgo_xkk" },
    { id: "s1", label: "nuxloy bzcwfs j", sublabel: "omdefi_mrdfsm_ed" },
    { id: "s2", label: "jglzbr cijhpb h" },
    { id: "s3", label: "pxsfgg nvjtic a", sublabel: "kudkiw_aauquv_obf" },
    { id: "s4", label: "zmgqdh qwqjvy k", sublabel: "abkmdl_iswrdd_rhi" },
  ],
  transitions: [
    { from: "s0", to: "s1", label: "chhkpg mkdliv zk" }, { from: "s0", to: "s2", label: "psivpt qwtnbo q" }, { from: "s0", to: "s3" },
    { from: "s3", to: "s4", label: "bvzzdq uldnnl i" }, { from: "s3", to: "s2", label: "cxydpa yqdkpc w" }, { from: "s1", to: "s1", id: "loop-s1", label: "yyfuwt sr" },
    { from: "s4", to: "s1", label: "khkkgl giqbq" }, { from: "s1", to: "s2", label: "lucoef s" }, { from: "s3", to: "s3", id: "loop-s3", label: "uihxzj b" },
    { from: "s3", to: "s1", label: "btyaml xrma" }, { from: "s0", to: "s0", id: "loop-s0", label: "uvaonl uhrjx" }, { from: "s1", to: "s3", label: "nclorx sdn" },
  ],
  steps: [
    { at: "s0", tag: "bdovji zzazm" },
    { at: "s1", title: "yqgcvz uklnwf xkhbzl szxugh uhwlup wgoafd qulvjm zfcgkf gnbl" },
    { say: "x", callout: [{ at: "s1", text: "yyjmnv vynddn inokim uneifo fxidga raacmz koixkj euqzlh snbs" }] },
    { say: "y" },
  ],
};

// "down", 5 states, 12 transitions. Section 7.4 puts it at 109.3 wide with the padding; the layout is 112.5
// wide without it. The backward lines s2->s1 and s2->s0 run in the band on the before side (left) with their
// plates there, 7 and 5 label sizes wide, and section 7.4 counts that band as 1.2 per backward transition
// that passes a layer, with no plate.
const DOWN_BAND_PLATES: Json = {
  version: 1, template: "states", title: "T", direction: "down", item: "wsjbab weolty g", start: "s0",
  states: [
    { id: "s0", label: "dcbhsx vop", sublabel: "yswqga_mawnxn_nfry" },
    { id: "s1", label: "vipflu hek" },
    { id: "s2", label: "knbvbk htb" },
    { id: "s3", label: "uftsph zxp", sublabel: "floajt_yhghwo_wvzgh" },
    { id: "s4", label: "vrucxm lil", sublabel: "fpxrff_fvzfvk_vfli" },
  ],
  transitions: [
    { from: "s0", to: "s1", label: "uldubt wlty" }, { from: "s1", to: "s2", label: "gljrqs j" }, { from: "s2", to: "s3", label: "fayrnu kujsjd pd" },
    { from: "s0", to: "s4" }, { from: "s0", to: "s3", label: "inorxs l" }, { from: "s3", to: "s2", label: "yknlaq kqluo" },
    { from: "s3", to: "s3", id: "loop-s3", label: "mtfgtr mg" }, { from: "s4", to: "s1", label: "mohnkv rubg" }, { from: "s1", to: "s3", label: "qopgyo faysnlx" },
    { from: "s2", to: "s1", label: "jjnlkn ltwzzy" }, { from: "s3", to: "s1", label: "zqrbzo bipf" }, { from: "s2", to: "s0", label: "vqsiyy rj" },
  ],
  steps: [{ at: "s0", tag: "ptvpuo zoeis" }, { at: "s1" }, { say: "x", set: { s1: { badge: "plfdsv zna" } } }, { say: "y" }],
};

function valid(input: Json): { scene: StatesScene; warnings: string[] } {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return { scene: result.value as StatesScene, warnings: result.warnings.map((warning) => warning.message) };
}

function drawn(scene: StatesScene): { label: number; sublabel: number } {
  const layout = computeStatesLayout(new StatesModel(scene), estimateMeasure);
  const titles = scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  const top = titleInset(titles, PICTURE.width, estimateMeasure);
  const zoom = Math.min((PICTURE.width - 2 * PICTURE.pad) / layout.bounds.width, (PICTURE.height - top - 2 * PICTURE.pad) / layout.bounds.height, PICTURE.maxScale);
  return { label: TEXT.label.size * zoom, sublabel: TEXT.sublabel.size * zoom };
}

describe("review V10 states, B2: a scene without any warning is drawn with 11 px labels in 1280 by 720 (SPEC 3.9, section 7.2 requirement 14)", () => {
  it.each([
    ["\"right\": the layout's repair widens a space between layers that section 7.4 does not count", WIDENED_BY_REPAIR],
    ["\"down\": the plates of backward lines in the before band, which section 7.4 does not count", DOWN_BAND_PLATES],
  ])("%s", (_name, input) => {
    const { scene, warnings } = valid(input);
    expect(warnings).toEqual([]);
    const size = drawn(scene);
    expect(size.label).toBeGreaterThanOrEqual(PICTURE.minText);
    expect(size.sublabel).toBeGreaterThanOrEqual(PICTURE.minSmallText);
  });
});
