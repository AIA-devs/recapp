import { describe, expect, it } from "vitest";
import { listCases, loadCase, parseCase } from "../src/sim/cases.js";

describe("evaluation cases", () => {
  it("holds cases on public repositories, each a different kind of work", async () => {
    const names = await listCases();
    expect(names.length).toBeGreaterThanOrEqual(6);
    const cases = await Promise.all(names.map((name) => loadCase(name)));
    expect(new Set(cases.map((item) => item.kind)).size).toBe(cases.length);
    for (const item of cases) {
      expect(item.repo).toMatch(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/);
      expect(item.change.url.startsWith(item.repo)).toBe(true);
      expect(item.asked.length).toBeGreaterThan(60);
      expect(item.name).toBe(item.dir.split("/").at(-1));
    }
  });

  it("explains everything wrong with a case file at once", () => {
    expect(() => parseCase({ name: "Bad Name", kind: "x", repo: "r", change: { title: "t", url: "u", base: "abc", head: "" }, asked: "a", done: "" }, "/cases/bad")).toThrow(
      /change\.head must be a non-empty string; done must be a non-empty string; name must match .*; change\.base must be a full 40-character commit hash/,
    );
  });

  it("names the folder it looked in for an unknown case", async () => {
    await expect(loadCase("no-such-case")).rejects.toThrow(/cases\/no-such-case\/case\.json does not exist/);
  });
});
