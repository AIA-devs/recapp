(() => {
  const KEY_PREFIX = "PRD";
  const DOING_LIMIT = 3;

  const PEOPLE = [
    { id: "maya", name: "Maya Chen", role: "Product designer", color: "#d6409f" },
    { id: "daniel", name: "Daniel Okafor", role: "Backend engineer", color: "#0d74ce" },
    { id: "sofia", name: "Sofia Rossi", role: "Content & lifecycle", color: "#e5484d" },
    { id: "liam", name: "Liam Novak", role: "Mobile engineer", color: "#12a594" },
    { id: "priya", name: "Priya Raman", role: "Product manager", color: "#8e4ec6" },
    { id: "jonas", name: "Jonas Weber", role: "Platform engineer", color: "#d97706" },
  ];

  const COLUMNS = [
    { id: "todo", name: "To do" },
    { id: "doing", name: "Doing" },
    { id: "done", name: "Done" },
  ];

  const SEED = {
    todo: [
      [118, "Write the onboarding email sequence for trial users", "sofia"],
      [121, "Add CSV export to the Reports page", "daniel"],
      [124, "Audit colour contrast on the Settings screens", "maya"],
      [125, "Set up alerts for failed payment webhooks", "jonas"],
      [127, "Draft the Q1 roadmap for Thursday's review", "priya"],
    ],
    doing: [
      [109, "Redesign the pricing page for annual plans", "maya"],
      [112, "Move auth sessions to the new token service", "jonas"],
      [115, "Push notifications not arriving on Android 14", "liam"],
      [110, "Rotate production database credentials before the audit", "jonas"],
      [116, "Interview five customers who churned in October", "priya"],
      [113, "Upgrade the CI runners to Node 22", "jonas"],
    ],
    done: [
      [101, "Ship dark mode in the mobile app", "liam"],
      [103, "Move staging to the new Postgres cluster", "daniel"],
      [104, "Update help-centre articles for the new billing flow", "sofia"],
      [107, "Fix timezone bug in the weekly digest email", "daniel"],
    ],
  };

  const peopleById = Object.fromEntries(PEOPLE.map((p) => [p.id, p]));

  const $ = (sel, root = document) => root.querySelector(sel);
  const boardEl = $("#board");
  const dialog = $("#editor");
  const form = $("#editor-form");
  const titleInput = $("#field-title");
  const toastEl = $("#toast");

  let state = seedState();

  function seedState() {
    const cards = {};
    const columns = {};
    let max = 0;
    for (const col of COLUMNS) {
      columns[col.id] = SEED[col.id].map(([num, title, assignee]) => {
        const id = "c" + num;
        cards[id] = { id, num, title, assignee };
        max = Math.max(max, num);
        return id;
      });
    }
    return { cards, columns, nextNum: max + 1 };
  }

  function initials(name) {
    return name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  }

  function avatar(person, size = "sm") {
    const el = document.createElement("span");
    el.className = `avatar avatar-${size}`;
    if (!person) {
      el.classList.add("avatar-empty");
      el.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="7.5" r="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4.5 16c.8-2.6 3-4 5.5-4s4.7 1.4 5.5 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
      el.title = "Unassigned";
      return el;
    }
    el.textContent = initials(person.name);
    el.style.setProperty("--c", person.color);
    el.title = person.name;
    return el;
  }

  function columnOf(cardId) {
    return COLUMNS.find((c) => state.columns[c.id].includes(cardId))?.id;
  }

  function doingCount(personId, excludeId) {
    return state.columns.doing.filter((id) => id !== excludeId && state.cards[id].assignee === personId).length;
  }

  function overDoingLimit(cardId, assignee, col) {
    if (col !== "doing" || !assignee) return false;
    if (cardId && columnOf(cardId) === "doing" && state.cards[cardId].assignee === assignee) return false;
    return doingCount(assignee, cardId) >= DOING_LIMIT;
  }

  function limitMessage(personId) {
    return `${peopleById[personId].name.split(" ")[0]} already has ${DOING_LIMIT} cards in Doing`;
  }

  function renderTeam() {
    const team = $("#team");
    team.replaceChildren();
    for (const p of PEOPLE) {
      const a = avatar(p, "md");
      a.title = `${p.name} · ${p.role}`;
      team.append(a);
    }
  }

  function renderCard(card, colId) {
    const el = document.createElement("article");
    el.className = "card";
    if (colId === "done") el.classList.add("is-done");
    el.dataset.id = card.id;
    el.tabIndex = 0;
    const person = peopleById[card.assignee];
    el.setAttribute("aria-label", `${card.title}. ${person ? person.name : "Unassigned"}. Press Enter to edit.`);

    const title = document.createElement("p");
    title.className = "card-title";
    title.textContent = card.title;

    const meta = document.createElement("div");
    meta.className = "card-meta";

    const key = document.createElement("span");
    key.className = "card-key";
    if (colId === "done") {
      key.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="currentColor"/><path d="M5 8.2l2 2 4-4.2" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    key.append(`${KEY_PREFIX}-${card.num}`);

    const who = document.createElement("span");
    who.className = "card-assignee";
    const name = document.createElement("span");
    name.className = "card-assignee-name";
    name.textContent = person ? person.name.split(" ")[0] : "Unassigned";
    who.append(name, avatar(person));

    meta.append(key, who);
    el.append(title, meta);
    return el;
  }

  function renderCapacity() {
    const strip = document.createElement("div");
    strip.className = "capacity";
    for (const p of PEOPLE) {
      const n = doingCount(p.id);
      if (!n) continue;
      const full = n >= DOING_LIMIT;
      const chip = document.createElement("span");
      chip.className = "cap-chip";
      if (full) chip.classList.add("is-full");
      chip.title = full ? `${p.name} is at the limit: ${n} of ${DOING_LIMIT} in Doing` : `${p.name}: ${n} of ${DOING_LIMIT} in Doing`;
      const label = document.createElement("span");
      label.textContent = full ? `${p.name.split(" ")[0]} · Full` : `${n}/${DOING_LIMIT}`;
      chip.append(avatar(p), label);
      strip.append(chip);
    }
    return strip;
  }

  function render() {
    const scrollX = boardEl.scrollLeft;
    const listScroll = {};
    boardEl.querySelectorAll(".column").forEach((c) => {
      listScroll[c.dataset.col] = $(".card-list", c).scrollTop;
    });

    boardEl.replaceChildren();
    for (const col of COLUMNS) {
      const ids = state.columns[col.id];
      const section = document.createElement("section");
      section.className = `column column-${col.id}`;
      section.dataset.col = col.id;
      section.setAttribute("aria-label", col.name);

      const head = document.createElement("header");
      head.className = "column-head";
      head.innerHTML = `<span class="column-dot"></span><h2></h2><span class="column-count"></span>`;
      $("h2", head).textContent = col.name;
      $(".column-count", head).textContent = ids.length;
      if (col.id === "doing") {
        const hint = document.createElement("span");
        hint.className = "column-hint";
        hint.textContent = `Max ${DOING_LIMIT} per person`;
        head.append(hint);
      }
      const add = document.createElement("button");
      add.type = "button";
      add.className = "icon-btn column-add";
      add.setAttribute("aria-label", `Add card to ${col.name}`);
      add.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4.5v11M4.5 10h11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
      add.addEventListener("click", () => openEditor(null, col.id));
      head.append(add);

      const list = document.createElement("div");
      list.className = "card-list";
      for (const id of ids) list.append(renderCard(state.cards[id], col.id));

      const empty = document.createElement("div");
      empty.className = "column-empty";
      empty.textContent = "No cards yet. Drop one here.";
      list.append(empty);

      const footer = document.createElement("button");
      footer.type = "button";
      footer.className = "column-add-row";
      footer.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4.5v11M4.5 10h11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>Add card</span>';
      footer.addEventListener("click", () => openEditor(null, col.id));

      section.append(head);
      if (col.id === "doing") section.append(renderCapacity());
      section.append(list, footer);
      boardEl.append(section);
      if (listScroll[col.id]) list.scrollTop = listScroll[col.id];
    }
    boardEl.scrollLeft = scrollX;
    renderSummary();
  }

  function renderSummary() {
    const total = Object.keys(state.cards).length;
    const done = state.columns.done.length;
    $("#summary").textContent = `${total} cards · ${done} done`;
  }

  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  function moveCard(id, toCol, index) {
    const from = columnOf(id);
    const fromList = state.columns[from];
    fromList.splice(fromList.indexOf(id), 1);
    const toList = state.columns[toCol];
    toList.splice(Math.max(0, Math.min(index, toList.length)), 0, id);
    return from;
  }

  function flash(id) {
    const el = boardEl.querySelector(`.card[data-id="${id}"]`);
    if (!el) return;
    el.classList.add("just-moved");
    el.addEventListener("animationend", () => el.classList.remove("just-moved"), { once: true });
  }

  const DRAG_DELAY_TOUCH = 220;
  const MOUSE_THRESHOLD = 4;
  const TOUCH_SLOP = 8;
  const EDGE = 56;

  let pending = null;
  let drag = null;
  let suppressClick = false;

  boardEl.addEventListener("pointerdown", (e) => {
    if (drag || pending) return;
    const card = e.target.closest(".card");
    if (!card || (e.pointerType === "mouse" && e.button !== 0)) return;
    pending = {
      card,
      pointerId: e.pointerId,
      type: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      timer: null,
    };
    if (e.pointerType !== "mouse") {
      if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
      card.classList.add("is-pressing");
      pending.timer = setTimeout(() => {
        if (pending) startDrag();
      }, DRAG_DELAY_TOUCH);
    }
  });

  window.addEventListener("pointermove", (e) => {
    if (drag && e.pointerId === drag.pointerId) {
      drag.x = e.clientX;
      drag.y = e.clientY;
      positionGhost();
      updatePlaceholder();
      return;
    }
    if (!pending || e.pointerId !== pending.pointerId) return;
    pending.x = e.clientX;
    pending.y = e.clientY;
    const dist = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
    if (pending.type === "mouse") {
      if (dist > MOUSE_THRESHOLD) startDrag();
    } else if (dist > TOUCH_SLOP) {
      clearPending();
    }
  });

  window.addEventListener("pointerup", (e) => {
    if (drag && e.pointerId === drag.pointerId) {
      finishDrag(true);
    } else if (pending && e.pointerId === pending.pointerId) {
      clearPending();
    }
  });

  window.addEventListener("pointercancel", (e) => {
    if (drag && e.pointerId === drag.pointerId) finishDrag(false);
    else if (pending && e.pointerId === pending.pointerId) clearPending();
  });

  document.addEventListener(
    "touchmove",
    (e) => {
      if (drag) e.preventDefault();
    },
    { passive: false }
  );

  boardEl.addEventListener("contextmenu", (e) => {
    if (e.target.closest(".card") && (pending || drag)) e.preventDefault();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drag) finishDrag(false);
  });

  window.addEventListener("blur", () => {
    if (drag) finishDrag(false);
  });

  boardEl.addEventListener("click", (e) => {
    const card = e.target.closest(".card");
    if (!card) return;
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    openEditor(card.dataset.id);
  });

  boardEl.addEventListener("keydown", (e) => {
    const card = e.target.closest(".card");
    if (card && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      openEditor(card.dataset.id);
    }
  });

  function clearPending() {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending.card.classList.remove("is-pressing");
    pending = null;
  }

  function startDrag() {
    const p = pending;
    clearTimeout(p.timer);
    p.card.classList.remove("is-pressing");
    pending = null;

    const card = p.card;
    const rect = card.getBoundingClientRect();
    const width = card.offsetWidth;
    const height = card.offsetHeight;
    const ghost = card.cloneNode(true);
    ghost.classList.add("card-ghost");
    ghost.removeAttribute("tabindex");
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.width = width + "px";
    ghost.style.height = height + "px";
    ghost.style.left = rect.left + "px";
    ghost.style.top = rect.top + "px";
    document.body.append(ghost);

    const placeholder = document.createElement("div");
    placeholder.className = "card-placeholder";
    placeholder.style.height = height + "px";
    card.after(placeholder);
    card.classList.add("is-dragging-source");

    drag = {
      id: card.dataset.id,
      card,
      ghost,
      placeholder,
      pointerId: p.pointerId,
      type: p.type,
      offsetX: p.startX - rect.left,
      offsetY: p.startY - rect.top,
      originLeft: rect.left,
      originTop: rect.top,
      x: p.x,
      y: p.y,
      raf: 0,
      lastTarget: null,
    };
    const assignee = state.cards[drag.id].assignee;
    drag.doingBlocked = overDoingLimit(drag.id, assignee, "doing");
    drag.blockedMessage = drag.doingBlocked ? limitMessage(assignee) : "";
    if (drag.doingBlocked) {
      const doingCol = boardEl.querySelector('.column[data-col="doing"]');
      const banner = document.createElement("div");
      banner.className = "column-locked";
      banner.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
      banner.append(`${drag.blockedMessage}. Finish one first.`);
      doingCol.classList.add("is-locked");
      doingCol.insertBefore(banner, $(".card-list", doingCol));
    }

    document.body.classList.add("is-dragging");
    boardEl.classList.add("is-dragging");
    if (p.type !== "mouse" && navigator.vibrate) navigator.vibrate(8);
    positionGhost();
    requestAnimationFrame(() => ghost.classList.add("lifted"));
    updatePlaceholder();
    drag.raf = requestAnimationFrame(autoScroll);
  }

  function positionGhost() {
    const dx = drag.x - drag.offsetX - drag.originLeft;
    const dy = drag.y - drag.offsetY - drag.originTop;
    drag.ghost.style.setProperty("--dx", dx + "px");
    drag.ghost.style.setProperty("--dy", dy + "px");
  }

  function columnAtPoint(x, y) {
    const cols = boardEl.querySelectorAll(".column");
    for (const col of cols) {
      const r = col.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top - 40 && y <= r.bottom + 40) return col;
    }
    let best = null;
    let bestDist = Infinity;
    const boardRect = boardEl.getBoundingClientRect();
    for (const col of cols) {
      const r = col.getBoundingClientRect();
      if (r.right < boardRect.left || r.left > boardRect.right) continue;
      const d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      if (d < bestDist) {
        bestDist = d;
        best = col;
      }
    }
    return best;
  }

  function updatePlaceholder() {
    const col = columnAtPoint(drag.x, drag.y);
    if (!col) return;
    const list = $(".card-list", col);
    const cards = [...list.querySelectorAll(".card:not(.is-dragging-source)")];
    let before = null;
    for (const c of cards) {
      const r = c.getBoundingClientRect();
      if (drag.y < r.top + r.height / 2) {
        before = c;
        break;
      }
    }
    boardEl.querySelectorAll(".column.is-over").forEach((c) => c !== col && c.classList.remove("is-over", "is-blocked"));
    col.classList.add("is-over");
    const blocked = drag.doingBlocked && col.dataset.col === "doing";
    col.classList.toggle("is-blocked", blocked);
    drag.placeholder.classList.toggle("is-blocked", blocked);
    drag.placeholder.textContent = blocked ? drag.blockedMessage : "";

    const anchor = before || $(".column-empty", list);
    if (drag.placeholder.nextElementSibling === anchor && drag.placeholder.parentElement === list) return;
    list.insertBefore(drag.placeholder, anchor);
  }

  function autoScroll() {
    if (!drag) return;
    const br = boardEl.getBoundingClientRect();
    let moved = false;
    if (boardEl.scrollWidth > boardEl.clientWidth) {
      const speed = edgeSpeed(drag.x, br.left, br.right);
      if (speed) {
        const before = boardEl.scrollLeft;
        boardEl.scrollLeft += speed;
        moved = moved || boardEl.scrollLeft !== before;
      }
    }
    const col = columnAtPoint(drag.x, drag.y);
    if (col) {
      const list = $(".card-list", col);
      if (list.scrollHeight > list.clientHeight) {
        const lr = list.getBoundingClientRect();
        const speed = edgeSpeed(drag.y, lr.top, lr.bottom);
        if (speed) {
          const before = list.scrollTop;
          list.scrollTop += speed;
          moved = moved || list.scrollTop !== before;
        }
      }
    }
    if (moved) updatePlaceholder();
    drag.raf = requestAnimationFrame(autoScroll);
  }

  function edgeSpeed(pos, start, end) {
    if (pos < start + EDGE) return -Math.ceil(((start + EDGE - pos) / EDGE) * 14);
    if (pos > end - EDGE) return Math.ceil(((pos - (end - EDGE)) / EDGE) * 14);
    return 0;
  }

  function finishDrag(commit) {
    const d = drag;
    drag = null;
    cancelAnimationFrame(d.raf);
    suppressClick = true;
    setTimeout(() => (suppressClick = false), 0);

    const list = d.placeholder.parentElement;
    const toCol = list.closest(".column").dataset.col;
    const blockedDrop = commit && d.doingBlocked && toCol === "doing";
    if (blockedDrop) commit = false;
    let index = 0;
    for (let n = list.firstElementChild; n && n !== d.placeholder; n = n.nextElementSibling) {
      if (n.classList.contains("card") && !n.classList.contains("is-dragging-source")) index++;
    }

    const target = commit ? d.placeholder.getBoundingClientRect() : d.card.getBoundingClientRect();
    const fromCol = columnOf(d.id);
    const fromIndex = state.columns[fromCol].indexOf(d.id);
    const changed = commit && (toCol !== fromCol || index !== fromIndex);

    let settleRect = target;
    if (!commit) {
      d.placeholder.remove();
      d.card.classList.remove("is-dragging-source");
      settleRect = d.card.getBoundingClientRect();
      d.card.classList.add("is-dragging-source");
    }

    const ghost = d.ghost;
    ghost.classList.add("settling");
    ghost.style.setProperty("--dx", settleRect.left - d.originLeft + "px");
    ghost.style.setProperty("--dy", settleRect.top - d.originTop + "px");
    ghost.classList.remove("lifted");

    document.body.classList.remove("is-dragging");
    boardEl.classList.remove("is-dragging");

    const done = () => {
      ghost.remove();
      if (changed) {
        const from = moveCard(d.id, toCol, index);
        render();
        flash(d.id);
        if (from !== toCol) {
          const colName = COLUMNS.find((c) => c.id === toCol).name;
          toast(`${KEY_PREFIX}-${state.cards[d.id].num} moved to ${colName}`);
        }
      } else {
        render();
        if (blockedDrop) {
          flash(d.id);
          toast(`${d.blockedMessage}. Finish one first.`);
        }
      }
    };
    let finished = false;
    const once = () => {
      if (finished) return;
      finished = true;
      done();
    };
    ghost.addEventListener("transitionend", once, { once: true });
    setTimeout(once, 220);
  }

  let editing = null;

  function buildPicker() {
    const picker = $("#field-assignee");
    picker.replaceChildren();
    const options = [...PEOPLE, null];
    for (const p of options) {
      const label = document.createElement("label");
      label.className = "person-option";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "assignee";
      input.value = p ? p.id : "";
      const name = document.createElement("span");
      name.className = "person-name";
      name.textContent = p ? p.name.split(" ")[0] : "Nobody";
      label.append(input, avatar(p, "md"), name);
      picker.append(label);
    }

    const seg = $("#field-column");
    seg.replaceChildren();
    for (const c of COLUMNS) {
      const label = document.createElement("label");
      label.className = `seg-option seg-${c.id}`;
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "column";
      input.value = c.id;
      const text = document.createElement("span");
      text.innerHTML = '<i class="column-dot"></i>';
      text.append(c.name);
      label.append(input, text);
      seg.append(label);
    }
  }

  function openEditor(cardId, colId = "todo") {
    form.classList.remove("show-errors");
    if (cardId) {
      const card = state.cards[cardId];
      editing = cardId;
      $("#editor-title").textContent = "Edit card";
      $("#editor-key").textContent = `${KEY_PREFIX}-${card.num}`;
      $("#save-card").textContent = "Save";
      $("#delete-card").hidden = false;
      titleInput.value = card.title;
      setRadio("assignee", card.assignee || "");
      setRadio("column", columnOf(cardId));
    } else {
      editing = null;
      $("#editor-title").textContent = "New card";
      $("#editor-key").textContent = "";
      $("#save-card").textContent = "Create card";
      $("#delete-card").hidden = true;
      titleInput.value = "";
      setRadio("assignee", "");
      setRadio("column", colId);
    }
    checkLimit();
    dialog.showModal();
    if (!cardId || !matchMedia("(pointer: coarse)").matches) {
      titleInput.focus();
      titleInput.setSelectionRange(titleInput.value.length, titleInput.value.length);
    }
  }

  function setRadio(name, value) {
    form.querySelectorAll(`input[name="${name}"]`).forEach((i) => (i.checked = i.value === value));
  }

  function getRadio(name) {
    return form.querySelector(`input[name="${name}"]:checked`)?.value ?? "";
  }

  function checkLimit() {
    const assignee = getRadio("assignee");
    const blocked = overDoingLimit(editing, assignee, getRadio("column"));
    const el = $("#limit-error");
    el.hidden = !blocked;
    el.textContent = blocked ? `${limitMessage(assignee)}. Finish one first or pick someone else.` : "";
    return blocked;
  }

  form.addEventListener("change", (e) => {
    if (e.target.name === "assignee" || e.target.name === "column") checkLimit();
  });

  form.addEventListener("submit", (e) => {
    const action = e.submitter?.value;
    if (action !== "save") return;
    if (checkLimit()) {
      e.preventDefault();
      return;
    }
    const title = titleInput.value.trim().replace(/\s+/g, " ");
    if (!title) {
      e.preventDefault();
      form.classList.add("show-errors");
      titleInput.focus();
      return;
    }
    const assignee = getRadio("assignee") || null;
    const col = getRadio("column") || "todo";
    let id;
    if (editing) {
      id = editing;
      Object.assign(state.cards[id], { title, assignee });
      if (columnOf(id) !== col) moveCard(id, col, 0);
    } else {
      const num = state.nextNum++;
      id = "c" + num;
      state.cards[id] = { id, num, title, assignee };
      state.columns[col].unshift(id);
    }
    render();
    flash(id);
    const list = boardEl.querySelector(`.card[data-id="${id}"]`)?.closest(".card-list");
    if (list && !editing) list.scrollTop = 0;
    const colEl = boardEl.querySelector(`.column[data-col="${col}"]`);
    if (colEl && boardEl.scrollWidth > boardEl.clientWidth) {
      colEl.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
    }
    toast(editing ? "Card updated" : `${KEY_PREFIX}-${state.cards[id].num} created`);
  });

  titleInput.addEventListener("input", () => form.classList.remove("show-errors"));
  titleInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      $("#save-card").click();
    }
  });

  $("#delete-card").addEventListener("click", () => {
    if (!editing) return;
    const id = editing;
    const card = state.cards[id];
    const col = columnOf(id);
    const index = state.columns[col].indexOf(id);
    state.columns[col].splice(index, 1);
    delete state.cards[id];
    dialog.close();
    render();
    showUndo(`${KEY_PREFIX}-${card.num} deleted`, () => {
      state.cards[id] = card;
      state.columns[col].splice(index, 0, id);
      render();
      flash(id);
    });
  });

  function showUndo(msg, undo) {
    toastEl.replaceChildren(msg);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "toast-action";
    btn.textContent = "Undo";
    btn.addEventListener("click", () => {
      undo();
      toastEl.classList.remove("show");
    }, { once: true });
    toastEl.append(btn);
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 5000);
  }

  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  $("#new-card").addEventListener("click", () => openEditor(null, "todo"));

  $("#reset").addEventListener("click", () => {
    if (!confirm("Put the board back to the original demo cards?")) return;
    state = seedState();
    render();
    toast("Board reset");
  });

  renderTeam();
  buildPicker();
  render();
})();
