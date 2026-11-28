(() => {
  const STAGE = "__STAGE_ORIGIN__";
  if (window.parent === window || window.__recappDriver) return;
  window.__recappDriver = true;

  const TARGET_TIMEOUT_MS = 4000;
  const QUIET_MS = 120;
  const SETTLE_LIMIT_MS = 2500;
  const OUTLINE_LIMIT = 6000;
  const KEY_GAP_MS = 45;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const say = (message) => window.parent.postMessage({ recapp: 1, ...message }, STAGE);

  let inFlight = 0;
  let lastChange = performance.now();
  const nativeFetch = window.fetch;
  window.fetch = function (...args) {
    inFlight += 1;
    return nativeFetch.apply(this, args).finally(() => {
      inFlight -= 1;
      lastChange = performance.now();
    });
  };
  const nativeSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    inFlight += 1;
    this.addEventListener("loadend", () => {
      inFlight -= 1;
      lastChange = performance.now();
    });
    return nativeSend.apply(this, args);
  };
  new MutationObserver(() => {
    lastChange = performance.now();
  }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });

  async function settle() {
    const started = performance.now();
    while (performance.now() - started < SETTLE_LIMIT_MS) {
      if (document.readyState === "complete" && inFlight === 0 && performance.now() - lastChange >= QUIET_MS) return true;
      await sleep(30);
    }
    return false;
  }

  const norm = (text) => String(text ?? "").replace(/\s+/g, " ").trim();
  const has = (text, query) => norm(text).toLowerCase().includes(norm(query).toLowerCase());

  function visible(el) {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    const style = getComputedStyle(el);
    return style.visibility !== "hidden" && style.display !== "none";
  }

  const INPUT_ROLES = { button: "button", submit: "button", reset: "button", image: "button", checkbox: "checkbox", radio: "radio", range: "slider", number: "spinbutton", search: "searchbox" };
  const TAG_ROLES = { button: "button", select: "combobox", textarea: "textbox", nav: "navigation", main: "main", header: "banner", footer: "contentinfo", ul: "list", ol: "list", li: "listitem", img: "img", form: "form", table: "table", tr: "row", td: "cell", th: "columnheader", dialog: "dialog", article: "article", option: "option", summary: "button", progress: "progressbar" };

  function roleOf(el) {
    const explicit = el.getAttribute("role");
    if (explicit) return explicit.split(" ")[0];
    const tag = el.tagName.toLowerCase();
    if (tag === "a") return el.hasAttribute("href") ? "link" : "";
    if (/^h[1-6]$/.test(tag)) return "heading";
    if (tag === "input") {
      const type = (el.getAttribute("type") ?? "text").toLowerCase();
      if (type === "hidden") return "";
      return INPUT_ROLES[type] ?? "textbox";
    }
    if (tag === "section") return el.hasAttribute("aria-label") || el.hasAttribute("aria-labelledby") ? "region" : "";
    return TAG_ROLES[tag] ?? "";
  }

  const NAMED_BY_CONTENT = /^(button|link|heading|option|checkbox|radio|cell|columnheader|tab|menuitem|switch)$/;

  function labelText(el) {
    const parts = [];
    if (el.labels) for (const label of el.labels) parts.push(label.textContent);
    return norm(parts.join(" "));
  }

  function nameOf(el) {
    const labelledBy = el.getAttribute("aria-labelledby");
    if (labelledBy) {
      const text = labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
      if (norm(text)) return norm(text);
    }
    const aria = el.getAttribute("aria-label");
    if (norm(aria)) return norm(aria);
    const tag = el.tagName.toLowerCase();
    if (tag === "input" || tag === "select" || tag === "textarea") {
      const label = labelText(el);
      if (label) return label;
      if (tag === "input" && /^(button|submit|reset)$/i.test(el.type)) return norm(el.value);
      return norm(el.getAttribute("placeholder") ?? el.getAttribute("title"));
    }
    if (tag === "img") return norm(el.getAttribute("alt"));
    if (NAMED_BY_CONTENT.test(roleOf(el))) return norm(el.textContent) || norm(el.getAttribute("title"));
    return norm(el.getAttribute("title"));
  }

  function candidates(find, role, query) {
    const all = (selector) => [...document.querySelectorAll(selector)];
    if (find === "css") return all(query);
    if (find === "role") return all("*").filter((el) => roleOf(el) === role && (query === "" || has(nameOf(el), query)));
    if (find === "label") return all("input, select, textarea, button, [aria-label], [aria-labelledby], [contenteditable]").filter((el) => has(labelText(el) || nameOf(el), query));
    if (find === "placeholder") return all("[placeholder]").filter((el) => has(el.getAttribute("placeholder"), query));
    if (find === "text") {
      const matches = all("body *").filter((el) => !/^(script|style|noscript)$/i.test(el.tagName) && has(el.textContent, query));
      return matches.filter((el) => !matches.some((other) => other !== el && el.contains(other)));
    }
    throw new Error(`Unknown way to find a target: ${find}`);
  }

  async function target(beat) {
    if (!beat.query) throw new Error(`The step "${beat.text ?? ""}" does not say what to act on`);
    const started = performance.now();
    for (;;) {
      const el = candidates(beat.find, beat.role, beat.query).find(visible);
      if (el) {
        el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
        return el;
      }
      if (performance.now() - started > TARGET_TIMEOUT_MS) throw new Error(`Nothing on the page matches ${beat.find} "${beat.query}"`);
      await sleep(50);
    }
  }

  function boxOf(el) {
    const rect = el.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  }

  function mouse(el, type, point, Kind = MouseEvent) {
    const bubbles = !/enter$|leave$/.test(type);
    el.dispatchEvent(new Kind(type, { bubbles, cancelable: true, composed: true, view: window, clientX: point.x, clientY: point.y, button: 0, buttons: /down$/.test(type) ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
  }

  function hoverOver(el, point) {
    mouse(el, "pointerover", point, PointerEvent);
    mouse(el, "pointerenter", point, PointerEvent);
    mouse(el, "mouseover", point);
    mouse(el, "mouseenter", point);
    mouse(el, "pointermove", point, PointerEvent);
    mouse(el, "mousemove", point);
  }

  function focusable(el) {
    return el.closest("input, select, textarea, button, a[href], [tabindex], [contenteditable]") ?? el;
  }

  function click(el) {
    const rect = el.getBoundingClientRect();
    const point = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    const top = document.elementFromPoint(point.x, point.y);
    const hit = top && (el.contains(top) || top.contains(el)) ? top : null;
    if (!hit) throw new Error(`Something else covers the target: ${top ? top.tagName.toLowerCase() : "nothing is there"}`);
    hoverOver(hit, point);
    mouse(hit, "pointerdown", point, PointerEvent);
    mouse(hit, "mousedown", point);
    focusable(el).focus({ preventScroll: true });
    mouse(hit, "pointerup", point, PointerEvent);
    mouse(hit, "mouseup", point);
    mouse(hit, "click", point);
  }

  function key(el, type, name) {
    const code = name.length === 1 ? (/[a-z]/i.test(name) ? `Key${name.toUpperCase()}` : /\d/.test(name) ? `Digit${name}` : "") : name;
    return el.dispatchEvent(new KeyboardEvent(type, { key: name, code, bubbles: true, cancelable: true, composed: true, view: window }));
  }

  function setValue(el, value) {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
  }

  function insert(el, text) {
    if (document.activeElement === el && document.execCommand("insertText", false, text)) return "execCommand";
    if (el.isContentEditable) {
      el.textContent += text;
    } else {
      setValue(el, el.value + text);
    }
    el.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, data: text, inputType: "insertText" }));
    return "setter";
  }

  async function fill(el, value, id, fast) {
    const field = focusable(el);
    field.focus({ preventScroll: true });
    if (field.isContentEditable) {
      document.execCommand("selectAll", false);
      document.execCommand("delete", false);
    } else if (field.value !== "") {
      field.select?.();
      if (!document.execCommand("delete", false)) {
        setValue(field, "");
        field.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward" }));
      }
    }
    let how = "";
    for (const char of value) {
      if (key(field, "keydown", char)) {
        key(field, "keypress", char);
        how = insert(field, char);
      }
      key(field, "keyup", char);
      say({ event: "typed", id, char });
      if (!fast) await sleep(KEY_GAP_MS);
    }
    field.dispatchEvent(new Event("change", { bubbles: true }));
    return how;
  }

  function choose(el, value) {
    if (!(el instanceof HTMLSelectElement)) throw new Error("The target is not a native select");
    const option = [...el.options].find((one) => one.value === value) ?? [...el.options].find((one) => norm(one.textContent) === norm(value)) ?? [...el.options].find((one) => has(one.textContent, value));
    if (!option) throw new Error(`The list has no option "${value}"`);
    el.focus({ preventScroll: true });
    setValue(el, option.value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return norm(option.textContent);
  }

  function press(name) {
    const el = document.activeElement ?? document.body;
    const went = key(el, "keydown", name);
    if (went) {
      if (name === "Enter") {
        if (el.matches("button, a[href], summary, input[type=submit], input[type=button]")) el.click();
        else if (el.matches("input") && el.form) el.form.requestSubmit();
        else if (el.matches("textarea") || el.isContentEditable) insert(el, "\n");
      } else if (name === " " && el.matches("button, input[type=checkbox], input[type=radio], summary")) {
        el.click();
      } else if (name === "Backspace") {
        document.execCommand("delete", false);
      } else if (name === "Tab") {
        const order = [...document.querySelectorAll("input, select, textarea, button, a[href], [tabindex]:not([tabindex='-1'])")].filter((one) => !one.disabled && visible(one));
        order[(order.indexOf(el) + 1) % Math.max(order.length, 1)]?.focus();
      } else if (name === "Escape") {
        el.closest("dialog[open]")?.close();
      } else if (name.length === 1) {
        key(el, "keypress", name);
        if (el.matches("input, textarea") || el.isContentEditable) insert(el, name);
      }
    }
    key(el, "keyup", name);
  }

  function outline() {
    const lines = [];
    const skip = /^(script|style|noscript|template|svg|head)$/i;
    const walk = (node, depth) => {
      for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
          const text = norm(child.textContent);
          if (text) lines.push(`${"  ".repeat(depth)}- text: ${text}`);
          continue;
        }
        if (child.nodeType !== Node.ELEMENT_NODE || skip.test(child.tagName) || child.getAttribute("aria-hidden") === "true" || !visible(child)) continue;
        const role = roleOf(child);
        if (!role) {
          walk(child, depth);
          continue;
        }
        const leaf = /^(button|link|heading|textbox|combobox|checkbox|radio|img|option|searchbox|slider|spinbutton)$/.test(role) && child.children.length === 0 || /^(textbox|combobox|img|heading|button|link)$/.test(role);
        const name = nameOf(child);
        let line = `${"  ".repeat(depth)}- ${role}${name ? ` "${name.slice(0, 120)}"` : ""}`;
        if (role === "heading") line += ` [level=${child.tagName.slice(1)}]`;
        if (child.matches("input[type=checkbox], input[type=radio]") && child.checked) line += " [checked]";
        if (child.disabled) line += " [disabled]";
        if (document.activeElement === child) line += " [focused]";
        if (role === "textbox" || role === "searchbox" || role === "spinbutton") line += child.value ? `: ${child.value}` : "";
        if (role === "combobox" && child instanceof HTMLSelectElement) line += `: ${norm(child.selectedOptions[0]?.textContent)} [options: ${[...child.options].map((one) => norm(one.textContent)).join(" | ")}]`;
        if (role === "link") line += ` [url=${child.getAttribute("href")}]`;
        lines.push(line);
        if (!leaf) walk(child, depth + 1);
      }
    };
    walk(document.body, 0);
    return lines.join("\n").slice(0, OUTLINE_LIMIT);
  }

  function page() {
    return { url: location.pathname + location.search + location.hash, title: document.title };
  }

  const commands = {
    async locate(beat) {
      const el = await target(beat);
      const options = el instanceof HTMLSelectElement ? [...el.options].map((one) => norm(one.textContent)) : null;
      return { box: boxOf(el), options };
    },
    async perform(beat, id) {
      if (beat.action === "goto") {
        const to = new URL(beat.value, location.href);
        if (to.origin !== location.origin) throw new Error("The address is outside the product");
        location.assign(to.href);
        return { navigating: true };
      }
      if (beat.action === "press") {
        press(beat.value);
        return { settled: await settle(), ...page() };
      }
      const started = performance.now();
      const el = await target(beat);
      const result = { box: boxOf(el) };
      if (beat.action === "click") click(el);
      else if (beat.action === "fill") result.how = await fill(el, beat.value, id, beat.fast === true);
      else if (beat.action === "select") result.chosen = choose(el, beat.value);
      else if (beat.action === "hover") hoverOver(el, { x: result.box.x + result.box.width / 2, y: result.box.y + result.box.height / 2 });
      else throw new Error(`Unknown action: ${beat.action}`);
      result.actedMs = performance.now() - started;
      result.settled = await settle();
      return { ...result, ...page() };
    },
    async look() {
      return { ...page(), viewport: { width: innerWidth, height: innerHeight }, scroll: { x: scrollX, y: scrollY }, aria: outline() };
    },
    async ping() {
      return {};
    },
  };

  window.addEventListener("message", (event) => {
    if (event.origin !== STAGE || event.source !== window.parent) return;
    const message = event.data;
    if (!message || message.recapp !== 1 || typeof message.id !== "number") return;
    const command = commands[message.type];
    if (!command) {
      say({ id: message.id, ok: false, error: `Unknown command: ${message.type}` });
      return;
    }
    command(message.beat ?? {}, message.id).then(
      (result) => say({ id: message.id, ok: true, ...result }),
      (error) => say({ id: message.id, ok: false, error: error instanceof Error ? error.message : String(error) }),
    );
  });

  for (const type of ["pointerdown", "keydown", "wheel"]) {
    window.addEventListener(
      type,
      (event) => {
        if (event.isTrusted) say({ event: "viewer", input: type });
      },
      { capture: true, passive: true },
    );
  }
  window.addEventListener("pagehide", () => say({ event: "leaving" }));
  const ready = () => say({ event: "ready", ...page() });
  if (document.readyState === "complete") ready();
  else window.addEventListener("load", ready);
})();
