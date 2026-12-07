(function driver(config, view) {
    const scope = window;
    if (scope.__recappDriver)
        return;
    const framed = window.parent !== window;
    const freshMark = "__recapp_fresh";
    const opened = new URL(location.href);
    const stageOrigin = config.stageOrigin ?? location.origin;
    const prefixes = config.freshPrefixes;
    const fresh = framed && opened.searchParams.has(freshMark);
    if (fresh && prefixes !== null) {
        for (const area of ["localStorage", "sessionStorage"]) {
            try {
                const storage = window[area];
                const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index) ?? "");
                for (const key of keys)
                    if (prefixes.some((prefix) => key.startsWith(prefix)))
                        storage.removeItem(key);
            }
            catch { }
        }
    }
    else if (fresh) {
        try {
            localStorage.clear();
        }
        catch { }
        try {
            sessionStorage.clear();
        }
        catch { }
        try {
            const listing = indexedDB.databases;
            if (listing)
                void listing.call(indexedDB).then((all) => all.forEach((db) => db.name && indexedDB.deleteDatabase(db.name)), () => { });
        }
        catch { }
        try {
            if ("serviceWorker" in navigator)
                void navigator.serviceWorker.getRegistrations().then((all) => all.forEach((one) => void one.unregister()), () => { });
        }
        catch { }
        try {
            if ("caches" in window)
                void caches.keys().then((all) => all.forEach((key) => void caches.delete(key)), () => { });
        }
        catch { }
    }
    if (fresh) {
        opened.searchParams.delete(freshMark);
        history.replaceState(history.state, "", opened.pathname + opened.search + opened.hash);
    }
    let signingIn = null;
    const signing = (state) => {
        signingIn = state;
        try {
            sessionStorage.setItem(config.signInMark, state);
        }
        catch { }
    };
    if (!framed) {
        try {
            if (opened.searchParams.has(config.signInMark)) {
                sessionStorage.setItem(config.signInMark, "open");
                opened.searchParams.delete(config.signInMark);
                history.replaceState(history.state, "", opened.pathname + opened.search + opened.hash);
            }
            signingIn = sessionStorage.getItem(config.signInMark);
        }
        catch { }
    }
    let redirected = false;
    try {
        redirected = document.cookie.split(";").some((part) => part.trim() === `${config.awayCookie}=1`);
        if (redirected)
            document.cookie = `${config.awayCookie}=; Max-Age=0; Path=/`;
    }
    catch { }
    if (signingIn === "open" && redirected)
        signingIn = "away";
    if (signingIn === "away")
        signing("back");
    else if (signingIn === "left") {
        const answered = opened.searchParams.has("state") || opened.searchParams.has("code") || opened.searchParams.has("SAMLResponse");
        let elsewhere = false;
        try {
            elsewhere = document.referrer !== "" && new URL(document.referrer).origin !== location.origin;
        }
        catch { }
        signing(answered || elsewhere ? "back" : "open");
    }
    if (config.session !== null && signingIn === null)
        view.restoreSession(config.session, null, config.sessionMark);
    const fail = (code, message) => ({ code, message });
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const tell = (message) => {
        const full = { recapp: config.protocol, ...message };
        if (framed)
            window.parent.postMessage(full, stageOrigin);
        else
            scope.__recappEvent?.(full);
    };
    const stalled = document.documentElement.getAttribute(config.stalledMark);
    const nativeFetchForProbe = typeof window.fetch === "function" ? window.fetch.bind(window) : null;
    let inFlight = 0;
    let lastChange = performance.now();
    const changed = () => {
        lastChange = performance.now();
    };
    const nativeFetch = window.fetch;
    if (typeof nativeFetch === "function") {
        window.fetch = function (...args) {
            inFlight += 1;
            const done = () => {
                inFlight -= 1;
                changed();
            };
            const answer = nativeFetch.apply(this, args);
            answer.then(done, done);
            return answer;
        };
    }
    const nativeSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function (...args) {
        inFlight += 1;
        this.addEventListener("loadend", () => {
            inFlight -= 1;
            changed();
        });
        return nativeSend.apply(this, args);
    };
    new MutationObserver(changed).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    let leavingSince = null;
    const leavingSoon = () => leavingSince !== null && performance.now() - leavingSince < config.leavingLimitMs;
    const startsLeaving = () => {
        leavingSince = performance.now();
    };
    const navigation = window.navigation;
    if (navigation && typeof navigation.addEventListener === "function") {
        navigation.addEventListener("navigate", (event) => {
            const about = event;
            if (about.destination?.sameDocument !== false || about.hashChange || (about.downloadRequest ?? null) !== null)
                return;
            const to = about.destination.url ?? "";
            const leaves = /^https?:/i.test(to) && outside(to) !== null;
            if (leaves && signingIn !== null)
                signing(signingIn === "done" ? "done" : "away");
            if (leaves && framed) {
                tell({ event: "outside", url: to.slice(0, 2000) });
                if (event.cancelable) {
                    event.preventDefault();
                    return;
                }
            }
            startsLeaving();
        });
    }
    else {
        window.addEventListener("pagehide", () => {
            if (signingIn === "open")
                signing("left");
        });
        window.addEventListener("click", (event) => {
            const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
            if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || link.hasAttribute("download"))
                return;
            const to = link.href.split("#")[0];
            setTimeout(() => {
                if (!event.defaultPrevented && /^https?:/.test(link.href) && to !== location.href.split("#")[0])
                    startsLeaving();
            }, 0);
        });
        window.addEventListener("submit", (event) => {
            setTimeout(() => {
                if (!event.defaultPrevented)
                    startsLeaving();
            }, 0);
        });
    }
    async function quiet(limitMs) {
        const started = performance.now();
        for (;;) {
            if (leavingSoon())
                return false;
            if (document.readyState === "complete" && inFlight <= 0 && performance.now() - lastChange >= config.quietMs)
                return true;
            if (performance.now() - started >= limitMs)
                return false;
            await sleep(25);
        }
    }
    const norm = (text) => (text ?? "").replace(/[​­]/g, "").replace(/\s+/g, " ").trim();
    const has = (text, query) => norm(text).toLowerCase().includes(norm(query).toLowerCase());
    function styleOf(el) {
        return getComputedStyle(el);
    }
    function visible(el) {
        const style = styleOf(el);
        if (style.display === "contents") {
            for (const child of el.children)
                if (visible(child))
                    return true;
            return false;
        }
        if (style.visibility !== "visible")
            return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
    }
    function hiddenFromReaders(el) {
        for (let at = el; at; at = at.parentElement) {
            if (at.getAttribute("aria-hidden") === "true")
                return true;
            const style = styleOf(at);
            if (style.display === "none")
                return true;
            if (at === el && style.visibility !== "visible")
                return true;
            if (at instanceof HTMLElement && at.hidden && style.display === "none")
                return true;
        }
        return false;
    }
    const INPUT_ROLES = { button: "button", submit: "button", reset: "button", image: "button", file: "button", checkbox: "checkbox", radio: "radio", range: "slider", number: "spinbutton", search: "searchbox", hidden: "" };
    const TAG_ROLES = {
        article: "article",
        aside: "complementary",
        blockquote: "blockquote",
        button: "button",
        caption: "caption",
        code: "code",
        datalist: "listbox",
        dd: "definition",
        del: "deletion",
        details: "group",
        dfn: "term",
        dialog: "dialog",
        dt: "term",
        em: "emphasis",
        fieldset: "group",
        figure: "figure",
        hr: "separator",
        html: "document",
        ins: "insertion",
        li: "listitem",
        main: "main",
        mark: "mark",
        math: "math",
        menu: "list",
        meter: "meter",
        nav: "navigation",
        ol: "list",
        optgroup: "group",
        option: "option",
        output: "status",
        p: "paragraph",
        progress: "progressbar",
        search: "search",
        strong: "strong",
        sub: "subscript",
        sup: "superscript",
        svg: "img",
        table: "table",
        tbody: "rowgroup",
        td: "cell",
        textarea: "textbox",
        tfoot: "rowgroup",
        th: "columnheader",
        thead: "rowgroup",
        time: "time",
        tr: "row",
        ul: "list",
    };
    const NAMED_BY_CONTENT = new Set(["button", "cell", "checkbox", "columnheader", "gridcell", "heading", "link", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "radio", "row", "rowheader", "switch", "tab", "tooltip", "treeitem"]);
    const SECTIONING = "article, aside, main, nav, section";
    function explicitName(el) {
        return norm(el.getAttribute("aria-label")) !== "" || el.hasAttribute("aria-labelledby");
    }
    function implicitRole(el) {
        const tag = el.tagName.toLowerCase();
        if (tag === "a" || tag === "area")
            return el.hasAttribute("href") ? "link" : "";
        if (/^h[1-6]$/.test(tag))
            return "heading";
        if (tag === "input") {
            const type = (el.getAttribute("type") ?? "text").toLowerCase();
            if (type in INPUT_ROLES)
                return INPUT_ROLES[type] ?? "";
            const list = el.getAttribute("list");
            if (list && document.getElementById(list) instanceof HTMLDataListElement && /^(text|search|email|tel|url|)$/.test(type))
                return "combobox";
            return "textbox";
        }
        if (tag === "select")
            return el.multiple || el.size > 1 ? "listbox" : "combobox";
        if (tag === "img")
            return el.getAttribute("alt") === "" && !el.getAttribute("title") && !explicitName(el) ? "presentation" : "img";
        if (tag === "header")
            return el.closest(SECTIONING) ? "" : "banner";
        if (tag === "footer")
            return el.closest(SECTIONING) ? "" : "contentinfo";
        if (tag === "section")
            return explicitName(el) ? "region" : "";
        if (tag === "form")
            return explicitName(el) ? "form" : "";
        return TAG_ROLES[tag] ?? "";
    }
    function roleOf(el) {
        const explicit = (el.getAttribute("role") ?? "").trim().split(/\s+/)[0] ?? "";
        if (explicit !== "" && explicit !== "none" && explicit !== "presentation")
            return explicit;
        if (explicit !== "")
            return "";
        return implicitRole(el);
    }
    function labelsOf(el) {
        const texts = [];
        const labelledBy = el.getAttribute("aria-labelledby");
        if (labelledBy) {
            const named = labelledBy
                .split(/\s+/)
                .map((id) => norm(contentOf(document.getElementById(id))))
                .filter((one) => one !== "");
            if (named.length > 0)
                return named;
        }
        const aria = norm(el.getAttribute("aria-label"));
        if (aria)
            return [aria];
        const labels = el.labels;
        if (labels)
            for (const label of labels)
                texts.push(norm(contentOf(label, el)));
        return texts.filter((one) => one !== "");
    }
    function contentOf(el, skip = null) {
        if (!el)
            return "";
        let out = "";
        for (const child of el.childNodes) {
            if (child.nodeType === Node.TEXT_NODE) {
                out += child.textContent ?? "";
            }
            else if (child instanceof Element && child !== skip && !/^(script|style|noscript|template)$/i.test(child.tagName)) {
                if (child.getAttribute("aria-hidden") === "true")
                    continue;
                const style = styleOf(child);
                if (style.display === "none")
                    continue;
                const block = style.display !== "inline";
                const aria = norm(child.getAttribute("aria-label"));
                const inner = aria || (child instanceof HTMLImageElement ? child.alt : child instanceof HTMLInputElement || child instanceof HTMLSelectElement || child instanceof HTMLTextAreaElement ? "" : contentOf(child, skip));
                out += block ? ` ${inner} ` : inner;
            }
        }
        return out;
    }
    function nameOf(el) {
        const labels = labelsOf(el);
        if (labels.length > 0)
            return norm(labels.join(" "));
        const tag = el.tagName.toLowerCase();
        const role = roleOf(el);
        if (tag === "input" && /^(button|submit|reset)$/i.test(el.type)) {
            return norm(el.value) || norm(el.getAttribute("title")) || (el.type === "submit" ? "Submit" : el.type === "reset" ? "Reset" : "");
        }
        if (tag === "input" && el.type === "image")
            return norm(el.getAttribute("alt")) || norm(el.getAttribute("title")) || "Submit";
        if (tag === "input" || tag === "textarea" || tag === "select")
            return norm(el.getAttribute("title")) || norm(el.getAttribute("placeholder"));
        if (tag === "img" || tag === "area")
            return norm(el.getAttribute("alt")) || norm(el.getAttribute("title"));
        if (tag === "fieldset")
            return norm(contentOf(el.querySelector(":scope > legend"))) || norm(el.getAttribute("title"));
        if (tag === "figure")
            return norm(contentOf(el.querySelector(":scope > figcaption"))) || norm(el.getAttribute("title"));
        if (tag === "table")
            return norm(contentOf(el.querySelector(":scope > caption"))) || norm(el.getAttribute("title"));
        if (tag === "svg")
            return norm(el.querySelector(":scope > title")?.textContent) || norm(el.getAttribute("title"));
        if (NAMED_BY_CONTENT.has(role))
            return norm(contentOf(el)) || norm(el.getAttribute("title"));
        return norm(el.getAttribute("title"));
    }
    function textOf(el) {
        if (el instanceof HTMLInputElement && /^(button|submit|reset)$/.test(el.type))
            return el.value;
        return el.textContent ?? "";
    }
    function skippedForText(el) {
        return /^(script|style|noscript|template)$/i.test(el.tagName) || document.head.contains(el);
    }
    function matches(target) {
        const all = (selector) => [...document.querySelectorAll(selector)];
        switch (target.find) {
            case "css":
                return all(target.query);
            case "role":
                return all("*").filter((el) => roleOf(el) === target.role && !hiddenFromReaders(el) && (target.query === "" || has(nameOf(el), target.query)));
            case "label":
                return all("*").filter((el) => labelsOf(el).some((label) => has(label, target.query)));
            case "placeholder":
                return all("[placeholder]").filter((el) => has(el.getAttribute("placeholder"), target.query));
            case "text": {
                const found = [];
                for (const el of all("body, body *")) {
                    if (skippedForText(el) || !has(textOf(el), target.query))
                        continue;
                    let inChild = false;
                    for (const child of el.children) {
                        if (!skippedForText(child) && has(textOf(child), target.query)) {
                            inChild = true;
                            break;
                        }
                    }
                    if (!inChild)
                        found.push(el);
                }
                return found;
            }
            default:
                throw fail("failed", "The step does not say how to find its target");
        }
    }
    function locate(target) {
        return matches(target)[0] ?? null;
    }
    function shift(start, size, shownStart, shownSize) {
        const end = start + size;
        const shownEnd = shownStart + shownSize;
        const seen = Math.min(end, shownEnd) - Math.max(start, shownStart);
        if (seen >= size - 0.5 || seen >= shownSize - 0.5)
            return 0;
        if (seen <= 0)
            return start + size / 2 - (shownStart + shownSize / 2);
        const farEdge = (end > shownEnd && size < shownSize) || (end < shownEnd && size > shownSize);
        return farEdge ? end - shownEnd : start - shownStart;
    }
    function reveal(el) {
        const native = el.scrollIntoViewIfNeeded;
        if (typeof native === "function") {
            native.call(el, true);
            return;
        }
        let pinned = styleOf(el).position === "fixed";
        for (let box = el.parentElement; box && box !== document.documentElement && box !== document.body; box = box.parentElement) {
            const style = styleOf(box);
            if (/^(auto|scroll|hidden)$/.test(style.overflowX) || /^(auto|scroll|hidden)$/.test(style.overflowY)) {
                const rect = el.getBoundingClientRect();
                const around = box.getBoundingClientRect();
                box.scrollBy({
                    left: shift(rect.left, rect.width, around.left + box.clientLeft, box.clientWidth),
                    top: shift(rect.top, rect.height, around.top + box.clientTop, box.clientHeight),
                    behavior: "instant",
                });
            }
            if (style.position === "fixed")
                pinned = true;
        }
        if (pinned)
            return;
        const rect = el.getBoundingClientRect();
        window.scrollBy({
            left: shift(rect.left, rect.width, 0, document.documentElement.clientWidth),
            top: shift(rect.top, rect.height, 0, document.documentElement.clientHeight),
            behavior: "instant",
        });
    }
    const FALLBACK_SCROLL_MS = 700;
    let gliding = 0;
    function pageView() {
        return { scroll: window.scrollY, height: window.innerHeight, page: Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0) };
    }
    function glide(to, durationMs) {
        const ticket = ++gliding;
        const from = window.scrollY;
        if (Math.abs(to - from) < 1)
            return Promise.resolve();
        const length = durationMs > 0 ? durationMs : FALLBACK_SCROLL_MS;
        const started = performance.now();
        return new Promise((resolve) => {
            const frame = () => {
                if (ticket !== gliding)
                    return resolve();
                const share = Math.min(1, (performance.now() - started) / length);
                window.scrollTo({ top: view.eased(from, to, share), left: window.scrollX, behavior: "instant" });
                if (share >= 1)
                    resolve();
                else
                    requestAnimationFrame(frame);
            };
            requestAnimationFrame(frame);
        });
    }
    async function centre(el, durationMs) {
        const rect = el.getBoundingClientRect();
        const now = pageView();
        await glide(view.aimScroll({ top: rect.top + now.scroll, height: rect.height }, now), durationMs);
    }
    function followResult(plan, startedAt, near) {
        const span = view.changedSpan(near);
        const now = pageView();
        const wanted = view.resultScroll(span, now);
        if (Math.abs(wanted - now.scroll) < 1)
            return;
        setTimeout(() => void glide(wanted, plan.durationMs), Math.max(0, startedAt + plan.afterMs - performance.now()));
    }
    async function waitFor(target, what, reveals = true) {
        if (target.query === "")
            throw fail("failed", `The step "${what}" does not say what to act on`);
        const started = performance.now();
        for (;;) {
            let el;
            try {
                el = locate(target);
            }
            catch (error) {
                if (error.code)
                    throw error;
                throw fail("failed", `"${target.query}" is not something the page can be searched for: ${error instanceof Error ? error.message : String(error)}`);
            }
            if (el && visible(el)) {
                if (reveals)
                    reveal(el);
                return el;
            }
            if (performance.now() - started > config.targetTimeoutMs) {
                const how = target.find === "role" ? `${target.role} "${target.query}"` : `${target.find} "${target.query}"`;
                throw fail("not-found", el ? `The page has ${how}, but it is not visible` : `Nothing on the page matches ${how}`);
            }
            await sleep(50);
        }
    }
    function boxOf(el) {
        const rect = el.getBoundingClientRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }
    function middle(el) {
        const rect = el.getBoundingClientRect();
        return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    }
    function controlOf(el) {
        if (el instanceof HTMLLabelElement && el.control)
            return el.control;
        return el;
    }
    function focusTarget(el) {
        const holder = el.closest("input, select, textarea, button, a[href], summary, [tabindex], [contenteditable=''], [contenteditable='true']");
        return holder instanceof HTMLElement ? holder : null;
    }
    function mouse(el, type, point, pointer = false) {
        const init = {
            bubbles: !/(enter|leave)$/.test(type),
            cancelable: true,
            composed: true,
            view: window,
            clientX: point.x,
            clientY: point.y,
            screenX: point.x,
            screenY: point.y,
            button: 0,
            buttons: /down$/.test(type) ? 1 : 0,
            detail: /^(click|mousedown|mouseup)$/.test(type) ? 1 : 0,
        };
        return el.dispatchEvent(pointer ? new PointerEvent(type, { ...init, pointerId: 1, pointerType: "mouse", isPrimary: true }) : new MouseEvent(type, init));
    }
    let hovered = null;
    function hoverOver(el, point) {
        if (hovered && hovered !== el && hovered.isConnected) {
            mouse(hovered, "pointerout", point, true);
            mouse(hovered, "mouseout", point);
            if (!hovered.contains(el)) {
                mouse(hovered, "pointerleave", point, true);
                mouse(hovered, "mouseleave", point);
            }
        }
        mouse(el, "pointerover", point, true);
        mouse(el, "pointerenter", point, true);
        mouse(el, "mouseover", point);
        mouse(el, "mouseenter", point);
        mouse(el, "pointermove", point, true);
        mouse(el, "mousemove", point);
        hovered = el;
    }
    function topAt(el) {
        const point = middle(el);
        const top = document.elementFromPoint(point.x, point.y);
        if (top && (el.contains(top) || top.contains(el)))
            return el.contains(top) ? top : el;
        const label = top?.closest("label");
        if (label && label.control === el)
            return top;
        const what = top ? `<${top.tagName.toLowerCase()}>${norm(top.textContent).slice(0, 40)}` : "nothing is at that place";
        throw fail("covered", `Something else covers the target: ${what}`);
    }
    let held = null;
    function focusEvents(el, plain, bubbling, other) {
        el.dispatchEvent(new FocusEvent(plain, { relatedTarget: other, composed: true }));
        el.dispatchEvent(new FocusEvent(bubbling, { relatedTarget: other, bubbles: true, composed: true }));
    }
    function letGo(next) {
        const was = held;
        held = null;
        if (was && was.isConnected && was !== next)
            focusEvents(was, "blur", "focusout", next);
    }
    function focusOn(el) {
        if (document.activeElement !== el)
            el.focus({ preventScroll: true });
        if (document.activeElement === el) {
            letGo(el);
            return true;
        }
        if (held === el)
            return false;
        const from = held && held.isConnected ? held : null;
        const really = document.activeElement;
        if (really instanceof HTMLElement && really !== document.body)
            really.blur();
        letGo(el);
        held = el;
        focusEvents(el, "focus", "focusin", from);
        return false;
    }
    function unfocus() {
        const really = document.activeElement;
        if (really instanceof HTMLElement && really !== document.body)
            really.blur();
        letGo(null);
    }
    function focused() {
        if (held && held.isConnected)
            return held;
        return document.activeElement ?? document.body;
    }
    window.addEventListener("focusin", (event) => {
        if (event.isTrusted && held && event.target !== held)
            letGo(event.target instanceof Element ? event.target : null);
    }, true);
    function outside(address) {
        let to;
        try {
            to = new URL(address, document.baseURI);
        }
        catch {
            return null;
        }
        if (/^(javascript|blob|data|about):$/.test(to.protocol))
            return null;
        if (!/^https?:$/.test(to.protocol))
            return `a ${to.protocol.replace(/:$/, "")} address`;
        return to.origin === location.origin ? null : to.origin;
    }
    function formLeads(form, submitter) {
        if ((submitter?.getAttribute("formmethod") ?? form.getAttribute("method") ?? "").toLowerCase() === "dialog")
            return null;
        const action = submitter?.getAttribute("formaction") ?? form.getAttribute("action");
        return action ? outside(action) : null;
    }
    function submitterOf(form) {
        for (const one of form.elements) {
            const submits = (one instanceof HTMLButtonElement && one.type === "submit") || (one instanceof HTMLInputElement && /^(submit|image)$/.test(one.type));
            if (submits && !one.disabled)
                return one;
        }
        return null;
    }
    function toldOutside(address) {
        if (!framed || address === null)
            return;
        try {
            const to = new URL(address, document.baseURI);
            if (/^https?:$/.test(to.protocol))
                tell({ event: "outside", url: to.href.slice(0, 2000) });
        }
        catch { }
    }
    function staysInside(el) {
        const link = el.closest("a[href], area[href]");
        const where = link ? outside(link.getAttribute("href") ?? "") : null;
        if (where) {
            toldOutside(link?.getAttribute("href") ?? null);
            throw fail("outside-product", `The link leads to ${where}, which is outside the product, so it was not followed`);
        }
        const button = el.closest("button, input[type=submit], input[type=image]");
        const submits = (button instanceof HTMLButtonElement && button.type === "submit") || (button instanceof HTMLInputElement && /^(submit|image)$/.test(button.type));
        const form = submits ? button.form : null;
        const sentTo = form ? formLeads(form, button) : null;
        if (sentTo) {
            toldOutside(button?.getAttribute("formaction") ?? form?.getAttribute("action") ?? null);
            throw fail("outside-product", `The form sends what was typed to ${sentTo}, which is outside the product, so it was not sent`);
        }
    }
    function click(el) {
        const hit = topAt(el);
        staysInside(hit);
        const point = middle(el);
        hoverOver(hit, point);
        mouse(hit, "pointerdown", point, true);
        if (mouse(hit, "mousedown", point)) {
            const label = hit.closest("label");
            const labelled = label instanceof HTMLLabelElement && label.control instanceof HTMLElement && !label.control.disabled ? label.control : null;
            const focus = focusTarget(hit) ?? focusTarget(el) ?? labelled;
            if (focus)
                focusOn(focus);
            else
                unfocus();
        }
        mouse(hit, "pointerup", point, true);
        mouse(hit, "mouseup", point);
        mouse(hit, "click", point);
    }
    const KEY_CODES = { " ": "Space", Enter: "Enter", Tab: "Tab", Escape: "Escape", Backspace: "Backspace", Delete: "Delete" };
    function chordOf(value) {
        const parts = value === "+" ? ["+"] : value.split("+").map((part) => (part === "" ? "+" : part));
        const key = parts.pop() ?? "";
        const names = new Set(parts.map((part) => part.toLowerCase()));
        const mac = /mac/i.test(navigator.platform);
        const controlOrMeta = names.has("controlormeta");
        return {
            key: key === "Space" ? " " : key,
            ctrlKey: names.has("control") || names.has("ctrl") || (controlOrMeta && !mac),
            shiftKey: names.has("shift"),
            altKey: names.has("alt"),
            metaKey: names.has("meta") || (controlOrMeta && mac),
        };
    }
    function key(el, type, chord) {
        const name = chord.key;
        const code = name.length === 1 ? (/[a-z]/i.test(name) ? `Key${name.toUpperCase()}` : /\d/.test(name) ? `Digit${name}` : (KEY_CODES[name] ?? "")) : (KEY_CODES[name] ?? name);
        return el.dispatchEvent(new KeyboardEvent(type, { ...chord, code, bubbles: true, cancelable: true, composed: true, view: window }));
    }
    const plain = (name) => ({ key: name, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false });
    function setValue(el, value) {
        const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
        if (setter)
            setter.call(el, value);
        else
            el.value = value;
    }
    function editable(el) {
        return el instanceof HTMLElement && el.isContentEditable;
    }
    const TYPED = /^(text|search|email|tel|url|password|number|)$/;
    function typable(el) {
        if (el instanceof HTMLTextAreaElement)
            return true;
        return el instanceof HTMLInputElement && TYPED.test(el.type);
    }
    function textIn(el) {
        if (typable(el))
            return el.value;
        return editable(el) ? (el.textContent ?? "") : "";
    }
    function insert(el, text) {
        if (document.activeElement === el && document.execCommand("insertText", false, text))
            return;
        if (!typable(el) && !editable(el))
            return;
        if (!el.dispatchEvent(new InputEvent("beforeinput", { bubbles: true, cancelable: true, composed: true, data: text, inputType: "insertText" })))
            return;
        if (typable(el))
            setValue(el, el.value + text);
        else if (editable(el)) {
            el.append(text);
            el.normalize();
        }
        el.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, data: text, inputType: "insertText" }));
    }
    function erase(el, all) {
        const before = textIn(el);
        if (before === "")
            return false;
        if (document.activeElement === el) {
            if (all) {
                if (typable(el))
                    el.select();
                else
                    document.execCommand("selectAll", false);
            }
            if (document.execCommand("delete", false) && textIn(el) !== before && (!all || textIn(el) === ""))
                return true;
        }
        const left = all ? "" : [...textIn(el)].slice(0, -1).join("");
        if (typable(el))
            setValue(el, left);
        else if (editable(el))
            el.textContent = left;
        el.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "deleteContentBackward" }));
        return true;
    }
    function shortly(text) {
        return text.length > 80 ? `${text.slice(0, 80)}…` : text;
    }
    async function fill(el, value, id, gap) {
        const field = controlOf(el);
        if (field instanceof HTMLSelectElement)
            throw fail("unsupported", "A list is chosen from, not typed into: the step should select");
        const picker = field instanceof HTMLInputElement && !TYPED.test(field.type) ? field : null;
        if (!picker && !typable(field) && !editable(field))
            throw fail("unsupported", "The target is not something text can be typed into");
        if (field.disabled || field.readOnly)
            throw fail("failed", "The field does not take input now");
        focusOn(field);
        if (picker && picker.type === "file")
            throw fail("unsupported", "A file cannot be put into the field by a script in the viewer's page, and the file dialog cannot be opened by one either");
        if (picker) {
            setValue(picker, value);
            if (picker.value !== value)
                throw fail("failed", `The field does not take "${shortly(value)}": it holds "${shortly(picker.value)}"`);
            picker.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
            picker.dispatchEvent(new Event("change", { bubbles: true }));
            return;
        }
        if (erase(field, true)) {
            if (textIn(field) !== "")
                throw fail("failed", `The field could not be emptied before typing: it still holds "${shortly(textIn(field))}"`);
            tell({ event: "typed", id, key: "Backspace" });
        }
        if (gap > 0)
            await sleep(gap * 3);
        for (const char of value) {
            const chord = plain(char === "\n" ? "Enter" : char);
            if (key(field, "keydown", chord)) {
                if (char !== "\n")
                    key(field, "keypress", chord);
                insert(field, char);
            }
            key(field, "keyup", chord);
            tell({ event: "typed", id, key: char });
            if (gap > 0)
                await sleep(gap);
        }
        if (typable(field)) {
            const wanted = field instanceof HTMLInputElement ? value.replace(/[\r\n]/g, "") : value.replace(/\r\n?/g, "\n");
            if (textIn(field) !== wanted) {
                setValue(field, wanted);
                const taken = textIn(field);
                if (taken !== wanted)
                    throw fail("failed", `The field did not take the text: it holds "${shortly(taken)}" and not "${shortly(wanted)}"`);
                field.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, data: wanted, inputType: "insertReplacementText" }));
            }
            field.dispatchEvent(new Event("change", { bubbles: true }));
        }
        else if (editable(field) && norm(field.innerText) !== norm(value)) {
            field.textContent = value;
            field.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, data: value, inputType: "insertReplacementText" }));
            if (norm(field.innerText) !== norm(value))
                throw fail("failed", `The field did not take the text: it holds "${shortly(norm(field.innerText))}"`);
        }
    }
    function listOf(select) {
        const options = [...select.options].map((option) => ({
            value: option.value,
            label: norm(option.label || option.textContent),
            disabled: option.disabled || (option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled),
            selected: option.selected,
        }));
        const chosen = options.find((option) => option.selected) ?? null;
        return { box: boxOf(select), options, chosen: chosen ? chosen.label : null, multiple: select.multiple, disabled: select.disabled };
    }
    const PICKERS = /^(date|time|datetime-local|month|week|color)$/;
    const NO_LIST = "A script cannot open a native list of options, so nothing opened in the page";
    const NO_FILE = "A script cannot open the file dialog or put a file into the field in the viewer's page, so no file was chosen";
    const NO_PICKER = "A script cannot open the browser's own calendar, clock or colour picker, so none opened; the value of the field can be set by filling it";
    const NO_HOVER = "The pointer's events were sent to the page, but a script cannot put the browser's own pointer there, so what the page shows only through its :hover styles, such as a menu or a tooltip, did not appear";
    function limitOf(control) {
        if (control instanceof HTMLSelectElement)
            return { kind: "native-list", text: NO_LIST, list: listOf(control) };
        if (control instanceof HTMLInputElement && control.type === "file")
            return { kind: "file-dialog", text: NO_FILE, list: null };
        if (control instanceof HTMLInputElement && PICKERS.test(control.type))
            return { kind: "picker", text: NO_PICKER, list: null };
        return null;
    }
    let asked = null;
    let lastLimit = null;
    const inputClick = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function () {
        if (this.type === "file" || this.type === "color")
            asked = limitOf(this) ?? asked;
        return inputClick.call(this);
    };
    for (const kind of [HTMLInputElement, HTMLSelectElement]) {
        const proto = kind.prototype;
        const native = proto.showPicker;
        if (typeof native !== "function")
            continue;
        proto.showPicker = function () {
            asked = limitOf(this) ?? asked;
            return native.call(this);
        };
    }
    function hoverLimit(el) {
        const chain = [];
        for (let at = el; at; at = at.parentElement)
            chain.push(at);
        const hovering = (rules) => {
            for (const rule of rules) {
                const inner = rule.cssRules;
                if (rule instanceof CSSStyleRule && rule.selectorText.includes(":hover")) {
                    for (const selector of rule.selectorText.split(",")) {
                        const at = selector.indexOf(":hover");
                        if (at < 0)
                            continue;
                        const subject = selector.slice(0, at).trim() || "*";
                        try {
                            if (chain.some((one) => one.matches(subject)))
                                return true;
                        }
                        catch { }
                    }
                }
                if (inner && inner.length > 0 && hovering(inner))
                    return true;
            }
            return false;
        };
        for (const sheet of [...document.styleSheets, ...(document.adoptedStyleSheets ?? [])]) {
            try {
                if (hovering(sheet.cssRules))
                    return { kind: "hover", text: NO_HOVER, list: null };
            }
            catch { }
        }
        return null;
    }
    function opensByKey(el, value) {
        const chord = chordOf(value);
        const control = limitOf(el);
        if (!control)
            return null;
        const opens = chord.key === " " || chord.key === "F4" || (chord.altKey && /^Arrow(Down|Up)$/.test(chord.key)) || (chord.key === "Enter" && control.kind !== "picker");
        return opens ? control : null;
    }
    function optionsOf(select) {
        return [...select.options].map((option) => norm(option.label || option.textContent));
    }
    function choose(el, value) {
        const select = controlOf(el);
        if (!(select instanceof HTMLSelectElement))
            throw fail("unsupported", "The target is not a native list of options");
        const options = [...select.options];
        const option = options.find((one) => one.value === value) ?? options.find((one) => norm(one.label || one.textContent) === norm(value)) ?? options.find((one) => has(one.label || one.textContent, value));
        if (!option)
            throw fail("not-found", `The list has no option "${value}"`);
        if (option.disabled || select.disabled)
            throw fail("failed", `The option "${value}" cannot be chosen now`);
        focusOn(select);
        if (select.multiple)
            for (const one of options)
                one.selected = one === option;
        else
            setValue(select, option.value);
        option.selected = true;
        if (select.selectedOptions[0] !== option)
            throw fail("failed", `The list did not take the option "${value}"`);
        select.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
        select.dispatchEvent(new Event("change", { bubbles: true }));
        return norm(option.label || option.textContent);
    }
    function tabStops() {
        return [...document.querySelectorAll("input, select, textarea, button, a[href], summary, [tabindex], [contenteditable=''], [contenteditable='true']")].filter((one) => one.tabIndex >= 0 && !one.disabled && visible(one));
    }
    function press(value) {
        const chord = chordOf(value);
        const el = focused();
        const name = chord.key;
        const command = chord.ctrlKey || chord.metaKey;
        if (key(el, "keydown", chord)) {
            const text = typable(el) || editable(el);
            if (name === "Enter" && !command) {
                if (el.matches("button, a[href], summary, input[type=submit], input[type=button], input[type=reset], input[type=image]")) {
                    staysInside(el);
                    el.click();
                }
                else if (el instanceof HTMLTextAreaElement || editable(el))
                    insert(el, "\n");
                else if (el instanceof HTMLInputElement && el.form) {
                    const submitter = submitterOf(el.form);
                    const sentTo = formLeads(el.form, submitter);
                    if (sentTo)
                        throw fail("outside-product", `The form sends what was typed to ${sentTo}, which is outside the product, so it was not sent`);
                    if (submitter)
                        submitter.click();
                    else
                        el.form.requestSubmit();
                }
            }
            else if (name === " " && el.matches("button, summary, input[type=checkbox], input[type=radio], input[type=submit], input[type=button]")) {
                staysInside(el);
                el.click();
            }
            else if (name === "Backspace" || name === "Delete") {
                if (text)
                    erase(el, false);
            }
            else if (name === "Tab") {
                const stops = tabStops();
                const at = stops.indexOf(el);
                const next = stops[(at + (chord.shiftKey ? -1 : 1) + stops.length) % Math.max(stops.length, 1)];
                if (next)
                    focusOn(next);
            }
            else if (name === "Escape") {
                const dialog = el.closest("dialog[open]") ?? document.querySelector("dialog[open]");
                if (dialog instanceof HTMLDialogElement && dialog.dispatchEvent(new Event("cancel", { cancelable: true })))
                    dialog.close();
            }
            else if ((name === "ArrowDown" || name === "ArrowUp") && el instanceof HTMLSelectElement) {
                const to = el.selectedIndex + (name === "ArrowDown" ? 1 : -1);
                if (to >= 0 && to < el.options.length) {
                    el.selectedIndex = to;
                    el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
                    el.dispatchEvent(new Event("change", { bubbles: true }));
                }
            }
            else if (command && name.toLowerCase() === "a" && text) {
                if (typable(el))
                    el.select();
                else
                    document.execCommand("selectAll", false);
            }
            else if (name.length === 1 && !command && !chord.altKey) {
                key(el, "keypress", chord);
                if (text)
                    insert(el, name);
            }
        }
        key(el, "keyup", chord);
    }
    function insideProduct(value) {
        let to;
        try {
            to = new URL(value, location.href);
        }
        catch {
            throw fail("failed", `"${value}" is not an address`);
        }
        if (to.origin === location.origin)
            return to;
        const local = /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/;
        if (/^https?:$/.test(to.protocol) && (local.test(to.hostname) || to.hostname === location.hostname))
            return new URL(to.pathname + to.search + to.hash, location.origin);
        throw fail("outside-product", `The address ${to.origin} is outside the product`);
    }
    function go(to) {
        const samePage = to !== null && to.pathname === location.pathname && to.search === location.search;
        setTimeout(() => {
            if (to === null)
                location.reload();
            else if (samePage) {
                history.replaceState(history.state, "", to.href);
                location.reload();
            }
            else
                location.assign(to.href);
        }, 0);
    }
    const place = () => ({ url: location.pathname + location.search + location.hash, title: document.title });
    let touched = null;
    const sealed = () => `${place().url}\n${outline().replace(/ \[focused\]/g, "")}`;
    const OUTLINE_LEAVES = new Set(["button", "link", "heading", "textbox", "searchbox", "combobox", "checkbox", "radio", "img", "option", "slider", "spinbutton", "switch", "tab", "menuitem", "progressbar", "separator"]);
    const OUTLINE_SKIPPED = new Set(["paragraph", "strong", "emphasis", "code", "time", "mark", "subscript", "superscript", "term", "definition", "deletion", "insertion", "blockquote", "caption", "document", "presentation", "rowgroup", "generic"]);
    function outline() {
        const lines = [];
        const walk = (node, depth) => {
            for (const child of node.childNodes) {
                if (child.nodeType === Node.TEXT_NODE) {
                    const text = norm(child.textContent);
                    if (text)
                        lines.push(`${"  ".repeat(depth)}- text: ${text}`);
                    continue;
                }
                if (!(child instanceof Element) || /^(script|style|noscript|template|head)$/i.test(child.tagName))
                    continue;
                if (child.getAttribute("aria-hidden") === "true" || styleOf(child).display === "none" || styleOf(child).visibility === "hidden")
                    continue;
                const role = roleOf(child);
                if (role === "" || OUTLINE_SKIPPED.has(role)) {
                    walk(child, depth);
                    continue;
                }
                const name = nameOf(child);
                let line = `${"  ".repeat(depth)}- ${role}${name ? ` ${JSON.stringify(name.slice(0, 160))}` : ""}`;
                if (role === "heading")
                    line += ` [level=${child.getAttribute("aria-level") ?? child.tagName.slice(1)}]`;
                if (child instanceof HTMLInputElement && /^(checkbox|radio)$/.test(child.type) && child.checked)
                    line += " [checked]";
                if (child.getAttribute("aria-checked") === "true")
                    line += " [checked]";
                if (child.getAttribute("aria-expanded"))
                    line += child.getAttribute("aria-expanded") === "true" ? " [expanded]" : " [collapsed]";
                if (child.getAttribute("aria-selected") === "true" || (child instanceof HTMLOptionElement && child.selected))
                    line += " [selected]";
                if (child.disabled === true || child.getAttribute("aria-disabled") === "true")
                    line += " [disabled]";
                if (focused() === child)
                    line += " [focused]";
                if (child instanceof HTMLInputElement || child instanceof HTMLTextAreaElement) {
                    if (/^(textbox|searchbox|spinbutton|slider|combobox)$/.test(role) && child.value !== "")
                        line += `: ${child.type === "password" ? "•".repeat(child.value.length) : child.value}`;
                }
                else if (child instanceof HTMLSelectElement) {
                    const options = listOf(child).options.map((option) => (option.disabled ? `${option.label} (cannot be chosen)` : option.label));
                    line += `: ${norm(child.selectedOptions[0]?.label || child.selectedOptions[0]?.textContent)} [options: ${options.join(" | ")}]`;
                }
                else if (role === "link" && child.getAttribute("href")) {
                    line += ` [url=${child.getAttribute("href")}]`;
                }
                lines.push(line);
                if (!OUTLINE_LEAVES.has(role))
                    walk(child, depth + 1);
            }
        };
        walk(document.body, 0);
        const out = lines.join("\n");
        return out.length > config.outlineLimit ? `${out.slice(0, config.outlineLimit)}\n… (the page goes on)` : out;
    }
    async function act(step, pace, id, keyGapMs, result) {
        touched = null;
        const startedAt = performance.now();
        if (result)
            view.watchChanges();
        const gap = pace !== "show" ? 0 : typeof keyGapMs === "number" && Number.isFinite(keyGapMs) && keyGapMs >= 0 ? Math.min(keyGapMs, 1000) : config.keyGapMs;
        if (step.action === "goto") {
            go(insideProduct(step.value));
            return { box: null, quiet: false, navigating: true, chosen: null, ...place() };
        }
        if (step.action === "viewport")
            return { box: null, quiet: await quiet(config.settleLimitMs), navigating: false, chosen: null, ...place() };
        let box = null;
        let near = null;
        let chosen = null;
        let limit = null;
        let list = null;
        asked = null;
        lastLimit = null;
        if (step.action === "press") {
            if (step.value === "")
                throw fail("failed", `The step "${step.text}" does not say which key to press`);
            const at = focused();
            limit = opensByKey(at, step.value);
            press(step.value);
            if (at instanceof HTMLSelectElement && at.isConnected)
                list = listOf(at);
        }
        else {
            const el = await waitFor(step, step.text);
            box = boxOf(el);
            near = { top: box.y + window.scrollY, height: box.height };
            const control = controlOf(el);
            if (step.action === "click") {
                const hit = topAt(el);
                click(el);
                limit = limitOf(hit.closest("select, input")) ?? (control instanceof HTMLInputElement && control.type === "file" ? limitOf(control) : null);
            }
            else if (step.action === "fill")
                await fill(el, step.value, id, gap);
            else if (step.action === "select")
                chosen = choose(el, step.value);
            else if (step.action === "hover") {
                hoverOver(topAt(el), middle(el));
                limit = hoverLimit(el);
            }
            else
                throw fail("failed", `The step "${step.text}" has no action`);
            if (control instanceof HTMLSelectElement && control.isConnected)
                list = listOf(control);
        }
        limit = limit ?? asked;
        lastLimit = limit;
        changed();
        const settled = await quiet(config.settleLimitMs);
        if (result)
            followResult(result, startedAt, near);
        return { box, quiet: settled, navigating: leavingSoon(), chosen, list: list ?? limit?.list ?? null, limit, ...place() };
    }
    async function run(command) {
        if (stalled !== null && command.type !== "ping" && command.type !== "reload") {
            throw fail("gone", "The product is not answering, so there is no page of it to act on; its page opens by itself as soon as it answers");
        }
        switch (command.type) {
            case "find": {
                const el = await waitFor(command.target, command.target.query, command.centreMs === undefined);
                if (command.centreMs !== undefined)
                    await centre(el, command.centreMs);
                const control = controlOf(el);
                const found = { box: boxOf(el), options: control instanceof HTMLSelectElement ? optionsOf(control) : null, list: control instanceof HTMLSelectElement ? listOf(control) : null };
                return found;
            }
            case "act":
                return act(command.step, command.pace, command.id, command.keyGapMs, command.result);
            case "look": {
                const seen = { ...place(), viewport: { width: innerWidth, height: innerHeight }, scroll: { x: scrollX, y: scrollY }, aria: outline(), limit: lastLimit };
                lastLimit = null;
                return seen;
            }
            case "quiet":
                return { quiet: await quiet(Math.max(0, Math.min(command.limitMs, 60_000))) };
            case "reload":
                go(command.url === null ? null : insideProduct(command.url));
                return { navigating: true };
            case "serialize": {
                const page = { ...place(), viewport: { width: innerWidth, height: innerHeight }, scroll: { x: scrollX, y: scrollY }, html: serialize() };
                return page;
            }
            case "ping":
                return {};
            case "touched": {
                const before = touched;
                touched = null;
                return { before, now: sealed() };
            }
            default:
                throw fail("unsupported", "The page's driver does not know this command");
        }
    }
    function serialize() {
        const live = [...document.querySelectorAll("*")];
        const copy = document.documentElement.cloneNode(true);
        const cloned = [copy, ...copy.querySelectorAll("*")];
        live.forEach((el, index) => {
            const twin = cloned[index];
            if (!twin)
                return;
            if (el instanceof HTMLInputElement) {
                if (/^(checkbox|radio)$/.test(el.type))
                    twin.toggleAttribute("checked", el.checked);
                else if (el.type !== "file" && el.type !== "password")
                    twin.setAttribute("value", el.value);
                else if (el.type === "password")
                    twin.setAttribute("value", "•".repeat(el.value.length));
            }
            else if (el instanceof HTMLTextAreaElement) {
                twin.textContent = el.value;
            }
            else if (el instanceof HTMLOptionElement) {
                twin.toggleAttribute("selected", el.selected);
            }
            else if (el instanceof HTMLDialogElement || el instanceof HTMLDetailsElement) {
                twin.toggleAttribute("open", el.open);
            }
            else if (el instanceof HTMLCanvasElement) {
                try {
                    const image = document.createElement("img");
                    image.src = el.toDataURL();
                    image.width = el.width;
                    image.height = el.height;
                    image.setAttribute("style", el.getAttribute("style") ?? "");
                    image.className = el.className;
                    twin.replaceWith(image);
                }
                catch { }
            }
            if (el === document.activeElement && el !== document.body)
                twin.setAttribute("data-recapp-focused", "");
            if (el.scrollTop !== 0 || el.scrollLeft !== 0)
                twin.setAttribute("data-recapp-scroll", `${el.scrollLeft},${el.scrollTop}`);
        });
        for (const sheet of document.adoptedStyleSheets ?? []) {
            const style = document.createElement("style");
            try {
                style.textContent = [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
            }
            catch { }
            copy.querySelector("head")?.append(style);
        }
        for (const script of copy.querySelectorAll("script, noscript"))
            script.remove();
        for (const el of copy.querySelectorAll("*")) {
            for (const attribute of [...el.attributes])
                if (/^on/i.test(attribute.name))
                    el.removeAttribute(attribute.name);
        }
        for (const meta of copy.querySelectorAll("meta[http-equiv]"))
            meta.remove();
        const base = document.createElement("base");
        base.href = location.href;
        const head = copy.querySelector("head");
        if (head) {
            for (const old of head.querySelectorAll("base"))
                old.remove();
            head.prepend(base);
        }
        const doctype = document.doctype ? `<!doctype ${document.doctype.name}>` : "";
        return doctype + copy.outerHTML;
    }
    function answer(command) {
        return run(command).then((result) => ({ recapp: config.protocol, id: command.id, ok: true, result }), (error) => {
            const failure = error;
            const known = typeof failure?.code === "string" && typeof failure.message === "string" && !(error instanceof Error);
            return { recapp: config.protocol, id: command.id, ok: false, code: known ? failure.code : "failed", error: known ? failure.message : error instanceof Error ? error.message : String(error) };
        });
    }
    function wellFormed(data) {
        if (typeof data !== "object" || data === null)
            return false;
        const message = data;
        return message.recapp === config.protocol && typeof message.id === "number" && Number.isInteger(message.id) && typeof message.type === "string";
    }
    scope.__recappDriver = Object.freeze({ command: (command) => answer(command), locate, outline });
    if (framed) {
        window.addEventListener("message", (event) => {
            if (event.origin !== stageOrigin || event.source !== window.parent || !wellFormed(event.data))
                return;
            void answer(event.data).then((reply) => window.parent.postMessage(reply, stageOrigin));
        });
    }
    const NOT_TYPED = ["button", "submit", "reset", "checkbox", "radio", "range", "color", "file", "image"];
    const typedInto = (target) => {
        if (!(target instanceof HTMLElement))
            return false;
        if (target.isContentEditable || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)
            return true;
        return target instanceof HTMLInputElement && !NOT_TYPED.includes(target.type.toLowerCase());
    };
    const onSpace = (event) => {
        if (!event.isTrusted || event.key !== " " || event.altKey || event.ctrlKey || event.metaKey)
            return;
        if (typedInto(event.composedPath()[0] ?? event.target))
            return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.type === "keydown" && !event.repeat)
            tell({ event: "viewer", input: "space" });
    };
    if (framed) {
        window.addEventListener("keydown", onSpace, true);
        window.addEventListener("keyup", onSpace, true);
    }
    const CONTAINED = "html,body{overscroll-behavior:contain !important}";
    let sheet = null;
    let style = null;
    const contain = () => {
        if (!framed)
            return;
        if (style === null) {
            try {
                sheet ??= new CSSStyleSheet();
                if (sheet.cssRules.length === 0)
                    sheet.replaceSync(CONTAINED);
                if (!document.adoptedStyleSheets.includes(sheet))
                    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
                return;
            }
            catch { }
        }
        if (style?.isConnected)
            return;
        style = document.createElement("style");
        style.textContent = CONTAINED;
        (document.head ?? document.documentElement).append(style);
    };
    contain();
    document.addEventListener("DOMContentLoaded", contain);
    window.addEventListener("load", contain);
    const VIEWER_INPUTS = { pointerdown: "pointer", keydown: "key", wheel: "wheel" };
    for (const type of Object.keys(VIEWER_INPUTS)) {
        window.addEventListener(type, (event) => {
            if (!event.isTrusted)
                return;
            if (type !== "wheel" && touched === null)
                touched = sealed();
            const press = event instanceof KeyboardEvent ? { key: event.key, shiftKey: event.shiftKey, altKey: event.altKey, ctrlKey: event.ctrlKey, metaKey: event.metaKey, repeat: event.repeat } : undefined;
            tell({ event: "viewer", input: VIEWER_INPUTS[type], ...(press ? { press } : {}) });
        }, { capture: true, passive: true });
    }
    let lastPlace = "";
    const moved = () => {
        contain();
        const now = place();
        if (now.url === lastPlace)
            return;
        lastPlace = now.url;
        tell({ event: "moved", ...now });
    };
    for (const method of ["pushState", "replaceState"]) {
        const native = history[method];
        history[method] = function (...args) {
            const result = native.apply(this, args);
            setTimeout(moved, 0);
            return result;
        };
    }
    window.addEventListener("popstate", () => setTimeout(moved, 0));
    window.addEventListener("hashchange", () => setTimeout(moved, 0));
    window.addEventListener("pagehide", () => tell({ event: "leaving" }));
    tell({ event: "leaving" });
    const kept = (area, only) => {
        const all = {};
        try {
            const storage = window[area];
            const keys = only ?? Array.from({ length: storage.length }, (_, index) => storage.key(index) ?? "");
            for (const key of keys) {
                const value = storage.getItem(key);
                if (value === null) {
                    if (only !== null)
                        return null;
                }
                else if (key !== config.signInMark && key !== config.sessionMark)
                    all[key] = value;
            }
        }
        catch {
            return only === null ? all : null;
        }
        return all;
    };
    const sendSession = (body, last = false) => {
        if (!nativeFetchForProbe)
            return Promise.resolve(false);
        return nativeFetchForProbe(config.sessionPath, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin", cache: "no-store", keepalive: last }).then((answer) => answer.ok, () => false);
    };
    if (signingIn !== null) {
        const say = (text) => {
            const bar = document.createElement("div");
            bar.setAttribute("data-recapp-signin", "");
            bar.setAttribute("role", "status");
            bar.textContent = text;
            bar.style.cssText =
                "position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483647;padding:12px 16px;border:1px solid #2a2a2a;border-radius:8px;background:#111111;color:#ededed;font:500 14px/1.4 system-ui,sans-serif;text-align:center;box-shadow:0 12px 32px rgba(0,0,0,.4)";
            (document.body ?? document.documentElement).append(bar);
        };
        const closed = "RECAPP has your sign-in. Close this window and go back to the recap.";
        let finishing = false;
        const finish = async () => {
            if (finishing || signingIn === "done")
                return;
            finishing = true;
            const sent = await sendSession({ local: kept("localStorage", null) ?? {}, session: kept("sessionStorage", null) ?? {}, cookie: document.cookie });
            finishing = false;
            if (!sent)
                return;
            signing("done");
            window.close();
            setTimeout(() => say(closed), 600);
        };
        const settled = async () => {
            const began = performance.now();
            while (/[?&](code|state|SAMLResponse)=/.test(location.search) && performance.now() - began < config.signInSettleMs)
                await sleep(100);
            await sleep(300);
            await quiet(config.signInSettleMs);
            await sleep(400);
            await quiet(config.signInSettleMs);
            if (signingIn === "back")
                await finish();
        };
        if (signingIn === "done")
            window.addEventListener("load", () => say(closed));
        else if (signingIn === "back" && !opened.searchParams.has("error")) {
            if (document.readyState === "complete")
                void settled();
            else
                window.addEventListener("load", () => void settled());
        }
        window.addEventListener("message", (event) => {
            const asked = event.data;
            if (event.origin === stageOrigin && asked !== null && typeof asked === "object" && asked.recapp === config.protocol && asked.signIn === "done")
                void finish();
        });
    }
    else if (config.session !== null) {
        const names = { local: Object.keys(config.session.local), session: Object.keys(config.session.session) };
        const read = () => {
            const local = kept("localStorage", names.local);
            const session = kept("sessionStorage", names.session);
            return local && session ? JSON.stringify({ local, session }) : null;
        };
        let sent = read();
        const renew = (last) => {
            const now = read();
            if (now === null || now === sent)
                return;
            sent = now;
            void sendSession({ ...JSON.parse(now), cookie: document.cookie, update: true }, last);
        };
        setInterval(() => renew(false), config.sessionSyncMs);
        window.addEventListener("pagehide", () => renew(true));
    }
    let announced = false;
    const ready = () => {
        if (announced)
            return;
        announced = true;
        if (stalled !== null) {
            tell({ event: "stalled", url: place().url, reason: stalled });
            const probe = () => {
                const asked = nativeFetchForProbe ? nativeFetchForProbe(config.alivePath, { cache: "no-store" }) : Promise.reject(new Error("no fetch"));
                asked.then((answer) => {
                    if (answer.status === 204)
                        location.replace(location.href);
                    else
                        setTimeout(probe, config.aliveGapMs);
                }, () => setTimeout(probe, config.aliveGapMs));
            };
            setTimeout(probe, config.aliveGapMs);
            return;
        }
        const went = document.documentElement.getAttribute(config.outsideMark);
        if (went !== null)
            tell({ event: "outside", url: went });
        lastPlace = place().url;
        tell({ event: "ready", ...place() });
    };
    if (document.readyState === "complete" || stalled !== null)
        ready();
    else {
        window.addEventListener("load", ready);
        document.addEventListener("DOMContentLoaded", () => setTimeout(ready, 5000));
    }
    window.addEventListener("pageshow", (event) => {
        if (!event.persisted)
            return;
        announced = false;
        ready();
    });
})({"protocol":1,"freshPrefixes":["hollow-oak:"],"targetTimeoutMs":4000,"keyGapMs":45,"quietMs":120,"settleLimitMs":2500,"outlineLimit":6000,"stalledMark":"data-recapp-stalled","alivePath":"/__recapp/alive","aliveGapMs":400,"leavingLimitMs":30000,"sessionPath":"/__recapp/session","sessionMark":"__recapp_session","sessionSyncMs":15000,"signInMark":"__recapp_signin","signInSettleMs":10000,"outsideMark":"data-recapp-outside","awayCookie":"recapp_away","stageOrigin":null,"session":null}, { aimScroll: function aimScroll(target, view) {
    const margin = view.height * 0.15;
    const last = Math.max(0, view.page - view.height);
    const top = target.top - view.scroll;
    if (top >= margin && top + target.height <= view.height - margin)
        return Math.min(last, Math.max(0, view.scroll));
    const centred = Math.round(Math.min(last, Math.max(0, target.top + target.height / 2 - view.height / 2)));
    return Math.abs(centred - view.scroll) < 24 ? Math.min(last, Math.max(0, view.scroll)) : centred;
}, resultScroll: function resultScroll(result, view) {
    const last = Math.max(0, view.page - view.height);
    const now = Math.min(last, Math.max(0, view.scroll));
    if (!result || result.height <= 0)
        return now;
    const margin = Math.min(40, view.height * 0.05);
    const top = result.top - margin;
    const bottom = result.top + result.height + margin;
    let wanted = now;
    if (bottom - top > view.height)
        wanted = top;
    else if (top < now)
        wanted = top;
    else if (bottom > now + view.height)
        wanted = bottom - view.height;
    const scroll = Math.round(Math.min(last, Math.max(0, wanted)));
    return Math.abs(scroll - now) < 24 ? now : scroll;
}, watchChanges: function watchChanges() {
    const holder = window;
    holder.__recappChanges?.observer.disconnect();
    const seen = new Set();
    const markup = (nodes) => Array.from(nodes)
        .map((node) => (node.nodeType === 1 ? node.outerHTML : (node.textContent ?? "")))
        .join("");
    const observer = new MutationObserver((records) => {
        for (const record of records) {
            if (record.type === "childList") {
                if (markup(record.addedNodes) === markup(record.removedNodes))
                    continue;
                record.addedNodes.forEach((node) => seen.add(node));
                if (record.addedNodes.length === 0)
                    seen.add(record.target);
            }
            else if (record.type === "attributes") {
                if (record.target.nodeType === 1 && record.target.getAttribute(record.attributeName ?? "") === record.oldValue)
                    continue;
                seen.add(record.target);
            }
            else if (record.target.textContent !== record.oldValue)
                seen.add(record.target);
        }
    });
    observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeOldValue: true, characterData: true, characterDataOldValue: true });
    holder.__recappChanges = { seen, observer };
}, changedSpan: function changedSpan(near) {
    const holder = window;
    const watch = holder.__recappChanges;
    if (!watch)
        return null;
    watch.observer.disconnect();
    holder.__recappChanges = undefined;
    const page = Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0);
    const around = near ?? { top: window.scrollY, height: window.innerHeight };
    const reach = window.innerHeight;
    const spans = [];
    watch.seen.forEach((node) => {
        const element = node.nodeType === 1 ? node : node.parentElement;
        if (!element || !element.isConnected || element === document.documentElement || element === document.body)
            return;
        const rect = element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0 || rect.height >= page * 0.9)
            return;
        const style = getComputedStyle(element);
        if (style.visibility === "hidden" || style.position === "fixed")
            return;
        const from = rect.top + window.scrollY;
        const to = rect.bottom + window.scrollY;
        const gap = to < around.top ? around.top - to : from > around.top + around.height ? from - around.top - around.height : 0;
        if (gap <= reach)
            spans.push({ from, to, gap });
    });
    spans.sort((one, other) => one.gap - other.gap);
    let top = Infinity;
    let bottom = -Infinity;
    for (const span of spans) {
        const wider = { top: Math.min(top, span.from), bottom: Math.max(bottom, span.to) };
        if (top !== Infinity && wider.bottom - wider.top > reach - 80)
            continue;
        top = wider.top;
        bottom = wider.bottom;
    }
    return top === Infinity ? null : { top, height: bottom - top };
}, eased: function eased(from, to, share) {
    const value = Math.min(1, Math.max(0, share));
    const curve = value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2;
    return from + (to - from) * curve;
}, restoreSession: function restoreSession(session, origin, mark) {
    if (origin !== null && location.origin !== origin)
        return;
    const areas = [
        ["localStorage", session.local],
        ["sessionStorage", session.session],
    ];
    for (const [area, kept] of areas) {
        try {
            const storage = window[area];
            if (storage.getItem(mark) === session.at)
                continue;
            for (const key of Object.keys(kept))
                storage.setItem(key, kept[key] ?? "");
            storage.setItem(mark, session.at);
        }
        catch { }
    }
} });
