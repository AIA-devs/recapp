import { describe, expect, it } from "vitest";
import { computeAxis } from "../src/templates/timeline/axis.js";
import { clockText, durationNumber, durationText, movingClockText, nowTabText, tickTexts, toDecimal } from "../src/templates/timeline/numbers.js";
import { example } from "./helpers.js";
import { timelineEngine } from "./timeline-fixtures.js";

describe("the axis (section 7, Range)", () => {
  it("the examples: 900 ms gives d = 200 and A = 1000; 330 min with a clock gives d = 60 and A = 360", () => {
    expect(computeAxis(900, "ms", null)).toMatchObject({ step: 200, end: 1000, ticks: [0, 200, 400, 600, 800, 1000], labels: ["0", "200", "400", "600", "800", "1000 ms"] });
    expect(computeAxis(330, "min", 60)).toMatchObject({ step: 60, end: 360, labels: ["01:00", "02:00", "03:00", "04:00", "05:00", "06:00", "07:00"] });
    expect(timelineEngine(example("timeline-parallel-requests")).model.axis.end).toBe(1000);
    expect(timelineEngine(example("timeline-nightly-jobs")).model.axis.end).toBe(360);
  });

  it("d is the smallest allowed step with d >= M / 8, and A is a multiple of d at or above M", () => {
    expect(computeAxis(800, "ms", null)).toMatchObject({ step: 100, end: 800 });
    expect(computeAxis(801, "ms", null)).toMatchObject({ step: 200, end: 1000 });
    expect(computeAxis(3, "s", null)).toMatchObject({ step: 0.5, end: 3 });
    expect(computeAxis(12, "d", null)).toMatchObject({ step: 2, end: 12 });
    expect(computeAxis(42000, "ms", null)).toMatchObject({ step: 10000, end: 50000 });
  });

  it("M / d is computed on the decimal values: M = 0.14 with d = 0.02 gives A = 0.14", () => {
    expect(computeAxis(0.14, "s", null)).toMatchObject({ step: 0.02, end: 0.14 });
    expect(computeAxis(0.07, "s", null)).toMatchObject({ step: 0.01, end: 0.07 });
    expect(computeAxis(0.035, "s", null)).toMatchObject({ step: 0.005, end: 0.035 });
  });

  it("minutes and hours use their own steps, then whole days", () => {
    expect(computeAxis(1, "min", null).step).toBe(0.25);
    expect(computeAxis(100, "min", null).step).toBe(15);
    expect(computeAxis(1000, "min", null).step).toBe(180);
    expect(computeAxis(10000, "min", null).step).toBe(1440 * 1);
    expect(computeAxis(20000, "min", null).step).toBe(2880);
    expect(computeAxis(20, "h", null).step).toBe(3);
    expect(computeAxis(50, "h", null).step).toBe(12);
    expect(computeAxis(150, "h", null).step).toBe(24);
    expect(computeAxis(1000, "h", null).step).toBe(240);
  });

  it("there are at most 9 ticks", () => {
    for (const max of [1, 7, 9, 99, 101, 333, 999, 1234.5, 0.003]) expect(computeAxis(max, "ms", null).ticks.length).toBeLessThanOrEqual(9);
  });
});

describe("numbers as text (section 10)", () => {
  it("ticks show the same number of decimals, the last one with the unit", () => {
    expect(computeAxis(2, "s", null).labels).toEqual(["0.0", "0.5", "1.0", "1.5", "2.0 s"]);
    expect(computeAxis(0.14, "s", null).labels).toEqual(["0.00", "0.02", "0.04", "0.06", "0.08", "0.10", "0.12", "0.14 s"]);
    expect(tickTexts([toDecimal(0), toDecimal(0.25), toDecimal(0.5)], "h", null)).toEqual(["0.00", "0.25", "0.50 h"]);
  });

  it("with a clock, ticks are times of day; seconds on every tick when one needs them", () => {
    expect(computeAxis(1, "min", 23 * 60 + 59).labels).toEqual(["23:59:00", "23:59:15", "23:59:30", "23:59:45", "00:00:00"]);
    expect(computeAxis(20, "h", 22 * 60).labels).toEqual(["22:00", "01:00", "04:00", "07:00", "10:00", "13:00", "16:00", "19:00"]);
  });

  it("a duration is rounded to the decimals of the more precise number, at most three", () => {
    expect(durationText(0.2, 0.6, "s")).toBe("0.4 s");
    expect(durationText(1.5, 3.5, "s")).toBe("2 s");
    expect(durationText(120, 420, "ms")).toBe("300 ms");
    expect(durationText(0.1, 0.30001, "s")).toBe("0.2 s");
    expect(durationText(0.0001, 1, "s")).toBe("1 s");
    expect(durationNumber(0.0004, 1)).toBe(1);
    expect(durationNumber(0.0006, 1)).toBe(0.999);
  });

  it("a time of day is written HH:MM on a whole minute and HH:MM:SS otherwise, with a half second rounded up and wrapping", () => {
    expect(clockText(60, 247.5, "min")).toBe("05:07:30");
    expect(clockText(60, 240, "min")).toBe("05:00");
    expect(clockText(60, 0.5, "h")).toBe("01:30");
    expect(clockText(23 * 60, 90, "min")).toBe("00:30");
    expect(clockText(0, 0.0125, "min")).toBe("00:00:01");
    expect(movingClockText(60, 253.06, "min")).toBe("05:13:04");
  });

  it("the tab shows the time and the unit at rest, rounded to the decimals of the two values while it moves", () => {
    expect(nowTabText(420, "ms", null, null)).toBe("420 ms");
    expect(nowTabText(0.125, "s", null, null)).toBe("0.125 s");
    expect(nowTabText(659.5, "ms", null, [420, 900])).toBe("660 ms");
    expect(nowTabText(0.25, "s", null, [0.2, 0.3])).toBe("0.3 s");
    expect(nowTabText(0.2449, "s", null, [0.2, 0.35])).toBe("0.24 s");
    expect(nowTabText(247.5, "min", 60, [240, 255])).toBe("05:07:30");
    expect(nowTabText(255, "min", 60, null)).toBe("05:15");
  });
});
