(function () {
  var config = window.RECAPP_LANDING || {};
  var origin = String(config.recappOrigin || "").replace(/\/+$/, "");
  var frame = document.getElementById("recapp-player");
  var player = document.getElementById("player");
  var cta = document.getElementById("cta");
  var bar = document.querySelector(".bar");
  var footer = document.querySelector(".footer");
  var inputs = ["wheel", "touchstart", "keydown", "pointerdown"];
  var frameInputs = ["wheel", "touchstart", "keydown"];
  var frameLoaded = false;
  var onFrameLoad = [];

  function recapUrl(id, params) {
    var query = new URLSearchParams(params);
    if (config.viewerKey) query.set("k", config.viewerKey);
    var search = query.toString();
    return origin + "/r/" + encodeURIComponent(id) + (search ? "?" + search : "");
  }

  function show(id, params) {
    frameLoaded = false;
    frame.src = recapUrl(id, params);
  }

  frame.addEventListener("load", function () {
    frameLoaded = true;
    try {
      var inner = frame.contentWindow;
      frameInputs.forEach(function (type) { inner.addEventListener(type, viewerInput, { capture: true, passive: true }); });
      inner.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        if (event.altKey || event.ctrlKey || event.metaKey || typing(event.target)) return;
        event.preventDefault();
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

  var guardUntil = 0;
  var guardTimers = [];
  var guardQuiet = null;
  var scrolling = null;

  function stopGuard() {
    guardUntil = 0;
    clearTimeout(guardQuiet);
    guardTimers.forEach(clearTimeout);
    guardTimers = [];
  }

  function guardCheck() {
    if (guardUntil && Date.now() < guardUntil && !atPlayer()) jumpToPlayer();
  }

  function guardPlayer() {
    stopGuard();
    guardUntil = Date.now() + 8000;
    [100, 400, 1000, 2000, 3500, 5500, 7900].forEach(function (ms) { guardTimers.push(setTimeout(guardCheck, ms)); });
  }

  function viewerInput() {
    stopGuard();
    stopEndGuard();
    if (scrolling) scrolling.moved = true;
  }

  inputs.forEach(function (type) { window.addEventListener(type, viewerInput, { capture: true, passive: true }); });

  window.addEventListener("scroll", function () {
    if (!guardUntil) return;
    clearTimeout(guardQuiet);
    guardQuiet = setTimeout(guardCheck, 120);
  });

  function scrollToPlayer(done) {
    stopEndGuard();
    if (scrolling) scrolling.cancel();
    if (atPlayer()) {
      guardPlayer();
      done();
      return;
    }
    var run = { moved: false, cancel: cancel };
    scrolling = run;
    var finished = false;
    var quiet = null;
    var cap = setTimeout(finish, 3000);
    function detach() {
      finished = true;
      clearTimeout(quiet);
      clearTimeout(cap);
      window.removeEventListener("scrollend", finish);
      window.removeEventListener("scroll", settle);
      if (scrolling === run) scrolling = null;
    }
    function cancel() {
      if (!finished) detach();
    }
    function finish() {
      if (finished) return;
      detach();
      if (!run.moved) {
        if (!atPlayer()) jumpToPlayer();
        guardPlayer();
      }
      done();
    }
    function settle() {
      clearTimeout(quiet);
      quiet = setTimeout(finish, 150);
    }
    window.addEventListener("scrollend", finish);
    window.addEventListener("scroll", settle);
    player.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function focusFrame() {
    if (document.activeElement === frame) return;
    try {
      frame.focus({ preventScroll: true });
    } catch (error) {}
  }

  function fitLastScreen() {
    footer.style.marginTop = "";
    if (getComputedStyle(document.documentElement).scrollSnapType.indexOf("mandatory") < 0) return;
    var gap = window.innerHeight - cta.offsetHeight - footer.offsetHeight;
    if (gap > 0) footer.style.marginTop = gap + "px";
  }

  var endUntil = 0;
  var endTimers = [];

  function stopEndGuard() {
    endUntil = 0;
    endTimers.forEach(clearTimeout);
    endTimers = [];
  }

  function goToEnd() {
    window.scrollTo({ top: cta.getBoundingClientRect().top + window.scrollY, behavior: "smooth" });
  }

  function endCheck() {
    if (endUntil && Date.now() < endUntil && Math.abs(cta.getBoundingClientRect().top) > 2) goToEnd();
  }

  function scrollToEnd() {
    if (scrolling) scrolling.cancel();
    stopGuard();
    stopEndGuard();
    endUntil = Date.now() + 5000;
    [1200, 2500, 4000].forEach(function (ms) { endTimers.push(setTimeout(endCheck, ms)); });
    goToEnd();
  }

  cta.style.scrollMarginTop = "0px";
  cta.style.scrollSnapAlign = "start";
  fitLastScreen();
  window.addEventListener("resize", fitLastScreen);
  if (window.ResizeObserver) new ResizeObserver(fitLastScreen).observe(cta);

  function holdScrollWhileLoading() {
    var navigation = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if (location.hash || (navigation && navigation.type !== "navigate")) return;
    var holding = true;
    var events = ["wheel", "touchstart", "keydown", "pointerdown"];
    function release() {
      if (!holding) return;
      holding = false;
      events.forEach(function (type) { window.removeEventListener(type, release, true); });
      window.removeEventListener("scroll", hold);
    }
    function hold() {
      if (holding && window.scrollY !== 0) window.scrollTo({ top: 0, behavior: "instant" });
    }
    events.forEach(function (type) { window.addEventListener(type, release, { capture: true, passive: true }); });
    window.addEventListener("scroll", hold);
    whenFrameLoaded(function () { setTimeout(release, 6000); });
  }

  var picked = new URLSearchParams(location.search).get("demo");
  if (picked && /^[0-9a-f]{8}$/.test(picked)) config.tourRecapId = picked;
  var stage = (config.stages || []).indexOf(config.tourRecapId) >= 0;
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

  function postPlay() {
    if (frame.contentWindow) frame.contentWindow.postMessage({ type: "recapp:play" }, origin || "*");
  }

  function play() {
    scrollToPlayer(function () {
      focusFrame();
      var loading = !frameLoaded;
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

  var pageAskedAt = 0;

  function typing(target) {
    if (!target || typeof target.tagName !== "string") return false;
    if (target.isContentEditable) return true;
    var tag = target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  document.addEventListener("keydown", function (event) {
    if (event.code !== "Space" && event.key !== " ") return;
    if (event.altKey || event.ctrlKey || event.metaKey || typing(event.target)) return;
    event.preventDefault();
    if (event.repeat) return;
    pageAskedAt = Date.now();
    if (frame.contentWindow) frame.contentWindow.postMessage({ type: "recapp:toggle" }, origin || "*");
  }, true);

  window.addEventListener("message", function (event) {
    if (event.source !== frame.contentWindow) return;
    if (origin && event.origin !== origin) return;
    var data = event.data;
    if (!data) return;
    if (data.type === "recapp:ended") scrollToEnd();
    if (data.type === "recapp:playing") {
      if (atPlayer()) focusFrame();
      else if (data.from === "ended" || data.viewer === true || Date.now() - pageAskedAt < 2000) scrollToPlayer(focusFrame);
    }
  });
})();
