import { pressable, typing } from "./dom.js";
import type { PitchStep, RecappPitchPlayer } from "./globals.js";

function start(): void {
  const config = window.RECAPP_PITCH || {};
  const deck = document.getElementById("deck");
  const steps = (config.steps || []).filter(function (step): step is PitchStep {
    return !!step && !!(step.image || step.demo);
  });
  if (!deck || steps.length === 0) return;
  const root = deck;

  const FORWARD = ["ArrowRight", "ArrowDown", " ", "PageDown", "Enter"];
  const BACKWARD = ["ArrowLeft", "ArrowUp", "PageUp"];
  const stage = document.createElement("div");
  stage.className = "deck-stage";
  const images = steps.map(function (step) {
    if (!step.image) return null;
    const image = document.createElement("img");
    image.className = "deck-slide";
    image.src = step.image;
    image.alt = step.alt || "";
    image.width = 1920;
    image.height = 1080;
    image.draggable = false;
    stage.appendChild(image);
    return image;
  });
  root.appendChild(stage);

  let index = -1;

  function isDemo(at: number): boolean {
    const step = steps[at];
    return !!step && !step.image;
  }

  function player(): RecappPitchPlayer | null {
    return window.RecappPitchPlayer || null;
  }

  function shownSlide(at: number): number {
    for (let i = at; i >= 0; i--) if (images[i]) return i;
    return images.findIndex(function (image) {
      return image !== null;
    });
  }

  function showDeck(): void {
    const top = root.getBoundingClientRect().top;
    if (Math.abs(top) >= 1) window.scrollTo({ top: top + window.scrollY, behavior: "instant" });
    try {
      root.focus({ preventScroll: true });
    } catch {}
  }

  function remember(at: number): void {
    try {
      history.replaceState(null, "", "#" + (at + 1));
    } catch {}
  }

  function go(next: number): void {
    if (next < 0 || next >= steps.length || next === index) return;
    const was = index;
    index = next;
    const shown = shownSlide(next);
    images.forEach(function (image, at) {
      if (!image) return;
      if (at === shown) image.setAttribute("data-current", "");
      else image.removeAttribute("data-current");
    });
    const active = player();
    if (was >= 0 && isDemo(was) && active) active.leave();
    if (isDemo(next)) {
      if (active) active.enter();
      return;
    }
    showDeck();
    remember(next);
  }

  function key(event: KeyboardEvent): boolean {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || typing(event.target)) return false;
    const name = event.key === "Spacebar" ? " " : event.key;
    const forward = FORWARD.indexOf(name) >= 0;
    const backward = BACKWARD.indexOf(name) >= 0;
    if (!forward && !backward) return false;
    if (isDemo(index)) {
      if (name === " " || (name === "Enter" && pressable(event.target))) return false;
      if (event.repeat) return true;
      if (backward) go(index - 1);
      else if (index + 1 < steps.length) go(index + 1);
      return true;
    }
    if ((name === "Enter" || name === " ") && pressable(event.target)) return false;
    if (event.repeat) return true;
    go(index + (forward ? 1 : -1));
    return true;
  }

  function goTo(id: string): void {
    const at =
      id === "demo"
        ? steps.findIndex(function (step) {
            return !step.image;
          })
        : Number(id) - 1;
    if (at >= 0) go(at);
  }

  document.addEventListener(
    "keydown",
    function (event) {
      if (key(event)) event.preventDefault();
    },
    true,
  );

  window.RecappDeck = {
    key: key,
    goTo: goTo,
    inDemo: function () {
      return isDemo(index);
    },
  };

  const wanted = Number((location.hash.match(/^#(\d+)$/) || [])[1]) - 1;
  let first = wanted >= 0 && wanted < steps.length && !isDemo(wanted) ? wanted : 0;
  if (isDemo(first)) first = shownSlide(first);
  go(first);
}

start();
