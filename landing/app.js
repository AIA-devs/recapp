(function () {
  var config = window.RECAPP_LANDING || {};
  var origin = String(config.recappOrigin || "").replace(/\/+$/, "");
  var frame = document.getElementById("recapp-player");
  var player = document.getElementById("player");
  var cta = document.getElementById("cta");
  var bar = document.querySelector(".bar");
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

  var steering = false;
  var settling = null;

  function steer(top) {
    if (Math.abs(top - window.scrollY) < 2) return;
    steering = true;
    window.scrollTo({ top: top, behavior: "smooth" });
  }

  function snap() {
    if (steering) {
      steering = false;
      return;
    }
    var height = window.innerHeight;
    var top = player.getBoundingClientRect().top;
    if (Math.abs(top) < 2 || top >= height || top <= -height) return;
    var at = window.scrollY + top;
    var end = document.documentElement.scrollHeight - height;
    if (Math.abs(top) <= height * 0.35) steer(at);
    else if (top > 0) steer(0);
    else steer(end);
  }

  window.addEventListener("scroll", function () {
    clearTimeout(settling);
    settling = setTimeout(snap, 140);
  }, { passive: true });

  function scrollToPlayer(done) {
    if (atPlayer()) {
      done();
      return;
    }
    var finished = false;
    var quiet = null;
    function finish() {
      if (finished) return;
      finished = true;
      clearTimeout(quiet);
      clearTimeout(cap);
      window.removeEventListener("scrollend", finish);
      window.removeEventListener("scroll", settle);
      if (!atPlayer()) player.scrollIntoView({ behavior: "instant", block: "start" });
      done();
    }
    function settle() {
      clearTimeout(quiet);
      quiet = setTimeout(finish, 150);
    }
    var cap = setTimeout(finish, 3000);
    window.addEventListener("scrollend", finish);
    window.addEventListener("scroll", settle);
    steering = true;
    player.scrollIntoView({ behavior: "smooth", block: "start" });
  }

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

  holdScrollWhileLoading();
  var picked = new URLSearchParams(location.search).get("demo");
  if (picked && /^[0-9a-f]{8}$/.test(picked)) config.tourRecapId = picked;
  show(config.tourRecapId, { embed: "landing" });

  function postPlay() {
    if (frame.contentWindow) frame.contentWindow.postMessage({ type: "recapp:play" }, origin || "*");
  }

  function play() {
    scrollToPlayer(function () {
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

  document.querySelectorAll('[data-action="example"]').forEach(function (button) {
    button.addEventListener("click", function () {
      scrollToPlayer(function () {
        show(config.exampleRecapId, {});
      });
    });
  });

  function typing(target) {
    if (!(target instanceof Element)) return false;
    if (target.isContentEditable) return true;
    var tag = target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  document.addEventListener("keydown", function (event) {
    if (event.code !== "Space" && event.key !== " ") return;
    if (event.altKey || event.ctrlKey || event.metaKey || typing(event.target)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (frame.contentWindow) frame.contentWindow.postMessage({ type: "recapp:toggle" }, origin || "*");
  }, true);

  window.addEventListener("message", function (event) {
    if (event.source !== frame.contentWindow) return;
    if (origin && event.origin !== origin) return;
    var data = event.data;
    if (data && data.type === "recapp:ended") {
      steering = true;
      cta.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
})();
