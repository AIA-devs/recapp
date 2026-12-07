import { focusQuietly, pressable, typing } from "./dom.js";
import type { FrameMessage, RecappLanding } from "./globals.js";
import { recapUrl } from "./recapUrl.js";

type Timer = ReturnType<typeof setTimeout>;

interface ScrollRun {
  moved: boolean;
  cancel(): void;
}

function start(): void {
  const config: RecappLanding = window.RECAPP_LANDING || {};
  const origin = String(config.recappOrigin || "").replace(/\/+$/, "");
  const frame = document.getElementById("recapp-player") as HTMLIFrameElement;
  const player = document.getElementById("player") as HTMLElement;
  const cta = document.getElementById("cta") as HTMLElement;
  const bar = document.querySelector(".bar") as HTMLElement;
  const inputs = ["wheel", "touchstart", "keydown", "pointerdown"];
  const frameInputs = ["wheel", "touchstart", "keydown"];
  let frameLoaded = false;
  let onFrameLoad: Array<() => void> = [];

  function show(id: string | undefined, params: Record<string, string>): void {
    frameLoaded = false;
    frame.src = recapUrl(origin, id, params, config.viewerKey);
  }

  frame.addEventListener("load", function () {
    frameLoaded = true;
    try {
      const inner = frame.contentWindow as Window;
      frameInputs.forEach(function (type) {
        inner.addEventListener(type, viewerInput, { capture: true, passive: true });
      });
      inner.addEventListener("keydown", function (event) {
        const key = event as KeyboardEvent;
        if (key.key !== "ArrowUp" && key.key !== "ArrowDown") return;
        if (key.altKey || key.ctrlKey || key.metaKey || typing(key.target)) return;
        key.preventDefault();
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
    return Math.abs(player.getBoundingClientRect().top) < 2;
  }

  function jumpToPlayer(): void {
    window.scrollTo({ top: player.getBoundingClientRect().top + window.scrollY, behavior: "instant" });
  }

  let guardUntil = 0;
  let guardTimers: Timer[] = [];
  let guardQuiet: Timer | undefined;
  let scrolling: ScrollRun | null = null;

  function stopGuard(): void {
    guardUntil = 0;
    clearTimeout(guardQuiet);
    guardTimers.forEach(clearTimeout);
    guardTimers = [];
  }

  function guardCheck(): void {
    if (guardUntil && Date.now() < guardUntil && !atPlayer()) jumpToPlayer();
  }

  function guardPlayer(): void {
    stopGuard();
    guardUntil = Date.now() + 8000;
    [100, 400, 1000, 2000, 3500, 5500, 7900].forEach(function (ms) {
      guardTimers.push(setTimeout(guardCheck, ms));
    });
  }

  function viewerInput(): void {
    stopGuard();
    stopEndGuard();
    if (scrolling) scrolling.moved = true;
  }

  inputs.forEach(function (type) {
    window.addEventListener(type, viewerInput, { capture: true, passive: true });
  });

  window.addEventListener("scroll", function () {
    if (!guardUntil) return;
    clearTimeout(guardQuiet);
    guardQuiet = setTimeout(guardCheck, 120);
  });

  function scrollToPlayer(done: () => void): void {
    stopEndGuard();
    if (scrolling) scrolling.cancel();
    if (atPlayer()) {
      guardPlayer();
      done();
      return;
    }
    const run: ScrollRun = { moved: false, cancel: cancel };
    scrolling = run;
    let finished = false;
    let quiet: Timer | undefined;
    const cap = setTimeout(finish, 3000);
    function detach(): void {
      finished = true;
      clearTimeout(quiet);
      clearTimeout(cap);
      window.removeEventListener("scrollend", finish);
      window.removeEventListener("scroll", settle);
      if (scrolling === run) scrolling = null;
    }
    function cancel(): void {
      if (!finished) detach();
    }
    function finish(): void {
      if (finished) return;
      detach();
      if (!run.moved) {
        if (!atPlayer()) jumpToPlayer();
        guardPlayer();
      }
      done();
    }
    function settle(): void {
      clearTimeout(quiet);
      quiet = setTimeout(finish, 150);
    }
    window.addEventListener("scrollend", finish);
    window.addEventListener("scroll", settle);
    player.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function focusFrame(): void {
    if (document.activeElement === frame) return;
    focusQuietly(frame);
  }

  let endUntil = 0;
  let endTimers: Timer[] = [];

  function stopEndGuard(): void {
    endUntil = 0;
    endTimers.forEach(clearTimeout);
    endTimers = [];
  }

  function goToEnd(): void {
    cta.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function atEnd(): boolean {
    return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2 || Math.abs(cta.getBoundingClientRect().top - bar.offsetHeight) < 2;
  }

  function endCheck(): void {
    if (endUntil && Date.now() < endUntil && !atEnd()) goToEnd();
  }

  function scrollToEnd(): void {
    if (scrolling) scrolling.cancel();
    stopGuard();
    stopEndGuard();
    endUntil = Date.now() + 5000;
    [1200, 2500, 4000].forEach(function (ms) {
      endTimers.push(setTimeout(endCheck, ms));
    });
    goToEnd();
  }

  function holdScrollWhileLoading(): void {
    const navigation = (performance.getEntriesByType && performance.getEntriesByType("navigation")[0]) as PerformanceNavigationTiming | undefined;
    if (location.hash || (navigation && navigation.type !== "navigate")) return;
    let holding = true;
    const events = ["wheel", "touchstart", "keydown", "pointerdown"];
    function release(): void {
      if (!holding) return;
      holding = false;
      events.forEach(function (type) {
        window.removeEventListener(type, release, true);
      });
      window.removeEventListener("scroll", hold);
    }
    function hold(): void {
      if (holding && window.scrollY !== 0) window.scrollTo({ top: 0, behavior: "instant" });
    }
    events.forEach(function (type) {
      window.addEventListener(type, release, { capture: true, passive: true });
    });
    window.addEventListener("scroll", hold);
    whenFrameLoaded(function () {
      setTimeout(release, 6000);
    });
  }

  const picked = new URLSearchParams(location.search).get("demo");
  if (picked && /^[0-9a-f]{8}$/.test(picked)) config.tourRecapId = picked;
  const stage = config.tourRecapId !== undefined && (config.stages || []).indexOf(config.tourRecapId) >= 0;
  if (stage) {
    show(config.tourRecapId, { embed: "landing", autoplay: "force" });
    jumpToPlayer();
    guardPlayer();
    whenFrameLoaded(function () {
      if (!atPlayer()) jumpToPlayer();
      focusFrame();
    });
  } else {
    holdScrollWhileLoading();
    show(config.tourRecapId, { embed: "landing" });
  }

  function postPlay(): void {
    if (frame.contentWindow) frame.contentWindow.postMessage({ type: "recapp:play" }, origin || "*");
  }

  function play(): void {
    scrollToPlayer(function () {
      focusFrame();
      const loading = !frameLoaded;
      postPlay();
      if (loading) whenFrameLoaded(postPlay);
    });
  }

  document.querySelectorAll('[data-action="play"]').forEach(function (button) {
    button.addEventListener("click", function (event) {
      event.preventDefault();
      play();
    });
  });

  let pageAskedAt = 0;

  document.addEventListener(
    "keydown",
    function (event) {
      if (event.code !== "Space" && event.key !== " ") return;
      if (event.altKey || event.ctrlKey || event.metaKey || typing(event.target) || pressable(event.target)) return;
      event.preventDefault();
      if (event.repeat) return;
      pageAskedAt = Date.now();
      if (frame.contentWindow) frame.contentWindow.postMessage({ type: "recapp:toggle" }, origin || "*");
    },
    true,
  );

  window.addEventListener("message", function (event) {
    if (event.source !== frame.contentWindow) return;
    if (origin && event.origin !== origin) return;
    const data = event.data as FrameMessage | null | undefined;
    if (!data) return;
    if (data.type === "recapp:ended") scrollToEnd();
    if (data.type === "recapp:playing") {
      if (atPlayer()) focusFrame();
      else if (data.from === "ended" || data.viewer === true || Date.now() - pageAskedAt < 2000) scrollToPlayer(focusFrame);
    }
  });
}

start();
