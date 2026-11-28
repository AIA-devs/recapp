import { beforeEach, describe, expect, it } from "vitest";
import type { LibraryStep, MountedVisual } from "../src/product/library";
import { Transport } from "../src/player/transport";

function stepOf(index: number, minMs: number): LibraryStep {
  return { index, sceneId: null, sceneTitle: "", step: index, part: null, chapterStart: false, title: null, say: null, actions: [], minMs };
}

interface Fake {
  mounted: MountedVisual;
  calls: string[];
}

function fake(runs: number[]): Fake {
  const calls: string[] = [];
  const state = { step: -1, paused: false };
  const mounted: MountedVisual = {
    goTo(step, options) {
      calls.push(`goTo(${String(step)},${String(options.animate)})`);
      if (state.step !== step) state.paused = false;
      state.step = step;
    },
    destroy() {
      calls.push("destroy");
    },
    viz: {
      ready: Promise.resolve(),
      get step() {
        return state.step;
      },
      get paused() {
        return state.paused;
      },
      steps: runs.map((run, index) => stepOf(index, run)),
      setStep: () => Promise.resolve({ completed: true }),
      getPlace: () => null,
      select: () => ({ applied: [], skipped: [] }),
      open: () => ({ applied: [], skipped: [] }),
      point: () => ({ applied: [], skipped: [] }),
      clearPoint() {},
      pause() {
        calls.push("pause");
        state.paused = true;
      },
      resume() {
        calls.push("resume");
        state.paused = false;
      },
      seek(step, ms) {
        calls.push(`seek(${String(step)},${String(ms)})`);
        state.step = step;
        state.paused = true;
      },
      setRate(rate) {
        calls.push(`setRate(${String(rate)})`);
      },
      setTheme() {},
      setMotion() {},
      on: () => () => {},
      clearSelection() {},
      destroy() {},
    },
  };
  return { mounted, calls };
}

describe("the transport", () => {
  let clock = 0;
  const now = () => clock;
  beforeEach(() => {
    clock = 0;
  });

  it("plays a step with the product's call and counts its time", () => {
    const { mounted, calls } = fake([1000, 2000]);
    const transport = new Transport(mounted, now);
    transport.playStep(0);
    expect(calls).toEqual(["goTo(0,true)"]);
    clock = 400;
    expect(transport.time()).toBe(400);
    expect(transport.playing).toBe(true);
  });

  it("plays the current step again by going back one step first", () => {
    const { mounted, calls } = fake([1000, 2000]);
    const transport = new Transport(mounted, now);
    transport.playStep(1);
    calls.length = 0;
    transport.replay();
    expect(calls).toEqual(["goTo(0,false)", "goTo(1,true)"]);
  });

  it("starts the clock again when a paused picture plays a step", () => {
    const { mounted, calls } = fake([1000]);
    const transport = new Transport(mounted, now);
    transport.settle(-1);
    calls.length = 0;
    transport.play();
    expect(calls).toEqual(["goTo(0,true)"]);
    expect(transport.playing).toBe(true);
  });

  it("pauses and resumes without losing the moment", () => {
    const { mounted, calls } = fake([1000]);
    const transport = new Transport(mounted, now, { autoplay: false });
    transport.playStep(0);
    clock = 300;
    transport.pause();
    clock = 5000;
    expect(transport.time()).toBe(300);
    transport.play();
    clock = 5200;
    expect(transport.time()).toBe(500);
    expect(calls).toEqual(["goTo(0,true)", "pause", "resume"]);
  });

  it("seeks inside the step and stops there", () => {
    const { mounted, calls } = fake([1000]);
    const transport = new Transport(mounted, now);
    transport.playStep(0);
    transport.seek(640);
    clock = 9000;
    expect(calls.at(-1)).toBe("seek(0,640)");
    expect(transport.time()).toBe(640);
    expect(transport.playing).toBe(false);
  });

  it("settles a step at the end of its run, and step back goes to the step before", () => {
    const { mounted, calls } = fake([1000, 2000]);
    const transport = new Transport(mounted, now);
    transport.settle(1);
    expect(calls.at(-1)).toBe("seek(1,2000)");
    expect(transport.time()).toBe(2000);
    transport.back();
    expect(calls.at(-1)).toBe("seek(0,1000)");
    transport.back();
    expect(calls.at(-1)).toBe("seek(-1,0)");
    expect(transport.time()).toBe(0);
  });

  it("goes on to the next step after the run and the hold", () => {
    const { mounted, calls } = fake([1000, 2000]);
    const transport = new Transport(mounted, now, { hold: 500 });
    transport.playStep(0);
    clock = 1400;
    expect(transport.tick()).toBe(false);
    clock = 1500;
    expect(transport.tick()).toBe(true);
    expect(calls.at(-1)).toBe("goTo(1,true)");
    expect(transport.time()).toBe(0);
  });

  it("stays on the step when playing on is off, and stops at the last step", () => {
    const { mounted } = fake([1000, 2000]);
    const transport = new Transport(mounted, now, { hold: 500, autoplay: false });
    transport.playStep(0);
    clock = 9000;
    expect(transport.tick()).toBe(false);
    transport.autoplay = true;
    transport.playStep(1);
    clock = 20000;
    expect(transport.tick()).toBe(false);
    expect(transport.step).toBe(1);
  });

  it("starts over from the picture before the first step when it loops", () => {
    const { mounted, calls } = fake([1000]);
    const transport = new Transport(mounted, now, { hold: 500, loop: true });
    transport.playStep(0);
    clock = 1500;
    expect(transport.tick()).toBe(true);
    expect(calls.at(-1)).toBe("goTo(-1,false)");
    clock = 1900;
    expect(transport.tick()).toBe(false);
    clock = 2000;
    expect(transport.tick()).toBe(true);
    expect(calls.at(-1)).toBe("goTo(0,true)");
  });

  it("keeps the moment when the speed changes", () => {
    const { mounted, calls } = fake([4000]);
    const transport = new Transport(mounted, now);
    transport.playStep(0);
    clock = 1000;
    transport.setRate(0.5);
    clock = 2000;
    expect(transport.time()).toBe(1500);
    expect(calls.at(-1)).toBe("setRate(0.5)");
  });

  it("pressing play at the end of the last step starts the scene again", () => {
    const { mounted, calls } = fake([1000, 1000]);
    const transport = new Transport(mounted, now);
    transport.settle(1);
    calls.length = 0;
    transport.play();
    expect(calls).toEqual(["goTo(0,true)"]);
  });

  it("does nothing more, and does not throw, once the visual is destroyed", () => {
    const { mounted, calls } = fake([1000, 1000]);
    const transport = new Transport(mounted, now);
    transport.playStep(0);
    mounted.viz.seek = () => {
      throw new Error("This visual was destroyed.");
    };
    expect(() => transport.settle(1)).not.toThrow();
    expect(transport.dead).toBe(true);
    calls.length = 0;
    transport.playStep(1);
    transport.pause();
    transport.setRate(2);
    expect(transport.tick()).toBe(false);
    expect(calls).toEqual([]);
    expect(transport.step).toBe(-1);
    expect(transport.steps).toEqual([]);
  });

  it("tells its listeners and counts versions", () => {
    const { mounted } = fake([1000]);
    const transport = new Transport(mounted, now);
    let heard = 0;
    const stop = transport.subscribe(() => {
      heard += 1;
    });
    transport.playStep(0);
    transport.pause();
    stop();
    transport.play();
    expect(heard).toBe(2);
    expect(transport.version).toBe(3);
  });
});
