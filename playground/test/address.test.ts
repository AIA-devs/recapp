import { describe, expect, it } from "vitest";
import { formatHash, formatRef, parseHash, parseRef, placeOfExample, placeOfFixture, refOfRoute, routeOfRef } from "../src/data/address";

describe("scene addresses", () => {
  it("names an example by its template and the rest of the file name", () => {
    expect(placeOfExample("../../../visuals/examples/flow-order-emails.json", "flow")).toEqual({ id: "flow/order-emails", group: "Examples" });
    expect(placeOfExample("../../../visuals/examples/deck-catalog-cache.json", "deck").id).toBe("deck/catalog-cache");
    expect(placeOfExample("../../../visuals/examples/composition/flow-account-delete-rows.json", "flow").id).toBe("composition/flow-account-delete-rows");
    expect(placeOfExample("../../../visuals/examples/composition/composition-mailer-retry.json", "composition").id).toBe("composition/mailer-retry");
  });

  it("names a fixture by its template, its kind and its file name", () => {
    expect(placeOfFixture("../../../visuals/test/fixtures/review-picture/chain-9-right.json", "flow")).toEqual({ id: "flow/review/chain-9-right", group: "Review scenes" });
    expect(placeOfFixture("../../../visuals/test/fixtures/table/table-marks.json", "table").id).toBe("table/stress/marks");
    expect(placeOfFixture("../../../visuals/test/fixtures/sequence/combos.json", "sequence").id).toBe("sequence/stress/combos");
    expect(placeOfFixture("../../../visuals/test/fixtures/model-written/api-created-at.json", "flow").id).toBe("flow/model/api-created-at");
    expect(placeOfFixture("../../../visuals/test/fixtures/review-table/meet.json", "table").id).toBe("table/review/meet");
  });
});

describe("refs", () => {
  it("writes a ref a person can say", () => {
    expect(formatRef({ scene: "flow/order-emails", step: 4, ms: 1204, action: "packet:0" })).toBe("flow/order-emails step 4 t=1.20s packet:0");
    expect(formatRef({ scene: "flow/order-emails", step: 0, ms: 300, action: null })).toBe("flow/order-emails before step 1");
    expect(formatRef({ scene: "anim/packet-request", step: 1, ms: null, action: null })).toBe("anim/packet-request step 1");
  });

  it("reads back what it wrote", () => {
    for (const ref of [
      { scene: "flow/order-emails", step: 4, ms: 1200, action: "packet:0" },
      { scene: "gen/auth-pkce/pkce-login", step: 9, ms: null, action: null },
      { scene: "table/order-status", step: 2, ms: 50, action: "update:orders#r1.status" },
      { scene: "pipeline/recapp", step: 3, ms: 800, action: "token" },
    ]) {
      expect(parseRef(formatRef(ref))).toEqual(ref);
    }
  });

  it("reads loose forms", () => {
    expect(parseRef("flow/order-emails, шаг 4")).toEqual({ scene: "flow/order-emails", step: 4, ms: null, action: null });
    expect(parseRef("flow/order-emails#4@1500")).toEqual({ scene: "flow/order-emails", step: 4, ms: 1500, action: null });
    expect(parseRef("sequence/login step 2 t=900ms")).toEqual({ scene: "sequence/login", step: 2, ms: 900, action: null });
    expect(parseRef("flow/order-emails")).toEqual({ scene: "flow/order-emails", step: 0, ms: null, action: null });
    expect(parseRef("no address here")).toBeNull();
  });
});

describe("routes", () => {
  it("turns a ref into a hash and back", () => {
    const ref = { scene: "flow/review/chain-9-right", step: 2, ms: 640, action: "packet:1" };
    const hash = formatHash(routeOfRef(ref, { theme: "dark" }));
    expect(hash).toBe("#/s/flow/review/chain-9-right?step=2&t=640&a=packet%3A1&theme=dark");
    expect(refOfRoute(parseHash(hash))).toEqual(ref);
  });

  it("opens the first scene for an empty hash and knows the other pages", () => {
    expect(parseHash("")).toEqual({ page: "scene", path: "", query: {} });
    expect(parseHash("#/animations/packet-request")).toEqual({ page: "animations", path: "packet-request", query: {} });
    expect(parseHash("#/gallery/02-visuals-library/flow--order-emails?file=3")).toEqual({ page: "gallery", path: "02-visuals-library/flow--order-emails", query: { file: "3" } });
    expect(refOfRoute(parseHash("#/animations"))).toBeNull();
  });

  it("ignores a broken step or time", () => {
    expect(refOfRoute(parseHash("#/s/flow/order-emails?step=x&t=-4"))).toEqual({ scene: "flow/order-emails", step: 0, ms: null, action: null });
  });
});
