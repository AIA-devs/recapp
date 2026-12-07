(function () {
  var config = window.RECAPP_PITCH || {};
  var deck = document.getElementById("deck");
  var steps = (config.steps || []).filter(function (step) { return step && (step.image || step.demo); });
  if (!deck || steps.length === 0) return;

  var FORWARD = ["ArrowRight", "ArrowDown", " ", "PageDown", "Enter"];
  var BACKWARD = ["ArrowLeft", "ArrowUp", "PageUp"];
  var stage = document.createElement("div");
  stage.className = "deck-stage";
  var images = steps.map(function (step) {
    if (!step.image) return null;
    var image = document.createElement("img");
    image.className = "deck-slide";
    image.src = step.image;
    image.alt = step.alt || "";
    image.width = 1920;
    image.height = 1080;
    image.draggable = false;
    stage.appendChild(image);
    return image;
  });
  deck.appendChild(stage);

  var index = -1;

  function isDemo(at) {
    return !!steps[at] && !steps[at].image;
  }

  function player() {
    return window.RecappPitchPlayer || null;
  }

  function shownSlide(at) {
    for (var i = at; i >= 0; i--) if (images[i]) return i;
    return images.findIndex(function (image) { return image !== null; });
  }

  function showDeck() {
    var top = deck.getBoundingClientRect().top;
    if (Math.abs(top) >= 1) window.scrollTo({ top: top + window.scrollY, behavior: "instant" });
    try {
      deck.focus({ preventScroll: true });
    } catch (error) {}
  }

  function remember(at) {
    try {
      history.replaceState(null, "", "#" + (at + 1));
    } catch (error) {}
  }

  function go(next) {
    if (next < 0 || next >= steps.length || next === index) return;
    var was = index;
    index = next;
    var shown = shownSlide(next);
    images.forEach(function (image, at) {
      if (!image) return;
      if (at === shown) image.setAttribute("data-current", "");
      else image.removeAttribute("data-current");
    });
    if (was >= 0 && isDemo(was) && player()) player().leave();
    if (isDemo(next)) {
      if (player()) player().enter();
      return;
    }
    showDeck();
    remember(next);
  }

  function typing(target) {
    if (!target || typeof target.tagName !== "string") return false;
    if (target.isContentEditable) return true;
    var tag = target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  function pressable(target) {
    if (!target || typeof target.closest !== "function") return false;
    return target.closest("a[href], button") !== null;
  }

  function key(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || typing(event.target)) return false;
    var name = event.key === "Spacebar" ? " " : event.key;
    var forward = FORWARD.indexOf(name) >= 0;
    var backward = BACKWARD.indexOf(name) >= 0;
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

  function goTo(id) {
    var at = id === "demo" ? steps.findIndex(function (step) { return !step.image; }) : Number(id) - 1;
    if (at >= 0) go(at);
  }

  document.addEventListener("keydown", function (event) {
    if (key(event)) event.preventDefault();
  }, true);

  window.RecappDeck = {
    key: key,
    goTo: goTo,
    inDemo: function () { return isDemo(index); }
  };

  var start = Number((location.hash.match(/^#(\d+)$/) || [])[1]) - 1;
  var first = start >= 0 && start < steps.length && !isDemo(start) ? start : 0;
  if (isDemo(first)) first = shownSlide(first);
  go(first);
})();
