export const VIEWER_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>RECAPP</title>
<style>
:root { --bg:#f6f5f1; --card:#ffffff; --ink:#1b1a18; --muted:#6a665f; --line:#e3dfd6; --accent:#c2410c; --ok:#15803d; --warn:#b45309; --bad:#b91c1c; --stage:#ecebe6; }
@media (prefers-color-scheme: dark) { :root { --bg:#151412; --card:#1e1d1a; --ink:#f0eee8; --muted:#a29e94; --line:#35332e; --accent:#fb923c; --ok:#4ade80; --warn:#fbbf24; --bad:#f87171; --stage:#0f0e0d; } }
* { box-sizing:border-box; }
body { margin:0; background:var(--bg); color:var(--ink); font:16px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif; }
main { max-width:1180px; margin:0 auto; padding:18px 16px 96px; }
a { color:var(--accent); }
button { font:inherit; color:inherit; cursor:pointer; }
.brand { font-size:12px; font-weight:700; letter-spacing:.14em; color:var(--accent); }
h1 { font-size:24px; line-height:1.2; margin:4px 0 2px; text-wrap:balance; }
h2 { font-size:13px; font-weight:700; letter-spacing:.08em; text-transform:uppercase; color:var(--muted); margin:36px 0 12px; }
.meta { color:var(--muted); font-size:14px; overflow-wrap:anywhere; }
.lead { font-size:18px; margin:18px 0 0; }
.card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:16px 18px; margin:0 0 10px; }
.card p { margin:6px 0 0; }
.row { display:flex; gap:12px; align-items:baseline; flex-wrap:wrap; }
.strong { font-weight:650; }
.muted { color:var(--muted); font-size:14px; }
.chip { display:inline-block; font-size:12px; font-weight:700; border-radius:999px; padding:2px 10px; border:1px solid currentColor; white-space:nowrap; }
.ok { color:var(--ok); } .warn { color:var(--warn); } .bad { color:var(--bad); } .idle { color:var(--muted); }
.dot { width:9px; height:9px; border-radius:50%; background:currentColor; display:inline-block; flex:none; position:relative; top:-1px; }
.running .dot { animation:pulse 1.1s ease-in-out infinite; }
@keyframes pulse { 50% { opacity:.25; } }
code, pre { font:14px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace; }
pre { background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px 12px; margin:8px 0 0; overflow-x:auto; white-space:pre-wrap; overflow-wrap:anywhere; }
details { margin-top:8px; }
summary { cursor:pointer; color:var(--muted); font-size:14px; }
blockquote { margin:8px 0 0; padding:2px 0 2px 12px; border-left:3px solid var(--line); color:var(--muted); font-size:14px; white-space:pre-wrap; overflow-wrap:anywhere; }
ol, ul { margin:8px 0 0; padding-left:22px; }
li { margin:3px 0; }
.list a { display:block; color:inherit; text-decoration:none; }

.player { margin-top:12px; background:var(--card); border:1px solid var(--line); border-radius:14px; padding:12px; }
.points { display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px; }
.point { border:1px solid var(--line); background:transparent; border-radius:999px; padding:4px 12px; font-size:14px; color:var(--muted); }
.point.current { border-color:var(--accent); color:var(--ink); font-weight:650; }
.stage { display:grid; grid-template-columns:minmax(0,1fr); gap:12px; justify-items:center; align-items:start; }
.stage.split { grid-template-columns:minmax(0,3fr) minmax(0,2fr); }
@media (max-width:760px) { .stage.split { grid-template-columns:minmax(0,1fr); } }
.browser { width:min(100%, max(360px, calc((100vh - 318px) * 1.6))); border:1px solid var(--line); border-radius:10px; overflow:hidden; background:var(--stage); }
.address { display:flex; gap:10px; align-items:center; padding:7px 12px; border-bottom:1px solid var(--line); font:13px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace; color:var(--muted); }
.address span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lights { display:flex; gap:5px; flex:none; }
.lights i { width:9px; height:9px; border-radius:50%; background:var(--line); display:block; }
.screen { position:relative; background:#fff; overflow:hidden; }
.screen img { position:absolute; inset:0; width:100%; height:100%; display:block; }
.titlecard { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; padding:24px; text-align:center; background:var(--stage); color:var(--ink); font-size:26px; font-weight:650; text-wrap:balance; }
.target { position:absolute; border:2px solid var(--accent); border-radius:6px; box-shadow:0 0 0 4px color-mix(in srgb, var(--accent) 22%, transparent); pointer-events:none; }
.cursor { position:absolute; width:22px; height:22px; margin:-2px 0 0 -3px; pointer-events:none; filter:drop-shadow(0 1px 2px rgba(0,0,0,.45)); }
.ring { position:absolute; width:44px; height:44px; margin:-22px 0 0 -22px; border-radius:50%; border:3px solid var(--accent); pointer-events:none; }
.trouble { position:absolute; left:12px; right:12px; bottom:12px; background:var(--card); color:var(--bad); border:1px solid currentColor; border-radius:8px; padding:8px 12px; font-size:14px; }
.visual { width:100%; border:1px solid var(--line); border-radius:10px; padding:12px; background:var(--card); display:flex; flex-direction:column; gap:8px; min-height:180px; overflow:auto; }
.visual svg { max-width:100%; height:auto; }
.says { min-height:58px; margin:10px 2px 4px; font-size:18px; line-height:1.45; text-wrap:pretty; text-align:center; }
.says.action { color:var(--accent); font-weight:650; }
.track { position:relative; height:26px; cursor:pointer; touch-action:none; }
.track .rail { position:absolute; left:0; right:0; top:10px; height:6px; border-radius:3px; background:var(--line); overflow:hidden; }
.track .fill { position:absolute; left:0; top:0; bottom:0; background:var(--accent); }
.track .gap { position:absolute; top:7px; width:2px; height:12px; background:var(--card); }
.track .mark { position:absolute; top:4px; width:2px; height:18px; margin-left:-1px; border-radius:1px; background:var(--muted); opacity:.55; }
.track .head { position:absolute; top:5px; width:16px; height:16px; margin-left:-8px; border-radius:50%; background:var(--accent); border:2px solid var(--card); }
.controls { display:flex; gap:8px; align-items:center; margin-top:8px; flex-wrap:wrap; }
.controls button { border:1px solid var(--line); background:transparent; border-radius:8px; padding:6px 12px; min-width:44px; }
.controls button.primary { background:var(--accent); border-color:var(--accent); color:#fff; font-weight:650; }
.controls .time { margin-left:auto; color:var(--muted); font:13px/1 ui-monospace,SFMono-Regular,Menlo,monospace; }
[hidden] { display:none !important; }
</style>
</head>
<body>
<main id="app"></main>
<script>
(function () {
  var app = document.getElementById("app");
  var id = location.pathname.indexOf("/r/") === 0 ? location.pathname.slice(3) : null;
  var ITEM = {
    done: ["Done", "ok"],
    done_differently: ["Done differently", "warn"],
    partly_done: ["Partly done", "warn"],
    not_done: ["Not done", "bad"],
    not_verified: ["Not verified", "warn"]
  };
  var STAGE = { pending: "idle", running: "warn running", done: "ok", failed: "bad" };
  var OVERALL = { preparing: ["Preparing", "warn"], ready: ["Ready", "ok"], failed: ["Failed", "bad"] };
  var SWAP_AT = 0.72;
  var MOVE_UNTIL = 0.6;
  var onKey = null;
  var stopPlayer = null;
  document.addEventListener("keydown", function (event) {
    if (!onKey || (event.target && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(event.target.tagName) && event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    onKey(event);
  });
  var CURSOR = '<svg viewBox="0 0 22 22" xmlns="http://www.w3.org/2000/svg"><path d="M3 2l15 8-6.5 1.6L9 18z" fill="#111" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }
  function add(parent) {
    for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]);
    return parent;
  }
  function chip(pair) { return el("span", "chip " + pair[1], pair[0]); }
  function heading(text) { return el("h2", null, text); }
  function when(iso) { return new Date(iso).toLocaleString(); }
  function clock(ms) {
    var total = Math.max(0, Math.round(ms / 1000));
    var seconds = total % 60;
    return Math.floor(total / 60) + ":" + (seconds < 10 ? "0" : "") + seconds;
  }
  function ease(value) { return value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2; }

  function header(recap) {
    var title = recap.brief ? recap.brief.title : "Preparing a recap of this thread";
    var top = add(el("div", "row"), el("span", "brand", "RECAPP"), chip(OVERALL[recap.status] || OVERALL.preparing));
    return add(el("header"), top, el("h1", null, title));
  }

  function stages(recap) {
    var box = el("div", "card");
    recap.stages.forEach(function (stage) {
      var row = add(el("div", "row " + (STAGE[stage.status] || "idle")), el("span", "dot"), el("span", "strong", stage.name));
      var detail = stage.error || stage.note;
      if (detail) row.appendChild(el("span", stage.error ? "bad" : "muted", detail));
      box.appendChild(row);
    });
    return box;
  }

  function quotes(recap, numbers) {
    var found = recap.requests.filter(function (request) { return numbers.indexOf(request.index) !== -1; });
    if (!found.length) return null;
    var box = add(el("details"), el("summary", null, found.length === 1 ? "What you wrote" : "What you wrote (" + found.length + ")"));
    found.forEach(function (request) { box.appendChild(el("blockquote", null, request.text)); });
    return box;
  }

  function items(recap) {
    var box = el("div");
    recap.brief.items.forEach(function (item) {
      var card = el("div", "card");
      add(card, add(el("div", "row"), chip(ITEM[item.status] || ITEM.not_verified), el("span", "strong", item.request)));
      add(card, el("p", null, item.result), el("p", "muted", "Checked: " + item.evidence), quotes(recap, item.sourceMessages));
      box.appendChild(card);
    });
    return box;
  }

  function decisions(brief) {
    var box = el("div");
    brief.decisions.forEach(function (entry) {
      box.appendChild(add(el("div", "card"), el("div", "strong", entry.decision), el("p", "muted", entry.reason)));
    });
    return box;
  }

  function run(recap) {
    var brief = recap.brief;
    var card = el("div", "card");
    if (brief.run.kind === "none") return add(card, el("div", null, brief.run.notes || "There is nothing to run."));
    if (brief.run.install) add(card, el("div", "muted", "Install"), el("pre", null, brief.run.install));
    if (brief.run.start) add(card, el("div", "muted", "Start"), el("pre", null, brief.run.start));
    if (brief.run.url) add(card, el("p", null, brief.run.url));
    if (brief.run.portEnv) add(card, el("p", "muted", "The port is set with " + brief.run.portEnv + "."));
    if (recap.product && recap.product.port !== null) add(card, el("p", "muted", "To record the show, RECAPP set " + recap.product.portEnv + " to a free port and started the product at " + recap.product.url + "."));
    else if (recap.product) add(card, el("p", "muted", "To record the show, RECAPP started the product at " + recap.product.url + "."));
    if (brief.run.notes) add(card, el("p", "muted", brief.run.notes));
    return card;
  }

  function questions(brief) {
    var box = el("div");
    brief.questions.forEach(function (entry) {
      box.appendChild(add(el("div", "card"), el("div", "strong", entry.question), el("p", null, entry.answer)));
    });
    return box;
  }

  function risks(brief) {
    var list = el("ul");
    brief.risks.forEach(function (risk) { list.appendChild(el("li", null, risk)); });
    return add(el("div", "card"), list);
  }

  function player(recap) {
    var timeline = recap.timeline;
    var points = recap.presentation.points;
    var segments = timeline.segments;
    var byId = {};
    recap.snapshots.forEach(function (snapshot) { byId[snapshot.id] = snapshot; });
    var images = {};
    recap.snapshots.forEach(function (snapshot) {
      var image = new Image();
      image.src = "/api/recaps/" + recap.id + "/snapshots/" + snapshot.file;
      if (image.decode) image.decode().catch(function () {});
      images[snapshot.id] = image;
    });
    var failures = {};
    recap.failures.forEach(function (failure) { failures[failure.pointIndex + ":" + failure.beatIndex] = failure.message; });

    var time = 0;
    var playing = false;
    var waiting = false;
    var last = 0;
    var shownFrame = -1;
    var shownVisual = -1;
    var diagrams = {};

    var root = el("section", "player");
    var chips = el("div", "points");
    var stage = el("div", "stage");
    var browser = el("div", "browser");
    var address = el("span");
    var screen = el("div", "screen");
    screen.style.aspectRatio = timeline.viewport.width + " / " + timeline.viewport.height;
    var frame = el("img");
    frame.alt = "";
    var card = el("div", "titlecard");
    var target = el("div", "target");
    var ring = el("div", "ring");
    var cursor = el("div", "cursor");
    cursor.innerHTML = CURSOR;
    var trouble = el("div", "trouble");
    var visual = el("div", "visual");
    var says = el("div", "says");
    var track = el("div", "track");
    var rail = el("div", "rail");
    var fill = el("div", "fill");
    var head = el("div", "head");
    var controls = el("div", "controls");
    var back = el("button", null, "\\u23EE");
    var toggle = el("button", null, "\\u25B6");
    var forward = el("button", null, "\\u23ED");
    var proceed = el("button", "primary", "Got it, next");
    var timeLabel = el("span", "time");
    back.title = "Previous point";
    forward.title = "Next point";

    add(screen, frame, card, target, ring, cursor, trouble);
    add(browser, add(el("div", "address"), add(el("div", "lights"), el("i"), el("i"), el("i")), address), screen);
    add(stage, browser, visual);
    add(rail, fill);
    add(track, rail);
    timeline.points.forEach(function (range, index) {
      if (index === 0) return;
      var gap = el("div", "gap");
      gap.style.left = (range.start / timeline.duration) * 100 + "%";
      track.appendChild(gap);
    });
    segments.forEach(function (segment) {
      if (segment.kind !== "do") return;
      var mark = el("div", "mark");
      mark.style.left = ((segment.start + (segment.end - segment.start) * SWAP_AT) / timeline.duration) * 100 + "%";
      track.appendChild(mark);
    });
    track.appendChild(head);
    points.forEach(function (point, index) {
      var button = el("button", "point", index + 1 + ". " + point.title);
      button.onclick = function () { jump(timeline.points[index].start, true); };
      chips.appendChild(button);
    });
    add(controls, back, toggle, forward, proceed, timeLabel);
    add(root, chips, stage, says, track, controls);

    function indexAt(moment) {
      for (var i = 0; i < segments.length; i++) if (moment < segments[i].end) return i;
      return segments.length - 1;
    }
    function pointAt(moment) { return segments[indexAt(moment)].pointIndex; }
    function center(box) { return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; }
    function boxOf(index) {
      var segment = segments[index];
      if (segment.kind !== "do" || segment.failed || segment.snapshotId === null) return null;
      var snapshot = byId[segment.snapshotId];
      return snapshot && snapshot.pointIndex === segment.pointIndex && snapshot.beatIndex === segment.beatIndex ? snapshot.box : null;
    }
    function restingCursor(index) {
      for (var i = index; i >= 0; i--) {
        var box = boxOf(i);
        if (box) return center(box);
      }
      return null;
    }
    function place(node, position) {
      node.style.left = (position.x / timeline.viewport.width) * 100 + "%";
      node.style.top = (position.y / timeline.viewport.height) * 100 + "%";
    }

    function showVisual(pointIndex) {
      var spec = points[pointIndex].visual;
      var has = spec.kind === "mermaid" && spec.source !== "";
      visual.hidden = !has;
      var usesBrowser = points[pointIndex].beats.some(function (beat) { return beat.kind === "do"; });
      var frameKnown = segments[indexAt(time)].snapshotId !== null;
      browser.hidden = has && !usesBrowser && !frameKnown;
      stage.className = "stage" + (has && !browser.hidden ? " split" : "");
      if (!has || shownVisual === pointIndex) return;
      shownVisual = pointIndex;
      visual.replaceChildren();
      var holder = el("div");
      add(visual, holder, el("div", "muted", spec.caption));
      if (diagrams[pointIndex]) holder.innerHTML = diagrams[pointIndex];
      else holder.appendChild(el("pre", null, spec.source));
    }

    function render() {
      var index = indexAt(time);
      var segment = segments[index];
      var point = points[segment.pointIndex];
      var beat = point.beats[segment.beatIndex];
      var progress = Math.min(1, Math.max(0, (time - segment.start) / (segment.end - segment.start)));
      var before = index > 0 ? segments[index - 1].snapshotId : null;
      var frameId = segment.kind === "do" && progress < SWAP_AT ? before : segment.snapshotId;

      if (frameId !== shownFrame) {
        shownFrame = frameId;
        if (frameId !== null && images[frameId]) frame.src = images[frameId].src;
      }
      frame.hidden = frameId === null;
      card.hidden = frameId !== null;
      card.textContent = point.title;
      address.textContent = frameId !== null && byId[frameId] ? byId[frameId].url : "";

      var box = boxOf(index);
      var acting = segment.kind === "do" && box && progress < SWAP_AT;
      target.hidden = !acting;
      if (acting) {
        target.style.left = (box.x / timeline.viewport.width) * 100 + "%";
        target.style.top = (box.y / timeline.viewport.height) * 100 + "%";
        target.style.width = (box.width / timeline.viewport.width) * 100 + "%";
        target.style.height = (box.height / timeline.viewport.height) * 100 + "%";
      }
      var resting = restingCursor(box ? index - 1 : index);
      var position = resting;
      if (box) {
        var goal = center(box);
        var from = resting || { x: timeline.viewport.width / 2, y: timeline.viewport.height / 2 };
        var moved = ease(Math.min(1, progress / MOVE_UNTIL));
        position = { x: from.x + (goal.x - from.x) * moved, y: from.y + (goal.y - from.y) * moved };
      }
      cursor.hidden = !position || frameId === null;
      if (position) place(cursor, position);
      var clicking = box && beat.action === "click" && progress >= MOVE_UNTIL && progress < 0.9;
      ring.hidden = !clicking;
      if (clicking) {
        place(ring, center(box));
        var grown = (progress - MOVE_UNTIL) / (0.9 - MOVE_UNTIL);
        ring.style.transform = "scale(" + (0.4 + grown * 0.9) + ")";
        ring.style.opacity = String(1 - grown);
      }

      var failure = failures[segment.pointIndex + ":" + segment.beatIndex];
      trouble.hidden = !failure;
      if (failure) trouble.textContent = "This step could not be shown: " + failure;

      says.textContent = beat.text;
      says.className = "says" + (segment.kind === "do" ? " action" : "");
      showVisual(segment.pointIndex);
      Array.prototype.forEach.call(chips.children, function (button, position) {
        button.className = "point" + (position === segment.pointIndex ? " current" : "");
      });
      var ratio = (time / timeline.duration) * 100;
      fill.style.width = ratio + "%";
      head.style.left = ratio + "%";
      timeLabel.textContent = clock(time) + " / " + clock(timeline.duration);
      toggle.textContent = playing ? "\\u23F8" : "\\u25B6";
      proceed.hidden = !waiting;
    }

    function frameLoop(now) {
      if (!playing) return;
      var range = timeline.points[pointAt(time)];
      time += now - last;
      last = now;
      if (time >= range.end) {
        playing = false;
        if (range.end >= timeline.duration) time = timeline.duration;
        else {
          time = range.end - 1;
          waiting = true;
        }
      }
      render();
      if (playing) requestAnimationFrame(frameLoop);
    }
    function play() {
      if (playing) return;
      if (time >= timeline.duration) time = 0;
      waiting = false;
      playing = true;
      last = performance.now();
      requestAnimationFrame(frameLoop);
      render();
    }
    function pause() {
      playing = false;
      render();
    }
    function jump(moment, thenPlay) {
      time = Math.min(timeline.duration, Math.max(0, moment));
      waiting = false;
      if (thenPlay) {
        playing = false;
        play();
      } else render();
    }
    function nextPoint() {
      var current = pointAt(time);
      if (current + 1 < timeline.points.length) jump(timeline.points[current + 1].start, true);
    }
    function previousPoint() {
      var current = pointAt(time);
      var start = timeline.points[current].start;
      jump(time - start > 1500 || current === 0 ? start : timeline.points[current - 1].start, playing);
    }
    function step(direction) {
      var index = indexAt(time);
      if (direction > 0) {
        if (index + 1 < segments.length) jump(segments[index + 1].start, playing);
      } else jump(time - segments[index].start > 600 || index === 0 ? segments[index].start : segments[index - 1].start, playing);
    }
    function seek(event) {
      var bounds = track.getBoundingClientRect();
      jump(((event.clientX - bounds.left) / bounds.width) * timeline.duration, playing);
    }

    toggle.onclick = function () { if (playing) pause(); else play(); };
    proceed.onclick = nextPoint;
    forward.onclick = nextPoint;
    back.onclick = previousPoint;
    track.onpointerdown = function (event) {
      track.setPointerCapture(event.pointerId);
      seek(event);
      track.onpointermove = seek;
    };
    track.onpointerup = function () { track.onpointermove = null; };
    if (stopPlayer) stopPlayer();
    stopPlayer = function () { playing = false; };
    onKey = function (event) {
      if (event.key === " " || event.key === "k") { if (playing) pause(); else play(); }
      else if (event.key === "Enter") { if (waiting) nextPoint(); else play(); }
      else if (event.key === "ArrowRight") { if (event.shiftKey || waiting) nextPoint(); else step(1); }
      else if (event.key === "ArrowLeft") { if (event.shiftKey) previousPoint(); else step(-1); }
      else return;
      event.preventDefault();
    };

    var wanted = points.some(function (point) { return point.visual.kind === "mermaid" && point.visual.source !== ""; });
    if (wanted) {
      var dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      import("https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs")
        .then(function (module) {
          var mermaid = module.default;
          mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: dark ? "dark" : "neutral" });
          var chain = Promise.resolve();
          points.forEach(function (point, index) {
            if (point.visual.kind !== "mermaid" || point.visual.source === "") return;
            chain = chain
              .then(function () { return mermaid.render("recapp-diagram-" + index, point.visual.source); })
              .then(function (result) {
                diagrams[index] = result.svg;
                shownVisual = -1;
                render();
              })
              .catch(function () {});
          });
        })
        .catch(function () {});
    }

    var initial = Number(new URLSearchParams(location.search).get("t"));
    if (initial > 0) time = Math.min(timeline.duration, initial);
    render();
    return root;
  }

  function details(recap) {
    var brief = recap.brief;
    var box = el("div");
    add(box, el("p", "lead", brief.summary));
    add(box, heading("What you asked and what you got"), items(recap));
    if (brief.decisions.length) add(box, heading("Decided without asking you"), decisions(brief));
    add(box, heading("How to run it"), run(recap));
    if (brief.questions.length) add(box, heading("You may want to ask"), questions(brief));
    if (brief.risks.length) add(box, heading("Risks"), risks(brief));
    add(box, el("p", "meta", recap.session.agent + " · " + recap.session.cwd + " · " + when(recap.createdAt)));
    return box;
  }

  function renderRecap(recap) {
    app.appendChild(header(recap));
    var showReady = recap.timeline && recap.presentation;
    if (showReady) app.appendChild(player(recap));
    if (!showReady || recap.status !== "ready") add(app, heading("Preparation"), stages(recap));
    if (recap.brief) app.appendChild(details(recap));
  }

  function renderList(list) {
    add(app, el("span", "brand", "RECAPP"), el("h1", null, "Recaps"));
    if (!list.length) {
      add(app, el("p", "lead", "No recaps yet."), el("p", "muted", "Run recapp start from an agent thread to prepare one."));
      return;
    }
    var box = el("div", "list");
    list.forEach(function (recap) {
      var link = el("a", "card");
      link.href = "/r/" + recap.id;
      add(link, add(el("div", "row"), chip(OVERALL[recap.status] || OVERALL.preparing), el("span", "strong", recap.title || "Preparing a recap")));
      add(link, el("div", "meta", recap.agent + " · " + recap.cwd + " · " + when(recap.createdAt)));
      box.appendChild(link);
    });
    app.appendChild(box);
  }

  var lastSeen = "";
  function tick() {
    fetch(id ? "/api/recaps/" + id : "/api/recaps")
      .then(function (response) { return response.json().then(function (data) { return { ok: response.ok, data: data }; }); })
      .then(function (answer) {
        var serialized = JSON.stringify(answer.data);
        if (serialized !== lastSeen) {
          lastSeen = serialized;
          app.replaceChildren();
          if (!answer.ok) add(app, el("span", "brand", "RECAPP"), el("h1", null, answer.data.error || "Something went wrong"));
          else if (id) renderRecap(answer.data);
          else renderList(answer.data);
        }
        var settled = id && answer.ok && answer.data.status !== "preparing";
        if (!settled) setTimeout(tick, 1500);
      })
      .catch(function () { setTimeout(tick, 3000); });
  }
  tick();
})();
</script>
</body>
</html>
`;
