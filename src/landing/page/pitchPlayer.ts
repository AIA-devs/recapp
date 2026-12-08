import { focusQuietly, pressable, typing } from "./dom.js";
import type { FrameMessage, RecappDeck } from "./globals.js";

type Timer = ReturnType<typeof setTimeout>;

function start(): void {
  const config = window.RECAPP_PITCH || {};
  const demo = (config.steps || []).filter(function (step) {
    return step && step.demo;
  })[0];
  const recapId = demo && demo.demo && /^[0-9a-f]{8}$/.test(demo.demo) ? demo.demo : null;
  const origin = window.location.origin;
  const frame = document.getElementById("recapp-player") as HTMLIFrameElement | null;
  const player = document.getElementById("player");
  const deck = document.getElementById("deck");
  let frameLoaded = false;
  let onFrameLoad: Array<() => void> = [];
  let active = false;
  let timers: Timer[] = [];

  if (!recapId || !frame || !player) return;
  const recap = recapId;
  const embed = frame;
  const stand = player;

  function load(): void {
    frameLoaded = false;
    embed.src = origin + "/r/" + encodeURIComponent(recap) + "?embed=landing&outro=plain";
  }

  function deckKeys(): RecappDeck | null {
    return window.RecappDeck || null;
  }

  function stopTimers(): void {
    timers.forEach(clearTimeout);
    timers = [];
  }

  embed.addEventListener("load", function () {
    frameLoaded = true;
    try {
      const inner = embed.contentWindow as Window;
      inner.addEventListener(
        "keydown",
        function (event) {
          const keys = deckKeys();
          if (keys && keys.key(event as KeyboardEvent)) {
            event.preventDefault();
            event.stopImmediatePropagation();
          }
        },
        true,
      );
      ["wheel", "touchstart", "pointerdown"].forEach(function (type) {
        inner.addEventListener(type, stopTimers, { capture: true, passive: true });
      });
    } catch {}
    const waiting = onFrameLoad;
    onFrameLoad = [];
    waiting.forEach(function (run) {
      run();
    });
  });

  function whenFrameLoaded(run: () => void): void {
    if (frameLoaded) run();
    else onFrameLoad.push(run);
  }

  function atPlayer(): boolean {
    return Math.abs(stand.getBoundingClientRect().top) < 2;
  }

  function jumpToPlayer(): void {
    window.scrollTo({ top: stand.getBoundingClientRect().top + window.scrollY, behavior: "instant" });
  }

  function holdPlayer(): void {
    stopTimers();
    [100, 400, 1000, 2000, 3500].forEach(function (ms) {
      timers.push(
        setTimeout(function () {
          if (active && !atPlayer()) jumpToPlayer();
        }, ms),
      );
    });
  }

  function focusFrame(): void {
    if (document.activeElement === embed) return;
    focusQuietly(embed);
  }

  function post(type: string): void {
    if (embed.contentWindow) embed.contentWindow.postMessage({ type: type }, origin);
  }

  function enter(): void {
    active = true;
    jumpToPlayer();
    holdPlayer();
    focusFrame();
    if (frameLoaded) post("recapp:play");
    else
      whenFrameLoaded(function () {
        if (!active) return;
        focusFrame();
        post("recapp:play");
      });
  }

  function leave(): void {
    active = false;
    stopTimers();
    load();
  }

  ["wheel", "touchstart"].forEach(function (type) {
    window.addEventListener(type, stopTimers, { capture: true, passive: true });
  });

  document.addEventListener(
    "keydown",
    function (event) {
      if (!active || event.defaultPrevented) return;
      if (event.code !== "Space" && event.key !== " ") return;
      if (event.altKey || event.ctrlKey || event.metaKey || typing(event.target) || pressable(event.target)) return;
      event.preventDefault();
      if (event.repeat) return;
      post("recapp:toggle");
    },
    true,
  );

  window.addEventListener("message", function (event) {
    if (event.source !== embed.contentWindow || event.origin !== origin) return;
    const data = event.data as FrameMessage | null | undefined;
    if (!data || !active) return;
    if (data.type === "recapp:playing" && atPlayer()) focusFrame();
  });

  document.querySelectorAll('[data-action="play"]').forEach(function (button) {
    button.addEventListener("click", function (event) {
      event.preventDefault();
      const keys = deckKeys();
      if (keys) keys.goTo("demo");
      else enter();
    });
  });

  function holdDeckWhileLoading(): void {
    let holding = true;
    const events = ["wheel", "touchstart", "pointerdown", "keydown"];
    function release(): void {
      if (!holding) return;
      holding = false;
      events.forEach(function (type) {
        window.removeEventListener(type, release, true);
      });
      window.removeEventListener("scroll", hold);
    }
    function hold(): void {
      if (!holding || active || !deck) return;
      const top = deck.getBoundingClientRect().top;
      if (Math.abs(top) >= 1) window.scrollTo({ top: top + window.scrollY, behavior: "instant" });
    }
    events.forEach(function (type) {
      window.addEventListener(type, release, { capture: true, passive: true });
    });
    window.addEventListener("scroll", hold);
    whenFrameLoaded(function () {
      setTimeout(release, 6000);
    });
  }

  window.RecappPitchPlayer = { enter: enter, leave: leave };

  holdDeckWhileLoading();
  load();
}

start();
