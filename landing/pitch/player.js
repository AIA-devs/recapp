(function () {
  var config = window.RECAPP_PITCH || {};
  var demo = (config.steps || []).filter(function (step) { return step && step.demo; })[0];
  var recapId = demo && /^[0-9a-f]{8}$/.test(demo.demo) ? demo.demo : null;
  var origin = window.location.origin;
  var frame = document.getElementById("recapp-player");
  var player = document.getElementById("player");
  var deck = document.getElementById("deck");
  var cta = document.getElementById("cta");
  var frameLoaded = false;
  var onFrameLoad = [];
  var active = false;
  var timers = [];
  var watch = null;
  var endTimer = null;
  var finished = false;
  var OUTRO_HOLD_MS = 2500;

  if (!recapId || !frame || !player) return;

  function load() {
    frameLoaded = false;
    frame.src = origin + "/r/" + encodeURIComponent(recapId) + "?embed=landing";
  }

  function deckKeys() {
    return window.RecappDeck || null;
  }

  function stopTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  frame.addEventListener("load", function () {
    frameLoaded = true;
    try {
      var inner = frame.contentWindow;
      inner.addEventListener("keydown", function (event) {
        var keys = deckKeys();
        if (keys && keys.key(event)) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      }, true);
      ["wheel", "touchstart", "pointerdown"].forEach(function (type) {
        inner.addEventListener(type, stopTimers, { capture: true, passive: true });
      });
    } catch (error) {}
    var waiting = onFrameLoad;
    onFrameLoad = [];
    waiting.forEach(function (run) { run(); });
  });

  function whenFrameLoaded(run) {
    if (frameLoaded) run();
    else onFrameLoad.push(run);
  }

  function atPlayer() {
    return Math.abs(player.getBoundingClientRect().top) < 2;
  }

  function jumpToPlayer() {
    window.scrollTo({ top: player.getBoundingClientRect().top + window.scrollY, behavior: "instant" });
  }

  function holdPlayer() {
    stopTimers();
    [100, 400, 1000, 2000, 3500].forEach(function (ms) {
      timers.push(setTimeout(function () {
        if (active && !atPlayer()) jumpToPlayer();
      }, ms));
    });
  }

  function focusFrame() {
    if (document.activeElement === frame) return;
    try {
      frame.focus({ preventScroll: true });
    } catch (error) {}
  }

  function post(type) {
    if (frame.contentWindow) frame.contentWindow.postMessage({ type: type }, origin);
  }

  function showStatus() {
    try {
      var shown = frame.contentDocument.querySelector('[data-testid="player"]');
      return shown ? shown.getAttribute("data-status") : null;
    } catch (error) {
      return null;
    }
  }

  function stopWatching() {
    clearInterval(watch);
    clearTimeout(endTimer);
    watch = null;
    endTimer = null;
  }

  function watchForEnd() {
    stopWatching();
    finished = false;
    var played = false;
    watch = setInterval(function () {
      var status = showStatus();
      if (status === "playing") played = true;
      if (!played || status !== "ended" || endTimer !== null) return;
      endTimer = setTimeout(finish, OUTRO_HOLD_MS);
    }, 250);
  }

  function atEnd() {
    return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  }

  function finish() {
    if (!active || finished) return;
    finished = true;
    stopWatching();
    stopTimers();
    cta.scrollIntoView({ behavior: "smooth", block: "start" });
    [1200, 2500, 4000].forEach(function (ms) {
      timers.push(setTimeout(function () {
        if (active && !atEnd()) cta.scrollIntoView({ behavior: "smooth", block: "start" });
      }, ms));
    });
  }

  function enter() {
    active = true;
    watchForEnd();
    jumpToPlayer();
    holdPlayer();
    focusFrame();
    if (frameLoaded) post("recapp:play");
    else whenFrameLoaded(function () {
      if (!active) return;
      focusFrame();
      post("recapp:play");
    });
  }

  function leave() {
    active = false;
    stopTimers();
    stopWatching();
    load();
  }

  ["wheel", "touchstart"].forEach(function (type) {
    window.addEventListener(type, stopTimers, { capture: true, passive: true });
  });

  function typing(target) {
    if (!target || typeof target.tagName !== "string") return false;
    if (target.isContentEditable) return true;
    var tag = target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  document.addEventListener("keydown", function (event) {
    if (!active || event.defaultPrevented) return;
    if (event.code !== "Space" && event.key !== " ") return;
    if (event.altKey || event.ctrlKey || event.metaKey || typing(event.target)) return;
    event.preventDefault();
    if (event.repeat) return;
    post("recapp:toggle");
  }, true);

  window.addEventListener("message", function (event) {
    if (event.source !== frame.contentWindow || event.origin !== origin) return;
    var data = event.data;
    if (!data || !active) return;
    if (data.type === "recapp:ended") finish();
    if (data.type === "recapp:playing" && atPlayer()) focusFrame();
  });

  document.querySelectorAll('[data-action="play"]').forEach(function (button) {
    button.addEventListener("click", function (event) {
      event.preventDefault();
      var keys = deckKeys();
      if (keys) keys.goTo("demo");
      else enter();
    });
  });

  function holdDeckWhileLoading() {
    var holding = true;
    var events = ["wheel", "touchstart", "pointerdown"];
    function release() {
      if (!holding) return;
      holding = false;
      events.forEach(function (type) { window.removeEventListener(type, release, true); });
      window.removeEventListener("scroll", hold);
    }
    function hold() {
      if (!holding || active || !deck) return;
      var top = deck.getBoundingClientRect().top;
      if (Math.abs(top) >= 1) window.scrollTo({ top: top + window.scrollY, behavior: "instant" });
    }
    events.forEach(function (type) { window.addEventListener(type, release, { capture: true, passive: true }); });
    window.addEventListener("scroll", hold);
    whenFrameLoaded(function () { setTimeout(release, 6000); });
  }

  window.RecappPitchPlayer = { enter: enter, leave: leave };

  holdDeckWhileLoading();
  load();
})();
