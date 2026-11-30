const Ng = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function as(e) {
  let t = "";
  for (const s of e)
    typeof s == "number" ? t += `[${s}]` : Ng.test(s) ? t += t === "" ? s : `.${s}` : t += `[${JSON.stringify(s)}]`;
  return t;
}
class al {
  errors;
  warnings;
  prefix;
  constructor(t = [], s = [], n = []) {
    this.prefix = t, this.errors = s, this.warnings = n;
  }
  error(t, s, n) {
    this.errors.push(lc([...this.prefix, ...t], s, n));
  }
  warn(t, s, n) {
    this.warnings.push(lc([...this.prefix, ...t], s, n));
  }
  child(t) {
    return new al([...this.prefix, ...t], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function lc(e, t, s) {
  const n = { path: as(e), message: t };
  return s !== void 0 && (n.hint = s), n;
}
class ll extends Error {
  issues;
  warnings;
  constructor(t, s = []) {
    const n = t[0], o = n ? `${n.path === "" ? "(root)" : n.path}: ${n.message}` : "Invalid input.", i = t.length > 1 ? ` (and ${t.length - 1} more)` : "";
    super(`Invalid visual. ${o}${i}`), this.name = "VizValidationError", this.issues = t, this.warnings = s;
  }
}
function Wg(e, t) {
  if (e.kind !== t.kind) return !1;
  if (e.kind === "open" && t.kind === "open") return e.id === t.id;
  if (e.kind === "ids" && t.kind === "ids") {
    const s = new Set(e.ids), n = new Set(t.ids);
    if (s.size !== n.size) return !1;
    for (const o of s) if (!n.has(o)) return !1;
    return !0;
  }
  return !0;
}
function Mt(e) {
  return e > 0 ? e >= 1 ? 1 : e : 0;
}
function Wt(e, t, s) {
  return e + (t - e) * s;
}
function Jt(e, t, s) {
  return { from: e, to: t, p: e === t ? 1 : s };
}
const Zg = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], Gg = ["insert", "update", "delete", "addColumn", "removeColumn"], Zt = {
  lead: 800,
  main: 800,
  short: 300,
  message: 500,
  packetPerEdge: 2400,
  wait: 300,
  pause: 1500,
  reduced: 200,
  leave: 300,
  loop: 1200
};
function cl(e = []) {
  const t = /* @__PURE__ */ new Map();
  let s = 0;
  for (const n of Zg) t.set(n, s++);
  for (const n of e) t.has(n) || t.set(n, s++);
  for (const n of Gg) t.set(n, s);
  return s++, t.set("scene", s), t;
}
const Dg = cl();
function Ju(e, t = {}) {
  const s = t.retiming ?? /* @__PURE__ */ new Map(), n = t.motion ?? "full", o = t.kinds ?? Dg, i = e.some((w) => w.timing.at === "lead") ? Zt.lead : 0, r = e.some((w) => w.kind === "appear") ? i + Zt.main : i, a = /* @__PURE__ */ new Map();
  let l = r, c = r, h = r, u = !0;
  for (const w of e) {
    const v = w.timing;
    switch (v.at) {
      case "lead":
        a.set(w.id, { seed: w, start: 0, duration: Zt.lead });
        break;
      case "t0":
        a.set(w.id, { seed: w, start: i, duration: v.duration });
        break;
      case "t1":
        a.set(w.id, { seed: w, start: r, duration: v.duration });
        break;
      case "mover":
        a.set(w.id, { seed: w, start: r, duration: v.segments.reduce((k, E) => k + E.duration, 0) });
        break;
      case "message":
        a.set(w.id, { seed: w, start: l, duration: v.duration }), l += v.duration;
        break;
      case "packet":
        !u && !v.withPrevious && (c = h), u = !1, a.set(w.id, { seed: w, start: c, duration: v.duration }), h = Math.max(h, c + v.duration);
        break;
    }
  }
  for (const [w, v] of s) {
    const k = a.get(w);
    k && (k.start = v);
  }
  const d = /* @__PURE__ */ new Map(), f = (w, v) => {
    w !== null && d.set(w, Math.min(d.get(w) ?? 1 / 0, v));
  };
  for (const w of a.values()) {
    const v = w.seed.timing;
    if ((v.at === "packet" || v.at === "message") && f(v.arrives ?? null, w.start + w.duration), v.at === "mover") {
      let k = w.start;
      for (const E of v.segments) {
        k += E.duration;
        for (const S of E.arrives) f(S, k);
      }
      f(v.self, w.start + w.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const w of a.values()) {
    const v = w.seed.waitFor;
    if (v === void 0) continue;
    const k = d.get(v);
    k !== void 0 && (p.add(w.seed.id), w.duration = Zt.wait, s.has(w.seed.id) || (w.start = k));
  }
  if (n === "reduced")
    for (const w of a.values())
      !s.has(w.seed.id) && (w.seed.timing.at === "message" || p.has(w.seed.id)) && (w.start = i), w.duration = Zt.reduced;
  const g = (w) => o.get(w.kind) ?? 1e3, b = [...a.values()].sort((w, v) => w.start - v.start || g(w.seed) - g(v.seed) || w.seed.stepOrder - v.seed.stepOrder || w.seed.sceneOrder - v.seed.sceneOrder || Fg(w.seed.id, v.seed.id)).map((w) => ({ id: w.seed.id, kind: w.seed.kind, targets: [...w.seed.targets], start: w.start, duration: w.duration }));
  let m = 0, x = 1 / 0, M = -1 / 0;
  for (const w of b)
    m = Math.max(m, w.start + w.duration), a.get(w.id)?.seed.timing.at === "packet" && (x = Math.min(x, w.start), M = Math.max(M, w.start + w.duration));
  return {
    motion: n,
    actions: b,
    byId: new Map(b.map((w) => [w.id, w])),
    runEnd: m,
    t0: i,
    t1: r,
    waiting: p,
    packetSpan: x === 1 / 0 ? null : { p0: x, p1: M }
  };
}
function Fg(e, t) {
  return e < t ? -1 : e > t ? 1 : 0;
}
function ie(e, t) {
  return e ? e.duration <= 0 ? t >= e.start ? 1 : 0 : Mt((t - e.start) / e.duration) : 1;
}
function Hg(e, t, s) {
  if (s < t.start) return null;
  const n = e.runEnd;
  if (s < n || e.packetSpan === null) return s - t.start;
  const { p0: o, p1: i } = e.packetSpan, r = n + Zt.pause;
  if (s < r) return s - t.start;
  const a = i - o + Zt.pause, l = Math.floor((s - r) / a), c = t.start - o, h = s - (r + l * a) - c;
  return h >= 0 ? h : l > 0 ? h + a : s - t.start;
}
function Bg(e) {
  return e === "reduced" ? Zt.reduced : Zt.leave;
}
function _s(e, t) {
  return 1 - Mt(e / (t === "reduced" ? Zt.reduced : Zt.leave));
}
const st = {
  stepsHard: { min: 1, max: 24 },
  stepsRecommended: { min: 4, max: 10 },
  stepsInDeckRecommended: { min: 2, max: 10 },
  scenesHard: { min: 1, max: 20 },
  scenesRecommended: 8,
  nodesPerLevel: { recommended: 12, hard: 30 },
  edgesPerLevel: { recommended: 16, hard: 60 },
  nodesPerScene: { recommended: 30, hard: 80 },
  insideDepth: { recommended: 1, hard: 2 },
  groupsPerLevel: { recommended: 4, hard: 8 },
  packetsPerStep: { recommended: 4, hard: 8 },
  calloutsPerStep: { recommended: 3, hard: 6 },
  dataEntries: { recommended: 6, hard: 12 },
  refEntries: { recommended: 3, hard: 8 },
  label: { recommended: 28, hard: 60 },
  sublabel: { recommended: 32, hard: 60 },
  badge: { recommended: 12, hard: 24 },
  stepTitle: { recommended: 60, hard: 100 },
  part: { recommended: 32, hard: 60 },
  calloutText: { recommended: 90, hard: 160 },
  packetLabel: { recommended: 18, hard: 32 },
  say: { recommended: 320, hard: 600 },
  sceneTitle: { recommended: 60, hard: 120 },
  summary: { recommended: 200, hard: 400 },
  note: { recommended: 200, hard: 400 },
  valueText: { recommended: 24, hard: 60 },
  dataKey: { min: 1, max: 40 }
}, Ee = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function ha(e) {
  const t = Object.values(e).filter((n) => typeof n == "number");
  return Object.entries(e).filter(([n, o]) => t.indexOf(+n) === -1).map(([n, o]) => o);
}
function cc(e, t = "|") {
  return e.map((s) => od(s)).join(t);
}
function ua(e, t) {
  return typeof t == "bigint" ? t.toString() : t;
}
class Ug {
  constructor(t) {
    this._getter = t, this._value = void 0;
  }
  get value() {
    const t = this._getter;
    return t !== void 0 && (this._value = t(), this._getter = void 0), this._value;
  }
}
function hl(e) {
  return new Ug(e);
}
function Vg(e) {
  return e == null;
}
function ul(e) {
  const t = e.startsWith("^") ? 1 : 0, s = e.endsWith("$") ? e.length - 1 : e.length;
  return e.slice(t, s);
}
function Xg(e, t) {
  const s = e / t, n = Math.round(s), o = 4 * Number.EPSILON * Math.max(Math.abs(s), 1);
  return Math.abs(s - n) < o ? 0 : s - n;
}
function Qs(e, t, s) {
  Object.defineProperty(e, t, {
    value: s,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function Qu(e) {
  const t = Object.getOwnPropertyDescriptor(e, "shape");
  return t?.get ? t.get.raw : t?.value;
}
function Ts(e) {
  return Qu(e._zod.def) ?? e._zod.def.shape;
}
function td(e, t, s) {
  Object.defineProperty(e, t, {
    get() {
      const n = s();
      return Qs(this, t, n), n;
    },
    enumerable: !0,
    configurable: !0
  });
}
function ed(e, t, s) {
  t in e ? Qs(e, t, s) : e[t] = s;
}
function vn(e, t, s, n) {
  const o = Ts(t);
  for (const i of s) {
    const r = Object.getOwnPropertyDescriptor(o, i);
    r.enumerable && (r.get ? td(e, i, () => {
      const a = t._zod.def.shape[i];
      return n ? n(a, i) : a;
    }) : ed(e, i, n ? n(r.value, i) : r.value));
  }
}
function Yg(e, t) {
  for (const s of Reflect.ownKeys(t)) {
    const n = Object.getOwnPropertyDescriptor(t, s);
    n.enumerable && (n.get ? td(e, s, () => t[s]) : ed(e, s, n.value));
  }
}
function Ue(...e) {
  const t = {};
  for (const s of e) {
    const n = Object.getOwnPropertyDescriptors(s);
    Object.assign(t, n);
  }
  return Object.defineProperties({}, t);
}
function qg(e) {
  return JSON.stringify(e);
}
function Kg(e) {
  return e.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const sd = "captureStackTrace" in Error ? Error.captureStackTrace : (...e) => {
};
function Wi(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
const Jg = /* @__PURE__ */ hl(() => {
  if (ls.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const e = Function;
    return new e(""), !0;
  } catch {
    return !1;
  }
});
function Yn(e) {
  if (Wi(e) === !1)
    return !1;
  const t = e.constructor;
  if (t === void 0 || typeof t != "function")
    return !0;
  const s = t.prototype;
  return !(Wi(s) === !1 || Object.prototype.hasOwnProperty.call(s, "isPrototypeOf") === !1);
}
function nd(e) {
  return Yn(e) ? { ...e } : Array.isArray(e) ? [...e] : e instanceof Map ? new Map(e) : e instanceof Set ? new Set(e) : e;
}
const Qg = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function qn(e) {
  return e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function tn(e, t, s) {
  const n = new e._zod.constr(t ?? e._zod.def);
  return (!t || s?.parent) && (n._zod.parent = e), n;
}
function ft(e) {
  const t = e;
  if (!t)
    return {};
  if (typeof t == "string")
    return { error: () => t };
  if (t?.message !== void 0) {
    if (t?.error !== void 0)
      throw new Error("Cannot specify both `message` and `error` params");
    t.error = t.message;
  }
  return delete t.message, typeof t.error == "string" ? { ...t, error: () => t.error } : t;
}
function od(e) {
  return typeof e == "bigint" ? e.toString() + "n" : typeof e == "string" ? `"${e}"` : `${e}`;
}
function tm(e) {
  return Object.keys(e).filter((t) => e[t]._zod.optin !== void 0 && e[t]._zod.optout === "optional");
}
const id = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, em = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function sm(e, t) {
  const s = e._zod.def, n = s.checks;
  if (n && n.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const i = {};
  return vn(i, e, br(e, t)), tn(e, Ue(s, { shape: i, checks: [] }));
}
function br(e, t) {
  const s = Ts(e), n = [];
  for (const o of Reflect.ownKeys(t)) {
    if (!Object.getOwnPropertyDescriptor(s, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    t[o] && n.push(o);
  }
  return n;
}
function nm(e, t) {
  const s = e._zod.def, n = s.checks;
  if (n && n.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const i = new Set(br(e, t)), r = {};
  return vn(r, e, Reflect.ownKeys(Ts(e)).filter((a) => !i.has(a))), tn(e, Ue(s, { shape: r, checks: [] }));
}
function om(e, t) {
  if (!Yn(t))
    throw new Error("Invalid input to extend: expected a plain object");
  const s = e._zod.def.checks;
  if (s && s.length > 0) {
    const o = Ts(e);
    for (const i of Reflect.ownKeys(t))
      if (Object.getOwnPropertyDescriptor(o, i) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return tn(e, Ue(e._zod.def, { shape: rd(e, t) }));
}
function rd(e, t) {
  const s = {};
  return vn(s, e, Reflect.ownKeys(Ts(e))), Yg(s, t), s;
}
function im(e, t) {
  if (!Yn(t))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return tn(e, Ue(e._zod.def, { shape: rd(e, t) }));
}
function rm(e, t) {
  if (!t?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (e._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const s = {};
  vn(s, e, Reflect.ownKeys(Ts(e))), vn(s, t, Reflect.ownKeys(Ts(t)));
  const n = Ue(e._zod.def, {
    shape: s,
    get catchall() {
      return t._zod.def.catchall;
    },
    checks: t._zod.def.checks ?? []
  });
  return tn(e, n);
}
function hc(e, t, s, n = "partial") {
  const i = t._zod.def.checks;
  if (i && i.length > 0)
    throw new Error(`.${n}() cannot be used on object schemas containing refinements`);
  const a = s ? new Set(br(t, s)) : void 0, l = {};
  return vn(l, t, Reflect.ownKeys(Ts(t)), e && ((c, h) => a && !a.has(h) ? c : new e({ type: "optional", innerType: c }))), tn(t, Ue(t._zod.def, { shape: l, checks: [] }));
}
function am(e, t, s) {
  const n = s ? new Set(br(t, s)) : void 0, o = {};
  return vn(o, t, Reflect.ownKeys(Ts(t)), (i, r) => (
    // overwrite with non-optional
    n && !n.has(r) ? i : new e({ type: "nonoptional", innerType: i })
  )), tn(t, Ue(t._zod.def, { shape: o }));
}
function ks(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let s = t; s < e.issues.length; s++)
    if (e.issues[s]?.continue !== !0)
      return !0;
  return !1;
}
function lm(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let s = t; s < e.issues.length; s++)
    if (e.issues[s]?.continue === !1)
      return !0;
  return !1;
}
function Wn(e, t) {
  return t.map((s) => {
    var n;
    return (n = s).path ?? (n.path = []), s.path.unshift(e), s;
  });
}
function fo(e) {
  return typeof e == "string" ? e : e?.message;
}
function uc(e) {
  const t = [];
  for (const s of e ?? []) {
    const n = s._zod.def;
    if (!/_(length|size)$|_equals$/.test(n.check))
      break;
    const o = n.maximum ?? n.length ?? n.size;
    o >= 0 && t.push([o, s]);
  }
  return t;
}
function da(e, t, s) {
  var n;
  for (let o = t; o < e.length; o++)
    (n = e[o]).schema ?? (n.schema = s);
}
function Fs(e, t, s) {
  var n;
  const o = e.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (n = e).schema ?? (n.schema = e.inst) : e.schema = e.inst);
  const i = e.schema !== e.inst ? e.schema?._zod.def?.error : void 0, r = e.message ? e.message : fo(e.inst?._zod.def?.error?.(e)) ?? fo(i?.(e)) ?? fo(t?.error?.(e)) ?? fo(s.customError?.(e)) ?? fo(s.localeError?.(e)) ?? "Invalid input", a = {};
  for (const l of Object.keys(e))
    l === "inst" || l === "schema" || l === "continue" || l === "input" || l === "__proto__" || (a[l] = e[l]);
  return a.path ?? (a.path = []), a.message = r, t?.reportInput && (a.input = e.input), a;
}
const cm = /[\uD800-\uDBFF]/;
function dl(e) {
  const t = e.length;
  if (!cm.test(e))
    return t;
  let s = t;
  for (let n = 0; n < t - 1; n++)
    (e.charCodeAt(n) & 64512) === 55296 && (e.charCodeAt(n + 1) & 64512) === 56320 && (s--, n++);
  return s;
}
function fl(e) {
  return Array.isArray(e) ? "array" : typeof e == "string" ? "string" : "unknown";
}
function hm(e) {
  const t = typeof e;
  switch (t) {
    case "number":
      return Number.isNaN(e) ? "nan" : "number";
    case "object": {
      if (e === null)
        return "null";
      if (Array.isArray(e))
        return "array";
      const s = e;
      if (s && Object.getPrototypeOf(s) !== Object.prototype && "constructor" in s && s.constructor)
        return s.constructor.name;
    }
  }
  return t;
}
function jo(...e) {
  const [t, s, n] = e;
  return typeof t == "string" ? {
    message: t,
    code: "custom",
    input: s,
    inst: n
  } : { ...t };
}
function um(e, t) {
  for (const s in t) {
    const n = Object.getOwnPropertyDescriptor(t, s);
    n.get ? Object.defineProperty(e, s, { ...n, enumerable: !1 }) : dm(e, s, n.value);
  }
}
function Hs(e, t, s, n = !0) {
  return Object.defineProperty(e, t, { configurable: !0, writable: !0, enumerable: n, value: s }), s;
}
function ad(e, t, s) {
  return Hs(e, t, s, !1);
}
function ld(e, t) {
  for (const s in e) {
    const n = e[s];
    Object.defineProperty(t, s, {
      configurable: !0,
      enumerable: !0,
      get() {
        return Hs(this, s, n(this));
      },
      set(o) {
        Hs(this, s, o);
      }
    });
  }
  return t;
}
function dm(e, t, s) {
  Object.defineProperty(e, t, {
    configurable: !0,
    get() {
      return this == null ? s : Hs(this, t, s.bind(this));
    },
    set(n) {
      Hs(this, t, n);
    }
  });
}
function fm(e, t) {
  const s = Object.getPrototypeOf(e);
  return t in s ? void 0 : s;
}
let Rr, Ls = !1;
const pm = {
  configurable: !0,
  get() {
    Ls = !0;
  }
};
function Ut(e, t, s) {
  const n = Object.getPrototypeOf(e._zod);
  if (t in n && Rr !== e._zod) {
    Rr = void 0;
    return;
  }
  Rr = e._zod, Object.defineProperty(n, t, {
    configurable: !0,
    get() {
      Object.defineProperty(this, t, pm);
      const o = Ls;
      Ls = !1;
      try {
        const i = s(this);
        return Ls ? delete this[t] : Object.defineProperty(this, t, { configurable: !0, writable: !0, value: i }), Ls = Ls || o, i;
      } catch (i) {
        throw delete this[t], Ls = Ls || o, i;
      }
    },
    set(o) {
      Object.defineProperty(this, t, { configurable: !0, writable: !0, value: o });
    }
  });
}
function gm(e, t, s, n) {
  const o = fm(e, t);
  o && Object.defineProperty(o, t, {
    configurable: !0,
    get() {
      const i = { configurable: !0, writable: !0, enumerable: n, value: void 0 };
      return Object.defineProperty(this, t, i), i.value = s(this), Object.defineProperty(this, t, i), i.value;
    },
    set(i) {
      Object.defineProperty(this, t, { configurable: !0, writable: !0, enumerable: n, value: i });
    }
  });
}
const mm = "~constantCatch";
function bm(e) {
  const t = () => e;
  return t[mm] = !0, t;
}
var dc;
const Cr = { value: void 0, enumerable: !1 };
let fc = "captureStackTrace" in Error ? Error : null;
function vm(e) {
  const t = fc;
  if (t) {
    const s = t.stackTraceLimit;
    if (typeof s == "number") {
      try {
        t.stackTraceLimit = 0;
      } catch {
        return fc = null, new e();
      }
      try {
        return new e();
      } finally {
        t.stackTraceLimit = s;
      }
    }
  }
  return new e();
}
function G(e, t, s, n) {
  const o = {};
  function i(d) {
    this.def = d, this.constr = u, this.traits = /* @__PURE__ */ new Set();
  }
  i.prototype = o;
  const r = s, a = r && /* @__PURE__ */ new WeakSet();
  function l(d, f) {
    if (d._zod) {
      if (d._zod.traits.has(e))
        return;
    } else {
      Cr.value = new i(f);
      try {
        Object.defineProperty(d, "_zod", Cr);
      } finally {
        Cr.value = void 0;
      }
    }
    if (d._zod.traits.add(e), t(d, f), a) {
      const g = Object.getPrototypeOf(d), b = d._zod.constr.prototype;
      let m = g;
      for (; m && m !== b; )
        m = Object.getPrototypeOf(m);
      const x = m ?? g;
      a.has(x) || (a.add(x), um(x, r));
    }
    const p = u.prototype;
    for (const g in p)
      Object.prototype.hasOwnProperty.call(p, g) && (g in d || (d[g] = p[g].bind(d)));
  }
  const c = n?.Parent ?? Object;
  class h extends c {
  }
  Object.defineProperty(h, "name", { value: e });
  function u(d) {
    const f = n?.Parent ? vm(h) : this;
    l(f, d);
    const p = f._zod.deferred;
    if (p) {
      for (const b of p)
        b();
      f._zod.deferred = void 0;
    }
    const g = globalThis.__zod_globalConfig?.postProcessor;
    return g && g(f), f;
  }
  return Object.defineProperty(u, "init", { value: l }), Object.defineProperty(u, Symbol.hasInstance, {
    value: (d) => n?.Parent && d instanceof n.Parent ? !0 : d?._zod?.traits?.has(e)
  }), Object.defineProperty(u, "name", { value: e }), u;
}
class fn extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class cd extends Error {
  constructor(t) {
    super(`Encountered unidirectional transform during encode: ${t}`), this.name = "ZodEncodeError";
  }
}
(dc = globalThis).__zod_globalConfig ?? (dc.__zod_globalConfig = {});
const ls = globalThis.__zod_globalConfig;
function ws(e) {
  return e && Object.assign(ls, e), ls;
}
function wm() {
  const e = this._zod;
  return e.message ?? (e.message = JSON.stringify(e.def, ua, 2)), e.message;
}
function ym(e) {
  this._zod.message = e;
}
const xm = {
  get: wm,
  set: ym,
  enumerable: !0,
  configurable: !0
}, Ar = { value: void 0, enumerable: !1 }, pc = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), km = (e, t) => {
  e.name = "$ZodError", Ar.value = t, Object.defineProperty(e, "issues", Ar), Ar.value = void 0, Object.defineProperty(e, "message", xm);
  const s = Object.getPrototypeOf(e);
  pc.has(s) || (pc.add(s), Object.defineProperty(s, "toString", {
    configurable: !0,
    enumerable: !1,
    get() {
      const n = () => this.message;
      return Object.defineProperty(this, "toString", { value: n, configurable: !0, writable: !0 }), n;
    },
    set(n) {
      Object.defineProperty(this, "toString", { value: n, configurable: !0, writable: !0 });
    }
  }));
}, $m = G("$ZodError", km);
function Mm(e, t, s) {
  return Object.prototype.hasOwnProperty.call(e, t) || (t === "__proto__" ? Object.defineProperty(e, t, { value: s(), writable: !0, enumerable: !0, configurable: !0 }) : e[t] = s()), e[t];
}
function Sm(e, t = (s) => s.message) {
  const s = {}, n = [];
  for (const o of e.issues)
    o.path.length > 0 ? Mm(s, o.path[0], () => []).push(t(o)) : n.push(t(o));
  return { formErrors: n, fieldErrors: s };
}
function Om(e, t = (s) => s.message) {
  const s = { _errors: [] }, n = (o, i = []) => {
    for (const r of o.issues)
      if (r.code === "invalid_union" && r.errors.length)
        r.errors.map((a) => n({ issues: a }, [...i, ...r.path]));
      else if (r.code === "invalid_key")
        n({ issues: r.issues }, [...i, ...r.path]);
      else if (r.code === "invalid_element")
        n({ issues: r.issues }, [...i, ...r.path]);
      else {
        const a = [...i, ...r.path];
        if (a.length === 0)
          s._errors.push(t(r));
        else {
          let l = s, c = 0;
          for (; c < a.length; ) {
            const h = a[c], u = c === a.length - 1;
            if (h === "_errors") {
              u && l._errors.push(t(r)), c++;
              continue;
            }
            Object.prototype.hasOwnProperty.call(l, h) || Object.defineProperty(l, h, {
              value: { _errors: [] },
              enumerable: !0,
              writable: !0,
              configurable: !0
            });
            const d = l[h];
            u && d._errors.push(t(r)), l = d, c++;
          }
        }
      }
  };
  return n(e), s;
}
function vr(e, t) {
  return { callee: t?.callee ?? e, Err: t?.Err };
}
const pl = (e) => {
  const t = (s, n, o, i) => {
    const r = o ? { ...o, async: !1 } : { async: !1 }, a = s._zod.run({ value: n, issues: [] }, r);
    if (a instanceof Promise)
      throw new fn();
    if (a.issues.length) {
      const l = new (i?.Err ?? e)(a.issues.map((c) => Fs(c, r, ws())));
      throw sd(l, i?.callee ?? t), l;
    }
    return a.value;
  };
  return t;
}, gl = (e) => {
  const t = async (s, n, o, i) => {
    const r = o ? { ...o, async: !0 } : { async: !0 };
    let a = s._zod.run({ value: n, issues: [] }, r);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const l = new (i?.Err ?? e)(a.issues.map((c) => Fs(c, r, ws())));
      throw sd(l, i?.callee ?? t), l;
    }
    return a.value;
  };
  return t;
}, ml = (e) => (t, s, n) => {
  const o = n ? { ...n, async: !1 } : { async: !1 }, i = t._zod.run({ value: s, issues: [] }, o);
  if (i instanceof Promise)
    throw new fn();
  return i.issues.length ? hd(e, i.issues, o) : { success: !0, data: i.value };
};
function hd(e, t, s) {
  let n;
  return {
    success: !1,
    get error() {
      return n || (n = new e(t.map((o) => Fs(o, s, ws()))), t = void 0, s = void 0), n;
    },
    set error(o) {
      n = o, t = void 0, s = void 0;
    }
  };
}
const bl = (e) => async (t, s, n) => {
  const o = n ? { ...n, async: !0 } : { async: !0 };
  let i = t._zod.run({ value: s, issues: [] }, o);
  return i instanceof Promise && (i = await i), i.issues.length ? hd(e, i.issues, o) : { success: !0, data: i.value };
}, Em = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), _m = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Tm = ((e, t, s) => {
  const n = e._zod.bag.validator;
  if (n !== void 0) {
    if (n(t) !== Em)
      return !0;
    if (n.definite === !0 && s === void 0)
      return !1;
  }
  return zm(e, t, s);
});
function zm(e, t, s) {
  const n = s ? { ...s, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = e._zod.bag.fallbackRun;
  let i;
  if (o ? (n[_m] = !0, i = o({ value: t, issues: [] }, n)) : i = e._zod.run({ value: t, issues: [] }, n), i instanceof Promise)
    throw new fn();
  return i.issues.length === 0;
}
const Rm = async (e, t, s) => {
  const n = s ? { ...s, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = e._zod.run({ value: t, issues: [] }, n);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, Cm = (e) => {
  const t = pl(e), s = (n, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return t(n, o, a, vr(s, r));
  };
  return s;
}, Am = (e) => {
  const t = pl(e), s = (n, o, i, r) => t(n, o, i, vr(s, r));
  return s;
}, Im = (e) => {
  const t = gl(e), s = async (n, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return await t(n, o, a, vr(s, r));
  };
  return s;
}, Pm = (e) => {
  const t = gl(e), s = async (n, o, i, r) => await t(n, o, i, vr(s, r));
  return s;
}, Lm = (e) => (t, s, n) => {
  const o = n ? { ...n, direction: "backward" } : { direction: "backward" };
  return ml(e)(t, s, o);
}, jm = (e) => (t, s, n) => ml(e)(t, s, n), Nm = (e) => async (t, s, n) => {
  const o = n ? { ...n, direction: "backward" } : { direction: "backward" };
  return bl(e)(t, s, o);
}, Wm = (e) => async (t, s, n) => bl(e)(t, s, n), Zm = /^[cC][0-9a-z]{6,}$/, Gm = /^[0-9a-z]+$/, Dm = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, Fm = /^[0-9a-vA-V]{20}$/, Hm = /^[A-Za-z0-9]{27}$/, Bm = /^[a-zA-Z0-9_-]{21}$/;
function Um(e) {
  return new RegExp(`^[a-zA-Z0-9_-]{${e}}$`);
}
const Vm = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, Xm = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, gc = (e) => e ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${e}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, Ym = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, qm = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function Km() {
  return new RegExp(qm, "u");
}
const Jm = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, Qm = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, tb = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, eb = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, sb = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, nb = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, ob = /^https?$/, ib = /^\+[1-9]\d{6,14}$/, ud = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function rb(e) {
  return new RegExp(`^${e}$`);
}
const ab = /* @__PURE__ */ rb(ud);
function fa(e) {
  const t = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof e.precision == "number" ? e.precision === -1 ? `${t}` : e.precision === 0 ? `${t}:[0-5]\\d` : `${t}:[0-5]\\d\\.\\d{${e.precision}}` : e.seconds ? `${t}:[0-5]\\d(?:\\.\\d+)?` : `${t}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function lb(e) {
  return new RegExp(`^${fa(e)}$`);
}
function cb(e) {
  const t = ["Z"];
  e.offset && t.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const s = `${fa({ precision: e.precision, seconds: !0 })}(?:${t.join("|")})`, n = e.local ? `${s}|${fa({ precision: e.precision })}` : s;
  return new RegExp(`^${ud}T(?:${n})$`);
}
const hb = /^[\s\S]{0,}$/, ub = /^-?\d+$/, vl = /^-?\d+(?:\.\d+)?$/, db = /^(?:true|false)$/i, fb = /^null$/i, pb = /^[^A-Z]*$/, gb = /^[^a-z]*$/, He = /* @__PURE__ */ G("$ZodCheck", (e, t) => {
  var s;
  e._zod ?? (e._zod = {}), e._zod.def = t, (s = e._zod).onattach ?? (s.onattach = []);
}), wl = (e) => {
  const t = e.value;
  return !Vg(t) && t.length !== void 0;
}, Zi = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, dd = /* @__PURE__ */ G("$ZodCheckLessThan", (e, t) => {
  He.init(e, t);
  const s = Zi[typeof t.value];
  e._zod.check = (n) => {
    (t.inclusive ? n.value <= t.value : n.value < t.value) || n.issues.push({
      origin: Zi[typeof n.value] ?? s,
      code: "too_big",
      maximum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: n.value,
      inclusive: t.inclusive,
      inst: e,
      continue: !t.abort
    });
  };
}), fd = /* @__PURE__ */ G("$ZodCheckGreaterThan", (e, t) => {
  He.init(e, t);
  const s = Zi[typeof t.value];
  e._zod.check = (n) => {
    (t.inclusive ? n.value >= t.value : n.value > t.value) || n.issues.push({
      origin: Zi[typeof n.value] ?? s,
      code: "too_small",
      minimum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: n.value,
      inclusive: t.inclusive,
      inst: e,
      continue: !t.abort
    });
  };
}), mb = /* @__PURE__ */ G("$ZodCheckMultipleOf", (e, t) => {
  He.init(e, t), e._zod.check = (s) => {
    if (typeof s.value != typeof t.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof s.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      t.value !== BigInt(0) && s.value % t.value === BigInt(0)
    ) : Xg(s.value, t.value) === 0) || s.issues.push({
      origin: typeof s.value,
      code: "not_multiple_of",
      divisor: t.value,
      input: s.value,
      inst: e,
      continue: !t.abort
    });
  };
}), bb = /* @__PURE__ */ G("$ZodCheckNumberFormat", (e, t) => {
  He.init(e, t), t.format = t.format || "float64";
  const s = t.format?.includes("int"), n = s ? "int" : "number", [o, i] = id[t.format];
  e._zod.check = (r) => {
    const a = r.value;
    if (s) {
      if (!Number.isInteger(a)) {
        r.issues.push({
          expected: n,
          format: t.format,
          code: "invalid_type",
          continue: !1,
          input: a,
          inst: e
        });
        return;
      }
      if (!Number.isSafeInteger(a)) {
        a > 0 ? r.issues.push({
          input: a,
          code: "too_big",
          maximum: Number.MAX_SAFE_INTEGER,
          note: "Integers must be within the safe integer range.",
          inst: e,
          origin: n,
          inclusive: !0,
          continue: !t.abort
        }) : r.issues.push({
          input: a,
          code: "too_small",
          minimum: Number.MIN_SAFE_INTEGER,
          note: "Integers must be within the safe integer range.",
          inst: e,
          origin: n,
          inclusive: !0,
          continue: !t.abort
        });
        return;
      }
    }
    a < o && r.issues.push({
      origin: "number",
      input: a,
      code: "too_small",
      minimum: o,
      inclusive: !0,
      inst: e,
      continue: !t.abort
    }), a > i && r.issues.push({
      origin: "number",
      input: a,
      code: "too_big",
      maximum: i,
      inclusive: !0,
      inst: e,
      continue: !t.abort
    });
  };
}), vb = /* @__PURE__ */ G("$ZodCheckMaxLength", (e, t) => {
  var s;
  He.init(e, t), (s = e._zod.def).when ?? (s.when = wl), e._zod.check = (n) => {
    const o = n.value, i = o.length;
    if ((typeof o == "string" && i > t.maximum ? dl(o) : i) <= t.maximum)
      return;
    const a = fl(o);
    n.issues.push({
      origin: a,
      code: "too_big",
      maximum: t.maximum,
      inclusive: !0,
      input: o,
      inst: e,
      continue: !t.abort
    });
  };
}), wb = /* @__PURE__ */ G("$ZodCheckMinLength", (e, t) => {
  var s;
  He.init(e, t), (s = e._zod.def).when ?? (s.when = wl), e._zod.check = (n) => {
    const o = n.value, i = o.length;
    if ((typeof o == "string" && i >= t.minimum && i < t.minimum * 2 ? dl(o) : i) >= t.minimum)
      return;
    const a = fl(o);
    n.issues.push({
      origin: a,
      code: "too_small",
      minimum: t.minimum,
      inclusive: !0,
      input: o,
      inst: e,
      continue: !t.abort
    });
  };
}), yb = /* @__PURE__ */ G("$ZodCheckLengthEquals", (e, t) => {
  var s;
  He.init(e, t), (s = e._zod.def).when ?? (s.when = wl), e._zod.check = (n) => {
    const o = n.value, i = o.length, r = typeof o == "string" && i >= t.length && i <= t.length * 2 ? dl(o) : i;
    if (r === t.length)
      return;
    const a = fl(o), l = r > t.length;
    n.issues.push({
      origin: a,
      ...l ? { code: "too_big", maximum: t.length } : { code: "too_small", minimum: t.length },
      inclusive: !0,
      exact: !0,
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), wr = /* @__PURE__ */ G("$ZodCheckStringFormat", (e, t) => {
  var s, n;
  He.init(e, t), t.pattern ? (s = e._zod).check ?? (s.check = (o) => {
    t.pattern.lastIndex = 0, !t.pattern.test(o.value) && o.issues.push({
      origin: "string",
      code: "invalid_format",
      format: t.format,
      input: o.value,
      ...t.pattern ? { pattern: t.pattern.toString() } : {},
      inst: e,
      continue: !t.abort
    });
  }) : (n = e._zod).check ?? (n.check = () => {
  });
}), xb = /* @__PURE__ */ G("$ZodCheckRegex", (e, t) => {
  wr.init(e, t), e._zod.check = (s) => {
    t.pattern.lastIndex = 0, !t.pattern.test(s.value) && s.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: s.value,
      pattern: t.pattern.toString(),
      inst: e,
      continue: !t.abort
    });
  };
}), kb = /* @__PURE__ */ G("$ZodCheckLowerCase", (e, t) => {
  t.pattern ?? (t.pattern = pb), wr.init(e, t);
}), $b = /* @__PURE__ */ G("$ZodCheckUpperCase", (e, t) => {
  t.pattern ?? (t.pattern = gb), wr.init(e, t);
}), Mb = /* @__PURE__ */ G("$ZodCheckIncludes", (e, t) => {
  He.init(e, t);
  const s = qn(t.includes), n = new RegExp(typeof t.position == "number" ? `^.{${t.position},}${s}` : s);
  t.pattern = n, e._zod.check = (o) => {
    o.value.includes(t.includes, t.position) || o.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: t.includes,
      input: o.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Sb = /* @__PURE__ */ G("$ZodCheckStartsWith", (e, t) => {
  He.init(e, t);
  const s = new RegExp(`^${qn(t.prefix)}.*`);
  t.pattern ?? (t.pattern = s), e._zod.check = (n) => {
    n.value.startsWith(t.prefix) || n.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: t.prefix,
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Ob = /* @__PURE__ */ G("$ZodCheckEndsWith", (e, t) => {
  He.init(e, t);
  const s = new RegExp(`.*${qn(t.suffix)}$`);
  t.pattern ?? (t.pattern = s), e._zod.check = (n) => {
    n.value.endsWith(t.suffix) || n.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: t.suffix,
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Eb = /* @__PURE__ */ G("$ZodCheckOverwrite", (e, t) => {
  He.init(e, t), e._zod.check = (s) => {
    s.value = t.tx(s.value);
  };
});
class _b {
  constructor(t = [], s = {}) {
    this.content = [], this.indent = 0, this.args = t, this.closed = s;
  }
  // the compiler catches a child's throw and keeps writing into this doc, so the indent has to unwind with it
  indented(t) {
    this.indent += 1;
    try {
      t(this);
    } finally {
      this.indent -= 1;
    }
  }
  write(t) {
    if (typeof t == "function") {
      t(this, { execution: "sync" }), t(this, { execution: "async" });
      return;
    }
    const n = t.split(`
`).filter((r) => r), o = Math.min(...n.map((r) => r.length - r.trimStart().length)), i = n.map((r) => r.slice(o)).map((r) => " ".repeat(this.indent * 2) + r);
    for (const r of i)
      this.content.push(r);
  }
  compile() {
    const t = Function, s = this?.content ?? [""];
    return new t(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {
${s.join(`
`)}
};`)(...Object.values(this.closed));
  }
}
const Tb = {
  major: 4,
  minor: 6,
  patch: 7
}, ee = /* @__PURE__ */ G("$ZodType", (e, t) => {
  var s;
  e ?? (e = {}), e._zod.def = t, e._zod.bag = e._zod.bag || {}, e._zod.version = Tb;
  const n = e._zod.def.checks, o = e._zod.traits.has("$ZodCheck") ? [e, ...n ?? []] : n?.length ? [...n] : [];
  for (const i of o)
    for (const r of i._zod.onattach)
      r(e);
  if (o.length === 0)
    (s = e._zod).deferred ?? (s.deferred = []), e._zod.deferred?.push(() => {
      e._zod.run = e._zod.parse;
    });
  else {
    const i = (a, l, c) => {
      if (a.memo)
        return a;
      let h = ks(a), u;
      for (const d of l) {
        if (d._zod.def.when) {
          if (lm(a) || !d._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && c?.async === !1)
          throw new fn();
        if (u || p instanceof Promise)
          u = (u ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (da(a.issues, f, e), h || (h = ks(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          da(a.issues, f, e), h || (h = ks(a, f));
        }
      }
      return u ? u.then(() => a) : a;
    }, r = (a, l, c) => {
      if (ks(a))
        return a.aborted = !0, a;
      const h = i(l, o, c);
      if (h instanceof Promise) {
        if (c.async === !1)
          throw new fn();
        return h.then((u) => e._zod.parse(u, c));
      }
      return e._zod.parse(h, c);
    };
    e._zod.run = (a, l) => {
      if (l.skipChecks)
        return e._zod.parse(a, l);
      if (l.direction === "backward") {
        const h = e._zod.parse({ value: a.value, issues: [] }, { ...l, skipChecks: !0 });
        return h instanceof Promise ? h.then((u) => r(u, a, l)) : r(h, a, l);
      }
      const c = e._zod.parse(a, l);
      if (c instanceof Promise) {
        if (l.async === !1)
          throw new fn();
        return c.then((h) => i(h, o, l));
      }
      return i(c, o, l);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return ad(this, "~standard", gd(this));
  },
  set "~standard"(e) {
    Hs(this, "~standard", e);
  }
}), pd = (e, t) => e.issues.length ? { issues: e.issues.map((s) => Fs(s, t, ws())) } : { value: e.value };
async function zb(e, t) {
  const s = { async: !0 };
  return pd(await e._zod.run({ value: t, issues: [] }, s), s);
}
function gd(e) {
  return {
    validate: (t) => {
      const s = { async: !1 };
      try {
        const n = e._zod.run({ value: t, issues: [] }, s);
        if (!(n instanceof Promise))
          return pd(n, s);
      } catch {
      }
      return zb(e, t);
    },
    vendor: "zod",
    version: 1
  };
}
const yl = /* @__PURE__ */ G("$ZodString", (e, t) => {
  ee.init(e, t), e._zod.pattern = t.pattern ?? hb, e._zod.parse = (s, n) => {
    if (t.coerce)
      try {
        s.value = String(s.value);
      } catch {
      }
    return typeof s.value == "string" || s.issues.push({
      expected: "string",
      code: "invalid_type",
      input: s.value,
      inst: e
    }), s;
  };
}), se = /* @__PURE__ */ G("$ZodStringFormat", (e, t) => {
  wr.init(e, t), yl.init(e, t);
}), Rb = /* @__PURE__ */ G("$ZodGUID", (e, t) => {
  t.pattern ?? (t.pattern = Xm), se.init(e, t);
}), Cb = /* @__PURE__ */ G("$ZodUUID", (e, t) => {
  if (t.version) {
    const n = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    }[t.version];
    if (n === void 0)
      throw new Error(`Invalid UUID version: "${t.version}"`);
    t.pattern ?? (t.pattern = gc(n));
  } else
    t.pattern ?? (t.pattern = gc());
  se.init(e, t);
}), Ab = /* @__PURE__ */ G("$ZodEmail", (e, t) => {
  t.pattern ?? (t.pattern = Ym), se.init(e, t);
}), md = 1, Gi = 2;
function bd(e) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(e) : (new URL(e), !0);
  } catch {
    return !1;
  }
}
function Ib(e, t) {
  return !("normalize" in t) && !("hostname" in t) && !("protocol" in t) ? bd(e) || Gi : Pb(e, t);
}
function Pb(e, t) {
  if (!t.normalize && t.protocol?.source === ob.source && !/^https?:\/\//i.test(e))
    return md;
  try {
    if (typeof URL < "u") {
      const s = URL;
      if (typeof s.parse == "function")
        return s.parse(e) ?? Gi;
    }
    return new URL(e);
  } catch {
    return Gi;
  }
}
const Lb = /[\t\n\r]/g;
function mc(e) {
  return e.replace(Lb, "");
}
function jb(e, t) {
  return t.lastIndex = 0, t.test(e.hostname);
}
function Nb(e, t) {
  return t.lastIndex = 0, t.test(e.protocol.endsWith(":") ? e.protocol.slice(0, -1) : e.protocol);
}
const Wb = /* @__PURE__ */ G("$ZodURL", (e, t) => {
  se.init(e, t), e._zod.check = (s) => {
    try {
      const n = s.value.trim(), o = Ib(n, t);
      if (o === md) {
        s.issues.push({
          code: "invalid_format",
          format: "url",
          note: "Invalid URL format",
          input: s.value,
          inst: e,
          continue: !t.abort
        });
        return;
      }
      if (o === Gi) {
        s.issues.push({
          code: "invalid_format",
          format: "url",
          input: s.value,
          inst: e,
          continue: !t.abort
        });
        return;
      }
      if (o === !0) {
        s.value = mc(n);
        return;
      }
      t.hostname && !jb(o, t.hostname) && s.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: t.hostname.source,
        input: s.value,
        inst: e,
        continue: !t.abort
      }), t.protocol && !Nb(o, t.protocol) && s.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: t.protocol.source,
        input: s.value,
        inst: e,
        continue: !t.abort
      }), s.value = t.normalize ? o.href : mc(n);
      return;
    } catch {
      s.issues.push({
        code: "invalid_format",
        format: "url",
        input: s.value,
        inst: e,
        continue: !t.abort
      });
    }
  };
}), Zb = /* @__PURE__ */ G("$ZodEmoji", (e, t) => {
  t.pattern ?? (t.pattern = Km()), se.init(e, t);
}), Gb = /* @__PURE__ */ G("$ZodNanoID", (e, t) => {
  if (t.length !== void 0 && (!Number.isInteger(t.length) || t.length < 1))
    throw new Error(`Invalid nanoid length: ${t.length}`);
  t.pattern ?? (t.pattern = t.length === void 0 ? Bm : Um(t.length)), se.init(e, t);
}), Db = /* @__PURE__ */ G("$ZodCUID", (e, t) => {
  t.pattern ?? (t.pattern = Zm), se.init(e, t);
}), Fb = /* @__PURE__ */ G("$ZodCUID2", (e, t) => {
  t.pattern ?? (t.pattern = Gm), se.init(e, t);
}), Hb = /* @__PURE__ */ G("$ZodULID", (e, t) => {
  t.pattern ?? (t.pattern = Dm), se.init(e, t);
}), Bb = /* @__PURE__ */ G("$ZodXID", (e, t) => {
  t.pattern ?? (t.pattern = Fm), se.init(e, t);
}), Ub = /* @__PURE__ */ G("$ZodKSUID", (e, t) => {
  t.pattern ?? (t.pattern = Hm), se.init(e, t);
}), Vb = /* @__PURE__ */ G("$ZodISODateTime", (e, t) => {
  t.pattern ?? (t.pattern = cb(t)), se.init(e, t);
}), Xb = /* @__PURE__ */ G("$ZodISODate", (e, t) => {
  t.pattern ?? (t.pattern = ab), se.init(e, t);
}), Yb = /* @__PURE__ */ G("$ZodISOTime", (e, t) => {
  t.pattern ?? (t.pattern = lb(t)), se.init(e, t);
}), qb = /* @__PURE__ */ G("$ZodISODuration", (e, t) => {
  t.pattern ?? (t.pattern = Vm), se.init(e, t);
}), Kb = /* @__PURE__ */ G("$ZodIPv4", (e, t) => {
  t.pattern ?? (t.pattern = Jm), se.init(e, t);
}), Jb = /^[0-9a-fA-F:.]+$/;
function vd(e) {
  return Jb.test(e) ? bd(`http://[${e}]`) : !1;
}
const Qb = /* @__PURE__ */ G("$ZodIPv6", (e, t) => {
  t.pattern ?? (t.pattern = Qm), se.init(e, t), e._zod.check = (s) => {
    vd(s.value) || s.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: s.value,
      inst: e,
      continue: !t.abort
    });
  };
}), tv = /* @__PURE__ */ G("$ZodCIDRv4", (e, t) => {
  t.pattern ?? (t.pattern = tb), se.init(e, t);
});
function ev(e) {
  const t = e.split("/");
  if (t.length !== 2)
    return !1;
  const [s, n] = t;
  if (!n)
    return !1;
  const o = Number(n);
  return `${o}` !== n || o < 0 || o > 128 ? !1 : vd(s);
}
const sv = /* @__PURE__ */ G("$ZodCIDRv6", (e, t) => {
  t.pattern ?? (t.pattern = eb), se.init(e, t), e._zod.check = (s) => {
    ev(s.value) || s.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: s.value,
      inst: e,
      continue: !t.abort
    });
  };
});
function wd(e) {
  if (e === "")
    return !0;
  if (/\s/.test(e) || e.length % 4 !== 0)
    return !1;
  try {
    return atob(e), !0;
  } catch {
    return !1;
  }
}
const yd = /^[0-9a-zA-Z+/]*={0,2}$/, nv = /* @__PURE__ */ G("$ZodBase64", (e, t) => {
  t.pattern ?? (t.pattern = yd), se.init(e, t), e._zod.check = (s) => {
    wd(s.value) || s.issues.push({
      code: "invalid_format",
      format: "base64",
      input: s.value,
      inst: e,
      continue: !t.abort
    });
  };
}), xl = /^[A-Za-z0-9_-]*$/;
function ov(e) {
  if (!xl.test(e))
    return !1;
  const t = e.replace(/[-_]/g, (n) => n === "-" ? "+" : "/"), s = t.padEnd(Math.ceil(t.length / 4) * 4, "=");
  return wd(s);
}
const iv = /* @__PURE__ */ G("$ZodBase64URL", (e, t) => {
  t.pattern ?? (t.pattern = xl), se.init(e, t), e._zod.check = (s) => {
    ov(s.value) || s.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: s.value,
      inst: e,
      continue: !t.abort
    });
  };
}), rv = /* @__PURE__ */ G("$ZodE164", (e, t) => {
  t.pattern ?? (t.pattern = ib), se.init(e, t);
});
function av(e, t = null) {
  try {
    const s = e.split(".");
    if (s.length !== 3)
      return !1;
    const [n] = s;
    if (!n)
      return !1;
    const o = JSON.parse(atob(n));
    return !("typ" in o && o?.typ !== "JWT" || !o.alg || t && (!("alg" in o) || o.alg !== t));
  } catch {
    return !1;
  }
}
const lv = /* @__PURE__ */ G("$ZodJWT", (e, t) => {
  se.init(e, t), e._zod.check = (s) => {
    av(s.value, t.alg) || s.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: s.value,
      inst: e,
      continue: !t.abort
    });
  };
}), xd = /* @__PURE__ */ G("$ZodNumber", (e, t) => {
  ee.init(e, t), e._zod.pattern = vl, e._zod.parse = (s, n) => {
    if (t.coerce)
      try {
        s.value = Number(s.value);
      } catch {
      }
    const o = s.value;
    if (typeof o == "number" && !Number.isNaN(o) && Number.isFinite(o))
      return s;
    const i = typeof o == "number" ? Number.isNaN(o) ? "NaN" : Number.isFinite(o) ? void 0 : String(o) : void 0;
    return s.issues.push({
      expected: "number",
      code: "invalid_type",
      input: o,
      inst: e,
      ...i ? { received: i } : {}
    }), s;
  };
}), cv = /* @__PURE__ */ G("$ZodNumberFormat", (e, t) => {
  bb.init(e, t), xd.init(e, t);
}), hv = /* @__PURE__ */ G("$ZodBoolean", (e, t) => {
  ee.init(e, t), e._zod.pattern = db, e._zod.parse = (s, n) => {
    if (t.coerce)
      try {
        s.value = !!s.value;
      } catch {
      }
    const o = s.value;
    return typeof o == "boolean" || s.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input: o,
      inst: e
    }), s;
  };
}), uv = /* @__PURE__ */ G("$ZodNull", (e, t) => {
  ee.init(e, t), e._zod.pattern = fb, e._zod.values = /* @__PURE__ */ new Set([null]), e._zod.parse = (s, n) => {
    const o = s.value;
    return o === null || s.issues.push({
      expected: "null",
      code: "invalid_type",
      input: o,
      inst: e
    }), s;
  };
}), dv = /* @__PURE__ */ G("$ZodUnknown", (e, t) => {
  ee.init(e, t), e._zod.parse = (s) => s;
}), fv = /* @__PURE__ */ G("$ZodNever", (e, t) => {
  ee.init(e, t), e._zod.parse = (s, n) => (s.issues.push({
    expected: "never",
    code: "invalid_type",
    input: s.value,
    inst: e
  }), s);
});
function pv(e, t) {
  const s = uc(e._zod.def.checks);
  if (!s.length)
    return;
  const n = Math.min(...s.map((i) => i[0])), o = e._zod.parse;
  e._zod.parse = (i, r) => {
    const a = t(i.value);
    if (a > n && !r?.skipChecks && r?.direction !== "backward") {
      for (const [l, c] of uc(e._zod.def.checks))
        if (a > l && c._zod.def.when(i)) {
          const h = i.issues.length;
          return c._zod.check(i), i.issues[h].continue = !1, da(i.issues, h, e), i;
        }
    }
    return o(i, r);
  };
}
const gv = (e) => Array.isArray(e) ? e.length : -1;
function bc(e, t, s) {
  e.issues.length && t.issues.push(...Wn(s, e.issues)), t.value[s] = e.value;
}
const mv = /* @__PURE__ */ G("$ZodArray", (e, t) => {
  ee.init(e, t);
  const s = ls.memoizer;
  s?.attach(e), e._zod.parse = (n, o) => {
    const i = n.value;
    if (!Array.isArray(i))
      return n.issues.push({
        expected: "array",
        code: "invalid_type",
        input: i,
        inst: e
      }), n;
    n.value = s ? s.alloc(e, n, Array(i.length), o) : Array(i.length);
    const r = [], a = o?.abortEarly;
    for (let l = 0; l < i.length; l++) {
      const c = i[l], h = t.element._zod.run({
        value: c,
        issues: []
      }, o);
      if (h instanceof Promise)
        r.push(h.then((u) => bc(u, n, l)));
      else if (bc(h, n, l), a && h.issues.length !== 0 && ks(h))
        break;
    }
    return r.length ? Promise.all(r).then(() => n) : n;
  }, pv(e, gv);
});
function Di(e, t, s, n, o, i) {
  const r = s in n, a = i === "optional";
  if (!(!r && a && o === "optional")) {
    if (e.issues.length) {
      if (o !== void 0 && a && !r)
        return;
      t.issues.push(...Wn(s, e.issues));
    }
    if (!r && o === void 0) {
      e.issues.length || t.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: void 0,
        path: [s]
      });
      return;
    }
    e.value === void 0 ? (r || o === "defaulted" && !a) && (t.value[s] = void 0) : t.value[s] = e.value;
  }
}
const bv = [];
function kd(e) {
  const t = Object.keys(e.shape), s = Object.getOwnPropertySymbols(e.shape), n = s.length ? s : bv, o = n.length ? [...t, ...n] : t;
  for (const r of o)
    if (!e.shape?.[r]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(r)}": expected a Zod schema`);
  const i = tm(e.shape);
  return {
    ...e,
    allKeys: o,
    symbolKeys: n,
    // string-only: handleCatchall matches it against `for...in`, which never yields a symbol
    keySet: new Set(t),
    numKeys: t.length,
    optionalKeys: new Set(i)
  };
}
function $d(e, t, s, n, o, i, r) {
  const a = [], l = o.keySet, c = o.catchall._zod, h = c.def.type, u = c.optin, d = c.optout;
  let f = 0;
  for (const p in t) {
    if (r && s.issues.length !== f) {
      if (ks(s, f))
        break;
      f = s.issues.length;
    }
    if (l.has(p))
      continue;
    if (p === "__proto__") {
      h === "never" && a.push(p);
      continue;
    }
    if (h === "never") {
      a.push(p);
      continue;
    }
    const g = c.run({ value: t[p], issues: [] }, n);
    g instanceof Promise ? e.push(g.then((b) => Di(b, s, p, t, u, d))) : Di(g, s, p, t, u, d);
  }
  return a.length && s.issues.push({
    code: "unrecognized_keys",
    keys: a,
    input: t,
    inst: i,
    // Describes the shape of the input, not the validity of the parsed value, so it never aborts. The parse still fails; the schema's own checks just get to run first, and an enclosing intersection can reconcile the key against a sibling operand.
    continue: !0
  }), e.length ? Promise.all(e).then(() => s) : s;
}
const vv = /* @__PURE__ */ G("$ZodObject", (e, t) => {
  ee.init(e, t);
  const s = Object.getOwnPropertyDescriptor(t, "shape"), n = s?.get ? s.get.raw : t.shape ?? {};
  if (n) {
    const c = () => {
      const h = { ...n };
      return Object.defineProperty(t, "shape", { value: h }), c.raw = h, h;
    };
    c.raw = n, Object.defineProperty(t, "shape", { get: c });
  }
  const o = hl(() => kd(t));
  Ut(e, "propValues", (c) => {
    const h = c.def.shape, u = {};
    for (const d in h) {
      const f = h[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(u, d) || Qs(u, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          u[d].add(p);
        f.optin !== void 0 && u[d].add(void 0);
      }
    }
    return u;
  });
  const i = Wi, r = t.catchall;
  let a;
  const l = ls.memoizer;
  l?.attach(e), e._zod.parse = (c, h) => {
    a ?? (a = o.value);
    const u = c.value;
    if (!i(u))
      return c.issues.push({
        expected: "object",
        code: "invalid_type",
        input: u,
        inst: e
      }), c;
    c.value = l ? l.alloc(e, c, {}, h) : {};
    const d = [], f = a.shape, p = h?.abortEarly;
    let g = c.issues.length;
    for (const b of a.allKeys) {
      if (p && c.issues.length !== g) {
        if (ks(c, g))
          break;
        g = c.issues.length;
      }
      if (b === "__proto__")
        continue;
      const m = f[b], x = m._zod.optin, M = m._zod.optout, w = m._zod.run({ value: u[b], issues: [] }, h);
      w instanceof Promise ? d.push(w.then((v) => Di(v, c, b, u, x, M))) : Di(w, c, b, u, x, M);
    }
    return r ? $d(d, u, c, h, o.value, e, p === !0) : d.length ? Promise.all(d).then(() => c) : c;
  };
}), wv = /* @__PURE__ */ G("$ZodObjectJIT", (e, t) => {
  vv.init(e, t);
  const s = e._zod.parse, n = hl(() => kd(t)), o = ls.memoizer, i = (f) => {
    const p = n.value, g = p.symbolKeys, b = new _b(["payload", "ctx"], { shape: f, inst: e, memo: o, syms: g }), m = (v) => `shape[${v}]._zod.run({ value: input[${v}], issues: [] }, ctx)`, x = (v, k) => `
          let ${v}_ab = false;
          for (let i = 0; i < ${v}.issues.length; i++) {
            const iss = ${v}.issues[i];
            iss.path = iss.path ? [${k}, ...iss.path] : [${k}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${v}_ab = true;
          }
          if (${v}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    b.write("const input = payload.value;");
    const M = /* @__PURE__ */ Object.create(null);
    let w = 0;
    for (const v of p.allKeys)
      M[v] = `key_${w++}`;
    b.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const v of p.allKeys) {
      if (v === "__proto__")
        continue;
      const k = M[v], E = typeof v == "symbol" ? `syms[${g.indexOf(v)}]` : qg(v), S = `${E} in input`, z = f[v], O = z?._zod?.optin, R = O !== void 0, P = z?._zod?.optout === "optional";
      if (b.write(`const ${k} = ${m(E)};`), R && P) {
        const W = O === "optional" ? `${k}_present` : `${k}.value !== undefined || ${k}_present`;
        b.write(`
        const ${k}_present = ${S};
        if (!${k}.issues.length || ${k}_present) {
          if (${k}.issues.length) {${x(k, E)}
          }

          if (${W}) {
            newResult[${E}] = ${k}.value;
          }
        }

      `);
      } else R ? (b.write(`
        if (${k}.issues.length) {${x(k, E)}
        }
      `), O === "defaulted" ? b.write(`newResult[${E}] = ${k}.value;`) : b.write(`
        if (${k}.value !== undefined || ${S}) {
          newResult[${E}] = ${k}.value;
        }
      `)) : b.write(`
        const ${k}_present = ${S};
        if (${k}.issues.length) {${x(k, E)}
        }
        if (!${k}_present && !${k}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${E}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${k}_present) {
          newResult[${E}] = ${k}.value;
        }

      `);
    }
    return b.write("payload.value = newResult;"), b.write("return payload;"), b.compile();
  };
  let r;
  const a = Wi, l = !ls.jitless, h = l && Jg.value, u = t.catchall;
  let d;
  e._zod.parse = (f, p) => {
    d ?? (d = n.value);
    const g = f.value;
    return a(g) ? l && h && p?.async === !1 && p.jitless !== !0 ? (r || (r = i(t.shape)), f = r(f, p), u ? $d([], g, f, p, d, e, p?.abortEarly === !0) : f) : s(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: g,
      inst: e
    }), f);
  };
});
function vc(e, t, s, n) {
  for (const i of e)
    if (i.issues.length === 0)
      return t.value = i.value, t;
  const o = e.filter((i) => !ks(i));
  return o.length === 1 ? (t.value = o[0].value, o[0]) : (t.issues.push({
    code: "invalid_union",
    input: t.value,
    inst: s,
    errors: e.map((i) => i.issues.map((r) => Fs(r, n, ws())))
  }), t);
}
const yv = /* @__PURE__ */ G("$ZodUnion", (e, t) => {
  ee.init(e, t), Ut(e, "optin", (n) => n.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : n.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), Ut(e, "optout", (n) => n.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), Ut(e, "values", (n) => {
    if (n.def.options.every((o) => o._zod.values))
      return new Set(n.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), Ut(e, "pattern", (n) => {
    if (n.def.options.every((o) => o._zod.pattern)) {
      const o = n.def.options.map((i) => i._zod.pattern);
      return new RegExp(`^(${o.map((i) => ul(i.source)).join("|")})$`);
    }
  });
  const s = t.options.length === 1 ? t.options[0]._zod.run : null;
  e._zod.parse = (n, o) => {
    if (s)
      return s(n, o);
    let i = !1;
    const r = [];
    for (const a of t.options) {
      const l = a._zod.run({
        value: n.value,
        issues: []
      }, o);
      if (l instanceof Promise)
        r.push(l), i = !0;
      else {
        if (l.issues.length === 0)
          return l;
        r.push(l);
      }
    }
    return i ? Promise.all(r).then((a) => vc(a, n, e, o)) : vc(r, n, e, o);
  };
}), xv = /* @__PURE__ */ G("$ZodIntersection", (e, t) => {
  ee.init(e, t), e._zod.parse = (s, n) => {
    const o = s.value, i = t.left._zod.run({ value: o, issues: [] }, n), r = t.right._zod.run({ value: o, issues: [] }, n);
    return i instanceof Promise || r instanceof Promise ? Promise.all([i, r]).then(([l, c]) => wc(s, l, c)) : wc(s, i, r);
  };
});
function pa(e, t) {
  if (e === t)
    return { valid: !0, data: e };
  if (e instanceof Date && t instanceof Date && +e == +t)
    return { valid: !0, data: e };
  if (Yn(e) && Yn(t)) {
    const s = Object.keys(t), n = Object.keys(e).filter((i) => s.indexOf(i) !== -1), o = { ...e, ...t };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const i of n) {
      if (i === "__proto__")
        continue;
      const r = pa(e[i], t[i]);
      if (!r.valid)
        return {
          valid: !1,
          mergeErrorPath: [i, ...r.mergeErrorPath]
        };
      o[i] = r.data;
    }
    return { valid: !0, data: o };
  }
  if (Array.isArray(e) && Array.isArray(t)) {
    if (e.length !== t.length)
      return { valid: !1, mergeErrorPath: [] };
    const s = [];
    for (let n = 0; n < e.length; n++) {
      const o = e[n], i = t[n], r = pa(o, i);
      if (!r.valid)
        return {
          valid: !1,
          mergeErrorPath: [n, ...r.mergeErrorPath]
        };
      s.push(r.data);
    }
    return { valid: !0, data: s };
  }
  return { valid: !1, mergeErrorPath: [] };
}
function wc(e, t, s) {
  const n = /* @__PURE__ */ new Map();
  let o;
  const i = /* @__PURE__ */ new Map(), r = (c, h) => {
    let u;
    if (c.code === "unrecognized_keys" && !c.path?.length)
      o ?? (o = c), u = c.keys;
    else if (c.code === "invalid_key" && c.origin === "record" && c.path?.length === 1) {
      const d = String(c.path[0]);
      i.has(d) || i.set(d, c), u = [d];
    } else
      return !1;
    for (const d of u)
      n.has(d) || n.set(d, {}), n.get(d)[h] = !0;
    return !0;
  };
  for (const c of t.issues)
    r(c, "l") || e.issues.push(c);
  for (const c of s.issues)
    r(c, "r") || e.issues.push(c);
  const a = [...n].filter(([, c]) => c.l && c.r).map(([c]) => c);
  if (a.length) {
    const c = o ? a.filter((h) => o.keys.includes(h)) : [];
    c.length && e.issues.push({ ...o, keys: c });
    for (const h of a)
      !c.includes(h) && i.has(h) && e.issues.push(i.get(h));
  }
  const l = pa(t.value, s.value);
  if (!l.valid) {
    if (ks(e))
      return e;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(l.mergeErrorPath)}`);
  }
  return e.value = l.data, e;
}
const kv = /* @__PURE__ */ G("$ZodRecord", (e, t) => {
  ee.init(e, t);
  const s = ls.memoizer;
  s?.attach(e), e._zod.parse = (n, o) => {
    const i = n.value;
    if (!Yn(i))
      return n.issues.push({
        expected: "record",
        code: "invalid_type",
        input: i,
        inst: e
      }), n;
    const r = [], a = t.keyType._zod.values;
    if (a && !t.partial) {
      n.value = s ? s.alloc(e, n, {}, o) : {};
      const l = /* @__PURE__ */ new Set();
      for (const h of a)
        if (typeof h == "string" || typeof h == "number" || typeof h == "symbol") {
          if (l.add(typeof h == "number" ? h.toString() : h), h === "__proto__")
            continue;
          const u = t.keyType._zod.run({ value: h, issues: [] }, o);
          if (u instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          if (u.issues.length) {
            n.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: u.issues.map((p) => Fs(p, o, ws())),
              input: h,
              path: [h],
              inst: e
            });
            continue;
          }
          const d = u.value;
          if (d === "__proto__")
            continue;
          const f = t.valueType._zod.run({ value: i[h], issues: [] }, o);
          f instanceof Promise ? r.push(f.then((p) => {
            p.issues.length && n.issues.push(...Wn(h, p.issues)), n.value[d] = p.value;
          })) : (f.issues.length && n.issues.push(...Wn(h, f.issues)), n.value[d] = f.value);
        }
      let c;
      for (const h in i)
        if (!l.has(h))
          if (t.mode === "loose") {
            if (h === "__proto__")
              continue;
            n.value[h] = i[h];
          } else
            c = c ?? [], c.push(h);
      c && c.length > 0 && n.issues.push({
        code: "unrecognized_keys",
        input: i,
        inst: e,
        keys: c,
        continue: !0
      });
    } else {
      n.value = s ? s.alloc(e, n, {}, o) : {};
      let l;
      for (const c of Reflect.ownKeys(i)) {
        if (c === "__proto__" || !Object.prototype.propertyIsEnumerable.call(i, c))
          continue;
        let h = t.keyType._zod.run({ value: c, issues: [] }, o);
        if (h instanceof Promise)
          throw new Error("Async schemas not supported in object keys currently");
        if (typeof c == "string" && vl.test(c) && h.issues.length) {
          const p = t.keyType._zod.run({ value: Number(c), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          t.mode === "loose" ? n.value[c] = i[c] : a ? (l = l ?? [], l.push(c)) : n.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => Fs(p, o, ws())),
            input: c,
            path: [c],
            inst: e
          });
          continue;
        }
        const d = h.value;
        if (d === "__proto__")
          continue;
        const f = t.valueType._zod.run({ value: i[c], issues: [] }, o);
        f instanceof Promise ? r.push(f.then((p) => {
          p.issues.length && n.issues.push(...Wn(c, p.issues)), n.value[d] = p.value;
        })) : (f.issues.length && n.issues.push(...Wn(c, f.issues)), n.value[d] = f.value);
      }
      l && l.length > 0 && n.issues.push({
        code: "unrecognized_keys",
        input: i,
        inst: e,
        keys: l,
        continue: !0
      });
    }
    return r.length ? Promise.all(r).then(() => n) : n;
  };
}), $v = /* @__PURE__ */ G("$ZodEnum", (e, t) => {
  ee.init(e, t);
  const s = ha(t.entries), n = new Set(s);
  e._zod.values = n, Ut(e, "pattern", (o) => {
    const i = ha(o.def.entries).filter((r) => Qg.has(typeof r));
    return new RegExp(i.length ? `^(${i.map((r) => qn(r.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (o, i) => {
    const r = o.value;
    return n.has(r) || o.issues.push({
      code: "invalid_value",
      values: s,
      input: r,
      inst: e
    }), o;
  };
}), Mv = /* @__PURE__ */ G("$ZodLiteral", (e, t) => {
  ee.init(e, t);
  const s = new Set(t.values);
  e._zod.values = s, Ut(e, "pattern", (n) => {
    const o = n.def.values;
    return new RegExp(o.length ? `^(${o.map((i) => typeof i == "string" ? qn(i) : i ? qn(i.toString()) : String(i)).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (n, o) => {
    const i = n.value;
    return s.has(i) || n.issues.push({
      code: "invalid_value",
      values: t.values,
      input: i,
      inst: e
    }), n;
  };
}), Sv = /* @__PURE__ */ G("$ZodTransform", (e, t) => {
  ee.init(e, t), e._zod.optin = "optional", ls.memoizer?.guard(e), e._zod.parse = (s, n) => {
    if (n.direction === "backward")
      throw new cd(e.constructor.name);
    const o = t.transform(s.value, s);
    if (n.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((r) => (s.value = r, s));
    if (o instanceof Promise)
      throw new fn();
    return s.value = o, s;
  };
});
function yc(e, t) {
  return e.value = t.issues.length ? void 0 : t.value, e;
}
const Md = /* @__PURE__ */ G("$ZodOptional", (e, t) => {
  ee.init(e, t), Ut(e, "optin", (s) => s.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), e._zod.optout = "optional", Ut(e, "values", (s) => {
    const n = s.def.innerType._zod.values;
    return n ? /* @__PURE__ */ new Set([...n, void 0]) : void 0;
  }), Ut(e, "pattern", (s) => {
    const n = s.def.innerType._zod.pattern;
    return n ? new RegExp(`^(${ul(n.source)})?$`) : void 0;
  }), e._zod.parse = (s, n) => {
    if (s.value === void 0) {
      if (t.innerType._zod.optin !== "defaulted")
        return s;
      const o = t.innerType._zod.run({ value: s.value, issues: [] }, n);
      return o instanceof Promise ? o.then((i) => yc(s, i)) : yc(s, o);
    }
    return t.innerType._zod.run(s, n);
  };
}), Ov = /* @__PURE__ */ G("$ZodExactOptional", (e, t) => {
  Md.init(e, t), Ut(e, "values", (s) => s.def.innerType._zod.values), Ut(e, "pattern", (s) => s.def.innerType._zod.pattern), e._zod.parse = (s, n) => t.innerType._zod.run(s, n);
}), Ev = /* @__PURE__ */ G("$ZodNullable", (e, t) => {
  ee.init(e, t), Ut(e, "optin", (s) => s.def.innerType._zod.optin), Ut(e, "optout", (s) => s.def.innerType._zod.optout), Ut(e, "pattern", (s) => {
    const n = s.def.innerType._zod.pattern;
    return n ? new RegExp(`^(${ul(n.source)}|null)$`) : void 0;
  }), Ut(e, "values", (s) => s.def.innerType._zod.values ? /* @__PURE__ */ new Set([...s.def.innerType._zod.values, null]) : void 0), e._zod.parse = (s, n) => s.value === null ? s : t.innerType._zod.run(s, n);
}), _v = /* @__PURE__ */ G("$ZodDefault", (e, t) => {
  ee.init(e, t), e._zod.optin = "defaulted", Ut(e, "values", (s) => s.def.innerType._zod.values), e._zod.parse = (s, n) => {
    if (n.direction === "backward")
      return t.innerType._zod.run(s, n);
    if (s.value === void 0)
      return s.value = t.defaultValue, s;
    const o = t.innerType._zod.run(s, n);
    return o instanceof Promise ? o.then((i) => xc(i, t)) : xc(o, t);
  };
});
function xc(e, t) {
  return e.value === void 0 && (e.value = t.defaultValue), e;
}
const Tv = /* @__PURE__ */ G("$ZodPrefault", (e, t) => {
  ee.init(e, t), e._zod.optin = "defaulted", Ut(e, "values", (s) => s.def.innerType._zod.values), e._zod.parse = (s, n) => (n.direction === "backward" || s.value === void 0 && (s.value = t.defaultValue), t.innerType._zod.run(s, n));
}), zv = /* @__PURE__ */ G("$ZodNonOptional", (e, t) => {
  ee.init(e, t), Ut(e, "values", (s) => {
    const n = s.def.innerType._zod.values;
    return n ? new Set([...n].filter((o) => o !== void 0)) : void 0;
  }), e._zod.parse = (s, n) => {
    const o = t.innerType._zod.run(s, n);
    return o instanceof Promise ? o.then((i) => kc(i, e)) : kc(o, e);
  };
});
function kc(e, t) {
  return !e.issues.length && e.value === void 0 && e.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: e.value,
    inst: t
  }), e;
}
function $c(e, t, s, n) {
  return t.issues.length ? (e.value = s.catchValue({
    ...t,
    value: e.value,
    error: {
      issues: t.issues.map((o) => Fs(o, n, ws()))
    },
    input: e.value
  }), e) : (e.value = t.value, t.memo && (e.memo = !0), e);
}
const Rv = /* @__PURE__ */ G("$ZodCatch", (e, t) => {
  ee.init(e, t), Ut(e, "optin", (s) => s.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), Ut(e, "optout", (s) => s.def.innerType._zod.optout), Ut(e, "values", (s) => s.def.innerType._zod.values), e._zod.parse = (s, n) => {
    if (n.direction === "backward")
      return t.innerType._zod.run(s, n);
    const o = t.innerType._zod.run({ value: s.value, issues: [] }, n);
    return o instanceof Promise ? o.then((i) => $c(s, i, t, n)) : $c(s, o, t, n);
  };
}), Cv = /* @__PURE__ */ G("$ZodPipe", (e, t) => {
  ee.init(e, t), Ut(e, "values", (s) => s.def.in._zod.values), Ut(e, "optin", (s) => s.def.in._zod.optin), Ut(e, "optout", (s) => s.def.out._zod.optout), Ut(e, "propValues", (s) => s.def.in._zod.propValues), e._zod.parse = (s, n) => {
    if (n.direction === "backward") {
      const i = t.out._zod.run(s, n);
      return i instanceof Promise ? i.then((r) => oi(r, t.in, n)) : oi(i, t.in, n);
    }
    const o = t.in._zod.run(s, n);
    return o instanceof Promise ? o.then((i) => oi(i, t.out, n)) : oi(o, t.out, n);
  };
});
function oi(e, t, s) {
  return e.issues.some((n) => n.code !== "unrecognized_keys") ? (e.aborted = !0, e) : t._zod.run({ value: e.value, issues: e.issues }, s);
}
const Av = /* @__PURE__ */ G("$ZodReadonly", (e, t) => {
  ee.init(e, t), Ut(e, "propValues", (s) => s.def.innerType._zod.propValues), Ut(e, "values", (s) => s.def.innerType._zod.values), Ut(e, "optin", (s) => s.def.innerType?._zod?.optin), Ut(e, "optout", (s) => s.def.innerType?._zod?.optout), e._zod.parse = (s, n) => {
    if (n.direction === "backward")
      return t.innerType._zod.run(s, n);
    const o = t.innerType._zod.run(s, n);
    return o instanceof Promise ? o.then(Mc) : Mc(o);
  };
});
function Mc(e) {
  return e.memo || (e.value = Object.freeze(e.value)), e;
}
const Iv = /* @__PURE__ */ G("$ZodCustom", (e, t) => {
  He.init(e, t), ee.init(e, t), e._zod.parse = (s, n) => s, e._zod.check = (s) => {
    const n = s.value, o = t.fn(n);
    if (o instanceof Promise)
      return o.then((i) => Sc(i, s, n, e));
    Sc(o, s, n, e);
  };
});
function Sc(e, t, s, n) {
  if (!e) {
    const o = {
      code: "custom",
      input: s,
      inst: n,
      // incorporates params.error into issue reporting
      path: [...n._zod.def.path ?? []],
      // incorporates params.error into issue reporting
      continue: !n._zod.def.abort
      // params: inst._zod.def.params,
    };
    n._zod.def.params && (o.params = n._zod.def.params), t.issues.push(jo(o));
  }
}
class Pv extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const ga = "~memo", Oc = [];
function Sd(e) {
  return e !== null && typeof e == "object";
}
function Ir(e) {
  return e.map((t) => t.path ? { ...t, path: t.path.slice() } : { ...t });
}
const Od = /* @__PURE__ */ new WeakMap(), Oo = 0, Si = 1, zo = 2;
function Oi(e, t, s) {
  const n = Od.get(e);
  if (n !== void 0)
    return n ? zo : Oo;
  if (t.has(e))
    return zo;
  t.add(e);
  let o = Oo;
  const i = (h) => {
    if (o !== zo && h?._zod) {
      const u = Oi(h, t);
      u > o && (o = u);
    }
  }, r = (h, u) => {
    let d = Oo;
    for (const f of Reflect.ownKeys(h)) {
      const p = Object.getOwnPropertyDescriptor(h, f);
      if (!p.enumerable)
        continue;
      const g = p.get ? Si : p.value?._zod ? Oi(p.value, t) : Oo;
      g > d && (d = g);
    }
    return d;
  }, a = (h) => {
    h > o && (o = h);
  }, l = e._zod.def;
  switch (l.type) {
    case "object": {
      const h = Qu(l);
      a(h ? r(h) : Si), i(l.catchall);
      break;
    }
    case "array":
      i(l.element);
      break;
    case "tuple":
      for (const h of l.items)
        i(h);
      i(l.rest);
      break;
    case "record":
    case "map":
      i(l.keyType), i(l.valueType);
      break;
    case "set":
      i(l.valueType);
      break;
    case "union":
      for (const h of l.options)
        i(h);
      break;
    case "intersection":
      i(l.left), i(l.right);
      break;
    case "optional":
    case "nullable":
    case "default":
    case "prefault":
    case "catch":
    case "readonly":
    case "nonoptional":
    case "promise":
    case "success":
      i(l.innerType);
      break;
    case "pipe":
      i(l.in), i(l.out);
      break;
    case "function":
      i(l.input), i(l.output);
      break;
    // `$ZodLazy` caches its inner on the def, so a resolved edge is followed exactly
    case "lazy": {
      const h = l._cachedInner ?? void 0;
      a(h ? Oi(h, t) : Si);
      break;
    }
    // a leaf by choice: `parts` are regex fragments, not data positions
    case "template_literal":
    // leaves
    case "string":
    case "number":
    case "int":
    case "boolean":
    case "bigint":
    case "symbol":
    case "undefined":
    case "null":
    case "void":
    case "never":
    case "any":
    case "unknown":
    case "date":
    case "nan":
    case "enum":
    case "literal":
    case "file":
    case "transform":
    case "custom":
      break;
    default:
      for (const h in l) {
        const u = Object.getOwnPropertyDescriptor(l, h);
        if (!u || u.get)
          continue;
        const d = u.value;
        if (!(!d || typeof d != "object")) {
          if (d._zod)
            i(d);
          else if (Array.isArray(d))
            for (const f of d)
              i(f);
        }
      }
  }
  return t.delete(e), Lv(e, o);
}
function Lv(e, t) {
  return t !== Si && Od.set(e, t === zo), t;
}
function jv(e, t) {
  let s = e.buckets.get(t);
  return s || (s = /* @__PURE__ */ new WeakMap(), e.buckets.set(t, s)), s;
}
let ii;
const ri = [], Nv = {
  alloc(e, t, s) {
    const n = ii;
    if (!n)
      return s;
    ii = void 0;
    const o = { value: s, issues: null };
    return n.set(t.value, o), ri.push(o), s;
  },
  guard(e) {
    var t;
    (t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
      const s = e._zod.parse, n = (o, i) => {
        if (i.direction !== "backward" && Zv(i, o.value))
          throw new Pv();
        return s(o, i);
      };
      e._zod.parse = n, e._zod.run === s && (e._zod.run = n);
    });
  },
  attach(e) {
    var t;
    let s, n = !1, o, i;
    (t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
      const r = e._zod.parse, a = (l, c) => {
        if (s === void 0) {
          const m = Oi(e, /* @__PURE__ */ new Set());
          if (m === Oo)
            return e._zod.parse = r, e._zod.run === a && (e._zod.run = r), r(l, c);
          m === zo || n ? s = !0 : n = !0;
        }
        const h = l.value;
        if (!Sd(h))
          return r(l, c);
        let u = c[ga];
        u || (u = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, c[ga] = u);
        let d;
        o === c ? d = i : (d = jv(u, e), o = c, i = d);
        const f = d.get(h);
        if (f)
          return l.value = f.value, f.issues ? f.issues.length && l.issues.push(...Ir(f.issues)) : (l.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), l;
        ii = d;
        const p = ri.length, g = r(l, c);
        ii = void 0;
        const b = ri.length > p ? ri.pop() : void 0;
        return g instanceof Promise ? g.then((m) => (b && (b.issues = m.issues.length ? Ir(m.issues) : Oc), m)) : (b && (b.issues = g.issues.length ? Ir(g.issues) : Oc), g);
      };
      e._zod.parse = a, e._zod.run === r && (e._zod.run = a);
    });
  }
};
function Wv() {
  return Nv;
}
function Zv(e, t) {
  const s = e[ga]?.backEdges;
  return s !== void 0 && Sd(t) && s.has(t);
}
const Gv = () => {
  const e = {
    string: { unit: "characters", verb: "to have" },
    file: { unit: "bytes", verb: "to have" },
    array: { unit: "items", verb: "to have" },
    set: { unit: "items", verb: "to have" },
    map: { unit: "entries", verb: "to have" }
  };
  function t(i) {
    return e[i] ?? null;
  }
  const s = {
    regex: "input",
    email: "email address",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO datetime",
    date: "ISO date",
    time: "ISO time",
    duration: "ISO duration",
    ipv4: "IPv4 address",
    ipv6: "IPv6 address",
    mac: "MAC address",
    cidrv4: "IPv4 range",
    cidrv6: "IPv6 range",
    base64: "base64-encoded string",
    base64url: "base64url-encoded string",
    json_string: "JSON string",
    e164: "E.164 number",
    currency_code: "currency code",
    credit_card: "credit card number",
    iban: "IBAN",
    jwt: "JWT",
    template_literal: "input"
  }, n = {
    // Compatibility: "nan" -> "NaN" for display
    nan: "NaN"
    // All other type names omitted - they fall back to raw values via ?? operator
  };
  function o(i, r) {
    return i === "number" && typeof r == "number" && !Number.isFinite(r) ? String(r) : n[i] ?? i;
  }
  return (i) => {
    switch (i.code) {
      case "invalid_type": {
        const r = o(i.expected), a = hm(i.input), l = o(a, i.input);
        return `Invalid input: expected ${r}, received ${l}`;
      }
      case "invalid_value":
        return i.values.length === 1 ? `Invalid input: expected ${od(i.values[0])}` : `Invalid option: expected one of ${cc(i.values, "|")}`;
      case "too_big": {
        const r = i.exact ? "exactly " : i.inclusive ? "<=" : "<", a = t(i.origin);
        return a ? `Too big: expected ${i.origin ?? "value"} to have ${r}${i.maximum.toString()} ${a.unit ?? "elements"}` : `Too big: expected ${i.origin ?? "value"} to be ${r}${i.maximum.toString()}`;
      }
      case "too_small": {
        const r = i.exact ? "exactly " : i.inclusive ? ">=" : ">", a = t(i.origin);
        return a ? `Too small: expected ${i.origin} to have ${r}${i.minimum.toString()} ${a.unit}` : `Too small: expected ${i.origin} to be ${r}${i.minimum.toString()}`;
      }
      case "invalid_format": {
        const r = i;
        return r.format === "starts_with" ? `Invalid string: must start with "${r.prefix}"` : r.format === "ends_with" ? `Invalid string: must end with "${r.suffix}"` : r.format === "includes" ? `Invalid string: must include "${r.includes}"` : r.format === "regex" ? `Invalid string: must match pattern ${r.pattern}` : `Invalid ${s[r.format] ?? i.format}`;
      }
      case "not_multiple_of":
        return `Invalid number: must be a multiple of ${i.divisor}`;
      case "unrecognized_keys":
        return `Unrecognized key${i.keys.length > 1 ? "s" : ""}: ${cc(i.keys, ", ")}`;
      case "invalid_key":
        return `Invalid key in ${i.origin}`;
      case "invalid_union":
        return i.options && Array.isArray(i.options) && i.options.length > 0 ? `Invalid discriminator value. Expected ${i.options.map((a) => `'${a}'`).join(" | ")}` : i.inclusive === !1 ? "Invalid input: more than one option matched" : "Invalid input";
      case "invalid_element":
        return `Invalid value in ${i.origin}`;
      default:
        return "Invalid input";
    }
  };
};
function Dv() {
  return {
    localeError: Gv()
  };
}
var Ec;
class Fv {
  constructor() {
    this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map();
  }
  add(t, ...s) {
    const n = s[0];
    return this._map.set(t, n), n && typeof n == "object" && "id" in n && this._idmap.set(n.id, t), this;
  }
  clear() {
    return this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map(), this;
  }
  remove(t) {
    const s = this._map.get(t);
    return s && typeof s == "object" && "id" in s && this._idmap.delete(s.id), this._map.delete(t), this;
  }
  get(t) {
    const s = t._zod.parent;
    if (s) {
      const n = { ...this.get(s) ?? {} };
      delete n.id;
      const o = { ...n, ...this._map.get(t) };
      return Object.keys(o).length ? o : void 0;
    }
    return this._map.get(t);
  }
  has(t) {
    return this._map.has(t);
  }
}
function Hv() {
  return new Fv();
}
(Ec = globalThis).__zod_globalRegistry ?? (Ec.__zod_globalRegistry = Hv());
const Eo = globalThis.__zod_globalRegistry;
function Ed(e) {
  return e.checks && (e.checks = [...e.checks]), e;
}
// @__NO_SIDE_EFFECTS__
function Bv(e, t) {
  return new e(Ed({ type: "string", ...ft(t) }));
}
// @__NO_SIDE_EFFECTS__
function Uv(e, t) {
  return new e({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Vv(e, t) {
  return new e({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Xv(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Yv(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function qv(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Kv(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Jv(e, t) {
  return new e({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Qv(e, t) {
  return new e({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function tw(e, t) {
  return new e({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ew(e, t) {
  return new e({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function sw(e, t) {
  return new e({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function nw(e, t) {
  return new e({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ow(e, t) {
  return new e({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function iw(e, t) {
  return new e({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function rw(e, t) {
  return new e({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function aw(e, t) {
  return new e({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function lw(e, t) {
  return new e({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function cw(e, t) {
  return new e({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function hw(e, t) {
  return new e({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function uw(e, t) {
  return new e({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function dw(e, t) {
  return new e({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function fw(e, t) {
  return new e({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function pw(e, t) {
  return new e({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function gw(e, t) {
  return new e({
    type: "string",
    format: "date",
    check: "string_format",
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function mw(e, t) {
  return new e({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function bw(e, t) {
  return new e({
    type: "string",
    format: "duration",
    check: "string_format",
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function vw(e, t) {
  return new e(Ed({ type: "number", checks: [], ...ft(t) }));
}
// @__NO_SIDE_EFFECTS__
function ww(e, t) {
  return new e({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function yw(e, t) {
  return new e({
    type: "boolean",
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function xw(e, t) {
  return new e({
    type: "null",
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function kw(e) {
  return new e({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function $w(e, t) {
  return new e({
    type: "never",
    ...ft(t)
  });
}
// @__NO_SIDE_EFFECTS__
function _c(e, t) {
  return new dd({
    check: "less_than",
    ...ft(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Pr(e, t) {
  return new dd({
    check: "less_than",
    ...ft(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Tc(e, t) {
  return new fd({
    check: "greater_than",
    ...ft(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Lr(e, t) {
  return new fd({
    check: "greater_than",
    ...ft(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function zc(e, t) {
  return new mb({
    check: "multiple_of",
    ...ft(t),
    value: e
  });
}
// @__NO_SIDE_EFFECTS__
function _d(e, t) {
  return new vb({
    check: "max_length",
    ...ft(t),
    maximum: e
  });
}
// @__NO_SIDE_EFFECTS__
function Fi(e, t) {
  return new wb({
    check: "min_length",
    ...ft(t),
    minimum: e
  });
}
// @__NO_SIDE_EFFECTS__
function Td(e, t) {
  return new yb({
    check: "length_equals",
    ...ft(t),
    length: e
  });
}
// @__NO_SIDE_EFFECTS__
function Mw(e, t) {
  return new xb({
    check: "string_format",
    format: "regex",
    ...ft(t),
    pattern: e
  });
}
// @__NO_SIDE_EFFECTS__
function Sw(e) {
  return new kb({
    check: "string_format",
    format: "lowercase",
    ...ft(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ow(e) {
  return new $b({
    check: "string_format",
    format: "uppercase",
    ...ft(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ew(e, t) {
  return new Mb({
    check: "string_format",
    format: "includes",
    ...ft(t),
    includes: e
  });
}
// @__NO_SIDE_EFFECTS__
function _w(e, t) {
  return new Sb({
    check: "string_format",
    format: "starts_with",
    ...ft(t),
    prefix: e
  });
}
// @__NO_SIDE_EFFECTS__
function Tw(e, t) {
  return new Ob({
    check: "string_format",
    format: "ends_with",
    ...ft(t),
    suffix: e
  });
}
// @__NO_SIDE_EFFECTS__
function ro(e) {
  return new Eb({
    check: "overwrite",
    tx: e
  });
}
// @__NO_SIDE_EFFECTS__
function zw(e) {
  return /* @__PURE__ */ ro((t) => t.normalize(e));
}
// @__NO_SIDE_EFFECTS__
function Rw() {
  return /* @__PURE__ */ ro((e) => e.trim());
}
// @__NO_SIDE_EFFECTS__
function Cw() {
  return /* @__PURE__ */ ro((e) => e.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Aw() {
  return /* @__PURE__ */ ro((e) => e.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Iw() {
  return /* @__PURE__ */ ro((e) => Kg(e));
}
// @__NO_SIDE_EFFECTS__
function Pw(e, t, s) {
  return new e({
    type: "array",
    element: t,
    // get element() {
    //   return element;
    // },
    ...ft(s)
  });
}
// @__NO_SIDE_EFFECTS__
function Lw(e, t, s) {
  return new e({
    type: "custom",
    check: "custom",
    fn: t,
    ...ft(s)
  });
}
// @__NO_SIDE_EFFECTS__
function jw(e, t) {
  const s = /* @__PURE__ */ Nw((n) => (n.addIssue = (o) => {
    if (typeof o == "string")
      n.issues.push(jo(o, n.value, s._zod.def));
    else {
      const i = o;
      i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = s), i.continue ?? (i.continue = !s._zod.def.abort), n.issues.push(jo(i));
    }
  }, e(n.value, n)), t);
  return s;
}
// @__NO_SIDE_EFFECTS__
function Nw(e, t) {
  const s = new He({
    check: "custom",
    ...ft(t)
  });
  return s._zod.check = e, s;
}
function Ro(e, ...t) {
  for (const s of t)
    for (const n of Reflect.ownKeys(s))
      Object.prototype.propertyIsEnumerable.call(s, n) && Qs(e, n, s[n]);
  return e;
}
function zd(e) {
  let t = e?.target ?? "draft-2020-12";
  return t === "draft-4" && (t = "draft-04"), t === "draft-7" && (t = "draft-07"), {
    processors: e.processors ?? {},
    metadataRegistry: e?.metadata ?? Eo,
    target: t,
    unrepresentable: e?.unrepresentable ?? "throw",
    override: e?.override ?? (() => {
    }),
    io: e?.io ?? "output",
    counter: 0,
    seen: /* @__PURE__ */ new Map(),
    sharedDefsExtractedFor: void 0,
    sharedEmitDoneFor: void 0,
    cycles: e?.cycles ?? "ref",
    reused: e?.reused ?? "inline",
    intersections: [],
    deferred: [],
    external: e?.external ?? void 0
  };
}
function Bs(e, t, s, n, o) {
  const i = typeof t.unrepresentable == "function" ? t.unrepresentable({ zodSchema: e, path: n.path, message: o }) : t.unrepresentable;
  if (i === "any")
    return !1;
  if (i === void 0 || i === "throw")
    throw new Error(o);
  return Object.assign(s, i), !0;
}
function be(e, t, s = { path: [], schemaPath: [] }) {
  var n;
  const o = e._zod.def, i = t.seen.get(e);
  if (i)
    return i.count++, s.schemaPath.includes(e) && (i.cycle = s.path), i.schema;
  const r = { schema: {}, count: 1, cycle: void 0, path: s.path };
  t.seen.set(e, r), t.sharedDefsExtractedFor = void 0, t.sharedEmitDoneFor = void 0;
  const a = e._zod.toJSONSchema?.();
  if (a)
    r.schema = a;
  else {
    const h = {
      ...s,
      schemaPath: [...s.schemaPath, e],
      path: s.path
    };
    if (e._zod.processJSONSchema)
      e._zod.processJSONSchema(t, r.schema, h);
    else {
      const d = r.schema, f = t.processors[o.type];
      if (!f)
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${o.type}`);
      f(e, t, d, h);
    }
    const u = e._zod.parent;
    u && (r.ref || (r.ref = u), be(u, t, h), t.seen.get(u).isParent = !0);
  }
  const l = t.metadataRegistry.get(e);
  return l && Ro(r.schema, l), t.io === "input" && Ne(e) && (delete r.schema.examples, delete r.schema.default), t.io === "input" && "_prefault" in r.schema && ((n = r.schema).default ?? (n.default = r.schema._prefault)), delete r.schema._prefault, t.seen.get(e).schema;
}
function Rc(e) {
  return e.replace(/~/g, "~0").replace(/\//g, "~1");
}
function Rd(e, t) {
  const s = e.seen.get(t);
  if (!s)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  if (e.external && e.sharedDefsExtractedFor === e.external)
    return;
  const n = /* @__PURE__ */ new Map();
  for (const r of e.seen.entries()) {
    const a = e.metadataRegistry.get(r[0])?.id;
    if (a) {
      const l = n.get(a);
      if (l && l !== r[0])
        throw new Error(`Duplicate schema id "${a}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      n.set(a, r[0]);
    }
  }
  const o = (r) => {
    const a = e.target === "draft-2020-12" ? "$defs" : "definitions";
    if (e.external) {
      const u = e.external.registry.get(r[0])?.id, d = e.external.uri ?? ((p) => p);
      if (u)
        return { ref: d(u) };
      const f = r[1].defId ?? r[1].schema.id ?? `schema${e.counter++}`;
      return r[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${Rc(f)}` };
    }
    const l = "#", c = `${l}/${a}/`;
    if (r[1] === s && !r[1].schema.id)
      return { ref: l };
    const h = r[1].schema.id ?? `__schema${e.counter++}`;
    return { defId: h, ref: c + Rc(h) };
  }, i = (r) => {
    if (r[1].schema.$ref)
      return;
    const a = r[1], { ref: l, defId: c } = o(r);
    a.def = { ...a.schema }, c && (a.defId = c);
    const h = a.schema;
    for (const u in h)
      delete h[u];
    h.$ref = l;
  };
  if (e.cycles === "throw")
    for (const r of e.seen.entries()) {
      const a = r[1];
      if (a.cycle)
        throw new Error(`Cycle detected: #/${a.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
    }
  for (const r of e.seen.entries()) {
    const a = r[1];
    if (t === r[0]) {
      i(r);
      continue;
    }
    if (e.external) {
      const c = e.external.registry.get(r[0])?.id;
      if (t !== r[0] && c) {
        i(r);
        continue;
      }
    }
    if (e.metadataRegistry.get(r[0])?.id) {
      i(r);
      continue;
    }
    if (a.cycle) {
      i(r);
      continue;
    }
    a.count > 1 && e.reused === "ref" && i(r);
  }
  e.external && (e.sharedDefsExtractedFor = e.external);
}
function Cd(e) {
  const t = e.anyOf;
  if (!Array.isArray(t) || t.length === 0 || e.type !== void 0)
    return;
  const s = [];
  for (const n of t) {
    if (!n || typeof n != "object")
      return;
    Cd(n);
    const o = Object.keys(n);
    if (o.length !== 1 || o[0] !== "type")
      return;
    const i = n.type;
    for (const r of Array.isArray(i) ? i : [i]) {
      if (typeof r != "string")
        return;
      s.includes(r) || s.push(r);
    }
  }
  delete e.anyOf, e.type = s.length === 1 ? s[0] : s;
}
const Ad = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Cc = ["oneOf", "anyOf"];
function Ac(e) {
  const t = e.additionalProperties;
  return t === void 0 || t === !1 || typeof t != "object" || t === null ? null : Object.keys(t).length ? t : null;
}
function ma(e) {
  const t = [];
  for (const i of e) {
    if (typeof i != "object" || i.type !== "object")
      return null;
    for (const r in i)
      if (!Ad.has(r))
        return null;
    t.push(i);
  }
  const s = {}, n = /* @__PURE__ */ new Set();
  for (const i of t) {
    for (const r in i.properties) {
      if (Object.prototype.hasOwnProperty.call(s, r))
        continue;
      const a = [];
      for (const c of t) {
        const h = c.properties?.[r] ?? Ac(c);
        h != null && (a.some((u) => JSON.stringify(u) === JSON.stringify(h)) || a.push(h));
      }
      const l = a.length === 1 ? a[0] : ma(a) ?? { allOf: a };
      Qs(s, r, l);
    }
    for (const r of i.required ?? [])
      n.add(r);
  }
  const o = { type: "object", properties: s };
  if (n.size && (o.required = [...n]), t.every((i) => i.additionalProperties === !1))
    o.additionalProperties = !1;
  else {
    const i = [];
    for (const r of t) {
      const a = Ac(r);
      a && !i.some((l) => JSON.stringify(l) === JSON.stringify(a)) && i.push(a);
    }
    i.length === 1 ? o.additionalProperties = i[0] : i.length > 1 && (o.additionalProperties = { allOf: i });
  }
  return o;
}
function Ww(e) {
  const t = e.allOf;
  if (!Array.isArray(t) || t.length < 2)
    return;
  for (const o of Ad)
    if (o in e)
      return;
  const s = t.filter((o) => Cc.some((i) => Array.isArray(o[i])));
  let n = null;
  if (!s.length)
    n = ma(t);
  else {
    const o = s[0], i = Cc.find((l) => Array.isArray(o[l]));
    if (Object.keys(o).length !== 1)
      return;
    const r = t.filter((l) => l !== o), a = o[i].map((l) => ma([...r, l]));
    if (a.some((l) => !l))
      return;
    n = { [i]: a };
  }
  n && (delete e.allOf, Ro(e, n));
}
function Id(e, t) {
  const s = e.seen.get(t);
  if (!s)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const n = (a) => {
    const l = e.seen.get(a);
    if (l.ref === null)
      return;
    const c = l.def ?? l.schema, h = { ...c }, u = l.ref;
    if (l.ref = null, u) {
      n(u);
      const f = e.seen.get(u), p = f.schema;
      if (p.$ref && (e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0") ? (c.allOf = c.allOf ?? [], c.allOf.push(p)) : Ro(c, p), Ro(c, h), a._zod.parent === u)
        for (const b in c)
          b === "$ref" || b === "allOf" || b in h || delete c[b];
      if (p.$ref && f.def)
        for (const b in c)
          b === "$ref" || b === "allOf" || b in f.def && JSON.stringify(c[b]) === JSON.stringify(f.def[b]) && delete c[b];
    }
    const d = a._zod.parent;
    if (d && d !== u) {
      n(d);
      const f = e.seen.get(d);
      if (f?.schema.$ref && (c.$ref = f.schema.$ref, f.def))
        for (const p in c)
          p === "$ref" || p === "allOf" || p in f.def && JSON.stringify(c[p]) === JSON.stringify(f.def[p]) && delete c[p];
    }
    e.override({
      zodSchema: a,
      jsonSchema: c,
      path: l.path ?? []
    });
  };
  if (!e.external || e.sharedEmitDoneFor !== e.external) {
    for (const a of [...e.seen.entries()].reverse())
      n(a[0]);
    if (e.target !== "openapi-3.0")
      for (const a of e.seen.entries())
        Cd(a[1].def ?? a[1].schema);
    for (const a of e.deferred)
      a();
    if (e.intersections.length) {
      const a = /* @__PURE__ */ new Map();
      for (const l of e.seen.values())
        for (const c of [l.schema, l.def]) {
          const h = c?.allOf;
          if (!Array.isArray(h))
            continue;
          const u = a.get(h);
          u ? u.push(c) : a.set(h, [c]);
        }
      for (const l of e.intersections)
        for (const c of a.get(l) ?? [])
          Ww(c);
    }
  }
  const o = {};
  if (e.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : e.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : e.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : e.target, e.external?.uri) {
    const a = e.external.registry.get(t)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    o.$id = e.external.uri(a);
  }
  Ro(o, s.defId ? s.schema : s.def ?? s.schema);
  const i = e.metadataRegistry.get(t)?.id;
  i !== void 0 && o.id === i && delete o.id;
  const r = e.external?.defs ?? {};
  if (!e.external || e.sharedEmitDoneFor !== e.external)
    for (const a of e.seen.entries()) {
      const l = a[1];
      l.def && l.defId && (l.def.id === l.defId && delete l.def.id, Qs(r, l.defId, l.def));
    }
  e.external && (e.sharedEmitDoneFor = e.external), e.external || Object.keys(r).length > 0 && (e.target === "draft-2020-12" ? o.$defs = r : o.definitions = r);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...t["~standard"],
        jsonSchema: {
          input: Hi(t, "input", e.processors),
          output: Hi(t, "output", e.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function Ne(e, t) {
  const s = t ?? { seen: /* @__PURE__ */ new Set() };
  if (s.seen.has(e))
    return !1;
  s.seen.add(e);
  const n = e._zod.def;
  if (n.type === "transform")
    return !0;
  if (n.type === "array")
    return Ne(n.element, s);
  if (n.type === "set")
    return Ne(n.valueType, s);
  if (n.type === "lazy")
    return Ne(n.getter(), s);
  if (n.type === "promise" || n.type === "optional" || n.type === "nonoptional" || n.type === "nullable" || n.type === "readonly" || n.type === "default" || n.type === "prefault" || n.type === "catch")
    return Ne(n.innerType, s);
  if (n.type === "intersection")
    return Ne(n.left, s) || Ne(n.right, s);
  if (n.type === "record" || n.type === "map")
    return Ne(n.keyType, s) || Ne(n.valueType, s);
  if (n.type === "pipe")
    return e._zod.traits.has("$ZodCodec") ? !0 : Ne(n.in, s) || Ne(n.out, s);
  if (n.type === "object") {
    for (const o in n.shape)
      if (Ne(n.shape[o], s))
        return !0;
    return !1;
  }
  if (n.type === "union") {
    for (const o of n.options)
      if (Ne(o, s))
        return !0;
    return !1;
  }
  if (n.type === "tuple") {
    for (const o of n.items)
      if (Ne(o, s))
        return !0;
    return !!(n.rest && Ne(n.rest, s));
  }
  return !1;
}
const Zw = (e, t = {}) => (s) => {
  const n = zd({ ...s, processors: t });
  return be(e, n), Rd(n, e), Id(n, e);
}, Hi = (e, t, s = {}) => (n) => {
  const { libraryOptions: o, target: i } = n ?? {}, r = zd({ ...o ?? {}, target: i, io: t, processors: s });
  return be(e, r), Rd(r, e), Id(r, e);
}, Kn = (e, t, s) => {
  (e[t] === void 0 || s > e[t]) && (e[t] = s);
}, Jn = (e, t, s) => {
  (e[t] === void 0 || s < e[t]) && (e[t] = s);
}, Ic = (e, t) => {
  Kn(e, "minimum", t), Jn(e, "maximum", t);
}, Pd = (e, t) => {
  e.multipleOf ?? (e.multipleOf = []), e.multipleOf.includes(t) || e.multipleOf.push(t);
}, Ld = (e, t) => {
  e.patterns ?? (e.patterns = /* @__PURE__ */ new Set()), e.patterns.add(t);
}, jd = (e, t) => {
  e.mime = e.mime ? e.mime.filter((s) => t.includes(s)) : [...t];
}, Nd = (e, t) => {
  e.format = t, t.includes("int") && (e.isInt = !0);
}, Pc = (e, t) => Kn(e, "minimum", t.minimum), Lc = (e, t) => Jn(e, "maximum", t.maximum), jc = (e) => (t, s) => {
  Nd(t, s.format);
  const [n, o] = e[s.format];
  Kn(t, "minimum", n), Jn(t, "maximum", o);
}, Gw = {
  greater_than: (e, t) => Kn(e, t.inclusive ? "minimum" : "exclusiveMinimum", t.value),
  less_than: (e, t) => Jn(e, t.inclusive ? "maximum" : "exclusiveMaximum", t.value),
  multiple_of: (e, t) => Pd(e, t.value),
  number_format: jc(id),
  bigint_format: jc(em),
  min_length: Pc,
  max_length: Lc,
  length_equals: (e, t) => Ic(e, t.length),
  min_size: Pc,
  max_size: Lc,
  size_equals: (e, t) => Ic(e, t.size),
  string_format: (e, t) => {
    Nd(e, t.format), t.pattern && Ld(e, t.pattern), (t.format === "base64" || t.format === "base64url") && (e.contentEncoding = t.format), (t.local || t.precision === -1) && (e.laxFormat = !0);
  },
  mime_type: (e, t) => jd(e, t.mime)
};
function os(e) {
  const t = {}, s = e._zod.def, n = e._zod.traits.has("$ZodCheck") ? [e, ...s.checks ?? []] : s.checks ?? [];
  for (const i of n)
    Gw[i._zod.def.check]?.(t, i._zod.def);
  const o = e._zod.bag;
  o.minimum !== void 0 && Kn(t, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && Kn(t, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && Jn(t, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && Jn(t, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && Pd(t, o.multipleOf), o.format !== void 0 && (t.format ?? (t.format = o.format), o.format.includes("int") && (t.isInt = !0)), o.mime && jd(t, o.mime);
  for (const i of o.patterns ?? [])
    Ld(t, i);
  return t;
}
const Dw = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, Fw = /* @__PURE__ */ new Map([
  [yd, sb],
  [xl, nb]
]), Wd = (e) => Fw.get(e) ?? e, Hw = (e, t, s, n) => {
  const o = s;
  o.type = "string";
  const { minimum: i, maximum: r, format: a, patterns: l, contentEncoding: c, laxFormat: h } = os(e);
  if (typeof i == "number" && (o.minLength = i), typeof r == "number" && (o.maxLength = r), a && (o.format = Dw[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), c && (o.contentEncoding = c), l && l.size > 0) {
    const u = [...l].map(Wd);
    u.length === 1 ? o.pattern = u[0].source : u.length > 1 && (o.allOf = [
      ...u.map((d) => ({
        ...t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, Bw = (e, t, s, n) => {
  const o = s, { minimum: i, maximum: r, multipleOf: a, exclusiveMaximum: l, exclusiveMinimum: c, isInt: h } = os(e);
  o.type = h ? "integer" : "number";
  const u = typeof c == "number" && c >= (i ?? Number.NEGATIVE_INFINITY), d = typeof l == "number" && l <= (r ?? Number.POSITIVE_INFINITY), f = t.target === "draft-04" || t.target === "openapi-3.0";
  if (u ? f ? (o.minimum = c, o.exclusiveMinimum = !0) : o.exclusiveMinimum = c : typeof i == "number" && (o.minimum = i), d ? f ? (o.maximum = l, o.exclusiveMaximum = !0) : o.exclusiveMaximum = l : typeof r == "number" && (o.maximum = r), a) {
    const p = /* @__PURE__ */ new Set();
    for (const m of a)
      Number.isFinite(m) && m !== 0 ? p.add(Math.abs(m)) : Bs(e, t, o, n, `A multipleOf divisor of ${m} cannot be represented in JSON Schema`);
    const [g, ...b] = p;
    g !== void 0 && (o.multipleOf = g), b.length && (o.allOf = [...o.allOf ?? [], ...b.map((m) => ({ multipleOf: m }))]);
  }
}, Uw = (e, t, s, n) => {
  s.type = "boolean";
}, Vw = (e, t, s, n) => {
  t.target === "openapi-3.0" ? (s.type = "string", s.nullable = !0, s.enum = [null]) : s.type = "null";
}, Xw = (e, t, s, n) => {
  s.not = {};
}, Yw = (e, t, s, n) => {
}, qw = (e, t, s, n) => {
  const o = e._zod.def, i = ha(o.entries);
  if (i.length === 0) {
    s.not = {};
    return;
  }
  i.every((r) => typeof r == "number") && (s.type = "number"), i.every((r) => typeof r == "string") && (s.type = "string"), s.enum = i;
}, Kw = (e, t, s, n) => {
  const o = e._zod.def;
  if (o.values.length === 0) {
    s.not = {};
    return;
  }
  const i = [];
  for (const r of o.values)
    if (r === void 0) {
      if (Bs(e, t, s, n, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof r == "bigint") {
      if (Bs(e, t, s, n, "BigInt literals cannot be represented in JSON Schema"))
        return;
      i.push(Number(r));
    } else
      i.push(r);
  if (i.length !== 0) if (i.length === 1) {
    const r = i[0];
    s.type = r === null ? "null" : typeof r, t.target === "draft-04" || t.target === "openapi-3.0" ? s.enum = [r] : s.const = r;
  } else
    i.every((r) => typeof r == "number") && (s.type = "number"), i.every((r) => typeof r == "string") && (s.type = "string"), i.every((r) => typeof r == "boolean") && (s.type = "boolean"), i.every((r) => r === null) && (s.type = "null"), s.enum = i;
}, Jw = (e, t, s, n) => {
  Bs(e, t, s, n, "Custom types cannot be represented in JSON Schema");
}, Qw = (e, t, s, n) => {
  Bs(e, t, s, n, "Transforms cannot be represented in JSON Schema");
}, ty = (e, t, s, n) => {
  const o = s, i = e._zod.def, { minimum: r, maximum: a } = os(e);
  typeof r == "number" && (o.minItems = r), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = be(i.element, t, {
    ...n,
    path: [...n.path, "items"]
  });
};
function Bi(e) {
  const t = e._zod.def;
  return t.type === "pipe" && t.in._zod.traits.has("$ZodTransform") ? Bi(t.out) : t.type === "catch" ? Bi(t.innerType) : e._zod.optin;
}
const ey = (e, t, s, n) => {
  const o = s, i = e._zod.def, r = i.shape;
  if (Object.getOwnPropertySymbols(r).length && Bs(e, t, o, n, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const c in r)
    Qs(o.properties, c, be(r[c], t, {
      ...n,
      path: [...n.path, "properties", c]
    }));
  const l = [];
  for (const c of Object.keys(r)) {
    const h = i.shape[c];
    (t.io === "input" ? Bi(h) === void 0 : h._zod.optout === void 0) && l.push(c);
  }
  l.length > 0 && (o.required = l), i.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : i.catchall ? i.catchall && (o.additionalProperties = be(i.catchall, t, {
    ...n,
    path: [...n.path, "additionalProperties"]
  })) : t.io === "output" && (o.additionalProperties = !1);
}, sy = (e, t, s, n) => {
  const o = e._zod.def, i = o.inclusive === !1, r = o.options.map((a, l) => be(a, t, {
    ...n,
    path: [...n.path, i ? "oneOf" : "anyOf", l]
  }));
  i ? s.oneOf = r : s.anyOf = r;
}, ny = (e, t, s, n) => {
  const o = e._zod.def, i = be(o.left, t, {
    ...n,
    path: [...n.path, "allOf", 0]
  }), r = be(o.right, t, {
    ...n,
    path: [...n.path, "allOf", 1]
  }), a = (c) => "allOf" in c && Object.keys(c).length === 1, l = [
    ...a(i) ? i.allOf : [i],
    ...a(r) ? r.allOf : [r]
  ];
  s.allOf = l, t.intersections.push(l);
};
function ba(e, t, s) {
  if (t.$ref) {
    if (s.has(t))
      return t;
    s.add(t);
    const p = e.get(t)?.def;
    if (!p)
      return t;
    const g = ba(e, p, s);
    return g === p ? t : g;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const g = t[p];
    if (!Array.isArray(g))
      continue;
    const b = g.map((m) => ba(e, m, s));
    b.some((m, x) => m !== g[x]) && (t = { ...t, [p]: b });
  }
  const n = Array.isArray(t.type) ? t.type : [t.type], o = !n.includes("string") && n.some((p) => p === "number" || p === "integer"), i = t.enum ?? (t.const !== void 0 ? [t.const] : void 0);
  if (!o && !i?.some((p) => typeof p == "number"))
    return t;
  const { minimum: r, maximum: a, exclusiveMinimum: l, exclusiveMaximum: c, multipleOf: h, format: u, id: d, ...f } = t;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", i || (f.pattern = (n.includes("number") ? vl : ub).source)), f;
}
const va = /* @__PURE__ */ new WeakMap();
function oy(e) {
  const t = /* @__PURE__ */ new Map();
  for (const n of e.seen.values())
    n.def && !t.has(n.schema) && t.set(n.schema, n);
  const s = /* @__PURE__ */ new Map();
  for (const n of va.get(e) ?? []) {
    const o = e.seen.get(n), i = (o?.def ?? o?.schema)?.propertyNames;
    if (!i || i === !0 || s.has(i))
      continue;
    const r = ba(t, i, /* @__PURE__ */ new Set());
    r !== i && s.set(i, r);
  }
  if (s.size)
    for (const n of e.seen.values())
      for (const o of [n.schema, n.def]) {
        const i = o && s.get(o.propertyNames);
        i && (o.propertyNames = i);
      }
}
const iy = (e, t, s, n) => {
  const o = s, i = e._zod.def;
  o.type = "object";
  const r = i.keyType, a = os(r).patterns;
  if (i.mode === "loose" && a && a.size > 0) {
    const h = be(i.valueType, t, {
      ...n,
      path: [...n.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const u of a)
      Qs(o.patternProperties, Wd(u).source, h);
  } else {
    if (t.target === "draft-07" || t.target === "draft-2020-12") {
      o.propertyNames = be(i.keyType, t, {
        ...n,
        path: [...n.path, "propertyNames"]
      });
      let h = va.get(t);
      h || (h = [], va.set(t, h), t.deferred.push(() => oy(t))), h.push(e);
    }
    o.additionalProperties = be(i.valueType, t, {
      ...n,
      path: [...n.path, "additionalProperties"]
    });
  }
  const l = r._zod.values, c = t.io === "input" && Bi(i.valueType) !== void 0;
  if (l && !i.partial && !c) {
    const h = [...l].filter((u) => typeof u == "string" || typeof u == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, ry = (e, t, s, n) => {
  const o = e._zod.def, i = be(o.innerType, t, n), r = t.seen.get(e);
  t.target === "openapi-3.0" ? (r.ref = o.innerType, s.nullable = !0) : s.anyOf = [i, { type: "null" }];
}, ay = (e, t, s, n) => {
  const o = e._zod.def;
  be(o.innerType, t, n);
  const i = t.seen.get(e);
  i.ref = o.innerType;
}, kl = /* @__PURE__ */ Symbol();
function Zd(e, t, s, n, o) {
  let i = !1;
  const r = JSON.stringify(e, (a, l) => typeof l != "bigint" ? l : (i = !0, null));
  return i ? (Bs(t, s, n, o, "BigInt defaults cannot be represented in JSON Schema"), kl) : JSON.parse(r);
}
const ly = (e, t, s, n) => {
  const o = e._zod.def;
  be(o.innerType, t, n);
  const i = t.seen.get(e);
  i.ref = o.innerType;
  const r = Zd(o.defaultValue, e, t, s, n);
  r !== kl && (s.default = r);
}, cy = (e, t, s, n) => {
  const o = e._zod.def;
  be(o.innerType, t, n);
  const i = t.seen.get(e);
  if (i.ref = o.innerType, t.io !== "input")
    return;
  const r = Zd(o.defaultValue, e, t, s, n);
  r !== kl && (s._prefault = r);
}, hy = (e, t, s, n) => {
  const o = e._zod.def;
  be(o.innerType, t, n);
  const i = t.seen.get(e);
  i.ref = o.innerType;
  let r;
  try {
    r = o.catchValue(void 0);
  } catch {
    Bs(e, t, s, n, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  s.default = r;
}, uy = (e, t, s, n) => {
  const o = e._zod.def, i = o.in._zod.traits.has("$ZodTransform"), r = t.io === "input" ? i ? o.out : o.in : o.out;
  be(r, t, n);
  const a = t.seen.get(e);
  a.ref = r;
}, dy = (e, t, s, n) => {
  const o = e._zod.def;
  be(o.innerType, t, n);
  const i = t.seen.get(e);
  i.ref = o.innerType, s.readOnly = !0;
}, Gd = (e, t, s, n) => {
  const o = e._zod.def;
  be(o.innerType, t, n);
  const i = t.seen.get(e);
  i.ref = o.innerType;
}, Nc = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function ai(e, t, s) {
  Object.defineProperty(e, t, {
    configurable: !0,
    enumerable: !1,
    get() {
      const n = s(this);
      return Object.defineProperty(this, t, { value: n, configurable: !0, writable: !0 }), n;
    },
    set(n) {
      Object.defineProperty(this, t, { value: n, configurable: !0, writable: !0 });
    }
  });
}
const fy = (e, t) => {
  $m.init(e, t), e.name = "ZodError";
  const s = Object.getPrototypeOf(e);
  Nc.has(s) || (Nc.add(s), ai(s, "format", (n) => (o) => Om(n, o)), ai(s, "flatten", (n) => (o) => Sm(n, o)), ai(s, "addIssue", (n) => (o) => {
    n.issues.push(o), n.message = JSON.stringify(n.issues, ua, 2);
  }), ai(s, "addIssues", (n) => (o) => {
    n.issues.push(...o), n.message = JSON.stringify(n.issues, ua, 2);
  }), Object.defineProperty(s, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, ts = /* @__PURE__ */ G("ZodError", fy, void 0, {
  Parent: Error
}), py = /* @__PURE__ */ pl(ts), gy = /* @__PURE__ */ gl(ts), my = /* @__PURE__ */ ml(ts), by = /* @__PURE__ */ bl(ts), vy = /* @__PURE__ */ Cm(ts), wy = /* @__PURE__ */ Am(ts), yy = /* @__PURE__ */ Im(ts), xy = /* @__PURE__ */ Pm(ts), ky = /* @__PURE__ */ Lm(ts), $y = /* @__PURE__ */ jm(ts), My = /* @__PURE__ */ Nm(ts), Sy = /* @__PURE__ */ Wm(ts);
function Oy() {
  ls.localeError || ws(Dv());
}
function yr() {
  ls.memoizer || ws({ memoizer: Wv() });
}
const ne = /* @__PURE__ */ G("ZodType", (e, t) => (Oy(), ee.init(e, t), e.def = t, e.type = t.type, e), {
  check(...e) {
    const t = this.def;
    return this.clone(Ue(t, {
      checks: [
        ...t.checks ?? [],
        ...e.map((s) => typeof s == "function" ? { _zod: { check: s, def: { check: "custom" }, onattach: [] } } : s)
      ]
    }), { parent: !0 });
  },
  with(...e) {
    return this.check(...e);
  },
  clone(e, t) {
    return tn(this, e, t);
  },
  brand() {
    return this;
  },
  register(e, t) {
    return e.add(this, t), this;
  },
  refine(e, t) {
    return this.check(x0(e, t));
  },
  superRefine(e, t) {
    return this.check(k0(e, t));
  },
  overwrite(e) {
    return this.check(/* @__PURE__ */ ro(e));
  },
  optional() {
    return Dc(this);
  },
  exactOptional() {
    return l0(this);
  },
  nullable() {
    return Fc(this);
  },
  nullish() {
    return Dc(Fc(this));
  },
  nonoptional(e) {
    return p0(this, e);
  },
  array() {
    return yt(this);
  },
  or(e) {
    return Ko([this, e]);
  },
  and(e) {
    return o0(this, e);
  },
  transform(e) {
    return Hc(this, a0(e));
  },
  default(e) {
    return u0(this, e);
  },
  prefault(e) {
    return f0(this, e);
  },
  catch(e) {
    return m0(this, e);
  },
  pipe(e) {
    return Hc(this, e);
  },
  readonly() {
    return w0(this);
  },
  describe(e) {
    const t = this.clone();
    return Eo.add(t, { description: e }), t;
  },
  meta(...e) {
    if (e.length === 0)
      return Eo.get(this);
    const t = this.clone();
    return Eo.add(t, e[0]), t;
  },
  isOptional() {
    return this.safeParse(void 0).success;
  },
  isNullable() {
    return this.safeParse(null).success;
  },
  apply(e, ...t) {
    return t.length === 0 ? e(this) : e(this, ...t);
  },
  // Overrides core's `~standard` to add `jsonSchema`. Must stay a prototype entry: redefining it per instance demotes instances to dictionary mode.
  get "~standard"() {
    return ad(this, "~standard", {
      ...gd(this),
      jsonSchema: {
        input: Hi(this, "input"),
        output: Hi(this, "output")
      }
    });
  },
  set "~standard"(e) {
    Hs(this, "~standard", e);
  },
  parse: function e(t, s) {
    return py(this, t, s, { callee: e });
  },
  parseAsync: async function e(t, s) {
    return await gy(this, t, s, { callee: e });
  },
  safeParse(e, t) {
    return my(this, e, t);
  },
  async safeParseAsync(e, t) {
    return by(this, e, t);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(e) {
    Hs(this, "spa", e);
  },
  validate(e, t) {
    return Tm(this, e, t);
  },
  validateAsync(e, t) {
    return Rm(this, e, t);
  },
  encode: function e(t, s) {
    return vy(this, t, s, { callee: e });
  },
  decode: function e(t, s) {
    return wy(this, t, s, { callee: e });
  },
  encodeAsync: async function e(t, s) {
    return await yy(this, t, s, { callee: e });
  },
  decodeAsync: async function e(t, s) {
    return await xy(this, t, s, { callee: e });
  },
  safeEncode(e, t) {
    return ky(this, e, t);
  },
  safeDecode(e, t) {
    return $y(this, e, t);
  },
  async safeEncodeAsync(e, t) {
    return My(this, e, t);
  },
  async safeDecodeAsync(e, t) {
    return Sy(this, e, t);
  },
  toJSONSchema(e) {
    return Zw(this, {})(e);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return Eo.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), Dd = /* @__PURE__ */ G(
  "_ZodString",
  (e, t) => {
    yl.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => Hw(e, s, n);
  },
  /* @__PURE__ */ ld({
    format: (e) => os(e).format ?? null,
    minLength: (e) => os(e).minimum ?? null,
    maxLength: (e) => os(e).maximum ?? null
  }, {
    regex(...e) {
      return this.check(/* @__PURE__ */ Mw(...e));
    },
    includes(...e) {
      return this.check(/* @__PURE__ */ Ew(...e));
    },
    startsWith(...e) {
      return this.check(/* @__PURE__ */ _w(...e));
    },
    endsWith(...e) {
      return this.check(/* @__PURE__ */ Tw(...e));
    },
    min(...e) {
      return this.check(/* @__PURE__ */ Fi(...e));
    },
    max(...e) {
      return this.check(/* @__PURE__ */ _d(...e));
    },
    length(...e) {
      return this.check(/* @__PURE__ */ Td(...e));
    },
    nonempty(...e) {
      return this.check(/* @__PURE__ */ Fi(1, ...e));
    },
    lowercase(e) {
      return this.check(/* @__PURE__ */ Sw(e));
    },
    uppercase(e) {
      return this.check(/* @__PURE__ */ Ow(e));
    },
    trim() {
      return this.check(/* @__PURE__ */ Rw());
    },
    normalize(...e) {
      return this.check(/* @__PURE__ */ zw(...e));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Cw());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ Aw());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Iw());
    }
  })
), Ey = /* @__PURE__ */ G("ZodString", (e, t) => {
  yl.init(e, t), Dd.init(e, t);
}, {
  email(e) {
    return this.check(/* @__PURE__ */ Uv(Cy, e));
  },
  url(e) {
    return this.check(/* @__PURE__ */ Jv(Iy, e));
  },
  jwt(e) {
    return this.check(/* @__PURE__ */ fw(Yy, e));
  },
  emoji(e) {
    return this.check(/* @__PURE__ */ Qv(Py, e));
  },
  guid(e) {
    return this.check(/* @__PURE__ */ Vv(Ay, e));
  },
  uuid(e) {
    return this.check(/* @__PURE__ */ Xv(li, e));
  },
  uuidv4(e) {
    return this.check(/* @__PURE__ */ Yv(li, e));
  },
  uuidv6(e) {
    return this.check(/* @__PURE__ */ qv(li, e));
  },
  uuidv7(e) {
    return this.check(/* @__PURE__ */ Kv(li, e));
  },
  nanoid(e) {
    return this.check(/* @__PURE__ */ tw(Ly, e));
  },
  cuid(e) {
    return this.check(/* @__PURE__ */ ew(jy, e));
  },
  cuid2(e) {
    return this.check(/* @__PURE__ */ sw(Ny, e));
  },
  ulid(e) {
    return this.check(/* @__PURE__ */ nw(Wy, e));
  },
  base64(e) {
    return this.check(/* @__PURE__ */ hw(Uy, e));
  },
  base64url(e) {
    return this.check(/* @__PURE__ */ uw(Vy, e));
  },
  xid(e) {
    return this.check(/* @__PURE__ */ ow(Zy, e));
  },
  ksuid(e) {
    return this.check(/* @__PURE__ */ iw(Gy, e));
  },
  ipv4(e) {
    return this.check(/* @__PURE__ */ rw(Dy, e));
  },
  ipv6(e) {
    return this.check(/* @__PURE__ */ aw(Fy, e));
  },
  cidrv4(e) {
    return this.check(/* @__PURE__ */ lw(Hy, e));
  },
  cidrv6(e) {
    return this.check(/* @__PURE__ */ cw(By, e));
  },
  e164(e) {
    return this.check(/* @__PURE__ */ dw(Xy, e));
  },
  datetime(e) {
    return this.check(/* @__PURE__ */ pw(_y, e));
  },
  date(e) {
    return this.check(/* @__PURE__ */ gw(Ty, e));
  },
  time(e) {
    return this.check(/* @__PURE__ */ mw(zy, e));
  },
  duration(e) {
    return this.check(/* @__PURE__ */ bw(Ry, e));
  }
});
function Kt(e) {
  return /* @__PURE__ */ Bv(Ey, e);
}
const re = /* @__PURE__ */ G("ZodStringFormat", (e, t) => {
  se.init(e, t), Dd.init(e, t);
}), _y = /* @__PURE__ */ G("ZodISODateTime", (e, t) => {
  Vb.init(e, t), re.init(e, t);
}), Ty = /* @__PURE__ */ G("ZodISODate", (e, t) => {
  Xb.init(e, t), re.init(e, t);
}), zy = /* @__PURE__ */ G("ZodISOTime", (e, t) => {
  Yb.init(e, t), re.init(e, t);
}), Ry = /* @__PURE__ */ G("ZodISODuration", (e, t) => {
  qb.init(e, t), re.init(e, t);
}), Cy = /* @__PURE__ */ G("ZodEmail", (e, t) => {
  Ab.init(e, t), re.init(e, t);
}), Ay = /* @__PURE__ */ G("ZodGUID", (e, t) => {
  Rb.init(e, t), re.init(e, t);
}), li = /* @__PURE__ */ G("ZodUUID", (e, t) => {
  Cb.init(e, t), re.init(e, t);
}), Iy = /* @__PURE__ */ G("ZodURL", (e, t) => {
  Wb.init(e, t), re.init(e, t);
}), Py = /* @__PURE__ */ G("ZodEmoji", (e, t) => {
  Zb.init(e, t), re.init(e, t);
}), Ly = /* @__PURE__ */ G("ZodNanoID", (e, t) => {
  Gb.init(e, t), re.init(e, t);
}), jy = /* @__PURE__ */ G("ZodCUID", (e, t) => {
  Db.init(e, t), re.init(e, t);
}), Ny = /* @__PURE__ */ G("ZodCUID2", (e, t) => {
  Fb.init(e, t), re.init(e, t);
}), Wy = /* @__PURE__ */ G("ZodULID", (e, t) => {
  Hb.init(e, t), re.init(e, t);
}), Zy = /* @__PURE__ */ G("ZodXID", (e, t) => {
  Bb.init(e, t), re.init(e, t);
}), Gy = /* @__PURE__ */ G("ZodKSUID", (e, t) => {
  Ub.init(e, t), re.init(e, t);
}), Dy = /* @__PURE__ */ G("ZodIPv4", (e, t) => {
  Kb.init(e, t), re.init(e, t);
}), Fy = /* @__PURE__ */ G("ZodIPv6", (e, t) => {
  Qb.init(e, t), re.init(e, t);
}), Hy = /* @__PURE__ */ G("ZodCIDRv4", (e, t) => {
  tv.init(e, t), re.init(e, t);
}), By = /* @__PURE__ */ G("ZodCIDRv6", (e, t) => {
  sv.init(e, t), re.init(e, t);
}), Uy = /* @__PURE__ */ G("ZodBase64", (e, t) => {
  nv.init(e, t), re.init(e, t);
}), Vy = /* @__PURE__ */ G("ZodBase64URL", (e, t) => {
  iv.init(e, t), re.init(e, t);
}), Xy = /* @__PURE__ */ G("ZodE164", (e, t) => {
  rv.init(e, t), re.init(e, t);
}), Yy = /* @__PURE__ */ G("ZodJWT", (e, t) => {
  lv.init(e, t), re.init(e, t);
}), Fd = /* @__PURE__ */ G(
  "ZodNumber",
  (e, t) => {
    xd.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => Bw(e, s, n, o), e.isFinite = !0;
  },
  /* @__PURE__ */ ld({
    minValue: (e) => {
      const { minimum: t, exclusiveMinimum: s } = os(e);
      return Math.max(t ?? Number.NEGATIVE_INFINITY, s ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (e) => {
      const { maximum: t, exclusiveMaximum: s } = os(e);
      return Math.min(t ?? Number.POSITIVE_INFINITY, s ?? Number.POSITIVE_INFINITY);
    },
    isInt: (e) => {
      const { isInt: t, multipleOf: s } = os(e);
      return !!t || !!s?.some(Number.isSafeInteger);
    },
    format: (e) => os(e).format ?? null
  }, {
    gt(e, t) {
      return this.check(/* @__PURE__ */ Tc(e, t));
    },
    gte(e, t) {
      return this.check(/* @__PURE__ */ Lr(e, t));
    },
    min(e, t) {
      return this.check(/* @__PURE__ */ Lr(e, t));
    },
    lt(e, t) {
      return this.check(/* @__PURE__ */ _c(e, t));
    },
    lte(e, t) {
      return this.check(/* @__PURE__ */ Pr(e, t));
    },
    max(e, t) {
      return this.check(/* @__PURE__ */ Pr(e, t));
    },
    int(e) {
      return this.check(Wc(e));
    },
    safe(e) {
      return this.check(Wc(e));
    },
    positive(e) {
      return this.check(/* @__PURE__ */ Tc(0, e));
    },
    nonnegative(e) {
      return this.check(/* @__PURE__ */ Lr(0, e));
    },
    negative(e) {
      return this.check(/* @__PURE__ */ _c(0, e));
    },
    nonpositive(e) {
      return this.check(/* @__PURE__ */ Pr(0, e));
    },
    multipleOf(e, t) {
      return this.check(/* @__PURE__ */ zc(e, t));
    },
    step(e, t) {
      return this.check(/* @__PURE__ */ zc(e, t));
    },
    finite() {
      return this;
    }
  })
);
function Ss(e) {
  return /* @__PURE__ */ vw(Fd, e);
}
const qy = /* @__PURE__ */ G("ZodNumberFormat", (e, t) => {
  cv.init(e, t), Fd.init(e, t);
});
function Wc(e) {
  return /* @__PURE__ */ ww(qy, e);
}
const Ky = /* @__PURE__ */ G("ZodBoolean", (e, t) => {
  hv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => Uw(e, s, n);
});
function Se(e) {
  return /* @__PURE__ */ yw(Ky, e);
}
const Jy = /* @__PURE__ */ G("ZodNull", (e, t) => {
  uv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => Vw(e, s, n);
});
function Hd(e) {
  return /* @__PURE__ */ xw(Jy, e);
}
const Qy = /* @__PURE__ */ G("ZodUnknown", (e, t) => {
  dv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => Yw();
});
function Qn() {
  return /* @__PURE__ */ kw(Qy);
}
const t0 = /* @__PURE__ */ G("ZodNever", (e, t) => {
  fv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => Xw(e, s, n);
});
function Bd(e) {
  return /* @__PURE__ */ $w(t0, e);
}
const e0 = /* @__PURE__ */ G("ZodArray", (e, t) => {
  yr(), mv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => ty(e, s, n, o), e.element = t.element;
}, {
  min(e, t) {
    return this.check(/* @__PURE__ */ Fi(e, t));
  },
  nonempty(e) {
    return this.check(/* @__PURE__ */ Fi(1, e));
  },
  max(e, t) {
    return this.check(/* @__PURE__ */ _d(e, t));
  },
  length(e, t) {
    return this.check(/* @__PURE__ */ Td(e, t));
  },
  unwrap() {
    return this.element;
  }
});
function yt(e, t) {
  return /* @__PURE__ */ Pw(e0, e, t);
}
const Ud = /* @__PURE__ */ G("ZodObject", (e, t) => {
  yr(), wv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => ey(e, s, n, o), gm(e, "shape", (s) => s._zod.def.shape, !1);
}, {
  keyof() {
    return Le(Object.keys(this._zod.def.shape));
  },
  catchall(e) {
    return this.clone(Ue(this._zod.def, { catchall: e }));
  },
  passthrough() {
    return this.clone(Ue(this._zod.def, { catchall: Qn() }));
  },
  loose() {
    return this.clone(Ue(this._zod.def, { catchall: Qn() }));
  },
  strict() {
    return this.clone(Ue(this._zod.def, { catchall: Bd() }));
  },
  strip() {
    return this.clone(Ue(this._zod.def, { catchall: void 0 }));
  },
  extend(e) {
    return om(this, e);
  },
  safeExtend(e) {
    return im(this, e);
  },
  merge(e) {
    return rm(this, e);
  },
  pick(e) {
    return sm(this, e);
  },
  omit(e) {
    return nm(this, e);
  },
  partial(...e) {
    return hc(Vd, this, e[0]);
  },
  exactPartial(...e) {
    return hc(Xd, this, e[0], "exactPartial");
  },
  required(...e) {
    return am(Yd, this, e[0]);
  }
});
function jt(e, t) {
  return new Ud({
    type: "object",
    shape: e,
    catchall: Bd(),
    ...ft(t)
  });
}
function Zc(e, t) {
  return new Ud({
    type: "object",
    shape: e,
    catchall: Qn(),
    ...ft(t)
  });
}
const s0 = /* @__PURE__ */ G("ZodUnion", (e, t) => {
  yv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => sy(e, s, n, o), e.options = t.options;
});
function Ko(e, t) {
  return new s0({
    type: "union",
    options: e,
    ...ft(t)
  });
}
const n0 = /* @__PURE__ */ G("ZodIntersection", (e, t) => {
  xv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => ny(e, s, n, o);
});
function o0(e, t) {
  return new n0({
    type: "intersection",
    left: e,
    right: t
  });
}
const Gc = /* @__PURE__ */ G("ZodRecord", (e, t) => {
  yr(), kv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => iy(e, s, n, o), e.keyType = t.keyType, e.valueType = t.valueType;
});
function Us(e, t, s) {
  return !t || !t._zod ? new Gc({
    type: "record",
    keyType: Kt(),
    valueType: e,
    ...ft(t)
  }) : new Gc({
    type: "record",
    keyType: e,
    valueType: t,
    ...ft(s)
  });
}
const wa = /* @__PURE__ */ G("ZodEnum", (e, t) => {
  $v.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (n, o, i) => qw(e, n, o), e.enum = t.entries, e.options = [...e._zod.values];
  const s = new Set(Object.keys(t.entries));
  e.extract = (n, o) => {
    const i = {};
    for (const r of n)
      if (s.has(r))
        i[r] = t.entries[r];
      else
        throw new Error(`Key ${r} not found in enum`);
    return new wa({
      ...t,
      checks: [],
      ...ft(o),
      entries: i
    });
  }, e.exclude = (n, o) => {
    const i = { ...t.entries };
    for (const r of n)
      if (s.has(r))
        delete i[r];
      else
        throw new Error(`Key ${r} not found in enum`);
    return new wa({
      ...t,
      checks: [],
      ...ft(o),
      entries: i
    });
  };
});
function Le(e, t) {
  const s = Array.isArray(e) ? Object.fromEntries(e.map((n) => [n, n])) : e;
  return new wa({
    type: "enum",
    entries: s,
    ...ft(t)
  });
}
const i0 = /* @__PURE__ */ G("ZodLiteral", (e, t) => {
  Mv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => Kw(e, s, n, o), e.values = new Set(t.values), Object.defineProperty(e, "value", {
    get() {
      if (t.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return t.values[0];
    }
  });
});
function to(e, t) {
  return new i0({
    type: "literal",
    values: Array.isArray(e) ? e : [e],
    ...ft(t)
  });
}
const r0 = /* @__PURE__ */ G("ZodTransform", (e, t) => {
  yr(), Sv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => Qw(e, s, n, o), e._zod.parse = (s, n) => {
    if (n.direction === "backward")
      throw new cd(e.constructor.name);
    s.addIssue = (i) => {
      if (typeof i == "string")
        s.issues.push(jo(i, s.value, t));
      else {
        const r = i;
        r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = s.value), r.inst ?? (r.inst = e), s.issues.push(jo(r));
      }
    };
    const o = t.transform(s.value, s);
    return o instanceof Promise ? o.then((i) => (s.value = i, s)) : (s.value = o, s);
  };
});
function a0(e) {
  return new r0({
    type: "transform",
    transform: e
  });
}
const Vd = /* @__PURE__ */ G("ZodOptional", (e, t) => {
  Md.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => Gd(e, s, n, o), e.unwrap = () => e._zod.def.innerType;
});
function Dc(e) {
  return new Vd({
    type: "optional",
    innerType: e
  });
}
const Xd = /* @__PURE__ */ G("ZodExactOptional", (e, t) => {
  Ov.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => Gd(e, s, n, o), e.unwrap = () => e._zod.def.innerType;
});
function l0(e) {
  return new Xd({
    type: "optional",
    innerType: e
  });
}
const c0 = /* @__PURE__ */ G("ZodNullable", (e, t) => {
  Ev.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => ry(e, s, n, o), e.unwrap = () => e._zod.def.innerType;
});
function Fc(e) {
  return new c0({
    type: "nullable",
    innerType: e
  });
}
const h0 = /* @__PURE__ */ G("ZodDefault", (e, t) => {
  _v.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => ly(e, s, n, o), e.unwrap = () => e._zod.def.innerType, e.removeDefault = e.unwrap;
});
function u0(e, t) {
  return new h0({
    type: "default",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : nd(t);
    }
  });
}
const d0 = /* @__PURE__ */ G("ZodPrefault", (e, t) => {
  Tv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => cy(e, s, n, o), e.unwrap = () => e._zod.def.innerType;
});
function f0(e, t) {
  return new d0({
    type: "prefault",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : nd(t);
    }
  });
}
const Yd = /* @__PURE__ */ G("ZodNonOptional", (e, t) => {
  zv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => ay(e, s, n, o), e.unwrap = () => e._zod.def.innerType;
});
function p0(e, t) {
  return new Yd({
    type: "nonoptional",
    innerType: e,
    ...ft(t)
  });
}
const g0 = /* @__PURE__ */ G("ZodCatch", (e, t) => {
  Rv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => hy(e, s, n, o), e.unwrap = () => e._zod.def.innerType, e.removeCatch = e.unwrap;
});
function m0(e, t) {
  return new g0({
    type: "catch",
    innerType: e,
    catchValue: typeof t == "function" ? t : bm(t)
  });
}
const b0 = /* @__PURE__ */ G("ZodPipe", (e, t) => {
  Cv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => uy(e, s, n, o), e.in = t.in, e.out = t.out;
});
function Hc(e, t) {
  return new b0({
    type: "pipe",
    in: e,
    out: t
    // ...util.normalizeParams(params),
  });
}
const v0 = /* @__PURE__ */ G("ZodReadonly", (e, t) => {
  Av.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => dy(e, s, n, o), e.unwrap = () => e._zod.def.innerType;
});
function w0(e) {
  return new v0({
    type: "readonly",
    innerType: e
  });
}
const y0 = /* @__PURE__ */ G("ZodCustom", (e, t) => {
  Iv.init(e, t), ne.init(e, t), e._zod.processJSONSchema = (s, n, o) => Jw(e, s, n, o);
});
function x0(e, t = {}) {
  return /* @__PURE__ */ Lw(y0, e, t);
}
function k0(e, t) {
  return /* @__PURE__ */ jw(e, t);
}
const $0 = /^[a-z][a-z0-9-]*$/, Ke = ["idle", "active", "busy", "ok", "error", "off"], $l = ["idle", "active", "error", "off"], Ye = ["added", "changed", "removed"], M0 = ["added", "changed", "removed", "none"], Dt = Kt().regex($0).describe("Lowercase letters, digits and hyphens, starting with a letter"), $e = Kt().min(1).describe("Id of an object in this scene"), Xe = (e) => Kt().min(1).max(e), Ml = jt({
  file: Kt().min(1).describe("Path relative to the repository root"),
  line: Ss().int().min(1).optional(),
  symbol: Kt().min(1).optional()
}), Sl = Us(Kt().min(st.dataKey.min).max(st.dataKey.max), Ko([Kt().max(st.valueText.hard), Ss(), Se()])).meta({ maxProperties: st.dataEntries.hard }), S0 = Le(Ye), te = {
  note: Xe(st.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: yt(Ml).max(st.refEntries.hard).optional(),
  data: Sl.optional(),
  change: S0.optional().describe("What the work did to this object")
}, ae = Xe(st.label.hard), ao = Xe(st.sublabel.hard), O0 = jt({
  status: Le(Ke).nullable().optional(),
  badge: Xe(st.badge.hard).nullable().optional(),
  label: ae.nullable().optional(),
  sublabel: ao.nullable().optional()
}), E0 = jt({
  at: $e,
  text: Xe(st.calloutText.hard)
}), _0 = {
  say: Xe(st.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: Xe(st.part.hard).optional().describe("Starts a chapter with this title"),
  title: Xe(st.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: yt($e).optional(),
  hide: yt($e).optional(),
  set: Us($e, O0).optional(),
  mark: Us($e, Le(M0)).optional(),
  camera: Ko([to("all"), yt($e).min(1)]).optional(),
  focus: yt($e).min(1).optional(),
  pulse: yt($e).optional(),
  callout: yt(E0).max(st.calloutsPerStep.hard).optional()
}, Ol = Xe(st.sceneTitle.hard), qd = Xe(st.summary.hard);
function Mn(e, t, s) {
  const n = jt({ ..._0, ...s });
  return jt({
    version: to(1).optional(),
    id: Dt.optional(),
    template: to(e),
    title: Ol,
    summary: qd.optional(),
    ...t,
    steps: yt(n).min(st.stepsHard.min).max(st.stepsHard.max)
  });
}
const Bc = jt({
  version: to(1),
  title: Ol,
  scenes: yt(Qn()).min(st.scenesHard.min).max(st.scenesHard.max)
}), Uc = Zc({
  version: to(1).optional(),
  id: Dt.optional(),
  template: Kt(),
  title: Ol,
  summary: qd.optional(),
  steps: yt(
    Zc({
      say: Xe(st.say.hard).optional(),
      part: Xe(st.part.hard).optional(),
      title: Xe(st.stepTitle.hard).optional()
    })
  ).min(st.stepsHard.min).max(st.stepsHard.max)
});
function Vs(e) {
  return /^[aeiou]/.test(e) ? `an ${e}` : `a ${e}`;
}
function No(e) {
  return `${e[0]?.toUpperCase() ?? ""}${e.slice(1)}`;
}
function T(e) {
  return JSON.stringify(e);
}
function Tt(e) {
  return e.map(T).join(", ");
}
function hn(e, t, s = `${t}s`) {
  return `${e} ${e === 1 ? t : s}`;
}
function T0(e, t) {
  if (e === t) return 0;
  const s = e.length + 1, n = t.length + 1;
  let o = new Array(n), i = new Array(n);
  for (let r = 0; r < n; r++) o[r] = r;
  for (let r = 1; r < s; r++) {
    i[0] = r;
    for (let a = 1; a < n; a++) {
      const l = e[r - 1] === t[a - 1] ? 0 : 1;
      i[a] = Math.min((o[a] ?? 0) + 1, (i[a - 1] ?? 0) + 1, (o[a - 1] ?? 0) + l);
    }
    [o, i] = [i, o];
  }
  return o[n - 1] ?? 0;
}
function Kd(e, t) {
  let s, n = 1 / 0;
  const o = e.toLowerCase();
  for (const r of t) {
    const a = T0(o, r.toLowerCase());
    a < n && (n = a, s = r);
  }
  if (s === void 0) return;
  const i = Math.max(2, Math.ceil(e.length / 3));
  if (n <= i || s.toLowerCase().includes(o) || o.includes(s.toLowerCase())) return s;
}
function ve(e, t) {
  const s = Kd(e, t);
  return s === void 0 ? void 0 : `Did you mean ${T(s)}?`;
}
function jr(e) {
  return e === null ? "null" : Array.isArray(e) ? "an array" : typeof e == "string" ? `the text ${T(e.length > 40 ? `${e.slice(0, 40)}…` : e)}` : typeof e == "number" ? `the number ${String(e)}` : typeof e == "boolean" ? `the value ${String(e)}` : typeof e == "object" ? "an object" : "nothing";
}
function Xs(e) {
  if (!Number.isFinite(e)) return String(e);
  const t = String(e), s = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(t);
  if (!s) return t;
  const n = s[1] ?? "", o = `${s[2] ?? ""}${s[3] ?? ""}`, i = Number(s[4]) - (s[3]?.length ?? 0);
  if (i >= 0) return `${n}${o}${"0".repeat(i)}`;
  const r = o.length + i;
  return r > 0 ? `${n}${o.slice(0, r)}.${o.slice(r)}` : `${n}0.${"0".repeat(-r)}${o}`;
}
function Wo(e) {
  return typeof e != "object" || e === null ? void 0 : e._zod?.def;
}
function _o(e) {
  let t = e;
  for (let s = 0; s < 20; s++) {
    const n = Wo(t);
    if (!n) return t;
    if (n.type === "optional" || n.type === "nullable" || n.type === "default" || n.type === "readonly" || n.type === "catch")
      t = n.innerType;
    else if (n.type === "lazy" && n.getter)
      t = n.getter();
    else if (n.type === "pipe")
      t = n.in;
    else
      return t;
  }
  return t;
}
function Vc(e, t) {
  const s = Wo(e);
  if (s?.type !== "union" || !s.options) return e;
  for (const n of s.options) {
    const o = _o(n), i = Wo(o);
    if (i?.type === "object" && typeof t == "object" && t !== null && !Array.isArray(t) || i?.type === "array" && Array.isArray(t)) return o;
  }
  return e;
}
function z0(e, t, s) {
  let n = _o(e), o = s;
  for (const i of t) {
    n = _o(Vc(n, o));
    const r = Wo(n);
    if (!r) return;
    if (r.type === "object" && r.shape && typeof i == "string")
      n = r.shape[i];
    else if (r.type === "array" && typeof i == "number")
      n = r.element;
    else if (r.type === "record")
      n = r.valueType;
    else
      return;
    o = Jd(o, [i]), n = _o(n);
  }
  return _o(Vc(n, o));
}
function R0(e, t, s) {
  const n = Wo(z0(e, t, s));
  return n?.type === "object" && n.shape ? Object.keys(n.shape) : [];
}
function Jd(e, t) {
  let s = e;
  for (const n of t) {
    if (s === null || typeof s != "object") return;
    s = s[n];
  }
  return s;
}
function ya(e) {
  switch (e) {
    case "string":
      return "text";
    case "number":
      return "a number";
    case "int":
      return "a whole number";
    case "boolean":
      return "true or false";
    case "array":
      return "a list";
    case "object":
    case "record":
      return "an object";
    case "null":
      return "null";
    default:
      return e;
  }
}
function C0(e) {
  for (let t = e.length - 1; t >= 0; t--) {
    const s = e[t];
    if (typeof s == "string") return s;
  }
  return "value";
}
function Xc(e) {
  const t = [];
  for (const n of e) {
    const o = n[0];
    o && (o.code === "invalid_type" ? t.push(ya(o.expected)) : o.code === "invalid_value" && t.push(o.values.map((i) => JSON.stringify(i)).join(" or ")));
  }
  const s = [...new Set(t)];
  return s.length > 0 ? s.join(", or ") : "a different value";
}
function A0(e) {
  const t = e.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${T(t === "" ? "node-1" : t)}.`;
}
const I0 = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function xr(e, t, s, n, o = []) {
  for (const i of e) {
    const r = [...o, ...i.path];
    P0(i, r, t, s, n);
  }
}
function P0(e, t, s, n, o) {
  const i = Jd(n, t), r = C0(t);
  switch (e.code) {
    case "unrecognized_keys": {
      const a = R0(s, t, n);
      for (const l of e.keys) {
        const h = ve(l, a) ?? (a.length > 0 ? `Allowed fields here: ${Tt(a)}.` : void 0);
        o.error([...t, l], `Unknown field ${T(l)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      i === void 0 ? o.error(t, `Missing required field ${T(r)}.`, `Add ${T(r)} as ${ya(e.expected)}.`) : o.error(t, `Expected ${ya(e.expected)}, got ${jr(i)}.`);
      return;
    }
    case "invalid_value": {
      const a = e.values.map((h) => JSON.stringify(h));
      if (i === void 0) {
        o.error(t, `Missing required field ${T(r)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const c = [typeof i == "string" ? ve(i, e.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(t, `${No(jr(i))} is not allowed for ${T(r)}.`, c);
      return;
    }
    case "too_small": {
      e.origin === "string" ? o.error(t, `${T(r)} must not be empty.`) : e.origin === "array" || e.origin === "set" ? o.error(t, `${T(r)} needs at least ${String(e.minimum)} ${Number(e.minimum) === 1 ? "entry" : "entries"}.`, I0[r]) : o.error(t, `${T(r)} must be at least ${String(e.minimum)}.`);
      return;
    }
    case "too_big": {
      if (e.origin === "string") {
        const a = typeof i == "string" ? i.length : 0;
        o.error(t, `${T(r)} is ${String(a)} characters long; the limit is ${String(e.maximum)}.`, "Shorten the text.");
      } else if (e.origin === "array" || e.origin === "set") {
        const a = Array.isArray(i) ? i.length : 0;
        o.error(t, `${T(r)} has ${String(a)} entries; the limit is ${String(e.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        o.error(t, `${T(r)} must be at most ${String(e.maximum)}.`);
      return;
    }
    case "invalid_format": {
      e.format === "regex" && typeof i == "string" ? o.error(t, `${T(i)} is not a valid id.`, A0(i)) : o.error(t, `${T(r)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = e.errors.find((l) => l.some((c) => c.path.length > 0));
      if (a && i !== void 0 && typeof i == "object") {
        xr(a, s, n, o, t);
        return;
      }
      i === void 0 ? o.error(t, `Missing required field ${T(r)}.`, `Use ${Xc(e.errors)}.`) : o.error(t, `${No(jr(i))} is not allowed for ${T(r)}.`, `Use ${Xc(e.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(t[t.length - 1]);
      t[t.length - 2] === "data" ? o.error(t, `The key ${T(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : o.error(t, a === "" ? "An empty key names no object." : `The key ${T(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      o.error(t, e.message);
  }
}
function L0(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e) && Object.prototype.hasOwnProperty.call(e, "scenes");
}
function Yc(e) {
  return Object.prototype.hasOwnProperty.call(e, "scenes");
}
function ci(e) {
  return [.../* @__PURE__ */ new Set([...e.drawn.keys(), ...e.named])];
}
function Qd(e, t, s, n) {
  if (typeof e != "object" || e === null || Array.isArray(e)) {
    t.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = e, i = o.template;
  if (i === void 0) {
    t.error(["template"], 'Missing required field "template".', `Use one of: ${Tt(ci(n))}.`);
    return;
  }
  if (typeof i != "string") {
    t.error(["template"], '"template" must be text.', `Use one of: ${Tt(ci(n))}.`);
    return;
  }
  !s && o.version === void 0 && t.error(["version"], 'Missing required field "version".', 'Add "version": 1.');
  const r = n.drawn.get(i);
  if (r) {
    const l = t.errors.length, c = r.validate(e, { sink: t, inDeck: s });
    return c && t.errors.length === l ? c : void 0;
  }
  if (n.named.includes(i)) {
    t.warn(
      ["template"],
      `The template ${T(i)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${Tt([...n.drawn.keys()])}.`
    );
    const l = Uc.safeParse(e);
    if (!l.success) {
      xr(l.error.issues, Uc, e, t);
      return;
    }
    return { ...l.data, version: 1 };
  }
  const a = ve(i, ci(n));
  t.error(["template"], `Unknown template ${T(i)}.`, `${a ? `${a} ` : ""}Templates: ${Tt(ci(n))}.`);
}
function j0(e) {
  const { version: t, ...s } = e;
  return { version: 1, ...s };
}
function N0(e, t, s) {
  const n = Bc.safeParse(e);
  if (!n.success && (xr(n.error.issues, Bc, e, t), !Array.isArray(e.scenes)))
    return;
  const o = Array.isArray(e.scenes) ? e.scenes : [];
  o.length > st.scenesRecommended && t.warn(["scenes"], `The deck has ${String(o.length)} scenes; up to ${String(st.scenesRecommended)} reads best.`);
  const i = /* @__PURE__ */ new Map(), r = [];
  if (o.forEach((a, l) => {
    const c = t.child(["scenes", l]);
    if (typeof a == "object" && a !== null && !Array.isArray(a)) {
      const u = a.id;
      if (u === void 0)
        c.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof u == "string") {
        const d = i.get(u);
        d !== void 0 ? c.error(["id"], `The scene id ${T(u)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : i.set(u, l);
      }
    }
    const h = Qd(a, c, !0, s);
    h && r.push(j0(h));
  }), !(t.failed || !n.success))
    return { version: 1, title: n.data.title, scenes: r };
}
function W0(e, t) {
  const s = new al();
  let n;
  try {
    L0(e) ? n = N0(e, s, t) : n = Qd(e, s, !1, t);
  } catch (o) {
    s.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), n = void 0;
  }
  return !n || s.failed ? (s.errors.length === 0 && s.error([], "The input is not a valid scene or deck."), { ok: !1, issues: s.errors, warnings: s.warnings }) : { ok: !0, value: n, warnings: s.warnings };
}
class Z0 {
  constructor(t, s) {
    this.value = t, this.isDeck = Yc(t);
    const n = Yc(t) ? t.scenes : [t];
    this.title = t.title;
    let o = 0;
    n.forEach((i, r) => {
      const a = s(i), l = { index: r, scene: i, engine: a, first: o };
      this.scenes.push(l);
      for (let c = 0; c < a.stepCount; c++) this.flat.push({ index: o + c, scene: l, step: c });
      o += a.stepCount;
    });
  }
  value;
  scenes = [];
  flat = [];
  isDeck;
  title;
  get length() {
    return this.flat.length;
  }
  at(t) {
    const s = this.flat[t];
    if (!s) throw new RangeError(`Step ${String(t)} is out of range.`);
    return s;
  }
  sceneOf(t) {
    if (t < 0) {
      const s = this.scenes[0];
      if (!s) throw new RangeError("The program has no scenes.");
      return s;
    }
    return this.at(t).scene;
  }
  seeds(t) {
    const s = this.at(t), n = s.scene.engine.seeds(s.step);
    return s.step === 0 && s.scene.index > 0 && n.push({ id: "scene", kind: "scene", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } }), n;
  }
  timeline(t, s, n = "full") {
    const o = { motion: n, kinds: this.at(t).scene.engine.kinds };
    return s && (o.retiming = s), Ju(this.seeds(t), o);
  }
  stepInfo(t, s) {
    const n = this.at(t), o = n.scene.scene.steps;
    let i = null;
    for (let l = n.step; l >= 0; l--) {
      const c = o[l]?.part;
      if (c !== void 0) {
        i = c;
        break;
      }
    }
    const r = o[n.step], a = this.timeline(t, s);
    return {
      index: t,
      sceneId: n.scene.scene.id ?? null,
      sceneTitle: n.scene.scene.title,
      step: n.step,
      part: i,
      chapterStart: r?.part !== void 0,
      title: r?.title ?? null,
      say: r?.say ?? null,
      actions: a.actions,
      minMs: a.runEnd
    };
  }
}
function G0(e, t) {
  const s = e.width > Ee.width, n = e.height > Ee.height;
  if (!s && !n) return;
  const o = Math.ceil(e.width), i = Math.ceil(e.height), r = [s ? `${String(o)} label sizes wide (the budget is ${String(Ee.width)})` : "", n ? `${String(i)} label sizes high (the budget is ${String(Ee.height)})` : ""].filter(Boolean).join(" and "), a = [s ? e.narrower : "", n ? e.lower : ""].filter(Boolean).join(" ");
  t.warn([], `At "all" the picture would be ${r}, so its text would be drawn under ${String(Ee.text)} px in a picture of ${Ee.picture}.`, a);
}
function Sn(e) {
  return {
    name: e.name,
    summary: e.summary,
    example: e.example,
    schema: e.schema,
    css: e.css ?? "",
    validate(t, s) {
      const n = e.schema.safeParse(t);
      if (!n.success) {
        xr(n.error.issues, e.schema, t, s.sink);
        return;
      }
      const o = e.normalise(n.data), i = s.sink.errors.length;
      if (e.check(n.data, o, s), s.sink.errors.length > i) return;
      const r = e.size?.(o) ?? null;
      return r && G0(r, s.sink), o;
    },
    engine(t) {
      return e.engine(t);
    }
  };
}
function Ht(e, t, s, n, o) {
  typeof s == "string" && s.length > n.recommended && s.length <= n.hard && e.warn(t, `${o} is ${String(s.length)} characters long; up to ${String(n.recommended)} reads best.`, "Shorten it if you can.");
}
function ue(e, t, s) {
  if (Ht(e, [...t, "label"], s.label, st.label, "The label"), Ht(e, [...t, "sublabel"], s.sublabel, st.sublabel, "The sublabel"), Ht(e, [...t, "note"], s.note, st.note, "The note"), s.ref && s.ref.length > st.refEntries.recommended && e.warn([...t, "ref"], `${String(s.ref.length)} code references; up to ${String(st.refEntries.recommended)} reads best.`, "Keep the most important ones."), s.data) {
    const n = Object.entries(s.data);
    n.length > st.dataEntries.hard ? e.error([...t, "data"], `"data" has ${String(n.length)} entries; the limit is ${String(st.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : n.length > st.dataEntries.recommended && e.warn([...t, "data"], `"data" has ${String(n.length)} entries; up to ${String(st.dataEntries.recommended)} reads best.`);
    for (const [o, i] of n) {
      const r = String(i);
      r.length > st.valueText.hard ? e.error([...t, "data", o], `The value of ${T(o)} is ${String(r.length)} characters long as text; the limit is ${String(st.valueText.hard)}.`, "Shorten the value.") : r.length > st.valueText.recommended && e.warn([...t, "data", o], `The value of ${T(o)} is ${String(r.length)} characters long; up to ${String(st.valueText.recommended)} reads best.`);
    }
  }
}
function D0(e, t, s) {
  Ht(e, [...t, "say"], s.say, st.say, '"say"'), Ht(e, [...t, "part"], s.part, st.part, '"part"'), Ht(e, [...t, "title"], s.title, st.stepTitle, "The title");
  for (const [o, i] of Object.entries(s.set ?? {}))
    Ht(e, [...t, "set", o, "badge"], i.badge, st.badge, "The badge"), Ht(e, [...t, "set", o, "label"], i.label, st.label, "The label"), Ht(e, [...t, "set", o, "sublabel"], i.sublabel, st.sublabel, "The sublabel");
  const n = s.callout ?? [];
  n.length > st.calloutsPerStep.recommended && e.warn([...t, "callout"], `${String(n.length)} callouts in one step; up to ${String(st.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), n.forEach((o, i) => Ht(e, [...t, "callout", i, "text"], o.text, st.calloutText, "The callout text"));
}
function On(e, t, s) {
  const n = s ? st.stepsInDeckRecommended : st.stepsRecommended;
  (t < n.min || t > n.max) && e.warn(["steps"], `The scene has ${String(t)} ${t === 1 ? "step" : "steps"}; ${String(n.min)} to ${String(n.max)} read best${s ? " inside a deck" : ""}.`);
}
function tf(e) {
  const t = [];
  let s = e[0], n = s;
  const o = () => {
    s === void 0 || n === void 0 || t.push(s === n ? `steps[${String(s)}]` : `steps[${String(s)}] to steps[${String(n)}]`);
  };
  for (let i = 1; i < e.length; i++) {
    const r = e[i];
    r === void 0 || n === void 0 || (r === n + 1 || (o(), s = r), n = r);
  }
  return o(), t.length <= 1 ? t[0] ?? "" : `${t.slice(0, -1).join(", ")} and ${t[t.length - 1] ?? ""}`;
}
function Qe(e, t, s, n, o, i = "Split the picture into several scenes, or move details into an inner part.") {
  s > n.hard ? e.error(t, `${String(s)} ${o}; the limit is ${String(n.hard)}.`, i) : s > n.recommended && e.warn(t, `${String(s)} ${o}; up to ${String(n.recommended)} reads best.`);
}
function F0(e, t) {
  return `${e}->${t}`;
}
function H0(e, t, s, n = "edge", o = "edges") {
  const i = /* @__PURE__ */ new Map();
  s.forEach((r, a) => {
    const l = `${r.from}\0${r.to}`;
    i.set(l, [...i.get(l) ?? [], a]);
  });
  for (const r of i.values())
    if (!(r.length < 2))
      for (const a of r) {
        const l = s[a];
        !l || l.id !== void 0 || e.error(
          [...t, o, a, "id"],
          `Several ${n}s go from ${T(l.from)} to ${T(l.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${n}, for example ${T(`${l.from}-${l.to}-${String(r.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function B0(e) {
  return {
    hidden: e.hidden,
    status: "idle",
    badge: null,
    label: e.label,
    sublabel: e.sublabel,
    mark: e.change
  };
}
function U0(e) {
  const t = /* @__PURE__ */ new Map();
  for (const [s, n] of e) t.set(s, { ...n });
  return t;
}
function V0(e, t, s) {
  for (const n of t ?? []) {
    const o = e.get(n);
    o && (o.hidden = !1);
  }
  for (const n of s ?? []) {
    const o = e.get(n);
    o && (o.hidden = !0);
  }
}
function X0(e, t) {
  if (t)
    for (const [s, n] of Object.entries(t)) {
      const o = e.get(s);
      o && (o.mark = n === "none" ? null : n);
    }
}
function qc(e, t) {
  const s = [], n = /* @__PURE__ */ new Set([e]), o = [...t.containers(e)];
  for (; o.length > 0; ) {
    const i = o.shift();
    n.has(i) || (n.add(i), s.push(i), o.push(...t.containers(i)));
  }
  return s;
}
function ef(e, t, s) {
  const n = /* @__PURE__ */ new Map();
  if (e === null) {
    for (const l of t.ids()) n.set(l, "normal");
    return n;
  }
  const o = new Set(e), i = /* @__PURE__ */ new Set();
  for (const l of t.ids())
    (o.has(l) || qc(l, t).some((c) => o.has(c))) && i.add(l);
  const r = new Set(i);
  for (const l of o) {
    const c = t.ends(l);
    c && (r.add(c[0]), r.add(c[1]));
  }
  for (const l of t.ids()) {
    const c = t.ends(l);
    c && i.has(c[0]) && i.has(c[1]) && r.add(l);
  }
  const a = /* @__PURE__ */ new Set();
  for (const l of r)
    if (s.has(l))
      for (const c of qc(l, t)) a.add(c);
  for (const l of t.ids()) n.set(l, r.has(l) || a.has(l) ? "focused" : "dimmed");
  return n;
}
const Y0 = ["status", "badge", "label", "sublabel"];
class Kc {
  constructor(t, s, n) {
    this.index = t, this.containersOf = s, this.dynamic = n;
  }
  index;
  containersOf;
  dynamic;
  partsOf = null;
  ids() {
    return this.index.ids();
  }
  containers(t) {
    return this.containersOf(t);
  }
  ends(t) {
    return this.index.ends(t);
  }
  parts(t) {
    if (!this.dynamic) return this.index.parts(t);
    if (!this.partsOf) {
      this.partsOf = /* @__PURE__ */ new Map();
      for (const s of this.index.objects.values())
        for (const n of this.containersOf(s.id)) this.partsOf.set(n, [...this.partsOf.get(n) ?? [], s.id]);
    }
    return this.partsOf.get(t) ?? [];
  }
}
function Ui(e, t, s, n = (o) => e.containers(o)) {
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set(), r = (l) => {
    const c = o.get(l);
    if (c !== void 0) return c;
    const h = e.get(l), u = t.get(l);
    if (!h || !u || i.has(l)) return !1;
    i.add(l);
    let d = !u.hidden;
    d && s && (d = s(l));
    for (const f of n(l)) {
      if (!d) break;
      e.get(f) && (d = r(f));
    }
    return d && h.ends && (d = r(h.ends[0]) && r(h.ends[1])), i.delete(l), o.set(l, d), d;
  }, a = /* @__PURE__ */ new Set();
  for (const l of e.ids()) r(l) && a.add(l);
  return a;
}
function sf(e, t, s) {
  const n = t.containers;
  if (!n) return new Kc(e, (i) => e.containers(i), !1);
  const o = /* @__PURE__ */ new Map();
  return new Kc(
    e,
    (i) => {
      let r = o.get(i);
      return r || (r = n(i, s) ?? e.containers(i), o.set(i, r)), r;
    },
    !0
  );
}
function q0(e, t, s) {
  const n = s.region?.(e, t) ?? null;
  return n || (e === "all" ? { kind: "all" } : { kind: "ids", ids: [...e] });
}
function Jc(e) {
  return { status: e.status, badge: e.badge, label: e.label, sublabel: e.sublabel };
}
function K0(e, t) {
  e.status = t.status, e.badge = t.badge, e.label = t.label, e.sublabel = t.sublabel;
}
function J0(e, t, s) {
  const n = e, o = (d, f, p, g, b, m, x) => {
    const M = s.gate ? (R) => s.gate(R, g) : null, w = sf(n, s, g), v = (R) => w.containers(R), k = Ui(e, f, M, v), E = M ? Ui(e, f, null, v) : k, S = s.drawn, z = S ? new Set([...k].filter((R) => S(R, g, k))) : k, O = m?.focus ? [...m.focus] : null;
    return {
      index: d,
      objects: f,
      visible: k,
      placed: E,
      drawn: z,
      graph: w,
      set: p,
      camera: b,
      region: q0(b, g, s),
      focus: O,
      emphasis: ef(O, w, k),
      title: m?.title ?? null,
      pulse: [...new Set(m?.pulse ?? [])],
      callouts: (m?.callout ?? []).map((R) => ({ at: R.at, text: R.text })),
      lasting: g,
      moment: s.moment(m, { index: d, lasting: g, visible: k, drawn: z, objects: f, previous: x })
    };
  }, i = /* @__PURE__ */ new Map();
  for (const d of e.objects.values()) i.set(d.id, B0(d));
  let r = /* @__PURE__ */ new Map();
  for (const [d, f] of i) r.set(d, Jc(f));
  let a = /* @__PURE__ */ new Map(), l = s.initial(), c = "all", h = i;
  const u = [o(-1, i, a, l, c, null, null)];
  return t.forEach((d, f) => {
    h = U0(h);
    for (const [g, b] of h) {
      const m = r.get(g);
      m && K0(b, m);
    }
    const p = l;
    l = s.lasting(p, d, h, f), r = /* @__PURE__ */ new Map();
    for (const [g, b] of h) r.set(g, Jc(b));
    if (V0(h, d.show, d.hide), d.set) {
      a = new Map([...a].map(([g, b]) => [g, { ...b }]));
      for (const [g, b] of Object.entries(d.set)) {
        if (!e.get(g)) continue;
        let x = a.get(g) ?? {};
        for (const M of Y0) {
          const w = b[M];
          w !== void 0 && (w === null ? x = Object.fromEntries(Object.entries(x).filter(([v]) => v !== M)) : x[M] = w);
        }
        Object.keys(x).length > 0 ? a.set(g, x) : a.delete(g);
      }
    }
    for (const [g, b] of h) {
      const m = a.get(g);
      m && (m.status !== void 0 && (b.status = m.status), m.badge !== void 0 && (b.badge = m.badge), m.label !== void 0 && (b.label = m.label), m.sublabel !== void 0 && (b.sublabel = m.sublabel));
    }
    X0(h, d.mark), d.camera !== void 0 ? c = d.camera === "all" ? "all" : [...d.camera] : s.resetsCamera?.(p, l) && (c = "all"), u.push(o(f, h, a, l, c, d, u[u.length - 1] ?? null));
  }), u;
}
function hi(e, t, s) {
  const n = 1 - s;
  return 3 * n * n * s * e + 3 * n * s * s * t + s * s * s;
}
function Q0(e, t, s) {
  const n = 1 - s;
  return 3 * n * n * e + 6 * n * s * (t - e) + 3 * s * s * (1 - t);
}
function tx(e, t, s, n) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let i = o;
    for (let r = 0; r < 8; r++) {
      const a = hi(e, s, i) - o;
      if (Math.abs(a) < 1e-7) break;
      const l = Q0(e, s, i);
      if (Math.abs(l) < 1e-6) break;
      i -= a / l;
    }
    if (!(i >= 0 && i <= 1) || Math.abs(hi(e, s, i) - o) > 1e-5) {
      let r = 0, a = 1;
      i = o;
      for (let l = 0; l < 40; l++) {
        const c = hi(e, s, i);
        if (Math.abs(c - o) < 1e-7) break;
        c < o ? r = i : a = i, i = (r + a) / 2;
      }
    }
    return hi(t, n, i);
  };
}
const Ae = tx(0.42, 0, 0.58, 1);
function ex(e, t) {
  return e.length === t.length && e.every((s, n) => s === t[n]);
}
function nf(e, t, s) {
  if (!e.index.get(t) || s > 32) return { kind: "own", id: t };
  if (e.gate && e.gate(t, e.prev.lasting) !== e.gate(t, e.cur.lasting)) return { kind: "template" };
  const o = e.prev.graph.containers(t), i = e.cur.graph.containers(t);
  if (!ex(o, i)) return { kind: "template" };
  for (const r of i)
    if (e.index.get(r) && e.prev.visible.has(r) !== e.cur.visible.has(r))
      return nf(e, r, s + 1);
  return { kind: "own", id: t };
}
function kr(e, t, s = 0) {
  if (e.prev.visible.has(t) === e.cur.visible.has(t)) return { kind: "template" };
  const n = e.drawn;
  if (n && (!n(t, e.prev.lasting, e.prev.visible) || !n(t, e.cur.lasting, e.cur.visible))) return { kind: "template" };
  const o = e.index.get(t)?.ends;
  if (o && s < 8) {
    for (const i of o)
      if (e.prev.visible.has(i) !== e.cur.visible.has(i) && !(!e.prev.drawn.has(i) && !e.cur.drawn.has(i)) && kr(e, i, s + 1).kind === "template")
        return { kind: "template" };
  }
  return nf(e, t, 0);
}
function sx(e, t) {
  const s = e?.indexOf(t) ?? -1;
  return s < 0 ? 1 / 0 : s;
}
function Nr(e) {
  return [...new Set(e ?? [])];
}
function nx(e, t) {
  for (const [s, n] of t.emphasis)
    if (n === "dimmed" != (e.emphasis.get(s) === "dimmed")) return !0;
  return !1;
}
function ox(e, t) {
  const { index: s, prev: n, cur: o } = e, i = [], r = (c) => s.order(c), a = { at: "t0", duration: Zt.main }, l = { at: "t0", duration: Zt.short };
  for (const c of s.objects.values()) {
    if (n.drawn.has(c.id) === o.drawn.has(c.id)) continue;
    const h = kr(e, c.id);
    if (h.kind !== "own" || h.id !== c.id) continue;
    const u = o.drawn.has(c.id), d = u ? "appear" : "disappear";
    i.push({ id: `${d}:${c.id}`, kind: d, targets: [c.id], stepOrder: sx(u ? t.show : t.hide, c.id), sceneOrder: c.order, timing: a });
  }
  if (Object.keys(t.set ?? {}).forEach((c, h) => i.push({ id: `set:${c}`, kind: "set", targets: [c], stepOrder: h, sceneOrder: r(c), timing: a, waitFor: c })), Object.keys(t.mark ?? {}).forEach((c, h) => i.push({ id: `mark:${c}`, kind: "mark", targets: [c], stepOrder: h, sceneOrder: r(c), timing: a, waitFor: c })), nx(n, o) && i.push({ id: "focus", kind: "focus", targets: Nr(t.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Nr(t.pulse).forEach((c, h) => i.push({ id: `pulse:${c}`, kind: "pulse", targets: [c], stepOrder: h, sceneOrder: r(c), timing: l, waitFor: c })), (t.callout ?? []).forEach((c, h) => i.push({ id: `callout:${String(h)}`, kind: "callout", targets: [c.at], stepOrder: h, sceneOrder: r(c.at), timing: l })), t.title !== void 0 && i.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: l }), !Wg(n.region, o.region)) {
    const c = o.region, h = c.kind === "ids" ? Nr(c.ids) : c.kind === "open" ? [c.id] : [];
    i.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return i;
}
function Ei(e, t) {
  return e.emphasis.get(t) === "dimmed" ? 1 : 0;
}
function ix(e, t, s) {
  if (t < e) return null;
  if (s === "reduced") return { phase: 1, opacity: Mt((t - e) / Zt.reduced), still: !0 };
  const n = t - e, o = n % Zt.loop / Zt.loop, i = n < Zt.loop ? Mt(n / Zt.short) : 1;
  return { phase: o, opacity: i, still: !1 };
}
function rx(e) {
  const { index: t, prev: s, cur: n, timeline: o, motion: i } = e, r = Math.max(0, e.t), a = (u) => ie(o.byId.get(u), r), l = _s(r, i), c = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const u of t.objects.values()) {
    const d = u.id, f = s.objects.get(d), p = n.objects.get(d);
    if (!f || !p) continue;
    const g = s.drawn.has(d), b = n.drawn.has(d);
    let m = b ? 1 : 0, x = null;
    if (g !== b) {
      x = b ? "appear" : "disappear";
      const E = kr(e, d), S = E.kind === "template" ? e.carried(d, b) : a(`${b ? "appear" : "disappear"}:${E.id}`);
      m = b ? S : 1 - S;
    }
    const M = (E, S) => {
      const z = o.byId.get(E === "mark" ? `mark:${d}` : `set:${d}`), O = E === "mark" || s.set.get(d)?.[E] !== n.set.get(d)?.[E];
      if (z && (O || !S)) return ie(z, r);
      if (!S) return 1;
      const R = e.carries?.(d, E);
      return R ? ie(o.byId.get(R), r) : z ? ie(z, r) : 1;
    }, w = [];
    s.pulse.includes(d) && l > 0 && w.push({ phase: 0.35, opacity: l, still: !0 });
    const v = o.byId.get(`pulse:${d}`);
    if (v) {
      const E = ix(v.start, r, i);
      E && w.push(E);
    }
    const k = !g && b ? Ei(n, d) : Wt(Ei(s, d), Ei(n, d), c);
    h.set(d, {
      id: d,
      visible: m,
      entering: m > 0 && m < 1 ? x : null,
      dim: k,
      status: Jt(f.status, p.status, M("status", f.status !== p.status)),
      badge: Jt(f.badge, p.badge, M("badge", f.badge !== p.badge)),
      label: Jt(f.label, p.label, M("label", f.label !== p.label)),
      sublabel: Jt(f.sublabel, p.sublabel, M("sublabel", f.sublabel !== p.sublabel)),
      mark: Jt(f.mark, p.mark, M("mark", f.mark !== p.mark)),
      pulses: w
    });
  }
  return h;
}
function ax(e, t, s) {
  const n = /* @__PURE__ */ new Map();
  for (const o of e.index.objects.values()) {
    const i = t.objects.get(o.id);
    i && n.set(o.id, {
      id: o.id,
      visible: t.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: Ei(t, o.id),
      status: Jt(i.status, i.status, 1),
      badge: Jt(i.badge, i.badge, 1),
      label: Jt(i.label, i.label, 1),
      sublabel: Jt(i.sublabel, i.sublabel, 1),
      mark: Jt(i.mark, i.mark, 1),
      pulses: t.pulse.includes(o.id) && s > 0 ? [{ phase: 0.35, opacity: s, still: !0 }] : []
    });
  }
  return n;
}
function lx(e, t, s, n, o) {
  const i = (d) => ie(s.byId.get(d), n), r = _s(n, o), a = [];
  if (e.title !== null && r > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: r }), t.title !== null) {
    const d = i("title");
    d > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: d });
  }
  const l = [];
  r > 0 && e.callouts.forEach((d, f) => l.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: r })), t.callouts.forEach((d, f) => {
    const p = s.byId.get(`callout:${String(f)}`);
    p && n < p.start || l.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: ie(p, n) });
  });
  const c = s.byId.get("camera"), h = ie(c, n), u = o === "reduced" ? { from: e.region, to: t.region, p: 1, fade: c ? h : 1 } : { from: e.region, to: t.region, p: c ? Ae(h) : 1, fade: 1 };
  return { titles: a, callouts: l, camera: u, sceneFade: 1 };
}
function cx(e, t) {
  return {
    titles: e.title !== null && t > 0 ? [{ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: t }] : [],
    callouts: t > 0 ? e.callouts.map((s, n) => ({ key: `callout:${String(e.index)}:${String(n)}`, step: e.index, at: s.at, text: s.text, opacity: t })) : [],
    camera: { from: e.region, to: e.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function lo(e, t) {
  return t === "reduced" ? 0 : Math.max(0, e) % Zt.loop / Zt.loop;
}
function hx(e) {
  const t = [];
  return e.patch.status && t.push(e.patch.status.length === Ke.length ? "status" : `status (${e.patch.status.join(", ")})`), e.patch.badge && t.push("badge"), e.patch.label && t.push("label"), e.patch.sublabel && t.push("sublabel"), t.length > 0 ? t.join(", ") : "nothing";
}
const ux = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class dx {
  constructor(t, s, n, o = {}) {
    this.index = t, this.states = s, this.sink = n, this.hooks = o;
  }
  index;
  states;
  sink;
  hooks;
  drawnSteps(t) {
    const s = [];
    for (const n of this.states) n.index >= 0 && n.drawn.has(t) && s.push(n.index);
    return s;
  }
  reason(t, s) {
    const n = this.index.get(t), o = s.objects.get(t);
    if (!n || !o) return "it does not exist";
    if (o.hidden) return "it is hidden";
    if (s.visible.has(t) && !s.drawn.has(t)) return this.hooks.drawnReason?.(t, s) ?? "it is not drawn at this step";
    const i = this.hooks.gateReason?.(t, s);
    if (i !== void 0) return i;
    for (const r of s.graph.containers(t)) {
      const a = this.index.get(r);
      if (a && !s.visible.has(r)) return `its ${a.type} ${T(r)} is ${s.objects.get(r)?.hidden ? "hidden" : "not visible"}`;
    }
    if (n.ends) {
      const r = n.ends.find((a) => !s.visible.has(a));
      if (r !== void 0) return `its end ${T(r)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(t) {
    const s = this.drawnSteps(t);
    if (s.length > 0) return `It is visible at ${tf(s)}.`;
    const n = this.states.every((i) => i.objects.get(t)?.hidden !== !1), o = this.hooks.gateHint?.(t);
    return n ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${No(o)} first.` : "It is not visible at any step.";
  }
  lineHint(t) {
    const s = ux.exec(t);
    if (!s) return;
    const [, n, o] = s;
    if (!this.index.get(n) || !this.index.get(o)) return;
    const i = this.index.linesAt(n).filter((h) => {
      const u = this.index.ends(h);
      return u !== void 0 && (u[0] === n && u[1] === o || u[0] === o && u[1] === n);
    }), r = [...this.index.types.values()].filter((h) => h.line), a = (h) => (h === void 0 ? r[0]?.noun : this.index.typeOf(h)?.noun) ?? "line";
    if (i.length === 0) return `No ${a(void 0)} joins ${T(n)} and ${T(o)}.`;
    const l = i.map((h) => {
      const u = this.index.ends(h);
      return `${T(h)} (from ${T(u?.[0] ?? "")} to ${T(u?.[1] ?? "")})`;
    }), c = a(i[0]);
    return `${i.length === 1 ? `The ${c}` : `The ${c}s`} between ${T(n)} and ${T(o)}: ${l.join(", ")}. Use ${i.length === 1 ? "its" : "one of their"} id${i.length === 1 ? "" : "s"}.`;
  }
  exists(t, s, n, o) {
    const i = this.index.get(s);
    if (!i) {
      this.sink.error(t, `No object with id ${T(s)}.`, this.lineHint(s) ?? ve(s, o ?? this.index.ids()));
      return;
    }
    const r = this.hooks.nameable?.(s, n);
    if (r !== void 0) {
      const a = typeof r == "string" ? r : r.message, l = typeof r == "string" ? void 0 : r.hint;
      this.sink.error(t, a, l ?? `Remove ${T(s)} from ${T(n)}.`);
      return;
    }
    return i;
  }
  visible(t, s, n, o) {
    const i = this.exists(t, s, o);
    if (i) {
      if (!n.drawn.has(s)) {
        this.sink.error(t, `${T(s)} is not visible at this step, so ${o === "callout" ? "a callout" : T(o)} cannot name it: ${this.reason(s, n)}.`, this.visibilityHint(s));
        return;
      }
      return i;
    }
  }
  blockedBy(t, s) {
    for (const n of s.graph.containers(t.id)) {
      const o = this.index.get(n);
      if (o && !s.placed.has(n)) return `its ${o.type} ${T(n)} is hidden`;
    }
    for (const n of t.ends ?? [])
      if (this.index.get(n) && !s.placed.has(n)) return `its end ${T(n)} is hidden`;
  }
  checkCommon(t, s) {
    const n = this.states[t], o = this.states[t + 1];
    if (!n || !o) return;
    const i = ["steps", t];
    D0(this.sink, i, s);
    const r = new Set(s.show ?? []), a = [...this.index.types.values()].filter((l) => l.hideable).map((l) => l.name);
    for (const l of ["show", "hide"])
      (s[l] ?? []).forEach((c, h) => {
        const u = [...i, l, h], d = this.exists(u, c, l);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(u, `${T(c)} is ${Vs(d.type)}, which "${l}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (l === "show") {
          n.objects.get(c)?.hidden === !1 && this.sink.warn(u, `${T(c)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, o);
          p && this.sink.error(u, `${T(c)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else r.has(c) && this.sink.error(u, `${T(c)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [l, c] of Object.entries(s.set ?? {})) {
      const h = [...i, "set", l], u = this.exists(h, l, "set"), d = u ? this.index.types.get(u.type) : void 0;
      if (!u || !d) continue;
      const f = No(Vs(u.type));
      for (const g of ["status", "badge", "label", "sublabel"]) {
        if (c[g] === void 0) continue;
        (g === "status" ? d.patch.status !== null : d.patch[g]) || this.sink.error([...h, g], `${f} has no ${T(g)} to set.`, `${f} accepts: ${hx(d)}.`);
      }
      const p = c.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${T(p)}.`, `${f} accepts the statuses ${Tt(d.patch.status)}.`);
    }
    for (const l of Object.keys(s.mark ?? {})) this.exists([...i, "mark", l], l, "mark");
    Array.isArray(s.camera) && s.camera.forEach((l, c) => this.visible([...i, "camera", c], l, o, "camera")), (s.focus ?? []).forEach((l, c) => this.visible([...i, "focus", c], l, o, "focus")), (s.pulse ?? []).forEach((l, c) => this.visible([...i, "pulse", c], l, o, "pulse")), (s.callout ?? []).forEach((l, c) => this.visible([...i, "callout", c, "at"], l.at, o, "callout"));
  }
}
class We {
  constructor(t, s, n) {
    this.index = t, this.steps = s, this.hooks = n, this.states = J0(t, s, n), this.kinds = cl(n.kinds ?? []);
  }
  index;
  steps;
  hooks;
  states;
  kinds;
  get stepCount() {
    return this.steps.length;
  }
  state(t) {
    const s = this.states[t + 1];
    if (!s) throw new RangeError(`No step ${String(t)} in this scene.`);
    return s;
  }
  context(t) {
    const s = this.hooks.gate ? this.hooks.gate.bind(this.hooks) : null, n = this.hooks.drawn ? this.hooks.drawn.bind(this.hooks) : null;
    return { index: this.index, prev: this.state(t - 1), cur: this.state(t), gate: s, drawn: n };
  }
  seeds(t) {
    const s = this.steps[t];
    if (!s) throw new RangeError(`No step ${String(t)} in this scene.`);
    const n = this.context(t);
    return [...ox(n, s), ...this.hooks.seeds?.(n, s) ?? []];
  }
  objectFrames(t, s, n, o, i) {
    const r = this.context(t), a = this.hooks.carries;
    return rx({ ...r, timeline: n, t: s, motion: o, carried: i, carries: a ? (l, c) => a(l, c, r) : void 0 });
  }
  commonFrame(t, s, n, o) {
    return lx(this.state(t - 1), this.state(t), n, s, o);
  }
  settled(t, s, n, o = !0) {
    const i = o ? _s(s, n) : 0, r = this.state(t);
    return { objects: ax({ index: this.index }, r, i), common: cx(r, i) };
  }
  refs(t) {
    return new dx(this.index, this.states, t, this.hooks);
  }
}
class En {
  objects = /* @__PURE__ */ new Map();
  duplicates = [];
  types;
  partsOf = /* @__PURE__ */ new Map();
  linesOf = /* @__PURE__ */ new Map();
  sealed = !1;
  constructor(t) {
    this.types = new Map(t.map((s) => [s.name, s]));
  }
  add(t) {
    if (this.sealed) throw new Error("The object index is sealed.");
    const s = this.objects.get(t.id);
    if (s) {
      this.duplicates.push({ id: t.id, path: t.path, first: s.path });
      return;
    }
    this.objects.set(t.id, t);
  }
  seal() {
    this.sealed = !0;
    for (const t of this.objects.values()) {
      const s = this.types.get(t.type);
      if (s && s.line !== (t.ends !== null)) throw new Error(`The object type "${s.name}" is ${s.line ? "a line, so" : "not a line, so"} "${t.id}" must ${s.line ? "have" : "not have"} ends.`);
      for (const n of t.containers) this.partsOf.set(n, [...this.partsOf.get(n) ?? [], t.id]);
      if (t.ends)
        for (const n of new Set(t.ends)) this.linesOf.set(n, [...this.linesOf.get(n) ?? [], t.id]);
    }
    return this;
  }
  get(t) {
    return this.objects.get(t);
  }
  typeOf(t) {
    const s = this.objects.get(t);
    return s ? this.types.get(s.type) : void 0;
  }
  ids() {
    return this.objects.keys();
  }
  containers(t) {
    return this.objects.get(t)?.containers ?? [];
  }
  ends(t) {
    return this.objects.get(t)?.ends ?? void 0;
  }
  parts(t) {
    return this.partsOf.get(t) ?? [];
  }
  linesAt(t) {
    return this.linesOf.get(t) ?? [];
  }
  order(t) {
    return this.objects.get(t)?.order ?? 1 / 0;
  }
}
const fx = [
  { name: "node", line: !1, hideable: !0, patch: { status: Ke, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: $l, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], px = "";
function an(e) {
  return e ?? px;
}
class El {
  constructor(t) {
    this.scene = t, this.addLevel(t, null, 0, []), this.index.seal();
    for (const s of this.index.objects.values()) {
      if (s.type !== "edge" || !s.ends) continue;
      const n = Wr(s.ends[0], s.ends[1]);
      this.edgesByPair.set(n, [...this.edgesByPair.get(n) ?? [], s.id]);
    }
  }
  scene;
  index = new En(fx);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(t, s, n, o) {
    const i = { owner: s, direction: t.direction, depth: n, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(an(s), i);
    const r = s === null ? [] : [s], a = { level: s, levelDepth: n, group: null, kind: null, style: null, hasInside: !1, sublabel: null, ends: null };
    t.nodes.forEach((l, c) => {
      const h = [...o, "nodes", c];
      this.index.add({
        ...a,
        id: l.id,
        type: "node",
        order: this.order++,
        path: h,
        containers: l.group !== void 0 ? [l.group, ...r] : [...r],
        group: l.group ?? null,
        kind: l.kind,
        hasInside: l.inside !== void 0,
        label: l.label,
        sublabel: l.sublabel ?? null,
        hidden: l.hidden ?? !1,
        change: l.change ?? null,
        node: l
      }), i.nodes.includes(l.id) || i.nodes.push(l.id), l.inside && this.addLevel(l.inside, l.id, n + 1, [...h, "inside"]);
    }), t.edges.forEach((l, c) => {
      this.index.add({
        ...a,
        id: l.id,
        type: "edge",
        order: this.order++,
        path: [...o, "edges", c],
        containers: [...r],
        ends: [l.from, l.to],
        style: l.style,
        label: l.label ?? null,
        hidden: l.hidden ?? !1,
        change: l.change ?? null,
        edge: l
      }), i.edges.includes(l.id) || i.edges.push(l.id);
    }), t.groups.forEach((l, c) => {
      this.index.add({
        ...a,
        id: l.id,
        type: "group",
        order: this.order++,
        path: [...o, "groups", c],
        containers: [...r],
        label: l.label,
        hidden: l.hidden ?? !1,
        change: l.change ?? null,
        groupDef: l
      }), i.groups.includes(l.id) || i.groups.push(l.id);
    });
  }
  get objects() {
    return this.index.objects;
  }
  get(t) {
    return this.index.get(t);
  }
  level(t) {
    return this.levels.get(an(t));
  }
  ancestors(t) {
    const s = [];
    let n = this.index.get(t)?.level ?? null, o = 0;
    for (; n !== null && o++ < 16; )
      s.unshift(n), n = this.index.get(n)?.level ?? null;
    return s;
  }
  edgesJoining(t, s) {
    return [...this.edgesByPair.get(Wr(t, s)) ?? [], ...this.edgesByPair.get(Wr(s, t)) ?? []].sort((n, o) => this.index.order(n) - this.index.order(o));
  }
  nodeCount() {
    let t = 0;
    for (const s of this.index.objects.values()) s.type === "node" && t++;
    return t;
  }
}
function Wr(e, t) {
  return `${e}\0${t}`;
}
function _e(e) {
  return e.openPath[e.openPath.length - 1] ?? null;
}
function pn(e, t, s) {
  const n = _e(s);
  if (n === null) return !1;
  const o = e.get(t);
  return o?.type === "edge" && o.level === (e.get(n)?.level ?? null) && o.ends !== null && (o.ends[0] === n || o.ends[1] === n);
}
function gx(e, t, s) {
  const n = _e(s);
  return n === null || t === n || e.get(t)?.level === n ? !0 : pn(e, t, s);
}
function of(e, t) {
  return t === null || !e.get(t) ? [] : [...e.ancestors(t), t];
}
function mx(e, t, s) {
  const n = [];
  for (let o = 0; o + 1 < t.length; o++) {
    const i = t[o] ?? "", r = t[o + 1] ?? "", a = e.edgesJoining(i, r).filter((h) => s.has(h)), c = a.find((h) => e.get(h)?.ends?.[0] === i) ?? a[0] ?? null;
    n.push({ from: i, to: r, edge: c, forward: c === null ? !0 : e.get(c)?.ends?.[0] === i });
  }
  return n;
}
function Qc(e, t) {
  const s = of(e, t);
  return { open: t, openPath: s, openNodes: new Set(s) };
}
function rf(e) {
  return {
    initial: () => Qc(e, null),
    lasting: (t, s) => s.open === void 0 ? t : Qc(e, s.open),
    moment: (t, s) => ({
      packets: (t?.send ?? []).map((n, o) => ({
        index: o,
        path: [...n.path],
        hops: mx(e, n.path, s.drawn),
        label: n.label ?? null,
        tone: n.tone,
        withPrevious: n.with === "previous" && o > 0
      }))
    }),
    gate: (t, s) => {
      const n = e.get(t)?.level ?? null;
      return n === null || s.openNodes.has(n);
    },
    region: (t, s) => {
      const n = s.openPath[s.openPath.length - 1];
      return t === "all" && n !== void 0 ? { kind: "open", id: n } : null;
    },
    resetsCamera: (t, s) => t.open !== s.open,
    gateReason: (t, s) => {
      const n = e.get(t)?.level ?? null;
      if (n !== null && s.visible.has(n) && !s.lasting.openNodes.has(n)) return `it is inside ${T(n)}, which is not open`;
    },
    gateHint: (t) => {
      const s = e.ancestors(t), n = s[s.length - 1];
      return n === void 0 ? void 0 : `open ${T(n)} with "open"`;
    },
    drawn: (t, s) => gx(e, t, s),
    drawnReason: (t, s) => {
      const n = s.lasting.openPath[s.lasting.openPath.length - 1];
      return n === void 0 ? void 0 : `while ${T(n)} is open, only its inside and its own edges are drawn`;
    },
    seeds: (t) => {
      const { prev: s, cur: n } = t, o = [];
      if (s.lasting.open !== n.lasting.open) {
        const i = s.lasting.openPath.filter((a) => !n.lasting.openNodes.has(a)).reverse(), r = n.lasting.openPath.filter((a) => !s.lasting.openNodes.has(a));
        o.push({ id: "open", kind: "open", targets: [...i, ...r], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
      }
      for (const i of n.moment.packets)
        o.push({
          id: `packet:${String(i.index)}`,
          kind: "packet",
          targets: [...new Set(i.path)],
          stepOrder: i.index,
          sceneOrder: 0,
          timing: { at: "packet", duration: Zt.packetPerEdge * Math.max(1, i.path.length - 1), withPrevious: i.withPrevious, arrives: i.path[i.path.length - 1] ?? null }
        });
      return o;
    }
  };
}
function xs(e) {
  return e === null ? "at the top level" : `inside ${T(e)}`;
}
function bx(e) {
  const t = [], s = (n, o, i, r) => {
    t.push({ level: n, owner: o, depth: i, path: r }), n.nodes.forEach((a, l) => {
      a.inside && s(a.inside, a.id, i + 1, [...r, "nodes", l, "inside"]);
    });
  };
  return s(e, null, 0, []), t;
}
function af(e, t, s) {
  H0(s, t, e.edges ?? []), e.nodes.forEach((n, o) => {
    n.inside && af(n.inside, [...t, "nodes", o, "inside"], s);
  });
}
function vx(e, t, s) {
  for (const o of e.index.duplicates)
    s.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${as(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of bx(t)) {
    const i = o.level.nodes.map((a) => a.id), r = o.level.groups.map((a) => a.id);
    o.depth > st.insideDepth.hard ? s.error(o.path, `Inner flows nest at most ${String(st.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > st.insideDepth.recommended && s.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), Qe(s, [...o.path, "nodes"], o.level.nodes.length, st.nodesPerLevel, "nodes on one level"), Qe(s, [...o.path, "edges"], o.level.edges.length, st.edgesPerLevel, "edges on one level"), Qe(s, [...o.path, "groups"], o.level.groups.length, st.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, l) => {
      const c = [...o.path, "nodes", l];
      if (ue(s, c, a), a.group !== void 0) {
        const h = e.get(a.group);
        !h || h.type !== "group" ? s.error([...c, "group"], `No group with id ${T(a.group)} ${xs(o.owner)}.`, ve(a.group, r) ?? (r.length > 0 ? `Groups here: ${Tt(r)}.` : `Add the group to "groups" ${xs(o.owner)}.`)) : h.level !== o.owner && s.error([...c, "group"], `The group ${T(a.group)} is ${xs(h.level)}, but this node is ${xs(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, l) => {
      const c = [...o.path, "edges", l];
      ue(s, c, a);
      for (const h of ["from", "to"]) {
        const u = a[h], d = e.get(u);
        d ? d.type !== "node" ? s.error([...c, h], `${T(u)} is ${Vs(d.type)}, not a node.`, "Edges join nodes.") : d.level !== o.owner && s.error([...c, h], `The node ${T(u)} is ${xs(d.level)}, but this edge is ${xs(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : s.error([...c, h], `No node with id ${T(u)}.`, ve(u, i) ?? `Nodes ${xs(o.owner)}: ${Tt(i)}.`);
      }
      a.from === a.to && s.error([...c, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, l) => ue(s, [...o.path, "groups", l], a));
  }
  const n = e.nodeCount();
  Qe(s, ["nodes"], n, st.nodesPerScene, "nodes in the scene, all levels together");
}
class wx {
  constructor(t, s) {
    this.model = t, this.refs = s;
  }
  model;
  refs;
  check(t) {
    const s = this.model.scene.steps[t], n = this.refs.states[t + 1];
    if (!s || !n) return;
    const o = ["steps", t];
    if (this.refs.checkCommon(t, s), s.open !== void 0 && s.open !== null) {
      const r = [...this.model.objects.values()].filter((l) => l.hasInside).map((l) => l.id), a = this.refs.exists([...o, "open"], s.open, "open", r);
      a && !this.model.get(s.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${T(s.open)} has no "inside", so it cannot be opened.`, r.length > 0 ? `Nodes that can be opened: ${Tt(r)}.` : 'Give the node an "inside" flow first.') : a && !n.visible.has(s.open) && this.refs.sink.error([...o, "open"], `${T(s.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(s.open, n)}.`, this.refs.visibilityHint(s.open));
    }
    const i = s.send ?? [];
    i.length > st.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(i.length)} packets in one step; up to ${String(st.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), i.forEach((r, a) => this.checkPacket([...o, "send", a], r, a, n));
  }
  checkPacket(t, s, n, o) {
    const i = this.refs.sink;
    Ht(i, [...t, "label"], s.label, st.packetLabel, "The packet label"), n === 0 && s.with !== void 0 && i.error([...t, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const r = this.model.get(s.path[0] ?? ""), a = r?.type === "node" ? r.level : void 0, l = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let c = !0;
    if (s.path.forEach((h, u) => {
      const d = [...t, "path", u], f = this.model.get(h);
      if (!f) {
        i.error(d, `No node with id ${T(h)}.`, ve(h, l)), c = !1;
        return;
      }
      if (f.type !== "node") {
        i.error(d, `${T(h)} is ${Vs(f.type)}, not a node.`, "A packet path lists nodes."), c = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        i.error(d, `${T(h)} is ${xs(f.level)}, but the packet starts ${xs(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), c = !1;
        return;
      }
      if (u > 0 && s.path[u - 1] === h) {
        i.error(d, `The path visits ${T(h)} twice in a row.`, "Remove the repeated id."), c = !1;
        return;
      }
      o.drawn.has(h) || (i.error(d, `${T(h)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(h, o)}.`, this.refs.visibilityHint(h)), c = !1);
    }), !!c)
      for (let h = 0; h + 1 < s.path.length; h++) {
        const u = s.path[h] ?? "", d = s.path[h + 1] ?? "", f = this.model.edgesJoining(u, d);
        f.some((p) => o.drawn.has(p)) || (f.length > 0 ? i.error([...t, "path", h + 1], `The edge between ${T(u)} and ${T(d)} is not visible at this step.`, `Show ${T(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : i.error([...t, "path", h + 1], `No edge joins ${T(u)} and ${T(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function yx(e, t, s) {
  const n = s.sink;
  af(e, [], n);
  const o = new El(t);
  vx(o, t, n), Ht(n, ["title"], t.title, st.sceneTitle, "The title"), Ht(n, ["summary"], t.summary, st.summary, "The summary"), On(n, t.steps.length, s.inDeck);
  const i = new We(o.index, t.steps, rf(o)), r = new wx(o, i.refs(n));
  return t.steps.forEach((a, l) => r.check(l)), { model: o, states: i.states };
}
function xx(e, t) {
  const s = 1 - t, n = s * s * s, o = 3 * s * s * t, i = 3 * s * t * t, r = t * t * t;
  return { x: n * e[0].x + o * e[1].x + i * e[2].x + r * e[3].x, y: n * e[0].y + o * e[1].y + i * e[2].y + r * e[3].y };
}
class co {
  points;
  lengths;
  length;
  constructor(t) {
    this.points = t.length > 0 ? t : [{ x: 0, y: 0 }], this.lengths = [0];
    let s = 0;
    for (let n = 1; n < this.points.length; n++) {
      const o = this.points[n - 1], i = this.points[n];
      s += Math.hypot(i.x - o.x, i.y - o.y), this.lengths.push(s);
    }
    this.length = s;
  }
  at(t) {
    const s = Math.max(0, Math.min(1, t)) * this.length;
    let n = 0, o = this.lengths.length - 1;
    for (; n < o - 1; ) {
      const u = n + o >> 1;
      (this.lengths[u] ?? 0) <= s ? n = u : o = u;
    }
    const i = this.points[n], r = this.points[o] ?? i, a = this.lengths[n] ?? 0, c = (this.lengths[o] ?? a) - a, h = c > 0 ? (s - a) / c : 0;
    return { point: { x: i.x + (r.x - i.x) * h, y: i.y + (r.y - i.y) * h }, angle: Math.atan2(r.y - i.y, r.x - i.x) };
  }
}
function _l(e, t = 16) {
  const s = [];
  return e.forEach((n, o) => {
    for (let i = o === 0 ? 0 : 1; i <= t; i++) s.push(xx(n, i / t));
  }), s;
}
function ce(e) {
  if (e.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let t = 1 / 0, s = 1 / 0, n = -1 / 0, o = -1 / 0;
  for (const i of e)
    t = Math.min(t, i.x), s = Math.min(s, i.y), n = Math.max(n, i.x + i.width), o = Math.max(o, i.y + i.height);
  return { x: t, y: s, width: n - t, height: o - s };
}
function mt(e, t) {
  return { x: e.x - t, y: e.y - t, width: e.width + 2 * t, height: e.height + 2 * t };
}
function kx(e, t) {
  let s = [e];
  for (const n of t) {
    const o = [];
    for (const i of s) {
      const r = Math.max(i.x, n.x), a = Math.max(i.y, n.y), l = Math.min(i.x + i.width, n.x + n.width), c = Math.min(i.y + i.height, n.y + n.height);
      if (l <= r || c <= a) {
        o.push(i);
        continue;
      }
      a > i.y && o.push({ x: i.x, y: i.y, width: i.width, height: a - i.y }), c < i.y + i.height && o.push({ x: i.x, y: c, width: i.width, height: i.y + i.height - c }), r > i.x && o.push({ x: i.x, y: a, width: r - i.x, height: c - a }), l < i.x + i.width && o.push({ x: l, y: a, width: i.x + i.width - l, height: c - a });
    }
    s = o;
  }
  return s;
}
function zn(e, t) {
  const s = Math.min(e.x + e.width, t.x + t.width) - Math.max(e.x, t.x), n = Math.min(e.y + e.height, t.y + t.height) - Math.max(e.y, t.y);
  return s > 0 && n > 0 ? s * n : 0;
}
function ui(e, t, s) {
  if (e === 0) return t >= 0;
  const n = t / e;
  if (e < 0) {
    if (n > s[1]) return !1;
    n > s[0] && (s[0] = n);
  } else {
    if (n < s[0]) return !1;
    n < s[1] && (s[1] = n);
  }
  return !0;
}
const As = [0, 1];
function po(e, t, s, n, o) {
  const i = o.x + o.width, r = o.y + o.height;
  if (e < o.x && s < o.x || e > i && s > i || t < o.y && n < o.y || t > r && n > r) return !1;
  const a = s - e, l = n - t;
  return As[0] = 0, As[1] = 1, !ui(-a, e - o.x, As) || !ui(a, i - e, As) || !ui(-l, t - o.y, As) || !ui(l, r - t, As) ? !1 : As[1] - As[0] > 0.02;
}
const Ve = { settle: 0.08, inside: 0.5, lead: 300, tail: 300, bend: 0.4, turn: 3, curve: 12, probe: 6, far: 1e9 };
function th(e, t) {
  const s = Math.hypot(t.x - e.x, t.y - e.y);
  return s > 0 ? { x: (t.x - e.x) / s, y: (t.y - e.y) / s } : { x: 1, y: 0 };
}
function Zn(e, t) {
  const s = new co([...e]), n = s.length;
  return t ? th(s.at(Math.max(0, n - Ve.probe) / Math.max(1, n)).point, s.at(1).point) : th(s.at(0).point, s.at(Math.min(n, Ve.probe) / Math.max(1, n)).point);
}
function js(e, t, s) {
  return Math.abs(e.x) * (t / 2) + Math.abs(e.y) * (s / 2);
}
function $x(e, t, s, n, o) {
  const i = Math.hypot(s.x - e.x, s.y - e.y), r = Math.max(Ve.bend * i, o), a = { x: e.x + t.x * r, y: e.y + t.y * r }, l = { x: s.x - n.x * r, y: s.y - n.y * r }, c = [];
  for (let h = 1; h < Ve.curve; h++) {
    const u = h / Ve.curve, d = 1 - u, f = d * d * d, p = 3 * d * d * u, g = 3 * d * u * u, b = u * u * u;
    c.push({ x: f * e.x + p * a.x + g * l.x + b * s.x, y: f * e.y + p * a.y + g * l.y + b * s.y });
  }
  return c;
}
function eh(e, t) {
  return t >= 2 * e ? e : Math.max(0, t - e);
}
function xa(e, t) {
  const s = Mt((t + e.ein - e.a) / (2 * e.ein)), n = Mt((t + e.eout - e.b) / (2 * e.eout));
  return Math.max(0, s - n);
}
function Mx(e) {
  const t = Mt(e);
  return t * t * (3 - 2 * t);
}
function Sx(e, t) {
  return e.peak > 0 ? Mx(xa(e, t) / e.peak) : 0;
}
function Ox(e) {
  const { path: t, lines: s, width: n, height: o } = e;
  if (s.length === 0 || s.length !== t.length - 1) return null;
  const i = s[0], r = s[s.length - 1], a = i[0], l = Zn(i, !1), c = js(l, n, o), h = e.room(t[0] ?? "", a, { x: -l.x, y: -l.y }), u = r[r.length - 1], d = Zn(r, !0), f = js(d, n, o), p = e.room(t[t.length - 1] ?? "", u, d), g = eh(c, h), b = eh(f, p), m = sh(e, g, b), x = Ae(Ve.settle), M = x * m.weighted / (1 - 2 * x), w = Math.max(0, Math.min(M, h - c - g)), v = Math.max(0, Math.min(M, p - f - b));
  return { ...w > 0 || v > 0 ? sh(e, g + w, b + v) : m, fadeIn: c - g, fadeOut: f - b };
}
function sh(e, t, s) {
  const { path: n, lines: o, width: i, height: r } = e, a = [];
  let l = 0;
  const c = (P) => {
    const W = a[a.length - 1];
    if (W) {
      const N = Math.hypot(P.x - W.x, P.y - W.y);
      if (N < 1e-6) return;
      l += N;
    }
    a.push(P);
  }, h = () => l, u = o[0], d = u[0], f = Zn(u, !1), p = js(f, i, r);
  c({ x: d.x - f.x * t, y: d.y - f.y * t });
  const g = [], b = [];
  o.forEach((P, W) => {
    const N = P[0], at = P[P.length - 1];
    if (W > 0) {
      const V = g[W - 1], q = Zn(P, !1), it = Ve.turn * Math.max(js(V.d, i, r), js(q, i, r)), Q = V.d.x * q.x + V.d.y * q.y < -0.5;
      for (const lt of $x(V.p, V.d, N, q, Q ? it : 0)) c(lt);
    }
    c(N), b.push({ p: N, d: Zn(P, !1), at: h() });
    for (const V of P) c(V);
    g.push({ p: at, d: Zn(P, !0), at: h() });
  });
  const m = g[g.length - 1], x = js(m.d, i, r);
  c({ x: m.p.x + m.d.x * s, y: m.p.y + m.d.y * s });
  const M = new co(a), w = 0, v = M.length, k = [], E = b[0];
  k.push({ node: n[0] ?? "", a: -1e9, b: E.at, ein: p, eout: p, peak: 1, first: !0, last: !1 });
  for (let P = 1; P < n.length - 1; P++) {
    const W = g[P - 1], N = b[P];
    k.push({ node: n[P] ?? "", a: W.at, b: N.at, ein: js(W.d, i, r), eout: js(N.d, i, r), peak: 1, first: !1, last: !1 });
  }
  k.push({ node: n[n.length - 1] ?? "", a: m.at, b: Ve.far, ein: x, eout: x, peak: 1, first: !1, last: !0 });
  for (const P of k) {
    let W = 0;
    const N = Math.max(w, P.a - P.ein), at = Math.min(v, P.b + P.eout);
    for (let V = N; V <= at; V += 1) W = Math.max(W, xa(P, V));
    W = Math.max(W, xa(P, at)), P.peak = W;
  }
  const S = [];
  for (const P of k) {
    if (P.first || P.last) continue;
    const W = P.a + P.ein, N = P.b - P.eout;
    N > W && S.push({ from: W, to: N });
  }
  const z = [];
  let O = w, R = 0;
  for (const P of S)
    P.from > O && (z.push({ from: O, to: P.from, weight: 1, at: R }), R += P.from - O), z.push({ from: P.from, to: P.to, weight: Ve.inside, at: R }), R += (P.to - P.from) * Ve.inside, O = P.to;
  return v > O && (z.push({ from: O, to: v, weight: 1, at: R }), R += v - O), { line: M, start: w, end: v, spans: k, stretches: z, weighted: R, fadeIn: 0, fadeOut: 0 };
}
function Ex(e, t) {
  const s = Mt(t) * e.weighted;
  let n = e.stretches[0];
  for (const o of e.stretches) s >= o.at - 1e-9 && (n = o);
  return n ? Math.min(n.to, n.from + (s - n.at) / n.weight) : e.start;
}
function _x(e, t, s, n) {
  const o = Ex(e, t), i = /* @__PURE__ */ new Map();
  for (const l of e.spans) {
    let c = Sx(l, o);
    l.first && (c *= Mt(s)), l.last && n < 1 && (c = Mt(n)), c > (i.get(l.node) ?? 0) && i.set(l.node, c);
  }
  let r = 1;
  n < 1 ? r = 0 : (e.fadeIn > 0 && (r = Math.min(r, Mt((o - e.start) / e.fadeIn))), e.fadeOut > 0 && (r = Math.min(r, Mt((e.end - o) / e.fadeOut))));
  const a = e.line.length;
  return { point: e.line.at(a > 0 ? o / a : 0).point, opacity: r, lights: i };
}
function nh(e, t, s) {
  return pn(e, t, s) ? _e(s) : null;
}
function Tl(e, t, s, n, o) {
  const i = /* @__PURE__ */ new Map();
  if (_e(t) === null && _e(s) === null) return i;
  for (const r of e.objects.values()) {
    if (r.type !== "edge") continue;
    const a = nh(e, r.id, t), l = nh(e, r.id, s);
    if (a === null && l === null) continue;
    const c = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (u, d) => {
      u === null ? c.line += d : c.stubs.set(u, (c.stubs.get(u) ?? 0) + d);
    };
    a === l ? h(l, 1) : (h(a, n), h(l, o)), i.set(r.id, c);
  }
  return i;
}
function lf(e, t, s, n, o, i) {
  const r = Math.max(0, n), a = t.state(s - 1), l = t.state(s), c = o.byId.get("open"), h = c ? ie(c, r) : 1, u = t.objectFrames(s, r, o, i, (w, v) => i === "reduced" ? h : Mt(v ? 2 * h - 1 : 2 * h)), d = /* @__PURE__ */ new Map();
  for (const w of e.objects.values()) {
    if (!w.hasInside) continue;
    const v = a.lasting.openNodes.has(w.id), k = l.lasting.openNodes.has(w.id);
    let E = k ? 1 : 0;
    c && v !== k && (i === "reduced" ? E = k ? h : 1 - h : E = k ? Ae(Mt(2 * h)) : 1 - Ae(Mt(2 * h - 1))), d.set(w.id, E);
  }
  const f = c ? i === "reduced" ? 1 - h : 1 - Mt(2 * h) : 0, p = c ? i === "reduced" ? h : Mt(2 * h - 1) : 1, g = Tl(e, a.lasting, l.lasting, f, p), b = /* @__PURE__ */ new Map(), m = [], x = [];
  for (const w of l.moment.packets) {
    const v = o.byId.get(`packet:${String(w.index)}`);
    if (!v) continue;
    const k = e.get(w.path[0] ?? "")?.level ?? null, E = { key: `packet:${String(w.index)}`, level: k, hops: w.hops, label: w.label, tone: w.tone };
    if (i === "reduced") {
      if (r < v.start) continue;
      const z = Mt((r - v.start) / Zt.reduced);
      m.push({ ...E, fraction: 1, opacity: z, still: !0, lead: 1, tail: 1 });
      for (const O of w.hops) O.edge !== null && b.set(O.edge, Math.max(b.get(O.edge) ?? 0, z));
      continue;
    }
    const S = Hg(o, v, r);
    S !== null && (S < v.duration ? m.push({ ...E, fraction: Ae(S / v.duration), opacity: 1, still: !1, lead: Mt(S / Ve.lead), tail: 1 }) : S < v.duration + Ve.tail && x.push({ ...E, fraction: 1, opacity: 0, still: !1, lead: 1, tail: 1 - (S - v.duration) / Ve.tail }));
  }
  let M = i === "full" && (m.length > 0 || o.packetSpan !== null || l.pulse.length > 0);
  if (i === "full" && !M) {
    for (const [w, v] of l.objects)
      if (v.status === "busy" && l.drawn.has(w)) {
        M = !0;
        break;
      }
  }
  return {
    common: t.commonFrame(s, r, o, i),
    loops: M,
    step: s,
    t: r,
    motion: i,
    objects: u,
    open: d,
    forms: g,
    highlight: b,
    packets: m,
    landings: x,
    busyPhase: lo(r, i)
  };
}
function ka(e, t, s, n, o, i) {
  const r = t.state(s), a = t.settled(s, n, o, i), l = /* @__PURE__ */ new Map();
  for (const c of e.objects.values()) c.hasInside && l.set(c.id, r.lasting.openNodes.has(c.id) ? 1 : 0);
  return { common: a.common, step: s, t: 0, motion: o, objects: a.objects, open: l, forms: Tl(e, r.lasting, r.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], landings: [], busyPhase: 0 };
}
function Tx(e, t, s, n) {
  if (n === s.lasting) return s;
  const o = t.gate, i = o ? (p) => o(p, n) : null, r = sf(e, t, n), a = (p) => r.containers(p), l = Ui(e, s.objects, i, a), c = i ? Ui(e, s.objects, null, a) : l, h = t.drawn, u = h ? new Set([...l].filter((p) => h(p, n, l))) : l, f = t.region?.(s.camera, n) ?? null ?? (s.camera === "all" ? { kind: "all" } : { kind: "ids", ids: [...s.camera] });
  return { ...s, visible: l, placed: c, drawn: u, graph: r, region: f, emphasis: ef(s.focus, r, l), lasting: n };
}
const $a = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', cf = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', j = {
  label: { size: 13, weight: 600, family: "sans", line: 17 },
  sublabel: { size: 12, weight: 400, family: "sans", line: 15 },
  sublabelMono: { size: 12, weight: 400, family: "mono", line: 15 },
  edgeLabel: { size: 13, weight: 500, family: "sans", line: 17 },
  groupLabel: { size: 13, weight: 600, family: "sans", line: 16 },
  badge: { size: 12, weight: 600, family: "sans", line: 14 },
  packet: { size: 13, weight: 600, family: "sans", line: 15 },
  callout: { size: 12.5, weight: 400, family: "sans", line: 17 },
  title: { size: 15, weight: 600, family: "sans", line: 20 },
  frameTitle: { size: 13, weight: 600, family: "sans", line: 17 },
  stubName: { size: 13, weight: 600, family: "sans", line: 17 }
}, zx = 0.31;
function Te(e) {
  return zx * e;
}
function Ma(e) {
  return `${e.italic ? "italic " : ""}${String(e.weight)} ${String(e.size)}px ${e.family === "mono" ? cf : $a}`;
}
function hf(e) {
  return /[/._#:(){}<>=@[\]]/.test(e) || /^[a-z0-9_-]+$/.test(e);
}
const Vi = "http://www.w3.org/2000/svg", oh = /* @__PURE__ */ new WeakMap();
function $(e) {
  return (Math.round(e * 100) / 100).toString();
}
function C(e, t, s) {
  let n = oh.get(e);
  n || (n = /* @__PURE__ */ new Map(), oh.set(e, n));
  const o = s === null ? null : typeof s == "number" ? $(s) : s, i = n.get(t);
  if (o === null) {
    if (i === void 0) return;
    n.delete(t), e.removeAttribute(t);
    return;
  }
  i !== o && (n.set(t, o), e.setAttribute(t, o));
}
function L(e, t) {
  const s = t >= 0.999 ? 1 : t <= 1e-3 ? 0 : t;
  C(e, "opacity", s === 1 ? null : s), C(e, "visibility", s === 0 ? "hidden" : null);
}
function Jo(e, t) {
  e.textContent !== t && (e.textContent = t);
}
function y(e, t, s = {}, n) {
  const o = e.createElementNS(Vi, t);
  for (const [i, r] of Object.entries(s)) C(o, i, r);
  return n && n.appendChild(o), o;
}
function Qt(e, t, s = 1) {
  const n = `translate(${$(e)} ${$(t)})`;
  return Math.abs(s - 1) < 1e-6 ? n : `${n} scale(${(Math.round(s * 1e5) / 1e5).toString()})`;
}
function pe(e, t, s, n) {
  const o = { d: s };
  return n && (o.class = n), y(e, "path", o, t);
}
function uf(e, t) {
  const s = y(e, "g", { class: "rv-kind" });
  switch (t) {
    case "service":
      pe(e, s, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), y(e, "circle", { cx: 8, cy: 8, r: 2.1 }, s);
      break;
    case "function":
      pe(e, s, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), pe(e, s, "M4.6 6.6H10");
      break;
    case "worker":
      pe(e, s, "M13 8A5 5 0 1 1 11.4 4.4"), pe(e, s, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      pe(e, s, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      y(e, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, s), pe(e, s, "M1.8 5.8H14.2");
      break;
    case "database":
      pe(e, s, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), pe(e, s, "M6.2 3.2V12.8");
      break;
    case "cache":
      pe(e, s, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      y(e, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, s), pe(e, s, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      y(e, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, s), y(e, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, s), y(e, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, s);
      break;
    case "file":
      pe(e, s, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      y(e, "circle", { cx: 8, cy: 8, r: 6.2 }, s), pe(e, s, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      y(e, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, s);
      break;
  }
  return s;
}
function _n(e, t) {
  const s = y(e, "g", { class: `rv-status rv-status-${t}` }), n = [];
  switch (t) {
    case "active":
      y(e, "circle", { r: 6, class: "rv-chip-accent" }, s);
      break;
    case "busy":
      y(e, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, s);
      for (let o = 0; o < 3; o++) n.push(y(e, "circle", { cx: -6 + o * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, s));
      break;
    case "ok":
      y(e, "circle", { r: 8, class: "rv-chip" }, s), pe(e, s, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      y(e, "circle", { r: 8, class: "rv-chip-strong" }, s), pe(e, s, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      y(e, "circle", { r: 8, class: "rv-chip" }, s), pe(e, s, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: s, dots: n };
}
function qe(e, t) {
  const s = y(e, "g", { class: `rv-markglyph rv-markglyph-${t}` });
  switch (t) {
    case "added":
      y(e, "circle", { r: 7.5, class: "rv-chip-accent" }, s), pe(e, s, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      y(e, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, s), pe(e, s, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      y(e, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, s), pe(e, s, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return s;
}
function Rx(e) {
  const t = y(e, "g", { class: "rv-open-sign" });
  y(e, "circle", { r: 8, class: "rv-chip" }, t);
  for (const [s, n] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    y(e, "rect", { x: s, y: n, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, t);
  return t;
}
function Cx(e) {
  const t = y(e, "g", { class: "rv-chevron" });
  return y(e, "circle", { r: 7.5, class: "rv-chip-accent" }, t), pe(e, t, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), t;
}
const Ax = 0.72, vs = { height: 19, pad: 16, overhang: 8 };
function qt(e, t) {
  return Math.ceil(t.width(e, j.badge)) + vs.pad;
}
function Ot(e, t) {
  return (e.from === t ? 1 - e.p : 0) + (e.to === t ? e.p : 0);
}
function Xt(e) {
  return 1 - (1 - Ax) * e.dim;
}
function At(e, t, s, n, o) {
  const i = Math.min(o, s / 2, n / 2);
  return `M${$(e + i)} ${$(t)}H${$(e + s - i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + s)} ${$(t + i)}V${$(t + n - i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + s - i)} ${$(t + n)}H${$(e + i)}A${$(i)} ${$(i)} 0 0 1 ${$(e)} ${$(t + n - i)}V${$(t + i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + i)} ${$(t)}Z`;
}
const It = {
  status: (e) => e === "busy" ? { w: 12, h: 7 } : e === "active" ? { w: 6, h: 6 } : { w: 8, h: 8 },
  mark: () => ({ w: 7.5, h: 7.5 }),
  open: { w: 8, h: 8 }
};
function df(e, t, s, n = 1) {
  const o = s.w * n, i = s.h * n;
  return { rect: { x: e - o, y: t - i, width: 2 * o, height: 2 * i }, radius: Math.min(o, i) };
}
function vt(e) {
  return e.from === e.to ? [[e.from, 0], [e.to, 1]] : [[e.from, 1 - e.p], [e.to, e.p]];
}
const go = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class ye {
  constructor(t, s, n = "rv-ring") {
    this.doc = t, this.parent = s, this.cls = n;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(t, s) {
    for (; this.paths.length < t.length; ) this.paths.push(y(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((n, o) => {
      const i = t[o];
      if (!i) {
        L(n, 0);
        return;
      }
      const r = i.still ? go.still : go.start + go.grow * i.phase, a = s(r);
      C(n, "d", a.d), C(n, "transform", a.transform ?? null), L(n, (i.still ? go.alphaStill : go.alpha * (1 - i.phase)) * i.opacity);
    });
  }
}
class we {
  constructor(t, s, n, o) {
    this.doc = t, this.order = n, this.build = o, this.group = y(t, "g", {}, s);
  }
  doc;
  order;
  build;
  group;
  cache = /* @__PURE__ */ new Map();
  shown = null;
  get(t) {
    let s = this.cache.get(t);
    if (!s) {
      const n = this.build(this.doc, t);
      if (!n) return null;
      s = n;
      const o = this.order.indexOf(t);
      let i = null, r = 1 / 0;
      for (const [a, l] of this.cache) {
        const c = this.order.indexOf(a);
        c > o && c < r && (i = l.element, r = c);
      }
      this.group.insertBefore(s.element, i), this.cache.set(t, s);
    }
    return s;
  }
  draw(t, s, n) {
    C(this.group, "transform", `${Qt(s.x, s.y, s.scale)}${s.rotate ? ` rotate(${$(s.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    t.from !== null && t.p < 1 && o.set(t.from, (o.get(t.from) ?? 0) + (1 - t.p)), t.to !== null && t.p > 0 && o.set(t.to, (o.get(t.to) ?? 0) + t.p);
    for (const [i, r] of this.cache) o.has(i) || L(r.element, 0);
    this.shown = { x: s.x, y: s.y, scale: s.scale, keys: [...o.keys()] };
    for (const [i, r] of o) {
      const a = this.get(i);
      a && (L(a.element, r), a.dots.forEach((l, c) => {
        const h = Math.sin(2 * Math.PI * (n - c * 0.16));
        C(l, "cy", n === 0 ? 0 : -1.6 * Math.max(0, h)), L(l, n === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
      }));
    }
  }
  cover(t, s = 0, n = 0, o = 1) {
    const i = this.shown;
    if (!i || o <= 0) return null;
    let r = 0, a = 0;
    for (const l of i.keys) {
      if (!this.get(l)) continue;
      const c = t(l);
      c && (r = Math.max(r, c.w), a = Math.max(a, c.h));
    }
    return r > 0 && a > 0 ? df(i.x + s, i.y + n, { w: r, h: a }, i.scale) : null;
  }
}
class es {
  constructor(t, s, n) {
    this.env = n, this.group = y(t, "g", {}, s);
    for (let o = 0; o < 2; o++) {
      const i = y(t, "g", {}, this.group), r = y(t, "rect", { class: "rv-badge-box", height: vs.height, y: -19 / 2, rx: vs.height / 2 }, i), a = y(t, "text", { class: "rv-badge-text", "text-anchor": "middle", y: Te(j.badge.size) }, i);
      this.pills.push({ root: i, box: r, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  shown = null;
  draw(t, s) {
    C(this.group, "transform", Qt(s.x, s.y, s.scale));
    const n = [
      [t.from, t.from === t.to ? 0 : 1 - t.p],
      [t.to, t.from === t.to ? 1 : t.p]
    ], o = [];
    this.shown = { place: s, spans: o }, n.forEach(([i, r], a) => {
      const l = this.pills[a];
      if (!l) return;
      if (i === null || r <= 0) {
        L(l.root, 0);
        return;
      }
      l.value !== i && (l.value = i, l.text.textContent = i, l.width = qt(i, this.env.measure));
      const c = s.align === "end" ? vs.overhang - l.width : -8;
      C(l.box, "x", c), C(l.box, "width", l.width), C(l.text, "x", c + l.width / 2), L(l.root, r), o.push([c, c + l.width]);
    });
  }
  cover(t = 0, s = 0, n = 1) {
    const o = this.shown;
    if (!o || o.spans.length === 0 || n <= 0) return null;
    const { x: i, y: r, scale: a } = o.place, l = Math.min(...o.spans.map((u) => u[0])), c = Math.max(...o.spans.map((u) => u[1])), h = vs.height * a;
    return { rect: { x: i + t + l * a, y: r + s - h / 2, width: (c - l) * a, height: h }, radius: h / 2 };
  }
}
const Ix = new Set("iljtf.,;:'|!()[]{} "), Px = new Set("mwMW@%");
function Lx(e) {
  return e === " " || Ix.has(e) ? 0.3 : Px.has(e) ? 0.86 : e >= "A" && e <= "Z" ? 0.68 : e >= "0" && e <= "9" ? 0.6 : 0.56;
}
const wn = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * 0.62;
    let s = 0;
    for (const n of e) s += Lx(n);
    return s * t.size * (t.weight >= 600 ? 1.05 : 1);
  }
};
function jx(e) {
  let t = null;
  if (e)
    try {
      t = e.createElement("canvas").getContext("2d");
    } catch {
      t = null;
    }
  if (!t && typeof OffscreenCanvas < "u")
    try {
      t = new OffscreenCanvas(8, 8).getContext("2d");
    } catch {
      t = null;
    }
  if (!t) return wn;
  const s = t, n = /* @__PURE__ */ new Map();
  return {
    width(o, i) {
      const r = Ma(i), a = `${r}\0${o}`, l = n.get(a);
      if (l !== void 0) return l;
      s.font = r;
      const c = s.measureText(o).width;
      return n.set(a, c), c;
    }
  };
}
const Sa = /* @__PURE__ */ new WeakMap();
function Nx(e) {
  const t = e.fonts;
  typeof t?.addEventListener == "function" && t.addEventListener("loadingdone", () => Sa.set(e, /* @__PURE__ */ new WeakMap()));
}
function Wx(e, t) {
  let s = Sa.get(e);
  s || (s = /* @__PURE__ */ new WeakMap(), Sa.set(e, s), Nx(e));
  let n = s.get(t);
  return n || (n = /* @__PURE__ */ new Map(), s.set(t, n)), n;
}
function Zx(e, t, s = /* @__PURE__ */ new Map()) {
  const n = e.createElementNS(Vi, "svg");
  n.setAttribute("class", "rv-measure"), n.setAttribute("aria-hidden", "true"), n.setAttribute("style", "position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: hidden; visibility: hidden; pointer-events: none");
  const o = /* @__PURE__ */ new Map(), i = (a, l) => {
    let c = o.get(a);
    for (c || (c = [], o.set(a, c)); c.length <= l; ) {
      const h = e.createElementNS(Vi, "text");
      h.setAttribute("style", `font: ${a}`), n.appendChild(h), c.push(h);
    }
    return c[l];
  }, r = (a, l, c, h) => {
    const u = a.getComputedTextLength();
    return !(u > 0) && c.trim() !== "" ? t.width(c, h) : (s.set(l, u), u);
  };
  return {
    element: n,
    width(a, l) {
      const c = Ma(l), h = `${c}\0${a}`, u = s.get(h);
      if (u !== void 0) return u;
      if (!n.isConnected) return t.width(a, l);
      const d = i(c, 0);
      return typeof d.getComputedTextLength != "function" ? t.width(a, l) : (d.textContent = a, r(d, h, a, l));
    },
    many(a) {
      const l = new Array(a.length), c = /* @__PURE__ */ new Map();
      if (a.forEach(([p, g], b) => {
        const m = Ma(g), x = `${m}\0${p}`, M = s.get(x);
        if (M !== void 0) l[b] = M;
        else {
          const w = c.get(x);
          w ? w.indices.push(b) : c.set(x, { value: p, font: g, f: m, indices: [b] });
        }
      }), c.size === 0) return l;
      const h = c.values().next().value;
      if (!(n.isConnected && typeof i(h.f, 0).getComputedTextLength == "function")) {
        for (const { value: p, font: g, indices: b } of c.values()) for (const m of b) l[m] = t.width(p, g);
        return l;
      }
      const d = /* @__PURE__ */ new Map(), f = [...c].map(([p, g]) => {
        const b = d.get(g.f) ?? 0;
        d.set(g.f, b + 1);
        const m = i(g.f, b);
        return m.textContent = g.value, { key: p, entry: g, text: m };
      });
      for (const { key: p, entry: g, text: b } of f) {
        const m = r(b, p, g.value, g.font);
        for (const x of g.indices) l[x] = m;
      }
      return l;
    }
  };
}
function ff(e, t, s) {
  return s.many ? s.many(e.map((n) => [n, t])) : e.map((n) => s.width(n, t));
}
const Gx = 1.5;
function fe(e, t, s, n) {
  const o = e.split(/\s+/).filter((r) => r.length > 0);
  if (o.length === 0) return [""];
  const i = { words: o, font: t, maxWidth: s, start: 0, line: o[0], end: 1, candidates: [], lines: [] };
  for (; i.start < o.length; ) {
    if (i.end >= o.length) {
      i.lines.push(i.line);
      break;
    }
    i.candidates = pf(i), gf(i, ff(i.candidates, t, n));
  }
  return i.lines;
}
function ys(e, t, s) {
  let n = 0;
  for (const o of ff(e, t, s)) n = Math.max(n, o);
  return n;
}
function Rs(e, t) {
  if (!e.many) return;
  const s = [...t].filter(([n]) => n !== "");
  s.length > 0 && e.many(s);
}
function pf(e) {
  const t = [];
  let s = e.line;
  for (let n = e.end; n < e.words.length && (s = `${s} ${e.words[n]}`, t.push(s), !(wn.width(s, e.font) > e.maxWidth * Gx)); n++)
    ;
  return t;
}
function gf(e, t) {
  let s = 0;
  for (; s < e.candidates.length && t[s] <= e.maxWidth; ) s++;
  return s > 0 && (e.line = e.candidates[s - 1]), e.end += s, s === e.candidates.length && e.end < e.words.length ? !1 : (e.lines.push(e.line), e.start = e.end, e.start < e.words.length && (e.line = e.words[e.start], e.end = e.start + 1), e.start >= e.words.length);
}
function zl(e, t) {
  if (!e.many) return;
  const s = [];
  for (const [i, r, a] of t) {
    const l = i.split(/\s+/).filter((c) => c.length > 0);
    l.length > 0 && s.push({ words: l, font: r, maxWidth: a, start: 0, line: l[0], end: 1, candidates: [], lines: [] });
  }
  const n = [];
  let o = s;
  for (; o.length > 0; ) {
    const i = [], r = [];
    for (const c of o) {
      for (; c.start < c.words.length && c.end >= c.words.length; )
        c.lines.push(c.line), c.start = c.end;
      if (c.start >= c.words.length) {
        n.push(c);
        continue;
      }
      c.candidates = pf(c);
      for (const h of c.candidates) i.push([h, c.font]);
      r.push(c);
    }
    if (i.length === 0) break;
    const a = e.many(i);
    let l = 0;
    o = [];
    for (const c of r) {
      const h = gf(c, a.slice(l, l + c.candidates.length));
      l += c.candidates.length, h ? n.push(c) : o.push(c);
    }
  }
  Rs(e, n.flatMap((i) => i.lines.map((r) => [r, i.font])));
}
class Gt {
  constructor(t, s, n, o, i) {
    this.doc = t, this.font = o, this.measure = i, this.group = y(t, "g", {}, s), this.text = y(t, "text", { class: n }, this.group);
  }
  doc;
  font;
  measure;
  group;
  text;
  strikes = [];
  spans = [];
  current = null;
  lines = [];
  widths = [];
  lineCount() {
    return this.lines.length;
  }
  lineWidths() {
    return this.widths;
  }
  set(t, s) {
    if (t !== this.current) {
      for (this.current = t, this.lines = t === null ? [] : fe(t, this.font, s.width, this.measure), this.widths = this.lines.map((n) => this.measure.width(n, this.font)); this.spans.length < this.lines.length; ) this.spans.push(y(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((n, o) => Jo(n, this.lines[o] ?? ""));
    }
    C(this.text, "text-anchor", s.anchor), this.spans.forEach((n, o) => {
      C(n, "x", s.x), C(n, "y", s.y + o * s.line + s.line / 2 + Te(this.font.size));
    }), this.layout = s;
  }
  layout = null;
  strike(t, s = "rv-strike") {
    const n = this.layout;
    if (n) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(y(this.doc, "line", { class: s }, this.group));
      this.strikes.forEach((o, i) => {
        const r = this.widths[i] ?? 0;
        if (i >= this.lines.length || t <= 0) {
          L(o, 0);
          return;
        }
        const a = n.anchor === "start" ? n.x : n.anchor === "middle" ? n.x - r / 2 : n.x - r, l = n.y + i * n.line + n.line / 2 + 0.5;
        C(o, "x1", a - 1), C(o, "x2", a + r + 1), C(o, "y1", l), C(o, "y2", l), L(o, t);
      });
    }
  }
  opacity(t) {
    L(this.group, t);
  }
  fill(t) {
    C(this.text, "style", t === null ? null : `fill: ${t}`);
  }
}
const Vt = { length: 8, half: 4.6, back: 1 }, ms = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function mf(e, t, s) {
  const n = (i) => ({ x: i.x + t, y: i.y + s }), o = (i) => i ? { ...i, x: i.x + t, y: i.y + s } : null;
  return {
    segments: e.segments.map((i) => i.map(n)),
    mid: n(e.mid),
    axis: e.axis,
    label: o(e.label),
    labelAside: o(e.labelAside),
    end: n(e.end),
    endDirection: e.endDirection,
    start: n(e.start)
  };
}
function Dx(e) {
  const t = e.segments.map((g) => [...g]), s = t[t.length - 1], n = e.endDirection;
  s && (s[3] = { x: s[3].x - n.x * Vt.length, y: s[3].y - n.y * Vt.length }, s[2] = { x: s[2].x - n.x * Vt.length * 0.5, y: s[2].y - n.y * Vt.length * 0.5 });
  let o = "";
  t.forEach((g, b) => {
    b === 0 && (o += `M${$(g[0].x)} ${$(g[0].y)}`), o += `C${$(g[1].x)} ${$(g[1].y)} ${$(g[2].x)} ${$(g[2].y)} ${$(g[3].x)} ${$(g[3].y)}`;
  });
  const i = e.end, r = { x: i.x - n.x * (Vt.length + Vt.back), y: i.y - n.y * (Vt.length + Vt.back) }, a = { x: -n.y, y: n.x }, l = `M${$(i.x)} ${$(i.y)}L${$(r.x + a.x * Vt.half)} ${$(r.y + a.y * Vt.half)}L${$(r.x - a.x * Vt.half)} ${$(r.y - a.y * Vt.half)}Z`, c = _l(e.segments, ms.samples);
  let h = 0, u = 1 / 0;
  c.forEach((g, b) => {
    const m = Math.hypot(g.x - e.mid.x, g.y - e.mid.y);
    m < u && (u = m, h = b);
  });
  const d = c[Math.max(0, h - 1)] ?? e.mid, f = c[Math.min(c.length - 1, h + 1)] ?? e.mid, p = new co(c);
  return { samples: c, line: o, arrow: l, mid: e.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class Rl {
  constructor(t, s, n, o, i, r, a, l = "rv-edge") {
    this.doc = t, this.id = n, this.route = o, this.style = i, this.labelBox = r, this.geometry = Dx(o), this.root = y(t, "g", { class: l, "data-id": n }, s), this.highlight = y(t, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = y(t, "g", {}, this.root);
    for (let c = 0; c < 2; c++)
      this.lines.push({
        line: y(t, "path", { class: `rv-edge-line rv-s-${i}`, d: this.geometry.line }, this.root),
        arrow: y(t, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new Gt(t, this.root, "rv-edge-label", j.edgeLabel, a.measure)), this.extra = y(t, "g", {}, this.root), this.mark = new we(t, this.root, Ye, (c, h) => ({ element: qe(c, h), dots: [] })), this.status = new we(t, this.root, $l, (c, h) => h === "active" ? { element: Cx(c), dots: [] } : h === "error" || h === "off" ? _n(c, h) : null);
  }
  doc;
  id;
  route;
  style;
  labelBox;
  root;
  geometry;
  extra;
  highlight;
  ringLayer;
  rings = [];
  lines = [];
  labels;
  shown = 0;
  status;
  mark;
  labelRect(t) {
    const s = this.route;
    if (!s.label || !s.labelAside) return null;
    const n = typeof t == "number" ? t : t === void 0 || t === "idle" ? 0 : 1;
    return {
      x: Wt(s.label.x, s.labelAside.x, n),
      y: Wt(s.label.y, s.labelAside.y, n),
      width: s.label.width,
      height: s.label.height
    };
  }
  covers() {
    if (this.shown <= 0) return [];
    const t = [], s = this.status.cover((o) => o === "active" ? { w: 7.5, h: 7.5 } : o === "idle" ? null : It.status(o)), n = this.mark.cover(It.mark);
    return s && t.push(s), n && t.push(n), t;
  }
  draw(t, s, n = 1) {
    const o = t.visible * Xt(t) * n;
    if (this.shown = o, L(this.root, o), o <= 0) return;
    L(this.highlight, s);
    const i = Ot(t.status, "active");
    vt(t.mark).forEach(([d, f], p) => {
      const g = this.lines[p];
      g && (g.mark !== d && (g.mark = d, C(g.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), C(g.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), C(g.line, "style", i > 0 ? `stroke-width: ${$((this.style === "data" ? ms.dataWidth : ms.width) + ms.activeExtra * i)}px` : null), L(g.line, f), L(g.arrow, f));
    });
    const r = Ot(t.mark, "removed"), a = this.labelRect(1 - Ot(t.status, "idle")), l = this.labelBox?.markRoom ?? 0;
    vt(t.label).forEach(([d, f], p) => {
      const g = this.labels[p];
      if (!g) return;
      if (!a) {
        g.opacity(0);
        return;
      }
      const b = this.route.axis === "horizontal", m = this.labelBox?.textWidth ?? a.width, x = b ? a.x + l + (a.width - l - m) / 2 : a.x + l;
      g.set(d, { x, y: a.y, anchor: "start", width: m + 1, line: j.edgeLabel.line }), g.opacity(f), g.strike(r);
    });
    const c = a ? { x: a.x + ms.markInset, y: a.y + j.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(t.mark, { x: c.x, y: c.y, scale: a ? ms.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(t.status, { x: h.x, y: h.y, scale: ms.glyphScale, rotate: t.status.to === "active" || t.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < t.pulses.length; ) this.rings.push(y(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const u = ms.halo;
    this.rings.forEach((d, f) => {
      const p = t.pulses[f];
      if (!p) {
        L(d, 0);
        return;
      }
      C(d, "style", `stroke-width: ${$(p.still ? u.still : u.start + u.grow * p.phase)}px`), L(d, (p.still ? u.alphaStill : u.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const ht = {
  width: 1280,
  height: 720,
  pad: 36,
  maxScale: 1.35,
  minText: 11
}, D = {
  nodeGap: 20,
  dummyGap: 10,
  blockGap: 20,
  groupPad: 10,
  groupHeader: 22,
  layerGap: 12,
  minRankGapRight: 48,
  minRankGapDown: 36,
  thin: 10,
  lineHalf: 7,
  labelPadMain: 4,
  frameClear: 10,
  margin: 12,
  portSpread: 28,
  portGap: 20,
  portCorridorMax: 24,
  portEdge: 4,
  laneGap: 11,
  gutterLaneMax: 40,
  corridorShare: 1.2,
  lanePad: 20,
  gutterPad: 18,
  bendClear: 6,
  startClear: 6,
  endClear: 12,
  corner: 8,
  snap: 6,
  straightReach: 90,
  foldMax: 6,
  foldTie: 1.02,
  foldUnitShare: 0.6,
  bandSlack: 0.5,
  foldTry: 4,
  foldTieClose: 1.05,
  textMuchSmaller: 0.67,
  balancePasses: 8,
  lineUnit: 13,
  scoreLong: 40,
  scoreCrossing: 10,
  scoreSplit: 80,
  scoreEmptyFrame: 0.15,
  scoreTie: 1.05,
  scoreTieAbs: 4,
  frameFill: 3,
  foldTryNodes: 20,
  foldEstimateSlack: 0.85,
  readableDefault: 0.85
};
function ih(e, t) {
  const s = /* @__PURE__ */ new Map();
  for (const f of e) s.set(f, []);
  for (const f of t) s.get(f.from)?.push(f);
  const n = /* @__PURE__ */ new Set(), o = /* @__PURE__ */ new Map();
  for (const f of e) {
    if (o.get(f)) continue;
    const p = [{ id: f, next: 0 }];
    for (o.set(f, 1); p.length > 0; ) {
      const g = p[p.length - 1], b = s.get(g.id) ?? [];
      if (g.next >= b.length) {
        o.set(g.id, 2), p.pop();
        continue;
      }
      const m = b[g.next++], x = o.get(m.to) ?? 0;
      x === 1 ? n.add(m.id) : x === 0 && (o.set(m.to, 1), p.push({ id: m.to, next: 0 }));
    }
  }
  const i = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const f of e)
    i.set(f, []), r.set(f, []);
  for (const f of t) {
    const [p, g] = n.has(f.id) ? [f.to, f.from] : [f.from, f.to];
    i.get(p)?.push(g), r.get(g)?.push(p);
  }
  const a = new Map(e.map((f) => [f, r.get(f)?.length ?? 0])), l = e.filter((f) => a.get(f) === 0), c = [];
  for (; l.length > 0; ) {
    const f = l.shift();
    c.push(f);
    for (const p of i.get(f) ?? []) {
      const g = (a.get(p) ?? 0) - 1;
      a.set(p, g), g === 0 && l.push(p);
    }
  }
  const h = new Set(c);
  for (const f of e) h.has(f) || c.push(f);
  const u = /* @__PURE__ */ new Map();
  for (const f of c) {
    let p = 0;
    for (const g of r.get(f) ?? []) p = Math.max(p, (u.get(g) ?? 0) + 1);
    u.set(f, p);
  }
  for (let f = 0; f < D.balancePasses; f++) {
    const p = f % 2 === 0 ? c.slice().reverse() : c;
    for (const g of p) {
      const b = r.get(g) ?? [], m = i.get(g) ?? [];
      if (b.length === 0 && m.length === 0) continue;
      const x = b.length > 0 ? Math.max(...b.map((k) => u.get(k) ?? 0)) + 1 : -1 / 0, M = m.length > 0 ? Math.min(...m.map((k) => u.get(k) ?? 0)) - 1 : 1 / 0;
      if (x > M) continue;
      const w = [...b.map((k) => (u.get(k) ?? 0) + 1), ...m.map((k) => (u.get(k) ?? 0) - 1)].sort((k, E) => k - E), v = w[Math.floor((w.length - 1) / 2)] ?? 0;
      u.set(g, Math.min(M, Math.max(x, v)));
    }
  }
  const d = Math.min(0, ...u.values());
  for (const [f, p] of u) u.set(f, p - d);
  return { rank: u, reversed: n };
}
function bf(e, t = "units") {
  const s = e.nodes.map((S) => S.id), n = new Set(s), o = new Set(e.groups.map((S) => S.id)), i = /* @__PURE__ */ new Map();
  for (const S of e.nodes) i.set(S.id, t === "units" && S.group !== null && o.has(S.group) ? `g:${S.group}` : `n:${S.id}`);
  const r = e.edges.filter((S) => n.has(S.from) && n.has(S.to) && S.from !== S.to), a = [], l = /* @__PURE__ */ new Set();
  for (const S of e.nodes) {
    const z = i.get(S.id);
    l.has(z) || (l.add(z), a.push(z));
  }
  const c = [];
  for (const S of r) {
    const z = i.get(S.from), O = i.get(S.to);
    z !== O && c.push({ id: S.id, from: z, to: O });
  }
  const h = ih(a, c), u = /* @__PURE__ */ new Set();
  for (const S of c)
    u.add(S.from), u.add(S.to);
  const d = a.filter((S) => !u.has(S));
  if (d.length > 1) {
    const S = Math.max(0, ...[...h.rank].filter(([O]) => u.has(O)).map(([, O]) => O)) + 1, z = u.size > 0 ? S : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((O, R) => h.rank.set(O, R % Math.max(1, z)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const S of a) {
    const z = e.nodes.filter((N) => i.get(N.id) === S).map((N) => N.id), O = new Set(z), R = r.filter((N) => O.has(N.from) && O.has(N.to)).map((N) => ({ id: N.id, from: N.from, to: N.to })), P = ih(z, R);
    let W = 0;
    for (const N of z) {
      const at = P.rank.get(N) ?? 0;
      p.set(N, at), W = Math.max(W, at);
    }
    f.set(S, W + 1);
  }
  const g = /* @__PURE__ */ new Map();
  for (const S of a) {
    const z = h.rank.get(S) ?? 0;
    g.set(z, Math.max(g.get(z) ?? 1, f.get(S) ?? 1));
  }
  const b = /* @__PURE__ */ new Map(), m = [];
  let x = 0;
  for (const S of [...g.keys()].sort((z, O) => z - O))
    b.set(S, x), x > 0 && m.push(x), x += g.get(S) ?? 1;
  const M = /* @__PURE__ */ new Map();
  for (const S of s) {
    const z = i.get(S);
    M.set(S, (b.get(h.rank.get(z) ?? 0) ?? 0) + (p.get(S) ?? 0));
  }
  const w = /* @__PURE__ */ new Set();
  for (const S of r) (M.get(S.from) ?? 0) > (M.get(S.to) ?? 0) && w.add(S.id);
  const v = Math.max(0, x - 1);
  if (t === "units") return { rank: M, reversed: w, breaks: m, maxRank: v };
  const k = /* @__PURE__ */ new Map();
  for (const S of e.nodes) {
    if (S.group === null || !o.has(S.group)) continue;
    const z = M.get(S.id) ?? 0, O = k.get(S.group);
    k.set(S.group, O ? [Math.min(O[0], z), Math.max(O[1], z)] : [z, z]);
  }
  const E = [];
  for (let S = 1; S <= v; S++) [...k.values()].some(([z, O]) => z < S && S <= O) || E.push(S);
  return { rank: M, reversed: w, breaks: E, maxRank: v };
}
function un(e, t) {
  const s = (n) => n.kind === "node" || n.kind === "title";
  return s(e) && s(t) ? D.nodeGap : s(e) || s(t) ? (D.nodeGap + D.dummyGap) / 2 : D.dummyGap;
}
function Fx(e) {
  const t = e.right, s = [], n = /* @__PURE__ */ new Map(), o = new Set(e.groups.map((_) => _.id));
  for (const { node: _, layer: Z } of e.nodes) {
    const U = t ? _.height : _.width, F = { key: `n:${_.id}`, kind: "node", layer: Z, c: U, m: t ? _.width : _.height, anchor: U / 2, group: _.group !== null && o.has(_.group) ? _.group : null, node: _, pos: 0, offset: 0 };
    s.push(F), n.set(F.key, F);
  }
  for (const _ of e.anchors) {
    const Z = Math.max(D.thin, D.corridorShare * _.corridor), U = { key: _.key, kind: "anchor", layer: _.layer, c: Z, m: 0, anchor: Z / 2, group: null, pos: 0, offset: 0, ..._.pin ? { pin: _.pin } : {} };
    s.push(U), n.set(U.key, U);
  }
  const i = /* @__PURE__ */ new Map();
  for (const _ of s) {
    if (_.group === null) continue;
    const Z = i.get(_.group);
    i.set(_.group, Z ? { first: Math.min(Z.first, _.layer), last: Math.max(Z.last, _.layer) } : { first: _.layer, last: _.layer });
  }
  const r = Math.min(0, ...s.map((_) => _.layer));
  for (const _ of e.groups)
    i.has(_.id) || (s.push({ key: `h:${_.id}:${String(r)}`, kind: "hold", layer: r, c: 0, m: 0, anchor: 0, group: _.id, pos: 0, offset: 0 }), i.set(_.id, { first: r, last: r }));
  const a = [];
  for (const _ of e.edges) {
    const Z = n.get(_.from), U = n.get(_.to);
    if (!Z || !U || Z.layer >= U.layer) continue;
    const F = _.edge, et = Z.group, H = U.group, K = Z.layer, pt = U.layer, bt = (K + pt) / 2;
    let Yt = K + 1;
    for (let Nt = K + 1; Nt < pt; Nt += 2) Math.abs(Nt - bt) < Math.abs(Yt - bt) && (Yt = Nt);
    const le = [Z];
    let je = null, cs = null;
    const xe = Math.max(D.lineHalf, D.corridorShare * 0.5 * F.corridor);
    for (let Nt = K + 1; Nt < pt; Nt++) {
      let ze = null;
      const sn = et !== null ? i.get(et) : void 0, Cs = H !== null ? i.get(H) : void 0;
      if (et !== null && et === H) ze = et;
      else {
        const Ze = sn !== void 0 && Nt <= sn.last, uo = Cs !== void 0 && Nt >= Cs.first;
        Ze && uo ? ze = Nt - K <= pt - Nt ? et : H : Ze ? ze = et : uo && (ze = H);
      }
      let hs;
      if (Nt === Yt && _.labelled && F.label) {
        const Ze = F.labelGap + F.statusRoom;
        hs = t ? { key: `l:${F.id}`, kind: "label", layer: Nt, c: F.label.height + Ze + xe, m: F.label.width + 2 * D.labelPadMain, anchor: F.label.height + Ze, group: ze, pos: 0, offset: 0 } : { key: `l:${F.id}`, kind: "label", layer: Nt, c: xe + Ze + F.label.width, m: F.label.height + 2 * D.labelPadMain, anchor: xe, group: ze, pos: 0, offset: 0 }, je = hs;
      } else {
        const Ze = Math.max(D.thin, D.corridorShare * F.corridor);
        hs = { key: `d:${F.id}:${String(Nt)}`, kind: "dummy", layer: Nt, c: Ze, m: 0, anchor: Ze / 2, group: ze, pos: 0, offset: 0 };
      }
      Nt === Yt && (cs = hs), s.push(hs), le.push(hs);
    }
    le.push(U), a.push({ id: F.id, edge: F, elements: le, labelEl: je, midEl: cs ?? Z });
  }
  const l = new Map(e.groups.map((_) => [_.id, _.labelWidth])), c = e.flip === !0 && !t, h = t || c ? 0 : D.groupHeader, u = c ? D.groupHeader : 0;
  if (!t)
    for (const [_, Z] of i) {
      const U = c ? a.some((et) => et.elements.some((H, K) => K + 1 < et.elements.length && H.layer === Z.last && H.group === _ && et.elements[K + 1].group !== _)) : a.some((et) => et.elements.some((H, K) => K > 0 && H.layer === Z.first && H.group === _ && et.elements[K - 1].group !== _)), F = c ? Z.last : Z.first;
      U && s.push({ key: `t:${_}`, kind: "title", layer: F, c: l.get(_) ?? 0, m: 0, anchor: 0, group: _, pos: 0, offset: 0 });
    }
  const d = Math.min(...s.map((_) => _.layer)), f = Math.max(...s.map((_) => _.layer));
  for (const [_, Z] of i)
    for (let U = Z.first; U <= Z.last; U++)
      s.some((F) => F.layer === U && F.group === _) || s.push({ key: `h:${_}:${String(U)}`, kind: "hold", layer: U, c: 0, m: 0, anchor: 0, group: _, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const _ of s) p[_.layer - d]?.push(_);
  const g = (_) => _ - d, b = /* @__PURE__ */ new Map(), m = /* @__PURE__ */ new Map(), x = /* @__PURE__ */ new Map(), M = (_, Z, U) => {
    let F = x.get(_);
    F || (F = /* @__PURE__ */ new Map(), x.set(_, F)), F.set(Z, U);
  };
  for (const _ of a)
    for (let Z = 0; Z + 1 < _.elements.length; Z++) {
      const U = _.elements[Z], F = _.elements[Z + 1];
      m.set(U, [...m.get(U) ?? [], F]), b.set(F, [...b.get(F) ?? [], U]);
      const et = U.kind !== "node" && F.kind !== "node" ? 8 : U.kind !== "node" || F.kind !== "node" ? 2 : 1;
      M(U, F, et), M(F, U, et);
    }
  const w = e.nodes.map(({ node: _ }) => n.get(`n:${_.id}`)).filter((_) => _ !== void 0);
  Vx(p, b, m, w, a);
  const v = /* @__PURE__ */ new Map();
  for (const [_, Z] of i) v.set(_, { group: _, first: Z.first, last: Z.last, members: s.filter((U) => U.group === _), size: 0, top: 0 });
  Yx(p, a, v, g), qx(a);
  for (const _ of v.values()) Kx(_, p, g, b, m, x, t, l.get(_.group) ?? 0);
  Jx(p, v, b, m, x);
  const k = (_) => {
    if (_.group !== null) {
      const Z = v.get(_.group);
      if (Z) return Z.top + _.offset;
    }
    return _.pos;
  };
  Qx(a, p, g, v, k);
  const E = tk(a, k), S = /* @__PURE__ */ new Map();
  for (const _ of a) {
    const Z = _.elements[0], U = _.elements[_.elements.length - 1], F = [{ layer: Z.layer, m: 0, c: E.get(`out:${_.id}`) ?? k(Z) + Z.anchor, el: Z, side: "start" }];
    for (let et = 1; et + 1 < _.elements.length; et++) {
      const H = _.elements[et], K = k(H) + H.anchor;
      H.kind === "label" ? F.push({ layer: H.layer, m: 0, c: K, el: H, side: "start" }, { layer: H.layer, m: 0, c: K, el: H, side: "end" }) : F.push({ layer: H.layer, m: 0, c: K, el: H, side: "through" });
    }
    F.push({ layer: U.layer, m: 0, c: E.get(`in:${_.id}`) ?? k(U) + U.anchor, el: U, side: "end" });
    for (let et = 1; et < F.length; et++) {
      const H = F[et], K = F[et - 1];
      (H.el.kind === "dummy" && Math.abs(H.c - K.c) < D.snap || Math.abs(H.c - K.c) < 0.5) && (H.c = K.c);
    }
    for (let et = F.length - 2; et > 0; et--) {
      const H = F[et], K = F[et + 1];
      H.el.kind === "dummy" && Math.abs(H.c - K.c) < D.snap && (H.c = K.c);
    }
    for (let et = 1; et < F.length; et++) {
      const H = F[et], K = F[et - 1];
      H.el.kind === "node" && Math.abs(H.c - K.c) < 2 && (H.c = K.c);
    }
    S.set(_.id, F);
  }
  const z = [];
  for (const [_, Z] of S)
    for (let U = 0; U + 1 < Z.length; U++) {
      const F = Z[U], et = Z[U + 1];
      F.layer === et.layer || Math.abs(F.c - et.c) < 0.5 || z.push({ chain: _, index: U, layer: F.layer, a: F, b: et, lo: 0, hi: 0, lane: 0 });
    }
  const O = /* @__PURE__ */ new Map();
  for (const _ of z) O.set(_.layer, [...O.get(_.layer) ?? [], _]);
  const R = /* @__PURE__ */ new Map(), P = (_, Z) => _.el.kind === "node" ? Z === "start" ? D.startClear : D.endClear : _.el.kind === "label" ? D.corner : 0;
  for (const [_, Z] of O) {
    const U = Hx(Z.map((et) => [Math.min(et.a.c, et.b.c) - D.laneGap / 2, Math.max(et.a.c, et.b.c) + D.laneGap / 2]));
    let F = Math.max(...Z.map((et) => P(et.a, "start") + P(et.b, "end"))) + 2 * D.corner + (U - 1) * D.laneGap;
    for (const et of v.values())
      et.last === _ && (F += D.groupPad + D.bendClear + u), et.first === _ + 1 && (F += D.groupPad + D.bendClear + h);
    R.set(g(_ + 1), F);
  }
  const W = p.map((_) => Math.max(0, ..._.map((Z) => Z.m))), N = /* @__PURE__ */ new Map(), at = /* @__PURE__ */ new Map();
  for (const _ of v.values())
    N.set(_.group, D.groupPad + h), at.set(_.group, D.groupPad + u);
  const V = [...v.values()].map((_) => ({ ..._, first: g(_.first), last: g(_.last) })), q = [];
  for (const _ of a) {
    const Z = _.elements[0], U = _.elements[_.elements.length - 1], F = _.edge.run ?? 0;
    F > 0 && Z.kind === "node" && U.kind === "node" && q.push({ a: g(Z.layer), b: g(U.layer), half: (Z.m + U.m) / 2, run: F });
  }
  let it = lh(p, W, V, N, at, t, R, q);
  if (t) {
    let _ = !1;
    for (const Z of V) {
      const U = ah(Z, it, W, at) - rh(Z, it, W, N), F = (l.get(Z.group) ?? 0) + 2 * D.groupPad;
      if (U < F) {
        const et = (F - U) / 2;
        N.set(Z.group, (N.get(Z.group) ?? 0) + et), at.set(Z.group, (at.get(Z.group) ?? 0) + et), _ = !0;
      }
    }
    _ && (it = lh(p, W, V, N, at, t, R, q));
  }
  const Q = (_) => it[g(_.layer)] ?? 0, lt = /* @__PURE__ */ new Map();
  for (const _ of w) lt.set(_.node?.id ?? _.key, { m: Q(_) - _.m / 2, c: k(_), mw: _.m, cw: _.c });
  const Y = /* @__PURE__ */ new Map();
  for (const _ of V) {
    const Z = rh(_, it, W, N), U = ah(_, it, W, at);
    let F = 1 / 0, et = -1 / 0;
    for (const bt of _.members) {
      if (bt.kind === "hold" || bt.kind === "title") continue;
      const Yt = it[g(bt.layer)] ?? 0;
      F = Math.min(F, Yt - bt.m / 2), et = Math.max(et, Yt + bt.m / 2);
    }
    let H = F === 1 / 0 ? Z : F - D.groupPad - h, K = et === -1 / 0 ? U : et + D.groupPad + u;
    const pt = t ? (l.get(_.group) ?? 0) + 2 * D.groupPad : 0;
    if (K - H < pt) {
      const bt = (pt - (K - H)) / 2;
      H = Math.max(Z, H - bt), K = Math.min(U, Math.max(K + bt, H + pt));
    }
    Y.set(_.group, { m: H, c: _.top, mw: K - H, cw: _.size });
  }
  for (const _ of S.values())
    for (const Z of _) {
      const U = Z.el, F = Q(U), et = U.node?.attach, H = Z.c - k(U);
      U.kind === "node" ? Z.m = Z.side === "start" ? F + U.m / 2 - (et?.far(H, U.c) ?? 0) : F - U.m / 2 + (et?.near(H, U.c) ?? 0) : U.kind === "label" ? Z.m = Z.side === "start" ? F - U.m / 2 : F + U.m / 2 : Z.m = F;
    }
  const J = /* @__PURE__ */ new Map();
  for (const _ of a) for (const Z of _.elements) Z.kind !== "node" && J.set(Z, _.id);
  const wt = [...Y.values()];
  for (const _ of z) {
    const Z = Math.min(_.a.c, _.b.c) - D.bendClear, U = Math.max(_.a.c, _.b.c) + D.bendClear, F = (K, pt) => pt > Z && K < U;
    let et = _.a.m, H = _.b.m;
    _.a.el.kind === "node" ? et = Q(_.a.el) + _.a.el.m / 2 + D.startClear : _.a.el.kind === "label" && (et = _.a.m + D.corner), _.b.el.kind === "node" ? H = Q(_.b.el) - _.b.el.m / 2 - D.endClear : _.b.el.kind === "label" && (H = _.b.m - D.corner);
    for (const K of p[g(_.a.layer)] ?? [])
      K === _.a.el || K.kind !== "node" && K.kind !== "label" || J.get(K) === _.chain || F(k(K), k(K) + K.c) && (et = Math.max(et, Q(K) + K.m / 2 + D.bendClear));
    for (const K of p[g(_.b.layer)] ?? [])
      K === _.b.el || K.kind !== "node" && K.kind !== "label" || J.get(K) === _.chain || F(k(K), k(K) + K.c) && (H = Math.min(H, Q(K) - K.m / 2 - D.bendClear));
    for (const K of wt) {
      if (!F(K.c, K.c + K.cw)) continue;
      const pt = K.m, bt = K.m + K.mw;
      pt > _.a.m && pt < _.b.m && (H = Math.min(H, pt - D.bendClear)), bt > _.a.m && bt < _.b.m && (et = Math.max(et, bt + D.bendClear));
    }
    if (H - et < 2) {
      const K = (it[g(_.a.layer)] ?? 0) + (W[g(_.a.layer)] ?? 0) / 2, pt = (it[g(_.b.layer)] ?? 0) - (W[g(_.b.layer)] ?? 0) / 2, bt = Math.min(_.b.m - 1, Math.max(_.a.m + 1, (K + pt) / 2));
      et = bt - 1, H = bt + 1;
    }
    _.lo = et, _.hi = H;
  }
  for (const _ of O.values()) Bx(_);
  const ot = /* @__PURE__ */ new Map();
  for (const _ of a) {
    const Z = S.get(_.id) ?? [], U = /* @__PURE__ */ new Map();
    for (const xe of z) xe.chain === _.id && U.set(xe.index, xe.lane);
    const F = [];
    Z.forEach((xe, Nt) => {
      F.push({ m: xe.m, c: xe.c });
      const ze = U.get(Nt), sn = Z[Nt + 1];
      ze !== void 0 && sn && F.push({ m: ze, c: xe.c }, { m: ze, c: sn.c });
    });
    const et = Ti(_i(F));
    let H = null, K = null;
    const pt = _.edge.label;
    if (pt && _.labelEl) {
      const xe = Q(_.labelEl), Nt = k(_.labelEl) + _.labelEl.anchor;
      t ? (H = { m: xe - pt.width / 2, c: Nt - _.edge.labelGap - pt.height, mw: pt.width, cw: pt.height }, K = { ...H, c: H.c - _.edge.statusRoom }) : (H = { m: xe - pt.height / 2, c: Nt + _.edge.labelGap, mw: pt.height, cw: pt.width }, K = { ...H, c: H.c + _.edge.statusRoom });
    }
    const bt = Z[0], Yt = Z[Z.length - 1], le = _.midEl, je = Z.find((xe) => xe.el === le), cs = le === _.elements[0] || !je ? { m: bt.m, c: bt.c } : { m: Q(le), c: je.c };
    ot.set(_.id, { cubics: et, first: { m: bt.m, c: bt.c }, last: { m: Yt.m, c: Yt.c }, label: H, labelAside: K, mid: cs });
  }
  let ct = 1 / 0, A = -1 / 0, tt = 1 / 0, dt = -1 / 0;
  const ut = (_) => {
    ct = Math.min(ct, _.m), A = Math.max(A, _.m + _.mw), tt = Math.min(tt, _.c), dt = Math.max(dt, _.c + _.cw);
  };
  for (const _ of lt.values()) ut(_);
  for (const _ of Y.values()) ut(_);
  for (const _ of ot.values()) {
    for (const Z of _.cubics) for (const U of Z) ut({ m: U.m, c: U.c, mw: 0, cw: 0 });
    _.label && ut(_.label), _.labelAside && ut(_.labelAside);
  }
  for (const _ of p) for (const Z of _) Z.kind === "anchor" && ut({ m: Q(Z), c: k(Z), mw: 0, cw: Z.c });
  return ct === 1 / 0 && (ct = 0, A = 0, tt = 0, dt = 0), { nodes: lt, groups: Y, chains: ot, extent: { m0: ct, m1: A, c0: tt, c1: dt } };
}
function Hx(e) {
  const t = [];
  for (const [o, i] of e) t.push([o, 1], [i, -1]);
  t.sort((o, i) => o[0] - i[0] || o[1] - i[1]);
  let s = 0, n = 0;
  for (const [, o] of t)
    s += o, n = Math.max(n, s);
  return Math.max(1, n);
}
function Bx(e) {
  const t = (i) => [Math.min(i.a.c, i.b.c), Math.max(i.a.c, i.b.c)], s = e.slice().sort((i, r) => t(i)[0] - t(r)[0]), n = [];
  let o = -1 / 0;
  for (const i of s) {
    const [r, a] = t(i), l = n[n.length - 1];
    l && r < o + D.laneGap ? (l.push(i), o = Math.max(o, a)) : (n.push([i]), o = a);
  }
  for (const i of n) {
    const r = (f) => (f.a.c + f.b.c) / 2, a = i.filter((f) => f.b.c < f.a.c).sort((f, p) => r(f) - r(p)), l = i.filter((f) => f.b.c > f.a.c).sort((f, p) => r(p) - r(f)), c = [...a, ...l], h = Math.max(...c.map((f) => f.lo)), u = Math.min(...c.map((f) => f.hi)), d = c.length;
    if (d === 1 || u - h >= 0) {
      const f = Math.max(0, u - h), p = d > 1 ? Math.min(D.laneGap * 1.5, f / (d - 1)) : 0, g = (h + u) / 2;
      c.forEach((b, m) => {
        b.lane = d === 1 ? (b.lo + b.hi) / 2 : g + (m - (d - 1) / 2) * p;
      });
    } else
      for (const f of c) f.lane = (f.lo + f.hi) / 2;
  }
}
function _i(e) {
  const t = [];
  for (const s of e) {
    const n = t[t.length - 1];
    n && Math.abs(n.m - s.m) < 0.01 && Math.abs(n.c - s.c) < 0.01 || t.push(s);
  }
  for (let s = t.length - 2; s > 0; s--) {
    const n = t[s - 1], o = t[s], i = t[s + 1], r = Math.hypot(i.m - n.m, i.c - n.c) || 1, a = Math.abs((o.m - n.m) * (i.c - n.c) - (o.c - n.c) * (i.m - n.m)) / r, l = (o.m - n.m) * (i.m - o.m) + (o.c - n.c) * (i.c - o.c);
    a < 0.05 && l >= 0 && t.splice(s, 1);
  }
  return t;
}
function rh(e, t, s, n) {
  return (t[e.first] ?? 0) - (s[e.first] ?? 0) / 2 - (n.get(e.group) ?? 0);
}
function ah(e, t, s, n) {
  return (t[e.last] ?? 0) + (s[e.last] ?? 0) / 2 + (n.get(e.group) ?? 0);
}
function lh(e, t, s, n, o, i, r, a = []) {
  const l = [], c = i ? D.minRankGapRight : D.minRankGapDown;
  let h = 0;
  for (let u = 0; u < e.length; u++) {
    if (u === 0) {
      l.push(0);
      continue;
    }
    let d = D.layerGap;
    const f = e[u]?.some((p) => p.kind === "node") ? u - 1 : u;
    d = Math.max(d, (c - (t[f] ?? 0)) / 2, r.get(u) ?? 0);
    for (const p of s)
      p.first === u && (d = Math.max(d, (n.get(p.group) ?? 0) + D.frameClear)), p.last === u - 1 && (d = Math.max(d, (o.get(p.group) ?? 0) + D.frameClear));
    h += (t[u - 1] ?? 0) / 2 + d + (t[u] ?? 0) / 2;
    for (const p of a) p.b === u && p.a < u && (h = Math.max(h, (l[p.a] ?? 0) + p.half + p.run));
    l.push(h);
  }
  return l;
}
function Ux(e, t, s) {
  const n = e[s], o = e[s + 1];
  if (!n || !o || n.length === 0 || o.length === 0) return 0;
  const i = new Map(o.map((h, u) => [h, u])), r = [];
  for (const h of n) {
    const u = [];
    for (const d of t.get(h) ?? []) {
      const f = i.get(d);
      f !== void 0 && u.push(f);
    }
    u.sort((d, f) => d - f), r.push(...u);
  }
  const a = new Array(o.length + 1).fill(0);
  let l = 0, c = 0;
  for (const h of r) {
    let u = 0;
    for (let d = h + 1; d > 0; d -= d & -d) u += a[d] ?? 0;
    l += c - u;
    for (let d = h + 1; d <= o.length; d += d & -d) a[d] = (a[d] ?? 0) + 1;
    c++;
  }
  return l;
}
function ch(e, t) {
  let s = 0;
  for (let n = 0; n + 1 < e.length; n++) s += Ux(e, t, n);
  return s;
}
function di(e, t) {
  let s = 0;
  for (const n of e) for (const o of t) n > o && s++;
  return s;
}
function Vx(e, t, s, n, o) {
  const i = /* @__PURE__ */ new Map();
  let r = 0;
  const a = (p) => {
    const g = [p];
    for (; g.length > 0; ) {
      const b = g.pop();
      if (i.has(b)) continue;
      i.set(b, r++);
      const m = s.get(b) ?? [];
      for (let x = m.length - 1; x >= 0; x--) g.push(m[x]);
    }
  };
  for (const p of e) for (const g of p) g.kind === "anchor" && (t.get(g)?.length ?? 0) === 0 && a(g);
  for (const p of n) (t.get(p)?.length ?? 0) === 0 && a(p);
  for (const p of n) a(p);
  for (const p of o) for (const g of p.elements) i.has(g) || i.set(g, r++);
  for (const p of e) for (const g of p) i.has(g) || i.set(g, r++);
  const l = /* @__PURE__ */ new Map(), c = (p) => {
    const g = /* @__PURE__ */ new Map();
    for (const b of e)
      for (const m of b) {
        if (m.group === null) continue;
        const x = g.get(m.group) ?? { sum: 0, n: 0 };
        x.sum += p(m), x.n += 1, g.set(m.group, x);
      }
    for (const [b, m] of g) l.set(b, m.sum / m.n);
  }, h = (p) => i.get(p) ?? 0;
  c(h);
  for (let p = 0; p < e.length; p++) e[p] = hh(e[p] ?? [], h, l);
  let u = e.map((p) => p.slice()), d = ch(e, s), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const g = p % 2 === 0, b = /* @__PURE__ */ new Map();
    for (const w of e) w.forEach((v, k) => b.set(v, w.length > 1 ? k / (w.length - 1) : 0.5));
    const m = g ? [...Array(e.length).keys()].slice(1) : [...Array(e.length).keys()].reverse().slice(1);
    for (const w of m) {
      const v = e[w] ?? [], k = (S) => {
        const O = ((g ? t.get(S) : s.get(S)) ?? []).map((R) => b.get(R)).filter((R) => R !== void 0);
        return O.length === 0 ? b.get(S) ?? 0 : O.reduce((R, P) => R + P, 0) / O.length;
      }, E = new Map(v.map((S) => [S, k(S)]));
      e[w] = hh(v, (S) => E.get(S) ?? 0, l), e[w]?.forEach((S, z, O) => b.set(S, O.length > 1 ? z / (O.length - 1) : 0.5));
    }
    const x = /* @__PURE__ */ new Map();
    for (const w of e) w.forEach((v, k) => x.set(v, w.length > 1 ? k / (w.length - 1) : 0.5));
    c((w) => x.get(w) ?? 0), Xx(e, t, s);
    const M = ch(e, s);
    M < d ? (d = M, u = e.map((w) => w.slice()), f = 0) : f++;
  }
  for (let p = 0; p < e.length; p++) e[p] = u[p] ?? [];
}
function Xx(e, t, s) {
  const n = /* @__PURE__ */ new Map();
  for (const i of e) i.forEach((r, a) => n.set(r, a));
  const o = (i, r) => (r.get(i) ?? []).map((a) => n.get(a) ?? 0);
  for (let i = 0; i < 6; i++) {
    let r = !1;
    for (let a = 0; a < e.length; a++) {
      const l = e[a];
      if (l)
        for (let c = 0; c + 1 < l.length; c++) {
          const h = l[c], u = l[c + 1];
          if (h.group !== u.group || h.kind === "title" || u.kind === "title" || h.pin || u.pin) continue;
          const d = o(h, t), f = o(u, t), p = o(h, s), g = o(u, s), b = di(d, f) + di(p, g);
          di(f, d) + di(g, p) < b && (l[c] = u, l[c + 1] = h, n.set(h, c + 1), n.set(u, c), r = !0);
        }
    }
    if (!r) break;
  }
}
function hh(e, t, s) {
  const n = (u) => u.pin === "first" ? -1e9 : u.pin === "last" ? 1e9 : t(u), o = [], i = /* @__PURE__ */ new Map();
  for (const u of e) {
    if (u.group === null) {
      o.push({ key: n(u), els: [u], group: null });
      continue;
    }
    let d = i.get(u.group);
    d || (d = { key: 0, els: [], group: u.group }, i.set(u.group, d), o.push(d)), d.els.push(u);
  }
  const r = (u) => u.kind === "title" ? -1 / 0 : n(u);
  for (const u of i.values()) {
    u.els.sort((f, p) => r(f) - r(p));
    const d = u.els.filter((f) => f.kind !== "title");
    u.key = d.length > 0 ? d.reduce((f, p) => f + n(p), 0) / d.length : 0;
  }
  const a = o.map((u, d) => ({ entry: u, index: d }));
  a.sort((u, d) => u.entry.key - d.entry.key || u.index - d.index);
  const l = a.map((u) => u.entry), c = l.map((u, d) => u.group !== null ? d : -1).filter((u) => u >= 0), h = l.filter((u) => u.group !== null).sort((u, d) => (s.get(u.group ?? "") ?? 0) - (s.get(d.group ?? "") ?? 0) || (u.group ?? "").localeCompare(d.group ?? ""));
  return c.forEach((u, d) => {
    l[u] = h[d];
  }), l.flatMap((u) => u.els);
}
function Yx(e, t, s, n) {
  for (const o of s.values())
    for (const i of t) {
      const r = i.elements.filter((c) => c.group !== o.group && c.layer >= o.first && c.layer <= o.last && c.kind !== "node");
      if (r.length < 2) continue;
      const a = (c) => {
        const h = e[n(c.layer)] ?? [], u = h.indexOf(c), d = h.findIndex((f) => f.group === o.group);
        return d < 0 || u < 0 ? null : u < d ? "before" : "after";
      }, l = a(r[0]);
      if (l !== null)
        for (const c of r.slice(1)) {
          const h = a(c);
          if (h === l || h === null) continue;
          const u = e[n(c.layer)] ?? [];
          if (u.splice(u.indexOf(c), 1), l === "before") u.splice(u.findIndex((d) => d.group === o.group), 0, c);
          else {
            let d = -1;
            u.forEach((f, p) => {
              f.group === o.group && (d = p);
            }), u.splice(d + 1, 0, c);
          }
        }
    }
}
function vf(e, t) {
  const s = e?.reserve;
  return s ? t === "near" ? [Math.max(D.portEdge, s.nearStart), Math.max(D.portEdge, s.nearEnd)] : [Math.max(D.portEdge, s.farStart), Math.max(D.portEdge, s.farEnd)] : [D.portEdge, D.portEdge];
}
function wf(e, t) {
  return Math.max(D.portGap, Math.min(D.portCorridorMax, e + t));
}
function qx(e) {
  const t = /* @__PURE__ */ new Map(), s = (n, o, i) => {
    const r = t.get(n) ?? { near: [], far: [] };
    r[o].push(i), t.set(n, r);
  };
  for (const n of e) {
    const o = n.elements[0], i = n.elements[n.elements.length - 1];
    o.kind === "node" && s(o, "far", n.edge.corridor), i.kind === "node" && s(i, "near", n.edge.corridor);
  }
  for (const [n, o] of t) {
    let i = n.c;
    for (const r of ["near", "far"]) {
      const a = o[r], l = a.length;
      if (l < 1 || n.node?.span) continue;
      const [c, h] = vf(n.node, r), u = Math.max(0, ...a);
      i = Math.max(i, c + h + (l - 1) * wf(u, u) + (l > 1 ? 0 : 2 * D.portEdge));
    }
    i > n.c + 0.01 && (n.c = Math.ceil(i / 2) * 2, n.anchor = n.c / 2);
  }
}
function Kx(e, t, s, n, o, i, r, a) {
  const l = new Set(e.members), c = [];
  for (let x = e.first; x <= e.last; x++) c.push((t[s(x)] ?? []).filter((M) => l.has(M)));
  for (const x of c) {
    let M = 0;
    x.forEach((w, v) => {
      v > 0 && (M += un(x[v - 1], w)), w.offset = M, M += w.c;
    });
  }
  for (let x = 0; x < 30; x++) {
    const M = x % 2 === 0 ? c : c.slice().reverse();
    for (const w of M)
      w.forEach((v, k) => {
        if (v.kind === "title") return;
        const E = [...n.get(v) ?? [], ...o.get(v) ?? []].filter((W) => l.has(W));
        let S = v.offset;
        if (E.length > 0) {
          let W = 0, N = 0;
          for (const at of E) {
            const V = i.get(v)?.get(at) ?? 1;
            W += V * (at.offset + at.anchor), N += V;
          }
          S = W / N - v.anchor;
        }
        const z = w[k - 1], O = w[k + 1], R = z ? z.offset + z.c + un(z, v) : -1 / 0, P = O ? O.offset - v.c - un(v, O) : 1 / 0;
        v.offset = Math.min(Math.max(S, R), Math.max(R, P));
      });
  }
  const h = c.find((x) => x.some((M) => M.kind === "title")), u = h?.find((x) => x.kind === "title");
  if (h && u) {
    const x = e.members.filter((v) => v.kind !== "hold" && v.kind !== "title");
    u.offset = x.length > 0 ? Math.min(...x.map((v) => v.offset)) : 0;
    let M = u.offset + u.c, w = u;
    for (const v of h)
      v === u || v.kind === "hold" || (v.offset = Math.max(v.offset, M + un(w, v)), M = v.offset + v.c, w = v);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const x of e.members)
    x.kind !== "hold" && (d = Math.min(d, x.offset), f = Math.max(f, x.offset + x.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = D.groupPad + (r ? D.groupHeader : 0);
  let g = f - d;
  const b = r ? D.groupHeader : a;
  let m = 0;
  g < b && (m = (b - g) / 2, g = b);
  for (const x of e.members) x.offset = x.kind === "hold" ? p + m : x.offset - d + p + m;
  e.size = p + g + D.groupPad;
}
function Jx(e, t, s, n, o) {
  const i = [], r = /* @__PURE__ */ new Map();
  for (const m of t.values()) {
    const x = { kind: "block", block: m, top: 0 };
    i.push(x);
    for (const M of m.members) r.set(M, x);
  }
  for (const m of e)
    for (const x of m) {
      if (r.has(x)) continue;
      const M = { kind: "el", el: x, top: 0 };
      i.push(M), r.set(x, M);
    }
  const a = (m) => m.kind === "el" ? m.el.c : m.block.size, l = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map();
  for (const m of i)
    l.set(m, /* @__PURE__ */ new Map()), c.set(m, /* @__PURE__ */ new Map());
  for (const m of e)
    for (let x = 0; x + 1 < m.length; x++) {
      const M = m[x], w = m[x + 1], v = r.get(M), k = r.get(w);
      if (v === k) continue;
      const E = v.kind === "block" || k.kind === "block" ? D.blockGap : un(M, w), S = c.get(v)?.get(k) ?? -1 / 0;
      E > S && (c.get(v)?.set(k, E), l.get(k)?.set(v, E));
    }
  const h = new Map(i.map((m) => [m, l.get(m)?.size ?? 0])), u = i.filter((m) => h.get(m) === 0), d = [];
  for (; u.length > 0; ) {
    const m = u.shift();
    d.push(m);
    for (const x of c.get(m)?.keys() ?? []) {
      const M = (h.get(x) ?? 0) - 1;
      h.set(x, M), M === 0 && u.push(x);
    }
  }
  if (d.length < i.length) {
    const m = new Set(d);
    for (const x of i) m.has(x) || d.push(x);
  }
  for (const m of d) {
    let x = 0;
    for (const [M, w] of l.get(m) ?? []) x = Math.max(x, M.top + a(M) + w);
    m.top = x;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [m, x] of r) f.set(m, x.kind === "block" ? m.offset + m.anchor : m.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const m of i) {
    const x = [], M = m.kind === "el" ? [m.el] : m.block.members;
    for (const w of M)
      for (const v of [...s.get(w) ?? [], ...n.get(w) ?? []]) {
        const k = r.get(v);
        !k || k === m || x.push({ own: f.get(w) ?? 0, other: k, otherRel: f.get(v) ?? 0, w: o.get(w)?.get(v) ?? 1 });
      }
    p.set(m, x);
  }
  const g = /* @__PURE__ */ new Map();
  for (const m of i) g.set(m, { preds: [...l.get(m) ?? []], succs: [...c.get(m) ?? []] });
  const b = d.slice().reverse();
  for (let m = 0; m < 60; m++) {
    const x = m % 2 === 0 ? d : b;
    let M = 0;
    for (const w of x) {
      const v = p.get(w) ?? [];
      if (v.length === 0) continue;
      let k = 0, E = 0;
      for (const W of v)
        k += W.w * (W.other.top + W.otherRel - W.own), E += W.w;
      const S = k / E;
      let z = -1 / 0, O = 1 / 0;
      const R = g.get(w);
      for (const [W, N] of R?.preds ?? []) z = Math.max(z, W.top + a(W) + N);
      for (const [W, N] of R?.succs ?? []) O = Math.min(O, W.top - a(w) - N);
      z > O && (O = z);
      const P = Math.min(Math.max(S, z), O);
      M = Math.max(M, Math.abs(P - w.top)), w.top = P;
    }
    if (M < 0.05 && m > 4) break;
  }
  for (const m of i)
    m.kind === "el" ? m.el.pos = m.top : m.block.top = m.top;
}
function Qx(e, t, s, n, o) {
  const i = (c, h) => {
    const u = c.group !== null && c.group !== h.group ? n.get(c.group) : void 0;
    return u ? u.top + u.size + D.blockGap : o(c) + c.c + un(c, h);
  }, r = (c, h) => {
    const u = c.group !== null && c.group !== h.group ? n.get(c.group) : void 0;
    return u ? u.top - D.blockGap : o(c) - un(h, c);
  }, a = (c, h) => {
    const u = t[s(c.layer)] ?? [], d = u.indexOf(c), f = u[d - 1], p = u[d + 1], g = o(c) + h;
    if (f && i(f, c) > g + 0.01 || p && g + c.c > r(p, c) + 0.01) return !1;
    const b = c.group !== null ? n.get(c.group) : void 0;
    if (b) {
      const m = c.offset + h;
      if (m < D.groupPad - 0.01 || m + c.c > b.size - D.groupPad + 0.01) return !1;
      c.offset = m;
    } else c.pos += h;
    return !0;
  }, l = (c) => c.kind === "node" ? o(c) + (c.node?.attach?.centre(c.c) ?? c.c / 2) : o(c) + c.anchor;
  for (let c = 0; c < 3; c++)
    for (const h of e)
      for (let u = 1; u + 1 < h.elements.length; u++) {
        const d = h.elements[u];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = o(d) + d.anchor, p = [l(h.elements[u - 1]) - f, l(h.elements[u + 1]) - f].filter((g) => Math.abs(g) > 0.01 && Math.abs(g) < D.straightReach).sort((g, b) => Math.abs(g) - Math.abs(b));
        for (const g of p) if (a(d, g)) break;
      }
}
function tk(e, t) {
  const s = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map(), o = (i, r, a, l, c) => {
    let h = n.get(i);
    h || (h = /* @__PURE__ */ new Map(), n.set(i, h)), h.set(r, [...h.get(r) ?? [], { key: a, other: l, corridor: c }]);
  };
  for (const i of e) {
    const r = i.elements[0], a = i.elements[i.elements.length - 1], l = i.elements[1], c = i.elements[i.elements.length - 2];
    r.kind === "node" && o(r, "far", `out:${i.id}`, t(l) + l.anchor, i.edge.corridor), a.kind === "node" && o(a, "near", `in:${i.id}`, t(c) + c.anchor, i.edge.corridor);
  }
  for (const [i, r] of n)
    for (const [a, l] of r) {
      l.sort((E, S) => E.other - S.other || E.key.localeCompare(S.key));
      const c = t(i), [h, u] = vf(i.node, a), d = i.node?.span?.(a, i.c), f = c + (d ? d[0] : h), p = c + (d ? d[1] : i.c - u), g = Math.min(Math.max(f, c + (i.node?.attach?.centre(i.c) ?? i.c / 2)), Math.max(f, p)), b = l.length;
      if (b === 1) {
        const E = l[0];
        s.set(E.key, g);
        continue;
      }
      const m = [];
      for (let E = 0; E + 1 < b; E++) m.push(Math.max(D.portSpread, wf(l[E].corridor, l[E + 1].corridor)));
      const x = m.reduce((E, S) => E + S, 0), M = x > 0 ? Math.min(1, Math.max(0, p - f) / x) : 0, w = x * M;
      let v = g - w / 2;
      v < f && (v = f), v + w > p && (v = Math.max(f, p - w));
      let k = v;
      l.forEach((E, S) => {
        s.set(E.key, k), k += (m[S] ?? 0) * M;
      });
    }
  return s;
}
function uh(e, t) {
  return [e, { m: e.m + (t.m - e.m) / 3, c: e.c + (t.c - e.c) / 3 }, { m: e.m + 2 * (t.m - e.m) / 3, c: e.c + 2 * (t.c - e.c) / 3 }, t];
}
const fi = 0.5523;
function Ti(e) {
  const t = [];
  if (e.length < 2) return t;
  let s = e[0];
  for (let n = 1; n < e.length; n++) {
    const o = e[n], i = e[n + 1];
    if (!i) {
      Math.hypot(o.m - s.m, o.c - s.c) > 0.01 && t.push(uh(s, o));
      break;
    }
    const r = e[n - 1], a = Math.hypot(o.m - r.m, o.c - r.c), l = Math.hypot(i.m - o.m, i.c - o.c), c = Math.min(D.corner, a / 2, l / 2), h = { m: (o.m - r.m) / (a || 1), c: (o.c - r.c) / (a || 1) }, u = { m: (i.m - o.m) / (l || 1), c: (i.c - o.c) / (l || 1) }, d = { m: o.m - h.m * c, c: o.c - h.c * c }, f = { m: o.m + u.m * c, c: o.c + u.c * c };
    Math.hypot(d.m - s.m, d.c - s.c) > 0.01 && t.push(uh(s, d)), c > 0.01 && t.push([d, { m: d.m + h.m * c * fi, c: d.c + h.c * c * fi }, { m: f.m - u.m * c * fi, c: f.c - u.c * c * fi }, f]), s = f;
  }
  return t;
}
function Oa(e, t) {
  return Math.max(0, e.bands.findIndex(([s, n]) => t >= s && t <= n));
}
function ek(e) {
  const t = e.extent.m0 + e.extent.m1, s = (i) => ({ m: t - i.m, c: i.c }), n = (i) => ({ ...i, m: t - i.m - i.mw }), o = /* @__PURE__ */ new Map();
  for (const [i, r] of e.chains)
    o.set(i, {
      cubics: r.cubics.map((a) => a.map(s)),
      first: s(r.first),
      last: s(r.last),
      label: r.label ? n(r.label) : null,
      labelAside: r.labelAside ? n(r.labelAside) : null,
      mid: s(r.mid)
    });
  return {
    nodes: new Map([...e.nodes].map(([i, r]) => [i, n(r)])),
    groups: new Map([...e.groups].map(([i, r]) => [i, n(r)])),
    chains: o,
    extent: e.extent
  };
}
function Ea(e, t, s) {
  const n = e.direction === "right", o = new Set(e.nodes.map((A) => A.id)), r = e.edges.filter((A) => o.has(A.from) && o.has(A.to) && A.from !== A.to).map((A) => {
    const tt = t.reversed.has(A.id), dt = tt ? A.to : A.from, ut = tt ? A.from : A.to;
    return { edge: A, u: dt, v: ut, reversed: tt, bu: Oa(s, t.rank.get(dt) ?? 0), bv: Oa(s, t.rank.get(ut) ?? 0) };
  }), a = r.filter((A) => A.bu !== A.bv), l = (A) => A.bv === A.bu + 1, c = [];
  s.bands.forEach(([A, tt], dt) => {
    const ut = a.some((H) => H.bv === dt) ? 1 : 0, _ = { right: n, flip: s.bands.length > 1 && dt % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, Z = /* @__PURE__ */ new Set();
    for (const H of e.nodes) {
      const K = t.rank.get(H.id) ?? 0;
      K < A || K > tt || (Z.add(H.id), _.nodes.push({ node: H, layer: 2 * (K - A + ut) }));
    }
    const U = new Set(e.nodes.filter((H) => Z.has(H.id) && H.group !== null).map((H) => H.group));
    _.groups = e.groups.filter((H) => U.has(H.id) || dt === 0 && !e.nodes.some((K) => K.group === H.id));
    const F = 2 * (tt - A + ut + 1), et = (H) => 2 * ((t.rank.get(H) ?? 0) - A + ut);
    for (const H of r)
      if (H.bu === dt && H.bv === dt) _.edges.push({ edge: H.edge, from: `n:${H.u}`, to: `n:${H.v}`, labelled: !0 });
      else if (H.bu === dt) {
        const K = `x:${H.edge.id}`, pt = l(H);
        _.anchors.push({ key: K, layer: pt ? et(H.u) + 2 : F, corridor: H.edge.corridor, ...pt ? { pin: "last" } : {} }), _.edges.push({ edge: H.edge, from: `n:${H.u}`, to: K, labelled: !0 });
      } else if (H.bv === dt) {
        const K = `e:${H.edge.id}`, pt = l(H);
        _.anchors.push({ key: K, layer: pt ? et(H.v) - 2 : 0, corridor: H.edge.corridor, ...pt ? { pin: "first" } : {} }), _.edges.push({ edge: H.edge, from: K, to: `n:${H.v}`, labelled: !1 });
      }
    c.push(Fx(_));
  });
  const h = s.bands.length > 1;
  for (let A = 1; A < c.length; A += 2) h && (c[A] = ek(c[A]));
  const u = (A) => A % 2 === 0 ? "high" : "low", d = (A) => A % 2 === 0 ? "low" : "high", f = (A) => u(A.bu) === d(A.bv) && !l(A), p = Math.min(D.gutterLaneMax, Math.max(D.laneGap, ...a.map((A) => D.corridorShare * A.edge.corridor))), g = /* @__PURE__ */ new Map();
  for (const A of a) {
    if (f(A)) continue;
    const tt = A.bv - 1;
    g.set(tt, [...g.get(tt) ?? [], A]);
  }
  const b = Math.max(0, ...c.map((A) => A.extent.m1 - A.extent.m0)), m = [];
  let x = 0;
  c.forEach((A, tt) => {
    const dt = tt % 2 === 1 && h ? b - A.extent.m1 : -A.extent.m0;
    m.push({ dm: dt, dc: x - A.extent.c0 });
    const ut = g.get(tt)?.length ?? 0;
    x += A.extent.c1 - A.extent.c0 + 2 * D.gutterPad + Math.max(0, ut - 1) * p;
  });
  const M = (A, tt) => ({ m: tt.m + (m[A]?.dm ?? 0), c: tt.c + (m[A]?.dc ?? 0) }), w = (A, tt) => ({ ...tt, m: tt.m + (m[A]?.dm ?? 0), c: tt.c + (m[A]?.dc ?? 0) }), v = (A) => {
    const tt = c[A.bu]?.chains.get(A.edge.id);
    return tt ? M(A.bu, tt.last) : { m: 0, c: 0 };
  }, k = (A) => {
    const tt = c[A.bv]?.chains.get(A.edge.id);
    return tt ? M(A.bv, tt.first) : { m: 0, c: 0 };
  }, E = /* @__PURE__ */ new Map();
  for (const A of ["high", "low"]) {
    const tt = a.filter((ut) => !l(ut) && (u(ut.bu) === A || d(ut.bv) === A)), dt = (ut) => f(ut) ? Math.abs(k(ut).c - v(ut).c) : 1 / 0;
    tt.sort((ut, _) => dt(ut) - dt(_) || v(ut).c - v(_).c || ut.edge.id.localeCompare(_.edge.id)), tt.forEach((ut, _) => E.set(`${A}|${ut.edge.id}`, A === "high" ? b + D.lanePad + _ * D.laneGap : -20 - _ * D.laneGap));
  }
  const S = /* @__PURE__ */ new Map();
  for (const [A, tt] of g) {
    const dt = (U) => l(U) ? Math.abs(k(U).m - v(U).m) : 1e9 + v(U).c, ut = tt.slice().sort((U, F) => dt(F) - dt(U) || U.edge.id.localeCompare(F.edge.id)), _ = c[A], Z = (m[A]?.dc ?? 0) + (_?.extent.c1 ?? 0) + D.gutterPad;
    ut.forEach((U, F) => S.set(U, Z + (ut.length - 1 - F) * p));
  }
  const z = (A) => n ? { x: A.m, y: A.c } : { x: A.c, y: A.m }, O = (A) => n ? { x: A.m, y: A.c, width: A.mw, height: A.cw } : { x: A.c, y: A.m, width: A.cw, height: A.mw }, R = /* @__PURE__ */ new Map(), P = /* @__PURE__ */ new Map(), W = /* @__PURE__ */ new Map(), N = /* @__PURE__ */ new Map();
  c.forEach((A, tt) => {
    for (const [dt, ut] of A.nodes) {
      const _ = w(tt, ut);
      R.set(dt, O(_));
      const Z = t.rank.get(dt) ?? 0, U = N.get(Z);
      N.set(Z, U ? { m0: Math.min(U.m0, _.m), m1: Math.max(U.m1, _.m + _.mw), c0: Math.min(U.c0, _.c), c1: Math.max(U.c1, _.c + _.cw) } : { m0: _.m, m1: _.m + _.mw, c0: _.c, c1: _.c + _.cw });
    }
    for (const [dt, ut] of A.groups) {
      const _ = O(w(tt, ut));
      P.has(dt) || P.set(dt, _), W.set(dt, [...W.get(dt) ?? [], _]);
    }
  });
  const at = (A, tt) => tt.map((dt) => M(A, dt)), V = /* @__PURE__ */ new Map();
  for (const A of r) {
    const tt = c[A.bu]?.chains.get(A.edge.id);
    if (!tt) continue;
    let dt = tt.cubics.map((K) => at(A.bu, K)), ut = M(A.bu, tt.mid);
    const _ = tt.label ? w(A.bu, tt.label) : null, Z = tt.labelAside ? w(A.bu, tt.labelAside) : null;
    if (A.bu !== A.bv) {
      const K = c[A.bv]?.chains.get(A.edge.id);
      if (!K) continue;
      const pt = M(A.bu, tt.last), bt = M(A.bv, K.first), Yt = E.get(`${u(A.bu)}|${A.edge.id}`) ?? b;
      if (l(A)) {
        const le = S.get(A) ?? (pt.c + bt.c) / 2;
        dt.push(...Ti(_i([pt, { m: pt.m, c: le }, { m: bt.m, c: le }, bt]))), tt.label || (ut = { m: (pt.m + bt.m) / 2, c: le });
      } else if (f(A))
        dt.push(...Ti(_i([pt, { m: Yt, c: pt.c }, { m: Yt, c: bt.c }, bt]))), tt.label || (ut = { m: Yt, c: (pt.c + bt.c) / 2 });
      else {
        const le = E.get(`${d(A.bv)}|${A.edge.id}`) ?? 0, je = S.get(A) ?? pt.c;
        dt.push(...Ti(_i([pt, { m: Yt, c: pt.c }, { m: Yt, c: je }, { m: le, c: je }, { m: le, c: bt.c }, bt]))), tt.label || (ut = { m: Yt, c: (pt.c + je) / 2 });
      }
      dt.push(...K.cubics.map((le) => at(A.bv, le)));
    }
    if (A.reversed && (dt = dt.slice().reverse().map((K) => [K[3], K[2], K[1], K[0]])), dt.length === 0) continue;
    const U = dt.map((K) => K.map(z)), F = U[U.length - 1];
    let et = { x: F[3].x - F[2].x, y: F[3].y - F[2].y };
    Math.hypot(et.x, et.y) < 0.01 && (et = { x: F[3].x - F[0].x, y: F[3].y - F[0].y });
    const H = Math.hypot(et.x, et.y) || 1;
    V.set(A.edge.id, {
      id: A.edge.id,
      segments: U,
      mid: z(ut),
      axis: n ? "horizontal" : "vertical",
      label: _ ? O(_) : null,
      labelAside: Z ? O(Z) : null,
      start: U[0][0],
      end: F[3],
      endDirection: { x: et.x / H, y: et.y / H }
    });
  }
  let q = 1 / 0, it = 1 / 0, Q = -1 / 0, lt = -1 / 0;
  const Y = (A) => {
    q = Math.min(q, A.x), it = Math.min(it, A.y), Q = Math.max(Q, A.x + A.width), lt = Math.max(lt, A.y + A.height);
  };
  for (const A of R.values()) Y(A);
  for (const A of W.values()) for (const tt of A) Y(tt);
  for (const A of V.values()) {
    A.label && Y(A.label), A.labelAside && Y(A.labelAside);
    for (const tt of A.segments) for (const dt of tt) Y({ x: dt.x, y: dt.y, width: 0, height: 0 });
  }
  q === 1 / 0 && (q = 0, it = 0, Q = 0, lt = 0);
  const J = D.margin - q, wt = D.margin - it, ot = (A) => ({ x: A.x + J, y: A.y + wt, width: A.width, height: A.height }), ct = (A) => ({ x: A.x + J, y: A.y + wt });
  for (const [A, tt] of R) R.set(A, ot(tt));
  for (const [A, tt] of P) P.set(A, ot(tt));
  for (const [A, tt] of W) W.set(A, tt.map(ot));
  for (const [A, tt] of V)
    V.set(A, {
      ...tt,
      segments: tt.segments.map((dt) => dt.map(ct)),
      mid: ct(tt.mid),
      label: tt.label ? ot(tt.label) : null,
      labelAside: tt.labelAside ? ot(tt.labelAside) : null,
      start: ct(tt.start),
      end: ct(tt.end)
    });
  return {
    layout: { direction: e.direction, width: Q - q + 2 * D.margin, height: lt - it + 2 * D.margin, nodes: R, groups: P, groupParts: W, edges: V, bands: s.bands.length },
    rankExtent: N
  };
}
function _a(e, t, s) {
  const n = ht.height - 2 * ht.pad, o = ht.height * s - 2 * ht.pad;
  return Math.min(ht.maxScale, o / Math.max(1, e), n / Math.max(1, t));
}
function sk(e, t) {
  const s = e.maxRank, n = new Set(e.breaks), o = /* @__PURE__ */ new Set();
  for (let a = 0; a < s; a++) o.add(Math.round(t(0, a)));
  const i = /* @__PURE__ */ new Set(), r = [];
  for (const a of [...o].sort((l, c) => l - c)) {
    const l = [];
    let c = 0;
    for (; c <= s; ) {
      let u = c;
      for (; u + 1 <= s && t(c, u + 1) <= a + 0.5; ) u++;
      if (u < s) {
        for (let d = u; d > c; d--)
          if (n.has(d + 1) && t(c, d) >= D.foldUnitShare * a) {
            u = d;
            break;
          }
      }
      l.push([c, u]), c = u + 1;
    }
    if (l.length < 2 || l.length > D.foldMax) continue;
    const h = l.map((u) => u.join("-")).join(",");
    i.has(h) || (i.add(h), r.push({ bands: l }));
  }
  return r;
}
function nk(e, t, s, n) {
  const o = s.direction === "right", i = s.aspect ?? 1, r = (w, v) => {
    let k = 1 / 0, E = -1 / 0, S = 1 / 0, z = -1 / 0;
    for (let O = w; O <= v; O++) {
      const R = e.rankExtent.get(O);
      R && (k = Math.min(k, R.m0), E = Math.max(E, R.m1), S = Math.min(S, R.c0), z = Math.max(z, R.c1));
    }
    return k === 1 / 0 ? { main: 0, cross: 0 } : { main: E - k, cross: z - S };
  }, a = e.layout, l = o ? a.width : a.height, c = o ? a.height : a.width, h = r(0, t.maxRank), u = Math.max(0, l - h.main), d = Math.max(0, c - h.cross), f = (w, v) => o ? _a(w, v, i) : _a(v, w, i), p = new Set(s.nodes.map((w) => w.id)), g = new Map(s.nodes.map((w) => [w.id, w.group])), b = s.edges.filter((w) => p.has(w.from) && p.has(w.to) && w.from !== w.to), m = f(l, c), x = [], M = (w, v) => {
    if (!v) return !0;
    const k = D.foldTie;
    return w.zoom > v.zoom * k ? !0 : v.zoom > w.zoom * k ? !1 : w.wraps !== v.wraps ? w.wraps < v.wraps : w.inner !== v.inner ? w.inner < v.inner : w.plan.bands.length < v.plan.bands.length;
  };
  for (const w of sk(t, (v, k) => r(v, k).main)) {
    let v = 0, k = 0;
    for (const [R, P] of w.bands) {
      const W = r(R, P);
      v = Math.max(v, W.main), k += W.cross + d * D.bandSlack;
    }
    const E = w.bands.length;
    k += d * (1 - D.bandSlack) + (E - 1) * (2 * D.gutterPad + D.laneGap), v += u + 2 * D.lanePad + 2 * D.laneGap;
    const S = (R) => Oa(w, t.rank.get(R) ?? 0);
    let z = 0, O = 0;
    for (const R of b) {
      if (S(R.from) === S(R.to)) continue;
      z++;
      const P = g.get(R.from) ?? null;
      P !== null && P === (g.get(R.to) ?? null) && O++;
    }
    x.push({ plan: w, zoom: f(v, k), wraps: z, inner: O });
  }
  return x.sort((w, v) => M(w, v) ? -1 : M(v, w) ? 1 : 0), x.filter((w) => w.zoom > m * D.foldEstimateSlack).slice(0, D.foldTry).map((w) => ({ plan: w.plan, zoom: w.zoom }));
}
function ok(e) {
  const t = [];
  for (const s of e.edges.values()) {
    const n = [];
    s.segments.forEach((o, i) => {
      i === 0 && n.push({ x: o[0].x, y: o[0].y }), n.push({ x: o[3].x, y: o[3].y });
    }), t.push(n);
  }
  return t;
}
function ik(e, t, s, n) {
  const o = (t.x - e.x) * (n.y - s.y) - (t.y - e.y) * (n.x - s.x);
  if (Math.abs(o) < 1e-9) return !1;
  const i = ((s.x - e.x) * (n.y - s.y) - (s.y - e.y) * (n.x - s.x)) / o, r = ((s.x - e.x) * (t.y - e.y) - (s.y - e.y) * (t.x - e.x)) / o;
  return i > 1e-6 && i < 1 - 1e-6 && r > 1e-6 && r < 1 - 1e-6;
}
function rk(e) {
  const t = ok(e);
  let s = 0, n = 0;
  const o = (e.width + e.height) / 2, i = t.map((c) => {
    let h = 0, u = 1 / 0, d = 1 / 0, f = -1 / 0, p = -1 / 0;
    return c.forEach((g, b) => {
      b > 0 && (h += Math.hypot(g.x - c[b - 1].x, g.y - c[b - 1].y)), u = Math.min(u, g.x), d = Math.min(d, g.y), f = Math.max(f, g.x), p = Math.max(p, g.y);
    }), s += h, h > o && n++, { x0: u, y0: d, x1: f, y1: p };
  });
  let r = 0;
  for (let c = 0; c < t.length; c++)
    for (let h = c + 1; h < t.length; h++) {
      const u = i[c], d = i[h];
      if (u.x1 < d.x0 || d.x1 < u.x0 || u.y1 < d.y0 || d.y1 < u.y0) continue;
      const f = t[c], p = t[h];
      for (let g = 1; g < f.length; g++) {
        const b = f[g - 1], m = f[g], x = Math.min(b.x, m.x), M = Math.max(b.x, m.x), w = Math.min(b.y, m.y), v = Math.max(b.y, m.y);
        for (let k = 1; k < p.length; k++) {
          const E = p[k - 1], S = p[k];
          Math.max(E.x, S.x) < x || Math.min(E.x, S.x) > M || Math.max(E.y, S.y) < w || Math.min(E.y, S.y) > v || ik(b, m, E, S) && r++;
        }
      }
    }
  const a = [...e.groupParts.values()].filter((c) => c.length > 1).length;
  let l = 0;
  for (const c of e.groupParts.values())
    for (const h of c) {
      let u = 0;
      for (const d of e.nodes.values()) {
        const f = Math.min(h.x + h.width, d.x + d.width) - Math.max(h.x, d.x), p = Math.min(h.y + h.height, d.y + d.height) - Math.max(h.y, d.y);
        f > 0 && p > 0 && (u += f * p);
      }
      l += Math.max(0, h.width * h.height - D.frameFill * u);
    }
  return { length: s / D.lineUnit, long: n, crossings: r, split: a, emptyFrame: l / (D.lineUnit * D.lineUnit) };
}
function ak(e) {
  return e.length + D.scoreLong * e.long + D.scoreCrossing * e.crossings + D.scoreSplit * e.split + D.scoreEmptyFrame * e.emptyFrame;
}
function lk(e) {
  const t = e.aspect ?? 1.7777777777777777, s = e.readable ?? D.readableDefault, n = (l) => _a(l.width, l.height, t), o = e.nodes.length > D.foldTryNodes, i = e.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], r = [], a = (l, c, h) => {
    const u = rk(l);
    r.push({ layout: l, mode: c, bands: h, zoom: n(l), quality: u, score: ak(u) });
  };
  for (const l of i) {
    const c = bf(e, l), h = Ea(e, c, { bands: [[0, c.maxRank]] });
    if (a(h.layout, l, [[0, c.maxRank]]), c.maxRank === 0) continue;
    const u = n(h.layout), d = nk(h, c, e), f = e.nodes.length <= D.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      u >= s && p.zoom < u / D.textMuchSmaller || a(Ea(e, c, p.plan).layout, l, p.plan.bands);
  }
  return r;
}
function ck(e, t) {
  const s = e.filter((n) => n.zoom >= t);
  if (s.length > 0) {
    const n = Math.max(...s.map((a) => a.zoom)), o = s.filter((a) => a.zoom >= n * D.textMuchSmaller), i = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= i * D.scoreTie + D.scoreTieAbs).slice().sort((a, l) => l.zoom - a.zoom || a.score - l.score)[0];
  }
  return e.slice().sort((n, o) => Math.abs(n.zoom - o.zoom) <= Math.max(n.zoom, o.zoom) * (1 - 1 / D.foldTieClose) ? n.score - o.score : o.zoom - n.zoom)[0];
}
function hk(e) {
  if (e.aspect === void 0) {
    const n = bf(e);
    return Ea(e, n, { bands: [[0, n.maxRank]] }).layout;
  }
  const t = e.readable ?? D.readableDefault, s = lk(e);
  return (ck(s, t) ?? s[0]).layout;
}
function uk(e) {
  switch (e) {
    case "database":
    case "cache":
    case "storage":
      return "cylinder";
    case "queue":
      return "pipe";
    case "user":
      return "person";
    case "external":
      return "cloud";
    case "file":
      return "page";
    default:
      return "box";
  }
}
const zt = {
  minWidth: 120,
  maxText: 136,
  minHeight: 50,
  padX: 12,
  padY: 9,
  glyph: 16,
  glyphGap: 6,
  capRy: 6,
  pipeRx: 9,
  fold: 12,
  figure: 30,
  subGap: 2
}, $s = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function gn(e, t, s) {
  const n = e.get(t), o = /* @__PURE__ */ new Set(), i = n?.[s];
  typeof i == "string" && o.add(i);
  for (const r of e.scene.steps) {
    const a = r.set?.[t]?.[s];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function yf(e, t) {
  const s = gn(e, t, "sublabel");
  return s.length > 0 && s.every(hf) ? j.sublabelMono : j.sublabel;
}
function xf(e, t, s) {
  return e * j.label.line + (t > 0 ? zt.subGap + t * s.line : 0);
}
function dk(e, t, s) {
  const o = e.get(t)?.kind ?? "generic", i = uk(o), r = yf(e, t), a = gn(e, t, "label"), l = gn(e, t, "sublabel");
  let c = 0, h = 1, u = 0;
  for (const E of a) {
    const S = fe(E, j.label, zt.maxText, s);
    h = Math.max(h, S.length), c = Math.max(c, ys(S, j.label, s));
  }
  for (const E of l) {
    const S = fe(E, r, zt.maxText, s);
    u = Math.max(u, S.length), c = Math.max(c, ys(S, r, s));
  }
  c = Math.ceil(c);
  const d = xf(h, u, r), f = i !== "person", p = f ? zt.glyph + zt.glyphGap : 0;
  let g = zt.padX, b = zt.padX, m = zt.padY, x = zt.padY;
  i === "cylinder" ? (m = zt.capRy * 2 + 7, x = 9) : i === "pipe" ? (g = zt.pipeRx * 2 + 6, b = zt.pipeRx + 12) : i === "cloud" ? (g = 22, b = 22, m = 15, x = 15) : i === "page" ? b = zt.padX + 4 : i === "person" && (m = 8 + zt.figure + 6, x = 6, g = 8, b = 8);
  let M = g + p + c + b, w = m + d + x;
  i === "person" ? M = Math.max(M, 76) : M = Math.max(M, zt.minWidth), i !== "person" && (w = Math.max(w, zt.minHeight + (i === "cylinder" ? 8 : 0))), M = Math.ceil(M / 2) * 2, w = Math.ceil(w / 2) * 2;
  const v = p + c, k = i === "person" ? (M - c) / 2 : g + (M - g - b - v) / 2;
  return {
    id: t,
    shape: i,
    kind: o,
    width: M,
    height: w,
    glyph: f,
    textX: i === "person" ? M / 2 : k + p,
    textTop: m,
    textBottom: w - x,
    textWidth: c,
    centred: i === "person",
    subStyle: r
  };
}
function* fk(e) {
  for (const t of e.objects.values()) {
    if (t.type === "node") {
      for (const n of gn(e, t.id, "label")) yield [n, j.label, zt.maxText];
      const s = yf(e, t.id);
      for (const n of gn(e, t.id, "sublabel")) yield [n, s, zt.maxText];
    }
    if (t.type === "edge") for (const s of gn(e, t.id, "label")) yield [s, j.edgeLabel, $s.maxText];
  }
}
function pk(e, t, s) {
  const n = gn(e, t, "label"), o = e.get(t)?.change !== null || e.scene.steps.some((c) => c.mark?.[t] !== void 0 && c.mark[t] !== "none"), i = e.scene.steps.some((c) => {
    const h = c.set?.[t]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (n.length === 0) return null;
  let r = 0, a = 1;
  for (const c of n) {
    const h = fe(c, j.edgeLabel, $s.maxText, s);
    a = Math.max(a, h.length), r = Math.max(r, ys(h, j.edgeLabel, s));
  }
  const l = o ? $s.markRoom : 0;
  return { width: Math.ceil(r) + l + 2, height: a * j.edgeLabel.line, textWidth: Math.ceil(r), markRoom: l, statusRoom: i ? $s.statusRoom : 0 };
}
const me = {
  title: 30,
  radius: 12,
  padX: 8,
  statusGap: 16,
  textGap: 7,
  markGap: 14,
  badgeInset: 10,
  minWidth: 240,
  markRoom: 14,
  endRoom: 12
}, us = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, Ce = {
  headCy: 15,
  headR: 7,
  shoulderTop: 24.5,
  shoulderBottom: 38,
  shoulderHalf: 15,
  curveY: 33,
  curveCtrlY: 26.5,
  curveCtrlX: 9,
  figureTop: 8,
  portInset: 3,
  statusDx: -19,
  statusY: 9,
  markY: 36,
  badgeDx: 24,
  openDx: 19
}, Re = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, Rn = 11, dh = 3, pi = 6, Zr = { mark: 24, badgeGap: 16, end: 8 }, fh = 13, Me = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, halo: 3, travel: 16 }, kf = Math.min(j.label.size, j.edgeLabel.size, j.groupLabel.size, j.packet.size, j.frameTitle.size, j.stubName.size), gk = ht.minText / kf, ph = 1.25, Ta = 16 / 9;
function gh(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Ta) / Math.log(ph));
  return Ta * ph ** Math.max(-8, Math.min(8, t));
}
const Co = j.stubName;
function Cl(e, t, s) {
  const n = t === "error" ? Me.errorRoom : 0;
  return e === null ? (t === "event" ? Me.eventDot : Me.dotWidth) + n : Math.ceil(s.width(e, j.packet)) + Me.pad + n;
}
function mk(e, t) {
  const s = /* @__PURE__ */ new Map();
  for (const n of e.scene.steps)
    for (const o of n.send ?? []) {
      const i = Cl(o.label ?? null, o.tone, t);
      for (let r = 0; r + 1 < o.path.length; r++)
        for (const a of e.edgesJoining(o.path[r] ?? "", o.path[r + 1] ?? "")) {
          const l = e.level(e.get(a)?.level ?? null)?.direction !== "down", c = s.get(a) ?? { across: 0, along: 0, run: 0 }, h = (l ? i : Me.height) + 2 * Me.clear + Me.travel;
          s.set(a, { across: Math.max(c.across, Me.height / 2 + Me.clear), along: Math.max(c.along, i / 2 + Me.clear), run: Math.max(c.run, h) });
        }
    }
  return s;
}
function gi(e, t, s) {
  const n = Math.min(1, Math.abs(e) / Math.max(1, t));
  return s * (1 - Math.sqrt(Math.max(0, 1 - n * n)));
}
function bk(e, t) {
  const s = t - 2 * Re.side, n = Math.max(2, Math.round(s / Re.bumpWidth)), o = s / n;
  if (e < Re.side || e > t - Re.side) return Re.base;
  const i = Math.min(n - 1, Math.floor((e - Re.side) / o)), r = Re.side + (i + 0.5) * o, a = o * Re.bumpRadius, l = Re.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, l - Math.sqrt(Math.max(0, a * a - (e - r) ** 2)));
}
function mh(e, t) {
  const s = t - Re.base, n = s * Re.lobe, o = (t + Re.base) / 2, i = Math.sqrt(Math.max(0, n * n - (s / 2) ** 2)), r = e - o;
  return Math.abs(r) >= n ? Re.side : Math.max(0, Re.side + i - Math.sqrt(n * n - r * r));
}
function vk(e, t) {
  const s = e.width;
  switch (e.shape) {
    case "cylinder":
      return t ? void 0 : { near: (n, o) => gi(n - o / 2, o / 2, zt.capRy), far: (n, o) => gi(n - o / 2, o / 2, zt.capRy), centre: (n) => n / 2 };
    case "pipe":
      return t ? { near: (n, o) => gi(n - o / 2, o / 2, zt.pipeRx), far: (n, o) => gi(n - o / 2, o / 2, zt.pipeRx), centre: (n) => n / 2 } : void 0;
    case "person": {
      if (!t) return { near: () => Ce.headCy - Ce.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const n = (o) => o < Ce.shoulderTop ? s / 2 - Ce.headR - 1 : o <= Ce.shoulderBottom ? s / 2 - Ce.shoulderHalf - 1 : Math.max(0, (s - e.textWidth) / 2 - 3);
      return { near: n, far: n, centre: () => (Ce.shoulderTop + Ce.shoulderBottom) / 2 };
    }
    case "cloud":
      return t ? { near: (n, o) => Math.max(0, mh(n, o) - 1), far: (n, o) => Math.max(0, mh(n, o) - 1), centre: (n) => (n + Re.base) / 2 } : { near: (n) => Math.max(0, bk(n, s) - 1), far: () => 0, centre: (n) => n / 2 };
    default:
      return;
  }
}
function wk(e, t) {
  const s = e.width;
  return t ? () => [Ce.figureTop + Ce.portInset, Ce.shoulderBottom - Ce.portInset] : (n, o) => n === "near" ? [o / 2 - Ce.shoulderHalf + Ce.portInset, o / 2 + Ce.shoulderHalf - Ce.portInset] : [Math.max(0, (s - e.textWidth) / 2), Math.min(s, (s + e.textWidth) / 2)];
}
function $f(e, t, s) {
  let n = 0;
  const o = /* @__PURE__ */ new Set();
  for (const i of e.scene.steps) {
    const r = i.set?.[t]?.badge;
    typeof r == "string" && o.add(r);
  }
  for (const i of o) n = Math.max(n, qt(i, s));
  return n;
}
function yk(e, t, s, n) {
  const o = $f(e, t.id, n), i = e.get(t.id)?.hasInside ?? !1;
  return t.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : s ? { nearStart: Rn, nearEnd: Rn, farStart: o > 0 ? fh : pi, farEnd: i ? Rn : pi } : { nearStart: Rn + dh, nearEnd: o > 0 ? Math.max(fh, o - vs.overhang + dh) : pi, farStart: Rn, farEnd: i ? Rn : pi };
}
function xk(e, t, s) {
  const n = e.get(t), o = /* @__PURE__ */ new Set([n?.label ?? ""]);
  let i = 0, r = n?.change !== null && n?.change !== void 0;
  for (const l of e.scene.steps) {
    const c = l.set?.[t];
    typeof c?.label == "string" && o.add(c.label), typeof c?.badge == "string" && (i = Math.max(i, qt(c.badge, s))), l.mark?.[t] !== void 0 && l.mark[t] !== "none" && (r = !0);
  }
  let a = 0;
  for (const l of o) a = Math.max(a, s.width(l, j.groupLabel));
  return Math.ceil(a + (r ? Zr.mark : 0) + (i > 0 ? i + Zr.badgeGap : 0) + Zr.end);
}
function Mf(e, t) {
  const s = /* @__PURE__ */ new Set(), n = e.get(t)?.label;
  typeof n == "string" && s.add(n);
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && s.add(i);
  }
  return [...s];
}
function kk(e, t, s, n) {
  let o = 0;
  for (const i of Mf(e, t)) o = Math.max(o, s.width(i, n));
  return Math.ceil(o);
}
const Xi = " › ";
function $k(e, t) {
  const s = [
    ["left", Math.abs(e.x - t.x)],
    ["right", Math.abs(e.x - t.x - t.width)],
    ["top", Math.abs(e.y - t.y)],
    ["bottom", Math.abs(e.y - t.y - t.height)]
  ];
  return s.sort((n, o) => n[1] - o[1]), s[0][0];
}
function Mk(e, t, s) {
  const n = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  zl(t, fk(e)), Rs(t, e.scene.steps.flatMap((a) => [
    ...(a.send ?? []).flatMap((l) => l.label ? [[l.label, j.packet]] : []),
    ...Object.values(a.set ?? {}).flatMap((l) => typeof l?.badge == "string" ? [[l.badge, j.badge]] : [])
  ]));
  for (const a of e.objects.values())
    if (a.type === "node" && n.set(a.id, dk(e, a.id, t)), a.type === "edge") {
      const l = pk(e, a.id, t);
      l && o.set(a.id, l);
    }
  const i = mk(e, t), r = /* @__PURE__ */ new Map();
  for (const [a, l] of e.levels) {
    const c = l.direction === "right", h = {
      direction: l.direction,
      aspect: s,
      readable: gk,
      nodes: l.nodes.map((u) => {
        const d = n.get(u), f = e.get(u)?.group ?? null, p = { id: u, width: d?.width ?? zt.minWidth, height: d?.height ?? zt.minHeight, group: f !== null && l.groups.includes(f) ? f : null };
        if (!d) return p;
        const g = vk(d, c), b = d.shape === "person" ? wk(d, c) : void 0;
        return { ...p, reserve: yk(e, d, c, t), ...g ? { attach: g } : {}, ...b ? { span: b } : {} };
      }),
      edges: l.edges.map((u) => e.get(u)).filter((u) => u !== void 0 && u.ends !== null).map((u) => {
        const d = o.get(u.id), f = i.get(u.id);
        return {
          id: u.id,
          from: u.ends?.[0] ?? "",
          to: u.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: $s.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? c ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: l.groups.map((u) => ({ id: u, labelWidth: xk(e, u, t) }))
    };
    r.set(a, h);
  }
  return { nodes: n, edgeLabels: o, inputs: r };
}
function Sf(e, t, s) {
  const { nodes: n, edgeLabels: o, inputs: i } = Mk(e, t, s), r = /* @__PURE__ */ new Map();
  for (const [g, b] of i) r.set(g, hk(b));
  const a = r.get(an(null));
  if (!a) throw new Error("The scene has no top level.");
  const l = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (g, b, m, x, M) => {
    l.set(g, { key: g, owner: b, layout: m, x, y: M });
    for (const [w, v] of m.nodes) c.set(w, { x: v.x + x, y: v.y + M, width: v.width, height: v.height });
    for (const [w, v] of m.groupParts) {
      const k = v.map((E) => ({ x: E.x + x, y: E.y + M, width: E.width, height: E.height }));
      d.set(w, k), c.set(w, ce(k));
    }
  };
  f(an(null), null, a, 0, 0);
  const p = (g) => {
    const b = l.get(an(g)), m = e.level(g);
    if (!(!b || !m))
      for (const x of m.nodes) {
        const M = r.get(an(x)), w = b.layout.nodes.get(x), v = n.get(x);
        if (!M || !w || !v) continue;
        const k = { x: w.x + b.x, y: w.y + b.y, width: w.width, height: w.height }, S = e.ancestors(x).map((ot) => e.get(ot)?.label ?? ot).join(Xi), z = Math.max(1, ...Mf(e, x).map((ot) => fe(ot, j.label, v.textWidth, t).length)), O = me.title + (z - 1) * j.frameTitle.line, R = j.frameTitle.size / j.label.size, P = (S ? t.width(S + Xi, j.frameTitle) : 0) + v.textWidth * R, W = me.padX + me.statusGap + me.textGap + P + me.markGap + me.markRoom + $f(e, x, t) + me.badgeInset + me.endRoom, N = [];
        for (const ot of m.edges) {
          const ct = e.get(ot), A = b.layout.edges.get(ot);
          if (!ct?.ends || !A || ct.ends[0] !== x && ct.ends[1] !== x) continue;
          const tt = ct.ends[1] === x, dt = tt ? ct.ends[0] : ct.ends[1], ut = tt ? A.end : A.start, _ = b.layout.nodes.get(dt), Z = $k(ut, w), U = Z === "left" || Z === "right" ? (_ ? _.y + _.height / 2 : ut.y) * 1e3 + ut.y : (_ ? _.x + _.width / 2 : ut.x) * 1e3 + ut.x;
          N.push({ edge: ot, other: dt, side: Z, incoming: tt, order: U, label: o.get(ot), nameWidth: kk(e, dt, t, Co) });
        }
        const at = /* @__PURE__ */ new Map();
        for (const ot of N) at.set(ot.side, [...at.get(ot.side) ?? [], ot]);
        for (const ot of at.values()) ot.sort((ct, A) => ct.order - A.order || ct.edge.localeCompare(A.edge));
        const V = (ot, ct) => ct === "left" || ct === "right" ? Math.max(us.pitchSide, (ot.label?.height ?? 0) + $s.labelGap + Co.line + us.pitchPad) : Math.max(ot.nameWidth, 2 * ((ot.label?.width ?? 0) + $s.labelGap)) + us.pitchEnd, q = (ot) => (at.get(ot) ?? []).reduce((ct, A) => ct + V(A, ot), 0) + 2 * us.margin, it = Math.max(M.width, W, me.minWidth, q("top"), q("bottom")), Q = O + Math.max(M.height, q("left"), q("right")), lt = { x: k.x + k.width / 2 - it / 2, y: k.y + k.height / 2 - Q / 2, width: it, height: Q }, Y = lt.x + (it - M.width) / 2, J = lt.y + O + (Q - O - M.height) / 2, wt = [lt];
        for (const [ot, ct] of at) {
          const A = ot === "left" || ot === "right", tt = ct.reduce((ut, _) => ut + V(_, ot), 0);
          let dt = A ? lt.y + O + (Q - O) / 2 - tt / 2 : lt.x + it / 2 - tt / 2;
          for (const ut of ct) {
            const _ = V(ut, ot), Z = dt + _ / 2;
            dt += _;
            const U = ut.label?.width ?? 0, F = ut.label?.height ?? 0, et = Math.max(us.length, A ? U + us.labelRoom : F + us.labelRoom), H = ot === "right" || ot === "bottom" ? 1 : -1, K = A ? { x: ot === "right" ? lt.x + it : lt.x, y: Z } : { x: Z, y: ot === "bottom" ? lt.y + Q : lt.y }, pt = A ? { x: K.x + H * et, y: Z } : { x: Z, y: K.y + H * et }, bt = ut.incoming ? pt : K, Yt = ut.incoming ? K : pt, le = { x: (bt.x + Yt.x) / 2, y: (bt.y + Yt.y) / 2 }, je = Yt.x - bt.x, cs = Yt.y - bt.y, xe = Math.hypot(je, cs) || 1;
            let Nt = null, ze = null;
            ut.label && (A ? (Nt = { x: le.x - U / 2, y: le.y - $s.labelGap - F, width: U, height: F }, ze = { ...Nt, y: Nt.y - ut.label.statusRoom }) : (Nt = { x: le.x + $s.labelGap, y: le.y - F / 2, width: U, height: F }, ze = { ...Nt, x: Nt.x + ut.label.statusRoom }));
            const sn = {
              segments: [[bt, { x: bt.x + je / 3, y: bt.y + cs / 3 }, { x: bt.x + 2 * je / 3, y: bt.y + 2 * cs / 3 }, Yt]],
              mid: le,
              axis: A ? "horizontal" : "vertical",
              label: Nt,
              labelAside: ze,
              start: bt,
              end: Yt,
              endDirection: { x: je / xe, y: cs / xe }
            }, Cs = Co.line;
            let hs, Ze;
            if (A) {
              const Tn = pt.x + H * us.nameGap;
              hs = { x: Tn, y: Z - Cs / 2, anchor: ot === "right" ? "start" : "end" }, Ze = { x: ot === "right" ? Tn : Tn - ut.nameWidth, y: Z - Cs / 2, width: ut.nameWidth, height: Cs };
            } else {
              const Tn = ot === "bottom" ? pt.y + us.nameGap : pt.y - us.nameGap - Cs;
              hs = { x: Z, y: Tn, anchor: "middle" }, Ze = { x: Z - ut.nameWidth / 2, y: Tn, width: ut.nameWidth, height: Cs };
            }
            const uo = ce([
              { x: Math.min(bt.x, Yt.x), y: Math.min(bt.y, Yt.y), width: Math.abs(je), height: Math.abs(cs) },
              Ze,
              ...ze ? [ze] : [],
              ...Nt ? [Nt] : []
            ]);
            wt.push(uo);
            const jg = { edge: ut.edge, owner: x, other: ut.other, side: ot, route: sn, name: hs, nameRect: Ze, bounds: uo };
            let ni = u.get(ut.edge);
            ni || (ni = /* @__PURE__ */ new Map(), u.set(ut.edge, ni)), ni.set(x, jg);
          }
        }
        h.set(x, { id: x, rect: lt, title: O, prefix: S, bounds: ce(wt) }), f(an(x), x, M, Y, J), p(x);
      }
  };
  return p(null), { aspect: s, levels: l, nodes: n, edgeLabels: o, rects: c, frames: h, parts: d, stubs: u, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const Sk = {
  user: "User",
  client: "Client",
  service: "Service",
  function: "Function",
  worker: "Worker",
  agent: "Agent",
  database: "Database",
  cache: "Cache",
  storage: "Storage",
  queue: "Queue",
  file: "File",
  external: "External system",
  generic: "Node"
}, Ok = {
  sync: "sync (solid line)",
  async: "async (dashed line)",
  data: "data (dotted line)"
}, Gr = { node: 9, group: 12 }, Ek = 10;
function za(e, t, s, n = 0) {
  const o = s.objects.get(t)?.label ?? null;
  if (o !== null) return o;
  const i = e.get(t)?.ends;
  return i && n < 2 ? `${za(e, i[0], s, n + 1)} → ${za(e, i[1], s, n + 1)}` : t;
}
function _k(e) {
  return [...e.levels.values()].map((n, o) => ({ level: n, i: o })).sort((n, o) => n.level.depth - o.level.depth || n.i - o.i).map(({ level: n }) => [...n.groups, ...n.nodes, ...n.edges]);
}
function Al(e, t) {
  const s = e.get(t), n = s?.node ?? s?.edge ?? s?.groupDef, o = {};
  return n?.note !== void 0 && (o.note = n.note), n?.ref !== void 0 && (o.ref = n.ref), n?.data !== void 0 && (o.data = n.data), o;
}
function Tk(e, t, s, n) {
  const o = e.get(t);
  if (!o || o.kind === null) return;
  const i = [];
  for (const l of e.index.linesAt(t)) {
    const c = e.get(l)?.ends;
    if (!c || !s.drawn.has(l)) continue;
    const h = c[0] === t ? c[1] : c[0];
    s.drawn.has(h) && i.push({ role: c[0] === t ? "sends-to" : "receives-from", id: h, label: s.label(h), via: l, viaLabel: n.objects.get(l)?.label ?? null });
  }
  const r = [];
  o.group !== null && s.drawn.has(o.group) && (i.push({ role: "inside", id: o.group, label: s.label(o.group) }), r.push(`inside group ${T(s.label(o.group))}`)), o.level !== null && s.drawn.has(o.level) && (i.push({ role: "inside", id: o.level, label: s.label(o.level) }), r.push(`inside ${T(s.label(o.level))}`));
  const a = [];
  if (o.hasInside) {
    const l = e.level(t)?.nodes ?? [], c = s.openPath.includes(t);
    if (c)
      for (const h of l) s.drawn.has(h) && i.push({ role: "contains", id: h, label: s.label(h) });
    a.push(c ? `It is open: the picture shows the ${hn(l.length, "node")} inside it.` : `It holds a smaller flow of ${hn(l.length, "node")}, drawn when it is opened.`);
  }
  return {
    type: "node",
    noun: Sk[o.kind],
    kind: o.kind,
    ...Al(e, t),
    where: r,
    told: ["inside"],
    packets: n.moment.packets.filter((l) => l.path.includes(t)).map((l) => ({ label: l.label, tone: l.tone })),
    relations: i,
    sentences: a
  };
}
function zk(e, t, s, n) {
  const o = e.get(t);
  if (!o?.ends) return;
  const [i, r] = o.ends, a = o.style ?? "sync", l = [];
  s.drawn.has(i) && l.push({ role: "from", id: i, label: s.label(i) }), s.drawn.has(r) && l.push({ role: "to", id: r, label: s.label(r) });
  const c = [`from ${T(s.label(i))} to ${T(s.label(r))}`, Ok[a]];
  o.level !== null && s.drawn.has(o.level) && c.push(`inside ${T(s.label(o.level))}`);
  const h = _e(n.lasting), u = [];
  return h !== null && pn(e, t, n.lasting) && u.push(`It is drawn as a short stub at the frame of ${T(s.label(h))}, because its other end is outside that frame.`), {
    type: "edge",
    noun: "Edge",
    ...Al(e, t),
    extra: { style: a, from: i, to: r },
    where: c,
    told: ["from", "to"],
    packets: n.moment.packets.filter((d) => d.hops.some((f) => f.edge === t)).map((d) => ({ label: d.label, tone: d.tone })),
    relations: l,
    sentences: u
  };
}
function Rk(e, t, s) {
  const n = e.get(t);
  if (!n) return;
  const o = (e.level(n.level)?.nodes ?? []).filter((r) => e.get(r)?.group === t && s.drawn.has(r)), i = [];
  return n.level !== null && s.drawn.has(n.level) && i.push(`inside ${T(s.label(n.level))}`), {
    type: "group",
    noun: "Group",
    ...Al(e, t),
    where: i,
    relations: o.map((r) => ({ role: "contains", id: r, label: s.label(r) }))
  };
}
function bh(e, t) {
  const s = Object.create(e);
  return s.state = (n) => t.get(n) ?? e.state(n), s;
}
class Ck {
  constructor(t) {
    this.engine = t;
  }
  engine;
  cache = /* @__PURE__ */ new Map();
  lasting(t) {
    const s = of(this.engine.model, t);
    return { open: t, openPath: s, openNodes: new Set(s) };
  }
  viewed(t, s) {
    const n = this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, t)));
    if (_e(n.lasting) === s) return n;
    const o = `${String(n.index)}|${s ?? ""}`;
    let i = this.cache.get(o);
    return i || (i = Tx(this.engine.model.index, this.engine.machine.hooks, n, this.lasting(s)), this.cache.set(o, i)), i;
  }
  frame(t, s, n, o, i) {
    const r = this.engine.model, a = this.engine.machine, l = this.viewed(t, i.to), c = t < 0 ? ka(r, bh(a, /* @__PURE__ */ new Map([[-1, l]])), -1, 0, o, !1) : lf(r, bh(a, /* @__PURE__ */ new Map([[t - 1, this.viewed(t - 1, i.to)], [t, l]])), t, s, n, o), h = o === "reduced" ? 1 : Mt(i.p), u = _e(this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, t))).lasting), d = i.from !== i.to && h < 1, f = d ? this.viewed(t, i.from) : l, p = d ? 1 - Mt(2 * h) : 0, g = d ? Mt(2 * h - 1) : 1;
    if (d) {
      for (const [m, x] of c.objects) {
        const M = f.drawn.has(m), w = l.drawn.has(m);
        M !== w && c.objects.set(m, { ...x, visible: w ? g * x.visible : p, entering: w ? "appear" : "disappear" });
      }
      for (const m of c.open.keys()) {
        const x = f.lasting.openNodes.has(m), M = l.lasting.openNodes.has(m);
        x !== M && c.open.set(m, M ? Ae(Mt(2 * h)) : 1 - Ae(Mt(2 * h - 1)));
      }
      c.forms = Tl(r, f.lasting, l.lasting, p, g);
    }
    const b = (m) => {
      const x = _e(f.lasting) === m, M = _e(l.lasting) === m;
      return x === M ? M ? 1 : 0 : M ? g : p;
    };
    return c.packets = c.packets.flatMap((m) => {
      const x = b(m.level);
      return x > 0 ? [{ ...m, opacity: m.opacity * x }] : [];
    }), c.common = {
      ...c.common,
      callouts: c.common.callouts.flatMap((m) => {
        const x = f.drawn.has(m.at), M = l.drawn.has(m.at);
        if (!x && !M) return [];
        const w = d && (!M || x && h < 0.5), v = d ? w ? p : g : 1;
        if (v <= 0) return [];
        const k = w ? f : l, E = _e(k.lasting), S = E === u ? void 0 : { key: `open:${E ?? ""}`, frame: { ...c, viewState: k } };
        return [{ ...m, opacity: m.opacity * v, ...S ? { view: S } : {} }];
      })
    }, c.viewState = l, c;
  }
}
function Ak(e) {
  const t = e.model, s = new Ck(e), n = _k(t);
  return {
    state: (o) => e.state(o),
    order: (o) => n.flatMap((i) => i.filter((r) => o.has(r))),
    label: (o, i) => za(t, o, i),
    facts: (o, i) => {
      const r = i.state;
      switch (t.get(o)?.type) {
        case "node":
          return Tk(t, o, i, r);
        case "edge":
          return zk(t, o, i, r);
        case "group":
          return Rk(t, o, i);
        default:
          return;
      }
    },
    drill: {
      openable: (o) => t.get(o)?.hasInside === !0,
      holders: (o) => t.ancestors(o),
      open: (o) => _e(e.state(o).lasting),
      drawn: (o, i) => s.viewed(o, i).drawn,
      frame: (o, i, r, a, l) => s.frame(o, i, r, a, l)
    }
  };
}
function Of(e, t) {
  return t.frame?.viewState ?? e.state(Math.max(-1, Math.min(e.stepCount - 1, t.step)));
}
function Ik(e, t, s) {
  return s <= 0 ? e : s >= 1 ? t : { x: Wt(e.x, t.x, s), y: Wt(e.y, t.y, s), width: Wt(e.width, t.width, s), height: Wt(e.height, t.height, s) };
}
function vh(e, t, s, n) {
  const o = t.label && t.labelAside ? s === "idle" ? t.label : t.labelAside : null;
  return { id: e, form: "line", points: _l(t.segments, Ek), areas: [...o ? [o] : [], ...n] };
}
function Pk(e, t, s) {
  const n = e.model, o = Of(e, s), i = o.lasting, r = _e(i), a = o.drawn, l = [];
  for (const [c, h] of n.levels) {
    const u = t.levels.get(c);
    for (const p of h.groups) {
      if (!a.has(p)) continue;
      const g = t.rects.get(p);
      for (const b of t.parts.get(p) ?? (g ? [g] : [])) l.push({ id: p, form: "body", rect: b, radius: Gr.group });
    }
    const d = [];
    for (const p of h.edges) {
      if (!a.has(p)) continue;
      const g = o.objects.get(p)?.status ?? "idle";
      if (r !== null && pn(n, p, i)) {
        const m = t.stubs.get(p)?.get(r);
        m && d.push(vh(p, m.route, g, [m.nameRect]));
        continue;
      }
      const b = u?.layout.edges.get(p);
      b && u && l.push(vh(p, mf(b, u.x, u.y), g, []));
    }
    const f = [];
    for (const p of h.nodes) {
      if (!a.has(p)) continue;
      const g = t.rects.get(p);
      if (!g) continue;
      const b = t.frames.get(p);
      if (!b) {
        l.push({ id: p, form: "body", rect: g, radius: Gr.node });
        continue;
      }
      const m = Mt(s.frame?.open.get(p) ?? (p === r ? 1 : 0));
      f.push({ id: p, form: "body", rect: Ik(g, b.rect, m), radius: Wt(Gr.node, me.radius, m) });
    }
    l.push(...f, ...d);
  }
  return l;
}
function Lk(e, t, s) {
  const n = _e(Of(e, s).lasting);
  if (n === null) return null;
  const o = t.frames.get(n);
  return !o || (s.frame?.open.get(n) ?? 1) < 1 ? null : { x: o.rect.x, y: o.rect.y + o.title / 2 };
}
const xt = {
  titleX: 22,
  titleY: 18,
  titleMax: 560,
  titleGap: 14,
  titleShare: 0.62,
  titleMin: 160,
  noteMax: 236,
  notePadX: 11,
  notePadY: 8,
  noteGap: 16,
  noteDot: 3.2,
  textAnchorRoom: 4
};
function Ef(e) {
  return Math.max(xt.titleMin, Math.min(xt.titleMax, e * xt.titleShare - xt.titleX));
}
function jk(e, t, s) {
  return fe(e, j.title, Ef(t), s).length * j.title.line;
}
function en(e, t, s) {
  let n = 0;
  for (const o of e) n = Math.max(n, jk(o, t, s));
  return n > 0 ? Math.max(0, xt.titleY + n + xt.titleGap - ht.pad / 2) : 0;
}
function Yi(e, t, s) {
  const n = e < s ? s - e : e > t - s ? e - (t - s) : 0;
  return n <= 0 ? 0 : s - Math.sqrt(Math.max(0, s * s - Math.min(n, s) ** 2));
}
function _f(e, t, s, n) {
  const o = e < s ? s - e : e > t - s ? e - (t - s) : 0;
  if (o <= 0) return 0;
  const i = Math.min(1, o / Math.max(1e-6, s));
  return n * (1 - Math.sqrt(Math.max(0, 1 - i * i)));
}
function Tf(e, t) {
  const s = e - 2 * t.side, n = Math.max(2, Math.round(s / t.bumpWidth));
  return { bumps: n, bw: s / n };
}
function Nk(e, t, s) {
  const { bumps: n, bw: o } = Tf(t, s);
  if (e <= s.side || e >= t - s.side) return s.base;
  const i = Math.min(n - 1, Math.floor((e - s.side) / o)), r = s.side + (i + 0.5) * o, a = o * s.bumpRadius, l = s.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, l - Math.sqrt(Math.max(0, a * a - (e - r) ** 2)));
}
function zf(e, t, s) {
  const n = Math.min(1, Math.abs(e - t / 2) / Math.max(1e-6, t / 2));
  return s * Math.sqrt(Math.max(0, 1 - n * n));
}
function Wk(e, t) {
  const { width: s, height: n, spec: o } = e;
  switch (e.shape) {
    case "cylinder":
      return o.capRy + zf(t, s, o.capRy);
    case "pipe":
      return _f(t, s, o.pipeRx, n / 2);
    case "cloud":
      return Nk(t, s, o.cloud);
    case "page":
      return Math.max(t < 4 ? Yi(t, s, 4) : 0, t - (s - o.fold));
    case "person":
      return 0;
    default:
      return Yi(t, s, o.radius);
  }
}
function Zk(e, t) {
  const { width: s, height: n, spec: o } = e;
  switch (e.shape) {
    case "cylinder":
      return n - o.capRy + zf(t, s, o.capRy);
    case "pipe":
      return n - _f(t, s, o.pipeRx, n / 2);
    case "cloud":
      return n;
    case "page":
      return n - Yi(t, s, 4);
    case "person":
      return n;
    default:
      return n - Yi(t, s, o.radius);
  }
}
function Gk(e, t, s) {
  const n = [t, s], o = e.width;
  if (e.shape === "cylinder" && o / 2 > t && o / 2 < s && n.push(o / 2), e.shape === "cloud") {
    const i = e.spec.cloud, { bumps: r, bw: a } = Tf(o, i);
    for (let l = 0; l <= r; l++) {
      const c = i.side + l * a;
      c > t && c < s && n.push(c);
    }
  }
  return n;
}
function Dk(e, t, s) {
  const n = Gk(e, Math.min(t, s), Math.max(t, s));
  return { top: Math.max(...n.map((o) => Wk(e, o))), bottom: Math.min(...n.map((o) => Zk(e, o))) };
}
function Rf(e, t, s, n, o = -1 / 0) {
  const i = Dk(e, t, s);
  return Math.max(o, (i.top + i.bottom - n) / 2);
}
const Cf = { radius: 9, capRy: zt.capRy, pipeRx: zt.pipeRx, fold: zt.fold, cloud: Re };
function Fk(e, t, s) {
  return { shape: e.shape, width: t, height: s, spec: Cf };
}
function Hk(e, t, s, n) {
  const o = (t - e.width) / 2;
  if (e.centred) return e.textTop + (e.textBottom - e.textTop - n) / 2;
  const i = e.glyph ? zt.glyph + zt.glyphGap : 0, r = o + e.textX - i;
  return Rf(Fk(e, t, s), r, r + i + e.textWidth, n);
}
const ss = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, Af = Cf.radius, wh = 12, If = 9, yh = { probe: 6 }, Zs = { node: 6, label: 3, glyph: If }, xh = { node: 10, edge: 6 }, mo = { body: 1, person: 1, labelPad: 2, reach: 600 }, Is = 1e5;
function Bk(e, t, s) {
  const n = { x: 0, y: 0, width: t, height: s };
  switch (e.shape) {
    case "cylinder": {
      const o = zt.capRy;
      return {
        body: `M0 ${$(o)}A${$(t / 2)} ${$(o)} 0 0 1 ${$(t)} ${$(o)}V${$(s - o)}A${$(t / 2)} ${$(o)} 0 0 1 0 ${$(s - o)}Z`,
        detail: `M0 ${$(o)}A${$(t / 2)} ${$(o)} 0 0 0 ${$(t)} ${$(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: s - o - 1 },
        badge: { x: t, y: o },
        badgeAlign: "end",
        open: { x: t - 2, y: s - o - 1 },
        ring: n
      };
    }
    case "pipe": {
      const o = zt.pipeRx;
      return {
        body: `M${$(o)} 0H${$(t - o)}A${$(o)} ${$(s / 2)} 0 0 1 ${$(t - o)} ${$(s)}H${$(o)}A${$(o)} ${$(s / 2)} 0 0 1 ${$(o)} 0Z`,
        detail: `M${$(t - o)} 0A${$(o)} ${$(s / 2)} 0 0 0 ${$(t - o)} ${$(s)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: s - 3 },
        badge: { x: t - o * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: t - o * 0.4, y: s - 3 },
        ring: n
      };
    }
    case "person": {
      const o = Ce, i = t / 2, r = `M${$(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i + o.headR)} ${o.headCy}Z`, a = $(i - o.shoulderHalf), l = $(i + o.shoulderHalf), c = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(i - o.curveCtrlX)} ${o.shoulderTop} ${$(i)} ${o.shoulderTop}C${$(i + o.curveCtrlX)} ${o.shoulderTop} ${l} ${o.curveCtrlY} ${l} ${o.curveY}V${o.shoulderBottom}Z`;
      return {
        body: `${r}${c}`,
        detail: null,
        status: { x: i + o.statusDx, y: o.statusY },
        mark: { x: i + o.statusDx, y: o.markY },
        badge: { x: i + o.badgeDx, y: o.statusY },
        badgeAlign: "start",
        open: { x: i + o.openDx, y: o.markY },
        ring: { x: i - o.shoulderHalf, y: o.figureTop, width: 2 * o.shoulderHalf, height: o.shoulderBottom - o.figureTop }
      };
    }
    case "cloud": {
      const o = Re, i = (s - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), l = r / a;
      let c = `M${$(o.side)} ${$(s)}H${$(t - o.side)}A${$(i)} ${$(i)} 0 0 0 ${$(t - o.side)} ${$(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = t - o.side - (h + 1) * l;
        c += `A${$(l * o.bumpRadius)} ${$(l * o.bumpRadius)} 0 0 0 ${$(u)} ${$(o.base)}`;
      }
      return c += `A${$(i)} ${$(i)} 0 0 0 ${$(o.side)} ${$(s)}Z`, {
        body: c,
        detail: null,
        status: { x: o.side + 8, y: o.base - 3 },
        mark: { x: o.side + 8, y: s },
        badge: { x: t - o.side + 4, y: o.base - 2 },
        badgeAlign: "end",
        open: { x: t - o.side + 2, y: s },
        ring: n
      };
    }
    case "page": {
      const o = zt.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${$(t - o)}L${$(t)} ${$(o)}V${$(s - 4)}A4 4 0 0 1 ${$(t - 4)} ${$(s)}H4A4 4 0 0 1 0 ${$(s - 4)}Z`,
        detail: `M${$(t - o)} 0V${$(o)}H${$(t)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: s },
        badge: { x: t - o, y: 0 },
        badgeAlign: "end",
        open: { x: t, y: s },
        ring: n
      };
    }
    default:
      return { body: At(0, 0, t, s, Af), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: s }, badge: { x: t, y: 0 }, badgeAlign: "end", open: { x: t, y: s }, ring: n };
  }
}
function Uk(e, t) {
  const s = e.ring, n = s.x + s.width / 2, o = s.y + s.height / 2, i = (s.width + 2 * t) / Math.max(1, s.width), r = (s.height + 2 * t) / Math.max(1, s.height);
  return { d: e.body, transform: `translate(${$(n)} ${$(o)}) scale(${$(i)} ${$(r)}) translate(${$(-n)} ${$(-o)})` };
}
class Vk {
  constructor(t, s, n, o, i, r, a, l) {
    this.id = n, this.rect = o, this.box = i, this.env = r, this.frame = a, this.paths = Bk(i, o.width, o.height), this.dx = (o.width - i.width) / 2, this.dy = i.shape === "person" ? 0 : (o.height - i.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = y(t, "g", { class: `rv-node rv-kind-${i.kind}`, "data-id": n, transform: Qt(o.x, o.y) }, s);
    const c = y(t, "g", {}, this.root);
    this.rings = new ye(t, c), this.fill = y(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.light = y(t, "path", { class: "rv-pass", d: this.paths.body, opacity: 0 }, this.root), a && (this.openFill = y(t, "path", { class: "rv-open-body" }, this.root)), this.hatch = y(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: l }, this.root), this.paths.detail && (this.detail = y(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let u = 0; u < 2; u++)
      this.outlines.push({
        closed: y(t, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? y(t, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = y(t, "line", { class: "rv-frame-rule" }, this.root)), i.glyph && (this.kind = uf(t, i.kind), this.root.appendChild(this.kind)), this.labelGroup = y(t, "g", {}, this.root), this.labels = [0, 1].map(() => new Gt(t, this.labelGroup, "rv-label", j.label, r.measure)), a && (this.prefix = new Gt(t, this.root, "rv-frame-prefix", j.frameTitle, r.measure)), this.subGroup = y(t, "g", {}, this.root);
    const h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Gt(t, this.subGroup, h, i.subStyle, r.measure)), a && (this.open = Rx(t), this.root.appendChild(this.open), C(this.open, "transform", Qt(this.paths.open.x, this.paths.open.y))), this.mark = new we(t, this.root, Ye, (u, d) => ({ element: qe(u, d), dots: [] })), a && (this.openMark = new we(t, this.root, Ye, (u, d) => ({ element: qe(u, d), dots: [] }))), this.status = new we(t, this.root, Ke, (u, d) => d === "idle" ? null : _n(u, d)), this.badge = new es(t, this.root, r);
  }
  id;
  rect;
  box;
  env;
  frame;
  root;
  rings;
  fill;
  light;
  openFill = null;
  hatch;
  outlines = [];
  detail = null;
  kind = null;
  labelGroup;
  labels;
  prefix = null;
  subGroup;
  subs;
  rule = null;
  status;
  mark;
  openMark = null;
  badge;
  open = null;
  paths;
  local;
  dx;
  dy;
  lineCache = /* @__PURE__ */ new Map();
  shown = 0;
  openShown = 0;
  lines(t, s) {
    if (t === null) return 0;
    const n = `${s ? "s" : "l"}:${t}`;
    let o = this.lineCache.get(n);
    return o === void 0 && (o = fe(t, s ? this.box.subStyle : j.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(n, o)), o;
  }
  textTop(t, s) {
    const n = xf(this.lines(t, !1), this.lines(s, !0), this.box.subStyle);
    return this.box.centred ? this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - n) / 2 : Hk(this.box, this.rect.width, this.rect.height, n);
  }
  morphRect(t) {
    const s = this.local;
    return !s || t <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Wt(0, s.x, t), y: Wt(0, s.y, t), width: Wt(this.rect.width, s.width, t), height: Wt(this.rect.height, s.height, t) };
  }
  draw(t, s, n, o, i) {
    const r = Xt(t), a = t.visible * r;
    if (this.shown = a, L(this.root, a), a <= 0) return;
    const l = this.local ? Mt(s) : 0;
    this.openShown = this.open ? 1 - l : 0;
    const c = this.box.shape === "person" ? mo.person : mo.body;
    L(this.light, Mt(i * (1 - l) * c / Math.max(r, 1e-3)));
    const h = this.box, u = Ot(t.status, "off"), d = Ot(t.status, "error"), f = Ot(t.mark, "removed"), p = this.morphRect(l), g = At(p.x, p.y, p.width, p.height, Wt(Af, me.radius, l));
    if (this.openFill) {
      C(this.openFill, "d", g);
      for (const J of this.outlines) J.open && C(J.open, "d", g);
    }
    const b = l > 0 ? 1 : 0;
    L(this.fill, (1 - u) * (1 - b)), this.openFill && L(this.openFill, b), C(this.hatch, "d", l > 0.5 ? g : this.paths.body), L(this.hatch, d), this.detail && L(this.detail, 1 - l), vt(t.mark).forEach(([J, wt], ot) => {
      const ct = this.outlines[ot];
      if (ct) {
        if (ct.mark !== J) {
          ct.mark = J;
          const A = `rv-outline${J ? ` rv-m-${J}` : ""}`;
          C(ct.closed, "class", A), ct.open && C(ct.open, "class", A);
        }
        L(ct.closed, wt * (ct.open ? 1 - b : 1)), ct.open && L(ct.open, wt * b);
      }
    });
    const m = h.centred ? "middle" : "start";
    vt(t.label).forEach(([J, wt], ot) => {
      const ct = this.labels[ot];
      ct && (ct.set(J, { x: 0, y: 0, anchor: m, width: h.textWidth, line: j.label.line }), ct.opacity(wt), ct.strike(f), ct.fill(u > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(u * 100)}%, var(--rv-text))` : null));
    });
    const x = this.textTop(t.label.to, t.sublabel.to), M = h.textX + this.dx;
    let w = M, v = x, k = 1;
    const E = j.frameTitle.size / j.label.size, S = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * E, z = this.local, O = z ? z.y + me.title / 2 : 0, R = z ? z.x + me.padX + me.statusGap + me.textGap : 0, P = o ? `${o}${Xi}` : "", W = P ? this.env.measure.width(P, j.frameTitle) : 0;
    if (z && this.frame) {
      const J = Math.max(1, this.lines(t.label.to, !1)), wt = R + W + (h.centred ? S / 2 : 0), ot = z.y + (this.frame.title - J * j.label.line * E) / 2;
      w = Wt(M, wt, l), v = Wt(x, ot, l), k = Wt(1, E, l);
    }
    C(this.labelGroup, "transform", Qt(w, v, k)), this.kind && (C(this.kind, "transform", Qt(M - zt.glyph - zt.glyphGap, x + j.label.line / 2 - zt.glyph / 2)), L(this.kind, 1 - l));
    const N = x + (t.label.to === null ? 0 : this.lines(t.label.to, !1) * j.label.line + zt.subGap);
    vt(t.sublabel).forEach(([J, wt], ot) => {
      const ct = this.subs[ot];
      ct && (ct.set(J, { x: M, y: N, anchor: m, width: h.textWidth, line: h.subStyle.line }), ct.opacity(wt * (1 - l)));
    });
    const at = Mt(2 * l - 1);
    if (this.prefix && z && (this.prefix.set(P || null, { x: p.x + (R - z.x), y: p.y + (me.title - j.frameTitle.line) / 2, anchor: "start", width: 1e5, line: j.frameTitle.line }), this.prefix.opacity(at)), this.rule && this.frame) {
      const J = p.y + this.frame.title;
      C(this.rule, "x1", p.x), C(this.rule, "x2", p.x + p.width), C(this.rule, "y1", J), C(this.rule, "y2", J), L(this.rule, at);
    }
    const V = this.paths;
    this.open && L(this.open, 1 - l);
    const q = z ? { x: z.x + me.padX + If - 1, y: O } : V.status;
    this.status.draw(t.status, { x: Wt(V.status.x, q.x, l), y: Wt(V.status.y, q.y, l), scale: 1 }, n);
    const it = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * k, Q = h.centred ? w + it / 2 : w + it, lt = Mt(2 * l - 1);
    l > 0 && this.openMark ? (this.mark.draw(t.mark, { x: V.mark.x, y: V.mark.y, scale: 1 }, 0), L(this.mark.group, Mt(1 - 2 * l)), this.openMark.draw(t.mark, { x: Q + me.markGap, y: v + j.label.line * k / 2, scale: 1 }, 0), L(this.openMark.group, lt)) : (this.mark.draw(t.mark, { x: V.mark.x, y: V.mark.y, scale: 1 }, 0), L(this.mark.group, 1), this.openMark && L(this.openMark.group, 0));
    const Y = z ? { x: z.x + z.width - me.badgeInset, y: O } : V.badge;
    this.badge.draw(t.badge, { x: Wt(V.badge.x, Y.x, l), y: Wt(V.badge.y, Y.y, l), scale: 1, align: l > 0.5 ? "end" : V.badgeAlign }), this.rings.draw(t.pulses, (J) => l > 0 ? { d: At(p.x - J, p.y - J, p.width + 2 * J, p.height + 2 * J, me.radius + J) } : Uk(V, J));
  }
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: s } = this.rect;
    return [
      this.status.cover((o) => o === "idle" ? null : It.status(o), t, s),
      this.mark.cover(It.mark, t, s),
      this.openMark?.cover(It.mark, t, s) ?? null,
      this.badge.cover(t, s),
      this.openShown > 0 ? df(t + this.paths.open.x, s + this.paths.open.y, It.open) : null
    ].filter((o) => o !== null);
  }
  outline() {
    if (this.box.shape === "box") return null;
    const t = this.paths.ring;
    return { d: this.paths.body, x: this.rect.x, y: this.rect.y, box: { x: this.rect.x + t.x, y: this.rect.y + t.y, width: t.width, height: t.height } };
  }
  isPerson() {
    return this.box.shape === "person";
  }
  hideRects() {
    const t = this.rect;
    if (this.box.shape !== "person") return [t];
    const s = this.paths.ring, n = Math.max(this.box.textWidth, s.width), o = this.box.textTop - mo.labelPad;
    return [
      { x: t.x + s.x, y: t.y + s.y, width: s.width, height: s.height },
      { x: t.x + (t.width - n) / 2, y: t.y + o, width: n, height: t.height - o }
    ];
  }
  maskInto(t, s) {
    if (this.box.shape === "person") {
      for (const n of this.hideRects()) y(t, "rect", { ...n, fill: "black" }, s);
      return;
    }
    y(t, "path", { d: this.paths.body, transform: Qt(this.rect.x, this.rect.y), fill: "black" }, s);
  }
  room(t, s) {
    const n = this.hideRects(), o = (a) => n.some((l) => a.x >= l.x - 0.5 && a.x <= l.x + l.width + 0.5 && a.y >= l.y - 0.5 && a.y <= l.y + l.height + 0.5), i = (a) => ({ x: t.x + s.x * a, y: t.y + s.y * a });
    let r = 0;
    for (; r < mo.labelPad * 4 && !o(i(r)); ) r += 1;
    for (; r < mo.reach && o(i(r + 1)); ) r += 1;
    return r;
  }
  badgeRect(t) {
    if (t === null) return null;
    const s = qt(t, this.env.measure), n = this.paths.badge;
    return { x: n.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - s : -8), y: this.rect.y + n.y - 9, width: s, height: 18 };
  }
  cornerRects() {
    const t = [];
    for (const s of [this.paths.status, this.paths.mark, this.paths.open]) t.push({ x: this.rect.x + s.x - Zs.glyph, y: this.rect.y + s.y - Zs.glyph, width: 2 * Zs.glyph, height: 2 * Zs.glyph });
    return t;
  }
}
let Xk = class {
  constructor(t, s, n, o, i) {
    this.id = n, this.rects = o, this.root = y(t, "g", { class: "rv-group", "data-id": n }, s), this.parts = o.map((r) => {
      const a = new ye(t, y(t, "g", {}, this.root)), l = { x: r.x, y: r.y, width: r.width, height: r.height, rx: wh };
      y(t, "rect", { ...l, class: "rv-group-frame rv-group-fill" }, this.root);
      const c = [0, 1].map(() => ({ el: y(t, "rect", { ...l, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new Gt(t, this.root, "rv-group-label", j.groupLabel, i.measure));
      return { rect: r, outlines: c, labels: h, rings: a };
    }), this.mark = new we(t, this.root, Ye, (r, a) => ({ element: qe(r, a), dots: [] })), this.badge = new es(t, this.root, i);
  }
  id;
  rects;
  root;
  parts;
  badge;
  mark;
  titleWidth = 0;
  shown = 0;
  get rect() {
    return this.rects[0] ?? { x: 0, y: 0, width: 0, height: 0 };
  }
  covers() {
    return this.shown <= 0 ? [] : [this.mark.cover(It.mark), this.badge.cover()].filter((t) => t !== null);
  }
  titleRects() {
    return this.rects.map((t) => ({ x: t.x, y: t.y, width: Math.min(t.width, ss.padX * 2 + this.titleWidth + 2 * ss.markGap), height: ss.height }));
  }
  titleRect() {
    return this.titleRects()[0] ?? this.rect;
  }
  outlines() {
    return this.rects.map((t) => [
      { x: t.x, y: t.y },
      { x: t.x + t.width, y: t.y },
      { x: t.x + t.width, y: t.y + t.height },
      { x: t.x, y: t.y + t.height },
      { x: t.x, y: t.y }
    ]);
  }
  draw(t) {
    const s = t.visible * Xt(t);
    if (this.shown = s, L(this.root, s), s <= 0) return;
    const n = Ot(t.mark, "removed");
    for (const r of this.parts) {
      vt(t.mark).forEach(([l, c], h) => {
        const u = r.outlines[h];
        u && (u.mark !== l && (u.mark = l, C(u.el, "class", `rv-group-frame rv-group-outline${l ? ` rv-m-${l}` : ""}`)), L(u.el, c));
      }), vt(t.label).forEach(([l, c], h) => {
        const u = r.labels[h];
        u && (u.set(l, { x: r.rect.x + ss.padX, y: r.rect.y + ss.top, anchor: "start", width: Math.max(60, r.rect.width - 2 * ss.padX), line: j.groupLabel.line }), u.opacity(c), u.strike(n), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      });
      const a = r.rect;
      r.rings.draw(t.pulses, (l) => ({ d: At(a.x - l, a.y - l, a.width + 2 * l, a.height + 2 * l, wh + l) }));
    }
    const o = this.rect, i = o.y + ss.top + j.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + ss.padX + this.titleWidth + ss.markGap, y: i, scale: ss.markScale }, 0), this.badge.draw(t.badge, { x: o.x + o.width - ss.badgeInset, y: i, scale: 1, align: "end" });
  }
};
class Yk {
  constructor(t, s, n, o, i, r) {
    this.stub = n, this.line = new Rl(t, s, n.edge, n.route, o, i, r, "rv-edge rv-stub"), this.name = new Gt(t, this.line.extra, "rv-stub-name", Co, r.measure);
  }
  stub;
  line;
  name;
  draw(t, s, n) {
    this.line.draw(t, 0, s), !(s * t.visible <= 0) && this.name.set(n, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: Co.line });
  }
}
class qk {
  constructor(t, s, n) {
    this.env = n, this.holder = y(t, "g", {}, s), this.root = y(t, "g", { class: "rv-packet" }, this.holder), this.halo = y(t, "path", { class: "rv-packet-halo" }, this.root), this.shape = y(t, "path", { class: "rv-packet-shape" }, this.root), this.cross = y(t, "path", { class: "rv-packet-cross" }, this.root), this.text = y(t, "text", { "text-anchor": "middle", y: Te(j.packet.size) }, this.root);
  }
  env;
  holder;
  root;
  mask = null;
  maskKey = "";
  halo;
  shape;
  text;
  cross;
  tone = "";
  label = void 0;
  width = 0;
  half = { x: 0, y: 0 };
  hideIn(t, s, n, o) {
    if (this.maskKey === t) return;
    this.maskKey = t;
    const i = this.holder.ownerDocument;
    this.mask?.remove();
    const r = y(i, "mask", { id: n, maskUnits: "userSpaceOnUse", x: -Is, y: -Is, width: 2 * Is, height: 2 * Is }, s);
    y(i, "rect", { x: -Is, y: -Is, width: 2 * Is, height: 2 * Is, fill: "white" }, r);
    for (const a of o) a.maskInto(i, r);
    this.mask = r, C(this.holder, "mask", `url(#${n})`);
  }
  hide() {
    L(this.root, 0), this.clearMask(), C(this.holder, "visibility", "hidden");
  }
  clearMask() {
    this.maskKey !== "" && (this.maskKey = "", this.mask?.remove(), this.mask = null, C(this.holder, "mask", null));
  }
  setup(t, s) {
    if (this.tone === t && this.label === s) return;
    this.tone = t, this.label = s, C(this.root, "class", `rv-packet rv-packet-${t}`);
    const n = t === "error" ? Me.errorRoom : 0, o = Me.height, i = Cl(s, t, this.env.measure);
    this.width = i;
    const r = i / 2, a = Me.dotWidth / 2;
    this.half = { x: r, y: s === null ? t === "event" ? r : a : o / 2 };
    let l;
    if (t === "event") {
      const c = s === null ? r : 7;
      l = s === null ? `M0 ${-r}L${r} 0 0 ${r}${-r} 0Z` : `M${-r} 0L${-r + c} ${-o / 2}H${r - c}L${r} 0L${r - c} ${o / 2}H${-r + c}Z`;
    } else {
      const c = s === null ? Math.min(r, a) : o / 2;
      l = At(-r, -(s === null ? a : o / 2), i, s === null ? 2 * a : o, c);
    }
    if (C(this.shape, "d", l), C(this.halo, "d", l), C(this.text, "x", n / 2), this.text.textContent = s ?? "", t === "error") {
      const c = -r + 9;
      C(this.cross, "d", `M${$(c - 2.6)} -2.6L${$(c + 2.6)} 2.6M${$(c + 2.6)} -2.6L${$(c - 2.6)} 2.6`), L(this.cross, 1);
    } else L(this.cross, 0);
  }
}
class Kk {
  constructor(t, s, n, o) {
    this.owner = n, this.index = o, this.root = y(t, "g", { class: "rv-level" }, s), this.groups = y(t, "g", {}, this.root), this.edges = y(t, "g", {}, this.root), this.nodes = y(t, "g", {}, this.root), this.frames = y(t, "g", {}, this.root), this.stubs = y(t, "g", {}, this.root), this.packets = y(t, "g", {}, this.root);
  }
  owner;
  index;
  root;
  groups;
  edges;
  nodes;
  frames;
  stubs;
  packets;
  packetViews = /* @__PURE__ */ new Map();
}
function Jk(e, t, s) {
  const n = t.x + Me.halo, o = t.y + Me.halo, i = { x: e.x - n, y: e.y - o, width: 2 * n, height: 2 * o }, r = kx(i, s);
  return r.length === 1 && r[0] === i ? [{ rect: i, radius: o }] : r.map((a) => ({ rect: a, radius: 0 }));
}
function mi(e) {
  return Number(e.slice(e.indexOf(":") + 1));
}
class Qk {
  constructor(t, s) {
    this.engine = t, this.env = s;
    const n = s.document;
    this.model = t.model, this.aspect = gh(s.aspect), this.layout = Sf(t.model, s.measure, this.aspect), this.element = y(n, "g", { class: "rv-scene rv-flow" });
    const o = y(n, "defs", {}, this.element);
    this.defs = o;
    const i = `${s.idPrefix}-hatch`;
    this.pattern = y(n, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), y(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = y(n, "g", { class: "rv-world" }, this.element), this.content = y(n, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${i})`);
  }
  engine;
  env;
  element;
  world;
  content;
  layout;
  model;
  aspect;
  levels = /* @__PURE__ */ new Map();
  nodes = /* @__PURE__ */ new Map();
  edges = /* @__PURE__ */ new Map();
  stubs = /* @__PURE__ */ new Map();
  groups = /* @__PURE__ */ new Map();
  pattern;
  defs;
  tracks = /* @__PURE__ */ new Map();
  obstacleCache = /* @__PURE__ */ new Map();
  zoom = NaN;
  drawnCovers = [];
  buildLevel(t, s) {
    const n = this.model.level(t);
    if (!n) return;
    const o = this.env.document, i = new Kk(o, this.content, t, this.levels.size);
    this.levels.set(t, i);
    const r = this.layout.levels.get(t === null ? "" : t);
    for (const l of n.groups) {
      const c = this.layout.rects.get(l), h = this.layout.parts.get(l) ?? (c ? [c] : []);
      h.length > 0 && this.groups.set(l, new Xk(o, i.groups, l, h, this.env));
    }
    for (const l of n.edges) {
      const c = r?.layout.edges.get(l), h = this.model.get(l);
      if (!c || !h || !r) continue;
      const u = h.style ?? "sync", d = this.layout.edgeLabels.get(l);
      this.edges.set(l, new Rl(o, i.edges, l, mf(c, r.x, r.y), u, d, this.env));
      const f = this.layout.stubs.get(l);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [g, b] of f) p.set(g, new Yk(o, i.stubs, b, u, d, this.env));
        this.stubs.set(l, p);
      }
    }
    const a = [];
    for (const l of n.nodes) {
      const c = this.layout.rects.get(l), h = this.layout.nodes.get(l);
      if (!c || !h) continue;
      const u = this.layout.frames.get(l) ?? null;
      this.nodes.set(l, new Vk(o, u ? i.frames : i.nodes, l, c, h, this.env, u, s)), u && a.push(l);
    }
    for (const l of a) this.buildLevel(l, s);
  }
  fits(t) {
    return gh(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  frameBounds(t) {
    return this.layout.frames.get(t)?.bounds ?? this.layout.rects.get(t) ?? this.layout.top;
  }
  rectOf(t, s) {
    const n = this.model.get(t);
    if (!n) return;
    const o = _e(s.lasting);
    if (n.type === "node") {
      if (t === o) return this.frameBounds(t);
      const a = this.layout.rects.get(t);
      return a ? mt(a, xh.node) : void 0;
    }
    if (n.type === "group") return this.layout.rects.get(t);
    if (o !== null && pn(this.model, t, s.lasting)) return this.stubs.get(t)?.get(o)?.stub.bounds;
    const i = this.edges.get(t);
    if (!i) return;
    const r = i.labelRect(s.objects.get(t)?.status);
    return mt(ce([...i.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...r ? [r] : []]), xh.edge);
  }
  bounds(t, s) {
    const n = s.frame?.viewState ?? this.state(s.step);
    if (t.kind === "all") {
      const r = _e(n.lasting);
      return { rect: r !== null ? this.frameBounds(r) : this.layout.top, scale: 1 };
    }
    if (t.kind === "open") return { rect: this.frameBounds(t.id), scale: 1 };
    const o = [], i = new Set(t.ids);
    for (const r of t.ids) {
      const a = this.rectOf(r, n);
      a && o.push(a);
    }
    for (const r of this.edges.keys()) {
      const a = this.model.get(r)?.ends;
      if (i.has(r) || !a || !i.has(a[0]) || !i.has(a[1]) || !n.drawn.has(r)) continue;
      const l = this.rectOf(r, n);
      l && o.push(l);
    }
    return o.length === 0 ? this.bounds({ kind: "all" }, s) : { rect: ce(o), scale: 1 };
  }
  anchor(t, s) {
    const n = this.model.get(t);
    if (!n) return;
    const o = s.frame?.viewState ?? this.state(s.step), i = _e(o.lasting);
    if (n.type === "edge") {
      if (i !== null && pn(this.model, t, o.lasting)) {
        const c = this.stubs.get(t)?.get(i);
        if (!c) return;
        const h = c.line.labelRect(o.objects.get(t)?.status), u = c.stub.route.mid;
        return h ? mt(h, xt.textAnchorRoom) : { x: u.x - 5, y: u.y - 5, width: 10, height: 10 };
      }
      const r = this.edges.get(t);
      if (!r) return;
      const a = r.geometry.mid, l = r.labelRect(o.objects.get(t)?.status);
      return l ? mt(l, xt.textAnchorRoom) : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
    }
    if (n.type === "group") return this.groups.get(t)?.titleRect() ?? this.layout.rects.get(t);
    if (t === i) {
      const r = this.layout.frames.get(t);
      if (r) return { x: r.rect.x, y: r.rect.y, width: r.rect.width, height: r.title };
    }
    return this.layout.rects.get(t);
  }
  obstacles(t, s) {
    const n = s?.frame?.viewState ?? this.state(t), o = _e(n.lasting), i = `${String(t)}|${o ?? ""}`, r = this.obstacleCache.get(i);
    if (r) return r;
    const a = [], l = [];
    for (const [h, u] of this.nodes) {
      if (!n.drawn.has(h)) continue;
      const d = n.objects.get(h);
      if (h === o && u.frame) {
        a.push({ x: u.frame.rect.x, y: u.frame.rect.y, width: u.frame.rect.width, height: u.frame.title });
        continue;
      }
      a.push(mt(u.rect, Zs.node));
      const f = u.badgeRect(d?.badge ?? null);
      f && a.push(mt(f, 2)), a.push(...u.cornerRects());
    }
    for (const [h, u] of this.groups)
      n.drawn.has(h) && a.push(...u.titleRects());
    for (const [h, u] of this.edges) {
      if (!n.drawn.has(h)) continue;
      const d = n.objects.get(h)?.status;
      if (o !== null && pn(this.model, h, n.lasting)) {
        const p = this.stubs.get(h)?.get(o);
        if (!p) continue;
        const g = p.line.labelRect(d);
        g && a.push(mt(g, Zs.label)), a.push(mt(p.stub.nameRect, Zs.label)), l.push(p.line.geometry.samples);
        continue;
      }
      const f = u.labelRect(d);
      f && a.push(mt(f, Zs.label)), l.push(u.geometry.samples.filter((p, g, b) => g % 4 === 0 || g === b.length - 1));
    }
    for (const h of n.moment.packets) {
      const u = Cl(h.label, h.tone, this.env.measure), d = this.trackFor(t, `packet:${String(h.index)}`, h.hops, u);
      if (d)
        for (const f of d.hops) {
          const p = Math.max(8, u / 2);
          for (let g = f.lo; g <= f.hi + 0.01; g += p) {
            const b = f.line.at(f.line.length > 0 ? g / f.line.length : 0).point;
            a.push({ x: b.x - u / 2, y: b.y - Me.height / 2, width: u, height: Me.height });
          }
        }
    }
    const c = { rects: a, lines: l };
    return this.obstacleCache.set(i, c), c;
  }
  trackFor(t, s, n, o) {
    const i = `${String(t)}|${s}|${String(o)}`;
    if (this.tracks.has(i)) return this.tracks.get(i) ?? null;
    const r = [];
    let a = 0;
    const l = Me.height;
    for (const f of n) {
      const p = f.edge === null ? void 0 : this.edges.get(f.edge);
      if (!p)
        return this.tracks.set(i, null), null;
      const g = f.forward ? p.geometry.samples : [...p.geometry.samples].reverse(), b = new co(g), m = b.length, x = (k, E) => {
        const S = b.at(k / Math.max(1, m)).point, z = b.at(E / Math.max(1, m)).point, O = Math.hypot(z.x - S.x, z.y - S.y) || 1;
        return { x: (z.x - S.x) / O, y: (z.y - S.y) / O };
      }, M = (k) => Math.abs(k.x) * (o / 2) + Math.abs(k.y) * (l / 2) + Me.clear;
      let w = M(x(0, Math.min(m, yh.probe))), v = m - M(x(m, Math.max(0, m - yh.probe)));
      v < w && (w = m / 2, v = m / 2), r.push({ line: b, lo: w, hi: v, start: a }), a += v - w;
    }
    const c = n.length > 0 ? [n[0]?.from ?? "", ...n.map((f) => f.to)] : [], h = [];
    for (const f of new Set(c)) {
      const p = this.nodes.get(f);
      p && h.push(p);
    }
    const u = Ox({
      path: c,
      lines: r.map((f) => f.line.points),
      width: o,
      height: l,
      room: (f, p, g) => this.nodes.get(f)?.room(p, g) ?? 0
    }), d = { hops: r, total: a, width: o, passage: u, nodes: h };
    return this.tracks.set(i, d), d;
  }
  placePacket(t, s) {
    const n = t.hops[t.hops.length - 1];
    if (!n) return null;
    if (s.still || !t.passage) {
      const i = n.hi;
      return { point: n.line.at(n.line.length > 0 ? i / n.line.length : 0).point, opacity: s.opacity, lights: /* @__PURE__ */ new Map() };
    }
    const o = _x(t.passage, s.fraction, s.lead, s.tail);
    return { point: o.point, opacity: o.opacity * s.opacity, lights: o.lights };
  }
  prefixOf(t, s) {
    return this.model.ancestors(t).map((n) => s.objects.get(n)?.label.to ?? this.model.get(n)?.label ?? n).join(Xi);
  }
  draw(t, s) {
    Math.abs(s.zoom - this.zoom) < 2e-3 || (this.zoom = s.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, s.zoom))}) rotate(45)`));
    for (const [r, a] of this.groups) {
      const l = t.objects.get(r);
      l && a.draw(l);
    }
    for (const [r, a] of this.edges) {
      const l = t.objects.get(r);
      if (!l) continue;
      const c = t.forms.get(r);
      a.draw(l, t.highlight.get(r) ?? 0, c ? c.line : 1);
      const h = this.stubs.get(r);
      if (h)
        for (const [u, d] of h) {
          const f = d.stub.other;
          d.draw(l, c?.stubs.get(u) ?? 0, t.objects.get(f)?.label.to ?? this.model.get(f)?.label ?? f);
        }
    }
    const n = /* @__PURE__ */ new Map(), o = [], i = /* @__PURE__ */ new Set();
    for (const r of [...t.packets, ...t.landings]) {
      const a = this.levels.get(r.level);
      if (!a) continue;
      let l = a.packetViews.get(r.key);
      if (!l) {
        l = new qk(this.env.document, a.packets, this.env);
        const u = mi(r.key), d = [...a.packetViews].filter(([f]) => mi(f) > u).sort((f, p) => mi(f[0]) - mi(p[0]))[0];
        d && a.packets.insertBefore(l.holder, d[1].holder), a.packetViews.set(r.key, l);
      }
      l.setup(r.tone, r.label);
      const c = this.trackFor(t.step, r.key, r.hops, l.width), h = c ? this.placePacket(c, r) : null;
      if (!(!c || !h)) {
        for (const [u, d] of h.lights) n.set(u, Math.max(n.get(u) ?? 0, d));
        h.opacity <= 0 || (r.still ? l.clearMask() : l.hideIn(`${String(t.step)}|${r.key}`, this.defs, `${this.env.idPrefix}-pass-${String(a.index)}-${r.key.replace(/[^\w-]/g, "-")}`, c.nodes), o.push({ view: l, point: h.point, opacity: h.opacity, level: r.level, hidden: c.nodes.filter((u) => u.isPerson()).flatMap((u) => u.hideRects()) }));
      }
    }
    for (const [r, a] of this.nodes) {
      const l = t.objects.get(r);
      l && a.draw(l, t.open.get(r) ?? 0, t.busyPhase, a.frame ? this.prefixOf(r, t) : "", n.get(r) ?? 0);
    }
    for (const [r, a] of this.levels)
      r !== null && C(a.root, "visibility", (t.open.get(r) ?? 0) > 0 ? null : "hidden");
    for (const { view: r, point: a, opacity: l } of o)
      C(r.holder, "visibility", null), C(r.root, "transform", Qt(a.x, a.y)), L(r.root, l), i.add(r);
    for (const r of this.levels.values()) for (const a of r.packetViews.values()) i.has(a) || a.hide();
    this.drawnCovers = this.collectCovers(t, o);
  }
  collectCovers(t, s) {
    const n = [];
    for (const o of this.groups.values()) n.push(...o.covers());
    for (const o of this.edges.values()) n.push(...o.covers());
    for (const o of this.stubs.values()) for (const i of o.values()) n.push(...i.line.covers());
    for (const o of this.nodes.values()) n.push(...o.covers());
    for (const o of s)
      o.level !== null && !((t.open.get(o.level) ?? 0) > 0) || n.push(...Jk(o.point, o.view.half, o.hidden));
    return n;
  }
  covers() {
    return this.drawnCovers;
  }
  shapes(t) {
    return Pk(this.engine, this.layout, t).map((s) => {
      if (s.form !== "body") return s;
      const n = this.nodes.get(s.id);
      if (!n || s.rect.width !== n.rect.width || s.rect.height !== n.rect.height) return s;
      const o = n.outline();
      return o ? { ...s, outline: o } : s;
    });
  }
  back(t) {
    return Lk(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class t1 {
  constructor(t) {
    this.scene = t, this.model = new El(t), this.machine = new We(this.model.index, t.steps, rf(this.model)), this.selection = Ak(this);
  }
  scene;
  model;
  machine;
  selection;
  get stepCount() {
    return this.machine.stepCount;
  }
  get kinds() {
    return this.machine.kinds;
  }
  get states() {
    return this.machine.states;
  }
  state(t) {
    return this.machine.state(t);
  }
  seeds(t) {
    return this.machine.seeds(t);
  }
  frame(t, s, n, o) {
    return t < 0 ? ka(this.model, this.machine, -1, 0, o, !1) : lf(this.model, this.machine, t, s, n, o);
  }
  leaving(t, s, n) {
    return ka(this.model, this.machine, t, s, n, !0);
  }
  createView(t) {
    return new Qk(this, t);
  }
}
const bo = /* @__PURE__ */ new Map(), e1 = 64;
function s1(e) {
  const t = JSON.stringify(e), s = bo.get(t);
  if (s) return s;
  const n = n1(e);
  if (bo.size >= e1) {
    const o = bo.keys().next().value;
    o !== void 0 && bo.delete(o);
  }
  return bo.set(t, n), n;
}
function kh(e, t, s) {
  const n = ht.minText / kf;
  return {
    width: (e * n + 2 * ht.pad) / ht.width * Ee.width,
    height: (t * n + 2 * ht.pad + s) / ht.height * Ee.height
  };
}
function n1(e) {
  const t = new El(e), s = Sf(t, wn, Ta), n = en(e.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), ht.width, wn), o = (d) => Math.max(d.width / Ee.width, d.height / Ee.height);
  let i = kh(s.top.width, s.top.height, n), r = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of e.steps) if (typeof d.open == "string") for (const f of [...t.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = s.frames.get(d);
    if (!f) continue;
    const p = kh(f.bounds.width, f.bounds.height, n);
    o(p) > o(i) && (i = p, r = `the inside of "${d}"`);
  }
  const l = [...t.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), c = l.length > 0 ? ` (the longest: ${Tt(l)})` : "", u = [...t.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: i.width,
    height: i.height,
    narrower: `Make ${r} narrower: shorten the longest labels${c}, leave out nodes and edges the story does not need${u}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${r} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function Zo(e) {
  const t = {};
  for (const [s, n] of Object.entries(e)) n !== void 0 && (t[s] = n);
  return t;
}
function o1(e) {
  return Zo({ ...e, id: e.id ?? F0(e.from, e.to), style: e.style ?? "sync" });
}
function i1(e) {
  return Zo({ ...e });
}
function r1(e) {
  const { inside: t, ...s } = e, n = Zo({ ...s });
  return t && (n.inside = Pf(t)), n;
}
function Pf(e) {
  return {
    direction: e.direction ?? "right",
    nodes: e.nodes.map(r1),
    edges: (e.edges ?? []).map(o1),
    groups: (e.groups ?? []).map(i1)
  };
}
function a1(e) {
  const { send: t, ...s } = e, n = Zo({ ...s });
  return t && (n.send = t.map((o) => Zo({ ...o, tone: o.tone ?? "request" }))), n;
}
function l1(e) {
  const t = Pf(e), s = {
    version: 1,
    template: "flow",
    title: e.title,
    direction: t.direction,
    nodes: t.nodes,
    edges: t.edges,
    groups: t.groups,
    steps: e.steps.map(a1)
  };
  return e.id !== void 0 && (s.id = e.id), e.summary !== void 0 && (s.summary = e.summary), s;
}
const Lf = [
  "user",
  "client",
  "service",
  "function",
  "worker",
  "agent",
  "database",
  "cache",
  "storage",
  "queue",
  "file",
  "external",
  "generic"
], c1 = ["sync", "async", "data"], jf = ["right", "down"], h1 = ["request", "response", "event", "data", "error"], Nf = jt({
  id: Dt.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: $e,
  to: $e,
  label: ae.optional(),
  style: Le(c1).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: Se().optional(),
  ...te
}), Wf = jt({
  id: Dt,
  label: ae,
  hidden: Se().optional(),
  ...te
}), Zf = jt({
  id: Dt,
  kind: Le(Lf),
  label: ae,
  sublabel: ao.optional(),
  group: Dt.optional().describe("Id of a group on the same level"),
  hidden: Se().optional(),
  get inside() {
    return u1.optional();
  },
  ...te
}), u1 = jt({
  direction: Le(jf).optional(),
  get nodes() {
    return yt(Zf).min(1).max(st.nodesPerLevel.hard);
  },
  edges: yt(Nf).max(st.edgesPerLevel.hard).optional(),
  groups: yt(Wf).max(st.groupsPerLevel.hard).optional()
}), d1 = jt({
  path: yt($e).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Kt().min(1).max(st.packetLabel.hard).optional(),
  tone: Le(h1).optional(),
  with: to("previous").optional().describe("Start together with the packet before it")
}), f1 = {
  direction: Le(jf).optional(),
  nodes: yt(Zf).min(1).max(st.nodesPerLevel.hard),
  edges: yt(Nf).max(st.edgesPerLevel.hard).optional(),
  groups: yt(Wf).max(st.groupsPerLevel.hard).optional()
}, p1 = {
  send: yt(d1).max(st.packetsPerStep.hard).optional(),
  open: Kt().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, g1 = Mn("flow", f1, p1), m1 = 3, b1 = `
.rv-root .rv-pass { fill: var(--rv-accent-soft); stroke: none; }
.rv-root .rv-packet-request .rv-packet-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); }
.rv-root .rv-packet-request text { fill: var(--rv-on-accent); }
.rv-root .rv-packet-response .rv-packet-shape { fill: var(--rv-surface); stroke: var(--rv-accent-line); stroke-width: 1.6; }
.rv-root .rv-packet-response text { fill: var(--rv-accent-text); }
.rv-root .rv-packet-event .rv-packet-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); }
.rv-root .rv-packet-event text { fill: var(--rv-on-accent); }
.rv-root .rv-packet-data .rv-packet-shape { fill: var(--rv-surface); stroke: var(--rv-strong); stroke-width: 1.4; }
.rv-root .rv-packet-data text { fill: var(--rv-text); }
.rv-root .rv-packet-error .rv-packet-shape { fill: var(--rv-strong); stroke: var(--rv-strong); }
.rv-root .rv-packet-error text { fill: var(--rv-on-strong); }
.rv-root .rv-packet-error .rv-packet-cross { stroke: var(--rv-on-strong); stroke-width: 1.6; stroke-linecap: round; fill: none; }
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${m1 * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${j.packet.size}px; font-weight: ${j.packet.weight}; }
`, v1 = Sn({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: g1,
  css: b1,
  normalise: l1,
  check: (e, t, s) => {
    yx(e, t, s);
  },
  size: (e) => s1(e),
  engine: (e) => new t1(e)
}), w1 = [
  [0.28, "'"],
  [0.29, "ijl"],
  [0.3, "I"],
  [0.33, " ,."],
  [0.35, "/:;\\|"],
  [0.36, "f"],
  [0.37, "-"],
  [0.4, "()[]t"],
  [0.41, "!"],
  [0.42, "r"],
  [0.47, '"'],
  [0.51, "*J`"],
  [0.53, "s"],
  [0.54, "z"],
  [0.56, "c"],
  [0.57, "?L_"],
  [0.59, "k"],
  [0.6, "vxy"],
  [0.62, "FTao"],
  [0.63, "e"],
  [0.65, "$0123456789bdghnpqu{}"],
  [0.68, "EKPSY"],
  [0.7, "ABVXZ"],
  [0.73, "CR"],
  [0.74, "U"],
  [0.76, "HN"],
  [0.78, "D"],
  [0.79, "&G"],
  [0.8, "OQ"],
  [0.83, "w"],
  [0.85, "#+<=>^~"],
  [0.88, "M"],
  [0.96, "%"],
  [0.99, "m"],
  [1, "W"],
  [1.03, "@"]
], y1 = [
  [0.31, "'"],
  [0.35, "ijl"],
  [0.36, " "],
  [0.37, "/\\|"],
  [0.38, "I"],
  [0.39, ",."],
  [0.41, ":;"],
  [0.42, "-"],
  [0.44, "f"],
  [0.47, "!()[]"],
  [0.49, "t"],
  [0.5, "r"],
  [0.51, "`"],
  [0.53, '"*'],
  [0.57, "J_"],
  [0.59, "z"],
  [0.6, "c"],
  [0.61, "s"],
  [0.62, "?"],
  [0.65, "L"],
  [0.66, "vxy"],
  [0.68, "k"],
  [0.69, "EFTae"],
  [0.7, "o"],
  [0.71, "$0123456789"],
  [0.72, "hnu{}"],
  [0.73, "Sbdgpq"],
  [0.74, "YZ"],
  [0.75, "CP"],
  [0.77, "B"],
  [0.78, "RX"],
  [0.79, "AKV"],
  [0.83, "GU"],
  [0.84, "D"],
  [0.85, "#+<=>HN^~"],
  [0.86, "OQ"],
  [0.89, "&"],
  [0.94, "w"],
  [1.01, "@M"],
  [1.02, "%"],
  [1.06, "m"],
  [1.12, "W"]
], x1 = 0.63;
function $h(e) {
  const t = /* @__PURE__ */ new Map();
  let s = 0;
  for (const [n, o] of e) {
    for (const i of o) t.set(i, n);
    s = Math.max(s, n);
  }
  return { widths: t, widest: s };
}
const Mh = { regular: $h(w1), bold: $h(y1) }, Sh = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * x1;
    const { widths: s, widest: n } = t.weight >= 600 ? Mh.bold : Mh.regular;
    let o = 0;
    for (const i of e) o += s.get(i) ?? n;
    return o * t.size;
  }
}, Et = {
  minWidth: 104,
  maxText: 136,
  minHeight: 46,
  padX: 12,
  padY: 9,
  glyph: 16,
  glyphGap: 6,
  capRy: 6,
  pipeRx: 9,
  fold: 12,
  figure: 30,
  personWidth: 76,
  radius: 9,
  maxLines: 2,
  widen: 4,
  badgeGap: 2,
  badgeClear: 11,
  pipeBadgeClear: 13
}, Gf = {
  headCy: 15,
  headR: 7,
  shoulderTop: 24.5,
  shoulderBottom: 38,
  shoulderHalf: 15,
  curveY: 33,
  curveCtrlY: 26.5,
  curveCtrlX: 9,
  figureTop: 8,
  statusDx: -19,
  statusY: 9,
  markY: 36,
  badgeDx: 24
}, qi = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function k1(e) {
  switch (e) {
    case "database":
    case "cache":
    case "storage":
      return "cylinder";
    case "queue":
      return "pipe";
    case "user":
      return "person";
    case "external":
      return "cloud";
    case "file":
      return "page";
    default:
      return "box";
  }
}
const Df = {
  normal: { minWidth: Et.minWidth, maxText: Et.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 }
}, $1 = 9;
function M1(e, t) {
  const s = $1 + Et.badgeGap;
  switch (e) {
    case "cylinder":
      return t - 8 + 2 + s;
    case "pipe":
      return t - 4.4 + Et.pipeRx * 0.7 + s;
    case "person":
      return 2 * (t + Gf.badgeDx - 16);
    case "cloud":
      return t + qi.side - 8 + qi.side + 8 + s;
    case "page":
      return t + Et.fold - 8 + s;
    default:
      return t - 8 + s;
  }
}
function S1(e, t, s, n = Df.normal, o = []) {
  const i = k1(e);
  let r = 0, a = 1;
  for (const M of t) {
    let w = fe(M, j.label, n.maxText, s);
    for (let v = 1; w.length > Et.maxLines && v <= Et.widen; v++) w = fe(M, j.label, n.maxText * (1 + v / Et.widen), s);
    a = Math.max(a, w.length), r = Math.max(r, ys(w, j.label, s));
  }
  r = Math.ceil(r);
  const l = a * j.label.line, c = i !== "person", h = c ? Et.glyph + Et.glyphGap : 0;
  let u = Et.padX, d = Et.padX, f = Et.padY, p = Et.padY;
  i === "cylinder" ? (f = Et.capRy * 2 + 7, p = 9) : i === "pipe" ? (u = Et.pipeRx * 2 + 6, d = Et.pipeRx + 12) : i === "cloud" ? (u = 22, d = 22, f = 15, p = 15) : i === "page" ? d = Et.padX + 4 : i === "person" && (f = 8 + Et.figure + 6, p = 6, u = 8, d = 8);
  const g = Math.max(0, ...o.map((M) => qt(M, s)));
  g > 0 && (i === "box" || i === "page") && (f = Math.max(f, Et.badgeClear)), g > 0 && i === "pipe" && (f = Math.max(f, Et.pipeBadgeClear));
  let b = u + h + r + d, m = f + l + p;
  i === "person" ? b = Math.max(b, Et.personWidth) : b = Math.max(b, n.minWidth), g > 0 && (b = Math.max(b, Math.ceil(M1(i, g)))), i !== "person" && (m = Math.max(m, Et.minHeight + (i === "cylinder" ? 8 : 0))), b = Math.ceil(b / 2) * 2, m = Math.ceil(m / 2) * 2;
  const x = i === "person" ? (b - r) / 2 : u + (b - u - d - h - r) / 2;
  return {
    shape: i,
    kind: e,
    width: b,
    height: m,
    glyph: c,
    textX: i === "person" ? b / 2 : x + h,
    textTop: f,
    textBottom: m - p,
    textWidth: r,
    centred: i === "person",
    badged: g > 0
  };
}
function Ff(e) {
  const t = e.width, s = e.height, n = { x: 0, y: 0, width: t, height: s };
  switch (e.shape) {
    case "cylinder": {
      const o = Et.capRy;
      return {
        body: `M0 ${$(o)}A${$(t / 2)} ${$(o)} 0 0 1 ${$(t)} ${$(o)}V${$(s - o)}A${$(t / 2)} ${$(o)} 0 0 1 0 ${$(s - o)}Z`,
        detail: `M0 ${$(o)}A${$(t / 2)} ${$(o)} 0 0 0 ${$(t)} ${$(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: s - o - 1 },
        badge: { x: t, y: o },
        badgeAlign: "end",
        ring: n
      };
    }
    case "pipe": {
      const o = Et.pipeRx;
      return {
        body: `M${$(o)} 0H${$(t - o)}A${$(o)} ${$(s / 2)} 0 0 1 ${$(t - o)} ${$(s)}H${$(o)}A${$(o)} ${$(s / 2)} 0 0 1 ${$(o)} 0Z`,
        detail: `M${$(t - o)} 0A${$(o)} ${$(s / 2)} 0 0 0 ${$(t - o)} ${$(s)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: s - 3 },
        badge: { x: t - o * 0.4, y: 2 },
        badgeAlign: "end",
        ring: n
      };
    }
    case "person": {
      const o = Gf, i = t / 2, r = `M${$(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i + o.headR)} ${o.headCy}Z`, a = $(i - o.shoulderHalf), l = $(i + o.shoulderHalf), c = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(i - o.curveCtrlX)} ${o.shoulderTop} ${$(i)} ${o.shoulderTop}C${$(i + o.curveCtrlX)} ${o.shoulderTop} ${l} ${o.curveCtrlY} ${l} ${o.curveY}V${o.shoulderBottom}Z`;
      return {
        body: `${r}${c}`,
        detail: null,
        status: { x: i + o.statusDx, y: o.statusY },
        mark: { x: i + o.statusDx, y: o.markY },
        badge: { x: i + o.badgeDx, y: o.statusY },
        badgeAlign: "start",
        ring: { x: i - o.shoulderHalf, y: o.figureTop, width: 2 * o.shoulderHalf, height: o.shoulderBottom - o.figureTop }
      };
    }
    case "cloud": {
      const o = qi, i = (s - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), l = r / a;
      let c = `M${$(o.side)} ${$(s)}H${$(t - o.side)}A${$(i)} ${$(i)} 0 0 0 ${$(t - o.side)} ${$(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = t - o.side - (h + 1) * l;
        c += `A${$(l * o.bumpRadius)} ${$(l * o.bumpRadius)} 0 0 0 ${$(u)} ${$(o.base)}`;
      }
      return c += `A${$(i)} ${$(i)} 0 0 0 ${$(o.side)} ${$(s)}Z`, {
        body: c,
        detail: null,
        status: { x: o.side + 8, y: o.base - 3 },
        mark: { x: o.side + 8, y: s },
        badge: { x: t - o.side, y: 0 },
        badgeAlign: "end",
        ring: n
      };
    }
    case "page": {
      const o = Et.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${$(t - o)}L${$(t)} ${$(o)}V${$(s - 4)}A4 4 0 0 1 ${$(t - 4)} ${$(s)}H4A4 4 0 0 1 0 ${$(s - 4)}Z`,
        detail: `M${$(t - o)} 0V${$(o)}H${$(t)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: s },
        badge: { x: t - o, y: 0 },
        badgeAlign: "end",
        ring: n
      };
    }
    default:
      return { body: At(0, 0, t, s, Et.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: s }, badge: { x: t, y: 0 }, badgeAlign: "end", ring: n };
  }
}
const O1 = { radius: Et.radius, capRy: Et.capRy, pipeRx: Et.pipeRx, fold: Et.fold, cloud: qi };
function E1(e, t) {
  if (e.centred) return e.textTop + (e.textBottom - e.textTop - t) / 2;
  const s = e.glyph ? Et.glyph + Et.glyphGap : 0, n = e.textX - s, o = e.badged ? Ff(e).badge.y + vs.height / 2 : 0;
  return Rf({ shape: e.shape, width: e.width, height: e.height, spec: O1 }, n, n + s + e.textWidth, t, o);
}
const zi = { gap: 32, compactGap: 20, narrowGap: 12, badgeClear: 20 }, ge = {
  labelGap: 5,
  statusRoom: 8,
  markRoom: 17,
  pad: 14,
  narrowPad: 9,
  rowGap: 15,
  firstGap: 22,
  lastGap: 24,
  loopWidth: 32,
  loopHeight: 22,
  loopLabelGap: 9,
  corner: 6,
  emptyLifeline: 60
}, _1 = [60, 80, 110, 150, 200, 260], bi = 10, T1 = Math.min(j.label.size, j.edgeLabel.size), Ki = ht.minText / T1, Oh = 1.25, Ra = 16 / 9, z1 = 0.95, R1 = 0.99;
function Eh(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Ra) / Math.log(Oh));
  return Ra * Oh ** Math.max(-8, Math.min(8, t));
}
function Ri(e, t) {
  const s = /* @__PURE__ */ new Set(), n = e.get(t)?.label;
  typeof n == "string" && s.add(n);
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && s.add(i);
  }
  return [...s];
}
function C1(e, t) {
  return e.get(t)?.change !== null || e.scene.steps.some((s) => s.mark?.[t] !== void 0 && s.mark[t] !== "none");
}
function A1(e, t) {
  return e.scene.steps.some((s) => {
    const n = s.set?.[t]?.status;
    return typeof n == "string" && n !== "idle";
  });
}
function I1(e, t, s, n) {
  let o = 0, i = 1;
  for (const l of Ri(e, t)) {
    const c = fe(l, j.edgeLabel, s, n);
    i = Math.max(i, c.length), o = Math.max(o, ys(c, j.edgeLabel, n));
  }
  const r = C1(e, t) ? ge.markRoom : 0, a = Math.ceil(o);
  return { width: a + r + 2, height: i * j.edgeLabel.line, textWidth: a, markRoom: r, statusRoom: A1(e, t) ? ge.statusRoom : 0 };
}
function vi(e, t) {
  return [e, { x: e.x + (t.x - e.x) / 3, y: e.y + (t.y - e.y) / 3 }, { x: e.x + 2 * (t.x - e.x) / 3, y: e.y + 2 * (t.y - e.y) / 3 }, t];
}
function _h(e, t, s) {
  return [e, { x: e.x + (t.x - e.x) * 0.5523, y: e.y + (t.y - e.y) * 0.5523 }, { x: s.x + (t.x - s.x) * 0.5523, y: s.y + (t.y - s.y) * 0.5523 }, s];
}
function Th(e, t) {
  return ge.loopWidth + ge.loopLabelGap + e.statusRoom + e.width + t;
}
function P1(e, t) {
  return e ? Math.max(ge.loopHeight, t.height) : t.statusRoom + t.height + ge.labelGap;
}
const L1 = [
  { name: "narrow", gap: zi.narrowGap, pad: ge.narrowPad },
  { name: "compact", gap: zi.compactGap, pad: ge.pad },
  { name: "normal", gap: zi.gap, pad: ge.pad }
];
function Dr(e, t) {
  const s = /* @__PURE__ */ new Set();
  for (const n of e.scene.steps) {
    const o = n.set?.[t]?.badge;
    typeof o == "string" && s.add(o);
  }
  return [...s];
}
function j1(e, t, s, n, o) {
  const i = /* @__PURE__ */ new Map(), r = (l, c) => {
    n[l] = Math.max(n[l] ?? 0, c);
  }, a = [];
  for (const l of e.scene.messages) {
    const c = s.get(l.from), h = s.get(l.to), u = t.get(l.id);
    if (c === void 0 || h === void 0 || !u || c === h || i.has(l.id)) continue;
    const d = u.width + 2 * o;
    if (Math.abs(h - c) === 1) {
      const f = Math.min(c, h);
      i.set(l.id, f), r(f, d);
    } else a.push({ id: l.id, from: c, to: h, width: d });
  }
  for (const l of a) {
    const c = Math.min(l.from, l.to), h = Math.max(l.from, l.to), u = Array.from({ length: h - c }, (f, p) => l.from < l.to ? c + p : h - 1 - p);
    let d = u[0] ?? c;
    for (const f of u) (n[f] ?? 0) > (n[d] ?? 0) && (d = f);
    i.set(l.id, d), r(d, l.width);
  }
  return i;
}
function N1(e, t, s, n, o) {
  const i = e.scene, r = Df[n.name], a = n.pad;
  zl(t, [
    ...i.participants.flatMap((O) => Ri(e, O.id).map((R) => [R, j.label, r.maxText])),
    ...i.messages.flatMap((O) => Ri(e, O.id).map((R) => [R, j.edgeLabel, s]))
  ]), Rs(t, i.participants.flatMap((O) => Dr(e, O.id).map((R) => [R, j.badge])));
  const l = i.participants.map((O) => S1(O.kind, Ri(e, O.id), t, r, Dr(e, O.id))), c = new Map(i.messages.map((O) => [O.id, I1(e, O.id, s, t)])), h = /* @__PURE__ */ new Map();
  i.participants.forEach((O, R) => {
    h.has(O.id) || h.set(O.id, R);
  });
  const u = l.length, d = i.participants.map((O) => Dr(e, O.id).length > 0), f = Array.from({ length: Math.max(0, u - 1) }, (O, R) => ((l[R]?.width ?? 0) + (l[R + 1]?.width ?? 0)) / 2 + Math.max(n.gap, d[R] ? zi.badgeClear : 0)), p = new Array(u).fill(0);
  for (const O of i.messages) {
    const R = h.get(O.from), P = c.get(O.id);
    if (R === void 0 || !P || O.from !== O.to) continue;
    const W = Th(P, a);
    R + 1 < u && (f[R] = Math.max(f[R] ?? 0, W)), p[R] = Math.max(p[R] ?? 0, W);
  }
  const g = j1(e, c, h, f, a), b = [];
  for (let O = 0; O < u; O++) b.push(O === 0 ? (l[0]?.width ?? 0) / 2 : (b[O - 1] ?? 0) + (f[O - 1] ?? 0));
  const m = Math.max(0, ...l.map((O) => O.height)), x = /* @__PURE__ */ new Map();
  i.participants.forEach((O, R) => {
    const P = l[R];
    if (!P || x.has(O.id)) return;
    const W = b[R] ?? 0, N = { x: W - P.width / 2, y: m - P.height, width: P.width, height: P.height };
    x.set(O.id, { box: P, rect: N, x: W, lifeline: { top: m, bottom: m } });
  });
  let M = m + ge.firstGap;
  const w = /* @__PURE__ */ new Map();
  let v = m;
  for (const O of i.messages) {
    const R = c.get(O.id), P = h.get(O.from), W = h.get(O.to);
    if (!R || P === void 0 || W === void 0 || w.has(O.id)) continue;
    const N = b[P] ?? 0, at = b[W] ?? 0, V = P1(P === W, R);
    if (P === W) {
      const q = M + (V - ge.loopHeight) / 2, it = q + ge.loopHeight, Q = N + ge.loopWidth, lt = ge.corner, Y = [
        vi({ x: N, y: q }, { x: Q - lt, y: q }),
        _h({ x: Q - lt, y: q }, { x: Q, y: q }, { x: Q, y: q + lt }),
        vi({ x: Q, y: q + lt }, { x: Q, y: it - lt }),
        _h({ x: Q, y: it - lt }, { x: Q, y: it }, { x: Q - lt, y: it }),
        vi({ x: Q - lt, y: it }, { x: N, y: it })
      ], J = { x: Q + ge.loopLabelGap, y: q + ge.loopHeight / 2 - R.height / 2, width: R.width, height: R.height };
      w.set(O.id, {
        id: O.id,
        self: !0,
        from: N,
        to: N,
        gap: P + 1 < u ? P : null,
        y: q,
        route: {
          segments: Y,
          mid: { x: Q, y: (q + it) / 2 },
          axis: "vertical",
          label: J,
          labelAside: { ...J, x: J.x + R.statusRoom },
          end: { x: N, y: it },
          endDirection: { x: -1, y: 0 },
          start: { x: N, y: q }
        },
        label: R,
        band: { x: N, y: Math.min(q, J.y), width: Th(R, a), height: Math.max(it, J.y + J.height) - Math.min(q, J.y) }
      }), v = Math.max(it, J.y + J.height);
    } else {
      const q = M + V, it = g.get(O.id) ?? Math.min(P, W), Q = { x: ((b[it] ?? N) + (b[it + 1] ?? at)) / 2, y: q }, lt = { x: Q.x - R.width / 2, y: q - ge.labelGap - R.height, width: R.width, height: R.height };
      w.set(O.id, {
        id: O.id,
        self: !1,
        from: N,
        to: at,
        gap: it,
        y: q,
        route: {
          segments: [vi({ x: N, y: q }, { x: at, y: q })],
          mid: Q,
          axis: "horizontal",
          label: lt,
          labelAside: { ...lt, y: lt.y - R.statusRoom },
          end: { x: at, y: q },
          endDirection: { x: Math.sign(at - N), y: 0 },
          start: { x: N, y: q }
        },
        label: R,
        band: { x: Math.min(N, at), y: M, width: Math.abs(at - N), height: V }
      }), v = q;
    }
    M += V + ge.rowGap;
  }
  const k = w.size > 0 ? v + ge.lastGap : m + ge.emptyLifeline;
  for (const O of x.values()) O.lifeline = { top: O.rect.y + O.rect.height, bottom: k };
  let E = 1 / 0, S = -1 / 0;
  for (const O of x.values())
    E = Math.min(E, O.rect.x), S = Math.max(S, O.rect.x + O.rect.width);
  p.forEach((O, R) => {
    O > 0 && (S = Math.max(S, (b[R] ?? 0) + O));
  }), Number.isFinite(E) || (E = 0, S = 0);
  const z = { x: E - bi, y: -bi, width: S - E + 2 * bi, height: k + bi };
  return { width: z.width, height: z.height, layout: { aspect: o, wrap: s, style: n.name, heads: x, messages: w, top: z } };
}
function W1(e, t, s) {
  const n = s >= ht.width / ht.height, o = n ? ht.width : ht.height * s, i = n ? ht.width / s : ht.height;
  return Math.min(ht.maxScale, (o - 2 * ht.pad) / Math.max(1, e), (i - 2 * ht.pad) / Math.max(1, t));
}
function Hf(e, t, s) {
  const n = L1.flatMap((l) => _1.map((c) => N1(e, t, c, l, s))), o = n.map((l) => W1(l.width, l.height, s)), i = Math.max(...o), r = i >= Ki ? Math.max(Ki, i * z1) : i * R1;
  let a = n[0];
  return n.forEach((l, c) => {
    (o[c] ?? 0) >= r && (a = l);
  }), a.layout;
}
const Z1 = [
  { name: "participant", line: !1, hideable: !0, patch: { status: Ke, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: $l, badge: !1, label: !0, sublabel: !1 } }
];
class Il {
  constructor(t) {
    this.scene = t;
    let s = 0;
    t.participants.forEach((n, o) => {
      this.columns.has(n.id) || this.columns.set(n.id, o), this.index.add({
        id: n.id,
        type: "participant",
        order: s++,
        path: ["participants", o],
        containers: [],
        ends: null,
        label: n.label,
        sublabel: null,
        hidden: n.hidden ?? !1,
        change: n.change ?? null,
        kind: n.kind,
        style: null,
        row: -1,
        column: o,
        participant: n
      });
    }), t.messages.forEach((n, o) => {
      this.rows.has(n.id) || this.rows.set(n.id, o), this.index.add({
        id: n.id,
        type: "message",
        order: s++,
        path: ["messages", o],
        containers: [],
        ends: [n.from, n.to],
        label: n.label,
        sublabel: null,
        hidden: !1,
        change: n.change ?? null,
        kind: null,
        style: n.style,
        row: o,
        column: -1,
        message: n
      });
    }), this.index.seal();
    for (const n of this.index.objects.values()) (n.type === "participant" ? this.participants : this.messages).push(n.id);
  }
  scene;
  index = new En(Z1);
  participants = [];
  messages = [];
  rows = /* @__PURE__ */ new Map();
  columns = /* @__PURE__ */ new Map();
  get objects() {
    return this.index.objects;
  }
  get(t) {
    return this.index.get(t);
  }
  isMessage(t) {
    return this.index.get(t)?.type === "message";
  }
  rowOf(t) {
    return this.rows.get(t) ?? -1;
  }
  columnOf(t) {
    return this.columns.get(t) ?? -1;
  }
  reach(t) {
    if (t === "start") return 0;
    if (t === "end") return this.scene.messages.length;
    const s = this.rows.get(t);
    return s === void 0 ? 0 : s + 1;
  }
}
const vo = /* @__PURE__ */ new Map(), G1 = 64;
function D1(e, t, s) {
  return {
    width: (e * Ki + 2 * ht.pad) / ht.width * Ee.width,
    height: (t * Ki + 2 * ht.pad + s) / ht.height * Ee.height
  };
}
function F1(e) {
  const t = [...e].sort((s, n) => n.length - s.length || s.localeCompare(n)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${Tt(t)})` : "";
}
function H1(e) {
  const t = new Il(e), s = Hf(t, Sh, Ra), n = en(e.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ht.width, Sh), o = D1(s.top.width, s.top.height, n), i = F1(e.messages.map((a) => a.label)), r = e.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${i} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(r)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(e.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function B1(e) {
  const t = JSON.stringify(e), s = vo.get(t);
  if (s) return s;
  const n = H1(e);
  if (vo.size >= G1) {
    const o = vo.keys().next().value;
    o !== void 0 && vo.delete(o);
  }
  return vo.set(t, n), n;
}
const U1 = Lf, V1 = ["sync", "async", "reply"], Ca = ["start", "end"], Ji = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, X1 = jt({
  id: Dt,
  kind: Le(U1),
  label: ae,
  hidden: Se().optional(),
  ...te
}), Y1 = jt({
  id: Dt,
  from: $e.describe("Id of the participant that sends the message"),
  to: $e.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: ae,
  style: Le(V1).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...te
}), q1 = {
  participants: yt(X1).min(1).max(Ji.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: yt(Y1).max(Ji.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, K1 = {
  at: Kt().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, J1 = Mn("sequence", q1, K1);
function zh(e, t) {
  return { at: t, reached: e.reach(t) };
}
function Q1(e, t, s) {
  return e.messages.filter((n) => {
    const o = e.rowOf(n);
    return o >= t.reached && o < s.reached;
  });
}
function t$(e, t) {
  const s = e.get(t);
  if (!s?.ends || !e.isMessage(t)) return;
  const n = new Map(e.participants.map((h) => [h, e.get(h)?.hidden ?? !1]));
  let o = 0, i = !1;
  const r = /* @__PURE__ */ new Set();
  for (const h of e.scene.steps) {
    h.at !== void 0 && (o = e.reach(h.at));
    for (const u of h.show ?? []) n.has(u) && n.set(u, !1);
    for (const u of h.hide ?? []) n.has(u) && n.set(u, !0);
    if (!(e.rowOf(t) >= o)) {
      i = !0;
      for (const u of new Set(s.ends)) n.get(u) && r.add(u);
    }
  }
  const a = r.size > 0 ? `show the ${r.size === 1 ? "participant" : "participants"} ${Tt([...r])} with "show"` : "";
  if (i) return a || void 0;
  const l = `move the cursor to it with "at": ${T(t)}`, c = [...new Set(s.ends)].filter((h) => e.get(h)?.hidden === !0);
  return c.length > 0 ? `${l} and show ${Tt(c)} with "show"` : l;
}
function Bf(e) {
  return {
    initial: () => zh(e, "start"),
    lasting: (t, s) => s.at === void 0 ? t : zh(e, s.at),
    moment: () => null,
    gate: (t, s) => !e.isMessage(t) || e.rowOf(t) < s.reached,
    gateReason: (t, s) => {
      if (!(!e.isMessage(t) || e.rowOf(t) < s.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${T(s.lasting.at)})`;
    },
    gateHint: (t) => t$(e, t),
    nameable: (t, s) => {
      if (!(s !== "show" && s !== "hide" || !e.isMessage(t)))
        return {
          message: `${T(t)} is a message, which ${T(s)} does not take.`,
          hint: s === "show" ? `Messages are drawn by the cursor: use "at": ${T(t)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (t, s) => {
      const { prev: n, cur: o } = t;
      return Q1(e, n.lasting, o.lasting).filter((i) => o.drawn.has(i)).map((i) => ({
        id: `message:${i}`,
        kind: "message",
        targets: [i],
        stepOrder: s.at === i ? 0 : 1 / 0,
        sceneOrder: e.index.order(i),
        timing: { at: "message", duration: Zt.message, arrives: i }
      }));
    }
  };
}
const Rh = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function e$(e, t) {
  if (typeof e != "object" || e === null || Array.isArray(e)) return e;
  const s = e.messages;
  if (!Array.isArray(s)) return e;
  let n = !1;
  const o = s.map((i, r) => {
    if (typeof i != "object" || i === null || Array.isArray(i) || !Object.prototype.hasOwnProperty.call(i, "hidden")) return i;
    n = !0, t.error(["messages", r, "hidden"], Rh.message, Rh.hint);
    const { hidden: a, ...l } = i;
    return l;
  });
  return n ? { ...e, messages: o } : e;
}
function s$(e, t, s) {
  for (const o of e.index.duplicates)
    s.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${as(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  Qe(s, ["participants"], t.participants.length, Ji.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), Qe(s, ["messages"], t.messages.length, Ji.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences."), t.participants.length === 1 && s.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  const n = t.participants.map((o) => o.id);
  t.participants.forEach((o, i) => ue(s, ["participants", i], o)), t.messages.forEach((o, i) => {
    const r = ["messages", i];
    ue(s, r, o), Ca.includes(o.id) && s.error([...r, "id"], `A message cannot have the id ${T(o.id)}: "at": ${T(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${T(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const l = o[a], c = e.get(l);
      c ? c.type !== "participant" && s.error([...r, a], `${T(l)} is ${Vs(c.type)}, not a participant.`, `"from" and "to" name participants: ${Tt(n)}.`) : s.error([...r, a], `No participant with id ${T(l)}.`, ve(l, n) ?? `Participants: ${Tt(n)}.`);
    }
  });
}
class n$ {
  constructor(t, s) {
    this.model = t, this.refs = s;
  }
  model;
  refs;
  check(t) {
    const s = this.model.scene.steps[t];
    s && (this.refs.checkCommon(t, s), s.at !== void 0 && this.checkCursor(["steps", t, "at"], s.at));
  }
  checkCursor(t, s) {
    if (Ca.includes(s)) return;
    const n = this.refs.sink, o = this.model.messages, i = this.model.get(s), r = o.length > 0 ? `"at" takes "start", "end" or a message id: ${Tt(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!i) {
      const a = ve(s, [...Ca, ...o]);
      n.error(t, `No message with id ${T(s)}.`, a ? `${a} ${r}` : r);
      return;
    }
    if (i.type !== "message") {
      const a = o.filter((l) => this.model.get(l)?.ends?.includes(s));
      n.error(t, `${T(s)} is ${Vs(i.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${T(s)}: ${Tt(a)}. Use one of them, "start" or "end".` : r);
    }
  }
}
function o$(e, t) {
  const s = t.sink, n = new Il(e);
  s$(n, e, s), Ht(s, ["title"], e.title, st.sceneTitle, "The title"), Ht(s, ["summary"], e.summary, st.summary, "The summary"), On(s, e.steps.length, t.inDeck);
  const o = new We(n.index, e.steps, Bf(n)), i = new n$(n, o.refs(s));
  return e.steps.forEach((r, a) => i.check(a)), { model: n, states: o.states };
}
function i$(e, t, s) {
  if (s !== "full") return !1;
  const n = e.state(t);
  if (n.pulse.length > 0) return !0;
  for (const [o, i] of n.objects) if (i.status === "busy" && n.drawn.has(o)) return !0;
  return !1;
}
function r$(e, t, s, n, o, i) {
  const r = Math.max(0, n), a = t.objectFrames(s, r, o, i, (c, h) => h ? ie(o.byId.get(`message:${c}`), r) : 1), l = /* @__PURE__ */ new Map();
  if (i === "full")
    for (const c of e.messages) {
      const h = o.byId.get(`message:${c}`), u = a.get(c);
      !h || !u || u.entering !== "appear" || (l.set(c, Ae(ie(h, r))), a.set(c, { ...u, visible: 1 }));
    }
  return {
    common: t.commonFrame(s, r, o, i),
    loops: i$(t, s, i),
    step: s,
    t: r,
    motion: i,
    objects: a,
    drawing: l,
    busyPhase: lo(r, i)
  };
}
function Ch(e, t, s, n, o) {
  const i = e.settled(t, s, n, o);
  return { common: i.common, step: t, t: 0, motion: n, objects: i.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const a$ = {
  user: "User",
  client: "Client",
  service: "Service",
  function: "Function",
  worker: "Worker",
  agent: "Agent",
  database: "Database",
  cache: "Cache",
  storage: "Storage",
  queue: "Queue",
  file: "File",
  external: "External system",
  generic: "Participant"
}, l$ = {
  sync: "sync call (solid line)",
  async: "async message (dashed line, open arrowhead)",
  reply: "reply (dotted line)"
};
function c$(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function Uf(e, t) {
  const s = e.get(t), n = s?.participant ?? s?.message, o = {};
  return n?.note !== void 0 && (o.note = n.note), n?.ref !== void 0 && (o.ref = n.ref), n?.data !== void 0 && (o.data = n.data), o;
}
function h$(e, t, s, n) {
  const o = e.get(t);
  if (o?.type !== "participant" || o.kind === null) return;
  const i = [];
  for (const r of e.messages) {
    const a = e.get(r)?.ends;
    if (!a || !s.drawn.has(r)) continue;
    const l = n.objects.get(r)?.label ?? null;
    a[0] === t && i.push({ role: "sends-to", id: a[1], label: s.label(a[1]), via: r, viaLabel: l }), a[1] === t && i.push({ role: "receives-from", id: a[0], label: s.label(a[0]), via: r, viaLabel: l });
  }
  return { type: "participant", noun: a$[o.kind], kind: o.kind, ...Uf(e, t), relations: i };
}
function u$(e, t, s) {
  const n = e.get(t);
  if (n?.type !== "message" || !n.ends) return;
  const [o, i] = n.ends, r = n.style ?? "sync", a = [];
  s.drawn.has(o) && a.push({ role: "from", id: o, label: s.label(o) }), s.drawn.has(i) && a.push({ role: "to", id: i, label: s.label(i) });
  const l = [o === i ? `from ${T(s.label(o))} to itself` : `from ${T(s.label(o))} to ${T(s.label(i))}`, l$[r]], c = e.rowOf(t) + 1;
  return {
    type: "message",
    noun: "Message",
    ...Uf(e, t),
    extra: { style: r, from: o, to: i },
    where: l,
    told: ["from", "to"],
    relations: a,
    sentences: [`It is message ${String(c)} of ${String(e.messages.length)} in the exchange.`]
  };
}
function d$(e) {
  const t = e.model;
  return {
    state: (s) => e.state(s),
    order: (s) => [...t.participants.filter((n) => s.has(n)), ...t.messages.filter((n) => s.has(n))],
    label: (s, n) => c$(n, s),
    facts: (s, n) => {
      const o = n.state;
      return t.get(s)?.type === "participant" ? h$(t, s, n, o) : u$(t, s, n);
    }
  };
}
function f$(e, t, s, n) {
  const o = e.state(Math.max(-1, Math.min(e.stepCount - 1, n.step))), i = [];
  for (const r of e.model.participants) {
    const a = t(r);
    a && o.drawn.has(r) && i.push({ id: r, form: "body", rect: a.rect, radius: a.radius });
  }
  for (const r of e.model.messages) {
    const a = s(r);
    if (!a || !o.drawn.has(r)) continue;
    const l = a.label(o.objects.get(r)?.status ?? "idle");
    i.push({ id: r, form: "line", points: a.points, areas: l ? [l] : [] });
  }
  return i;
}
const p$ = 9, Gn = { head: 6, label: 3, glyph: p$ }, Ah = { head: 10, message: 6 }, ds = { side: 22, above: 34, below: 26 };
function g$(e, t) {
  const s = e.ring, n = s.x + s.width / 2, o = s.y + s.height / 2, i = (s.width + 2 * t) / Math.max(1, s.width), r = (s.height + 2 * t) / Math.max(1, s.height);
  return { d: e.body, transform: `translate(${$(n)} ${$(o)}) scale(${$(i)} ${$(r)}) translate(${$(-n)} ${$(-o)})` };
}
function m$(e, t) {
  const s = { x: e.x - t.x * (Vt.length + Vt.back), y: e.y - t.y * (Vt.length + Vt.back) }, n = { x: e.x - t.x * (Vt.length + 1), y: e.y - t.y * (Vt.length + 1) }, o = { x: -t.y, y: t.x }, i = { x: s.x + o.x * Vt.half, y: s.y + o.y * Vt.half }, r = { x: s.x - o.x * Vt.half, y: s.y - o.y * Vt.half };
  return `M${$(i.x)} ${$(i.y)}L${$(e.x)} ${$(e.y)}L${$(r.x)} ${$(r.y)}M${$(n.x)} ${$(n.y)}L${$(e.x)} ${$(e.y)}`;
}
class b$ {
  constructor(t, s, n, o, i, r, a) {
    this.id = o, this.placed = i, this.env = r;
    const { box: l, rect: c } = i;
    this.paths = Ff(l), this.lifeline = y(t, "line", { class: "rv-lifeline", "data-id": o, x1: i.x, x2: i.x, y1: i.lifeline.top, y2: i.lifeline.bottom }, n), this.root = y(t, "g", { class: `rv-node rv-participant rv-kind-${l.kind}`, "data-id": o, transform: Qt(c.x, c.y) }, s), this.rings = new ye(t, y(t, "g", {}, this.root)), this.fill = y(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = y(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && y(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: y(t, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    l.glyph && (this.kind = uf(t, l.kind), this.root.appendChild(this.kind));
    const h = y(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Gt(t, h, "rv-label", j.label, r.measure)), this.mark = new we(t, this.root, Ye, (u, d) => ({ element: qe(u, d), dots: [] })), this.status = new we(t, this.root, Ke, (u, d) => d === "idle" ? null : _n(u, d)), this.badge = new es(t, this.root, r);
  }
  id;
  placed;
  env;
  root;
  paths;
  lifeline;
  rings;
  fill;
  hatch;
  outlines = [];
  kind = null;
  labels;
  status;
  mark;
  badge;
  lineCache = /* @__PURE__ */ new Map();
  get rect() {
    return this.placed.rect;
  }
  lines(t) {
    if (t === null) return 0;
    let s = this.lineCache.get(t);
    return s === void 0 && (s = fe(t, j.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(t, s)), s;
  }
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: s } = this.placed.rect;
    return [this.status.cover((n) => n === "idle" ? null : It.status(n), t, s), this.mark.cover(It.mark, t, s), this.badge.cover(t, s)].filter((n) => n !== null);
  }
  outline() {
    if (this.placed.box.shape === "box") return null;
    const { x: t, y: s } = this.placed.rect, n = this.paths.ring;
    return { d: this.paths.body, x: t, y: s, box: { x: t + n.x, y: s + n.y, width: n.width, height: n.height } };
  }
  draw(t, s) {
    const n = t.visible * Xt(t);
    if (this.shown = n, L(this.root, n), L(this.lifeline, n), n <= 0) return;
    const o = this.placed.box, i = Ot(t.status, "off"), r = Ot(t.status, "error"), a = Ot(t.mark, "removed");
    L(this.fill, 1 - i), L(this.hatch, r), vt(t.mark).forEach(([d, f], p) => {
      const g = this.outlines[p];
      g && (g.mark !== d && (g.mark = d, C(g.el, "class", `rv-outline${d ? ` rv-m-${d}` : ""}`)), L(g.el, f));
    });
    const l = Math.max(1, this.lines(t.label.to)) * j.label.line, c = E1(o, l), h = o.centred ? "middle" : "start";
    vt(t.label).forEach(([d, f], p) => {
      const g = this.labels[p];
      g && (g.set(d, { x: o.textX, y: c, anchor: h, width: o.textWidth, line: j.label.line }), g.opacity(f), g.strike(a), g.fill(i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(i * 100)}%, var(--rv-text))` : null));
    }), this.kind && C(this.kind, "transform", Qt(o.textX - Et.glyph - Et.glyphGap, c + j.label.line / 2 - Et.glyph / 2));
    const u = this.paths;
    this.status.draw(t.status, { x: u.status.x, y: u.status.y, scale: 1 }, s), this.mark.draw(t.mark, { x: u.mark.x, y: u.mark.y, scale: 1 }, 0), this.badge.draw(t.badge, { x: u.badge.x, y: u.badge.y, scale: 1, align: u.badgeAlign }), this.rings.draw(t.pulses, (d) => g$(u, d));
  }
  badgeRect(t) {
    if (t === null) return null;
    const s = qt(t, this.env.measure), n = this.paths.badge;
    return { x: n.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - s : -8), y: this.rect.y + n.y - 9, width: s, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((t) => ({ x: this.rect.x + t.x - Gn.glyph, y: this.rect.y + t.y - Gn.glyph, width: 2 * Gn.glyph, height: 2 * Gn.glyph }));
  }
  lifelinePoints() {
    const { x: t, lifeline: s } = this.placed;
    return [
      { x: t, y: s.top },
      { x: t, y: s.bottom }
    ];
  }
}
class v$ {
  constructor(t, s, n, o, i, r) {
    if (this.placed = n, this.line = new Rl(t, s.messages, n.id, n.route, o, n.label, i, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const l = m$(n.route.end, n.route.endDirection);
      for (const c of this.line.root.querySelectorAll(".rv-arrow")) C(c, "d", l);
    }
    const a = y(t, "clipPath", { id: r }, s.defs);
    this.clip = y(t, "rect", {}, a), this.clipRef = `url(#${r})`;
  }
  placed;
  line;
  clip;
  clipRef;
  clipped = !1;
  labelRect(t) {
    return this.line.labelRect(t);
  }
  setClip(t) {
    const s = t !== void 0 && t < 1;
    if (s) {
      const n = this.placed;
      if (n.self) {
        const o = n.band;
        C(this.clip, "x", o.x - ds.side), C(this.clip, "width", o.width + 2 * ds.side), C(this.clip, "y", o.y - ds.side), C(this.clip, "height", Math.max(0, ds.side + t * (o.height + ds.side)));
      } else {
        const o = n.to >= n.from, i = n.from + t * (n.to - n.from), r = o ? n.from - ds.side : i, a = o ? i : n.from + ds.side;
        C(this.clip, "x", r), C(this.clip, "width", Math.max(0, a - r)), C(this.clip, "y", n.band.y - ds.above), C(this.clip, "height", n.band.height + ds.above + ds.below);
      }
    }
    s !== this.clipped && (this.clipped = s, C(this.line.root, "clip-path", s ? this.clipRef : null));
  }
  draw(t, s) {
    this.setClip(s), this.line.draw(t, 0);
  }
}
class w$ {
  constructor(t, s) {
    this.engine = t, this.env = s;
    const n = s.document;
    this.model = t.model, this.aspect = Eh(s.aspect), this.layout = Hf(t.model, s.measure, this.aspect), this.element = y(n, "g", { class: "rv-scene rv-sequence" });
    const o = y(n, "defs", {}, this.element), i = `${s.idPrefix}-hatch`;
    this.pattern = y(n, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), y(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = y(n, "g", { class: "rv-world" }, this.element), this.content = y(n, "g", { class: "rv-content" }, this.world);
    const r = y(n, "g", { class: "rv-lifelines" }, this.content), a = y(n, "g", { class: "rv-messages" }, this.content), l = y(n, "g", { class: "rv-participants" }, this.content);
    for (const c of this.model.participants) {
      const h = this.layout.heads.get(c);
      h && this.heads.set(c, new b$(n, l, r, c, h, s, `url(#${i})`));
    }
    this.model.messages.forEach((c, h) => {
      const u = this.layout.messages.get(c), d = this.model.get(c);
      !u || !d || this.messages.set(c, new v$(n, { messages: a, defs: o }, u, d.style ?? "sync", s, `${s.idPrefix}-msg-${String(h)}`));
    });
  }
  engine;
  env;
  element;
  world;
  content;
  layout;
  model;
  aspect;
  heads = /* @__PURE__ */ new Map();
  messages = /* @__PURE__ */ new Map();
  pattern;
  obstacleCache = /* @__PURE__ */ new Map();
  zoom = NaN;
  fits(t) {
    return Eh(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  messageRect(t) {
    const s = this.messages.get(t);
    if (!s) return;
    const n = [s.labelRect(0), s.labelRect(1)].filter((o) => o !== null);
    return mt(ce([...s.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...n]), Ah.message);
  }
  rectOf(t) {
    const s = this.model.get(t);
    if (s) {
      if (s.type === "participant") {
        const n = this.heads.get(t);
        return n ? mt(n.rect, Ah.head) : void 0;
      }
      return this.messageRect(t);
    }
  }
  bounds(t) {
    if (t.kind !== "ids") return { rect: this.layout.top, scale: 1 };
    const s = new Set(t.ids), n = [];
    for (const i of t.ids) {
      const r = this.rectOf(i);
      r && n.push(r);
    }
    const o = t.ids.filter((i) => this.model.get(i)?.type === "participant");
    if (new Set(o).size >= 2)
      for (const i of this.messages.keys()) {
        const r = this.model.get(i)?.ends;
        if (s.has(i) || !r || r[0] === r[1] || !s.has(r[0]) || !s.has(r[1])) continue;
        const a = this.messageRect(i);
        a && n.push(a);
      }
    return n.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: ce(n), scale: 1 };
  }
  anchor(t, s) {
    const n = this.model.get(t);
    if (!n) return;
    if (n.type === "participant") return this.heads.get(t)?.rect;
    const o = this.messages.get(t);
    if (!o) return;
    const i = this.state(s.step), r = o.labelRect(i.objects.get(t)?.status), a = o.line.geometry.mid;
    return r ? mt(r, xt.textAnchorRoom) : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
  }
  obstacles(t) {
    const s = this.obstacleCache.get(t);
    if (s) return s;
    const n = this.state(t), o = [], i = [];
    for (const [a, l] of this.heads) {
      if (!n.drawn.has(a)) continue;
      o.push(mt(l.rect, Gn.head));
      const c = l.badgeRect(n.objects.get(a)?.badge ?? null);
      c && o.push(mt(c, 2)), o.push(...l.cornerRects()), i.push(l.lifelinePoints());
    }
    for (const [a, l] of this.messages) {
      if (!n.drawn.has(a)) continue;
      const c = l.labelRect(n.objects.get(a)?.status);
      c && o.push(mt(c, Gn.label)), i.push(l.line.geometry.samples.filter((h, u, d) => u % 4 === 0 || u === d.length - 1));
    }
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  draw(t, s) {
    Math.abs(s.zoom - this.zoom) < 2e-3 || (this.zoom = s.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, s.zoom))}) rotate(45)`));
    for (const [n, o] of this.heads) {
      const i = t.objects.get(n);
      i && o.draw(i, t.busyPhase);
    }
    for (const [n, o] of this.messages) {
      const i = t.objects.get(n);
      i && o.draw(i, t.drawing.get(n));
    }
  }
  covers() {
    const t = [];
    for (const s of this.heads.values()) t.push(...s.covers());
    for (const s of this.messages.values()) t.push(...s.line.covers());
    return t;
  }
  shapes(t) {
    return f$(
      this.engine,
      (n) => {
        const o = this.heads.get(n);
        return o ? { rect: o.placed.rect, radius: Et.radius } : void 0;
      },
      (n) => {
        const o = this.messages.get(n);
        return o ? { points: o.line.geometry.samples, label: (i) => o.labelRect(i) } : void 0;
      },
      t
    ).map((n) => {
      if (n.form !== "body") return n;
      const o = this.heads.get(n.id)?.outline();
      return o ? { ...n, outline: o } : n;
    });
  }
  destroy() {
    this.element.remove();
  }
}
class y$ {
  constructor(t) {
    this.scene = t, this.model = new Il(t), this.machine = new We(this.model.index, t.steps, Bf(this.model)), this.selection = d$(this);
  }
  scene;
  model;
  machine;
  selection;
  get stepCount() {
    return this.machine.stepCount;
  }
  get kinds() {
    return this.machine.kinds;
  }
  get states() {
    return this.machine.states;
  }
  state(t) {
    return this.machine.state(t);
  }
  seeds(t) {
    const s = this.machine.seeds(t), n = new Set(s.filter((o) => o.kind === "message").flatMap((o) => o.targets));
    return s.map((o) => {
      const i = o.targets[0];
      return o.kind === "callout" && i !== void 0 && n.has(i) ? { ...o, waitFor: i } : o;
    });
  }
  frame(t, s, n, o) {
    return t < 0 ? Ch(this.machine, -1, 0, o, !1) : r$(this.model, this.machine, t, s, n, o);
  }
  leaving(t, s, n) {
    return Ch(this.machine, t, s, n, !0);
  }
  createView(t) {
    return new w$(this, t);
  }
}
function Fr(e) {
  const t = {};
  for (const [s, n] of Object.entries(e)) n !== void 0 && (t[s] = n);
  return t;
}
function x$(e) {
  const t = {
    version: 1,
    template: "sequence",
    title: e.title,
    participants: e.participants.map((s) => Fr({ ...s })),
    messages: e.messages.map((s) => Fr({ ...s, style: s.style ?? "sync" })),
    steps: e.steps.map((s) => Fr({ ...s }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const k$ = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, Ih = Sn({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: J1,
  css: k$,
  normalise: x$,
  check: (e, t, s) => {
    o$(t, s);
  },
  size: (e) => B1(e),
  engine: (e) => new y$(e)
}), $$ = {
  ...Ih,
  validate(e, t) {
    const s = t.sink.errors.length, n = e$(e, t.sink), o = Ih.validate(n, t);
    return t.sink.errors.length > s ? void 0 : o;
  }
}, de = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 }, De = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, _t = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, gt = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, Aa = { turn: 20, radius: 8 }, Ph = { keep: 0.8, tie: 1.02 }, M$ = Math.min(j.label.size, j.groupLabel.size, j.packet.size), Ia = ht.minText / M$, Pa = 16 / 9, Lh = 1.25;
function jh(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Pa) / Math.log(Lh));
  return Pa * Lh ** Math.max(-8, Math.min(8, t));
}
function S$(e, t, s, n = 0) {
  const o = ht.height - 2 * ht.pad - n, i = ht.height * s - 2 * ht.pad;
  return Math.min(ht.maxScale, i / Math.max(1, e), o / Math.max(1, t));
}
function Vf(e, t) {
  const s = e.variants(t, "sublabel");
  return s.length > 0 && s.every(hf) ? j.sublabelMono : j.sublabel;
}
function Xf(e, t, s) {
  return e * j.label.line + (t > 0 ? de.subGap + t * s.line : 0);
}
function O$(e, t, s) {
  const n = Vf(e, t);
  let o = 0, i = 1, r = 0;
  for (const c of e.variants(t, "label")) {
    const h = fe(c, j.label, de.maxText, s);
    i = Math.max(i, h.length), o = Math.max(o, ys(h, j.label, s));
  }
  for (const c of e.variants(t, "sublabel")) {
    const h = fe(c, n, de.maxText, s);
    r = Math.max(r, h.length), o = Math.max(o, ys(h, n, s));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(de.minWidth, 2 * de.padX + o) / 2) * 2, l = Math.ceil(Math.max(de.minHeight, 2 * de.padY + Xf(i, r, n)) / 2) * 2;
  return { id: t, width: a, height: l, textWidth: o, subStyle: n };
}
function E$(e, t) {
  if (e === void 0) return { width: _t.dotWidth, height: _t.dotHeight, lines: [] };
  const s = fe(e, j.packet, _t.maxText, t);
  return { width: Math.ceil(ys(s, j.packet, t)) + 2 * _t.padX, height: s.length * j.packet.line + 2 * _t.padY, lines: s };
}
function _$(e, t) {
  const s = /* @__PURE__ */ new Map();
  let n = de.minHeight;
  zl(t, [
    ...e.stages.flatMap((c) => [
      ...e.variants(c, "label").map((h) => [h, j.label, de.maxText]),
      ...e.variants(c, "sublabel").map((h) => [h, Vf(e, c), de.maxText])
    ]),
    ...e.lanes.flatMap((c) => e.variants(c, "label").map((h) => [h, j.groupLabel, gt.maxText])),
    ...e.scene.item !== void 0 ? [[e.scene.item, j.packet, _t.maxText]] : []
  ]), Rs(t, e.lanes.flatMap((c) => e.variants(c, "badge").map((h) => [h, j.badge])));
  for (const c of e.stages) {
    const h = O$(e, c, t);
    s.set(c, h), n = Math.max(n, h.height);
  }
  for (const c of s.values()) c.height = n;
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const c of e.lanes) {
    let h = 0, u = 1;
    for (const d of e.variants(c, "label")) {
      const f = fe(d, j.groupLabel, gt.maxText, t);
      u = Math.max(u, f.length), h = Math.max(h, ys(f, j.groupLabel, t));
    }
    o.set(c, { width: Math.ceil(h), lines: u, height: Math.max(gt.title, u * j.groupLabel.line + 2 * gt.titleTop), marked: e.marked(c) }), i.set(c, Math.max(0, ...e.variants(c, "badge").map((d) => qt(d, t))));
  }
  const r = e.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let c = 1; c < r.length; c++) {
    const h = r[c - 1] ?? -1, u = r[c] ?? -1;
    for (let d = h + 1; d <= u; d++) a.add(d);
  }
  const l = /* @__PURE__ */ new Map();
  for (const c of e.stages) l.set(c, Math.max(0, ...e.variants(c, "badge").map((h) => qt(h, t))));
  return { model: e, measure: t, boxes: s, stageHeight: n, token: E$(e.scene.item, t), titles: o, badges: i, stageBadges: l, hasEnd: r.includes(e.count), traversed: a };
}
function Yf(e, t) {
  const s = e.boxes.get(t)?.width ?? 0, n = e.stageBadges.get(t) ?? 0;
  return Math.max(s, n > 0 ? n - vs.overhang + de.glyph + de.badgeClear : 0);
}
function qf(e) {
  return Math.max(e.token.width - De.gap + 2 * _t.spill, de.minWidth);
}
function Kf(e, t) {
  return e.y + e.height + _t.gap + t.height / 2;
}
function La(e) {
  return e.stageHeight + _t.gap + e.token.height + _t.below;
}
function Qi(e) {
  return Math.max(0, ...e.badges.values());
}
function tr(e) {
  let t = 0;
  for (const s of e.titles.values()) t = Math.max(t, gt.labelPad + s.width + (s.marked ? gt.markRoom : 0));
  return t;
}
function Jf(e) {
  return e.hasLanes ? e.lanes.filter((t) => e.stagesOf(t).length === 0) : [];
}
function Qf(e, t) {
  return e.stages.map((s, n) => {
    const o = Math.floor(n / t), i = n % t, r = o % 2 === 0 ? 1 : -1;
    return { id: s, block: o, column: r > 0 ? i : t - 1 - i, dir: r };
  });
}
function T$(e, t) {
  const s = Math.ceil(e.count / t), n = Qf(e, t), o = [], i = [], r = Jf(e);
  let a = [];
  for (let l = 0; l < s; l++) {
    const c = n.filter((f) => f.block === l);
    let h = e.hasLanes ? e.lanes.filter((f) => c.some((p) => e.laneOf(p.id) === f) || l === 0 && r.includes(f)) : [null];
    const u = c[0], d = l > 0 ? e.laneOf(e.stages[l * t - 1] ?? "") : null;
    if (e.hasLanes && u && d !== null) {
      const f = a.length - 1 - a.indexOf(d), p = e.laneOf(u.id), g = [...h].reverse();
      f + g.indexOf(p) < f + h.indexOf(p) && (h = g);
    }
    h.forEach((f, p) => {
      const g = i.length, b = c.filter((m) => f === null || e.laneOf(m.id) === f);
      for (const m of b) o.push({ id: m.id, row: g, column: m.column, dir: m.dir });
      i.push({ lane: f, rows: b.length > 0 || f === null ? [g] : [], gap: f === null ? De.rowGap : p === 0 && l > 0 ? gt.blockGap : gt.gap });
    }), a = h;
  }
  return o.sort((l, c) => e.position(l.id) - e.position(c.id)), { cells: o, parts: i };
}
function z$(e, t, s) {
  const n = Qf(e, t), o = /* @__PURE__ */ new Map(), i = n.map((c, h) => {
    const u = e.laneOf(c.id) ?? "", d = o.get(u) ?? [], f = [c.column], p = c.column + c.dir;
    s && h === n.length - 1 && p >= 0 && p < t && f.push(p);
    let g = d.findIndex((b) => f.every((m) => !b.has(m)));
    g < 0 && (d.push(/* @__PURE__ */ new Set()), g = d.length - 1);
    for (const b of f) d[g]?.add(b);
    return o.set(u, d), { ...c, lane: u, sub: g };
  }), r = [], a = /* @__PURE__ */ new Map();
  let l = 0;
  for (const c of e.lanes) {
    const h = [];
    (o.get(c) ?? []).forEach((u, d) => {
      a.set(`${c}\0${String(d)}`, l), h.push(l++);
    }), r.push({ lane: c, rows: h, gap: gt.gap });
  }
  return { cells: i.map((c) => ({ id: c.id, row: a.get(`${c.lane}\0${String(c.sub)}`) ?? 0, column: c.column, dir: c.dir })), parts: r };
}
function R$(e, t) {
  const s = [], n = [];
  let o = 0, i = 0, r = 1;
  e.stages.forEach((a, l) => {
    const c = e.laneOf(a), h = l > 0 ? e.stages[l - 1] : void 0, u = h === void 0 || e.laneOf(h) !== c;
    if (h !== void 0) {
      const f = i + r;
      f >= 0 && f < t ? (i = f, u && o++) : (o++, r = -r);
    }
    u && n.push({ lane: c, rows: [], gap: gt.gap });
    const d = n[n.length - 1];
    d.rows.includes(o) || d.rows.push(o), s.push({ id: a, row: o, column: i, dir: r });
  });
  for (const a of Jf(e)) n.push({ lane: a, rows: [], gap: gt.gap });
  return { cells: s, parts: n };
}
function C$(e, t, s) {
  const { model: n, token: o } = e, i = n.hasLanes, { cells: r, parts: a } = s === "runs" ? R$(n, t) : s === "whole" ? z$(n, t, e.hasEnd) : T$(n, t), l = new Array(t).fill(qf(e));
  for (const Y of r) l[Y.column] = Math.max(l[Y.column] ?? 0, Yf(e, Y.id));
  const c = o.width + _t.slot, h = -12;
  if (i && t >= 2) {
    const Y = h + tr(e) + gt.clear - (c + De.gap / 2);
    Y > (l[0] ?? 0) && (l[0] = Math.ceil(Y));
  }
  const u = [];
  let d = c;
  for (let Y = 0; Y < t; Y++)
    u.push(d), d += (l[Y] ?? 0) + De.gap;
  const f = d - De.gap, p = r[r.length - 1], g = (Y) => (u[Y] ?? 0) + (l[Y] ?? 0);
  let b = f;
  e.hasEnd && p && p.dir > 0 && p.column === t - 1 && (b = f + _t.slot + o.width);
  let m = b + gt.padX;
  if (i) {
    const Y = t >= 2 ? (u[t - 1] ?? 0) - De.gap / 2 : (u[0] ?? 0) + (l[0] ?? 0) / 2;
    m = Math.max(m, Y + gt.clear + gt.badgeEnd + Qi(e)), m = Math.max(m, h + tr(e) + gt.clear + gt.badgeEnd + Qi(e));
  }
  const x = /* @__PURE__ */ new Map(), M = /* @__PURE__ */ new Map();
  let w = 0;
  a.forEach((Y, J) => {
    if (J > 0 && (w += Y.gap), Y.lane === null) {
      for (const A of Y.rows)
        x.set(A, w + De.top), w += De.top + La(e);
      return;
    }
    const wt = e.titles.get(Y.lane)?.height ?? gt.title;
    let ot = w + wt;
    for (const A of Y.rows)
      x.set(A, ot + gt.top), ot += gt.top + La(e);
    Y.rows.length === 0 && (ot += gt.top + e.stageHeight / 2);
    const ct = ot + gt.bottom;
    M.set(Y.lane, [...M.get(Y.lane) ?? [], { rect: { x: h, y: w, width: m - h, height: ct - w }, title: wt }]), w = ct;
  });
  const v = /* @__PURE__ */ new Map();
  for (const Y of r) v.set(Y.id, { x: u[Y.column] ?? 0, y: x.get(Y.row) ?? 0, width: l[Y.column] ?? 0, height: e.stageHeight });
  const k = (Y) => v.get(Y) ?? { x: 0, y: 0, width: 0, height: 0 }, E = (Y) => {
    const J = k(Y);
    return { x: J.x + J.width / 2, y: Kf(J, o) };
  }, S = r[0], z = [{ x: (u[0] ?? 0) - _t.slot - o.width / 2, y: S ? E(S.id).y : 0 }];
  for (const Y of n.stages) z.push(E(Y));
  if (p) {
    const Y = k(p.id);
    z.push({ x: p.dir > 0 ? Y.x + Y.width + _t.slot + o.width / 2 : Y.x - _t.slot - o.width / 2, y: E(p.id).y });
  }
  const O = [], R = [], P = i ? h : u[0] ?? 0, W = i ? m : f, N = [...v.values()], at = (Y, J, wt) => {
    const ot = { x: Y - o.width / 2 - _t.halo, y: Math.min(J, wt) - o.height / 2 - _t.halo, width: o.width + 2 * _t.halo, height: Math.abs(wt - J) + o.height + 2 * _t.halo };
    return !N.some((ct) => ot.x < ct.x + ct.width && ct.x < ot.x + ot.width && ot.y < ct.y + ct.height && ct.y < ot.y + ot.height);
  }, V = g(t - 1) + _t.swing + o.width / 2, q = (u[0] ?? 0) - _t.swing - o.width / 2, it = (Y, J) => {
    const ot = J.y > Y.y ? [[Y, { x: Y.x, y: J.y }, J], [Y, { x: J.x, y: Y.y }, J]] : [[Y, { x: J.x, y: Y.y }, J], [Y, { x: Y.x, y: J.y }, J]];
    for (const A of ot) {
      const tt = A[1];
      if (at(tt.x, Y.y, J.y)) return A;
    }
    const ct = Math.abs(V - (Y.x + J.x) / 2) < Math.abs(q - (Y.x + J.x) / 2) ? V : q;
    return [Y, { x: ct, y: Y.y }, { x: ct, y: J.y }, J];
  };
  let Q = 0;
  O.push([z[0], z[1]]);
  for (let Y = 1; Y < r.length; Y++) {
    const J = r[Y - 1], wt = r[Y];
    if (!J || !wt) continue;
    const ot = E(J.id), ct = E(wt.id), A = k(J.id), tt = k(wt.id), dt = A.y + A.height / 2, ut = tt.y + tt.height / 2;
    if (J.column !== wt.column) {
      O.push(ot.y === ct.y ? [ot, ct] : it(ot, ct));
      const H = J.dir > 0 ? A.x + A.width : A.x, K = J.dir > 0 ? tt.x : tt.x + tt.width, pt = (H + K) / 2;
      R.push({ from: J.id, to: wt.id, points: dt === ut ? [{ x: H, y: dt }, { x: K, y: ut }] : [{ x: H, y: dt }, { x: pt, y: dt }, { x: pt, y: ut }, { x: K, y: ut }] });
      continue;
    }
    Q++;
    const _ = J.dir, Z = _ > 0 ? g(J.column) + _t.swing + o.width / 2 : (u[J.column] ?? 0) - _t.swing - o.width / 2;
    O.push([ot, { x: Z, y: ot.y }, { x: Z, y: ct.y }, ct]);
    const U = _ > 0 ? A.x + A.width : A.x, F = _ > 0 ? tt.x + tt.width : tt.x, et = _ > 0 ? W + Aa.turn : P - Aa.turn;
    R.push({ from: J.id, to: wt.id, points: [{ x: U, y: dt }, { x: et, y: dt }, { x: et, y: ut }, { x: F, y: ut }] });
  }
  p && O.push([E(p.id), z[z.length - 1]]);
  const lt = new Set(r.map((Y) => Y.row)).size;
  return { stages: v, lanes: M, connectors: R, places: z, legs: O, columns: t, rows: lt, turns: Q, mode: s };
}
function A$(e) {
  const { model: t, token: s } = e, n = t.hasLanes, o = s.width + _t.slot;
  let i = Math.max(qf(e), ...t.stages.map((E) => Yf(e, E)));
  const r = -12;
  if (n) {
    const E = 2 * (r + tr(e) + gt.clear - o);
    E > i && (i = Math.ceil(E / 2) * 2);
  }
  const a = o, l = a + i / 2, c = a + i;
  let h = c + gt.padX;
  n && (h = Math.max(h, l + gt.clear + gt.badgeEnd + Qi(e)), h = Math.max(h, r + tr(e) + gt.clear + gt.badgeEnd + Qi(e)), e.hasEnd && (h = Math.max(h, c + _t.slot + s.width + gt.padX)));
  const u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (E, S) => (u.set(E, { x: a, y: S, width: i, height: e.stageHeight }), S + La(e));
  if (n) {
    const E = [];
    for (const S of t.stages) {
      const z = t.laneOf(S) ?? "", O = E[E.length - 1];
      O && O.lane === z ? O.ids.push(S) : E.push({ lane: z, ids: [S] });
    }
    for (const S of t.lanes) t.stagesOf(S).length === 0 && E.push({ lane: S, ids: [] });
    for (const S of E) {
      const z = e.titles.get(S.lane)?.height ?? gt.title;
      let O = f + z;
      for (const P of S.ids) O = p(P, O + gt.top);
      S.ids.length === 0 && (O += gt.top + e.stageHeight / 2);
      const R = O + gt.bottom;
      d.set(S.lane, [...d.get(S.lane) ?? [], { rect: { x: r, y: f, width: h - r, height: R - f }, title: z }]), f = R + gt.gap;
    }
  } else
    for (const E of t.stages) f = p(E, f + De.top) + De.columnGap;
  const g = (E) => {
    const S = u.get(E) ?? { y: 0, height: 0 };
    return { x: l, y: Kf(S, s) };
  }, b = t.stages, m = g(b[0] ?? ""), x = g(b[b.length - 1] ?? ""), M = [{ x: a - _t.slot - s.width / 2, y: m.y }, ...b.map(g), { x: c + _t.slot + s.width / 2, y: x.y }], w = [[M[0], m]], v = [], k = a - _t.swing - s.width / 2;
  for (let E = 1; E < b.length; E++) {
    const S = b[E - 1] ?? "", z = b[E] ?? "", O = g(S), R = g(z);
    w.push([O, { x: k, y: O.y }, { x: k, y: R.y }, R]);
    const P = u.get(S) ?? { y: 0, height: 0 }, W = u.get(z) ?? { y: 0 };
    v.push({ from: S, to: z, points: [{ x: l, y: P.y + P.height }, { x: l, y: W.y }] });
  }
  return w.push([x, M[M.length - 1]]), { stages: u, lanes: d, connectors: v, places: M, legs: w, columns: 1, rows: b.length, turns: 0, mode: "column" };
}
function Nh(e, t) {
  return { x: e.x - t.width / 2 - _t.halo, y: e.y - t.height / 2 - _t.halo, width: t.width + 2 * _t.halo, height: t.height + 2 * _t.halo };
}
function I$(e, t, s) {
  const { token: n } = e, o = [];
  for (const p of t.stages.values()) o.push({ x: p.x - de.overhang, y: p.y - de.overhang, width: p.width + 2 * de.overhang, height: p.height + 2 * de.overhang });
  for (const p of t.lanes.values()) for (const g of p) o.push(g.rect);
  for (const p of t.connectors) for (const g of p.points) o.push({ x: g.x - 2, y: g.y - 2, width: 4, height: 4 });
  const i = /* @__PURE__ */ new Set([0, ...t.places.map((p, g) => g).filter((p) => p > 0 && p <= e.model.count)]);
  e.hasEnd && i.add(e.model.count + 1);
  for (const p of i) {
    const g = t.places[p];
    g && o.push(Nh(g, n));
  }
  t.legs.forEach((p, g) => {
    if (e.traversed.has(g))
      for (const b of p) o.push(Nh(b, n));
  });
  const r = ce(o), a = De.margin - r.x, l = De.margin - r.y, c = (p) => ({ x: p.x + a, y: p.y + l }), h = (p) => ({ x: p.x + a, y: p.y + l, width: p.width, height: p.height }), u = /* @__PURE__ */ new Map();
  for (const [p, g] of t.stages) u.set(p, h(g));
  const d = /* @__PURE__ */ new Map();
  for (const [p, g] of t.lanes) d.set(p, g.map((b) => ({ rect: h(b.rect), title: b.title })));
  const f = /* @__PURE__ */ new Map();
  for (const [p, g] of e.titles) f.set(p, { width: g.width, lines: g.lines });
  return {
    aspect: s,
    mode: t.mode,
    columns: t.columns,
    rows: t.rows,
    turns: t.turns,
    split: [...t.lanes.values()].reduce((p, g) => p + Math.max(0, g.length - 1), 0),
    boxes: e.boxes,
    stages: u,
    lanes: d,
    laneTitles: f,
    connectors: t.connectors.map((p) => ({ from: p.from, to: p.to, points: p.points.map(c) })),
    token: n,
    places: t.places.map(c),
    legs: t.legs.map((p) => p.map(c)),
    bounds: { x: 0, y: 0, width: r.width + 2 * De.margin, height: r.height + 2 * De.margin }
  };
}
function P$(e, t, s) {
  return t <= 1 || s === "column" ? A$(e) : C$(e, t, s);
}
function L$(e) {
  const t = [];
  for (let s = 1; s <= e; s++) {
    const n = Math.ceil(e / s);
    t.includes(n) || t.push(n);
  }
  return t;
}
function Wh(e, t) {
  return e.turns - t.turns || t.zoom - e.zoom || t.columns - e.columns;
}
function j$(e) {
  const t = (i) => i.reduce((r, a) => a.zoom > r.zoom ? a : r), s = e.filter((i) => i.zoom >= Ia);
  if (s.length > 0) {
    const i = Math.min(...s.map((l) => l.split)), r = s.filter((l) => l.split === i), a = t(r).zoom * Ph.keep;
    return [...r.filter((l) => l.zoom >= a)].sort(Wh)[0];
  }
  const n = t(e);
  return [...e.filter((i) => i.zoom >= n.zoom / Ph.tie)].sort((i, r) => i.split - r.split || Wh(i, r))[0] ?? n;
}
function N$(e, t, s) {
  const n = _$(e, t), o = en(e.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ht.height * s, t), i = [], r = (a, l) => {
    const c = I$(n, P$(n, a, l), s);
    i.push({ layout: c, zoom: S$(c.bounds.width, c.bounds.height, s, o), split: c.split, turns: c.turns, columns: c.columns });
  };
  for (const a of L$(e.count))
    a <= 1 || (r(a, "blocks"), e.hasLanes && (r(a, "runs"), r(a, "whole")));
  return r(1, "column"), i;
}
function tp(e, t, s) {
  return j$(N$(e, t, s)).layout;
}
function W$(e, t) {
  const s = e.places.length - 2, n = Math.max(-1, Math.min(s, t)), o = Math.floor(n);
  return n - o < 1e-9 ? Ci(e, o) : new co(e.legs[o + 1] ?? []).at(n - o).point;
}
function Ci(e, t) {
  return e.places[Math.max(0, Math.min(e.places.length - 1, t + 1))] ?? { x: 0, y: 0 };
}
const Z$ = [
  { name: "stage", line: !1, hideable: !1, patch: { status: Ke, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Os = "start", eo = "end";
class Pl {
  constructor(t) {
    this.scene = t, this.hasLanes = t.lanes !== void 0 && t.lanes.length > 0;
    let s = 0;
    const n = new Set((t.lanes ?? []).map((o) => o.id));
    (t.lanes ?? []).forEach((o, i) => {
      const r = !this.index.get(o.id);
      this.index.add({ id: o.id, type: "lane", order: s++, path: ["lanes", i], containers: [], ends: null, label: o.label, sublabel: null, hidden: !1, change: o.change ?? null, position: this.lanes.length, lane: null }), r && this.lanes.push(o.id);
    }), t.stages.forEach((o, i) => {
      const r = !this.index.get(o.id), a = o.lane !== void 0 && n.has(o.lane) ? o.lane : null;
      this.index.add({ id: o.id, type: "stage", order: s++, path: ["stages", i], containers: a === null ? [] : [a], ends: null, label: o.label, sublabel: o.sublabel ?? null, hidden: !1, change: o.change ?? null, position: this.stages.length, lane: a }), r && (this.positions.set(o.id, this.stages.length), this.stages.push(o.id));
    }), this.index.seal();
  }
  scene;
  index = new En(Z$);
  stages = [];
  lanes = [];
  hasLanes;
  positions = /* @__PURE__ */ new Map();
  get count() {
    return this.stages.length;
  }
  get(t) {
    return this.index.get(t);
  }
  isStage(t) {
    return this.positions.has(t);
  }
  isPlace(t) {
    return t === Os || t === eo || this.positions.has(t);
  }
  position(t) {
    return t === Os ? -1 : t === eo ? this.stages.length : this.positions.get(t) ?? -1;
  }
  laneOf(t) {
    return this.index.get(t)?.lane ?? null;
  }
  stagesOf(t) {
    return this.stages.filter((s) => this.laneOf(s) === t);
  }
  variants(t, s) {
    const n = this.index.get(t), o = /* @__PURE__ */ new Set(), i = s === "badge" ? null : n?.[s];
    typeof i == "string" && o.add(i);
    for (const r of this.scene.steps) {
      const a = r.set?.[t]?.[s];
      typeof a == "string" && o.add(a);
    }
    return [...o];
  }
  marked(t) {
    return this.index.get(t)?.change !== null || this.scene.steps.some((s) => s.mark?.[t] !== void 0 && s.mark[t] !== "none");
  }
  cursorPositions() {
    const t = [-1];
    let s = Os;
    for (const n of this.scene.steps)
      n.at !== void 0 && this.isPlace(n.at) && (s = n.at), t.push(this.position(s));
    return t;
  }
}
const ep = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 };
function G$(e) {
  const t = 1 + (e - 1) * ep.regularShare;
  return {
    width(s, n) {
      const o = wn.width(s, n);
      return n.family === "mono" ? o : o * (n.weight >= 600 ? e : t);
    }
  };
}
const D$ = ep.bold.map(G$), wo = /* @__PURE__ */ new Map(), F$ = 64, Hr = { label: 16, sublabel: 18 };
function H$(e, t, s) {
  return {
    width: (e * Ia + 2 * ht.pad) / ht.width * Ee.width,
    height: (t * Ia + 2 * ht.pad + s) / ht.height * Ee.height
  };
}
function Zh(e) {
  const t = e.stages.flatMap((s) => [...e.variants(s, "label"), ...e.variants(s, "sublabel")]).sort((s, n) => n.length - s.length || s.localeCompare(n)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${Tt(t)})` : "";
}
function B$(e) {
  const t = new Pl(e), s = e.steps.flatMap((r) => r.title !== void 0 ? [r.title] : []), n = (r) => Math.max(r.width / Ee.width, r.height / Ee.height);
  let o = { width: 0, height: 0 };
  for (const r of D$) {
    const a = tp(t, r, Pa), l = H$(a.bounds.width, a.bounds.height, en(s, ht.width, r));
    n(l) > n(o) && (o = l);
  }
  const i = 'Steps whose "camera" names only a few stages still show those readable.';
  return t.hasLanes ? {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(Hr.label)} characters so that each stage stays one column wide${Zh(t)}. ${i}`,
    lower: `Make the pipeline lower: keep labels to about ${String(Hr.label)} characters and sublabels to about ${String(Hr.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${i}`
  } : {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${Zh(t)} and the item, or merge routine stages into one. ${i}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${i}`
  };
}
function U$(e) {
  const t = JSON.stringify(e), s = wo.get(t);
  if (s) return s;
  const n = B$(e);
  if (wo.size >= F$) {
    const o = wo.keys().next().value;
    o !== void 0 && wo.delete(o);
  }
  return wo.set(t, n), n;
}
const Un = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, er = "token";
function V$(e, t, s) {
  return e >= s || t < e ? "ok" : t === e ? "active" : "idle";
}
function sp(e) {
  return {
    initial: () => ({ at: Os, position: -1 }),
    lasting: (t, s, n) => {
      const o = s.at !== void 0 && e.isPlace(s.at) ? s.at : t.at, i = e.position(o);
      return e.stages.forEach((r, a) => {
        const l = n.get(r);
        l && (l.status = V$(i, a, e.count));
      }), o === t.at ? t : { at: o, position: i };
    },
    moment: () => null,
    nameable: (t, s) => {
      if (s !== "show" && s !== "hide") return;
      const n = e.get(t)?.type ?? "stage";
      return {
        message: `${T(t)} is ${Vs(n)}, and a pipeline draws every stage and lane at every step, so "${s}" cannot name it.`,
        hint: `Remove ${T(t)} from "${s}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (t) => {
      const { prev: s, cur: n } = t;
      if (s.lasting.at === n.lasting.at) return [];
      const o = n.lasting.at, i = o !== Os && o !== eo && e.isStage(o) ? [o] : [];
      return [{ id: er, kind: "token", targets: i, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: Zt.main, arrives: i }], self: null } }];
    },
    carries: (t, s, n) => s === "status" && e.isStage(t) && n.prev.lasting.at !== n.cur.lasting.at ? er : void 0
  };
}
function X$(e, t, s) {
  for (const r of e.index.duplicates)
    s.error([...r.path, "id"], `The id ${T(r.id)} is already used at ${as(r.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  Qe(s, ["stages"], t.stages.length, Un.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const n = t.lanes;
  n !== void 0 && Qe(s, ["lanes"], n.length, Un.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), Ht(s, ["item"], t.item, Un.item, "The item");
  const o = (n ?? []).map((r) => r.id), i = t.stages.map((r) => r.id);
  n !== void 0 && n.length === 0 && s.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (n ?? []).forEach((r, a) => ue(s, ["lanes", a], r)), t.stages.forEach((r, a) => {
    const l = ["stages", a];
    if (ue(s, l, r), (r.id === Os || r.id === eo) && s.error([...l, "id"], `A stage may not have the id ${T(r.id)}: "at": ${T(r.id)} names the place ${r.id === Os ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${T(`${r.id}-${r.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((c) => c !== r.id && c.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`), r.lane === void 0) {
      n !== void 0 && n.length > 0 && s.error([...l, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${Tt(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (n === void 0) {
      s.error([...l, "lane"], `No lane with id ${T(r.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${T(r.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(r.lane)) {
      if (i.includes(r.lane)) {
        s.error([...l, "lane"], `${T(r.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${Tt(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      n.length > 0 && s.error([...l, "lane"], `No lane with id ${T(r.lane)}.`, ve(r.lane, o) ?? `Lanes: ${Tt(o)}.`);
    }
  });
}
function Y$(e, t, s) {
  const n = [Os, eo, ...e.stages];
  t.steps.forEach((o, i) => {
    const r = o.at;
    if (r === void 0 || e.isPlace(r)) return;
    const a = ["steps", i, "at"], l = e.get(r), c = `"at" takes "start", "end" or the id of a stage: ${Tt(e.stages.filter((h) => h !== Os && h !== eo))}.`;
    if (r === "") {
      s.error(a, '"at" is empty.', c);
      return;
    }
    if (l?.type === "lane") {
      s.error(a, `${T(r)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${Tt(e.stagesOf(r))}. ${c}`);
      return;
    }
    s.error(a, `No stage with id ${T(r)}.`, ve(r, n) ?? c);
  });
}
function q$(e, t, s) {
  const n = s.sink, o = new Pl(t);
  X$(o, t, n), Ht(n, ["title"], t.title, st.sceneTitle, "The title"), Ht(n, ["summary"], t.summary, st.summary, "The summary"), On(n, t.steps.length, s.inDeck), Y$(o, t, n);
  const r = new We(o.index, t.steps, sp(o)).refs(n);
  t.steps.forEach((a, l) => r.checkCommon(l, a));
}
function Ai(e) {
  return { from: e, to: e, travel: !1, fraction: 1, position: e, out: 0, in: 1 };
}
function K$(e, t, s, n, o) {
  const i = s.byId.get(er);
  if (!i || e === t) return Ai(t);
  const r = ie(i, n);
  if (o === "reduced") return { from: e, to: t, travel: !1, fraction: r, position: t, out: 1 - r, in: r };
  if (t < e) return { from: e, to: t, travel: !1, fraction: r, position: t, out: 1 - Mt(2 * r), in: Mt(2 * r - 1) };
  if (r >= 1) return Ai(t);
  if (r <= 0) return Ai(e);
  const a = Ae(r);
  return { from: e, to: t, travel: !0, fraction: a, position: e + (t - e) * a, out: 0, in: 1 };
}
function J$(e, t, s, n) {
  if (n !== "full") return !1;
  const o = t.state(s);
  return o.pulse.length > 0 ? !0 : e.stages.some((i) => o.objects.get(i)?.status === "busy");
}
function Q$(e, t, s) {
  return e === t ? Mt(s - t) : e > t ? Mt(s - (e - 1)) : null;
}
function tM(e, t, s, n, o, i) {
  const r = Math.max(0, n), a = t.state(s - 1), l = t.state(s), c = t.objectFrames(s, r, o, i, () => 1), h = a.lasting.position, u = l.lasting.position, d = o.byId.get(er);
  if (d && i === "full" && u > h) {
    const f = h + (u - h) * Ae(ie(d, r));
    e.stages.forEach((p, g) => {
      const b = c.get(p);
      if (!b || b.status.from === b.status.to || g > u || a.set.get(p)?.status !== l.set.get(p)?.status) return;
      const m = Q$(g, h, f);
      m !== null && c.set(p, { ...b, status: { ...b.status, p: m } });
    });
  }
  return {
    common: t.commonFrame(s, r, o, i),
    loops: J$(e, t, s, i),
    step: s,
    t: r,
    motion: i,
    objects: c,
    token: K$(h, u, o, r, i),
    busyPhase: lo(r, i)
  };
}
function Gh(e, t, s, n, o) {
  const i = e.state(t), r = e.settled(t, s, n, o);
  return { common: r.common, step: t, t: 0, motion: n, objects: r.objects, token: Ai(i.lasting.position), busyPhase: 0 };
}
function eM(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function np(e, t) {
  const n = e.get(t)?.type === "lane" ? e.scene.lanes?.find((i) => i.id === t) : e.scene.stages.find((i) => i.id === t), o = {};
  return n?.note !== void 0 && (o.note = n.note), n?.ref !== void 0 && (o.ref = n.ref), n?.data !== void 0 && (o.data = n.data), o;
}
function sM(e, t, s, n) {
  const o = e.position(t), i = [], r = e.stages[o - 1], a = e.stages[o + 1];
  r !== void 0 && s.drawn.has(r) && i.push({ role: "after", id: r, label: s.label(r) }), a !== void 0 && s.drawn.has(a) && i.push({ role: "before", id: a, label: s.label(a) });
  const l = e.laneOf(t), c = [];
  l !== null && s.drawn.has(l) && (i.push({ role: "inside", id: l, label: s.label(l) }), c.push(`in lane ${T(s.label(l))}`));
  const h = [`It is stage ${String(o + 1)} of ${String(e.count)}.`];
  if (n.lasting.position === o) {
    const u = e.scene.item;
    h.push(u !== void 0 ? `The item ${T(u)} is at this stage now.` : "The item is at this stage now.");
  }
  return { type: "stage", noun: "Stage", ...np(e, t), where: c, told: ["inside"], relations: i, sentences: h };
}
function nM(e, t, s) {
  const n = e.stagesOf(t).filter((o) => s.drawn.has(o)).map((o) => ({ role: "contains", id: o, label: s.label(o) }));
  return { type: "lane", noun: "Lane", ...np(e, t), relations: n };
}
function oM(e) {
  const t = e.model;
  return {
    state: (s) => e.state(s),
    order: (s) => [...t.lanes.filter((n) => s.has(n)), ...t.stages.filter((n) => s.has(n))],
    label: (s, n) => eM(n, s),
    facts: (s, n) => {
      const o = n.state, i = t.get(s)?.type;
      return i === "stage" ? sM(t, s, n, o) : i === "lane" ? nM(t, s, n) : void 0;
    }
  };
}
function iM(e, t, s) {
  const n = e.state(Math.max(-1, Math.min(e.stepCount - 1, s.step))), o = [];
  for (const i of e.model.lanes)
    if (n.drawn.has(i))
      for (const r of t.lanes.get(i) ?? []) o.push({ id: i, form: "body", rect: r.rect, radius: gt.radius });
  for (const i of e.model.stages) {
    const r = t.stages.get(i);
    r && n.drawn.has(i) && o.push({ id: i, form: "body", rect: r, radius: de.radius });
  }
  return o;
}
const rM = 9, gs = { stage: 6, glyph: rM, label: 3 }, Dh = { stage: 10, lane: 4 }, sr = 9;
class aM {
  constructor(t, s, n, o, i, r, a) {
    this.id = n, this.rect = o, this.box = i, this.env = r, this.body = At(0, 0, o.width, o.height, de.radius), this.root = y(t, "g", { class: "rv-pipe-stage", "data-id": n, transform: Qt(o.x, o.y) }, s), this.rings = new ye(t, y(t, "g", {}, this.root)), this.fill = y(t, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = y(t, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: y(t, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const l = y(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Gt(t, l, "rv-label", j.label, r.measure));
    const c = y(t, "g", {}, this.root), h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Gt(t, c, h, i.subStyle, r.measure)), this.mark = new we(t, this.root, Ye, (u, d) => ({ element: qe(u, d), dots: [] })), this.status = new we(t, this.root, Ke, (u, d) => d === "idle" ? null : _n(u, d)), this.badge = new es(t, this.root, r);
  }
  id;
  rect;
  box;
  env;
  root;
  rings;
  fill;
  hatch;
  outlines = [];
  labels;
  subs;
  status;
  mark;
  badge;
  lineCache = /* @__PURE__ */ new Map();
  body;
  lines(t, s) {
    if (t === null) return 0;
    const n = `${s ? "s" : "l"}:${t}`;
    let o = this.lineCache.get(n);
    return o === void 0 && (o = fe(t, s ? this.box.subStyle : j.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(n, o)), o;
  }
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: s } = this.rect;
    return [this.status.cover((n) => n === "idle" ? null : It.status(n), t, s), this.mark.cover(It.mark, t, s), this.badge.cover(t, s)].filter((n) => n !== null);
  }
  draw(t, s) {
    const n = t.visible * Xt(t);
    if (this.shown = n, L(this.root, n), n <= 0) return;
    const o = this.rect.width, i = this.rect.height, r = Ot(t.status, "off"), a = Ot(t.mark, "removed");
    L(this.fill, 1 - r), L(this.hatch, Ot(t.status, "error")), vt(t.mark).forEach(([f, p], g) => {
      const b = this.outlines[g];
      b && (b.mark !== f && (b.mark = f, C(b.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), L(b.el, p));
    });
    const l = Xf(Math.max(1, this.lines(t.label.to, !1)), this.lines(t.sublabel.to, !0), this.box.subStyle), c = (i - l) / 2, h = o / 2, u = r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(r * 100)}%, var(--rv-text))` : null;
    vt(t.label).forEach(([f, p], g) => {
      const b = this.labels[g];
      b && (b.set(f, { x: h, y: c, anchor: "middle", width: this.box.textWidth, line: j.label.line }), b.opacity(p), b.strike(a), b.fill(u));
    });
    const d = c + Math.max(1, this.lines(t.label.to, !1)) * j.label.line + de.subGap;
    vt(t.sublabel).forEach(([f, p], g) => {
      const b = this.subs[g];
      b && (b.set(f, { x: h, y: d, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), b.opacity(p));
    }), this.status.draw(t.status, { x: 0, y: 0, scale: 1 }, s), this.mark.draw(t.mark, { x: 0, y: i, scale: 1 }, 0), this.badge.draw(t.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (f) => ({ d: At(-f, -f, o + 2 * f, i + 2 * f, de.radius + f) }));
  }
  badgeRect(t) {
    if (t === null) return null;
    const s = qt(t, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - s, y: this.rect.y - sr - 1, width: s, height: 2 * sr + 2 };
  }
  cornerRects() {
    const t = this.rect;
    return [
      { x: t.x - gs.glyph, y: t.y - gs.glyph, width: 2 * gs.glyph, height: 2 * gs.glyph },
      { x: t.x - gs.glyph, y: t.y + t.height - gs.glyph, width: 2 * gs.glyph, height: 2 * gs.glyph }
    ];
  }
}
let lM = class {
  constructor(t, s, n, o, i, r) {
    this.id = n, this.list = o, this.titleWidth = i, this.root = y(t, "g", { class: "rv-lane", "data-id": n }, s), this.parts = o.map((a) => {
      const l = new ye(t, y(t, "g", {}, this.root)), c = a.rect, h = { x: c.x, y: c.y, width: c.width, height: c.height, rx: gt.radius };
      y(t, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const u = [0, 1].map(() => ({ el: y(t, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), d = [0, 1].map(() => new Gt(t, this.root, "rv-group-label", j.groupLabel, r.measure));
      return { part: a, outlines: u, labels: d, rings: l };
    }), this.mark = new we(t, this.root, Ye, (a, l) => ({ element: qe(a, l), dots: [] })), this.badge = new es(t, this.root, r);
  }
  id;
  list;
  root;
  parts;
  badge;
  mark;
  titleWidth;
  get first() {
    return this.list[0] ?? { rect: { x: 0, y: 0, width: 0, height: 0 }, title: gt.title };
  }
  titleRects() {
    return this.list.map((t) => ({ x: t.rect.x, y: t.rect.y, width: Math.min(t.rect.width, gt.labelPad + this.titleWidth + gt.markRoom), height: t.title }));
  }
  shown = 0;
  covers() {
    return this.shown <= 0 ? [] : [this.mark.cover(It.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t) {
    const s = t.visible * Xt(t);
    if (this.shown = s, L(this.root, s), s <= 0) return;
    const n = Ot(t.mark, "removed");
    for (const r of this.parts) {
      const a = r.part.rect;
      vt(t.mark).forEach(([l, c], h) => {
        const u = r.outlines[h];
        u && (u.mark !== l && (u.mark = l, C(u.el, "class", `rv-group-frame rv-group-outline${l ? ` rv-m-${l}` : ""}`)), L(u.el, c));
      }), vt(t.label).forEach(([l, c], h) => {
        const u = r.labels[h];
        u && (u.set(l, { x: a.x + gt.labelPad, y: a.y + gt.titleTop, anchor: "start", width: gt.maxText, line: j.groupLabel.line }), u.opacity(c), u.strike(n), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      }), r.rings.draw(t.pulses, (l) => ({ d: At(a.x - l, a.y - l, a.width + 2 * l, a.height + 2 * l, gt.radius + l) }));
    }
    const o = this.first.rect, i = o.y + gt.titleTop + j.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + gt.labelPad + this.titleWidth + gt.markGap, y: i, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: o.x + o.width - gt.badgeInset, y: i, scale: 1, align: "end" });
  }
  badgeRect(t, s) {
    if (t === null) return null;
    const n = qt(t, { width: (r, a) => s.width(r, a) }), o = this.first.rect, i = o.y + gt.titleTop + j.groupLabel.line / 2;
    return { x: o.x + o.width - gt.badgeEnd - n, y: i - sr - 1, width: n, height: 2 * sr + 2 };
  }
};
function cM(e, t) {
  const s = e[0];
  if (!s) return "";
  let n = `M${$(s.x)} ${$(s.y)}`;
  for (let i = 1; i < e.length - 1; i++) {
    const r = e[i - 1], a = e[i], l = e[i + 1], c = Math.hypot(a.x - r.x, a.y - r.y), h = Math.hypot(l.x - a.x, l.y - a.y), u = Math.min(t, c / 2, h / 2), d = { x: a.x - (a.x - r.x) / (c || 1) * u, y: a.y - (a.y - r.y) / (c || 1) * u }, f = { x: a.x + (l.x - a.x) / (h || 1) * u, y: a.y + (l.y - a.y) / (h || 1) * u };
    n += `L${$(d.x)} ${$(d.y)}Q${$(a.x)} ${$(a.y)} ${$(f.x)} ${$(f.y)}`;
  }
  const o = e[e.length - 1];
  return n += `L${$(o.x)} ${$(o.y)}`, n;
}
class hM {
  constructor(t, s, n) {
    this.connector = n, this.root = y(t, "g", { class: "rv-connector" }, s);
    const o = n.points, i = o[o.length - 1], r = o[o.length - 2] ?? i, a = Math.hypot(i.x - r.x, i.y - r.y) || 1, l = (i.x - r.x) / a, c = (i.y - r.y) / a, h = { x: i.x - l * Vt.back, y: i.y - c * Vt.back }, u = { x: h.x - l * Vt.length, y: h.y - c * Vt.length }, d = [...o.slice(0, -1), { x: u.x + l, y: u.y + c }];
    y(t, "path", { class: "rv-edge-line", d: cM(d, Aa.radius) }, this.root);
    const f = -c * Vt.half, p = l * Vt.half;
    y(t, "path", { class: "rv-arrow", d: `M${$(h.x)} ${$(h.y)}L${$(u.x + f)} ${$(u.y + p)}L${$(u.x - f)} ${$(u.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(t, s) {
    const n = t ? Xt(t) : 1, o = s ? Xt(s) : 1;
    L(this.root, Math.min(n, o));
  }
}
class Fh {
  constructor(t, s, n) {
    this.token = n, this.root = y(t, "g", { class: "rv-token" }, s);
    const o = n.width, i = n.height, r = At(-o / 2, -i / 2, o, i, Math.min(i / 2, 10.5));
    y(t, "path", { class: "rv-token-halo", d: r }, this.root), y(t, "path", { class: "rv-token-shape", d: r }, this.root), n.lines.forEach((a, l) => {
      const c = y(t, "text", { class: "rv-token-text", "text-anchor": "middle", x: 0, y: -i / 2 + _t.padY + l * j.packet.line + j.packet.line / 2 + Te(j.packet.size) }, this.root);
      c.textContent = a;
    }), L(this.root, 0);
  }
  token;
  root;
  at = null;
  cover() {
    const t = this.at;
    if (!t) return null;
    const s = this.token.width / 2 + _t.halo, n = this.token.height / 2 + _t.halo;
    return { rect: { x: t.x - s, y: t.y - n, width: 2 * s, height: 2 * n }, radius: Math.min(n, 10.5 + _t.halo) };
  }
  place(t, s) {
    if (this.at = t && s > 0 ? t : null, !t || s <= 0) {
      L(this.root, 0);
      return;
    }
    C(this.root, "transform", Qt(t.x, t.y)), L(this.root, s);
  }
}
class uM {
  constructor(t, s) {
    this.engine = t, this.env = s;
    const n = s.document;
    this.model = t.model, this.aspect = jh(s.aspect), this.layout = tp(t.model, s.measure, this.aspect), this.element = y(n, "g", { class: "rv-scene rv-pipeline" });
    const o = y(n, "defs", {}, this.element), i = `${s.idPrefix}-hatch`;
    this.pattern = y(n, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), y(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = y(n, "g", { class: "rv-world" }, this.element), this.content = y(n, "g", { class: "rv-content" }, this.world);
    const r = y(n, "g", {}, this.content), a = y(n, "g", {}, this.content), l = y(n, "g", {}, this.content), c = y(n, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const u = this.layout.lanes.get(h);
      u && u.length > 0 && this.lanes.set(h, new lM(n, r, h, u, this.layout.laneTitles.get(h)?.width ?? 0, s));
    }
    for (const h of this.layout.connectors) this.connectors.push(new hM(n, a, h));
    for (const h of this.model.stages) {
      const u = this.layout.stages.get(h), d = this.layout.boxes.get(h);
      u && d && this.stages.set(h, new aM(n, l, h, u, d, s, `url(#${i})`));
    }
    this.tokens = [new Fh(n, c, this.layout.token), new Fh(n, c, this.layout.token)];
  }
  engine;
  env;
  element;
  world;
  content;
  layout;
  model;
  aspect;
  stages = /* @__PURE__ */ new Map();
  lanes = /* @__PURE__ */ new Map();
  connectors = [];
  tokens;
  pattern;
  obstacleCache = /* @__PURE__ */ new Map();
  zoom = NaN;
  fits(t) {
    return jh(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  tokenRect(t) {
    const s = Ci(this.layout, t), n = this.layout.token;
    return { x: s.x - n.width / 2, y: s.y - n.height / 2, width: n.width, height: n.height };
  }
  rectOf(t) {
    const s = this.model.get(t);
    if (!s) return;
    if (s.type === "lane") {
      const o = this.layout.lanes.get(t);
      return o && o.length > 0 ? mt(ce(o.map((i) => i.rect)), Dh.lane) : void 0;
    }
    const n = this.layout.stages.get(t);
    return n ? mt(ce([n, this.tokenRect(s.position)]), Dh.stage) : void 0;
  }
  bounds(t, s) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const n = [];
    for (const o of t.ids) {
      const i = this.rectOf(o);
      i && n.push(i);
    }
    return n.length === 0 ? this.bounds({ kind: "all" }, s) : { rect: ce(n), scale: 1 };
  }
  anchor(t) {
    const s = this.model.get(t);
    if (s)
      return s.type === "lane" ? this.lanes.get(t)?.titleRects()[0] : this.layout.stages.get(t);
  }
  obstacles(t) {
    const s = this.obstacleCache.get(t);
    if (s) return s;
    const n = this.state(t), o = [], i = [];
    for (const [a, l] of this.stages) {
      o.push(mt(l.rect, gs.stage));
      const c = l.badgeRect(n.objects.get(a)?.badge ?? null);
      c && o.push(mt(c, 2)), o.push(...l.cornerRects());
    }
    for (const [a, l] of this.lanes) {
      o.push(...l.titleRects());
      const c = l.badgeRect(n.objects.get(a)?.badge ?? null, this.env.measure);
      c && o.push(mt(c, 2));
    }
    for (const a of this.layout.connectors) i.push(a.points);
    o.push(mt(this.tokenRect(n.lasting.position), gs.label));
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  drawToken(t) {
    const [s, n] = this.tokens;
    if (t.travel) {
      s.place(W$(this.layout, t.position), 1), n.place(null, 0);
      return;
    }
    s.place(t.out > 0 ? Ci(this.layout, t.from) : null, t.out), n.place(Ci(this.layout, t.to), t.in);
  }
  draw(t, s) {
    Math.abs(s.zoom - this.zoom) < 2e-3 || (this.zoom = s.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, s.zoom))}) rotate(45)`));
    for (const [n, o] of this.lanes) {
      const i = t.objects.get(n);
      i && o.draw(i);
    }
    for (const n of this.connectors) n.draw(t.objects.get(n.connector.from), t.objects.get(n.connector.to));
    for (const [n, o] of this.stages) {
      const i = t.objects.get(n);
      i && o.draw(i, t.busyPhase);
    }
    this.drawToken(t.token);
  }
  covers() {
    const t = [];
    for (const s of this.lanes.values()) t.push(...s.covers());
    for (const s of this.stages.values()) t.push(...s.covers());
    for (const s of this.tokens) {
      const n = s.cover();
      n && t.push(n);
    }
    return t;
  }
  shapes(t) {
    return iM(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class dM {
  constructor(t) {
    this.scene = t, this.model = new Pl(t), this.machine = new We(this.model.index, t.steps, sp(this.model)), this.selection = oM(this);
  }
  scene;
  model;
  machine;
  selection;
  get stepCount() {
    return this.machine.stepCount;
  }
  get kinds() {
    return this.machine.kinds;
  }
  get states() {
    return this.machine.states;
  }
  state(t) {
    return this.machine.state(t);
  }
  seeds(t) {
    return this.machine.seeds(t);
  }
  frame(t, s, n, o) {
    return t < 0 ? Gh(this.machine, -1, 0, o, !1) : tM(this.model, this.machine, t, s, n, o);
  }
  leaving(t, s, n) {
    return Gh(this.machine, t, s, n, !0);
  }
  createView(t) {
    return new uM(this, t);
  }
}
function Br(e) {
  const t = {};
  for (const [s, n] of Object.entries(e)) n !== void 0 && (t[s] = n);
  return t;
}
function fM(e) {
  const t = {
    version: 1,
    template: "pipeline",
    title: e.title,
    stages: e.stages.map((s) => Br({ ...s })),
    steps: e.steps.map((s) => Br({ ...s }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), e.item !== void 0 && (t.item = e.item), e.lanes !== void 0 && (t.lanes = e.lanes.map((s) => Br({ ...s }))), t;
}
const pM = jt({
  id: Dt,
  label: ae,
  ...te
}), gM = jt({
  id: Dt,
  label: ae,
  sublabel: ao.optional(),
  lane: Dt.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...te
}), mM = {
  item: Kt().min(1).max(Un.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: yt(pM).max(Un.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: yt(gM).min(1).max(Un.stages.hard).describe("The stages, in the order the item passes them")
}, bM = {
  at: Kt().optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, vM = Mn("pipeline", mM, bM), wM = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(_t.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(j.packet.size)}px; font-weight: ${String(j.packet.weight)}; }
`, yM = Sn({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: vM,
  css: wM,
  normalise: fM,
  check: q$,
  size: (e) => U$(e),
  engine: (e) => new dM(e)
}), St = {
  ui: 0.55,
  semibold: 0.65,
  semiboldTall: 0.8,
  mono: 0.6,
  wide: 1.1,
  glyph: 1.1,
  row: 1.8,
  pad: 1.2,
  bar: 0.6,
  tablePad: 2.4,
  title: 2.5,
  header: 2.5,
  sub: 1.1,
  bottom: 1.2,
  gap: 2.4,
  pictureX: 6.2,
  pictureY: 6,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60,
  titleLinePx: ht.height / 60,
  tie: 0.01
}, Ws = 13, ja = 16 / 9, Hh = [
  [4352, 4447],
  [8986, 8987],
  [9001, 9002],
  [9193, 9196],
  [9200, 9200],
  [9203, 9203],
  [9725, 9726],
  [9748, 9749],
  [9800, 9811],
  [9855, 9855],
  [9875, 9875],
  [9889, 9889],
  [9898, 9899],
  [9917, 9918],
  [9924, 9925],
  [9934, 9934],
  [9940, 9940],
  [9962, 9962],
  [9970, 9971],
  [9973, 9973],
  [9978, 9978],
  [9981, 9981],
  [9989, 9989],
  [9994, 9995],
  [10024, 10024],
  [10060, 10060],
  [10062, 10062],
  [10067, 10069],
  [10071, 10071],
  [10133, 10135],
  [10160, 10160],
  [10175, 10175],
  [11035, 11036],
  [11088, 11088],
  [11093, 11093],
  [11904, 12350],
  [12353, 13311],
  [13312, 19903],
  [19968, 40959],
  [40960, 42191],
  [43360, 43391],
  [44032, 55203],
  [63744, 64255],
  [65040, 65049],
  [65072, 65135],
  [65280, 65376],
  [65504, 65510],
  [94176, 94180],
  [94208, 101631],
  [110592, 111359],
  [126980, 126980],
  [127183, 127183],
  [127374, 127374],
  [127377, 127386],
  [127488, 127490],
  [127504, 127547],
  [127552, 127560],
  [127568, 127569],
  [127584, 127589],
  [127744, 127776],
  [127789, 127797],
  [127799, 127868],
  [127870, 127891],
  [127904, 127946],
  [127951, 127955],
  [127968, 127984],
  [127988, 127988],
  [127992, 128062],
  [128064, 128064],
  [128066, 128252],
  [128255, 128317],
  [128331, 128334],
  [128336, 128359],
  [128378, 128378],
  [128405, 128406],
  [128420, 128420],
  [128507, 128591],
  [128640, 128709],
  [128716, 128716],
  [128720, 128722],
  [128725, 128727],
  [128732, 128735],
  [128747, 128748],
  [128756, 128764],
  [128992, 129003],
  [129008, 129008],
  [129292, 129338],
  [129340, 129349],
  [129351, 129535],
  [129648, 129791],
  [131072, 196605],
  [196608, 262141]
];
function xM(e) {
  let t = 0, s = Hh.length - 1;
  for (; t <= s; ) {
    const n = t + s >> 1, o = Hh[n];
    if (e < o[0]) s = n - 1;
    else if (e > o[1]) t = n + 1;
    else return !0;
  }
  return !1;
}
const kM = /^[\p{Lu}\p{Nd}]$/u;
function Vn(e, t) {
  let s = 0;
  for (const n of e)
    xM(n.codePointAt(0) ?? 0) ? s += St.wide : t === "mono" ? s += St.mono : t === "semibold" ? s += kM.test(n) ? St.semiboldTall : St.semibold : s += St.ui;
  return s;
}
function zs(e) {
  return e === null ? "null" : typeof e == "number" ? Xs(e) : typeof e == "boolean" ? e ? "true" : "false" : e;
}
function Ii(e) {
  return Vn(zs(e), "mono");
}
function is(e, t, s) {
  const n = [];
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.[s];
    typeof i == "string" && n.push(i);
  }
  return n;
}
function wi(e, t) {
  return Math.max(0, ...e.map((s) => Vn(s, t)));
}
function $M(e) {
  return e <= 1 ? [[[0]]] : e === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function op(e, t, s) {
  let n = 0, o = 0;
  return t.forEach((i, r) => {
    let a = 0, l = 0;
    i.forEach((c, h) => {
      const u = e[c];
      a += u.width + (h > 0 ? s : 0), l = Math.max(l, u.height);
    }), n = Math.max(n, a), o += l + (r > 0 ? s : 0);
  }), { width: n, height: o };
}
function MM(e, t, s) {
  const n = Math.sqrt(ht.width * ht.height * t), o = n / t;
  return Math.min((n - 2 * ht.pad) / Math.max(1e-6, e.width), (o - 2 * ht.pad - s * St.titleLinePx) / Math.max(1e-6, e.height), Ws * ht.maxScale);
}
function ip(e, t, s) {
  let n = null;
  for (const o of $M(e.length)) {
    const i = MM(op(e, o, St.gap), t, s);
    (!n || i > n.px * (1 + St.tie)) && (n = { lines: o, px: i });
  }
  return n?.lines ?? [[0]];
}
function rp(e, t) {
  const s = /* @__PURE__ */ new Map();
  for (const l of e.tables.values()) {
    const c = /* @__PURE__ */ new Map(), h = (b, m) => c.set(b, Math.max(c.get(b) ?? 0, m));
    for (const b of t) {
      for (const [m, x] of b.tables.get(l.id)?.values ?? []) {
        const M = e.get(m)?.column;
        M != null && h(M, Ii(x));
      }
      for (const m of b.changes) {
        if (m.kind !== "update" || m.table !== l.id || !m.previous) continue;
        const x = e.get(m.target)?.column;
        x != null && h(x, Ii(m.previous.value) + Ii(m.value) + St.pad);
      }
    }
    let u = !1;
    const d = /* @__PURE__ */ new Map();
    for (const b of l.columns) {
      const m = [...b.sublabel !== null ? [b.sublabel] : [], ...is(e, b.global, "sublabel")];
      m.length > 0 && (u = !0);
      const x = wi([b.label, ...is(e, b.global, "label")], "semibold");
      d.set(b.id, St.pad + Math.max(x + St.glyph, wi(m, "mono"), c.get(b.id) ?? 0));
    }
    const f = is(e, l.id, "badge"), p = wi([l.def.label, ...is(e, l.id, "label")], "semibold") + St.glyph + (f.length > 0 ? wi(f, "ui") + St.pad : 0), g = St.bar + [...d.values()].reduce((b, m) => b + m, 0);
    s.set(l.id, {
      id: l.id,
      width: St.tablePad + Math.max(p, g),
      height: St.title + St.header + (u ? St.sub : 0) + St.row * l.rows.length + St.bottom,
      title: p,
      sub: u,
      columns: d
    });
  }
  const n = e.scene.steps.flatMap((l) => l.title !== void 0 ? [l.title] : []), o = n.length === 0 ? 0 : Math.max(...n.map((l) => [...l].length)) <= St.titleChars ? St.titleShort : St.titleLong, i = [...s.values()], r = ip(i, ja, o), a = op(i, r, St.gap);
  return { tables: s, lines: r, width: a.width, height: a.height, titleRoom: o, pictureWidth: a.width + St.pictureX, pictureHeight: a.height + St.pictureY + o };
}
const SM = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function Na(e, t) {
  return `${e}.${t}`;
}
function Pi(e, t) {
  return `${e}#${t}`;
}
function Gs(e, t, s) {
  return `${e}#${t}.${s}`;
}
class Ll {
  constructor(t) {
    this.scene = t, t.tables.forEach((s, n) => {
      if (this.tables.has(s.id)) return;
      const o = { id: s.id, index: n, def: s, columns: [], rows: [], columnById: /* @__PURE__ */ new Map(), rowById: /* @__PURE__ */ new Map() };
      this.tables.set(s.id, o);
      const i = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
      s.columns.forEach((a, l) => {
        const c = ["tables", n, "columns", l], h = i.get(a.id);
        if (h) {
          this.columnDuplicates.push({ table: s.id, id: a.id, path: c, first: h });
          return;
        }
        i.set(a.id, c), this.addColumn(o, a, -1);
      }), s.rows.forEach((a, l) => {
        const c = ["tables", n, "rows", l], h = r.get(a.id);
        if (h) {
          this.rowDuplicates.push({ table: s.id, id: a.id, path: c, first: h });
          return;
        }
        r.set(a.id, c), this.addRow(o, a, -1);
      });
    }), t.steps.forEach((s, n) => {
      for (const o of s.apply ?? []) {
        const i = this.tables.get(o.table);
        i && (o.addColumn && !i.columnById.has(o.addColumn.id) && this.addColumn(i, o.addColumn, n), o.insert && !i.rowById.has(o.insert.id) && this.addRow(i, o.insert, n));
      }
    }), t.tables.forEach((s, n) => {
      const o = this.tables.get(s.id);
      if (this.index.add(this.object(s.id, "table", ["tables", n], { table: s.id, label: s.label, hidden: s.hidden ?? !1, change: s.change ?? null })), !(!o || o.index !== n)) {
        for (const i of o.columns)
          this.index.add(this.object(i.global, "column", ["tables", n, "columns"], { table: s.id, column: i.id, containers: [s.id], label: i.label, sublabel: i.sublabel, change: "change" in i.def ? i.def.change ?? null : null }));
        for (const i of o.rows)
          this.index.add(this.object(i.global, "row", ["tables", n, "rows"], { table: s.id, row: i.id, containers: [s.id], change: "change" in i.def ? i.def.change ?? null : null }));
        for (const i of o.rows)
          for (const r of o.columns)
            this.index.add(this.object(Gs(s.id, i.id, r.id), "cell", ["tables", n, "rows"], { table: s.id, row: i.id, column: r.id, containers: [i.global, r.global] }));
      }
    }), this.index.seal();
  }
  scene;
  index = new En(SM);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(t, s, n) {
    const o = { id: s.id, global: Na(t.id, s.id), label: s.label, sublabel: s.sublabel ?? null, align: s.align, addedAt: n, def: s };
    t.columns.push(o), t.columnById.set(s.id, o);
  }
  addRow(t, s, n) {
    const o = { id: s.id, global: Pi(t.id, s.id), insertedAt: n, cells: s.cells, def: s };
    t.rows.push(o), t.rowById.set(s.id, o);
  }
  object(t, s, n, o) {
    return { id: t, type: s, order: this.order++, path: n, containers: [], ends: null, label: null, sublabel: null, hidden: !1, change: null, row: null, column: null, ...o };
  }
  get(t) {
    return this.index.get(t);
  }
  createdAt(t) {
    const s = this.index.get(t);
    if (!s) return 1 / 0;
    const n = this.tables.get(s.table);
    if (!n) return 1 / 0;
    const o = s.column === null ? -1 : n.columnById.get(s.column)?.addedAt ?? 1 / 0, i = s.row === null ? -1 : n.rowById.get(s.row)?.insertedAt ?? 1 / 0;
    return Math.max(o, i);
  }
  tableIds() {
    return [...this.tables.keys()];
  }
}
const OM = ["insert", "update", "delete", "addColumn", "removeColumn"];
function EM(e, t) {
  return e === t || typeof e == "number" && typeof t == "number" && Number.isNaN(e) && Number.isNaN(t);
}
function ap(e) {
  const t = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Set();
  for (const n of e.tables.values()) {
    const o = n.rows.filter((a) => a.insertedAt < 0), i = n.columns.filter((a) => a.addedAt < 0), r = /* @__PURE__ */ new Map();
    for (const a of i) s.add(a.global);
    for (const a of o) {
      s.add(a.global);
      for (const l of i) {
        const c = Gs(n.id, a.id, l.id);
        s.add(c), Object.prototype.hasOwnProperty.call(a.cells, l.id) && r.set(c, a.cells[l.id]);
      }
    }
    t.set(n.id, { rows: o.map((a) => a.id), columns: i.map((a) => a.id), deleted: /* @__PURE__ */ new Map(), removed: /* @__PURE__ */ new Map(), values: r });
  }
  return { tables: t, exists: s, changes: [] };
}
const _M = { error: () => {
}, warn: () => {
} };
function Bh(e, t) {
  const s = e.lastIndexOf(t);
  return s > 0 ? e.slice(s + 1) : null;
}
class TM {
  constructor(t, s, n, o, i = _M) {
    this.model = t, this.previous = s, this.step = n, this.objects = o, this.report = i;
  }
  model;
  previous;
  step;
  objects;
  report;
  work = /* @__PURE__ */ new Map();
  exists = null;
  changes = [];
  inserted = /* @__PURE__ */ new Map();
  updatedRows = /* @__PURE__ */ new Map();
  deletedNow = /* @__PURE__ */ new Map();
  updatedCells = /* @__PURE__ */ new Map();
  order = 0;
  run(t) {
    t.forEach((n, o) => this.entry(n, o));
    const s = new Map(this.previous.tables);
    for (const [n, o] of this.work) s.set(n, o);
    return { tables: s, exists: this.exists ?? this.previous.exists, changes: this.changes };
  }
  table(t) {
    let s = this.work.get(t);
    if (!s) {
      const n = this.previous.tables.get(t);
      s = { rows: [...n.rows], columns: [...n.columns], deleted: new Map(n.deleted), removed: new Map(n.removed), values: new Map(n.values) }, this.work.set(t, s);
    }
    return s;
  }
  add(t) {
    this.exists || (this.exists = new Set(this.previous.exists)), this.exists.add(t);
  }
  mark(t, s) {
    const n = this.objects?.get(t);
    n && (n.mark = s);
  }
  push(t) {
    this.changes.push({ ...t, order: this.order++ });
  }
  entry(t, s) {
    const n = ["apply", s], o = OM.filter((l) => t[l] !== void 0);
    if (o.length === 0) {
      this.report.error(n, 'This entry of "apply" names no change.', 'Give it exactly one of "insert", "update", "delete", "addColumn" and "removeColumn", next to "table".');
      return;
    }
    if (o.length > 1) {
      this.report.error([...n, o[1]], `An entry of "apply" makes one change, but this one has ${Tt(o)}.`, "Split it into one entry for each change, in the order the work makes them.");
      return;
    }
    const i = o[0];
    let r = !0;
    t.cells !== void 0 && i !== "update" && (r = !1, this.report.error([...n, "cells"], i === "insert" ? 'The cells of a new row go inside "insert", not next to it.' : '"cells" belongs to an "update".', i === "insert" ? 'Write "insert": { "id": …, "cells": { … } }.' : 'Remove "cells" from this entry, or make the entry an "update".')), t.fill !== void 0 && i !== "addColumn" && (r = !1, this.report.error([...n, "fill"], '"fill" belongs to an "addColumn".', 'Remove "fill" from this entry; to change values of existing rows use "update".'));
    const a = this.resolveTable(t.table, [...n, "table"]);
    if (!(!a || !r))
      switch (i) {
        case "insert":
          this.insert(a, t, s);
          break;
        case "update":
          this.update(a, t, s);
          break;
        case "delete":
          this.remove(a, t.delete, s);
          break;
        case "addColumn":
          this.addColumn(a, t, s);
          break;
        case "removeColumn":
          this.removeColumn(a, t.removeColumn, s);
          break;
      }
  }
  resolveTable(t, s) {
    const n = this.model.tables.get(t);
    if (n) return n;
    const o = this.model.get(t), i = this.model.tableIds();
    o ? this.report.error(s, `${T(t)} is a ${o.type}, not a table.`, `"table" names the table the entry changes: ${Tt(i)}. The row or column goes in the field of the change.`) : this.report.error(s, `No table with id ${T(t)}.`, ve(t, i) ?? `Tables of this scene: ${Tt(i)}.`);
  }
  rowsList(t, s) {
    const n = s.rows.filter((o) => !s.deleted.has(o));
    return n.length > 0 ? `Rows of ${T(t.id)} here: ${Tt(n)}.` : `${T(t.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(t, s, n, o, i) {
    if (!t.rowById.has(n)) {
      const r = Bh(n, "#");
      return r !== null && t.rowById.has(r) ? (this.report.error(o, `${T(n)} is not a row id of ${T(t.id)}.`, `Write the row's own id, ${T(r)}: "${i}" names a row of the table given in "table".`), null) : (this.report.error(o, `No row ${T(n)} in ${T(t.id)}.`, ve(n, s.rows) ?? this.rowsList(t, s)), null);
    }
    if (!s.rows.includes(n)) {
      const r = t.rowById.get(n)?.insertedAt ?? 1 / 0;
      return r === this.step ? this.report.error(o, `The row ${T(n)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(o, `The row ${T(n)} does not exist yet: steps[${String(r)}] inserts it.`, `Change it from steps[${String(r + 1)}] on, or give its values in the insert.`), null;
    }
    return n;
  }
  resolveColumn(t, s, n, o, i) {
    if (!t.columnById.has(n)) {
      const a = Bh(n, ".");
      return a !== null && t.columnById.has(a) && n.startsWith(`${t.id}.`) ? (this.report.error(o, `${T(n)} is not a column id of ${T(t.id)}.`, `Write the column's own id, ${T(a)}.`), null) : (this.report.error(o, `No column ${T(n)} in ${T(t.id)}.`, ve(n, s.columns) ?? `Columns of ${T(t.id)} here: ${Tt(s.columns)}.`), null);
    }
    if (!s.columns.includes(n)) {
      const a = t.columnById.get(n)?.addedAt ?? 1 / 0;
      return a === this.step ? this.report.error(o, `The column ${T(n)} is added only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the addColumn first.') : this.report.error(o, `The column ${T(n)} does not exist yet: steps[${String(a)}] adds it.`, i === "value" ? 'Leave the cell out here, and give it its value with "fill" in the addColumn or with an "update" after it.' : `Remove it from steps[${String(a)}] on.`), null;
    }
    const r = s.removed.get(n);
    return r !== void 0 ? (i === "value" ? this.report.error(o, `The column ${T(n)} was removed at steps[${String(r)}], so its cells take no new values.`, 'Leave the cell out of "cells".') : this.report.error(o, r === this.step ? `The column ${T(n)} is already removed in this step.` : `The column ${T(n)} was already removed at steps[${String(r)}].`, "Remove this entry: a removed column stays in the picture, marked as removed."), null) : n;
  }
  insert(t, s, n) {
    const o = s.insert, i = this.table(t.id), r = ["apply", n, "insert"];
    if (i.rows.includes(o.id)) {
      const h = i.deleted.get(o.id), u = zM(o.id, t.rows.map((d) => d.id));
      this.report.error([...r, "id"], `The row ${T(o.id)} already exists in ${T(t.id)}${h !== void 0 ? `: it was deleted at steps[${String(h)}] and stays in the picture` : ""}.`, `Give the new row an id the table does not use yet, such as ${T(u)}.`);
      return;
    }
    const a = [];
    let l = !0;
    for (const [h, u] of Object.entries(o.cells)) {
      const d = this.resolveColumn(t, i, h, [...r, "cells", h], "value");
      d === null ? l = !1 : a.push([d, u]);
    }
    if (!l) return;
    const c = Pi(t.id, o.id);
    i.rows.push(o.id), this.add(c);
    for (const h of i.columns) this.add(Gs(t.id, o.id, h));
    for (const [h, u] of a) i.values.set(Gs(t.id, o.id, h), u);
    this.inserted.set(c, n), this.mark(c, "added"), this.push({ kind: "insert", table: t.id, target: c, entry: n });
  }
  update(t, s, n) {
    const o = this.table(t.id), i = ["apply", n], r = this.resolveRow(t, o, s.update, [...i, "update"], "update");
    if (r === null) return;
    const a = Pi(t.id, r), l = o.deleted.get(r);
    if (l !== void 0) {
      l === this.step ? this.report.error([...i, "update"], `The row ${T(r)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...i, "update"], `The row ${T(r)} was deleted at steps[${String(l)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(a)) {
      this.report.error([...i, "update"], `The row ${T(r)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (s.cells === void 0) {
      this.report.error([...i, "cells"], 'An "update" needs "cells": the new values by column id.', `Add "cells" with the columns that change, such as { "<column id>": <new value> }. Columns of ${T(t.id)} here: ${Tt(o.columns)}.`);
      return;
    }
    const c = Object.keys(s.cells);
    if (c.length === 0) {
      this.report.error([...i, "cells"], '"cells" is empty, so this update changes nothing.', "Add the columns whose values change, or remove the entry.");
      return;
    }
    const h = [];
    let u = !0;
    for (const d of c) {
      const f = this.resolveColumn(t, o, d, [...i, "cells", d], "value");
      if (f === null) {
        u = !1;
        continue;
      }
      const p = Gs(t.id, r, f), g = this.updatedCells.get(p);
      if (g !== void 0) {
        this.report.error([...i, "cells", d], `The cell ${T(p)} is already updated by apply[${String(g)}] in this step.`, "A cell changes at most once per step: put the final value into one update, or move one of them to another step."), u = !1;
        continue;
      }
      h.push([f, p, s.cells[d]]);
    }
    if (u) {
      this.updatedRows.set(a, n);
      for (const [d, f, p] of h) {
        this.updatedCells.set(f, n);
        const g = o.values.has(f) ? o.values.get(f) : void 0;
        if (o.values.has(f) && EM(g, p)) {
          this.report.warn([...i, "cells", d], `The update gives ${T(f)} the value it already has, so it changes nothing.`, `Leave ${T(d)} out of "cells".`);
          continue;
        }
        const b = this.previous.tables.get(t.id)?.values, m = b?.has(f) ? { value: b.get(f) } : null;
        o.values.set(f, p), this.mark(f, "changed"), this.push({ kind: "update", table: t.id, target: f, entry: n, previous: m, value: p });
      }
    }
  }
  remove(t, s, n) {
    const o = this.table(t.id), i = ["apply", n, "delete"], r = this.resolveRow(t, o, s, i, "delete");
    if (r === null) return;
    const a = Pi(t.id, r), l = o.deleted.get(r);
    if (l !== void 0) {
      this.report.error(i, l === this.step ? `The row ${T(r)} is already deleted in this step, by apply[${String(this.deletedNow.get(a) ?? 0)}].` : `The row ${T(r)} was already deleted at steps[${String(l)}].`, "Remove this entry: a deleted row stays in the picture, marked as removed.");
      return;
    }
    const c = this.updatedRows.get(a);
    if (c !== void 0) {
      this.report.error(i, `The row ${T(r)} is updated in this step, by apply[${String(c)}], so it cannot be deleted in the same step.`, "A row is not updated and deleted in the same step: delete it in a later step, or leave the update out.");
      return;
    }
    o.deleted.set(r, this.step), this.deletedNow.set(a, n), this.mark(a, "removed"), this.push({ kind: "delete", table: t.id, target: a, entry: n });
  }
  addColumn(t, s, n) {
    const o = s.addColumn, i = this.table(t.id), r = ["apply", n, "addColumn"];
    if (i.columns.includes(o.id)) {
      this.report.error([...r, "id"], `The column ${T(o.id)} already exists in ${T(t.id)}${i.removed.has(o.id) ? `: it was removed at steps[${String(i.removed.get(o.id))}] and stays in the picture` : ""}.`, "Give the new column an id the table does not use yet.");
      return;
    }
    const a = Na(t.id, o.id);
    i.columns.push(o.id), this.add(a);
    const l = s.fill !== void 0;
    for (const c of i.rows) {
      const h = Gs(t.id, c, o.id);
      this.add(h), l && i.values.set(h, s.fill);
    }
    this.mark(a, "added"), this.push({ kind: "addColumn", table: t.id, target: a, entry: n });
  }
  removeColumn(t, s, n) {
    const o = this.table(t.id), i = this.resolveColumn(t, o, s, ["apply", n, "removeColumn"], "remove");
    if (i === null) return;
    const r = Na(t.id, i);
    o.removed.set(i, this.step), this.mark(r, "removed"), this.push({ kind: "removeColumn", table: t.id, target: r, entry: n });
  }
}
function zM(e, t) {
  const s = /^(.*?)(\d+)$/.exec(e), n = s ? s[1] : `${e}-`;
  let o = s ? Number(s[2]) + 1 : 2;
  for (; t.includes(`${n}${String(o)}`); ) o++;
  return `${n}${String(o)}`;
}
function jl(e, t, s, n, o, i) {
  return !s || s.length === 0 ? { tables: t.tables, exists: t.exists, changes: [] } : new TM(e, t, n, o, i).run(s);
}
const Rt = {
  title: j.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
};
Math.min(Rt.title.size, Rt.column.size, Rt.value.size);
const fs = Ws, nt = {
  title: St.title * fs,
  header: St.header * fs,
  sub: St.sub * fs,
  row: St.row * fs,
  bottom: St.bottom * fs,
  gutter: (St.pad + St.bar) * fs,
  right: St.pad * fs,
  padX: St.pad / 2 * fs,
  minPad: 6,
  labelEnd: 4.5,
  titlePadX: 11,
  titleRight: 10,
  markGap: 4,
  markScale: 0.9,
  markSize: 13.5,
  badgeGap: 6,
  badgeInset: 18,
  barMin: 31,
  barTop: 2.5,
  oldGap: 8,
  radius: 10,
  gapX: St.gap * fs,
  gapY: St.gap * fs
}, Uh = 1.25;
function Vh(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / ja) / Math.log(Uh));
  return ja * Uh ** Math.max(-8, Math.min(8, t));
}
function nr(e) {
  return e === null ? Rt.nullValue : Rt.value;
}
function or(e, t) {
  const s = zs(e);
  return s === "" ? 0 : t.width(s, nr(e));
}
function Ao(e, t) {
  return Math.max(or(e, t), Ii(e) * Ws);
}
function RM(e) {
  const t = [ap(e)];
  return e.scene.steps.forEach((s, n) => t.push(jl(e, t[t.length - 1], s.apply, n, null))), t;
}
function lp(e, t) {
  return e.scene.steps.some((s) => s.mark?.[t] !== void 0 && s.mark[t] !== "none");
}
function CM(e, t, s) {
  return s.addedAt >= 0 || "change" in s.def && s.def.change !== void 0 || lp(e, s.global) ? !0 : t.some((n) => n.changes.some((o) => o.kind === "removeColumn" && o.target === s.global));
}
function* AM(e, t) {
  const s = (n) => [zs(n), nr(n)];
  for (const n of e.tables.values()) {
    for (const o of t) {
      for (const [, i] of o.tables.get(n.id)?.values ?? []) yield s(i);
      for (const i of o.changes)
        i.kind !== "update" || i.table !== n.id || !i.previous || (yield s(i.previous.value), yield s(i.value));
    }
    for (const o of n.columns) {
      for (const i of [o.label, ...is(e, o.global, "label")]) yield [i, Rt.column];
      for (const i of [...o.sublabel !== null ? [o.sublabel] : [], ...is(e, o.global, "sublabel")]) yield [i, Rt.sub];
    }
    for (const o of [n.def.label, ...is(e, n.id, "label")]) yield [o, Rt.title];
  }
}
function IM(e, t, s, n) {
  Rs(s, AM(e, t));
  const o = [];
  for (const i of e.tables.values()) {
    const r = n.tables.get(i.id);
    if (!r) continue;
    const a = /* @__PURE__ */ new Map(), l = (z, O) => a.set(z, Math.max(a.get(z) ?? 0, O));
    for (const z of t) {
      for (const [O, R] of z.tables.get(i.id)?.values ?? []) {
        const P = e.get(O)?.column;
        P != null && l(P, Ao(R, s) + 2 * nt.minPad);
      }
      for (const O of z.changes) {
        if (O.kind !== "update" || O.table !== i.id || !O.previous) continue;
        const R = e.get(O.target)?.column;
        if (R == null) continue;
        const P = Ao(O.previous.value, s), W = Ao(O.value, s);
        l(R, P + (P > 0 && W > 0 ? nt.oldGap : 0) + W + 2 * nt.minPad);
      }
    }
    const c = [], h = /* @__PURE__ */ new Map();
    let u = nt.gutter;
    for (const z of i.columns) {
      const O = CM(e, t, z);
      for (const N of [z.label, ...is(e, z.global, "label")]) l(z.id, nt.padX + s.width(N, Rt.column) + (O ? nt.markGap + nt.markSize : 0) + nt.labelEnd);
      for (const N of [...z.sublabel !== null ? [z.sublabel] : [], ...is(e, z.global, "sublabel")]) l(z.id, s.width(N, Rt.sub) + 2 * nt.minPad);
      const R = (r.columns.get(z.id) ?? 0) * Ws, P = Math.max(nt.barMin, a.get(z.id) ?? 0);
      P > R + 0.01 && h.set(z.id, P - R);
      const W = Math.max(R, P);
      c.push({ id: z.id, global: z.global, x: u, width: W, align: z.align }), u += W;
    }
    const d = [i.def.label, ...is(e, i.id, "label")], f = is(e, i.id, "badge"), p = Math.max(0, ...d.map((z) => s.width(z, Rt.title))), g = i.def.change !== void 0 || lp(e, i.id), b = Math.max(0, ...f.map((z) => qt(z, s))), m = nt.titlePadX + p + (g ? nt.markGap + nt.markSize : 0) + (b > 0 ? nt.badgeGap + b : 0) + nt.titleRight, x = (St.tablePad + r.title) * Ws, M = Math.max(r.width * Ws, u + nt.right, m), w = nt.title + (nt.header - Rt.column.line) / 2, v = w + Rt.column.line, k = nt.title + nt.header + (r.sub ? nt.sub : 0), E = i.rows.map((z, O) => ({ id: z.id, global: z.global, y: k + O * nt.row })), S = k + E.length * nt.row + nt.bottom;
    o.push({
      id: i.id,
      width: M,
      height: S,
      box: { id: i.id, width: M, height: S, titleNeed: m, sub: r.sub, marked: g, labelY: w, subY: v, rowsTop: k, columns: c, rows: E, estimate: { width: r.width * Ws, height: r.height * Ws }, over: { columns: h, title: Math.max(0, m - x) } }
    });
  }
  return o;
}
function PM(e, t) {
  const s = e.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  let n = 0, o = 0;
  return t.forEach((i, r) => {
    let a = 0, l = 0;
    i.forEach((c, h) => {
      const u = e[c];
      s[c] = { x: a, y: n, width: u.width, height: u.height }, a += u.width + (h < i.length - 1 ? nt.gapX : 0), l = Math.max(l, u.height);
    }), o = Math.max(o, a), n += l + (r < t.length - 1 ? nt.gapY : 0);
  }), { rects: s, width: o, height: n };
}
class LM {
  constructor(t, s, n) {
    this.model = t, this.estimate = rp(t, s), this.sized = IM(t, s, n, this.estimate);
  }
  model;
  sized;
  estimate;
  choose(t) {
    const s = ip([...this.estimate.tables.values()], t, this.estimate.titleRoom);
    return { lines: s, key: JSON.stringify(s) };
  }
  layout(t) {
    const { lines: s, key: n } = this.choose(t), o = PM(this.sized, s), i = /* @__PURE__ */ new Map();
    return this.sized.forEach((r, a) => {
      const l = o.rects[a];
      i.set(r.id, { ...r.box, x: l.x, y: l.y });
    }), { tables: i, all: { x: 0, y: 0, width: o.width, height: o.height }, key: n, estimate: this.estimate };
  }
}
const yo = /* @__PURE__ */ new Map(), jM = 64;
function NM(e) {
  const t = JSON.stringify(e), s = yo.get(t);
  if (s) return s;
  const n = GM(e);
  if (yo.size >= jM) {
    const o = yo.keys().next().value;
    o !== void 0 && yo.delete(o);
  }
  return yo.set(t, n), n;
}
function WM(e) {
  const t = /* @__PURE__ */ new Set(), s = (n) => t.add(zs(n));
  for (const n of e.tables) for (const o of n.rows) Object.values(o.cells).forEach(s);
  for (const n of e.steps)
    for (const o of n.apply ?? [])
      o.insert && Object.values(o.insert.cells).forEach(s), o.cells && Object.values(o.cells).forEach(s), o.fill !== void 0 && s(o.fill);
  return [...t].sort((n, o) => o.length - n.length || n.localeCompare(o)).slice(0, 3);
}
function ZM(e) {
  const t = new Ll(e);
  return rp(t, RM(t));
}
function GM(e) {
  const t = ZM(e), s = WM(e), n = e.tables.length > 1;
  return {
    width: t.pictureWidth,
    height: t.pictureHeight,
    narrower: `Make the tables narrower: shorten the longest values${s.length > 0 ? ` (the longest: ${Tt(s)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${n ? " Tables stand side by side: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${n ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`
  };
}
const yn = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 }
}, DM = ["left", "right"], cp = Ko([Kt().meta({ maxLength: st.valueText.hard }), Ss(), Se(), Hd()]), Nl = Us(Kt().min(1), cp).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), hp = Le(DM).optional().describe("left (default) or right, for numbers"), up = ao.optional().describe("Type or constraint as the code declares it, drawn under the header"), FM = jt({
  id: Dt,
  label: ae.describe("The real column name"),
  sublabel: up,
  align: hp,
  ...te
}), HM = jt({
  id: Dt,
  cells: Nl,
  ...te
}), BM = jt({
  id: Dt,
  label: ae.describe("The real table name"),
  hidden: Se().optional(),
  columns: yt(FM).max(yn.columns.hard).meta({ minItems: 1 }),
  rows: yt(HM).max(yn.rows.hard),
  ...te
}), dp = Qn().optional().meta({ not: {}, description: "Not allowed: the operation sets the mark" }), fp = {
  note: te.note,
  ref: yt(Ml).max(st.refEntries.hard).optional(),
  data: Sl.optional()
}, UM = jt({
  id: Dt,
  cells: Nl,
  ...fp,
  change: dp
}), VM = jt({
  id: Dt,
  label: ae.describe("The real column name"),
  sublabel: up,
  align: hp,
  ...fp,
  change: dp
}), XM = jt({
  table: $e.describe("Id of the table this entry changes"),
  insert: UM.optional().describe("A new row, appended after the last row and marked as added"),
  update: Kt().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: Nl.optional().describe('With "update": the new values by column id'),
  delete: Kt().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: VM.optional().describe("A new column, appended after the last column and marked as added"),
  fill: cp.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: Kt().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), YM = {
  tables: yt(BM).min(1).max(yn.tables.hard)
}, qM = {
  apply: yt(XM).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, KM = Mn("table", YM, qM);
function Xh(e, t, s) {
  const n = e.get(t)?.type;
  return n === void 0 || n === "table" || s.exists.has(t);
}
function pp(e, t) {
  const s = e.get(t), n = e.createdAt(t);
  if (!s || !Number.isFinite(n)) return "it does not exist at this step";
  const o = e.tables.get(s.table);
  return s.type === "row" ? `it does not exist yet: steps[${String(n)}] inserts it` : s.type === "column" ? `it does not exist yet: steps[${String(n)}] adds it` : (s.row === null ? -1 : o?.rowById.get(s.row)?.insertedAt ?? -1) === n ? `it does not exist yet: steps[${String(n)}] inserts its row` : `it does not exist yet: steps[${String(n)}] adds its column`;
}
function JM(e, t) {
  let s;
  for (const n of t.changes) n.target === e && (s = `${n.kind}:${e}`);
  return s;
}
function Yh(e, t, s) {
  const n = e.get(t);
  if (!n) return;
  const o = (i, r) => s.changes.some((a) => a.kind === i && a.target === r) ? `${i}:${r ?? ""}` : void 0;
  if (n.type === "row") return o("insert", t);
  if (n.type === "column") return o("addColumn", t);
  if (n.type === "cell") return o("insert", n.containers[0]) ?? o("addColumn", n.containers[1]);
}
function gp(e) {
  return {
    initial: () => ap(e),
    lasting: (t, s, n, o) => jl(e, t, s.apply, o, n),
    moment: (t, s) => {
      const n = /* @__PURE__ */ new Map();
      for (const o of s.lasting.changes)
        o.kind === "update" && n.set(o.target, { cell: o.target, previous: o.previous ?? null, value: o.value });
      return { updates: n };
    },
    gate: (t, s) => Xh(e, t, s),
    gateReason: (t, s) => Xh(e, t, s.lasting) ? void 0 : pp(e, t),
    gateHint: (t) => {
      const s = e.createdAt(t);
      return Number.isFinite(s) && s >= 0 ? `name it from steps[${String(s)}] on` : void 0;
    },
    seeds: (t) => t.cur.lasting.changes.map((s) => ({
      id: `${s.kind}:${s.target}`,
      kind: s.kind,
      targets: [s.target],
      stepOrder: s.order,
      sceneOrder: e.index.order(s.target),
      timing: { at: "t0", duration: Zt.main }
    })),
    carries: (t, s, n) => s === "mark" ? JM(t, n.cur.lasting) : void 0
  };
}
function Wl(e, t, s, n) {
  const o = zs(s), i = typeof s == "string" ? "" : " as text";
  o.length > st.valueText.hard ? e.error(t, `The value ${n} is ${String(o.length)} characters long${i}; the limit is ${String(st.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : o.length > st.valueText.recommended && e.warn(t, `The value ${n} is ${String(o.length)} characters long${i}; up to ${String(st.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function qh(e, t, s) {
  for (const [n, o] of Object.entries(s)) Wl(e, [...t, n], o, `in ${T(n)}`);
}
function Kh(e, t, s, n, o, i) {
  s > n.hard ? e.error(t, `${String(s)} ${o}; the limit is ${String(n.hard)}.`, i) : s > n.recommended && e.warn(t, `${String(s)} ${o}; up to ${String(n.recommended)} reads best.`, i);
}
function QM(e, t, s) {
  for (const n of e.index.duplicates)
    s.error([...n.path, "id"], `The table id ${T(n.id)} is already used at ${as(n.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const n of e.columnDuplicates)
    s.error([...n.path, "id"], `The column id ${T(n.id)} is already used in this table at ${as(n.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const n of e.rowDuplicates)
    s.error([...n.path, "id"], `The row id ${T(n.id)} is already used in this table at ${as(n.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  t.tables.length > yn.tables.recommended && s.warn(["tables"], `${String(t.tables.length)} tables in one scene; up to ${String(yn.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), t.tables.forEach((n, o) => {
    const i = ["tables", o];
    ue(s, i, n), n.columns.forEach((c, h) => ue(s, [...i, "columns", h], c));
    const r = e.tables.get(n.id), a = r?.index === o ? r : void 0, l = n.columns.map((c) => c.id);
    n.rows.forEach((c, h) => {
      const u = [...i, "rows", h];
      ue(s, u, c);
      for (const [d, f] of Object.entries(c.cells)) {
        const p = [...u, "cells", d];
        if (Wl(s, p, f, `in ${T(d)}`), l.includes(d)) continue;
        const g = a?.columnById.get(d);
        g && g.addedAt >= 0 ? s.error(p, `The column ${T(d)} is added only at steps[${String(g.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : s.error(p, `No column ${T(d)} in ${T(n.id)}.`, ve(d, l) ?? `Columns of ${T(n.id)}: ${Tt(l)}.`);
      }
    }), a && t2(s, i, a);
  });
}
function t2(e, t, s) {
  const n = s.rows.some((i) => i.insertedAt >= 0), o = s.columns.some((i) => i.addedAt >= 0);
  Kh(e, [...t, "rows"], s.rows.length, yn.rows, `rows in ${T(s.id)}${n ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), Kh(e, [...t, "columns"], s.columns.length, yn.columns, `columns in ${T(s.id)}${o ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function e2(e, t) {
  return {
    error: (s, n, o) => e.error([...t, ...s], n, o),
    warn: (s, n, o) => e.warn([...t, ...s], n, o)
  };
}
function s2(e, t, s, n, o, i) {
  const r = ["steps", s];
  jl(e, n.lasting, t.apply, s, null, e2(i, r)), (t.apply ?? []).forEach((a, l) => {
    const c = [...r, "apply", l];
    a.insert && (ue(i, [...c, "insert"], a.insert), qh(i, [...c, "insert", "cells"], a.insert.cells)), a.addColumn && ue(i, [...c, "addColumn"], a.addColumn), a.cells && qh(i, [...c, "cells"], a.cells), a.fill !== void 0 && Wl(i, [...c, "fill"], a.fill, 'of "fill"');
  });
  for (const a of ["set", "mark"])
    for (const l of Object.keys(t[a] ?? {})) {
      const c = e.get(l);
      if (!c || c.type === "table" || o.lasting.exists.has(l)) continue;
      const h = e.createdAt(l);
      i.error([...r, a, l], `${T(l)} does not exist at this step: ${pp(e, l)}.`, Number.isFinite(h) ? `Name it in "${a}" from steps[${String(h)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, l] of Object.entries(t.mark ?? {})) {
    const c = e.get(a);
    if (!c || l === "removed" || !o.lasting.exists.has(a)) continue;
    const h = o.lasting.tables.get(c.table);
    c.type === "row" && c.row !== null && h?.deleted.has(c.row) && i.error([...r, "mark", a], `${T(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), c.type === "column" && c.column !== null && h?.removed.has(c.column) && i.error([...r, "mark", a], `${T(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function n2(e, t) {
  e.tables.forEach((s, n) => {
    s.columns.length === 0 && t.error(["tables", n, "columns"], "A table has at least one column in its definition.", "Give the table the columns it has before the work; a column the work adds still comes with addColumn.");
  }), e.steps.forEach((s, n) => {
    (s.apply ?? []).forEach((o, i) => {
      o.insert?.change !== void 0 && t.error(["steps", n, "apply", i, "insert", "change"], 'An inserted row takes no "change": insert gives it the mark "added".', 'Remove "change" from the row in "insert".'), o.addColumn?.change !== void 0 && t.error(["steps", n, "apply", i, "addColumn", "change"], 'An added column takes no "change": addColumn gives it the mark "added".', 'Remove "change" from the column in "addColumn".');
    });
  });
}
function o2(e, t, s) {
  const n = s.sink;
  n2(e, n);
  const o = new Ll(t);
  if (QM(o, t, n), Ht(n, ["title"], t.title, st.sceneTitle, "The title"), Ht(n, ["summary"], t.summary, st.summary, "The summary"), On(n, t.steps.length, s.inDeck), n.errors.length > 0) return;
  const i = new We(o.index, t.steps, gp(o)), r = i.refs(n);
  t.steps.forEach((a, l) => {
    r.checkCommon(l, a), s2(o, a, l, i.state(l - 1), i.state(l), n);
  });
}
function ir(e, t) {
  const s = e.lasting.tables.get(t.table)?.values;
  return s?.has(t.id) ? s.get(t.id) : void 0;
}
function rr(e, t) {
  const s = e.lasting.tables.get(t.table);
  return t.row !== null && s?.deleted.has(t.row) === !0 || t.column !== null && s?.removed.has(t.column) === !0;
}
function ar(e, t) {
  if (rr(e, t)) return "removed";
  const s = e.objects.get(t.id)?.mark ?? null;
  if (s !== null) return s;
  const [n, o] = t.containers;
  return e.objects.get(n ?? "")?.mark ?? e.objects.get(o ?? "")?.mark ?? null;
}
function Li(e) {
  return e === "removed" ? 1 : 0;
}
function i2(e, t, s, n, o, i) {
  if (!t) return 0;
  if (e) return 1;
  const r = ie(s === void 0 ? void 0 : n.byId.get(s), o);
  return i === "reduced" ? r > 0 ? 1 : 0 : Ae(r);
}
function r2(e, t, s, n, o, i) {
  const r = Math.max(0, n), a = t.state(s - 1), l = t.state(s), c = (g) => ie(g === void 0 ? void 0 : o.byId.get(g), r), h = t.objectFrames(s, r, o, i, (g) => c(Yh(e, g, l.lasting))), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = _s(r, i);
  for (const g of e.index.objects.values()) {
    if (g.type === "row" || g.type === "column") {
      const P = a.lasting.exists.has(g.id), W = l.lasting.exists.has(g.id);
      (g.type === "row" ? u : d).set(g.id, i2(P, W, Yh(e, g.id, l.lasting), o, r, i));
      continue;
    }
    if (g.type !== "cell" || !l.lasting.exists.has(g.id)) continue;
    const b = ir(l, g), m = l.moment.updates.get(g.id), x = [];
    let M = 1;
    if (m) {
      const P = c(`update:${g.id}`);
      if (m.previous) {
        const W = Mt(2 * P), N = Mt(2 * P - 1);
        M = N, i === "reduced" ? (W < 1 && x.push({ value: m.previous.value, beside: b, place: 0, opacity: 1 - W, struck: 0, leaving: !1 }), N > 0 && x.push({ value: m.previous.value, beside: b, place: 1, opacity: N, struck: 1, leaving: !1 })) : x.push({ value: m.previous.value, beside: b, place: Ae(W), opacity: 1, struck: W, leaving: !1 });
      } else
        M = P;
    }
    const w = a.moment.updates.get(g.id);
    w?.previous && p > 0 && x.unshift({ value: w.previous.value, beside: ir(a, g), place: 1, opacity: p, struck: 1, leaving: !0 });
    const v = h.get(g.id), k = rr(a, g), E = rr(l, g), S = ar(a, g), z = ar(l, g);
    let O = 1;
    if (k !== E) {
      const [P, W] = g.containers;
      O = c(l.lasting.changes.some((N) => N.kind === "delete" && N.target === P) ? `delete:${P ?? ""}` : `removeColumn:${W ?? ""}`);
    } else if (S !== z) {
      const P = h.get(g.id)?.mark, W = h.get(g.containers[0] ?? "")?.mark, N = h.get(g.containers[1] ?? "")?.mark;
      O = P && P.from !== P.to ? P.p : W && W.from !== W.to ? W.p : N && N.from !== N.to ? N.p : 1;
    }
    const R = Wt(k ? 1 : 0, E ? 1 : 0, k !== E ? O : 1);
    f.set(g.id, {
      id: g.id,
      value: b,
      valueIn: M,
      olds: x,
      struck: S === z ? Li(z) : Wt(Li(S), Li(z), O),
      own: v?.mark ?? Jt(null, null, 1),
      ownShare: 1 - R
    });
  }
  return {
    common: t.commonFrame(s, r, o, i),
    loops: i === "full" && l.pulse.length > 0,
    step: s,
    t: r,
    motion: i,
    objects: h,
    rows: u,
    columns: d,
    cells: f
  };
}
function Jh(e, t, s, n, o, i) {
  const r = t.state(s), a = t.settled(s, n, o, i), l = i ? _s(n, o) : 0, c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  for (const d of e.index.objects.values()) {
    const f = r.lasting.exists.has(d.id);
    if (d.type === "row" ? c.set(d.id, f ? 1 : 0) : d.type === "column" && h.set(d.id, f ? 1 : 0), d.type !== "cell" || !f) continue;
    const p = r.moment.updates.get(d.id), g = r.objects.get(d.id)?.mark ?? null, b = rr(r, d);
    u.set(d.id, {
      id: d.id,
      value: ir(r, d),
      valueIn: 1,
      olds: p?.previous && l > 0 ? [{ value: p.previous.value, beside: ir(r, d), place: 1, opacity: l, struck: 1, leaving: !0 }] : [],
      struck: Li(ar(r, d)),
      own: Jt(g, g, 1),
      ownShare: b ? 0 : 1
    });
  }
  return { common: a.common, step: s, t: 0, motion: o, objects: a.objects, rows: c, columns: h, cells: u };
}
function mp(e, t) {
  return e.rows.filter((s) => t.lasting.exists.has(s.global));
}
function bp(e, t) {
  return e.columns.filter((s) => t.lasting.exists.has(s.global));
}
function a2(e, t, s) {
  return mp(e, t).findIndex((n) => n.id === s) + 1;
}
function l2(e, t, s) {
  const n = e.get(t);
  if (!n) return t;
  const o = s.objects.get(t)?.label ?? null;
  if (n.type === "table" || n.type === "column") return o ?? t;
  const i = e.tables.get(n.table), r = s.objects.get(n.table)?.label ?? n.table;
  if (!i || n.row === null) return t;
  const a = `${r} row ${String(a2(i, s, n.row))}`;
  if (n.type === "row") return a;
  const l = s.objects.get(`${n.table}.${n.column ?? ""}`)?.label ?? n.column ?? "";
  return `${a}, ${l}`;
}
function Zl(e, t) {
  const s = e.tables.get(t.table), n = t.type === "table" ? s?.def : t.type === "column" ? s?.columnById.get(t.column ?? "")?.def : t.type === "row" ? s?.rowById.get(t.row ?? "")?.def : void 0, o = {};
  return n?.note !== void 0 && (o.note = n.note), n?.ref !== void 0 && (o.ref = n.ref), n?.data !== void 0 && (o.data = n.data), o;
}
function vp(e, t, s) {
  const n = e.lasting.tables.get(t)?.values;
  return n?.has(s) ? { value: n.get(s) } : null;
}
function c2(e, t, s, n) {
  const o = e.tables.get(t.id);
  if (!o) return;
  const i = bp(o, n), r = mp(o, n), a = n.lasting.tables.get(o.id), l = [
    ...i.filter((d) => s.drawn.has(d.global)).map((d) => ({ role: "contains", id: d.global, label: s.label(d.global) })),
    ...r.filter((d) => s.drawn.has(d.global)).map((d) => ({ role: "contains", id: d.global, label: s.label(d.global) }))
  ], c = [`It has ${hn(i.length, "column")} and ${hn(r.length, "row")} at this step.`];
  i.length > 0 && c.push(`Columns: ${i.map((d) => s.label(d.global)).join(", ")}.`);
  const h = r.filter((d) => a?.deleted.has(d.id)).length, u = i.filter((d) => a?.removed.has(d.id)).length;
  return h > 0 && c.push(`${hn(h, "row")} of them ${h === 1 ? "is" : "are"} deleted and still drawn, marked as removed.`), u > 0 && c.push(`${hn(u, "column")} of them ${u === 1 ? "is" : "are"} removed and still drawn, marked as removed.`), { type: "table", noun: "Table", ...Zl(e, t), told: ["contains"], relations: l, sentences: c };
}
function h2(e, t, s) {
  const n = t.table;
  return {
    type: "column",
    noun: "Column",
    ...Zl(e, t),
    where: [`in table ${T(s.label(n))}`],
    told: ["column-of"],
    relations: s.drawn.has(n) ? [{ role: "column-of", id: n, label: s.label(n) }] : []
  };
}
function u2(e, t, s, n) {
  const o = e.tables.get(t.table);
  if (!o || t.row === null) return;
  const i = {}, r = [];
  for (const l of bp(o, n)) {
    const c = vp(n, o.id, Gs(o.id, t.row, l.id));
    c && (i[l.id] = c.value, r.push(`${s.label(l.global)} = ${zs(c.value)}`));
  }
  const a = r.length > 0 ? [`Cells: ${r.join("; ")}.`] : ["All its cells are empty."];
  return {
    type: "row",
    noun: "Row",
    ...Zl(e, t),
    extra: { cells: i },
    where: [`in table ${T(s.label(t.table))}`],
    told: ["row-of"],
    relations: s.drawn.has(t.table) ? [{ role: "row-of", id: t.table, label: s.label(t.table) }] : [],
    sentences: a
  };
}
function d2(e, t, s) {
  const [n, o] = e.containers;
  if (n === void 0 || o === void 0) return;
  const i = vp(s, e.table, e.id), r = s.moment.updates.get(e.id), a = {};
  i && (a.value = i.value);
  const l = [i ? `Value: ${zs(i.value)}.` : "It is empty: the row has no value in this column."];
  r?.previous ? (a.previous = r.previous.value, l.push(`Updated at this step from ${zs(r.previous.value)}; the old value is drawn struck through next to the new one.`)) : r && l.push("It got its first value at this step.");
  const c = [];
  return t.drawn.has(n) && c.push({ role: "cell-of", id: n, label: t.label(n) }), t.drawn.has(o) && c.push({ role: "cell-of", id: o, label: t.label(o) }), {
    type: "cell",
    noun: "Cell",
    extra: a,
    where: [`in row ${T(t.label(n))} and column ${T(t.label(o))} of table ${T(t.label(e.table))}`],
    told: ["cell-of"],
    mark: ar(s, e),
    relations: c,
    sentences: l
  };
}
function f2(e, t) {
  const s = [];
  for (const n of e.tables.values())
    if (t.has(n.id)) {
      s.push(n.id);
      for (const o of n.columns) t.has(o.global) && s.push(o.global);
      for (const o of n.rows) t.has(o.global) && s.push(o.global);
    }
  return s;
}
function p2(e) {
  const t = e.model;
  return {
    state: (s) => e.state(s),
    order: (s) => f2(t, s),
    label: (s, n) => l2(t, s, n),
    facts: (s, n) => {
      const o = t.get(s), i = n.state;
      switch (o?.type) {
        case "table":
          return c2(t, o, n, i);
        case "column":
          return h2(t, o, n);
        case "row":
          return u2(t, o, n, i);
        case "cell":
          return d2(o, n, i);
        default:
          return;
      }
    }
  };
}
const Ns = { inset: 2, radius: 4, glyphScale: 0.7, giveWay: 4 }, g2 = 6, Ur = xt.textAnchorRoom, yi = 8;
function $r(e, t) {
  return new we(e, t, Ye, (s, n) => ({ element: qe(s, n), dots: [] }));
}
function lr(e) {
  return e > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(e * 100)}%, var(--rv-text))` : null;
}
function Mr(e, t) {
  return t ? `${e} rv-m-${t}` : e;
}
class Qh {
  constructor(t, s, n) {
    this.env = n, this.root = y(t, "g", {}, s), this.text = y(t, "text", { class: "rv-table-value rv-mono" }, this.root), this.strike = y(t, "line", { class: "rv-strike" }, this.root);
  }
  env;
  root;
  text;
  strike;
  value = void 0;
  shown = "";
  width = 0;
  draw(t, s, n, o, i, r) {
    if (t === void 0 || i <= 0) {
      L(this.root, 0);
      return;
    }
    (!Object.is(t, this.value) || this.shown === "") && (this.value = t, this.shown = zs(t), this.text.textContent = this.shown, C(this.text, "class", t === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, nr(t))), C(this.text, "x", s), C(this.text, "y", n + Te(nr(t).size)), C(this.text, "text-anchor", o), C(this.text, "style", t === null || lr(r) === null ? null : `fill: ${lr(r) ?? ""}`);
    const a = o === "start" ? s : s - this.width;
    C(this.strike, "x1", a - 1), C(this.strike, "x2", a + this.width + 1), C(this.strike, "y1", n + 0.5), C(this.strike, "y2", n + 0.5), L(this.strike, this.width > 0 ? r : 0), L(this.root, i);
  }
}
class m2 {
  constructor(t, s, n, o, i, r, a) {
    this.doc = t, this.id = o, this.rect = i, this.align = r, this.env = a, this.root = y(t, "g", { class: "rv-table-cell", "data-id": o }, s), this.ringRoot = y(t, "g", {}, n), this.rings = new ye(t, this.ringRoot);
    const l = mt(i, -2), c = At(l.x, l.y, l.width, l.height, Ns.radius);
    this.outlines = [0, 1].map(() => ({ el: y(t, "path", { class: "rv-table-cellmark", d: c }, this.root), mark: void 0 })), this.oldLayer = y(t, "g", {}, this.root), this.value = new Qh(t, this.root, a), this.glyph = $r(t, this.root);
  }
  doc;
  id;
  rect;
  align;
  env;
  root;
  ringRoot;
  rings;
  outlines;
  value;
  olds = [];
  oldLayer;
  glyph;
  alignedX() {
    return this.align === "right" ? this.rect.x + this.rect.width - nt.padX : this.rect.x + nt.padX;
  }
  sideX(t) {
    const s = t > 0 ? t + nt.oldGap : 0;
    return this.align === "right" ? this.alignedX() - s : this.alignedX() + s;
  }
  shown = 0;
  covers() {
    return [this.glyph.cover(It.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, s) {
    const n = t && s ? t.visible * Xt(t) : 0;
    if (this.shown = n, L(this.root, n), L(this.ringRoot, n), !t || !s || n <= 0) return;
    const o = this.align === "right" ? "end" : "start", i = this.rect.y + this.rect.height / 2, r = this.alignedX();
    this.value.draw(s.value, r, i, o, s.valueIn, s.struck);
    const a = (d) => d === void 0 ? 0 : Ao(d, this.env.measure), l = (d, f) => o === "end" ? [d - f, d] : [d, d + f], c = s.olds.map((d) => ({ piece: d, at: Wt(r, this.sideX(a(d.beside)), d.place), width: or(d.value, this.env.measure) })), h = [
      { extent: l(r, s.value === void 0 ? 0 : or(s.value, this.env.measure)), opacity: s.valueIn },
      ...c.filter((d) => !d.piece.leaving).map((d) => ({ extent: l(d.at, d.width), opacity: d.piece.opacity }))
    ];
    for (; this.olds.length < c.length; ) this.olds.push(new Qh(this.doc, this.oldLayer, this.env));
    this.olds.forEach((d, f) => {
      const p = c[f];
      if (!p) {
        d.draw(void 0, 0, 0, o, 0, 0);
        return;
      }
      let g = p.piece.opacity;
      if (p.piece.leaving) {
        const b = l(p.at, p.width);
        for (const m of h) {
          if (m.opacity <= 0 || m.extent[1] <= m.extent[0]) continue;
          const x = Math.max(b[0] - m.extent[1], m.extent[0] - b[1], 0);
          g *= Math.max(0, 1 - Ns.giveWay * m.opacity * (1 - Math.min(1, x / nt.oldGap)));
        }
      }
      d.draw(p.piece.value, p.at, i, o, g, Math.max(p.piece.struck, s.struck));
    }), vt(s.own).forEach(([d, f], p) => {
      const g = this.outlines[p];
      g && (g.mark !== d && (g.mark = d, C(g.el, "class", Mr("rv-table-cellmark", d))), L(g.el, d === null ? 0 : f * s.ownShare));
    }), this.glyph.draw(s.own, { x: this.rect.x + Ns.inset, y: this.rect.y + this.rect.height - Ns.inset, scale: Ns.glyphScale }, 0), L(this.glyph.group, s.ownShare);
    const u = mt(this.rect, -2);
    this.rings.draw(t.pulses, (d) => ({ d: At(u.x - d, u.y - d, u.width + 2 * d, u.height + 2 * d, Ns.radius + d) }));
  }
}
class b2 {
  constructor(t, s, n, o, i, r) {
    this.id = o, this.table = i, this.box = r, this.root = y(t, "g", { class: "rv-table-row", "data-id": o }, s), this.ringRoot = y(t, "g", {}, n), this.rings = new ye(t, this.ringRoot);
    const a = i.x + nt.gutter / 2, l = i.y + r.y;
    this.bars = [0, 1].map(() => ({ el: y(t, "line", { class: "rv-table-bar", x1: a, x2: a, y1: l + 1, y2: l + nt.row - 1 }, this.root), mark: void 0 })), this.glyph = $r(t, this.root);
  }
  id;
  table;
  box;
  root;
  ringRoot;
  rings;
  bars;
  glyph;
  rect(t) {
    return { x: this.table.x, y: this.table.y + this.box.y, width: t, height: nt.row };
  }
  shown = 0;
  covers() {
    return [this.glyph.cover(It.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, s) {
    const n = t ? t.visible * Xt(t) : 0;
    if (this.shown = n, L(this.root, n), L(this.ringRoot, n), !t || n <= 0) return;
    vt(t.mark).forEach(([i, r], a) => {
      const l = this.bars[a];
      l && (l.mark !== i && (l.mark = i, C(l.el, "class", Mr("rv-table-bar", i))), L(l.el, i === null ? 0 : r));
    }), this.glyph.draw(t.mark, { x: this.table.x + nt.gutter / 2, y: this.table.y + this.box.y + nt.row / 2, scale: 1 }, 0);
    const o = this.rect(s);
    this.rings.draw(t.pulses, (i) => ({ d: At(o.x - i, o.y - i, o.width + 2 * i, o.height + 2 * i, 4 + i) }));
  }
}
class v2 {
  constructor(t, s, n, o, i, r, a) {
    this.id = o, this.table = i, this.box = r, this.root = y(t, "g", { class: "rv-table-column", "data-id": o }, s), this.ringRoot = y(t, "g", {}, n), this.rings = new ye(t, this.ringRoot);
    const l = i.y + nt.title + nt.barTop, c = i.x + r.x + 4, h = i.x + r.x + r.width - 4;
    this.bars = [0, 1].map(() => ({ el: y(t, "line", { class: "rv-table-bar", x1: c, x2: h, y1: l, y2: l }, this.root), mark: void 0 })), this.glyph = $r(t, this.root), this.labels = [0, 1].map(() => new Gt(t, this.root, "rv-table-col", Rt.column, a.measure)), this.subs = [0, 1].map(() => new Gt(t, this.root, "rv-table-sub rv-mono", Rt.sub, a.measure));
  }
  id;
  table;
  box;
  root;
  ringRoot;
  rings;
  bars;
  glyph;
  labels;
  subs;
  labelWidth = 0;
  subWidth = 0;
  glyphAt(t) {
    const s = t + nt.markGap + nt.markSize / 2;
    return { x: this.box.align === "right" ? this.textX() - s : this.textX() + s, y: this.table.y + this.table.labelY + Rt.column.line / 2 };
  }
  textX() {
    return this.box.align === "right" ? this.table.x + this.box.x + this.box.width - nt.padX : this.table.x + this.box.x + nt.padX;
  }
  rect(t) {
    return { x: this.table.x + this.box.x, y: this.table.y + nt.title, width: this.box.width, height: t - (this.table.y + nt.title) };
  }
  shown = 0;
  covers() {
    return [this.glyph.cover(It.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, s) {
    const n = t ? t.visible * Xt(t) : 0;
    if (this.shown = n, L(this.root, n), L(this.ringRoot, n), !t || n <= 0) return;
    const o = this.box.align === "right" ? "end" : "start", i = Ot(t.mark, "removed");
    vt(t.label).forEach(([a, l], c) => {
      const h = this.labels[c];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: o, width: 1e5, line: Rt.column.line }), h.opacity(l), h.strike(i), h.fill(lr(i)), c === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    }), vt(t.sublabel).forEach(([a, l], c) => {
      const h = this.subs[c];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: o, width: 1e5, line: Rt.sub.line }), h.opacity(l), c === 1 && (this.subWidth = Math.max(0, ...h.lineWidths())));
    }), vt(t.mark).forEach(([a, l], c) => {
      const h = this.bars[c];
      h && (h.mark !== a && (h.mark = a, C(h.el, "class", Mr("rv-table-bar", a))), L(h.el, a === null ? 0 : l));
    }), this.glyph.draw(t.mark, { ...this.glyphAt(this.labelWidth), scale: nt.markScale }, 0);
    const r = this.rect(s);
    this.rings.draw(t.pulses, (a) => ({ d: At(r.x - a, r.y - a, r.width + 2 * a, r.height + 2 * a, 4 + a) }));
  }
}
class w2 {
  constructor(t, s, n, o, i) {
    this.id = n, this.box = o, this.back = y(t, "g", { class: "rv-table-frame", "data-id": n }, s), this.rings = new ye(t, y(t, "g", {}, this.back)), this.fill = y(t, "path", { class: "rv-table-fill" }, this.back), this.titleBar = y(t, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = y(t, "line", { class: "rv-table-rule" }, this.back), this.headRule = y(t, "line", { class: "rv-table-headrule" }, this.back), this.rules = o.rows.slice(1).map(() => y(t, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = y(t, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: y(t, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new Gt(t, this.front, "rv-table-title", Rt.title, i.measure)), this.glyph = $r(t, this.front), this.badge = new es(t, this.front, i);
  }
  id;
  box;
  back;
  front;
  rings;
  fill;
  titleBar;
  titleRule;
  headRule;
  rules;
  outlines;
  labels;
  glyph;
  badge;
  titleWidth = 0;
  rect(t, s) {
    return { x: this.box.x, y: this.box.y, width: t, height: s };
  }
  titleRect() {
    return { x: this.box.x + nt.titlePadX, y: this.box.y, width: Math.max(1, this.titleWidth), height: nt.title };
  }
  shown = 0;
  covers() {
    return [this.glyph.cover(It.mark, 0, 0, this.shown), this.badge.cover(0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, s, n, o) {
    const i = t ? t.visible * Xt(t) : 0;
    if (this.shown = i, L(this.back, i), L(this.front, i), !t || i <= 0) return;
    const { x: r, y: a } = this.box, l = nt.radius, c = At(r, a, s, n, l);
    C(this.fill, "d", c);
    const h = nt.title;
    C(this.titleBar, "d", `M${$(r + l)} ${$(a)}H${$(r + s - l)}A${l} ${l} 0 0 1 ${$(r + s)} ${$(a + l)}V${$(a + h)}H${$(r)}V${$(a + l)}A${l} ${l} 0 0 1 ${$(r + l)} ${$(a)}Z`);
    for (const [d, f] of [[this.titleRule, a + h], [this.headRule, a + this.box.rowsTop]])
      C(d, "x1", r), C(d, "x2", r + s), C(d, "y1", f), C(d, "y2", f);
    this.rules.forEach((d, f) => {
      const p = this.box.rows[f + 1];
      p && (C(d, "x1", r + 1), C(d, "x2", r + s - 1), C(d, "y1", a + p.y), C(d, "y2", a + p.y), L(d, o[f + 1] ?? 0));
    }), vt(t.mark).forEach(([d, f], p) => {
      const g = this.outlines[p];
      g && (g.mark !== d && (g.mark = d, C(g.el, "class", Mr("rv-outline", d))), C(g.el, "d", c), L(g.el, f));
    });
    const u = Ot(t.mark, "removed");
    vt(t.label).forEach(([d, f], p) => {
      const g = this.labels[p];
      g && (g.set(d, { x: r + nt.titlePadX, y: a + (h - Rt.title.line) / 2, anchor: "start", width: 1e5, line: Rt.title.line }), g.opacity(f), g.strike(u), g.fill(lr(u)), p === 1 && (this.titleWidth = Math.max(0, ...g.lineWidths())));
    }), this.glyph.draw(t.mark, { x: r + nt.titlePadX + this.titleWidth + nt.markGap + nt.markSize / 2, y: a + h / 2, scale: nt.markScale }, 0), this.badge.draw(t.badge, { x: r + s - nt.badgeInset, y: a + h / 2, scale: 1, align: "end" }), this.rings.draw(t.pulses, (d) => ({ d: At(r - d, a - d, s + 2 * d, n + 2 * d, l + d) }));
  }
}
function Vr(e, t, s) {
  let n = nt.gutter;
  for (const r of e.columns) n += r.width * s(r.global);
  n += nt.right;
  const o = e.rows.map((r) => t(r.global)), i = e.rowsTop + o.reduce((r, a) => r + a * nt.row, 0) + nt.bottom;
  return { width: Math.max(e.titleNeed, n), height: i, shares: o };
}
class y2 {
  constructor(t, s) {
    this.engine = t, this.env = s;
    const n = s.document;
    this.model = t.model, this.sizes = new LM(t.model, t.states.map((i) => i.lasting), s.measure), this.layout = this.sizes.layout(Vh(s.aspect)), this.element = y(n, "g", { class: "rv-scene rv-table-scene" });
    const o = y(n, "defs", {}, this.element);
    this.world = y(n, "g", { class: "rv-world" }, this.element), this.content = y(n, "g", { class: "rv-content" }, this.world);
    for (const [i, r] of this.layout.tables) {
      if (!this.model.tables.get(i)) continue;
      const l = new w2(n, this.content, i, r, s), c = `${s.idPrefix}-table-${String(this.parts.size)}`, h = y(n, "clipPath", { id: c }, o), u = y(n, "path", {}, h), d = y(n, "g", { "clip-path": `url(#${c})` }, this.content), f = y(n, "g", {}, d), p = y(n, "g", {}, d), g = y(n, "g", {}, d), b = y(n, "g", {}, this.content);
      this.content.appendChild(l.front);
      const m = [];
      for (const x of r.rows)
        for (const M of r.columns)
          m.push(new m2(n, f, b, `${x.global}.${M.id}`, { x: r.x + M.x, y: r.y + x.y, width: M.width, height: nt.row }, M.align, s));
      this.parts.set(i, {
        box: r,
        frame: l,
        clip: u,
        columns: r.columns.map((x) => new v2(n, g, b, x.global, r, x, s)),
        rows: r.rows.map((x) => new b2(n, p, b, x.global, r, x)),
        cells: m
      });
    }
  }
  engine;
  env;
  element;
  world;
  content;
  layout;
  model;
  sizes;
  parts = /* @__PURE__ */ new Map();
  obstacleCache = /* @__PURE__ */ new Map();
  fits(t) {
    return this.sizes.choose(Vh(t)).key === this.layout.key;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  fullRect(t) {
    return { x: t.x, y: t.y, width: t.width, height: t.height };
  }
  partRect(t) {
    const s = this.model.get(t);
    if (!s) return;
    const n = this.parts.get(s.table);
    if (!n) return;
    const o = n.box, i = s.column === null ? void 0 : o.columns.find((a) => a.id === s.column), r = s.row === null ? void 0 : o.rows.find((a) => a.id === s.row);
    switch (s.type) {
      case "table":
        return this.fullRect(o);
      case "column":
        return i ? { x: o.x + i.x, y: o.y + nt.title, width: i.width, height: o.height - nt.title } : void 0;
      case "row":
        return r ? { x: o.x, y: o.y + r.y, width: o.width, height: nt.row } : void 0;
      case "cell":
        return i && r ? { x: o.x + i.x, y: o.y + r.y, width: i.width, height: nt.row } : void 0;
    }
  }
  bounds(t, s) {
    if (t.kind !== "ids") return { rect: this.layout.all, scale: 1 };
    const n = t.ids.map((o) => this.partRect(o)).filter((o) => o !== void 0);
    return n.length === 0 ? this.bounds({ kind: "all" }, s) : { rect: mt(ce(n), g2), scale: 1 };
  }
  extentAt(t, s) {
    const n = (o) => s.lasting.exists.has(o) ? 1 : 0;
    return Vr(t, n, n);
  }
  titleWidthOf(t, s) {
    const n = s.objects.get(t)?.label ?? this.model.get(t)?.label ?? "";
    return this.env.measure.width(n, Rt.title);
  }
  columnLabelRect(t, s, n, o) {
    const i = n.objects.get(t.id), r = o ? i?.sublabel ?? null : i?.label ?? null;
    if (r === null) return null;
    const a = this.env.measure.width(r, o ? Rt.sub : Rt.column);
    return { x: t.box.align === "right" ? t.textX() - a : t.textX(), y: s.y + (o ? s.subY : s.labelY), width: a, height: o ? Rt.sub.line : Rt.column.line };
  }
  anchor(t, s) {
    const n = this.model.get(t);
    if (!n) return;
    const o = this.parts.get(n.table);
    if (!o) return;
    const i = this.state(s.step);
    if (n.type === "table") return { x: o.box.x + nt.titlePadX - Ur, y: o.box.y + 4, width: Math.max(1, this.titleWidthOf(t, i)) + 2 * Ur, height: nt.title - 8 };
    if (n.type === "column") {
      const r = o.columns.find((l) => l.id === t), a = r ? this.columnLabelRect(r, o.box, i, !1) : null;
      return a ? mt(a, Ur) : this.partRect(t);
    }
    if (n.type === "row") {
      const r = o.box.rows.find((a) => a.global === t);
      return r ? { x: o.box.x, y: o.box.y + r.y, width: this.extentAt(o.box, i).width, height: nt.row } : void 0;
    }
    return this.partRect(t);
  }
  obstacles(t) {
    const s = this.obstacleCache.get(t);
    if (s) return s;
    const n = this.state(t), o = [], i = [], r = (l, c) => o.push({ x: l - yi, y: c - yi, width: 2 * yi, height: 2 * yi });
    for (const [l, c] of this.parts) {
      if (!n.drawn.has(l)) continue;
      const h = c.box, u = this.extentAt(h, n), d = n.objects.get(l), f = this.titleWidthOf(l, n);
      if (o.push({ x: h.x + nt.titlePadX - 2, y: h.y + 6, width: f + 4, height: nt.title - 12 }), d?.mark && r(h.x + nt.titlePadX + f + nt.markGap + nt.markSize / 2, h.y + nt.title / 2), d?.badge) {
        const M = qt(d.badge, this.env.measure);
        o.push({ x: h.x + u.width - nt.badgeInset + 8 - M, y: h.y + nt.title / 2 - 10, width: M, height: 20 });
      }
      const p = h.x, g = h.y, b = p + u.width, m = g + u.height;
      i.push([
        { x: p, y: g },
        { x: b, y: g },
        { x: b, y: m },
        { x: p, y: m },
        { x: p, y: g }
      ]);
      const x = [g + nt.title, g + h.rowsTop, ...h.rows.filter((M) => n.lasting.exists.has(M.global)).map((M) => g + M.y + nt.row)];
      for (const M of x) M < m && i.push([{ x: p, y: M }, { x: b, y: M }]);
      for (const M of h.columns) n.lasting.exists.has(M.global) && i.push([{ x: p + M.x + M.width, y: g + nt.title }, { x: p + M.x + M.width, y: m }]);
      for (const M of c.columns) {
        if (!n.drawn.has(M.id)) continue;
        for (const v of [!1, !0]) {
          const k = this.columnLabelRect(M, h, n, v);
          k && o.push(mt(k, 2));
        }
        const w = this.columnLabelRect(M, h, n, !1);
        if (n.objects.get(M.id)?.mark) {
          const v = M.glyphAt(w?.width ?? 0);
          r(v.x, v.y);
        }
      }
      for (const M of c.rows)
        n.drawn.has(M.id) && n.objects.get(M.id)?.mark && r(h.x + nt.gutter / 2, h.y + M.box.y + nt.row / 2);
      for (const M of c.cells) {
        if (!n.drawn.has(M.id)) continue;
        const w = n.lasting.tables.get(l)?.values, v = w?.has(M.id) ? w.get(M.id) : void 0, k = v === void 0 ? 0 : Ao(v, this.env.measure), E = n.moment.updates.get(M.id), S = E?.previous ? or(E.previous.value, this.env.measure) : 0, z = k + (S > 0 ? S + (k > 0 ? nt.oldGap : 0) : 0);
        if (z > 0) {
          const O = M.align === "right" ? M.alignedX() - z : M.alignedX();
          o.push({ x: O - 2, y: M.rect.y + M.rect.height / 2 - Rt.value.line / 2, width: z + 4, height: Rt.value.line });
        }
        n.objects.get(M.id)?.mark && r(M.rect.x + Ns.inset, M.rect.y + M.rect.height - Ns.inset);
      }
    }
    const a = { rects: o, lines: i };
    return this.obstacleCache.set(t, a), a;
  }
  draw(t, s) {
    for (const [n, o] of this.parts) {
      const i = o.box, r = Vr(i, (l) => t.rows.get(l) ?? 0, (l) => t.columns.get(l) ?? 0);
      o.frame.draw(t.objects.get(n), r.width, r.height, r.shares), C(o.clip, "d", At(i.x, i.y, r.width, r.height, nt.radius));
      const a = i.y + r.height - nt.bottom;
      for (const l of o.columns) l.draw(t.objects.get(l.id), a);
      for (const l of o.rows) l.draw(t.objects.get(l.id), r.width);
      for (const l of o.cells) l.draw(t.objects.get(l.id), t.cells.get(l.id));
    }
  }
  covers() {
    const t = [];
    for (const s of this.parts.values()) {
      t.push(...s.frame.covers());
      for (const n of [...s.columns, ...s.rows, ...s.cells]) t.push(...n.covers());
    }
    return t;
  }
  shapes(t) {
    const s = this.state(t.step), n = t.frame, o = [];
    for (const [i, r] of this.parts) {
      if (!s.drawn.has(i)) continue;
      const a = r.box, l = n ? Vr(a, (u) => n.rows.get(u) ?? 0, (u) => n.columns.get(u) ?? 0) : this.extentAt(a, s);
      o.push({ id: i, form: "body", rect: { x: a.x, y: a.y, width: l.width, height: l.height }, radius: nt.radius });
      const c = a.y + nt.title, h = a.y + l.height - nt.bottom;
      for (const u of a.columns) s.drawn.has(u.global) && o.push({ id: u.global, form: "inset", rect: { x: a.x + u.x, y: c, width: u.width, height: Math.max(0, h - c) } });
      for (const u of a.rows) s.drawn.has(u.global) && o.push({ id: u.global, form: "inset", rect: { x: a.x, y: a.y + u.y, width: l.width, height: nt.row } });
      for (const u of a.rows)
        for (const d of a.columns) {
          const f = Gs(i, u.id, d.id);
          s.drawn.has(f) && o.push({ id: f, form: "inset", rect: { x: a.x + d.x, y: a.y + u.y, width: d.width, height: nt.row } });
        }
    }
    return o;
  }
  destroy() {
    this.element.remove();
  }
}
class x2 {
  constructor(t) {
    this.scene = t, this.model = new Ll(t), this.machine = new We(this.model.index, t.steps, gp(this.model)), this.selection = p2(this);
  }
  scene;
  model;
  machine;
  selection;
  get stepCount() {
    return this.machine.stepCount;
  }
  get kinds() {
    return this.machine.kinds;
  }
  get states() {
    return this.machine.states;
  }
  state(t) {
    return this.machine.state(t);
  }
  seeds(t) {
    return this.machine.seeds(t);
  }
  frame(t, s, n, o) {
    return t < 0 ? Jh(this.model, this.machine, -1, 0, o, !1) : r2(this.model, this.machine, t, s, n, o);
  }
  leaving(t, s, n) {
    return Jh(this.model, this.machine, t, s, n, !0);
  }
  createView(t) {
    return new y2(this, t);
  }
}
function xn(e) {
  const t = {};
  for (const [s, n] of Object.entries(e)) n !== void 0 && (t[s] = n);
  return t;
}
function k2(e) {
  return xn({ ...e, align: e.align ?? "left" });
}
function $2(e) {
  const { change: t, ...s } = e;
  return xn({ ...s, align: e.align ?? "left" });
}
function M2(e) {
  const { columns: t, rows: s, ...n } = e;
  return { ...xn({ ...n }), columns: t.map(k2), rows: s.map((o) => xn({ ...o, cells: { ...o.cells } })) };
}
function S2(e) {
  const { addColumn: t, insert: s, cells: n, ...o } = e, i = xn({ ...o });
  if (s) {
    const { change: r, ...a } = s;
    i.insert = xn({ ...a, cells: { ...a.cells } });
  }
  return n && (i.cells = { ...n }), t && (i.addColumn = $2(t)), i;
}
function O2(e) {
  const { apply: t, ...s } = e, n = xn({ ...s });
  return t && (n.apply = t.map(S2)), n;
}
function E2(e) {
  const t = {
    version: 1,
    template: "table",
    title: e.title,
    tables: e.tables.map(M2),
    steps: e.steps.map(O2)
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const _2 = `
.rv-root .rv-table-fill { fill: var(--rv-surface); }
.rv-root .rv-table-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-table-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-table-headrule { stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-table-title { fill: var(--rv-text); font-size: ${String(Rt.title.size)}px; font-weight: ${String(Rt.title.weight)}; }
.rv-root .rv-table-col { fill: var(--rv-text); font-size: ${String(Rt.column.size)}px; font-weight: ${String(Rt.column.weight)}; }
.rv-root .rv-table-sub { fill: var(--rv-text-2); font-size: ${String(Rt.sub.size)}px; font-weight: ${String(Rt.sub.weight)}; }
.rv-root .rv-table-value { fill: var(--rv-text); font-size: ${String(Rt.value.size)}px; font-weight: ${String(Rt.value.weight)}; }
.rv-root .rv-table-value.rv-table-null { fill: var(--rv-text-3); font-style: italic; }
.rv-root .rv-table-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-table-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-cellmark { fill: none; stroke: none; stroke-width: 1.7; }
.rv-root .rv-table-cellmark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-cellmark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3; }
.rv-root .rv-table-cellmark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 4 3; }
`, T2 = Sn({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: KM,
  css: _2,
  normalise: E2,
  check: (e, t, s) => {
    o2(e, t, s);
  },
  size: (e) => NM(e),
  engine: (e) => new x2(e)
}), cr = "−";
function z2(e) {
  const t = Xs(Math.abs(e)), s = t.indexOf(".");
  return s < 0 ? 0 : t.length - s - 1;
}
function R2(e, t) {
  const s = Number(Math.abs(e).toFixed(Math.min(100, t)));
  return e < 0 ? -s : s;
}
function Bt(e) {
  return e < 0 ? `${cr}${Xs(-e)}` : Xs(e);
}
function Fe(e, t) {
  return t ? `${e} ${t}` : e;
}
function mn(e) {
  return Bt(e);
}
function Ys(e) {
  let t = 0, s = 0;
  for (const o of e)
    t += o, s = Math.max(s, z2(o));
  const n = R2(t, s);
  return Object.is(n, -0) ? 0 : n;
}
function C2(e, t) {
  const s = 100 * (t - e) / Math.abs(e), n = Math.round(Math.abs(s) * (1 + 1e-12) + 1e-9);
  return s < 0 ? -n : n;
}
function wp(e, t, s) {
  if (e !== 0) {
    const o = C2(e, t);
    return o === 0 ? { text: "0 %", sign: 0 } : { text: `${o > 0 ? "+" : cr}${String(Math.abs(o))} %`, sign: o > 0 ? 1 : -1 };
  }
  const n = Ys([t, -e]);
  return n === 0 ? { text: Fe("0", s), sign: 0 } : { text: Fe(`${n > 0 ? "+" : cr}${Xs(Math.abs(n))}`, s), sign: n > 0 ? 1 : -1 };
}
function yp(e, t) {
  return !t || e.sign === 0 ? "neutral" : (t === "lower" ? e.sign < 0 : e.sign > 0) ? "improvement" : "regression";
}
function xp(e, t) {
  return t >= 0 ? e * 10 ** t : e / 10 ** -t;
}
function A2(e) {
  const t = e / 8, s = Math.floor(Math.log10(t));
  for (let n = s - 1; n <= s + 2; n++)
    for (const o of [1, 2, 5])
      if (xp(o, n) >= t * (1 - 1e-12)) return { m: o, k: n };
  return { m: 1, k: s + 2 };
}
function I2(e, t, s) {
  const n = Math.max(0, -s), o = Math.abs(e) * t, r = (s >= 0 ? o * 10 ** s : o / 10 ** -s).toFixed(Math.min(100, n));
  return e < 0 ? `${cr}${r}` : r;
}
function P2(e) {
  let t = 0, s = 0;
  for (const u of e)
    Number.isFinite(u) && (t = Math.min(t, u), s = Math.max(s, u));
  if (!(s - t > 0)) return null;
  const { m: n, k: o } = A2(s - t), i = xp(n, o), r = Math.floor(t / i + 1e-9), a = Math.ceil(s / i - 1e-9), l = [];
  for (let u = r; u <= a; u++) l.push({ index: u, value: o >= 0 ? u * n * 10 ** o : u * n / 10 ** -o, text: I2(u, n, o) });
  const c = l[0], h = l[l.length - 1];
  return { lo: c.value, hi: h.value, m: n, k: o, step: i, ticks: l };
}
const Wa = "value";
function Ds(e) {
  return `${Wa}:${e}`;
}
function Ct(e, t) {
  return e.numbers.get(t) ?? null;
}
function kp(e, t, s) {
  if (!s) return t;
  const n = new Map(t.numbers);
  for (const [o, i] of Object.entries(s))
    !e.valueOf.has(o) && !e.tileOf.has(o) || n.set(o, i === null ? e.definedNumber(o) : i);
  return { numbers: n };
}
function L2(e, t, s) {
  const n = [];
  for (const o of e.valuesOfCategory(t)) {
    const i = Ct(s.lasting, o.id);
    s.drawn.has(o.id) && i !== null && n.push(i);
  }
  return n;
}
function tu(e, t, s) {
  const n = L2(e, t, s);
  return n.length > 0 ? Ys(n) : null;
}
function Gl(e) {
  return {
    kinds: [Wa],
    initial: () => ({ numbers: e.initialNumbers() }),
    lasting: (t, s) => kp(e, t, s.values),
    moment: (t, s) => {
      const n = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map(), i = s.previous;
      if (!i) return { changed: n, sums: o };
      for (const r of [...e.tileOf.keys(), ...e.valueOf.keys()]) {
        if (!i.drawn.has(r) || !s.drawn.has(r)) continue;
        const a = Ct(i.lasting, r), l = Ct(s.lasting, r);
        a !== null && l !== null && a !== l && n.set(r, { previous: a, current: l });
      }
      if (e.stacked)
        for (const r of e.categories) {
          if (!e.valuesOfCategory(r.id).some((c) => n.has(c.id))) continue;
          const a = tu(e, r.id, i), l = tu(e, r.id, { drawn: s.drawn, lasting: s.lasting });
          a !== null && l !== null && a !== l && o.set(r.id, { previous: a, current: l });
        }
      return { changed: n, sums: o };
    },
    gate: (t, s) => !e.valueOf.has(t) || Ct(s, t) !== null,
    gateReason: (t, s) => e.valueOf.has(t) && Ct(s.lasting, t) === null ? "it has no number at this step" : void 0,
    gateHint: (t) => e.valueOf.has(t) ? 'give it a number with "values"' : void 0,
    seeds: (t, s) => Object.keys(s.values ?? {}).filter((n) => e.valueOf.has(n) || e.tileOf.has(n)).map((n, o) => ({ id: Ds(n), kind: Wa, targets: [n], stepOrder: o, sceneOrder: e.index.order(n), timing: { at: "t0", duration: Zt.main } }))
  };
}
function Go(e, t, s) {
  const n = e.valueOf.get(s);
  return n && (t.objects.get(n.series)?.mark === "removed" || t.objects.get(n.category)?.mark === "removed") ? "removed" : t.objects.get(s)?.mark ?? null;
}
function qs(e, t, s, n) {
  const o = wp(e, t, s);
  return { text: o.text, sign: o.sign, verdict: yp(o, n) };
}
function j2(e, t) {
  return e === t || e !== null && t !== null && e.text === t.text && e.verdict === t.verdict;
}
function $p(e, t, s) {
  return j2(e, t) ? { from: t, to: t, p: 1 } : { from: e, to: t, p: s };
}
function Dl(e, t) {
  return t === null ? 1 : ie(e.timeline.byId.get(t), e.t);
}
function Mp(e, t) {
  const s = e.model.valueOf.get(t);
  if (!s) return e.timeline.byId.has(Ds(t)) ? Ds(t) : null;
  const n = e.prev.drawn.has(t), o = e.cur.drawn.has(t);
  if (n !== o)
    for (const r of [s.series, s.category]) {
      if (e.prev.drawn.has(r) === e.cur.drawn.has(r)) continue;
      const a = kr(e.carrier, r);
      if (a.kind !== "own") return null;
      const l = `${e.cur.drawn.has(r) ? "appear" : "disappear"}:${a.id}`;
      return e.timeline.byId.has(l) ? l : null;
    }
  const i = Ds(t);
  return e.timeline.byId.has(i) ? i : null;
}
function Sp(e, t) {
  const s = e.timeline.byId.get(t);
  if (!s) return 1;
  const n = Math.min(Zt.leave, s.duration);
  return n <= 0 ? e.t >= s.start ? 1 : 0 : Mt((e.t - s.start) / n);
}
function N2(e, t) {
  return e.motion === "full" ? Ae(t) : t;
}
function Op(e, t, s) {
  const n = Go(e.model, e.prev, t), o = Go(e.model, e.cur, t);
  if (n === o) return Jt(n, o, 1);
  const i = s.get(t)?.mark;
  if (i && i.from !== i.to) return { from: n, to: o, p: i.p };
  const r = e.model.valueOf.get(t);
  for (const a of r ? [r.series, r.category] : []) {
    const l = s.get(a)?.mark;
    if (l && l.from !== l.to && (l.from === "removed" || l.to === "removed")) return { from: n, to: o, p: l.p };
  }
  return { from: n, to: o, p: 1 };
}
function W2(e, t, s) {
  const n = e.model.valueOf.get(s);
  if (!n || !t || e.model.kind !== "line") return [];
  const o = e.model.categories.findIndex((r) => r.id === n.category), i = [];
  for (const r of [o - 1, o + 1]) {
    const a = e.model.categories[r];
    if (!a) continue;
    const l = `${n.series}.${a.id}`, c = Ct(t.lasting, l);
    t.drawn.has(l) && c !== null && i.push({ category: a.id, at: c });
  }
  return i;
}
function eu(e, t, s, n, o, i) {
  const r = s.changed.get(t);
  return !r || n <= 0 ? { struck: [], ghosts: [] } : {
    struck: [{ text: Bt(r.previous), opacity: n, leaving: o }],
    ghosts: e.model.valueOf.has(t) ? [{ at: r.previous, opacity: n, leaving: o, neighbours: W2(e, i, t) }] : []
  };
}
function Ep(e, t) {
  const s = eu(e, t, e.prev.moment, e.leave, !0, e.before), n = e.cur.moment.changed.has(t) ? Sp(e, Ds(t)) : 0, o = eu(e, t, e.cur.moment, n, !1, e.prev), i = e.prev.moment.changed.has(t) ? e.leave : 0;
  return { struck: [...s.struck, ...o.struck], ghosts: [...s.ghosts, ...o.ghosts], fade: n, leave: i };
}
function hr(e, t) {
  const s = e.prev.drawn.has(t) ? Ct(e.prev.lasting, t) : null, n = e.cur.drawn.has(t) ? Ct(e.cur.lasting, t) : null, o = s === n ? 1 : Dl(e, Mp(e, t));
  return { from: s, to: n, p: o, u: N2(e, o) };
}
function Z2(e) {
  return Jt(e.from === null ? null : Bt(e.from), e.to === null ? null : Bt(e.to), e.p);
}
function G2(e, t, s) {
  const n = hr(e, t), o = Ep(e, t), i = { id: t, struck: o.struck, ghosts: o.ghosts, mark: Op(e, t, s), text: Z2(n) }, r = s.get(t)?.visible ?? 0, a = e.model.kind === "line", l = a ? Math.max(o.fade, o.leave) : r;
  if (n.from === null && n.to === null) return { ...i, now: null, nowOpacity: 0, then: null, thenOpacity: 0, textOpacity: 0 };
  if (a) {
    if (n.from !== null && n.to !== null) {
      if (e.motion === "reduced" && n.from !== n.to && n.p < 1)
        return { ...i, now: { start: n.to, end: n.to }, nowOpacity: n.p, then: { start: n.from, end: n.from }, thenOpacity: 1 - n.p, textOpacity: l };
      const d = Wt(n.from, n.to, n.u);
      return { ...i, now: { start: d, end: d }, nowOpacity: 1, then: null, thenOpacity: 0, textOpacity: l };
    }
    const u = n.to ?? n.from;
    return { ...i, now: { start: u, end: u }, nowOpacity: r, then: null, thenOpacity: 0, textOpacity: l };
  }
  if (e.motion === "reduced")
    return n.p >= 1 ? { ...i, now: n.to === null ? null : { start: 0, end: n.to }, nowOpacity: 1, then: null, thenOpacity: 0, textOpacity: l } : {
      ...i,
      now: n.to === null ? null : { start: 0, end: n.to },
      nowOpacity: n.p,
      then: n.from === null ? null : { start: 0, end: n.from },
      thenOpacity: 1 - n.p,
      textOpacity: l
    };
  const c = n.p <= 0 ? n.from !== null : n.p >= 1 ? n.to !== null : !0, h = Wt(n.from ?? 0, n.to ?? 0, n.u);
  return { ...i, now: c ? { start: 0, end: h } : null, nowOpacity: 1, then: null, thenOpacity: 0, textOpacity: l };
}
function D2(e, t, s, n) {
  const i = e.model.valuesOfCategory(t).map((v) => v.id), r = i.map((v) => hr(e, v)), a = r.filter((v) => v.from !== v.to), l = a.length > 0 ? Math.min(...a.map((v) => v.p)) : 1;
  let c = 0, h = 0, u = 0;
  const d = e.motion === "reduced" && l < 1;
  i.forEach((v, k) => {
    const E = r[k], S = { id: v, struck: [], ghosts: [], mark: Op(e, v, s), text: Jt(null, null, 1), textOpacity: 0 };
    if (d) {
      const R = E.from === null ? null : { start: h, end: h + E.from }, P = E.to === null ? null : { start: u, end: u + E.to };
      h += E.from ?? 0, u += E.to ?? 0;
      const W = R !== null && P !== null && R.start === P.start && R.end === P.end;
      n.set(v, W ? { ...S, now: P, nowOpacity: 1, then: null, thenOpacity: 0 } : { ...S, now: P, nowOpacity: l, then: R, thenOpacity: 1 - l });
      return;
    }
    const z = Wt(E.from ?? 0, E.to ?? 0, E.u), O = E.p <= 0 ? E.from !== null : E.p >= 1 ? E.to !== null : E.from !== null || E.to !== null;
    n.set(v, { ...S, now: O ? { start: c, end: c + z } : null, nowOpacity: 1, then: null, thenOpacity: 0 }), c += O ? z : 0;
  });
  const f = r.flatMap((v) => v.from === null ? [] : [v.from]), p = r.flatMap((v) => v.to === null ? [] : [v.to]), g = f.length > 0 ? Bt(Ys(f)) : null, b = p.length > 0 ? Bt(Ys(p)) : null, m = g === null && b === null ? 0 : g === null ? l : b === null ? 1 - l : 1, x = i.filter((v, k) => r[k].from !== null || r[k].to !== null), M = x.length > 0 ? Math.min(...x.map((v) => s.get(v)?.dim ?? 0)) : 0, w = F2(e, t);
  return d ? { category: t, end: b === null ? null : u, text: Jt(b, b, 1), opacity: b === null ? 0 : l, then: g === null ? null : { end: h, text: g, opacity: 1 - l }, struck: w.struck, ghosts: w.ghosts, dim: M } : { category: t, end: g === null && b === null ? null : c, text: Jt(g, b, l), opacity: m, then: null, struck: w.struck, ghosts: w.ghosts, dim: M };
}
function F2(e, t) {
  const s = [], n = [], o = e.cur.moment.sums.get(t), i = e.prev.moment.sums.get(t);
  if (i && e.leave > 0 && (s.push({ text: Bt(i.previous), opacity: e.leave, leaving: !0 }), n.push({ at: i.previous, opacity: e.leave, leaving: !0, neighbours: [] })), o) {
    const r = e.model.valuesOfCategory(t).filter((l) => e.cur.moment.changed.has(l.id)), a = Math.min(...r.map((l) => Sp(e, Ds(l.id))));
    a > 0 && (s.push({ text: Bt(o.previous), opacity: a, leaving: !1 }), n.push({ at: o.previous, opacity: a, leaving: !1, neighbours: [] }));
  }
  return { struck: s, ghosts: n };
}
function H2(e, t, s) {
  const n = e.model.delta;
  if (!n) return null;
  const o = `${n.before}.${t}`, i = `${n.after}.${t}`, r = e.model.unit, a = (u) => {
    const d = Ct(u.lasting, o), f = Ct(u.lasting, i);
    return u.drawn.has(o) && u.drawn.has(i) && d !== null && f !== null ? qs(d, f, r, null) : null;
  }, l = [hr(e, o), hr(e, i)].filter((u) => u.from !== u.to), c = l.length > 0 ? Math.min(...l.map((u) => u.p)) : 1, h = Math.min(s.get(o)?.visible ?? 0, s.get(i)?.visible ?? 0);
  return { category: t, value: i, look: $p(a(e.prev), a(e.cur), c), opacity: h };
}
function B2(e, t) {
  const s = e.model.tileOf.get(t), n = Ct(e.prev.lasting, t) ?? s?.value ?? 0, o = Ct(e.cur.lasting, t) ?? s?.value ?? 0, i = n === o ? 1 : Dl(e, e.timeline.byId.has(Ds(t)) ? Ds(t) : null), r = Ep(e, t), a = (l) => s?.before === void 0 ? null : qs(s.before, l, s.unit ?? null, s.better ?? null);
  return { id: t, number: Jt(Bt(n), Bt(o), i), struck: r.struck, pill: $p(a(n), a(o), i) };
}
function U2(e, t, s) {
  return s !== "full" ? !1 : t.pulse.length > 0 ? !0 : e.tiles.some((n) => t.objects.get(n.id)?.status === "busy");
}
function V2(e, t, s, n, o, i) {
  return {
    model: e,
    machine: t,
    step: s,
    prev: t.state(s - 1),
    cur: t.state(s),
    before: s >= 1 ? t.state(s - 2) : null,
    carrier: t.context(s),
    timeline: n,
    t: o,
    motion: i,
    leave: _s(o, i)
  };
}
function X2(e, t, s, n, o, i) {
  const r = Math.max(0, n), a = V2(e, t, s, o, r, i), l = t.objectFrames(s, r, o, i, (f) => Dl(a, Mp(a, f))), c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  if (e.stacked)
    for (const f of e.categories) h.set(f.id, D2(a, f.id, l, c));
  else {
    for (const f of e.values) c.set(f.id, G2(a, f.id, l));
    for (const f of e.categories) {
      const p = H2(a, f.id, l);
      p && u.set(f.id, p);
    }
  }
  const d = new Map(e.tiles.map((f) => [f.id, B2(a, f.id)]));
  return {
    common: t.commonFrame(s, r, o, i),
    loops: U2(e, a.cur, i),
    step: s,
    t: r,
    motion: i,
    objects: l,
    values: c,
    sums: h,
    pills: u,
    tiles: d,
    busyPhase: lo(r, i)
  };
}
function Za(e, t, s, n, o, i) {
  const r = t.state(s), a = t.settled(s, n, o, i), l = i ? _s(n, o) : 0, c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = (m) => {
    const x = r.moment.changed.get(m);
    return x && l > 0 ? [{ text: Bt(x.previous), opacity: l, leaving: !0 }] : [];
  }, f = e.kind === "line", p = s >= 0 ? t.state(s - 1) : null;
  for (const m of e.values) {
    const x = r.drawn.has(m.id) ? Ct(r.lasting, m.id) : null, M = r.moment.changed.get(m.id), w = [];
    if (M && l > 0) {
      const k = [];
      if (f && p) {
        const E = e.categories.findIndex((S) => S.id === m.category);
        for (const S of [E - 1, E + 1]) {
          const z = e.categories[S];
          if (!z) continue;
          const O = `${m.series}.${z.id}`, R = Ct(p.lasting, O);
          p.drawn.has(O) && R !== null && k.push({ category: z.id, at: R });
        }
      }
      w.push({ at: M.previous, opacity: l, leaving: !0, neighbours: k });
    }
    const v = Go(e, r, m.id);
    c.set(m.id, {
      id: m.id,
      now: x === null ? null : f ? { start: x, end: x } : { start: 0, end: x },
      nowOpacity: 1,
      then: null,
      thenOpacity: 0,
      text: Jt(x === null ? null : Bt(x), x === null ? null : Bt(x), 1),
      textOpacity: x === null ? 0 : f ? M ? l : 0 : 1,
      struck: e.stacked ? [] : d(m.id),
      ghosts: e.stacked ? [] : w,
      mark: Jt(v, v, 1)
    });
  }
  if (e.stacked)
    for (const m of e.categories) {
      let x = 0;
      for (const S of e.valuesOfCategory(m.id)) {
        const z = c.get(S.id);
        if (!z?.now) continue;
        const O = z.now.end;
        z.now = { start: x, end: x + O }, z.textOpacity = 0, x += O;
      }
      const M = e.valuesOfCategory(m.id).flatMap((S) => {
        const z = Ct(r.lasting, S.id);
        return r.drawn.has(S.id) && z !== null ? [z] : [];
      }), w = M.length > 0 ? Bt(Ys(M)) : null, v = r.moment.sums.get(m.id), k = e.valuesOfCategory(m.id).filter((S) => r.drawn.has(S.id)), E = k.length > 0 ? Math.min(...k.map((S) => a.objects.get(S.id)?.dim ?? 0)) : 0;
      h.set(m.id, {
        category: m.id,
        end: w === null ? null : x,
        text: Jt(w, w, 1),
        opacity: w === null ? 0 : 1,
        then: null,
        struck: v && l > 0 ? [{ text: Bt(v.previous), opacity: l, leaving: !0 }] : [],
        ghosts: v && l > 0 ? [{ at: v.previous, opacity: l, leaving: !0, neighbours: [] }] : [],
        dim: E
      });
    }
  const g = e.delta;
  if (g)
    for (const m of e.categories) {
      const x = `${g.before}.${m.id}`, M = `${g.after}.${m.id}`, w = Ct(r.lasting, x), v = Ct(r.lasting, M), k = r.drawn.has(M) && r.drawn.has(x) && w !== null && v !== null ? qs(w, v, e.unit, null) : null;
      u.set(m.id, { category: m.id, value: M, look: { from: k, to: k, p: 1 }, opacity: k ? 1 : 0 });
    }
  const b = /* @__PURE__ */ new Map();
  for (const m of e.tiles) {
    const x = Ct(r.lasting, m.id) ?? m.value, M = m.before === void 0 ? null : qs(m.before, x, m.unit ?? null, m.better ?? null);
    b.set(m.id, { id: m.id, number: Jt(Bt(x), Bt(x), 1), struck: d(m.id), pill: { from: M, to: M, p: 1 } });
  }
  return { common: a.common, step: s, t: 0, motion: o, objects: a.objects, values: c, sums: h, pills: u, tiles: b, busyPhase: 0 };
}
const B = {
  tileLabel: j.label,
  tileSub: j.sublabel,
  big: { size: 24, weight: 600, family: "mono", line: 32 },
  unit: { size: 24, weight: 400, family: "mono", line: 32 },
  from: { size: 12, weight: 400, family: "sans", line: 16 },
  pill: { size: 12, weight: 600, family: "mono", line: 16 },
  title: j.frameTitle,
  legend: { size: 12.5, weight: 500, family: "sans", line: 17 },
  category: { size: 12.5, weight: 500, family: "sans", line: 17 },
  tick: { size: 11.5, weight: 400, family: "mono", line: 15 },
  value: { size: 12, weight: 500, family: "mono", line: 16 },
  threshold: { size: 12, weight: 500, family: "sans", line: 16 }
}, Ga = 13, Ps = Ga, I = {
  pad: 1.2 * Ps,
  line: 17,
  titleBar: 34,
  titlePadX: 11,
  legendGap: 10,
  legendRow: 18,
  areaGap: 16,
  swatch: 16,
  swatchGap: 6,
  entryGap: 18,
  glyph: 18,
  gap: 6,
  pillHeight: 18,
  pillPad: 7,
  arrow: 10,
  slot: 1.6 * Ps,
  bandGap: 1.2 * Ps,
  areaHeight: 30 * Ps,
  areaWidth: 50 * Ps,
  areaNarrow: 24 * Ps,
  ticks: 4.5 * Ps,
  point: 3 * Ps,
  rowHeight: 22,
  markBar: 5,
  markGap: 4,
  markSize: 13.5,
  badgeGap: 6,
  badgeInset: 18,
  titleRight: 10,
  radius: 10,
  tileRadius: 9,
  bigGap: 8,
  fromGap: 8,
  pointSize: 8
}, Da = 16 / 9, su = 1.25;
function _p(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Da) / Math.log(su));
  return Da * su ** Math.max(-8, Math.min(8, t));
}
function Sr(e, t) {
  return t.width(e.text, B.pill) + 2 * I.pillPad + (e.sign === 0 ? 0 : I.arrow + 2);
}
function Y2(e, t) {
  const s = /* @__PURE__ */ new Map(), n = { labels: /* @__PURE__ */ new Set(), struck: /* @__PURE__ */ new Set() }, o = [];
  for (const r of e.values) s.set(r.id, { labels: /* @__PURE__ */ new Set(), struck: /* @__PURE__ */ new Set() });
  const i = e.delta;
  for (const r of t) {
    for (const a of e.values) {
      const l = Ct(r.lasting, a.id), c = s.get(a.id);
      if (!c || l === null) continue;
      c.labels.add(Bt(l));
      const h = r.moment.changed.get(a.id);
      h && c.struck.add(Bt(h.previous));
    }
    if (e.stacked)
      for (const a of e.categories) {
        const l = e.valuesOfCategory(a.id).flatMap((h) => {
          const u = Ct(r.lasting, h.id);
          return u === null ? [] : [u];
        });
        l.length > 0 && n.labels.add(Bt(Ys(l)));
        for (let h = 1; h <= l.length; h++) n.labels.add(Bt(Ys(l.slice(0, h))));
        const c = r.moment.sums.get(a.id);
        c && n.struck.add(Bt(c.previous));
      }
    if (i)
      for (const a of e.categories) {
        const l = Ct(r.lasting, `${i.before}.${a.id}`), c = Ct(r.lasting, `${i.after}.${a.id}`);
        c !== null && l !== null && o.push(qs(l, c, e.unit, null));
      }
  }
  return { values: s, sums: n, pills: o };
}
function q2(e, t) {
  const s = /* @__PURE__ */ new Map();
  for (const n of e.values) {
    let o = !1, i = !1;
    for (const r of t)
      (r.objects.get(n.id)?.status ?? "idle") !== "idle" && (o = !0), Go(e, r, n.id) !== null && (i = !0);
    s.set(n.id, { status: o, mark: i });
  }
  return s;
}
function nu(e) {
  return e ? (e.status ? I.glyph : 0) + (e.mark ? I.glyph : 0) : 0;
}
function Je(e, t, s) {
  let n = 0;
  for (const o of e) n = Math.max(n, s.width(o, t));
  return n;
}
function ou(e, t) {
  const s = Je(e.labels, B.value, t), n = Je(e.struck, B.value, t);
  return s + (n > 0 ? n + I.gap : 0);
}
function Ln(e, t) {
  return e.index.get(t)?.change !== null || e.scene.steps.some((s) => s.mark?.[t] !== void 0 && s.mark[t] !== "none");
}
function K2(e, t) {
  return (function* () {
    for (const s of e.tiles) {
      for (const n of e.variants(s.id, "label")) yield [n, B.tileLabel];
      for (const n of e.variants(s.id, "sublabel")) yield [n, B.tileSub];
      for (const n of t) yield [Bt(Ct(n.lasting, s.id) ?? s.value), B.big];
    }
  })();
}
function J2(e, t, s) {
  Rs(s, K2(e, t));
  let n = 0;
  const o = e.tiles.some((a) => e.variants(a.id, "sublabel").length > 0), i = e.tiles.some((a) => a.before !== void 0);
  for (const a of e.tiles) {
    const l = /* @__PURE__ */ new Set(), c = /* @__PURE__ */ new Set(), h = [];
    for (const g of t) {
      const b = Ct(g.lasting, a.id) ?? a.value;
      l.add(Bt(b));
      const m = g.moment.changed.get(a.id);
      m && c.add(Bt(m.previous)), a.before !== void 0 && h.push(qs(a.before, b, a.unit ?? null, a.better ?? null));
    }
    const u = Je(l, B.big, s) + (c.size > 0 ? Je(c, B.big, s) + I.bigGap : 0) + (a.unit ? s.width(`0 ${a.unit}`, B.unit) - s.width("0", B.unit) : 0), d = a.before !== void 0 ? s.width(`from ${Fe(Bt(a.before), a.unit)}`, B.from) + I.fromGap + Math.max(0, ...h.map((g) => Sr(g, s))) : 0, f = Je(e.variants(a.id, "label"), B.tileLabel, s), p = Je(e.variants(a.id, "sublabel"), B.tileSub, s);
    n = Math.max(n, u, d, f, p);
  }
  const r = I.pad + B.tileLabel.line + (o ? B.tileSub.line : 0) + 4 + B.big.line + (i ? 4 + I.pillHeight : 0) + I.pad;
  return { width: Math.ceil(n + 2 * I.pad), height: Math.ceil(r), sub: o, before: i };
}
function Q2(e, t, s, n, o, i) {
  const r = e.plot;
  if (!r) throw new Error("no plot");
  const a = e.categories.some((R) => Ln(e, R.id)), l = e.series.some((R) => Ln(e, R.id)), c = Je(e.categories.flatMap((R) => e.variants(R.id, "label")), B.category, n), h = e.delta ? Math.max(0, ...o.pills.map((R) => Sr(R, n))) : 0;
  let u = 0;
  if (e.stacked) u = ou(o.sums, n);
  else
    for (const R of e.values) {
      const P = o.values.get(R.id);
      if (!P) continue;
      const W = nu(i.get(R.id)) + ou(P, n) + (e.delta && e.delta.after === R.series && h > 0 ? I.gap + h : 0);
      u = Math.max(u, W);
    }
  const d = e.values.some((R) => nu(i.get(R.id)) > 0), f = e.kind === "line" && e.values.some((R) => (o.values.get(R.id)?.struck.size ?? 0) > 0), p = (d ? I.glyph : 0) + (f ? I.line : 0), g = t.some((R) => e.values.some((P) => (Ct(R.lasting, P.id) ?? 0) < 0)), b = s.ticks.map((R, P) => P === s.ticks.length - 1 ? Fe(R.text, e.unit) : R.text), m = e.horizontal ? 0 : Math.max(I.ticks, Je(b, B.tick, n) + 12), x = e.thresholds.some((R) => Ln(e, R.id)), M = Je(e.thresholds.flatMap((R) => e.variants(R.id, "label")), B.threshold, n), w = e.horizontal ? 0 : e.thresholds.length > 0 ? M + (x ? I.glyph : 0) + 2 * I.gap : 0, v = Je(e.variants(r.id, "label"), B.title, n), k = e.variants(r.id, "badge"), E = Math.max(0, ...k.map((R) => qt(R, n))), S = I.titlePadX + v + (Ln(e, r.id) ? I.markGap + I.markSize : 0) + (E > 0 ? I.badgeGap + E : 0) + I.titleRight, z = e.series.map((R) => ({ id: R.id, width: (l ? I.glyph : 0) + I.swatch + I.swatchGap + Je(e.variants(R.id, "label"), B.legend, n), marked: Ln(e, R.id) })), O = z.reduce((R, P) => R + P.width, 0) + Math.max(0, z.length - 1) * I.entryGap + 2 * I.pad;
  return { catLabel: c, beyond: u, pointAbove: p, rowAbove: I.rowHeight, negative: g, tickColumn: m, thresholdColumn: w, titleNeed: S, legendWidth: O, legendEntries: z, markedCategories: a, markedLegend: l };
}
function Xr() {
  return I.titleBar + I.legendGap + I.legendRow + I.areaGap;
}
function iu(e, t, s, n, o, i, r, a) {
  const l = e.horizontal, c = e.categories.length, h = e.stacked ? 1 : e.series.length, u = e.kind === "line", d = o + I.titleBar + I.legendGap, f = o + Xr();
  let p, g, b, m, x, M, w;
  const v = /* @__PURE__ */ new Map(), k = /* @__PURE__ */ new Map();
  let E;
  if (l) {
    const N = s.markedCategories ? I.glyph : 0, at = s.catLabel + N + I.pad, V = e.thresholds.length > 0 ? I.line + 6 : 0, q = s.negative ? s.beyond + I.gap : 0, it = s.beyond + I.gap;
    let lt = (a ? I.areaNarrow : I.areaWidth) + r.width;
    const Y = I.pad + at + q + lt + it + I.pad;
    Y < i && (lt += i - Y);
    const J = 1 + r.height;
    x = I.slot * Math.min(1.35, J);
    const wt = h * x + I.bandGap * J;
    m = Math.max(10, x - 5);
    const ot = I.pad + at;
    p = { x: ot, y: f, width: q + lt + it, height: V + c * wt }, g = ot + q, b = g + lt, e.categories.forEach((ct, A) => {
      const tt = { x: p.x, y: f + V + A * wt, width: p.width, height: wt };
      v.set(ct.id, { id: ct.id, index: A, band: tt, cell: { x: I.pad, y: tt.y, width: at - 4, height: wt }, centre: tt.y + wt / 2 });
    }), E = { x: p.x, y: p.y + p.height + 4, width: p.width, height: B.tick.line }, M = p.x + p.width + I.pad, w = Xr() + p.height + 4 + B.tick.line + I.pad;
  } else {
    const N = u ? s.pointAbove + I.gap : s.rowAbove, at = s.negative ? u ? s.pointAbove + I.gap : s.rowAbove : 0, V = I.areaHeight * (1 + r.height), q = s.catLabel + I.pad;
    let Q = (u ? Math.max(q, I.point) : Math.max(q, h * Math.max(I.slot, s.beyond + I.gap))) * (1 + r.width);
    const lt = I.pad + s.tickColumn, Y = lt + c * Q + s.thresholdColumn + I.pad;
    Y < i && (Q += (i - Y) / c), p = { x: lt, y: f, width: c * Q, height: V }, g = f + V - at, b = f + N, x = (Q - I.pad) / h, m = u ? I.pointSize : e.stacked ? Math.max(16, Math.min(64, (Q - I.pad) * 0.5)) : Math.max(10, Math.min(44, x * 0.62));
    const J = B.category.line + 6 + (s.markedCategories ? I.markBar + 2 : 0);
    e.categories.forEach((wt, ot) => {
      const ct = { x: lt + ot * Q, y: f, width: Q, height: V };
      v.set(wt.id, { id: wt.id, index: ot, band: ct, cell: { x: ct.x, y: f + V + 2, width: Q, height: J }, centre: ct.x + Q / 2 });
    }), E = { x: p.x, y: f + V + 2, width: p.width, height: J }, M = lt + p.width + s.thresholdColumn + I.pad, w = Xr() + V + 2 + J + I.pad;
  }
  const S = t.lo, z = t.hi, O = (N) => g + (N - S) / (z - S) * (b - g);
  if (l) {
    const N = [], at = [...e.thresholds].sort((V, q) => V.value - q.value);
    for (const V of at) {
      const q = O(V.value), it = Je(e.variants(V.id, "label"), B.threshold, n) + (Ln(e, V.id) ? I.glyph : 0), Q = p.y + (I.line + 6) / 2;
      let lt = "start", Y = q + I.gap;
      (Y + it > p.x + p.width || N.some((J) => Y < J.x1 + I.gap && Y + it > J.x0 - I.gap)) && (lt = "end", Y = q - I.gap - it), N.push({ x0: Y, x1: Y + it }), k.set(V.id, { id: V.id, pos: q, label: { x: lt === "start" ? q + I.gap : q - I.gap, y: Q, anchor: lt } });
    }
  } else {
    const N = [...e.thresholds].sort((V, q) => q.value - V.value);
    let at = -1 / 0;
    for (const V of N) {
      const q = O(V.value), it = Math.max(q, at + B.threshold.line);
      at = it, k.set(V.id, { id: V.id, pos: q, label: { x: p.x + p.width + I.gap, y: it, anchor: "start" } });
    }
  }
  const R = /* @__PURE__ */ new Map();
  let P = I.pad;
  for (const N of s.legendEntries) {
    const at = s.markedLegend ? P + I.glyph / 2 : null, V = P + (s.markedLegend ? I.glyph : 0);
    R.set(N.id, { id: N.id, cell: { x: P - 4, y: d - 3, width: N.width + 8, height: I.legendRow + 6 }, swatchX: V, labelX: V + I.swatch + I.swatchGap, y: d + I.legendRow / 2, markX: at }), P += N.width + I.entryGap;
  }
  const W = Math.max(M, i, s.titleNeed, s.legendWidth);
  return { frame: { x: 0, y: o, width: W, height: w }, area: p, horizontal: l, axisFrom: g, axisTo: b, thick: m, slotWidth: x, legend: R, categories: v, thresholds: k, labelRow: E, markedCategories: s.markedCategories };
}
function Tp(e, t, s, n, o, i = !1) {
  const r = _p(o), a = r < 1, l = r > 1 ? 4 : 2, c = /* @__PURE__ */ new Map(), h = e.tiles.length > 0 ? J2(e, t, n) : { width: 0, height: 0, sub: !1, before: !1 };
  e.tiles.forEach((w, v) => {
    const k = Math.floor(v / l), E = v % l;
    c.set(w.id, { id: w.id, rect: { x: E * (h.width + I.pad), y: k * (h.height + I.pad), width: h.width, height: h.height } });
  });
  const u = Math.ceil(e.tiles.length / l), d = Math.min(l, e.tiles.length), f = d > 0 ? d * h.width + (d - 1) * I.pad : 0, p = u > 0 ? u * h.height + (u - 1) * I.pad : 0, g = q2(e, t), b = { status: !1, mark: !1 };
  let m = null;
  if (e.plot && s) {
    const w = Y2(e, t);
    Rs(n, [...[...w.values.values()].flatMap((R) => [...R.labels, ...R.struck]), ...w.sums.labels].map((R) => [R, B.value]));
    const v = Q2(e, t, s, n, w, g), k = p > 0 ? p + I.pad : 0, E = iu(e, s, v, n, k, f, { width: 0, height: 0 }, a), S = Math.max(f, E.frame.width), z = k + E.frame.height;
    let O = { width: 0, height: 0 };
    i ? O = { width: 0, height: 0 } : r > S / z ? O = { width: Math.min(1.5, (z * r - S) / Math.max(1, E.area.width)), height: 0 } : r < S / z && (O = { width: 0, height: Math.min(e.horizontal ? 0.5 : 0.7, (S / r - z) / Math.max(1, E.area.height)) }), m = O.width > 0 || O.height > 0 ? iu(e, s, v, n, k, f, O, a) : E;
  }
  const x = Math.max(f, m?.frame.width ?? 0), M = m ? m.frame.y + m.frame.height : p;
  return {
    key: String(r),
    bounds: { x: 0, y: 0, width: Math.max(1, x), height: Math.max(1, M) },
    tiles: c,
    tileSize: { width: h.width, height: h.height },
    tileRows: { sub: h.sub, before: h.before },
    plot: m,
    axis: s,
    places: g,
    sumPlaces: b
  };
}
function ns(e, t, s) {
  return e.axisFrom + (s - t.lo) / (t.hi - t.lo) * (e.axisTo - e.axisFrom);
}
function tS(e, t, s, n) {
  const o = t.categories.get(n);
  if (!o) return 0;
  if (e.stacked || e.kind === "line") return o.centre;
  const i = e.series.findIndex((a) => a.id === s), r = e.series.length;
  return o.centre + (i - (r - 1) / 2) * t.slotWidth;
}
const Oe = {
  tiles: { recommended: 4, hard: 6 },
  series: { recommended: 2, recommendedStacked: 3, hard: 3 },
  barCategories: { recommended: 8, hard: 16 },
  lineCategories: { recommended: 12, hard: 24 },
  thresholds: { recommended: 2, hard: 4 },
  unit: { recommended: 6, hard: 12 },
  values: { recommended: 8, hard: 48 }
}, eS = ["bar", "line"], sS = ["before", "after"], nS = ["lower", "higher"], oS = ["idle", "ok", "error", "off"], Do = Ss().describe("A finite number"), zp = Kt().min(1).max(Oe.unit.hard), iS = jt({
  id: Dt,
  label: ae.describe('What the number measures, such as "p95 latency"'),
  sublabel: ao.optional().describe("Small line under the label"),
  hidden: Se().optional(),
  value: Do.describe("The number shown big"),
  unit: zp.optional().describe('Text drawn after the number, such as "ms" or "%"'),
  before: Do.optional().describe('The number it is compared with: draws "from …" and the change pill. Leave it out when there was no number before'),
  better: Le(nS).optional().describe('Which direction of the change is an improvement. Only with "before"'),
  ...te
}), rS = jt({
  id: Dt,
  label: ae,
  hidden: Se().optional(),
  ...te
}), aS = jt({
  id: Dt,
  label: ae,
  hidden: Se().optional(),
  role: Le(sS).optional().describe('"before" or "after": the look and words of a before or after run. At most one series per role'),
  values: Us(Kt().min(1), Do.nullable()).describe("Map from category id to a number, or null for no value"),
  ...te
}), lS = jt({
  id: Dt,
  label: ae.describe('The target or budget with its number, such as "target 300 ms"'),
  hidden: Se().optional(),
  value: Do,
  ...te
}), cS = jt({
  id: Dt,
  label: ae,
  hidden: Se().optional(),
  kind: Le(eS).describe('"bar" or "line"'),
  stacked: Se().optional().describe("Bars only: the series of a category stand on each other in one bar"),
  horizontal: Se().optional().describe("Bars only: categories down the left side, bars growing to the right"),
  delta: Se().optional().describe(`Bars side by side with a "before" and an "after" series: label each category's change`),
  unit: zp.optional().describe("Unit of every value, drawn after the last tick"),
  categories: yt(rS).min(1).meta({ maxItems: Oe.lineCategories.hard }),
  series: yt(aS).min(1).meta({ maxItems: Oe.series.hard }),
  thresholds: yt(lS).max(Oe.thresholds.hard).optional().describe("Lines across the plot at a fixed value, for targets and budgets"),
  ...te
}), hS = {
  tiles: yt(iS).max(Oe.tiles.hard).optional().describe("Big-number tiles along the top"),
  plot: cS.optional()
}, uS = {
  values: Us($e, Do.nullable()).meta({ maxProperties: Oe.values.hard }).optional().describe('Change the number of a value ("<series>.<category>") or of a tile; null returns it to its definition')
}, dS = Mn("chart", hS, uS), fS = [
  { name: "tile", line: !1, hideable: !0, noun: "tile", patch: { status: Ke, badge: !0, label: !0, sublabel: !0 } },
  { name: "plot", line: !1, hideable: !0, noun: "plot", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "series", line: !1, hideable: !0, noun: "series", patch: { status: null, badge: !1, label: !0, sublabel: !1 } },
  { name: "category", line: !1, hideable: !0, noun: "category", patch: { status: null, badge: !1, label: !0, sublabel: !1 } },
  { name: "value", line: !1, hideable: !1, noun: "value", patch: { status: oS, badge: !1, label: !1, sublabel: !1 } },
  { name: "threshold", line: !1, hideable: !0, noun: "threshold", patch: { status: null, badge: !1, label: !0, sublabel: !1 } }
];
function Ks(e, t) {
  return `${e}.${t}`;
}
function pS(e) {
  const t = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Set(), n = e.findIndex((i) => i.role === "after"), o = e.findIndex((i) => i.role === "before");
  if (n >= 0 && (t.set(e[n].id, "accent"), s.add("accent")), o >= 0 && (t.set(e[o].id, "light"), s.add("light")), n >= 0 && !s.has("light"))
    for (const i of [n - 1, n + 1]) {
      const r = e[i];
      if (r && r.role === void 0 && !t.has(r.id)) {
        t.set(r.id, "light"), s.add("light");
        break;
      }
    }
  for (const i of e) {
    if (t.has(i.id)) continue;
    const r = ["dark", "light", "accent"].find((a) => !s.has(a)) ?? "dark";
    t.set(i.id, r), s.add(r);
  }
  return t;
}
class Fl {
  constructor(t) {
    this.scene = t;
    const s = /* @__PURE__ */ new Set(), n = (i) => s.has(i) ? !1 : (s.add(i), !0);
    t.tiles.forEach((i, r) => {
      this.add(i.id, "tile", ["tiles", r], i, {}), n(i.id) && (this.tiles.push(i), this.tileOf.set(i.id, i));
    });
    const o = t.plot;
    this.plot = o ?? null, o && (this.add(o.id, "plot", ["plot"], o, {}), n(o.id), o.series.forEach((i, r) => {
      this.add(i.id, "series", ["plot", "series", r], i, { containers: [o.id] }), n(i.id) && this.series.push(i);
    }), o.categories.forEach((i, r) => {
      this.add(i.id, "category", ["plot", "categories", r], i, { containers: [o.id] }), n(i.id) && this.categories.push(i);
    }), o.series.forEach((i, r) => {
      if (this.series.includes(i))
        for (const a of this.categories) {
          const l = Ks(i.id, a.id), c = i.values[a.id], h = { id: l, series: i.id, category: a.id, defined: typeof c == "number" ? c : null };
          this.values.push(h), this.valueOf.set(l, h), this.index.add({ id: l, type: "value", order: this.order++, path: ["plot", "series", r, "values"], containers: [i.id, a.id], ends: null, label: null, sublabel: null, hidden: !1, change: null, series: i.id, category: a.id });
        }
    }), o.thresholds.forEach((i, r) => {
      this.add(i.id, "threshold", ["plot", "thresholds", r], i, { containers: [o.id] }), n(i.id) && this.thresholds.push(i);
    })), this.looks = pS(this.series), this.index.seal();
  }
  scene;
  index = new En(fS);
  tiles = [];
  plot;
  series = [];
  categories = [];
  thresholds = [];
  values = [];
  valueOf = /* @__PURE__ */ new Map();
  tileOf = /* @__PURE__ */ new Map();
  looks;
  order = 0;
  add(t, s, n, o, i) {
    this.index.add({ id: t, type: s, order: this.order++, path: n, containers: [], ends: null, label: o.label, sublabel: o.sublabel ?? null, hidden: o.hidden ?? !1, change: o.change ?? null, series: null, category: null, ...i });
  }
  get(t) {
    return this.index.get(t);
  }
  typeOf(t) {
    return this.index.get(t)?.type;
  }
  get stacked() {
    return this.plot?.kind === "bar" && this.plot.stacked;
  }
  get horizontal() {
    return this.plot?.kind === "bar" && this.plot.horizontal;
  }
  get kind() {
    return this.plot?.kind ?? null;
  }
  get unit() {
    return this.plot?.unit ?? null;
  }
  get delta() {
    const t = this.plot;
    if (!t || !t.delta || t.kind !== "bar" || t.stacked) return null;
    const s = this.series.find((o) => o.role === "before"), n = this.series.find((o) => o.role === "after");
    return s && n ? { before: s.id, after: n.id } : null;
  }
  seriesById(t) {
    return this.series.find((s) => s.id === t);
  }
  categoryById(t) {
    return this.categories.find((s) => s.id === t);
  }
  thresholdById(t) {
    return this.thresholds.find((s) => s.id === t);
  }
  definitionOf(t) {
    const s = this.typeOf(t);
    if (s === "tile") return this.tileOf.get(t);
    if (s === "plot") return this.plot ?? void 0;
    if (s === "series") return this.seriesById(t);
    if (s === "category") return this.categoryById(t);
    if (s === "threshold") return this.thresholdById(t);
  }
  valuesOfSeries(t) {
    return this.values.filter((s) => s.series === t);
  }
  valuesOfCategory(t) {
    return this.series.map((s) => this.valueOf.get(Ks(s.id, t))).filter((s) => s !== void 0);
  }
  initialNumbers() {
    const t = /* @__PURE__ */ new Map();
    for (const s of this.tiles) t.set(s.id, s.value);
    for (const s of this.values) t.set(s.id, s.defined);
    return t;
  }
  definedNumber(t) {
    const s = this.tileOf.get(t);
    return s ? s.value : this.valueOf.get(t)?.defined ?? null;
  }
  variants(t, s) {
    const n = this.index.get(t), o = /* @__PURE__ */ new Set(), i = s === "badge" ? null : n?.[s];
    typeof i == "string" && o.add(i);
    for (const r of this.scene.steps) {
      const a = r.set?.[t]?.[s];
      typeof a == "string" && o.add(a);
    }
    return [...o];
  }
}
const xo = {
  pictureX: 6.2,
  pictureY: 6,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60
};
function Rp(e, t) {
  const s = [{ numbers: e.initialNumbers() }];
  for (const n of t.steps) s.push(kp(e, s[s.length - 1], n.values));
  return s;
}
function gS(e, t) {
  const s = [];
  if (!e.stacked) return s;
  for (const n of t)
    for (const o of e.categories) {
      const i = e.valuesOfCategory(o.id).flatMap((r) => {
        const a = Ct(n, r.id);
        return a === null ? [] : [a];
      });
      i.length > 0 && s.push(Ys(i));
    }
  return s;
}
function mS(e, t) {
  const s = [0];
  for (const n of t)
    for (const o of e.values) {
      const i = Ct(n, o.id);
      i !== null && s.push(i);
    }
  for (const n of e.thresholds) s.push(n.value);
  return s.push(...gS(e, t)), s;
}
function Hl(e, t) {
  return P2(mS(e, Rp(e, t)));
}
function ru(e) {
  return Math.round(e * 100) / 100;
}
function bS(e) {
  const t = new Fl(e), s = new We(t.index, e.steps, Gl(t)), n = t.plot ? Hl(t, e) : null, o = Tp(t, s.states, n, wn, Da, !0), i = e.steps.flatMap((a) => a.title === void 0 ? [] : [[...a.title].length]), r = i.length === 0 ? 0 : Math.max(...i) <= xo.titleChars ? xo.titleShort : xo.titleLong;
  return {
    width: ru(o.bounds.width / Ga + xo.pictureX),
    height: ru(o.bounds.height / Ga + xo.pictureY + r)
  };
}
const ko = /* @__PURE__ */ new Map(), vS = 64;
function wS(e) {
  const t = e.plot, s = 'Steps whose "camera" names the plot, a few categories or the tiles still show those readable.';
  return t && t.kind === "bar" && t.horizontal ? {
    narrower: `Make the chart narrower: shorten the category labels and the longest numbers, or use fewer or shorter tiles. ${s}`,
    lower: `Make the chart lower: use fewer categories or series, or fewer tiles. ${s}`
  } : {
    narrower: `Make the chart narrower: use "horizontal": true for long or many category labels, use fewer categories or tiles, or shorten their labels. ${s}`,
    lower: `Make the chart lower: use fewer tiles. ${s}`
  };
}
function yS(e) {
  const t = JSON.stringify(e), s = ko.get(t);
  if (s) return s;
  const n = bS(e), o = { width: n.width, height: n.height, ...wS(e) };
  if (ko.size >= vS) {
    const i = ko.keys().next().value;
    i !== void 0 && ko.delete(i);
  }
  return ko.set(t, o), o;
}
function Cp(e, t, s, n, o, i) {
  s > n.hard ? e.error(t, `${String(s)} ${o}; the limit is ${String(n.hard)}.`, i) : s > n.recommended && e.warn(t, `${String(s)} ${o}; up to ${String(n.recommended)} reads best.`, i);
}
function xS(e) {
  return e < 0 ? "in the definition" : `at step ${String(e)}`;
}
function kS(e) {
  const t = e.values[0];
  return t ? t.id : "after.list";
}
function $S(e, t) {
  e.tiles.length > Oe.tiles.recommended && t.warn(["tiles"], `${String(e.tiles.length)} tiles; up to ${String(Oe.tiles.recommended)} reads best.`, "Keep the headline numbers the story is about, and say the others."), e.tiles.forEach((s, n) => {
    const o = ["tiles", n];
    ue(t, o, s), Ht(t, [...o, "unit"], s.unit, Oe.unit, "The unit"), s.better !== void 0 && s.before === void 0 && t.error([...o, "better"], `Tile ${T(s.id)} has "better" but no "before".`, 'Add "before", or remove "better".');
  });
}
function MS(e, t, s) {
  const n = t.plot;
  if (!n) return;
  const o = ["plot"];
  if (ue(s, o, n), Ht(s, [...o, "unit"], n.unit, Oe.unit, "The unit"), n.kind === "line")
    for (const l of ["stacked", "horizontal"])
      n[l] && s.error([...o, l], `${T(l)} is only for bar plots.`, 'Remove it, or use "kind": "bar".');
  const i = n.categories.map((l) => l.id), r = n.kind === "line" ? Oe.lineCategories : Oe.barCategories;
  if (Cp(s, [...o, "categories"], n.categories.length, r, `categories on a ${n.kind} plot`, n.kind === "line" ? "Keep the points the story needs, or show a range of them in another scene." : 'Keep the categories the story compares; with many short ones, a line plot or "horizontal": true reads better.'), n.series.length > Oe.series.hard)
    s.error([...o, "series"], "A plot has at most three series.", "Split the comparison into two scenes, or drop a series.");
  else {
    const l = n.stacked && n.kind === "bar" ? Oe.series.recommendedStacked : Oe.series.recommended;
    n.series.length > l && s.warn([...o, "series"], `${String(n.series.length)} series; up to ${String(l)} read best${n.stacked ? "" : " on bars side by side or a line plot"}.`, "Keep the runs the story compares, or stack the parts of one total.");
  }
  n.thresholds.length > Oe.thresholds.recommended && s.warn([...o, "thresholds"], `${String(n.thresholds.length)} thresholds; up to ${String(Oe.thresholds.recommended)} read best.`, "Keep the target or budget the story is measured against."), n.categories.forEach((l, c) => ue(s, [...o, "categories", c], l)), n.thresholds.forEach((l, c) => ue(s, [...o, "thresholds", c], l));
  const a = /* @__PURE__ */ new Map();
  n.series.forEach((l, c) => {
    const h = [...o, "series", c];
    if (ue(s, h, l), l.role !== void 0) {
      const u = a.get(l.role);
      u !== void 0 ? s.error([...h, "role"], `Series ${T(u)} and ${T(l.id)} both have the role ${T(l.role)}.`, "Give the role to one series.") : a.set(l.role, l.id);
    }
    for (const [u, d] of Object.entries(l.values)) {
      if (!i.includes(u)) {
        const f = ve(u, i);
        s.error([...h, "values", u], `Series ${T(l.id)} has a value for ${T(u)}, which is not a category.`, `${f ? `${f} ` : ""}Categories: ${i.join(", ")}.`);
        continue;
      }
      e.stacked && d !== null && d < 0 && s.error([...h, "values", u], `Value ${T(Ks(l.id, u))} is ${Bt(d)} in the definition, but stacked bars need numbers of at least 0.`, "Use side-by-side bars for numbers below 0.");
    }
  }), n.delta && (n.kind !== "bar" || n.stacked || !a.has("before") || !a.has("after")) && s.error([...o, "delta"], '"delta" needs bars side by side and a series with each of the roles "before" and "after".', 'Give one series "role": "before" and one "role": "after", or remove "delta".');
}
function SS(e, t, s) {
  for (const n of e.index.duplicates)
    e.typeOf(n.id) !== "value" && s.error([...n.path, "id"], `The id ${T(n.id)} is already used at ${as(n.first)}.`, "Ids are unique in the whole scene: tiles, the plot, its series, categories and thresholds together. Rename one of the two.");
  t.tiles.length === 0 && !t.plot && s.error([], "A chart needs at least one tile or a plot.", 'Add a "plot", or at least one tile.'), $S(t, s), MS(e, t, s);
}
function OS(e, t, s, n) {
  const o = Object.entries(t.values ?? {}), i = ["steps", s, "values"];
  Cp(n, i, o.length, Oe.values, 'entries in "values"', "Change fewer numbers in one step: one comparison per step reads best.");
  const r = kS(e);
  for (const [a] of o) {
    if (e.valueOf.has(a) || e.tileOf.has(a)) continue;
    const l = e.typeOf(a);
    if (l !== void 0) {
      const h = l === "series" ? e.categories[0] ? Ks(a, e.categories[0].id) : r : l === "category" && e.series[0] ? Ks(e.series[0].id, a) : r;
      n.error([...i, a], `${T(a)} is ${Vs(l)}. "values" takes value ids and tile ids.`, `Write "<series>.<category>", for example ${T(h)}.`);
      continue;
    }
    const c = ve(a, [...e.valueOf.keys(), ...e.tileOf.keys()]);
    n.error([...i, a], `No value or tile with id ${T(a)}.`, `${c ? `${c} ` : ""}Value ids are "<series>.<category>", for example ${T(r)}.`);
  }
}
function ES(e, t, s, n, o, i) {
  const r = ["steps", s, "values"];
  for (const [a, l] of Object.entries(t.values ?? {})) {
    if (!e.valueOf.has(a) && !e.tileOf.has(a)) continue;
    const c = Ct(n.lasting, a), h = Ct(o.lasting, a);
    if (e.stacked && e.valueOf.has(a) && h !== null && h < 0 && i.error([...r, a], `Value ${T(a)} is ${Bt(h)} at step ${String(s)}, but stacked bars need numbers of at least 0.`, "Use side-by-side bars for numbers below 0."), c === h) {
      const u = h === null ? "no number" : `the number ${Bt(h)}`;
      i.warn([...r, a], `${T(a)} already has ${u} here, so this entry changes nothing${l === null ? ": null returns it to its definition" : ""}.`, "Remove the entry, or give the number it changes to.");
    }
  }
}
function _S(e, t, s, n) {
  if (!e.stacked || e.series.length < 2) return;
  const o = e.series.map((r) => r.id);
  let i = /* @__PURE__ */ new Set();
  s.forEach((r) => {
    const a = /* @__PURE__ */ new Set();
    for (let l = 0; l < o.length; l++) {
      const c = o[l];
      if (r.objects.get(c)?.hidden === !0)
        for (let h = l + 1; h < o.length; h++) {
          const u = o[h];
          if (r.objects.get(u)?.hidden !== !1) continue;
          const d = `${c}\0${u}`;
          if (a.add(d), i.has(d)) continue;
          const f = r.index, p = f >= 0 ? t.steps[f] : void 0, g = p?.show?.indexOf(u) ?? -1, b = p?.hide?.indexOf(c) ?? -1, m = f < 0 ? ["plot", "series", h, "hidden"] : g >= 0 ? ["steps", f, "show", g] : b >= 0 ? ["steps", f, "hide", b] : ["steps", f];
          n.error(m, `Series ${T(c)} is hidden ${xS(f)}, but ${T(u)}, stacked above it, is ${r.drawn.has(u) ? "drawn" : "not hidden"}.`, `On a stacked plot, series appear from the bottom up. Put ${T(c)} after ${T(u)} in "series", or show both at the same step.`);
        }
    }
    i = a;
  });
}
function TS(e, t, s) {
  if (!e.plot || Hl(e, t) !== null) return;
  e.thresholds.length > 0 || Rp(e, t).some((o) => e.values.some((i) => Ct(o, i.id) !== null)) ? s.error(["plot"], "All values and thresholds are 0, so the axis has no range.", "Give at least one value or threshold a number other than 0, or show the numbers as tiles.") : s.error(["plot"], "No value or threshold has a number, so the axis has no range.", 'Give the values numbers in "series", or show the numbers as tiles.');
}
const zS = ["focus", "pulse", "camera"];
function RS(e, t, s, n, o, i) {
  const r = /* @__PURE__ */ new Set(), a = (h, u) => {
    if (!e.valueOf.has(u) || Ct(n.lasting, u) !== null) return !1;
    const d = o(u), f = d.length > 0 ? `It is drawn at ${tf(d)}, where it has a number. Name it there, or give it a number with "values" at this step.` : 'It has no number at any step. Give it a number with "values" first, or name its series or its category instead.';
    return i.error(h, `Value ${T(u)} has no number at step ${String(s)}.`, f), r.add(u), !0;
  };
  for (const h of zS) {
    const u = t[h];
    Array.isArray(u) && u.forEach((d, f) => a(["steps", s, h, f], d));
  }
  if ((t.callout ?? []).forEach((h, u) => a(["steps", s, "callout", u, "at"], h.at)), r.size === 0) return t;
  const l = (h) => h?.filter((u) => !r.has(u)), c = { ...t };
  if (t.focus) {
    const h = l(t.focus) ?? [];
    h.length > 0 ? c.focus = h : delete c.focus;
  }
  if (t.pulse && (c.pulse = l(t.pulse) ?? []), Array.isArray(t.camera)) {
    const h = l(t.camera) ?? [];
    h.length > 0 ? c.camera = h : delete c.camera;
  }
  return t.callout && (c.callout = t.callout.filter((h) => !r.has(h.at))), c;
}
function CS(e, t, s) {
  const n = s.sink, o = new Fl(t);
  if (SS(o, t, n), Ht(n, ["title"], t.title, st.sceneTitle, "The title"), Ht(n, ["summary"], t.summary, st.summary, "The summary"), On(n, t.steps.length, s.inDeck), t.steps.forEach((a, l) => OS(o, a, l, n)), n.errors.length > 0) return;
  TS(o, t, n);
  const i = new We(o.index, t.steps, Gl(o)), r = i.refs(n);
  _S(o, t, i.states, n), t.steps.forEach((a, l) => {
    const c = i.state(l), h = RS(o, a, l, c, (u) => r.drawnSteps(u), n);
    r.checkCommon(l, h), ES(o, a, l, i.state(l - 1), c, n);
  });
}
function Yr(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function AS(e, t, s) {
  const n = e.valueOf.get(t);
  return n ? `${Yr(s, n.series)}, ${Yr(s, n.category)}` : Yr(s, t);
}
function Qo(e, t) {
  const s = e.definitionOf(t), n = {};
  return s?.note !== void 0 && (n.note = s.note), s?.ref !== void 0 && (n.ref = s.ref), s?.data !== void 0 && (n.data = s.data), n;
}
function Bl(e, t) {
  return e.plot ? [`in chart ${T(t.label(e.plot.id))}`] : [];
}
function Ap(e, t) {
  return e === null ? "no value" : Fe(mn(e), t);
}
function IS(e, t, s) {
  const n = e.tileOf.get(t);
  if (!n) return;
  const o = n.unit ?? null, i = Ct(s.lasting, t) ?? n.value, r = Fe(mn(i), o), a = { value: i, unit: o, before: n.before ?? null, better: n.better ?? null, delta: n.before === void 0 ? null : qs(n.before, i, o, n.better ?? null).text }, l = s.moment.changed.get(t);
  l && (a.previous = l.previous);
  let c = `${r}.`;
  if (n.before !== void 0) {
    const u = wp(n.before, i, o), d = yp(u, n.better ?? null), f = Fe(mn(n.before), o);
    c = u.sign === 0 ? `${r}, from ${f}: no change.` : `${r}, from ${f}: ${u.text}${d === "improvement" ? ", an improvement" : d === "regression" ? ", a regression" : ""}.`;
  }
  const h = [c];
  return l && h.push(`Before this step: ${Fe(mn(l.previous), o)}.`), { type: "tile", noun: "Tile", ...Qo(e, t), extra: a, lead: h, relations: [] };
}
function PS(e, t, s) {
  const n = e.plot;
  if (!n || n.id !== t) return;
  const o = e.horizontal, i = e.stacked, r = [n.kind === "line" ? "Line chart" : i ? "Stacked bar chart" : "Bar chart"];
  o && r.push("horizontal"), n.unit !== void 0 && r.push(`values in ${n.unit}`);
  const a = [], l = [], c = (h, u) => {
    const d = h.filter((f) => s.drawn.has(f));
    for (const f of d) a.push({ role: "contains", id: f, label: s.label(f) });
    d.length > 0 && l.push(`${u} ${d.map((f) => s.label(f)).join(", ")}`);
  };
  return c(e.series.map((h) => h.id), "series"), c(e.categories.map((h) => h.id), "categories"), c(e.thresholds.map((h) => h.id), "thresholds"), {
    type: "plot",
    noun: "Chart",
    ...Qo(e, t),
    extra: { kind: n.kind, stacked: i, horizontal: o, delta: n.delta, unit: n.unit ?? null },
    lead: [r.join(", ")],
    told: ["contains"],
    relations: a,
    sentences: l.length > 0 ? [`Contains: ${l.join("; ")}.`] : []
  };
}
function LS(e, t, s, n) {
  const o = e.seriesById(t), i = e.plot;
  if (!o || !i) return;
  const r = {}, a = [];
  for (const l of e.categories) {
    const c = Ct(n.lasting, Ks(t, l.id));
    r[l.id] = c, a.push(`${s.label(l.id)} ${Ap(c, e.unit)}`);
  }
  return {
    type: "series",
    noun: "Series",
    ...Qo(e, t),
    extra: { role: o.role ?? null, values: r },
    where: Bl(e, s),
    lead: o.role ? [`Role: ${o.role}`] : [],
    told: ["series-of"],
    relations: s.drawn.has(i.id) ? [{ role: "series-of", id: i.id, label: s.label(i.id) }] : [],
    sentences: a.length > 0 ? [`Values: ${a.join(", ")}.`] : []
  };
}
function jS(e, t, s, n) {
  const o = e.plot;
  if (!e.categoryById(t) || !o) return;
  const i = {}, r = [];
  for (const a of e.series) {
    const l = Ct(n.lasting, Ks(a.id, t));
    i[a.id] = l, r.push(`${s.label(a.id)} ${Ap(l, e.unit)}`);
  }
  return {
    type: "category",
    noun: "Category",
    ...Qo(e, t),
    extra: { values: i },
    where: Bl(e, s),
    told: ["category-of"],
    relations: s.drawn.has(o.id) ? [{ role: "category-of", id: o.id, label: s.label(o.id) }] : [],
    sentences: r.length > 0 ? [`Values: ${r.join(", ")}.`] : []
  };
}
function NS(e, t, s, n) {
  const o = e.valueOf.get(t), i = Ct(n.lasting, t);
  if (!o || i === null) return;
  const r = e.unit, a = { series: o.series, category: o.category, value: i }, l = [`${Fe(mn(i), r)}.`], c = n.moment.changed.get(t);
  c && (a.previous = c.previous, l.push(`Before this step: ${Fe(mn(c.previous), r)}.`));
  const h = e.delta;
  if (h && h.after === o.series) {
    const d = Ks(h.before, o.category), f = Ct(n.lasting, d), p = n.drawn.has(d) && n.drawn.has(t) && f !== null ? qs(f, i, r, null).text : null;
    a.delta = p, p !== null && l.push(`Change from before: ${p}.`);
  }
  a.unit = r;
  const u = [];
  if (s.drawn.has(o.series) && u.push({ role: "value-of", id: o.series, label: s.label(o.series) }), s.drawn.has(o.category) && u.push({ role: "value-of", id: o.category, label: s.label(o.category) }), !e.stacked)
    for (const d of e.thresholds)
      !s.drawn.has(d.id) || d.value === i || u.push({ role: d.value < i ? "above" : "below", id: d.id, label: s.label(d.id) });
  return {
    type: "value",
    noun: "Value",
    extra: a,
    where: [`in series ${T(s.label(o.series))} and category ${T(s.label(o.category))}`],
    lead: l,
    told: ["value-of"],
    mark: Go(e, n, t),
    relations: u
  };
}
function WS(e, t, s) {
  const n = e.thresholdById(t), o = e.plot;
  if (!(!n || !o))
    return {
      type: "threshold",
      noun: "Threshold",
      ...Qo(e, t),
      extra: { value: n.value, unit: e.unit },
      where: Bl(e, s),
      lead: [`At ${Fe(mn(n.value), e.unit)}`],
      told: ["inside"],
      relations: s.drawn.has(o.id) ? [{ role: "inside", id: o.id, label: s.label(o.id) }] : []
    };
}
function ZS(e, t) {
  return [...e.tiles.map((n) => n.id), ...e.plot ? [e.plot.id] : [], ...e.series.map((n) => n.id), ...e.categories.map((n) => n.id), ...e.thresholds.map((n) => n.id)].filter((n) => t.has(n));
}
function GS(e) {
  const t = e.model;
  return {
    state: (s) => e.state(s),
    order: (s) => ZS(t, s),
    label: (s, n) => AS(t, s, n),
    facts: (s, n) => {
      const o = n.state;
      switch (t.typeOf(s)) {
        case "tile":
          return IS(t, s, o);
        case "plot":
          return PS(t, s, n);
        case "series":
          return LS(t, s, n, o);
        case "category":
          return jS(t, s, n, o);
        case "value":
          return NS(t, s, n, o);
        case "threshold":
          return WS(t, s, n);
        default:
          return;
      }
    }
  };
}
function so(e) {
  return e > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(e * 100)}%, var(--rv-text))` : null;
}
function ti(e, t) {
  return t ? `${e} rv-m-${t}` : e;
}
function Ip(e, t, s) {
  const n = y(e, "g", {});
  return y(e, "rect", { x: -s.w - 1.5, y: -s.h - 1.5, width: 2 * s.w + 3, height: 2 * s.h + 3, rx: Math.min(s.w, s.h) + 1.5, class: "rv-chart-glyph-halo" }, n), n.appendChild(t), n;
}
function Pp(e, t, s) {
  return new we(e, t, Ke, (n, o) => {
    if (o === "idle") return null;
    const i = _n(n, o);
    return { element: s ? Ip(n, i.element, It.status(o)) : i.element, dots: i.dots };
  });
}
function ho(e, t, s) {
  return new we(e, t, Ye, (n, o) => ({ element: s ? Ip(n, qe(n, o), It.mark()) : qe(n, o), dots: [] }));
}
class Fo {
  constructor(t, s, n, o, i) {
    this.font = o, this.measure = i, this.texts = [0, 1].map(() => y(t, "text", { class: n }, s));
  }
  font;
  measure;
  texts;
  values = [null, null];
  widths = [0, 0];
  draw(t, s, n, o, i, r = null) {
    return vt(t).forEach(([l, c], h) => {
      const u = this.texts[h];
      u && (this.values[h] !== l && (this.values[h] = l, u.textContent = l ?? "", this.widths[h] = l === null ? 0 : this.measure.width(l, this.font)), C(u, "x", typeof s == "number" ? s : s[h] ?? 0), C(u, "y", n + Te(this.font.size)), C(u, "text-anchor", o), C(u, "style", r === null ? null : `fill: ${r}`), L(u, l === null ? 0 : c * i));
    }), Ul(t, (l) => l === null ? 0 : this.measure.width(l, this.font));
  }
}
function Ul(e, t) {
  return e.from === e.to || e.from === null ? t(e.to) : e.to === null ? t(e.from) : Wt(t(e.from), t(e.to), e.p);
}
class Vl {
  constructor(t, s, n, o, i) {
    this.doc = t, this.parent = s, this.cls = n, this.font = o, this.measure = i;
  }
  doc;
  parent;
  cls;
  font;
  measure;
  items = [];
  width(t, s) {
    let n = 0;
    for (const o of t) n = Math.max(n, (this.measure.width(o.text, this.font) + s) * o.opacity);
    return n;
  }
  draw(t, s, n, o) {
    for (; this.items.length < t.length; ) {
      const i = y(this.doc, "g", {}, this.parent), r = y(this.doc, "text", { class: this.cls }, i), a = y(this.doc, "line", { class: "rv-strike" }, i);
      this.items.push({ root: i, text: r, line: a, value: null, width: 0 });
    }
    this.items.forEach((i, r) => {
      const a = t[r];
      if (!a || a.opacity <= 0) {
        L(i.root, 0);
        return;
      }
      i.value !== a.text && (i.value = a.text, i.text.textContent = a.text, i.width = this.measure.width(a.text, this.font)), C(i.text, "x", s), C(i.text, "y", n + Te(this.font.size)), C(i.text, "text-anchor", o);
      const l = o === "start" ? s : s - i.width;
      C(i.line, "x1", l - 1), C(i.line, "x2", l + i.width + 1), C(i.line, "y1", n + 0.5), C(i.line, "y2", n + 0.5), L(i.root, a.opacity);
    });
  }
}
class au {
  constructor(t, s, n, o) {
    this.measure = n, this.tone = o, this.root = y(t, "g", {}, s), this.box = y(t, "rect", { class: "rv-chart-pill", height: I.pillHeight, y: -18 / 2, rx: I.pillHeight / 2 }, this.root), this.arrow = y(t, "path", { class: "rv-chart-pill-arrow" }, this.root), this.text = y(t, "text", { class: "rv-chart-pill-text rv-mono", y: Te(B.pill.size) }, this.root);
  }
  measure;
  tone;
  root;
  box;
  arrow;
  text;
  look = null;
  width = 0;
  set(t) {
    if (t === this.look || t && this.look && t.text === this.look.text && t.verdict === this.look.verdict && t.sign === this.look.sign) return;
    if (this.look = t, !t) {
      this.width = 0;
      return;
    }
    this.width = Sr(t, this.measure);
    const s = this.tone ? t.verdict === "improvement" ? " rv-chart-good" : t.verdict === "regression" ? " rv-chart-bad" : "" : "";
    C(this.box, "class", `rv-chart-pill${s}`), C(this.text, "class", `rv-chart-pill-text rv-mono${s}`), C(this.arrow, "class", `rv-chart-pill-arrow${s}`), C(this.box, "width", this.width);
    const n = t.sign === 0 ? 0 : I.arrow + 2, o = I.pillPad + I.arrow / 2 - 1;
    C(this.arrow, "d", t.sign === 0 ? null : t.sign > 0 ? `M${$(o)} 4V-4M${$(o - 3.2)} -0.8L${$(o)} -4L${$(o + 3.2)} -0.8` : `M${$(o)} -4V4M${$(o - 3.2)} 0.8L${$(o)} 4L${$(o + 3.2)} 0.8`), C(this.text, "x", I.pillPad + n), this.text.textContent = t.text;
  }
  place(t, s, n) {
    C(this.root, "transform", Qt(t, s)), L(this.root, this.look ? n : 0);
  }
}
class Lp {
  shapes;
  constructor(t, s, n, o) {
    this.shapes = [new au(t, s, n, o), new au(t, s, n, o)];
  }
  width(t, s) {
    const n = (o) => o ? Sr(o, s) : 0;
    return t.from === t.to ? n(t.to) : Wt(n(t.from), n(t.to), t.p);
  }
  draw(t, s, n, o, i) {
    vt(t).forEach(([r, a], l) => {
      const c = this.shapes[l];
      c && (c.set(r), c.place(o === "start" ? s : s - c.width, n, a * i));
    });
  }
}
class DS {
  constructor(t, s, n, o, i, r, a, l, c) {
    this.id = n, this.rect = o, this.rows = i;
    const h = o.width, u = o.height, d = At(0, 0, h, u, I.tileRadius);
    this.root = y(t, "g", { class: "rv-chart-tile", "data-id": n, transform: Qt(o.x, o.y) }, s), this.rings = new ye(t, y(t, "g", {}, this.root)), this.fill = y(t, "path", { class: "rv-body", d }, this.root), this.hatch = y(t, "path", { class: "rv-hatch-fill", d, fill: c }, this.root);
    for (let p = 0; p < 2; p++) this.outlines.push({ el: y(t, "path", { class: "rv-outline", d }, this.root), mark: void 0 });
    this.labels = [0, 1].map(() => new Gt(t, this.root, "rv-label", B.tileLabel, l.measure)), this.subs = [0, 1].map(() => new Gt(t, this.root, "rv-sublabel", B.tileSub, l.measure));
    const f = y(t, "g", {}, this.root);
    this.struck = new Vl(t, f, "rv-chart-big rv-chart-struck rv-mono", B.big, l.measure), this.number = new Fo(t, f, "rv-chart-big rv-mono", B.big, l.measure), this.unit = r.unit ? y(t, "text", { class: "rv-chart-unit rv-mono" }, f) : null, this.unit && (this.unit.textContent = r.unit ?? ""), this.space = l.measure.width("0 0", B.unit) - l.measure.width("00", B.unit), this.from = a !== null ? y(t, "text", { class: "rv-chart-from" }, this.root) : null, this.from && (this.from.textContent = a), this.fromWidth = a !== null ? l.measure.width(a, B.from) : 0, this.pill = new Lp(t, this.root, l.measure, !0), this.mark = ho(t, this.root, !1), this.status = Pp(t, this.root, !1), this.badge = new es(t, this.root, l);
  }
  id;
  rect;
  rows;
  root;
  rings;
  fill;
  hatch;
  outlines = [];
  labels;
  subs;
  number;
  struck;
  unit;
  from;
  pill;
  status;
  mark;
  badge;
  fromWidth;
  space;
  shown = 0;
  get bigY() {
    return I.pad + B.tileLabel.line + (this.rows.sub ? B.tileSub.line : 0) + 4;
  }
  textRects() {
    const { x: t, y: s, width: n } = this.rect;
    return [{ x: t + I.pad - 2, y: s + I.pad - 2, width: n - 2 * I.pad + 4, height: this.rect.height - 2 * I.pad + 4 }];
  }
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: s } = this.rect;
    return [this.status.cover((n) => n === "idle" ? null : It.status(n), t, s), this.mark.cover(It.mark, t, s), this.badge.cover(t, s)].filter((n) => n !== null);
  }
  draw(t, s, n) {
    const o = t ? t.visible * Xt(t) : 0;
    if (this.shown = o, L(this.root, o), !t || !s || o <= 0) return;
    const i = this.rect.width, r = this.rect.height, a = Ot(t.status, "off"), l = Ot(t.mark, "removed");
    L(this.fill, 1 - a), L(this.hatch, Ot(t.status, "error")), vt(t.mark).forEach(([p, g], b) => {
      const m = this.outlines[b];
      m && (m.mark !== p && (m.mark = p, C(m.el, "class", ti("rv-outline", p))), L(m.el, g));
    });
    const c = so(a);
    vt(t.label).forEach(([p, g], b) => {
      const m = this.labels[b];
      m && (m.set(p, { x: I.pad, y: I.pad, anchor: "start", width: 1e5, line: B.tileLabel.line }), m.opacity(g), m.strike(l), m.fill(c));
    }), vt(t.sublabel).forEach(([p, g], b) => {
      const m = this.subs[b];
      m && (m.set(p, { x: I.pad, y: I.pad + B.tileLabel.line, anchor: "start", width: 1e5, line: B.tileSub.line }), m.opacity(g));
    });
    const h = this.bigY + B.big.line / 2, u = this.struck.width(s.struck, I.bigGap);
    this.struck.draw(s.struck, I.pad, h, "start");
    const d = this.number.draw(s.number, I.pad + u, h, "start", 1, c);
    this.unit && (C(this.unit, "x", I.pad + u + d + this.space), C(this.unit, "y", h + Te(B.unit.size)), C(this.unit, "style", c === null ? null : `fill: ${c}`));
    const f = this.bigY + B.big.line + 4 + I.pillHeight / 2;
    this.from && (C(this.from, "x", I.pad), C(this.from, "y", f + Te(B.from.size))), this.pill.draw(s.pill, I.pad + this.fromWidth + I.fromGap, f, "start", 1), this.status.draw(t.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(t.mark, { x: 0, y: r, scale: 1 }, 0), this.badge.draw(t.badge, { x: i, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (p) => ({ d: At(-p, -p, i + 2 * p, r + 2 * p, I.tileRadius + p) }));
  }
}
class FS {
  constructor(t, s, n, o, i, r) {
    this.id = o, this.rect = i;
    const { x: a, y: l, width: c, height: h } = i, u = I.radius, d = I.titleBar;
    this.back = y(t, "g", { class: "rv-chart-frame", "data-id": o }, s), this.rings = new ye(t, y(t, "g", {}, this.back)), y(t, "path", { class: "rv-chart-fill", d: At(a, l, c, h, u) }, this.back), y(t, "path", { class: "rv-chart-titlebar", d: `M${$(a + u)} ${$(l)}H${$(a + c - u)}A${u} ${u} 0 0 1 ${$(a + c)} ${$(l + u)}V${$(l + d)}H${$(a)}V${$(l + u)}A${u} ${u} 0 0 1 ${$(a + u)} ${$(l)}Z` }, this.back), y(t, "line", { class: "rv-chart-rule", x1: a, x2: a + c, y1: l + d, y2: l + d }, this.back), this.front = y(t, "g", { class: "rv-chart-frame-top" }, n), this.outlines = [0, 1].map(() => ({ el: y(t, "path", { class: "rv-outline", d: At(a, l, c, h, u) }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new Gt(t, this.front, "rv-chart-title", B.title, r.measure)), this.glyph = ho(t, this.front, !1), this.badge = new es(t, this.front, r);
  }
  id;
  rect;
  back;
  front;
  rings;
  outlines;
  labels;
  glyph;
  badge;
  titleWidth = 0;
  shown = 0;
  titleRect() {
    return { x: this.rect.x + I.titlePadX, y: this.rect.y, width: Math.max(1, this.titleWidth), height: I.titleBar };
  }
  covers() {
    return this.shown <= 0 ? [] : [this.glyph.cover(It.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t) {
    const s = t ? t.visible * Xt(t) : 0;
    if (this.shown = s, L(this.back, s), L(this.front, s), !t || s <= 0) return;
    const { x: n, y: o, width: i, height: r } = this.rect, a = I.titleBar;
    vt(t.mark).forEach(([c, h], u) => {
      const d = this.outlines[u];
      d && (d.mark !== c && (d.mark = c, C(d.el, "class", ti("rv-outline", c))), L(d.el, h));
    });
    const l = Ot(t.mark, "removed");
    vt(t.label).forEach(([c, h], u) => {
      const d = this.labels[u];
      d && (d.set(c, { x: n + I.titlePadX, y: o + (a - B.title.line) / 2, anchor: "start", width: 1e5, line: B.title.line }), d.opacity(h), d.strike(l), d.fill(so(l)), u === 1 && (this.titleWidth = Math.max(0, ...d.lineWidths())));
    }), this.glyph.draw(t.mark, { x: n + I.titlePadX + this.titleWidth + I.markGap + I.markSize / 2, y: o + a / 2, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: n + i - I.badgeInset, y: o + a / 2, scale: 1, align: "end" }), this.rings.draw(t.pulses, (c) => ({ d: At(n - c, o - c, i + 2 * c, r + 2 * c, I.radius + c) }));
  }
}
function jp(e, t) {
  return [0, 1].map(() => ({ el: y(e, "line", { class: "rv-chart-bar-mark" }, t), mark: void 0 }));
}
function Fa(e, t, s, n, o, i) {
  vt(t).forEach(([r, a], l) => {
    const c = e[l];
    c && (c.mark !== r && (c.mark = r, C(c.el, "class", ti("rv-chart-bar-mark", r))), C(c.el, "x1", s), C(c.el, "x2", o), C(c.el, "y1", n), C(c.el, "y2", i), L(c.el, r === null ? 0 : a));
  });
}
class HS {
  constructor(t, s, n, o, i, r, a) {
    this.id = n, this.box = o, this.root = y(t, "g", { class: "rv-chart-legend-entry", "data-id": n }, s), this.rings = new ye(t, y(t, "g", {}, this.root));
    const l = o.y;
    if (r) {
      y(t, "line", { class: `rv-chart-segment rv-chart-stroke-${i}`, x1: o.swatchX, x2: o.swatchX + I.swatch, y1: l, y2: l }, this.root);
      const c = Xl(i, o.swatchX + I.swatch / 2, l, I.pointSize);
      y(t, "path", { class: `rv-chart-look-${i}`, d: c }, this.root), y(t, "path", { class: "rv-chart-outline", d: c }, this.root);
    } else
      y(t, "rect", { class: `rv-chart-look-${i}`, x: o.swatchX, y: l - 5, width: I.swatch, height: 10, rx: 1.5 }, this.root), y(t, "rect", { class: "rv-chart-outline", x: o.swatchX, y: l - 5, width: I.swatch, height: 10, rx: 1.5 }, this.root);
    this.labels = [0, 1].map(() => new Gt(t, this.root, "rv-chart-legend", B.legend, a.measure)), this.bars = jp(t, this.root), this.glyph = ho(t, this.root, !0);
  }
  id;
  box;
  root;
  rings;
  labels;
  bars;
  glyph;
  labelWidth = 0;
  shown = 0;
  covers() {
    return this.shown <= 0 ? [] : [this.glyph.cover(It.mark)].filter((t) => t !== null);
  }
  draw(t) {
    const s = t ? t.visible * Xt(t) : 0;
    if (this.shown = s, L(this.root, s), !t || s <= 0) return;
    const n = this.box, o = Ot(t.mark, "removed");
    vt(t.label).forEach(([a, l], c) => {
      const h = this.labels[c];
      h && (h.set(a, { x: n.labelX, y: n.y - B.legend.line / 2, anchor: "start", width: 1e5, line: B.legend.line }), h.opacity(l), h.strike(o), h.fill(so(o)), c === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    });
    const i = n.cell.y + 1;
    Fa(this.bars, t.mark, n.cell.x + 4, i, n.labelX + this.labelWidth + 2, i), n.markX !== null && this.glyph.draw(t.mark, { x: n.markX, y: n.y, scale: 0.8 }, 0);
    const r = n.cell;
    this.rings.draw(t.pulses, (a) => ({ d: At(r.x - a, r.y - a, r.width + 2 * a, r.height + 2 * a, 4 + a) }));
  }
}
function Xl(e, t, s, n) {
  const o = n / 2;
  if (e === "dark") return `M${$(t - o)} ${$(s - o)}H${$(t + o)}V${$(s + o)}H${$(t - o)}Z`;
  if (e === "accent") {
    const i = o * 1.3;
    return `M${$(t)} ${$(s - i)}L${$(t + i)} ${$(s)}L${$(t)} ${$(s + i)}L${$(t - i)} ${$(s)}Z`;
  }
  return `M${$(t - o)} ${$(s)}A${$(o)} ${$(o)} 0 1 0 ${$(t + o)} ${$(s)}A${$(o)} ${$(o)} 0 1 0 ${$(t - o)} ${$(s)}Z`;
}
class BS {
  constructor(t, s, n, o, i, r) {
    this.id = n, this.box = o, this.horizontal = i, this.root = y(t, "g", { class: "rv-chart-category-entry", "data-id": n }, s), this.rings = new ye(t, y(t, "g", {}, this.root)), this.labels = [0, 1].map(() => new Gt(t, this.root, "rv-chart-category", B.category, r.measure)), this.bars = jp(t, this.root), this.glyph = ho(t, this.root, !0);
  }
  id;
  box;
  horizontal;
  root;
  rings;
  labels;
  bars;
  glyph;
  labelWidth = 0;
  shown = 0;
  labelRect() {
    const t = this.box.cell, s = Math.max(1, this.labelWidth);
    return this.horizontal ? { x: t.x + t.width - 4 - s, y: this.box.centre - B.category.line / 2, width: s, height: B.category.line } : { x: this.box.centre - s / 2, y: t.y + 4, width: s, height: B.category.line };
  }
  covers() {
    return this.shown <= 0 ? [] : [this.glyph.cover(It.mark)].filter((t) => t !== null);
  }
  draw(t) {
    const s = t ? t.visible * Xt(t) : 0;
    if (this.shown = s, L(this.root, s), !t || s <= 0) return;
    const n = this.box.cell, o = Ot(t.mark, "removed");
    vt(t.label).forEach(([r, a], l) => {
      const c = this.labels[l];
      c && (this.horizontal ? c.set(r, { x: n.x + n.width - 4, y: this.box.centre - B.category.line / 2, anchor: "end", width: 1e5, line: B.category.line }) : c.set(r, { x: this.box.centre, y: n.y + 4, anchor: "middle", width: 1e5, line: B.category.line }), c.opacity(a), c.strike(o), c.fill(so(o)), l === 1 && (this.labelWidth = Math.max(0, ...c.lineWidths())));
    });
    const i = this.labelRect();
    if (this.horizontal) {
      const r = n.x + 1.5;
      Fa(this.bars, t.mark, r, this.box.band.y + 4, r, this.box.band.y + this.box.band.height - 4), this.glyph.draw(t.mark, { x: n.x + I.glyph / 2 + 1, y: this.box.centre, scale: 0.8 }, 0);
    } else {
      const r = n.y + n.height - 2;
      Fa(this.bars, t.mark, i.x - 4, r, i.x + i.width + 4, r), this.glyph.draw(t.mark, { x: i.x - 10, y: r, scale: 0.8 }, 0);
    }
    this.rings.draw(t.pulses, (r) => ({ d: At(n.x + 2 - r, n.y + 1 - r, n.width - 4 + 2 * r, n.height - 2 + 2 * r, 4 + r) }));
  }
}
class US {
  constructor(t, s, n, o, i, r, a, l) {
    this.id = o, this.box = i, this.ends = r, this.marked = a, this.root = y(t, "g", { class: "rv-chart-threshold-entry", "data-id": o }, s), this.rings = new ye(t, y(t, "g", {}, this.root)), this.lines = [0, 1].map(() => ({ el: y(t, "line", { class: "rv-chart-threshold", ...r }, this.root), mark: void 0 })), this.labelRoot = y(t, "g", { "data-id": o }, n), this.labels = [0, 1].map(() => new Gt(t, this.labelRoot, "rv-chart-threshold-label", B.threshold, l.measure)), this.glyph = ho(t, this.labelRoot, !0);
  }
  id;
  box;
  ends;
  marked;
  root;
  rings;
  lines;
  labels;
  glyph;
  labelRoot;
  labelWidth = 0;
  shown = 0;
  textX() {
    const { label: t } = this.box, s = this.marked ? I.glyph : 0;
    return t.anchor === "start" ? t.x + s : t.x;
  }
  labelRect() {
    const t = Math.max(1, this.labelWidth);
    return { x: this.box.label.anchor === "start" ? this.textX() : this.textX() - t, y: this.box.label.y - B.threshold.line / 2, width: t, height: B.threshold.line };
  }
  covers() {
    return this.shown <= 0 ? [] : [this.glyph.cover(It.mark)].filter((t) => t !== null);
  }
  draw(t) {
    const s = t ? t.visible * Xt(t) : 0;
    if (this.shown = s, L(this.root, s), L(this.labelRoot, s), !t || s <= 0) return;
    vt(t.mark).forEach(([h, u], d) => {
      const f = this.lines[d];
      f && (f.mark !== h && (f.mark = h, C(f.el, "class", ti("rv-chart-threshold", h))), L(f.el, u));
    });
    const n = Ot(t.mark, "removed"), { label: o } = this.box;
    vt(t.label).forEach(([h, u], d) => {
      const f = this.labels[d];
      f && (f.set(h, { x: this.textX(), y: o.y - B.threshold.line / 2, anchor: o.anchor, width: 1e5, line: B.threshold.line }), f.opacity(u), f.strike(n), d === 1 && (this.labelWidth = Math.max(0, ...f.lineWidths())));
    });
    const i = this.labelRect();
    this.glyph.draw(t.mark, { x: (o.anchor === "start", i.x - I.glyph / 2), y: o.y, scale: 0.8 }, 0);
    const { x1: r, y1: a, x2: l, y2: c } = this.ends;
    this.rings.draw(t.pulses, (h) => ({ d: At(Math.min(r, l) - h, Math.min(a, c) - h, Math.abs(l - r) + 2 * h, Math.abs(c - a) + 2 * h, h) }));
  }
}
function Io(e, t, s) {
  const n = ns(e.plot, e.axis, t.start), o = ns(e.plot, e.axis, t.end);
  if (s === "point") {
    const i = I.pointSize / 2 + 1;
    return { x: e.centre - i, y: o - i, width: 2 * i, height: 2 * i };
  }
  return e.plot.horizontal ? { x: Math.min(n, o), y: e.centre - e.thick / 2, width: Math.abs(o - n), height: e.thick } : { x: e.centre - e.thick / 2, y: Math.min(n, o), width: e.thick, height: Math.abs(o - n) };
}
function Ms(e, t) {
  return { x: e.centre, y: ns(e.plot, e.axis, t) };
}
function lu(e, t, s, n) {
  const o = y(e, "path", { class: `rv-chart-look-${s}` }, t), i = n === null ? null : y(e, "path", { fill: n }, t), r = [0, 1].map(() => y(e, "path", { class: "rv-chart-halo" }, t)), a = [0, 1].map(() => ({ el: y(e, "path", { class: "rv-chart-outline" }, t), mark: void 0 }));
  return { fill: o, hatch: i, halos: r, outlines: a };
}
function cu(e, t, s, n, o) {
  C(e.fill, "d", t), L(e.fill, t === null ? 0 : s), e.hatch && (C(e.hatch, "d", t), L(e.hatch, t === null ? 0 : s * o)), vt(n).forEach(([i, r], a) => {
    const l = e.outlines[a], c = e.halos[a];
    !l || !c || (l.mark !== i && (l.mark = i, C(l.el, "class", ti("rv-chart-outline", i))), C(l.el, "d", t), C(c, "d", i === null ? null : t), L(l.el, t === null ? 0 : r * s), L(c, t === null || i === null ? 0 : r * s));
  });
}
function Np(e, t) {
  return Math.abs(e) > Math.abs(t) && Math.sign(e) * Math.sign(t) >= 0;
}
function Yl(e, t) {
  let s = e;
  for (const n of t) {
    if (!Np(n.at, e)) continue;
    const o = e + (n.at - e) * (n.leaving ? n.opacity : 1);
    Math.abs(o) > Math.abs(s) && (s = o);
  }
  return s;
}
class Wp {
  fill;
  halo;
  line;
  point;
  segments;
  constructor(t, s, n) {
    this.fill = y(t, "path", { class: "rv-chart-ghost-fill" }, s), this.segments = [0, 1].map(() => y(t, "line", { class: "rv-chart-ghost-segment" }, s)), this.point = y(t, "path", { class: "rv-chart-ghost-point" }, s), this.halo = y(t, "line", { class: "rv-chart-ghost-halo" }, n), this.line = y(t, "line", { class: "rv-chart-ghost" }, n);
  }
  hide() {
    for (const t of [this.fill, this.halo, this.line, this.point, ...this.segments]) L(t, 0);
  }
  bar(t, s, n) {
    const o = ns(t.plot, t.axis, s.at), i = t.thick / 2 + 3, r = t.plot.horizontal ? { x1: o, x2: o, y1: t.centre - i, y2: t.centre + i } : { x1: t.centre - i, x2: t.centre + i, y1: o, y2: o };
    for (const c of [this.halo, this.line])
      C(c, "x1", r.x1), C(c, "x2", r.x2), C(c, "y1", r.y1), C(c, "y2", r.y2), L(c, s.opacity);
    const a = n ?? 0, l = Np(s.at, a);
    l && C(this.fill, "d", Zp(Io(t, { start: a, end: s.at }, "bar"))), L(this.fill, l ? s.opacity : 0), L(this.point, 0);
    for (const c of this.segments) L(c, 0);
  }
  pointGhost(t, s, n, o) {
    const i = Ms(t, s.at);
    C(this.point, "d", Xl(n, i.x, i.y, I.pointSize)), L(this.point, s.opacity), this.segments.forEach((r, a) => {
      const l = s.neighbours[a], c = l ? o(l.category) : void 0;
      if (!l || !c) {
        L(r, 0);
        return;
      }
      const h = Ms(c, l.at);
      C(r, "x1", i.x), C(r, "y1", i.y), C(r, "x2", h.x), C(r, "y2", h.y), L(r, s.opacity);
    });
    for (const r of [this.fill, this.halo, this.line]) L(r, 0);
  }
}
function Zp(e) {
  return `M${$(e.x)} ${$(e.y)}H${$(e.x + e.width)}V${$(e.y + e.height)}H${$(e.x)}Z`;
}
class VS {
  constructor(t, s, n, o, i, r, a, l, c, h) {
    this.doc = t, this.id = n, this.mode = o, this.place = i, this.look = r, this.places = a, this.env = c, this.root = y(t, "g", { class: "rv-chart-value-entry", "data-id": n }, s.body), this.rings = new ye(t, y(t, "g", {}, this.root)), this.under = y(t, "g", {}, s.under), this.over = y(t, "g", {}, s.over), this.then = lu(t, this.root, r, o === "point" ? null : h), this.main = lu(t, this.root, r, o === "point" ? null : h), this.glyphs = y(t, "g", {}, s.labels), this.mark = ho(t, this.glyphs, !0), this.status = Pp(t, this.glyphs, !0), this.label = y(t, "g", {}, s.labels), this.struck = new Vl(t, this.label, "rv-chart-value rv-chart-struck rv-mono", B.value, c.measure), this.text = new Fo(t, this.label, "rv-chart-value rv-mono", B.value, c.measure), this.thenText = new Fo(t, this.label, "rv-chart-value rv-mono", B.value, c.measure), this.pill = l ? new Lp(t, this.label, c.measure, !1) : null;
  }
  doc;
  id;
  mode;
  place;
  look;
  places;
  env;
  root;
  rings;
  ghosts = [];
  main;
  then;
  status;
  mark;
  label;
  struck;
  text;
  thenText;
  pill;
  shown = 0;
  rowRect = null;
  under;
  over;
  glyphs;
  ghost(t) {
    for (; this.ghosts.length <= t; ) this.ghosts.push(new Wp(this.doc, this.under, this.over));
    return this.ghosts[t];
  }
  covers() {
    return this.shown <= 0 ? [] : [this.status.cover((t) => t === "idle" ? null : It.status(t)), this.mark.cover(It.mark)].filter((t) => t !== null);
  }
  pathOf(t) {
    if (t === null) return null;
    if (this.mode === "point") {
      const n = Ms(this.place, t.end);
      return Xl(this.look, n.x, n.y, I.pointSize);
    }
    const s = Io(this.place, t, "bar");
    return s.width <= 0.01 && s.height <= 0.01 ? null : Zp(s);
  }
  draw(t) {
    const s = t.object, n = t.frame, o = s ? Xt({ dim: s.dim }) : 1, i = n !== void 0 && (n.now !== null || n.then !== null || n.ghosts.length > 0 || n.struck.length > 0);
    this.shown = s && n && n.now !== null ? o : 0;
    for (const c of [this.root, this.under, this.over, this.label, this.glyphs]) L(c, i ? o : 0);
    if (!s || !n || !i) {
      this.rowRect = null;
      return;
    }
    const r = Ot(s.status, "error");
    cu(this.main, this.pathOf(n.now), n.nowOpacity, n.mark, r), cu(this.then, this.pathOf(n.then), n.thenOpacity, n.mark, r), n.ghosts.forEach((c, h) => {
      this.mode === "point" ? this.ghost(h).pointGhost(this.place, c, this.look, t.neighbour) : this.ghost(h).bar(this.place, c, n.now?.end ?? null);
    });
    for (let c = n.ghosts.length; c < this.ghosts.length; c++) this.ghost(c).hide();
    const a = n.now ?? n.then;
    if (L(this.glyphs, a ? o * (this.mode === "point" ? n.now ? n.nowOpacity : n.thenOpacity : s.visible) : 0), !a) {
      L(this.label, 0), this.rowRect = null;
      return;
    }
    this.mode === "segment" ? this.drawSegmentGlyphs(n, s, t.busyPhase) : this.mode === "point" ? this.drawPointRow(n, s, t.busyPhase) : this.drawBarRow(n, s, t);
    const l = n.now;
    if (l) {
      const c = Io(this.place, l, this.mode === "point" ? "point" : "bar");
      this.rings.draw(s.pulses, (h) => ({ d: At(c.x - h, c.y - h, c.width + 2 * h, c.height + 2 * h, (this.mode === "point" ? c.width / 2 : 2) + h) }));
    } else this.rings.draw([], () => ({ d: "" }));
  }
  drawSegmentGlyphs(t, s, n) {
    L(this.label, 0), this.rowRect = null;
    const o = t.now;
    if (!o) return;
    const i = Io(this.place, o, "bar"), r = (this.places.status ? 1 : 0) + (this.places.mark ? 1 : 0), a = i.x + i.width / 2, l = i.y + i.height / 2, c = this.place.plot.horizontal;
    let h = -((r - 1) * I.glyph) / 2;
    const u = () => {
      const d = h;
      return h += I.glyph, c ? { x: a + d, y: l } : { x: a + d, y: l };
    };
    this.places.status && this.status.draw(s.status, { ...u(), scale: 1 }, n), this.places.mark && this.mark.draw(t.mark, { ...u(), scale: 1 }, 0);
  }
  drawPointRow(t, s, n) {
    const o = t.now ?? t.then;
    if (!o) return;
    const i = Ms(this.place, o.end);
    let r = i.y - I.pointSize / 2 - 3;
    const a = (this.places.status ? 1 : 0) + (this.places.mark ? 1 : 0);
    if (a > 0) {
      const p = r - I.glyph / 2;
      let g = i.x - (a - 1) * I.glyph / 2;
      this.places.status && (this.status.draw(s.status, { x: g, y: p, scale: 1 }, n), g += I.glyph), this.places.mark && this.mark.draw(t.mark, { x: g, y: p, scale: 1 }, 0), r -= I.glyph;
    }
    const l = r - B.value.line / 2, c = Ot(s.status, "off"), h = this.struck.width(t.struck, I.gap), u = this.measureTween(t.text), d = h + u, f = i.x - d / 2;
    this.struck.draw(t.struck, f, l, "start"), this.text.draw(t.text, f + h, l, "start", t.textOpacity, so(c)), this.thenText.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0), this.rowRect = { x: f, y: l - B.value.line / 2, width: d, height: B.value.line };
  }
  measureTween(t) {
    return Ul(t, (s) => s === null ? 0 : this.env.measure.width(s, B.value));
  }
  rowOf(t, s, n, o) {
    const i = this.place.plot.horizontal, r = ns(this.place.plot, this.place.axis, t.end), a = t.end < t.start, l = this.places.status ? I.glyph : 0, c = l + (this.places.mark ? I.glyph : 0), h = this.struck.width(n, I.gap), u = this.measureTween(s), d = o && this.pill ? this.pill.width(o.look, this.env.measure) : 0, f = c + h + u + (d > 0 ? I.gap + d : 0), p = i ? this.place.centre : r + (a ? 1 : -1) * (4 + I.rowHeight / 2), g = Math.max(B.value.line, c > 0 ? I.glyph : 0, d > 0 ? I.pillHeight : 0);
    if (i && a) {
      const x = r - I.gap, M = x - c - u;
      return { statusX: x - I.glyph / 2, markX: x - l - I.glyph / 2, struckX: M - h, textX: M, pillX: M - h - (d > 0 ? I.gap + d : 0), y: p, rect: { x: x - f, y: p - g / 2, width: f, height: g } };
    }
    const b = i ? r + I.gap : this.place.centre - f / 2, m = b + c + h;
    return { statusX: b + I.glyph / 2, markX: b + l + I.glyph / 2, struckX: b + c, textX: m, pillX: m + u + I.gap, y: p, rect: { x: b, y: p - g / 2, width: f, height: g } };
  }
  held(t, s) {
    return this.mode === "bar" ? { ...t, end: Yl(t.end, s.ghosts) } : t;
  }
  labelRect(t, s) {
    const n = t.now;
    if (!n || this.mode === "segment") return null;
    if (this.mode === "point") {
      const o = Ms(this.place, n.end), i = (this.places.status ? 1 : 0) + (this.places.mark ? 1 : 0), r = (i > 0 ? I.glyph : 0) + (t.textOpacity > 0 ? B.value.line : 0);
      if (r <= 0) return null;
      const a = Math.max(i * I.glyph, t.textOpacity > 0 ? this.struck.width(t.struck, I.gap) + this.measureTween(t.text) : 0);
      return { x: o.x - a / 2, y: o.y - I.pointSize / 2 - 3 - r, width: a, height: r };
    }
    return this.rowOf(this.held(n, t), t.text, t.struck, s).rect;
  }
  drawBarRow(t, s, n) {
    const o = so(Ot(s.status, "off")), i = t.now ? this.held(t.now, t) : null;
    if (i) {
      const a = this.rowOf(i, t.text, t.struck, n.pill);
      this.places.status && this.status.draw(s.status, { x: a.statusX, y: a.y, scale: 1 }, n.busyPhase), this.places.mark && this.mark.draw(t.mark, { x: a.markX, y: a.y, scale: 1 }, 0), this.struck.draw(t.struck, a.struckX, a.y, "start");
      const l = (h) => this.rowOf(i, { from: h, to: h, p: 1 }, t.struck, n.pill).textX, c = this.place.plot.horizontal ? [a.textX, a.textX] : [l(t.text.from), l(t.text.to)];
      this.text.draw(t.text, c, a.y, "start", t.then ? t.nowOpacity : t.textOpacity, o), this.pill && n.pill && this.pill.draw(n.pill.look, a.pillX, a.y, "start", n.pill.opacity), this.rowRect = a.rect;
    } else
      this.struck.draw([], 0, 0, "start"), this.text.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0), this.pill && this.pill.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0), this.rowRect = null;
    const r = t.then;
    if (r) {
      const a = { from: t.text.from, to: t.text.from, p: 1 }, l = this.rowOf(r, a, [], null);
      this.thenText.draw(a, l.textX, l.y, "start", t.thenOpacity, o);
    } else this.thenText.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0);
  }
}
class XS {
  constructor(t, s, n, o, i) {
    this.doc = t, this.category = n, this.place = o, this.env = i, this.root = y(t, "g", { class: "rv-chart-sum" }, s.labels), this.under = y(t, "g", {}, s.under), this.over = y(t, "g", {}, s.over), this.struck = new Vl(t, this.root, "rv-chart-value rv-chart-struck rv-mono", B.value, i.measure), this.text = new Fo(t, this.root, "rv-chart-value rv-mono", B.value, i.measure), this.thenText = new Fo(t, this.root, "rv-chart-value rv-mono", B.value, i.measure);
  }
  doc;
  category;
  place;
  env;
  root;
  struck;
  text;
  thenText;
  ghosts = [];
  under;
  over;
  rowRect = null;
  width(t) {
    return Ul(t, (s) => s === null ? 0 : this.env.measure.width(s, B.value));
  }
  spot(t, s) {
    const n = ns(this.place.plot, this.place.axis, t);
    return this.place.plot.horizontal ? { x: n + I.gap, y: this.place.centre } : { x: this.place.centre - s / 2, y: n - 4 - I.rowHeight / 2 };
  }
  draw(t) {
    const s = t ? Xt({ dim: t.dim }) : 1;
    for (const o of [this.root, this.under, this.over]) L(o, t ? s : 0);
    if (!t) return;
    t.ghosts.forEach((o, i) => {
      for (; this.ghosts.length <= i; ) this.ghosts.push(new Wp(this.doc, this.under, this.over));
      this.ghosts[i].bar(this.place, o, t.end);
    });
    for (let o = t.ghosts.length; o < this.ghosts.length; o++) this.ghosts[o].hide();
    if (t.end === null)
      this.struck.draw([], 0, 0, "start"), this.text.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0), this.rowRect = null;
    else {
      const o = this.struck.width(t.struck, I.gap), i = this.width(t.text), r = Yl(t.end, t.ghosts), a = this.spot(r, o + i), l = (c) => this.spot(r, o + this.width({ from: c, to: c, p: 1 })).x + o;
      this.struck.draw(t.struck, a.x, a.y, "start"), this.text.draw(t.text, [l(t.text.from), l(t.text.to)], a.y, "start", t.opacity), this.rowRect = { x: a.x, y: a.y - B.value.line / 2, width: o + i, height: B.value.line };
    }
    const n = t.then;
    if (n) {
      const o = { from: n.text, to: n.text, p: 1 }, i = this.spot(n.end, this.width(o));
      this.thenText.draw(o, i.x, i.y, "start", n.opacity);
    } else this.thenText.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0);
  }
}
class YS {
  constructor(t, s, n, o, i) {
    this.series = n, this.look = o, this.categories = i, this.root = y(t, "g", { class: "rv-chart-series-line" }, s);
    const r = Math.max(0, i.length - 1);
    this.then = Array.from({ length: r }, () => y(t, "line", { class: `rv-chart-segment rv-chart-stroke-${o}` }, this.root)), this.now = Array.from({ length: r }, () => y(t, "line", { class: `rv-chart-segment rv-chart-stroke-${o}` }, this.root));
  }
  series;
  look;
  categories;
  root;
  now;
  then;
  draw(t, s, n) {
    const o = (i, r, a, l) => {
      C(i, "x1", r.x), C(i, "y1", r.y), C(i, "x2", a.x), C(i, "y2", a.y), L(i, l);
    };
    for (let i = 0; i < this.now.length; i++) {
      const r = t[i], a = t[i + 1], l = s[i], c = s[i + 1], h = this.now[i], u = this.then[i], d = Xt({ dim: Math.max(n[i] ?? 0, n[i + 1] ?? 0) });
      if (!r || !a || !l || !c) {
        L(h, 0), L(u, 0);
        continue;
      }
      if (r.now && a.now ? o(h, Ms(l, r.now.end), Ms(c, a.now.end), Math.min(r.nowOpacity, a.nowOpacity) * d) : L(h, 0), r.then || a.then) {
        const f = r.then ?? r.now, p = a.then ?? a.now;
        f && p ? o(u, Ms(l, f.end), Ms(c, p.end), Math.min(r.then ? r.thenOpacity : r.nowOpacity, a.then ? a.thenOpacity : a.nowOpacity) * d) : L(u, 0);
      } else L(u, 0);
    }
  }
}
const qS = 8, xi = xt.textAnchorRoom;
class KS {
  constructor(t, s) {
    this.engine = t, this.env = s;
    const n = s.document, o = t.model;
    this.model = o, this.titled = o.scene.steps.some((S) => S.title !== void 0), this.layout = Tp(o, t.states, t.axis, s.measure, s.aspect), this.element = y(n, "g", { class: "rv-scene rv-chart-scene" });
    const i = y(n, "defs", {}, this.element), r = `${s.idPrefix}-chart-hatch`;
    this.pattern = y(n, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, i), y(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-chart-hatch-line" }, this.pattern);
    const a = `${s.idPrefix}-chart-tile-hatch`, l = y(n, "pattern", { id: a, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, i);
    y(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, l), this.world = y(n, "g", { class: "rv-world" }, this.element), this.content = y(n, "g", { class: "rv-content" }, this.world);
    const c = () => y(n, "g", {}, this.content), h = c(), u = c(), d = c(), f = c(), p = c(), g = c(), b = c(), m = c(), x = c(), M = c(), w = c(), v = c();
    for (const S of o.tiles) {
      const z = this.layout.tiles.get(S.id);
      if (!z) continue;
      const O = S.before !== void 0 ? `from ${Fe(Bt(S.before), S.unit)}` : null;
      this.tiles.set(S.id, new DS(n, w, S.id, z.rect, this.layout.tileRows, S, O, s, `url(#${a})`));
    }
    const k = this.layout.plot, E = this.layout.axis;
    if (o.plot && k && E) {
      this.frameView = new FS(n, h, v, o.plot.id, k.frame, s), this.axisGroup = y(n, "g", { class: "rv-chart-axes" }, u), this.drawAxis(n, this.axisGroup, k, E);
      for (const z of o.series) {
        const O = k.legend.get(z.id);
        O && this.legend.set(z.id, new HS(n, x, z.id, O, o.looks.get(z.id) ?? "dark", o.kind === "line", s));
      }
      for (const z of o.categories) {
        const O = k.categories.get(z.id);
        O && this.categories.set(z.id, new BS(n, M, z.id, O, k.horizontal, s));
      }
      for (const z of o.thresholds) {
        const O = k.thresholds.get(z.id);
        if (!O) continue;
        const R = k.horizontal ? { x1: O.pos, x2: O.pos, y1: k.area.y, y2: k.area.y + k.area.height } : { x1: k.area.x, x2: k.area.x + k.area.width, y1: O.pos, y2: O.pos };
        this.thresholds.set(z.id, new US(n, g, m, z.id, O, R, this.markedEver(z.id), s));
      }
      const S = o.stacked ? "segment" : o.kind === "line" ? "point" : "bar";
      for (const z of o.values) {
        const O = { plot: k, axis: E, centre: tS(o, k, z.series, z.category), thick: k.thick };
        this.placements.set(z.id, O);
        const R = o.delta?.after === z.series;
        this.values.set(z.id, new VS(n, { under: d, body: p, over: b, labels: m }, z.id, S, O, o.looks.get(z.series) ?? "dark", this.layout.places.get(z.id) ?? { status: !1, mark: !1 }, R, s, `url(#${r})`));
      }
      if (o.stacked)
        for (const z of o.categories) {
          const O = k.categories.get(z.id)?.centre ?? 0;
          this.sums.set(z.id, new XS(n, { under: d, over: b, labels: m }, z.id, { plot: k, axis: E, centre: O, thick: k.thick }, s));
        }
      if (o.kind === "line")
        for (const z of o.series) this.lines.push(new YS(n, f, z.id, o.looks.get(z.id) ?? "dark", o.categories.map((O) => O.id)));
    }
  }
  engine;
  env;
  element;
  world;
  content;
  layout;
  model;
  pattern;
  tiles = /* @__PURE__ */ new Map();
  frameView = null;
  axisGroup = null;
  legend = /* @__PURE__ */ new Map();
  categories = /* @__PURE__ */ new Map();
  thresholds = /* @__PURE__ */ new Map();
  values = /* @__PURE__ */ new Map();
  sums = /* @__PURE__ */ new Map();
  lines = [];
  placements = /* @__PURE__ */ new Map();
  settledCache = /* @__PURE__ */ new Map();
  obstacleCache = /* @__PURE__ */ new Map();
  tickRects = [];
  titled;
  zoom = NaN;
  markedEver(t) {
    return this.model.index.get(t)?.change !== null || this.model.scene.steps.some((s) => s.mark?.[t] !== void 0 && s.mark[t] !== "none");
  }
  drawAxis(t, s, n, o) {
    const i = this.model.unit, r = n.area, a = o.ticks.length - 1, l = ns(n, o, 0);
    if (n.horizontal) {
      const c = r.y + r.height;
      y(t, "line", { class: "rv-chart-axis", x1: n.axisFrom, x2: n.axisTo, y1: c, y2: c }, s), o.ticks.forEach((h, u) => {
        const d = ns(n, o, h.value);
        y(t, "line", { class: "rv-chart-axis", x1: d, x2: d, y1: c, y2: c + 4 }, s);
        const f = y(t, "text", { class: "rv-chart-tick rv-mono", x: d, y: c + 4 + B.tick.line / 2 + Te(B.tick.size), "text-anchor": u === a && i ? "start" : "middle" }, s), p = this.env.measure.width(h.text, B.tick), g = d - p / 2;
        u === a && i && C(f, "x", g), f.textContent = u === a ? Fe(h.text, i) : h.text, this.tickRects.push({ x: g - 2, y: c + 4, width: this.env.measure.width(f.textContent, B.tick) + 4, height: B.tick.line });
      }), y(t, "line", { class: "rv-chart-baseline", x1: l, x2: l, y1: r.y, y2: c }, s);
    } else {
      const c = r.x;
      y(t, "line", { class: "rv-chart-axis", x1: c, x2: c, y1: n.axisFrom, y2: n.axisTo }, s), o.ticks.forEach((h, u) => {
        const d = ns(n, o, h.value);
        y(t, "line", { class: "rv-chart-axis", x1: c - 4, x2: c, y1: d, y2: d }, s);
        const f = y(t, "text", { class: "rv-chart-tick rv-mono", x: c - 7, y: d + Te(B.tick.size), "text-anchor": "end" }, s);
        f.textContent = u === a ? Fe(h.text, i) : h.text;
        const p = this.env.measure.width(f.textContent, B.tick);
        this.tickRects.push({ x: c - 9 - p, y: d - B.tick.line / 2, width: p + 4, height: B.tick.line });
      }), y(t, "line", { class: "rv-chart-baseline", x1: c, x2: r.x + r.width, y1: l, y2: l }, s);
    }
  }
  fits(t) {
    return String(_p(t)) === this.layout.key;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  settled(t) {
    const s = Math.min(this.engine.stepCount - 1, Math.max(-1, t));
    let n = this.settledCache.get(s);
    return n || (n = Za(this.model, this.engine.machine, s, 0, "full", s >= 0), this.settledCache.set(s, n)), n;
  }
  pillOf(t, s) {
    const n = this.model.valueOf.get(s);
    if (!n || this.model.delta?.after !== n.series) return null;
    const o = t.pills.get(n.category);
    return o ? { look: o.look, opacity: o.opacity } : null;
  }
  valueRect(t, s) {
    const n = this.values.get(t), o = s.values.get(t);
    if (!(!n || !o?.now))
      return Io(n.place, o.now, n.mode === "point" ? "point" : "bar");
  }
  valueRegion(t, s) {
    const n = this.valueRect(t, s), o = this.values.get(t), i = s.values.get(t);
    if (!n || !o || !i) return;
    const r = o.labelRect(i, this.pillOf(s, t)), a = o.mode === "segment" ? this.sumRect(this.model.valueOf.get(t)?.category ?? "", s) : null;
    return ce([n, ...r ? [r] : [], ...a ? [a] : []]);
  }
  sumRect(t, s) {
    const n = s.sums.get(t), o = this.layout.plot, i = this.layout.axis;
    if (!n || n.end === null || !o || !i) return null;
    const r = n.text.to ?? "", a = n.struck.map((u) => this.env.measure.width(u.text, B.value) + I.gap), l = this.env.measure.width(r, B.value) + Math.max(0, ...a), c = o.categories.get(t)?.centre ?? 0, h = ns(o, i, Yl(n.end, n.ghosts));
    return o.horizontal ? { x: h + I.gap, y: c - B.value.line / 2, width: l, height: B.value.line } : { x: c - l / 2, y: h - 4 - I.rowHeight / 2 - B.value.line / 2, width: l, height: B.value.line };
  }
  withAxis(t) {
    const s = this.layout.plot;
    if (!t || !s || this.tickRects.length === 0) return t;
    const n = s.area;
    return t.x < n.x + n.width && t.x + t.width > n.x && t.y < n.y + n.height && t.y + t.height > n.y ? ce([t, ...this.tickRects]) : t;
  }
  titleRects(t) {
    const s = this.layout.plot, n = this.model;
    if (!s || !n.plot) return [];
    const o = s.frame, i = this.env.measure.width(t.objects.get(n.plot.id)?.label ?? "", B.title), r = [{ x: o.x + I.titlePadX - 2, y: o.y + 6, width: i + 4 + I.markSize, height: I.titleBar - 12 }], a = t.objects.get(n.plot.id)?.badge ?? null;
    return a !== null && r.push({ x: o.x + o.width - I.badgeInset + 8 - qt(a, this.env.measure), y: o.y + I.titleBar / 2 - 10, width: qt(a, this.env.measure), height: 20 }), r;
  }
  headRects(t) {
    const s = [];
    for (const [o, i] of this.layout.tiles) {
      if (!t.drawn.has(o)) continue;
      s.push(i.rect);
      const r = t.objects.get(o)?.badge ?? null;
      r !== null && s.push({ x: i.rect.x + i.rect.width + 8 - qt(r, this.env.measure), y: i.rect.y - 10, width: qt(r, this.env.measure), height: 20 });
    }
    const n = this.layout.plot;
    if (n && this.model.plot && t.drawn.has(this.model.plot.id)) {
      s.push(...this.titleRects(t));
      for (const [o, i] of n.legend) t.drawn.has(o) && s.push(i.cell);
    }
    return s;
  }
  lift(t, s) {
    if (!this.titled) return t;
    const n = this.headRects(s).filter((o) => o.y < t.y);
    return n.length === 0 ? t : ce([t, ...n]);
  }
  regionOf(t, s, n) {
    const o = this.model.typeOf(t), i = this.layout.plot;
    switch (o) {
      case "tile":
        return this.layout.tiles.get(t)?.rect;
      case "plot":
        return i?.frame;
      case "series": {
        const r = i?.legend.get(t)?.cell, a = this.model.valuesOfSeries(t).filter((l) => n.drawn.has(l.id)).flatMap((l) => {
          const c = this.valueRegion(l.id, s);
          return c ? [c] : [];
        });
        return r ? ce([r, ...a]) : void 0;
      }
      case "category": {
        const r = i?.categories.get(t);
        if (!r) return;
        const a = this.model.valuesOfCategory(t).filter((c) => n.drawn.has(c.id)).flatMap((c) => {
          const h = this.valueRegion(c.id, s);
          return h ? [h] : [];
        }), l = this.sumRect(t, s);
        return ce([r.band, r.cell, ...a, ...l ? [l] : []]);
      }
      case "value":
        return this.valueRegion(t, s);
      case "threshold": {
        const r = this.thresholds.get(t);
        if (!r) return;
        const { x1: a, y1: l, x2: c, y2: h } = r.ends;
        return ce([{ x: Math.min(a, c), y: Math.min(l, h), width: Math.abs(c - a), height: Math.abs(h - l) }, this.thresholdLabel(r, n)]);
      }
      default:
        return;
    }
  }
  thresholdLabel(t, s) {
    const n = s.objects.get(t.id)?.label ?? "", o = this.env.measure.width(n, B.threshold);
    return { x: t.box.label.anchor === "start" ? t.textX() : t.textX() - o, y: t.box.label.y - B.threshold.line / 2, width: o, height: B.threshold.line };
  }
  bounds(t, s) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const n = this.settled(s.step), o = this.state(s.step), i = t.ids.flatMap((r) => {
      const a = this.withAxis(this.regionOf(r, n, o));
      return a ? [a] : [];
    });
    return i.length === 0 ? this.bounds({ kind: "all" }, s) : { rect: this.lift(mt(ce(i), qS), o), scale: 1 };
  }
  anchor(t, s) {
    const n = this.model.typeOf(t), o = this.state(s.step), i = s.frame ?? this.settled(s.step), r = this.layout.plot;
    switch (n) {
      case "tile":
        return this.layout.tiles.get(t)?.rect;
      case "plot": {
        const a = this.frameView?.titleRect();
        return a ? { x: a.x - xi, y: a.y + 4, width: a.width + 2 * xi, height: a.height - 8 } : r?.frame;
      }
      case "series":
        return r?.legend.get(t)?.cell;
      case "category": {
        const a = this.categories.get(t);
        return a ? mt(a.labelRect(), xi) : void 0;
      }
      case "value": {
        if (this.values.get(t)?.mode === "segment") {
          const l = this.valueRect(t, i) ?? this.valueRect(t, this.settled(s.step));
          return l ? this.layout.plot?.horizontal ? { x: l.x + l.width / 2 - 2, y: l.y + l.height, width: 4, height: 2 } : { x: l.x + l.width, y: l.y + l.height / 2 - 2, width: 2, height: 4 } : void 0;
        }
        return this.valueRegion(t, i) ?? this.valueRegion(t, this.settled(s.step));
      }
      case "threshold": {
        const a = this.thresholds.get(t);
        return a ? mt(this.thresholdLabel(a, o), xi) : void 0;
      }
      default:
        return;
    }
  }
  obstacles(t) {
    const s = this.obstacleCache.get(t);
    if (s) return s;
    const n = this.state(t), o = this.settled(t), i = [], r = [];
    for (const [h, u] of this.tiles) {
      if (!n.drawn.has(h)) continue;
      i.push(...u.textRects());
      const d = n.objects.get(h)?.badge ?? null;
      d !== null && i.push({ x: u.rect.x + u.rect.width + 8 - qt(d, this.env.measure), y: u.rect.y - 10, width: qt(d, this.env.measure), height: 20 });
    }
    const a = this.layout.plot, l = this.model;
    if (a && l.plot && n.drawn.has(l.plot.id)) {
      const h = a.frame;
      r.push([{ x: h.x, y: h.y }, { x: h.x + h.width, y: h.y }, { x: h.x + h.width, y: h.y + h.height }, { x: h.x, y: h.y + h.height }, { x: h.x, y: h.y }]), i.push(...this.titleRects(n));
      const u = a.area;
      i.push(...this.tickRects), a.horizontal ? r.push([{ x: a.axisFrom, y: u.y + u.height }, { x: a.axisTo, y: u.y + u.height }]) : r.push([{ x: u.x, y: a.axisFrom }, { x: u.x, y: a.axisTo }]);
      for (const [d, f] of a.legend) n.drawn.has(d) && i.push(f.cell);
      for (const [d, f] of this.categories) {
        if (!n.drawn.has(d)) continue;
        const p = n.objects.get(d)?.label ?? "", g = this.env.measure.width(p, B.category);
        i.push(a.horizontal ? { x: f.box.cell.x + f.box.cell.width - 4 - g, y: f.box.centre - B.category.line / 2, width: g, height: B.category.line } : { x: f.box.centre - g / 2, y: f.box.cell.y + 4, width: g, height: B.category.line });
      }
      for (const [d, f] of this.thresholds) {
        if (!n.drawn.has(d)) continue;
        i.push(mt(this.thresholdLabel(f, n), 2));
        const { x1: p, y1: g, x2: b, y2: m } = f.ends;
        r.push([{ x: p, y: g }, { x: b, y: m }]);
      }
      for (const [d, f] of this.values) {
        const p = o.values.get(d);
        if (!n.drawn.has(d) || !p) continue;
        const g = this.valueRect(d, o);
        g && i.push(f.mode === "point" ? mt(g, 3) : g);
        const b = f.labelRect(p, this.pillOf(o, d));
        b && i.push(mt(b, 2));
      }
      for (const d of l.categories) {
        const f = this.sumRect(d.id, o);
        f && i.push(mt(f, 2));
      }
      if (l.kind === "line")
        for (const d of l.series) {
          let f = [];
          for (const p of l.categories) {
            const g = `${d.id}.${p.id}`, b = o.values.get(g), m = this.placements.get(g);
            if (!b?.now || !m || !n.drawn.has(g)) {
              f.length > 1 && r.push(f), f = [];
              continue;
            }
            f.push({ x: m.centre, y: ns(m.plot, m.axis, b.now.end) });
          }
          f.length > 1 && r.push(f);
        }
    }
    const c = { rects: i, lines: r };
    return this.obstacleCache.set(t, c), c;
  }
  draw(t, s) {
    Math.abs(s.zoom - this.zoom) < 2e-3 || (this.zoom = s.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, s.zoom))}) rotate(45)`));
    const n = this.model;
    for (const [i, r] of this.tiles) r.draw(t.objects.get(i), t.tiles.get(i), t.busyPhase);
    if (n.plot) {
      const i = t.objects.get(n.plot.id);
      this.frameView?.draw(i), this.axisGroup && L(this.axisGroup, i?.visible ?? 0);
    }
    for (const [i, r] of this.legend) r.draw(t.objects.get(i));
    for (const [i, r] of this.categories) r.draw(t.objects.get(i));
    for (const [i, r] of this.thresholds) r.draw(t.objects.get(i));
    const o = (i) => (r) => this.placements.get(`${i}.${r}`);
    for (const [i, r] of this.values) {
      const a = n.valueOf.get(i);
      r.draw({ frame: t.values.get(i), object: t.objects.get(i), pill: this.pillOf(t, i), neighbour: o(a?.series ?? ""), busyPhase: t.busyPhase });
    }
    for (const [i, r] of this.sums) r.draw(t.sums.get(i));
    for (const i of this.lines) {
      const r = n.categories.map((a) => `${i.series}.${a.id}`);
      i.draw(
        r.map((a) => t.values.get(a)),
        r.map((a) => this.placements.get(a)),
        r.map((a) => t.objects.get(a)?.dim ?? 0)
      );
    }
  }
  covers() {
    const t = [];
    for (const s of this.tiles.values()) t.push(...s.covers());
    this.frameView && t.push(...this.frameView.covers());
    for (const s of this.legend.values()) t.push(...s.covers());
    for (const s of this.categories.values()) t.push(...s.covers());
    for (const s of this.thresholds.values()) t.push(...s.covers());
    for (const s of this.values.values()) t.push(...s.covers());
    return t;
  }
  shapes(t) {
    const s = this.state(t.step), n = t.frame ?? this.settled(t.step), o = this.model, i = this.layout.plot, r = [];
    i && o.plot && s.drawn.has(o.plot.id) && r.push({ id: o.plot.id, form: "body", rect: i.frame, radius: I.radius });
    for (const [a, l] of this.thresholds) {
      if (!s.drawn.has(a)) continue;
      const { x1: c, y1: h, x2: u, y2: d } = l.ends;
      r.push({ id: a, form: "line", points: [{ x: c, y: h }, { x: (c + u) / 2, y: (h + d) / 2 }, { x: u, y: d }], areas: [mt(this.thresholdLabel(l, s), 2)] });
    }
    for (const [a, l] of this.categories) s.drawn.has(a) && r.push({ id: a, form: "inset", rect: l.box.cell });
    if (i)
      for (const [a, l] of i.legend) s.drawn.has(a) && r.push({ id: a, form: "inset", rect: l.cell });
    for (const [a, l] of this.layout.tiles) s.drawn.has(a) && r.push({ id: a, form: "body", rect: l.rect, radius: I.tileRadius });
    for (const [a, l] of this.values) {
      if (!s.drawn.has(a)) continue;
      const c = this.valueRect(a, n) ?? this.valueRect(a, this.settled(t.step));
      c && (l.mode === "point" ? r.push({ id: a, form: "body", rect: mt(c, 1), radius: c.width / 2 + 1 }) : r.push({ id: a, form: "inset", rect: c.width < 6 || c.height < 6 ? mt(c, 2) : c, halo: !0 }));
    }
    return r;
  }
  destroy() {
    this.element.remove();
  }
}
class JS {
  constructor(t) {
    this.scene = t, this.model = new Fl(t), this.machine = new We(this.model.index, t.steps, Gl(this.model)), this.axis = this.model.plot ? Hl(this.model, t) : null, this.selection = GS(this);
  }
  scene;
  model;
  machine;
  selection;
  axis;
  get stepCount() {
    return this.machine.stepCount;
  }
  get kinds() {
    return this.machine.kinds;
  }
  get states() {
    return this.machine.states;
  }
  state(t) {
    return this.machine.state(t);
  }
  seeds(t) {
    return this.machine.seeds(t);
  }
  frame(t, s, n, o) {
    return t < 0 ? Za(this.model, this.machine, -1, 0, o, !1) : X2(this.model, this.machine, t, s, n, o);
  }
  leaving(t, s, n) {
    return Za(this.model, this.machine, t, s, n, !0);
  }
  createView(t) {
    return new KS(this, t);
  }
}
function Dn(e) {
  const t = {};
  for (const [s, n] of Object.entries(e)) n !== void 0 && (t[s] = n);
  return t;
}
function QS(e) {
  const { categories: t, series: s, thresholds: n, stacked: o, horizontal: i, delta: r, ...a } = e;
  return {
    ...Dn({ ...a }),
    stacked: o ?? !1,
    horizontal: i ?? !1,
    delta: r ?? !1,
    categories: t.map((l) => Dn({ ...l })),
    series: s.map((l) => Dn({ ...l, values: { ...l.values } })),
    thresholds: (n ?? []).map((l) => Dn({ ...l }))
  };
}
function tO(e) {
  const { values: t, ...s } = e, n = Dn({ ...s });
  return t && (n.values = { ...t }), n;
}
function eO(e) {
  const t = {
    version: 1,
    template: "chart",
    title: e.title,
    tiles: (e.tiles ?? []).map((s) => Dn({ ...s })),
    steps: e.steps.map(tO)
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), e.plot && (t.plot = QS(e.plot)), t;
}
const ps = (e) => `font-size: ${String(e.size)}px; font-weight: ${String(e.weight)};`, sO = `
.rv-root .rv-chart-fill { fill: var(--rv-surface); }
.rv-root .rv-chart-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-chart-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-chart-title { fill: var(--rv-text); ${ps(B.title)} }
.rv-root .rv-chart-axis { fill: none; stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-chart-baseline { fill: none; stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-chart-tick { fill: var(--rv-text-2); ${ps(B.tick)} }
.rv-root .rv-chart-category { fill: var(--rv-text); ${ps(B.category)} }
.rv-root .rv-chart-legend { fill: var(--rv-text); ${ps(B.legend)} }
.rv-root .rv-chart-look-dark { fill: color-mix(in srgb, var(--rv-ink) 45%, var(--rv-paper)); }
.rv-root .rv-chart-look-light { fill: color-mix(in srgb, var(--rv-middle) 20%, var(--rv-paper)); }
.rv-root .rv-chart-look-accent { fill: color-mix(in srgb, var(--rv-accent) 55%, var(--rv-paper)); }
.rv-root .rv-chart-stroke-dark { stroke: var(--rv-ink); }
.rv-root .rv-chart-stroke-light { stroke: var(--rv-middle); }
.rv-root .rv-chart-stroke-accent { stroke: var(--rv-accent); }
.rv-root .rv-chart-segment { fill: none; stroke-width: 2; stroke-linecap: round; }
.rv-root .rv-chart-outline { fill: none; stroke: var(--rv-ink); stroke-width: 1; stroke-linejoin: round; }
.rv-root .rv-chart-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-chart-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 5 3; }
.rv-root .rv-chart-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 4 3; }
.rv-root .rv-chart-halo { fill: none; stroke: var(--rv-paper); stroke-width: 5; stroke-linejoin: round; }
.rv-root .rv-chart-hatch-line { stroke: var(--rv-ink); stroke-width: 1.3; }
.rv-root .rv-chart-glyph-halo { fill: var(--rv-paper); }
.rv-root .rv-chart-value { fill: var(--rv-text); ${ps(B.value)} }
.rv-root .rv-chart-value.rv-chart-off { fill: var(--rv-text-2); }
.rv-root .rv-chart-struck { fill: var(--rv-text-2); }
.rv-root .rv-chart-ghost { fill: none; stroke: var(--rv-mid); stroke-width: 2; }
.rv-root .rv-chart-ghost-halo { fill: none; stroke: var(--rv-paper); stroke-width: 5; }
.rv-root .rv-chart-ghost-fill { fill: color-mix(in srgb, var(--rv-middle) 12%, var(--rv-paper)); stroke: none; }
.rv-root .rv-chart-ghost-point { fill: var(--rv-paper); stroke: var(--rv-mid); stroke-width: 1.5; }
.rv-root .rv-chart-ghost-segment { fill: none; stroke: color-mix(in srgb, var(--rv-middle) 50%, var(--rv-paper)); stroke-width: 1; }
.rv-root .rv-chart-pill { fill: var(--rv-surface); stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-chart-pill-text { fill: var(--rv-text-2); ${ps(B.pill)} }
.rv-root .rv-chart-pill-arrow { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-chart-pill.rv-chart-good { fill: var(--rv-accent); stroke: var(--rv-accent); }
.rv-root .rv-chart-pill-text.rv-chart-good { fill: var(--rv-paper); }
.rv-root .rv-chart-pill-arrow.rv-chart-good { stroke: var(--rv-paper); }
.rv-root .rv-chart-pill.rv-chart-bad { fill: var(--rv-surface); stroke: var(--rv-ink); }
.rv-root .rv-chart-pill-text.rv-chart-bad { fill: var(--rv-ink); }
.rv-root .rv-chart-pill-arrow.rv-chart-bad { stroke: var(--rv-ink); }
.rv-root .rv-chart-big { fill: var(--rv-text); ${ps(B.big)} }
.rv-root .rv-chart-big.rv-chart-struck { fill: var(--rv-text-2); }
.rv-root .rv-chart-unit { fill: var(--rv-text); ${ps(B.unit)} }
.rv-root .rv-chart-from { fill: var(--rv-text-2); ${ps(B.from)} }
.rv-root .rv-chart-threshold { fill: none; stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-chart-threshold.rv-m-added, .rv-root .rv-chart-threshold.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 1.4; }
.rv-root .rv-chart-threshold.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-chart-threshold-label { fill: var(--rv-text-2); ${ps(B.threshold)} }
.rv-root .rv-chart-bar-mark { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-chart-bar-mark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-chart-bar-mark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-chart-bar-mark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
`, nO = Sn({
  name: "chart",
  summary: "Measured numbers before and after the work: up to four big-number tiles, each a headline measure with the number it is compared with, and one plot of bars or a line comparing one measure in one unit across endpoints, pages, builds, stages or the options a choice was made between; only when the context gives the numbers, such as a benchmark or a measurement in the agent's report. Not for rows with several columns or options compared field by field (table), when things run and how long each takes (timeline), or a count moving through stages (pipeline).",
  example: "chart-api-latency.json",
  schema: dS,
  css: sO,
  normalise: eO,
  check: CS,
  size: (e) => yS(e),
  engine: (e) => new JS(e)
}), $t = {
  char: 0.55,
  glyph: 1.1,
  line: 1.3,
  pad: 1.2,
  links: 6,
  callout: 16.6,
  tally: 2.5,
  margin: 2.4,
  beside: 2.4,
  header: 1.3
}, oO = { width: 1280, height: 720 }, kn = "not asked";
function no(e) {
  return [...e].length;
}
function Gp(e, t, s) {
  return e.kindOf(t) === "work" && e.unasked(t) ? `${s} ${kn}` : s;
}
function Dp(e, t) {
  const s = e.labels(t).map((o) => Gp(e, t, o));
  s.push(...e.details(t));
  const n = e.kindOf(t) === "ask" ? e.outcome(t) : null;
  return n !== null && s.push(n), s;
}
function Or(e) {
  return e !== "work";
}
function iO(e, t, s) {
  const n = Math.max(0, ...Dp(e, t).map(no));
  return $t.char * n + $t.margin + (Or(s) ? $t.glyph : 0);
}
function rO(e, t, s, n) {
  return 1 + e.details(t).length + (s === "ask" && n ? 1 : 0);
}
function qr(e) {
  return e.length === 0 ? 0 : $t.header + e.reduce((t, s) => t + s, 0) + $t.pad * (e.length - 1);
}
function aO(e, t) {
  const s = Math.max($t.char, t);
  return Math.max(1, Math.ceil($t.char * no(e) / s - 1e-9));
}
function Ha(e, t = oO) {
  return Math.min(t.width / Math.max(1e-9, e.width), t.height / Math.max(1e-9, e.height));
}
function lO(e, t, s) {
  return Ha(e, s) > Ha(t, s) * (1 + 1e-9) ? "beside" : "below";
}
function Ba(e) {
  return { width: Math.max(0, e.width - $t.margin), height: Math.max(0, e.height - $t.margin) };
}
function cO(e) {
  return { width: ht.width - 2 * ht.pad, height: ht.height - 2 * ht.pad - e };
}
function hO(e, t) {
  const s = Ba(e);
  return {
    width: (s.width * ht.minText + 2 * ht.pad) / ht.width * Ee.width,
    height: (s.height * ht.minText + 2 * ht.pad + t) / ht.height * Ee.height
  };
}
function uO(e) {
  return en(e.scene.steps.flatMap((t) => t.title !== void 0 ? [t.title] : []), ht.width, wn);
}
function dO(e) {
  const t = e.anyOutcome(), s = /* @__PURE__ */ new Map(), n = { ask: 0, work: 0, risk: 0 }, o = { ask: [], work: [], risk: [] };
  for (const E of ["ask", "work", "risk"])
    for (const S of e.ids(E)) {
      const z = iO(e, S, E), O = rO(e, S, E, t);
      s.set(S, { id: S, width: z, lines: O }), n[E] = Math.max(n[E], z), o[E].push($t.line * O + $t.pad);
    }
  const i = e.work.length > 0, r = e.risks.length > 0, a = e.calloutTargets(), l = (a.get("ask")?.length ?? 0) > 0 ? $t.callout : 0, c = (a.get("work")?.length ?? 0) > 0 ? $t.callout : 0, h = (a.get("risk")?.length ?? 0) > 0 ? $t.callout : 0, u = n.ask + (i ? $t.links + n.work : 0), d = $t.margin + $t.tally, f = qr(o.ask), p = qr(o.work), g = qr(o.risk), b = {
    width: $t.margin + u + (r ? $t.beside + n.risk + h : 0) + l + c,
    height: d + Math.max(f, p, g)
  }, m = u - $t.margin - $t.glyph, x = e.risks.map((E) => {
    const S = [Gp(e, E, e.labels(E).reduce((z, O) => no(O) > no(z) ? O : z, "")), ...e.details(E)];
    return $t.line * S.reduce((z, O) => z + aO(O, m), 0) + $t.pad;
  }), M = {
    width: $t.margin + u + l + Math.max(c, h),
    height: d + Math.max(f, p) + (r ? $t.pad + $t.header + x.reduce((E, S) => E + S, 0) + $t.pad * (x.length - 1) : 0)
  }, w = uO(e), v = lO(Ba(b), Ba(M), cO(w)), k = v === "beside" ? b : M;
  return { arrangement: v, width: k.width, height: k.height, beside: b, below: M, top: w, budget: hO(k, w), columns: n, items: s };
}
const Pe = {
  asks: { recommended: 7, hard: 20 },
  work: { recommended: 8, hard: 24 },
  risks: { recommended: 4, hard: 8 },
  details: { recommended: 2, hard: 3 },
  detail: { recommended: 48, hard: 100 },
  outcome: { recommended: 48, hard: 100 },
  answers: { recommended: 3, hard: 8 },
  about: { recommended: 2, hard: 6 }
}, ur = ["done", "partly", "not-done", "changed", "dropped"], dr = ["low", "medium", "high"];
function ei(e) {
  return typeof e == "string" && ur.includes(e);
}
function Fp(e) {
  return typeof e == "string" && dr.includes(e);
}
const Er = ["ask", "work", "risk"], dn = { ask: "ask", work: "work item", risk: "risk", link: "link" }, fO = [
  { name: dn.ask, line: !1, hideable: !0, noun: "ask", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: dn.work, line: !1, hideable: !0, noun: "work item", patch: { status: Ke, badge: !0, label: !0, sublabel: !1 } },
  { name: dn.risk, line: !1, hideable: !0, noun: "risk", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: dn.link, line: !0, hideable: !1, noun: "link", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function pO(e, t) {
  return `${e}->${t}`;
}
class ql {
  constructor(t) {
    this.scene = t;
    let s = 0;
    const n = (o, i, r, a, l, c, h) => {
      const u = !this.index.get(i);
      return this.index.add({ id: i, type: dn[o], kind: o, order: s++, path: r, containers: [], ends: null, label: a, sublabel: null, hidden: l, change: c, position: h.length }), u && h.push(i), u;
    };
    t.asks.forEach((o, i) => {
      n("ask", o.id, ["asks", i], o.label, o.hidden === !0, null, this.asks) && this.askDefs.set(o.id, o);
    }), t.work.forEach((o, i) => {
      n("work", o.id, ["work", i], o.label, o.hidden === !0, o.change ?? null, this.work) && this.workDefs.set(o.id, o);
    }), t.risks.forEach((o, i) => {
      n("risk", o.id, ["risks", i], o.label, o.hidden === !0, o.change ?? null, this.risks) && this.riskDefs.set(o.id, o);
    });
    for (const o of this.work) {
      const i = this.workDefs.get(o), r = /* @__PURE__ */ new Set();
      i?.answers.forEach((a, l) => {
        if (r.has(a) || !this.askDefs.has(a)) return;
        r.add(a);
        const c = { id: pO(a, o), ask: a, work: o }, h = t.work.indexOf(i);
        this.index.add({ id: c.id, type: dn.link, kind: "link", order: s++, path: ["work", h, "answers", l], containers: [], ends: [a, o], label: null, sublabel: null, hidden: !1, change: null, position: this.links.length }), this.links.push(c), this.linkById.set(c.id, c);
      });
    }
    this.index.seal();
  }
  scene;
  index = new En(fO);
  asks = [];
  work = [];
  risks = [];
  links = [];
  askDefs = /* @__PURE__ */ new Map();
  workDefs = /* @__PURE__ */ new Map();
  riskDefs = /* @__PURE__ */ new Map();
  linkById = /* @__PURE__ */ new Map();
  get(t) {
    return this.index.get(t);
  }
  kindOf(t) {
    return this.index.get(t)?.kind;
  }
  isAsk(t) {
    return this.askDefs.has(t);
  }
  ask(t) {
    return this.askDefs.get(t);
  }
  workItem(t) {
    return this.workDefs.get(t);
  }
  risk(t) {
    return this.riskDefs.get(t);
  }
  link(t) {
    return this.linkById.get(t);
  }
  ids(t) {
    return t === "ask" ? this.asks : t === "work" ? this.work : this.risks;
  }
  definition(t) {
    return this.askDefs.get(t) ?? this.workDefs.get(t) ?? this.riskDefs.get(t);
  }
  details(t) {
    return [...this.definition(t)?.details ?? []];
  }
  initialResult(t) {
    const s = this.askDefs.get(t)?.result;
    return ei(s) ? s : null;
  }
  outcome(t) {
    return this.askDefs.get(t)?.outcome ?? null;
  }
  level(t) {
    const s = this.riskDefs.get(t)?.level;
    return Fp(s) ? s : null;
  }
  linksOfAsk(t) {
    return this.links.filter((s) => s.ask === t);
  }
  linksOfWork(t) {
    return this.links.filter((s) => s.work === t);
  }
  unasked(t) {
    return (this.workDefs.get(t)?.answers.length ?? 0) === 0;
  }
  risksAbout(t) {
    return this.risks.filter((s) => this.riskDefs.get(s)?.about.includes(t) === !0);
  }
  about(t) {
    return [...new Set(this.riskDefs.get(t)?.about ?? [])].filter((s) => this.askDefs.has(s) || this.workDefs.has(s));
  }
  labels(t) {
    const s = /* @__PURE__ */ new Set(), n = this.index.get(t)?.label;
    typeof n == "string" && s.add(n);
    for (const o of this.scene.steps) {
      const i = o.set?.[t]?.label;
      typeof i == "string" && s.add(i);
    }
    return [...s];
  }
  badges(t) {
    const s = /* @__PURE__ */ new Set();
    for (const n of this.scene.steps) {
      const o = n.set?.[t]?.badge;
      typeof o == "string" && s.add(o);
    }
    return [...s];
  }
  marked(t) {
    return this.index.get(t)?.change !== null || this.scene.steps.some((s) => s.mark?.[t] !== void 0 && s.mark[t] !== "none");
  }
  anyOutcome() {
    return this.asks.some((t) => this.outcome(t) !== null);
  }
  calloutTargets() {
    const t = new Map(Er.map((s) => [s, []]));
    for (const s of this.scene.steps)
      for (const n of s.callout ?? []) {
        const o = this.kindOf(n.at);
        o === void 0 || o === "link" || t.get(o)?.push(n.text);
      }
    return t;
  }
}
const $o = /* @__PURE__ */ new Map(), gO = 64;
function mO(e) {
  const t = /* @__PURE__ */ new Set();
  for (const s of [...e.asks, ...e.work, ...e.risks]) for (const n of Dp(e, s)) t.add(n);
  return [...t].sort((s, n) => no(n) - no(s) || s.localeCompare(n)).slice(0, 3);
}
function bO(e) {
  const t = new ql(e), s = dO(t), n = mO(t), o = 'Steps whose "camera" names a few items still show those readable.';
  return {
    width: s.budget.width,
    height: s.budget.height,
    narrower: `Make the checklist narrower: shorten the longest details and outcomes${n.length > 0 ? ` (the longest: ${Tt(n)})` : ""}, or pin callouts to fewer kinds of items. ${o}`,
    lower: `Make the checklist lower: use fewer asks or work items, or fewer details on each. ${o}`
  };
}
function vO(e) {
  const t = JSON.stringify(e), s = $o.get(t);
  if (s) return s;
  const n = bO(e);
  if ($o.size >= gO) {
    const o = $o.keys().next().value;
    o !== void 0 && $o.delete(o);
  }
  return $o.set(t, n), n;
}
const wO = ["done", "partly", "changed", "dropped", "not-done", "none"], Hp = { done: "done", partly: "partly", changed: "changed", dropped: "dropped", "not-done": "not done", none: "to check" }, yO = ["check", "tally"], Bp = "tally";
function Up(e) {
  return `check:${e}`;
}
function xO(e, t) {
  return [`${String(e)} asked`, ...t.map((s) => `${String(s.count)} ${Hp[s.key]}`)].join(" · ");
}
function kO(e, t, s) {
  const n = /* @__PURE__ */ new Map();
  let o = 0;
  for (const r of e.asks) {
    if (!s.has(r)) continue;
    o++;
    const a = t.get(r) ?? "none";
    n.set(a, (n.get(a) ?? 0) + 1);
  }
  const i = wO.flatMap((r) => {
    const a = n.get(r) ?? 0;
    return a > 0 ? [{ key: r, count: a }] : [];
  });
  return { asked: o, parts: i, text: xO(o, i) };
}
function $O(e) {
  return new Map(e.asks.map((t) => [t, e.initialResult(t)]));
}
function MO(e, t, s) {
  if (!s) return t;
  const n = new Map(t);
  for (const [o, i] of Object.entries(s))
    e.isAsk(o) && (i === null ? n.set(o, e.initialResult(o)) : ei(i) && n.set(o, i));
  return n;
}
function Vp(e) {
  return {
    kinds: yO,
    initial: () => ({ results: $O(e) }),
    lasting: (t, s) => s.check ? { results: MO(e, t.results, s.check) } : t,
    moment: (t, s) => ({ tally: kO(e, s.lasting.results, s.drawn) }),
    nameable: (t, s) => {
      if (s !== "show" && s !== "hide") return;
      const n = e.link(t);
      if (n)
        return {
          message: `A link cannot be shown or hidden by itself: ${T(t)} is drawn while its ask and its work item are.`,
          hint: `Show or hide its ask ${T(n.ask)} or its work item ${T(n.work)}.`
        };
    },
    seeds: (t, s) => {
      const n = [];
      return Object.keys(s.check ?? {}).forEach((o, i) => {
        e.isAsk(o) && n.push({ id: Up(o), kind: "check", targets: [o], stepOrder: i, sceneOrder: e.index.order(o), timing: { at: "t1", duration: Zt.short } });
      }), t.prev.moment.tally.text !== t.cur.moment.tally.text && n.push({ id: Bp, kind: "tally", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t1", duration: Zt.short } }), n;
    }
  };
}
function Xp(e) {
  const t = e.map(T);
  return t.length <= 1 ? t[0] ?? "" : `${t.slice(0, -1).join(", ")} or ${t[t.length - 1] ?? ""}`;
}
function Po(e, t) {
  const s = Kd(e, t);
  return s === void 0 ? "" : `Did you mean ${T(s)}? `;
}
function Yp(e) {
  return `${Po(e, ur)}Use ${Xp(ur)}.`;
}
function jn(e, t, s, n, o, i) {
  s > n.recommended && e.warn(t, `${String(s)} ${o}; up to ${String(n.recommended)} reads best.`, i);
}
function Kr(e, t, s) {
  ue(e, t, s);
  const n = s.details ?? [];
  jn(e, [...t, "details"], n.length, Pe.details, "details", 'Keep the one or two lines that matter; the rest can go into "note".'), n.forEach((o, i) => Ht(e, [...t, "details", i], o, Pe.detail, "The detail"));
}
function SO(e, t, s) {
  for (const r of e.index.duplicates)
    s.error([...r.path, "id"], `The id ${T(r.id)} is already used at ${as(r.first)}.`, "Ids are unique in the whole scene: asks, work items and risks together. Rename one of the two.");
  jn(s, ["asks"], t.asks.length, Pe.asks, "asks", "Merge small asks into one, or keep the asks the person cares about most."), jn(s, ["work"], t.work.length, Pe.work, "work items", "Group the work into the pieces that answer the asks: a module, an endpoint, a migration, a test suite."), jn(s, ["risks"], t.risks.length, Pe.risks, "risks", "Keep the risks the person must act on.");
  const n = t.asks.map((r) => r.id), o = `Asks: ${n.join(", ")}.`;
  t.asks.forEach((r, a) => {
    const l = ["asks", a];
    Kr(s, l, r), r.change !== void 0 && s.error([...l, "change"], `Ask ${T(r.id)} has "change".`, `An ask's result says what the work did. Remove "change", and use "check" for the result.`), r.result !== void 0 && !ei(r.result) && s.error([...l, "result"], `Unknown result ${T(r.result)}.`, Yp(r.result)), Ht(s, [...l, "outcome"], r.outcome, Pe.outcome, "The outcome");
  }), t.work.forEach((r, a) => {
    const l = ["work", a];
    Kr(s, l, r), jn(s, [...l, "answers"], r.answers.length, Pe.answers, 'asks in "answers"', "A work item that answers many asks is often several pieces of work; split it.");
    const c = /* @__PURE__ */ new Set();
    r.answers.forEach((h, u) => {
      const d = [...l, "answers", u];
      if (!e.isAsk(h)) {
        s.error(d, `Work item ${T(r.id)} answers ${T(h)}, which is not an ask.`, `${Po(h, n)}${o}`);
        return;
      }
      c.has(h) && s.error(d, `Work item ${T(r.id)} lists ${T(h)} twice in "answers".`, "List it once."), c.add(h);
    });
  });
  const i = [...e.asks, ...e.work];
  t.risks.forEach((r, a) => {
    const l = ["risks", a];
    Kr(s, l, r), r.level !== void 0 && !Fp(r.level) && s.error([...l, "level"], `Unknown level ${T(r.level)}.`, `${Po(r.level, dr)}Use ${Xp(dr)}, or leave "level" out.`), jn(s, [...l, "about"], r.about.length, Pe.about, 'ids in "about"', "Name the ask or work item the risk is mostly about."), r.about.forEach((c, h) => {
      const u = e.kindOf(c);
      if (u === "ask" || u === "work") return;
      const d = Po(c, i).trim();
      s.error([...l, "about", h], `Risk ${T(r.id)} is about ${T(c)}, which is neither an ask nor a work item.`, d !== "" ? d : `Asks and work items: ${i.join(", ")}.`);
    });
  });
}
function OO(e, t, s) {
  const n = e.asks;
  t.steps.forEach((o, i) => {
    for (const [r, a] of Object.entries(o.check ?? {})) {
      const l = ["steps", i, "check", r], c = e.kindOf(r);
      c === void 0 ? s.error(l, `No ask with id ${T(r)}.`, `${Po(r, n)}"check" takes ask ids. Asks: ${n.join(", ")}.`) : c === "work" ? s.error(l, `"check" names ${T(r)}, a work item.`, `Results belong to asks. Give ${T(r)} a status with "set" instead.`) : c !== "ask" && s.error(l, `"check" names ${T(r)}, a ${dn[c]}.`, `Results belong to asks. Asks: ${n.join(", ")}.`), a !== null && !ei(a) && s.error(l, `Unknown result ${T(a)}.`, Yp(a));
    }
  });
}
function EO(e, t, s, n) {
  const o = t.set;
  if (!o) return t;
  let i = !1;
  const r = {};
  for (const [a, l] of Object.entries(o))
    if (e.kindOf(a) === "ask" && l.status !== void 0) {
      n.error(["steps", s, "set", a, "status"], "An ask has no status.", 'Use "check" to set its result.');
      const { status: c, ...h } = l;
      r[a] = h, i = !0;
    } else r[a] = l;
  return i ? { ...t, set: r } : t;
}
const hu = { done: "done", partly: "partly done", "not-done": "not done", changed: "done differently", dropped: "dropped" }, uu = { partly: "what is missing", changed: "what was done instead and whether the person agreed", dropped: "why" };
function _O(e, t, s, n) {
  const o = /* @__PURE__ */ new Set(), i = /* @__PURE__ */ new Set();
  e.asks.forEach((r) => {
    const a = e.initialResult(r), l = a !== null ? uu[a] : void 0;
    l !== void 0 && e.outcome(r) === null && (i.add(r), n.warn(["asks", t.asks.findIndex((c) => c.id === r), "result"], `${T(r)} is ${hu[a]} but has no "outcome" saying ${l}.`, 'Add "outcome" to the ask: one line of up to 48 characters.'));
  }), t.steps.forEach((r, a) => {
    const l = s[a], c = s[a + 1];
    if (!(!l || !c)) {
      for (const [h, u] of Object.entries(r.check ?? {})) {
        if (!e.isAsk(h) || u !== null && !ei(u)) continue;
        const d = l.lasting.results.get(h) ?? null, f = c.lasting.results.get(h) ?? null;
        d === f && n.warn(["steps", a, "check", h], `The "check" entry for ${T(h)} changes nothing: ${f === null ? "it is not judged" : `its result is ${T(f)}`} here already.`, 'Remove it from "check".');
      }
      for (const h of e.asks) {
        const u = c.lasting.results.get(h) ?? null;
        if (u === null) continue;
        const f = r.check?.[h] !== void 0 ? ["steps", a, "check", h] : ["steps", a], p = uu[u];
        if (p !== void 0 && e.outcome(h) === null && !i.has(h) && (i.add(h), n.warn(f, `${T(h)} is ${hu[u]} at steps[${String(a)}] but has no "outcome" saying ${p}.`, 'Add "outcome" to the ask: one line of up to 48 characters.')), u !== "done" || o.has(h) || !c.drawn.has(h) || e.linksOfAsk(h).some((m) => c.drawn.has(m.work))) continue;
        o.add(h);
        const g = e.linksOfAsk(h).map((m) => m.work), b = g.length > 0 ? `Show ${Tt(g)} in this step or earlier, or give the ask another result.` : `Add the work item that answers it to "work", with "answers": [${T(h)}], or give the ask another result.`;
        n.warn(f, `${T(h)} is done at steps[${String(a)}], but no work item drawn there answers it.`, b);
      }
    }
  });
}
function TO(e, t, s) {
  const n = s.sink, o = n.errors.length, i = new ql(t);
  SO(i, t, n), Ht(n, ["title"], t.title, st.sceneTitle, "The title"), Ht(n, ["summary"], t.summary, st.summary, "The summary"), On(n, t.steps.length, s.inDeck), OO(i, t, n);
  const r = t.steps.map((c, h) => EO(i, c, h, n)), a = new We(i.index, r, Vp(i)), l = a.refs(n);
  r.forEach((c, h) => l.checkCommon(h, c)), !(n.errors.length > o) && _O(i, t, a.states, n);
}
function zO(e, t, s) {
  return s !== "full" ? !1 : t.pulse.length > 0 ? !0 : e.work.some((n) => t.drawn.has(n) && t.objects.get(n)?.status === "busy");
}
function Ua(e, t) {
  const s = { ask: 0, work: 0, risk: 0 };
  for (const n of Er) s[n] = e.ids(n).some((o) => t.drawn.has(o)) ? 1 : 0;
  return s;
}
function RO(e, t, s, n) {
  const o = Ua(e, t), i = Ua(e, s), r = { ...i };
  for (const a of Er) {
    if (o[a] === i[a]) continue;
    const l = i[a] === 1;
    r[a] = Math.max(0, ...e.ids(a).filter((c) => t.drawn.has(c) !== l && s.drawn.has(c) === l).map((c) => n.get(c)?.visible ?? (l ? 1 : 0)));
  }
  return r;
}
function CO(e, t, s, n, o, i) {
  const r = Math.max(0, n), a = t.state(s - 1), l = t.state(s), c = t.objectFrames(s, r, o, i, () => 1), h = /* @__PURE__ */ new Map();
  for (const f of e.asks) {
    const p = a.lasting.results.get(f) ?? null, g = l.lasting.results.get(f) ?? null, b = p === g ? 1 : ie(o.byId.get(Up(f)), r), m = e.outcome(f) === null ? 0 : Mt(Wt(p !== null ? 1 : 0, g !== null ? 1 : 0, b));
    h.set(f, { from: p, to: g, p: b, outcome: m });
  }
  const u = a.moment.tally, d = l.moment.tally;
  return {
    common: t.commonFrame(s, r, o, i),
    loops: zO(e, l, i),
    step: s,
    t: r,
    motion: i,
    objects: c,
    results: h,
    headers: RO(e, a, l, c),
    tally: { from: u, to: d, p: u.text === d.text ? 1 : ie(o.byId.get(Bp), r) },
    busyPhase: lo(r, i)
  };
}
function du(e, t, s, n, o, i) {
  const r = t.state(s), a = t.settled(s, n, o, i), l = /* @__PURE__ */ new Map();
  for (const c of e.asks) {
    const h = r.lasting.results.get(c) ?? null;
    l.set(c, { from: h, to: h, p: 1, outcome: e.outcome(c) !== null && h !== null ? 1 : 0 });
  }
  return {
    common: a.common,
    step: s,
    t: 0,
    motion: o,
    objects: a.objects,
    results: l,
    headers: Ua(e, r),
    tally: { from: r.moment.tally, to: r.moment.tally, p: 1 },
    busyPhase: 0
  };
}
const Be = 13, Lt = {
  label: j.label,
  detail: { size: 12, weight: 400, family: "sans", line: $t.line * Be },
  outcome: { size: 12, weight: 400, family: "sans", line: $t.line * Be, italic: !0 },
  header: { size: 12, weight: 600, family: "sans", line: $t.header * Be },
  tally: { size: 13, weight: 500, family: "sans", line: 17 }
}, kt = {
  tally: 2 * Be,
  header: $t.header * Be,
  gap: $t.pad * Be,
  links: $t.links * Be,
  beside: $t.beside * Be,
  line: $t.line * Be,
  padY: $t.pad / 2 * Be,
  padX: $t.margin / 2 * Be,
  glyphLeft: 11,
  glyph: $t.glyph * Be,
  glyphGap: 6.2,
  radius: 9,
  notAskedGap: 4
}, rn = { glyph: 11, glyphGap: 4, sep: "·", sepGap: 6 }, Va = { spread: 8, inset: 8, samples: 24 }, AO = { ask: "Asked", work: "Work", risk: "Open risks" }, fu = 16 / 9, pu = 1.25;
function Xa(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / fu) / Math.log(pu));
  return fu * pu ** Math.max(-8, Math.min(8, t));
}
function qp(e) {
  return Or(e) ? kt.glyphLeft + kt.glyph + kt.glyphGap : kt.padX;
}
function Xn(e) {
  return ($t.margin + (Or(e) ? $t.glyph : 0)) * Be;
}
function Kp(e, t) {
  const s = [];
  let n = 0;
  const o = (i) => {
    const r = t.width(i, Lt.tally);
    s.push({ kind: "text", text: i, key: null, x: n, width: r }), n += r;
  };
  o(`${String(e.asked)} asked`);
  for (const i of e.parts)
    n += rn.sepGap, o(rn.sep), n += rn.sepGap, s.push({ kind: "glyph", text: "", key: i.key, x: n, width: rn.glyph }), n += rn.glyph + rn.glyphGap, o(`${String(i.count)} ${Hp[i.key]}`);
  return s;
}
function Jp(e, t) {
  const s = Kp(e, t), n = s[s.length - 1];
  return n ? n.x + n.width : 0;
}
function IO(e, t) {
  let s = 0;
  for (const n of e) {
    const o = fe(n, j.callout, xt.noteMax, t);
    s = Math.max(s, Math.ceil(ys(o, j.callout, t)) + 2 * xt.notePadX + xt.noteGap);
  }
  return s;
}
function PO(e, t, s) {
  const n = e.kindOf(t) === "work" && e.unasked(t) ? kt.notAskedGap + s.width(kn, Lt.detail) : 0;
  return Math.max(0, ...e.labels(t).map((o) => s.width(o, Lt.label) + n));
}
function LO(e, t, s, n) {
  const o = s === "ask" ? e.outcome(t) : null, i = [PO(e, t, n), ...e.details(t).map((r) => n.width(r, Lt.detail)), o !== null ? n.width(o, Lt.outcome) : 0];
  return Math.ceil(Math.max(...i)) + Xn(s);
}
function jO(e, t, s, n) {
  const o = e.kindOf(t) === "work" && e.unasked(t) ? kt.notAskedGap + n.width(kn, Lt.detail) : 0;
  let i = 1;
  for (const r of e.labels(t)) {
    const a = fe(r, Lt.label, s, n), l = a[a.length - 1] ?? "", c = o > 0 && n.width(l, Lt.label) + o > s ? 1 : 0;
    i = Math.max(i, a.length + c);
  }
  return i;
}
function NO(e, t) {
  let s = 0;
  for (const [n, o] of e) for (const i of n.split(/\s+/)) i !== "" && (s = Math.max(s, t.width(i, o)));
  return Math.ceil(s);
}
function WO(e, t, s) {
  const n = s === "ask" ? e.outcome(t) : null;
  return [...e.labels(t).map((o) => [o, Lt.label]), ...e.details(t).map((o) => [o, Lt.detail]), ...n !== null ? [[n, Lt.outcome]] : [], ...e.kindOf(t) === "work" && e.unasked(t) ? [[kn, Lt.detail]] : []];
}
const gu = { shares: [1, 0.85, 0.72, 0.6, 0.5, 0.42], gain: 1.08 };
function ZO(e, t, s) {
  const n = { ask: 0, work: 0, risk: 0 }, o = { ask: 0, work: 0, risk: 0 };
  for (const a of Er) {
    const l = e.ids(a);
    if (l.length === 0) continue;
    const c = Math.max(...l.map((h) => LO(e, h, a, t))) - Xn(a);
    o[a] = Math.max(...l.map((h) => NO(WO(e, h, a), t))), n[a] = Math.ceil(Math.max(o[a], c * s)) + Xn(a);
  }
  const i = n.ask - Xn("ask"), r = Math.max(0, ...e.asks.map((a) => {
    const l = e.outcome(a);
    return l === null ? 0 : fe(l, Lt.outcome, i, t).length;
  }));
  return { width: n, floor: o, outcomeLines: r };
}
function GO(e, t, s, n, o, i, r, a) {
  const l = qp(s), c = i - Xn(s), h = jO(e, t, c, a);
  let u = kt.padY + h * kt.line;
  const d = e.details(t).map((m) => {
    const x = fe(m, Lt.detail, c, a).length, M = { text: m, top: u, lines: x };
    return u += x * kt.line, M;
  }), f = s === "ask" ? r : 0, p = u;
  u += f * kt.line;
  const g = u + kt.padY, b = Or(s) ? { x: kt.glyphLeft + kt.glyph / 2, y: kt.padY + kt.line / 2 } : null;
  return { id: t, section: s, rect: { x: n, y: o, width: i, height: g }, textX: l, textWidth: c, labelLines: h, details: d, outcomeTop: p, outcomeLines: f, glyph: b };
}
function ki(e, t, s, n, o, i, r, a) {
  let l = n;
  return e.ids(t).forEach((c, h) => {
    h > 0 && (l += kt.gap);
    const u = GO(e, c, t, s, l, o, i, r);
    a.set(c, u), l += u.rect.height;
  }), l;
}
function mu(e, t, s, n) {
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const r of e) i.set(t(r), [...i.get(t(r)) ?? [], r]);
  for (const [r, a] of i) {
    const l = n(r);
    if (!l) continue;
    const c = [...a].sort((f, p) => s(f) - s(p)), h = c.length, u = h > 1 ? Math.min(Va.spread, Math.max(0, l.height - 2 * Va.inset) / (h - 1)) : 0, d = l.y + l.height / 2;
    c.forEach((f, p) => o.set(f.id, d + (p - (h - 1) / 2) * u));
  }
  return o;
}
function DO(e, t, s) {
  const n = (s.x - t.x) / 2, o = [t, { x: t.x + n, y: t.y }, { x: s.x - n, y: s.y }, s], i = _l([o], Va.samples), r = new co(i), a = r.at(0.5);
  return { id: e.id, ask: e.ask, work: e.work, segments: [o], points: i, quarter: r.at(0.25).point, mid: a.point, angle: a.angle * 180 / Math.PI };
}
function FO(e, t) {
  const s = (a) => t.get(a)?.rect, n = (a) => {
    const l = s(a);
    return l ? l.y + l.height / 2 : 0;
  }, o = mu(e.links, (a) => a.ask, (a) => n(a.work), s), i = mu(e.links, (a) => a.work, (a) => o.get(a.id) ?? n(a.ask), s), r = /* @__PURE__ */ new Map();
  for (const a of e.links) {
    const l = s(a.ask), c = s(a.work);
    !l || !c || r.set(a.id, DO(a, { x: l.x + l.width, y: o.get(a.id) ?? n(a.ask) }, { x: c.x, y: i.get(a.id) ?? n(a.work) }));
  }
  return r;
}
function* HO(e) {
  for (const t of [...e.asks, ...e.work, ...e.risks]) {
    for (const n of e.labels(t)) yield [n, Lt.label];
    for (const n of e.details(t)) yield [n, Lt.detail];
    const s = e.kindOf(t) === "ask" ? e.outcome(t) : null;
    s !== null && (yield [s, Lt.outcome]);
  }
  yield [kn, Lt.detail];
}
function bu(e, t, s, n = 1) {
  const { model: o, measure: i } = e;
  Rs(i, HO(o));
  const r = ZO(o, i, n), a = o.calloutTargets(), l = (q) => IO(a.get(q) ?? [], i), c = l("ask"), h = l("work"), u = l("risk"), d = o.work.length > 0, f = o.risks.length > 0, p = t === "below" && f ? r.floor.risk + Xn("risk") - (r.width.ask + (d ? kt.links + r.width.work : 0)) : 0, g = r.width.ask + (p > 0 && !d ? p : 0), b = r.width.work + (p > 0 && d ? p : 0), m = c, x = m + g + kt.links, M = d ? x + b : m + g, w = 0, v = w + kt.tally, k = v + kt.header, E = /* @__PURE__ */ new Map(), S = /* @__PURE__ */ new Map(), z = /* @__PURE__ */ new Map(), O = ki(o, "ask", m, k, g, r.outcomeLines, i, E), R = d ? ki(o, "work", x, k, b, r.outcomeLines, i, E) : k, P = (q, it, Q, lt) => S.set(q, { section: q, text: AO[q], x: it + qp(q), y: Q, width: lt });
  P("ask", m, v, g), z.set("ask", { x: m, y: k, width: g, height: O - k }), d && (P("work", x, v, b), z.set("work", { x, y: k, width: b, height: R - k }));
  let W, N;
  if (t === "beside") {
    const q = (d ? M + h : M) + kt.beside, it = r.width.risk;
    let Q = k;
    f && (Q = ki(o, "risk", q, k, it, 0, i, E), P("risk", q, v, it), z.set("risk", { x: q, y: k, width: it, height: Q - k })), W = f ? q + it + u : M + h, N = Math.max(O, R, Q);
  } else {
    const q = Math.max(O, R);
    let it = q;
    if (f) {
      const Q = q + kt.gap, lt = M - m;
      it = ki(o, "risk", m, Q + kt.header, lt, 0, i, E), P("risk", m, Q, lt), z.set("risk", { x: m, y: Q + kt.header, width: lt, height: it - Q - kt.header });
    }
    W = M + Math.max(d ? h : 0, f ? u : 0), N = it;
  }
  const at = Math.max(0, ...e.tallies.map((q) => Jp(q, i)));
  W = Math.max(W, m + at);
  const V = d ? { x: m + g, y: k, width: kt.links, height: Math.max(O, R) - k } : null;
  return {
    arrangement: t,
    aspect: s,
    share: n,
    items: E,
    links: FO(o, E),
    headers: S,
    columns: z,
    tally: { x: m, y: w, width: at, height: Lt.tally.line },
    gap: V,
    bounds: { x: 0, y: 0, width: W, height: N }
  };
}
function BO(e, t) {
  return { width: Math.max(1, ht.height * e - 2 * ht.pad), height: Math.max(1, ht.height - 2 * ht.pad - t) };
}
function UO(e, t) {
  const s = Xa(t), n = e.model.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), o = BO(s, en(n, ht.height * s, e.measure)), i = e.model.risks.length > 0 ? ["below", "beside"] : ["below"];
  let r = null;
  for (const a of gu.shares) {
    let l = null;
    for (const h of i) {
      const u = bu(e, h, s, a), d = Ha(u.bounds, o);
      (!l || d > l.score * (1 + 1e-9)) && (l = { layout: u, score: d });
    }
    if (!l) continue;
    const c = Math.min(l.score, ht.maxScale);
    (!r || c > r.zoom * gu.gain) && (r = { layout: l.layout, zoom: c });
  }
  return r?.layout ?? bu(e, "below", s);
}
const VO = { done: "done", partly: "partly done", "not-done": "not done", changed: "done differently", dropped: "dropped" };
function Jr(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function XO(e, t, s) {
  const n = e.link(t);
  return n ? `${Jr(s, n.ask)} → ${Jr(s, n.work)}` : Jr(s, t);
}
function Kl(e, t) {
  const s = e.definition(t), n = {};
  return s?.note !== void 0 && (n.note = s.note), s?.ref !== void 0 && (n.ref = s.ref), s?.data !== void 0 && (n.data = s.data), n;
}
function Qp(e, t, s) {
  return e.risksAbout(t).filter((n) => s.drawn.has(n)).map((n) => ({ role: "has-risk", id: n, label: s.label(n) }));
}
function Jl(e) {
  return e.map((t) => `Detail: ${t}`);
}
function YO(e, t, s) {
  return (s.lasting.results.get(t) ?? null) !== null ? e.outcome(t) : null;
}
function qO(e, t, s, n) {
  const o = n.lasting.results.get(t) ?? null, i = YO(e, t, n), r = e.details(t), a = e.linksOfAsk(t).filter((c) => s.drawn.has(c.work)).map((c) => ({ role: "answered-by", id: c.work, label: s.label(c.work), via: c.id }));
  a.push(...Qp(e, t, s));
  const l = [`Result: ${o === null ? "not judged yet" : VO[o]}.`, ...i !== null ? [`Outcome: ${i}`] : [], ...Jl(r)];
  return { type: "ask", noun: "Asked item", ...Kl(e, t), extra: { details: r, result: o, outcome: i }, inline: l, relations: a };
}
function KO(e, t, s) {
  const n = e.details(t), o = e.linksOfWork(t).filter((r) => s.drawn.has(r.ask)).map((r) => ({ role: "answers", id: r.ask, label: s.label(r.ask), via: r.id }));
  o.push(...Qp(e, t, s));
  const i = [...e.unasked(t) ? ["Not asked for."] : [], ...Jl(n)];
  return { type: "work", noun: "Work item", ...Kl(e, t), extra: { details: n, answers: [...e.workItem(t)?.answers ?? []] }, inline: i, relations: o };
}
function JO(e, t, s) {
  const n = e.details(t), o = e.level(t), i = e.about(t).filter((a) => s.drawn.has(a)).map((a) => ({ role: "about", id: a, label: s.label(a) })), r = [...o !== null ? [`Level: ${o}.`] : [], ...Jl(n)];
  return { type: "risk", noun: "Risk", ...Kl(e, t), extra: { details: n, level: o, about: [...e.risk(t)?.about ?? []] }, inline: r, relations: i };
}
function QO(e, t, s) {
  const n = e.link(t);
  if (!n) return;
  const o = [];
  s.drawn.has(n.ask) && o.push({ role: "from", id: n.ask, label: s.label(n.ask) }), s.drawn.has(n.work) && o.push({ role: "to", id: n.work, label: s.label(n.work) });
  const i = o.length > 0 ? [o.map((r) => `${r.role === "from" ? "From" : "To"}: ${r.label}.`).join(" ")] : [];
  return { type: "link", noun: "Link", extra: { from: n.ask, to: n.work }, told: ["from", "to"], relations: o, sentences: i };
}
function tE(e, t) {
  return [...e.asks, ...e.work, ...e.risks, ...e.links.map((s) => s.id)].filter((s) => t.has(s));
}
function eE(e) {
  const t = e.model;
  return {
    state: (s) => e.state(s),
    order: (s) => tE(t, s),
    label: (s, n) => XO(t, s, n),
    lead: (s) => `Checklist at this step: ${e.state(s).moment.tally.text}.`,
    facts: (s, n) => {
      const o = n.state;
      switch (t.kindOf(s)) {
        case "ask":
          return qO(t, s, n, o);
        case "work":
          return KO(t, s, n);
        case "risk":
          return JO(t, s, n);
        case "link":
          return QO(t, s, n);
        default:
          return;
      }
    }
  };
}
function sE(e, t, s) {
  const n = e.state(Math.max(-1, Math.min(e.stepCount - 1, s.step))), o = [];
  for (const [i, r] of t.links) n.drawn.has(i) && o.push({ id: i, form: "line", points: r.points, areas: [] });
  for (const [i, r] of t.items) n.drawn.has(i) && o.push({ id: i, form: "body", rect: r.rect, radius: kt.radius });
  return o;
}
const nE = ["none", "done", "partly", "changed", "dropped", "not-done"], bs = 6.5, To = 2.5;
function ln(e, t, s, n) {
  return y(e, "path", { d: s, class: n }, t);
}
function nn(e, t, s) {
  return y(e, "rect", { x: -bs, y: -bs, width: 2 * bs, height: 2 * bs, rx: To, class: s }, t);
}
function tg(e, t) {
  const s = y(e, "g", { class: `rv-cl-result rv-cl-result-${t}` });
  switch (t) {
    case "none":
      nn(e, s, "rv-cl-box-empty");
      break;
    case "done":
      nn(e, s, "rv-cl-box"), ln(e, s, "M-3.4 0.2-1 2.7 3.5-2.5", "rv-cl-ink");
      break;
    case "partly":
      nn(e, s, "rv-cl-box"), ln(e, s, `M${String(-bs)} ${String(-bs)}V${String(bs - To)}A${String(To)} ${String(To)} 0 0 0 ${String(-bs + To)} ${String(bs)}H${String(bs)}Z`, "rv-cl-ink-fill"), nn(e, s, "rv-cl-box-line");
      break;
    case "changed":
      nn(e, s, "rv-cl-box"), ln(e, s, "M-2.8 3.4V0.6Q-2.8-1.9-0.3-1.9H3.2M1.1-4 3.3-1.9 1.1 0.2", "rv-cl-ink");
      break;
    case "dropped":
      nn(e, s, "rv-cl-box"), ln(e, s, "M-3.2 3.2 3.2-3.2", "rv-cl-mid");
      break;
    case "not-done":
      nn(e, s, "rv-cl-box-accent"), ln(e, s, "M-2.8-2.8 2.8 2.8M2.8-2.8-2.8 2.8", "rv-cl-paper");
      break;
  }
  return s;
}
const Qr = { gap: 4.6, below: 10.6, r: 1.35 };
function oE(e, t) {
  const s = y(e, "g", { class: "rv-cl-risk" });
  ln(e, s, "M0-6.6 7.2 5.8H-7.2Z", "rv-cl-triangle"), ln(e, s, "M0-2.2V1.4", "rv-cl-ink"), y(e, "circle", { cx: 0, cy: 3.6, r: 0.95, class: "rv-cl-ink-fill" }, s);
  const n = t === "high" ? 3 : t === "medium" ? 2 : t === "low" ? 1 : 0;
  for (let o = 0; o < n; o++) y(e, "circle", { cx: (o - (n - 1) / 2) * Qr.gap, cy: Qr.below, r: Qr.r, class: "rv-cl-ink-fill" }, s);
  return s;
}
const Nn = { item: 6, glyph: 9, text: 3, far: 4e3, clear: 2 }, vu = { item: 10, link: 8 }, wu = 9, iE = rn.glyph / 13;
class rE {
  constructor(t, s, n, o, i, r) {
    this.box = n, this.env = i;
    const a = n.rect, l = At(0, 0, a.width, a.height, kt.radius);
    this.root = y(t, "g", { class: `rv-cl-item rv-cl-${n.section}`, "data-id": n.id, transform: Qt(a.x, a.y) }, s), this.rings = new ye(t, y(t, "g", {}, this.root)), this.fill = y(t, "path", { class: "rv-body", d: l }, this.root), this.hatch = n.section === "work" ? y(t, "path", { class: "rv-hatch-fill", d: l, fill: r }, this.root) : null;
    for (let u = 0; u < 2; u++) this.outlines.push({ el: y(t, "path", { class: "rv-outline", d: l }, this.root), mark: void 0 });
    const c = y(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Gt(t, c, "rv-label", Lt.label, i.measure)), this.notAsked = n.section === "work" && o.unasked(n.id) ? this.labels.map(() => y(t, "text", { class: "rv-cl-detail" }, this.root)) : [];
    for (const u of this.notAsked) Jo(u, kn);
    for (const u of n.details)
      new Gt(t, this.root, "rv-cl-detail", Lt.detail, i.measure).set(u.text, { x: n.textX, y: u.top, anchor: "start", width: n.textWidth + 1, line: kt.line });
    const h = n.section === "ask" ? o.outcome(n.id) : null;
    if (this.outcome = h !== null ? new Gt(t, this.root, "rv-cl-detail rv-cl-outcome", Lt.outcome, i.measure) : null, this.outcome?.set(h, { x: n.textX, y: n.outcomeTop, anchor: "start", width: n.textWidth + 1, line: kt.line }), this.result = n.section === "ask" ? new we(t, this.root, nE, (u, d) => ({ element: tg(u, d), dots: [] })) : null, n.section === "risk" && n.glyph) {
      const u = oE(t, o.level(n.id));
      C(u, "transform", Qt(n.glyph.x, n.glyph.y)), this.root.appendChild(u);
    }
    this.status = n.section === "work" ? new we(t, this.root, Ke, (u, d) => d === "idle" ? null : _n(u, d)) : null, this.mark = new we(t, this.root, Ye, (u, d) => ({ element: qe(u, d), dots: [] })), this.badge = new es(t, this.root, i);
  }
  box;
  env;
  root;
  rings;
  fill;
  hatch;
  outlines = [];
  labels;
  notAsked;
  outcome;
  result;
  status;
  mark;
  badge;
  shown = 0;
  get rect() {
    return this.box.rect;
  }
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: s } = this.box.rect, n = [this.mark.cover(It.mark, t, s), this.badge.cover(t, s)];
    return this.status && n.push(this.status.cover((o) => o === "idle" ? null : It.status(o), t, s)), n.filter((o) => o !== null);
  }
  draw(t, s, n) {
    const o = t.visible * Xt(t);
    if (this.shown = o, L(this.root, o), o <= 0) return;
    const i = this.box, r = i.rect.width, a = i.rect.height, l = Ot(t.status, "off"), c = Ot(t.mark, "removed");
    L(this.fill, 1 - l), this.hatch && L(this.hatch, Ot(t.status, "error")), vt(t.mark).forEach(([u, d], f) => {
      const p = this.outlines[f];
      p && (p.mark !== u && (p.mark = u, C(p.el, "class", `rv-outline${u ? ` rv-m-${u}` : ""}`)), L(p.el, d));
    });
    const h = l > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(l * 100)}%, var(--rv-text))` : null;
    vt(t.label).forEach(([u, d], f) => {
      const p = this.labels[f];
      if (!p) return;
      p.set(u, { x: i.textX, y: kt.padY, anchor: "start", width: i.textWidth + 1, line: kt.line }), p.opacity(d), p.strike(c), p.fill(h);
      const g = this.notAsked[f];
      g && this.placeNotAsked(g, p, d);
    }), this.outcome && s && this.outcome.opacity(s.outcome), this.result && i.glyph && s && this.result.draw(Jt(s.from ?? "none", s.to ?? "none", s.p), { x: i.glyph.x, y: i.glyph.y, scale: 1 }, 0), this.status?.draw(t.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(t.mark, { x: 0, y: a, scale: 1 }, 0), this.badge.draw(t.badge, { x: r, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (u) => ({ d: At(-u, -u, r + 2 * u, a + 2 * u, kt.radius + u) }));
  }
  placeNotAsked(t, s, n) {
    L(t, n);
    const o = s.lineWidths(), i = Math.max(1, s.lineCount()), r = o[o.length - 1] ?? 0, a = this.env.measure.width(kn, Lt.detail), l = r + kt.notAskedGap + a <= this.box.textWidth + 1, c = l ? i - 1 : i;
    C(t, "x", this.box.textX + (l ? r + kt.notAskedGap : 0)), C(t, "y", kt.padY + c * kt.line + kt.line / 2 + Te(Lt.detail.size));
  }
  badgeRect(t) {
    if (t === null) return null;
    const s = qt(t, this.env.measure), n = this.box.rect;
    return { x: n.x + n.width + 8 - s, y: n.y - wu - 1, width: s, height: 2 * wu + 2 };
  }
  cornerRects() {
    const t = this.box.rect, s = Nn.glyph, n = [{ x: t.x - s, y: t.y + t.height - s, width: 2 * s, height: 2 * s }];
    return this.box.section === "work" && n.push({ x: t.x - s, y: t.y - s, width: 2 * s, height: 2 * s }), n;
  }
}
class aE {
  constructor(t, s, n) {
    this.doc = t, this.route = n;
    const [o] = n.segments;
    this.d = o ? `M${$(o[0].x)} ${$(o[0].y)}C${$(o[1].x)} ${$(o[1].y)} ${$(o[2].x)} ${$(o[2].y)} ${$(o[3].x)} ${$(o[3].y)}` : "", this.root = y(t, "g", { class: "rv-edge rv-cl-link", "data-id": n.id }, s), this.ringLayer = y(t, "g", {}, this.root);
    for (let i = 0; i < 2; i++) this.lines.push({ el: y(t, "path", { class: "rv-edge-line rv-s-sync", d: this.d }, this.root), mark: void 0 });
    this.mark = new we(t, this.root, Ye, (i, r) => ({ element: qe(i, r), dots: [] }));
  }
  doc;
  route;
  root;
  ringLayer;
  rings = [];
  lines = [];
  mark;
  d;
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const t = this.mark.cover(It.mark);
    return t ? [t] : [];
  }
  draw(t) {
    const s = t.visible * Xt(t);
    if (this.shown = s, L(this.root, s), s <= 0) return;
    vt(t.mark).forEach(([i, r], a) => {
      const l = this.lines[a];
      l && (l.mark !== i && (l.mark = i, C(l.el, "class", `rv-edge-line rv-s-sync${i ? ` rv-m-${i}` : ""}`)), L(l.el, r));
    });
    const n = this.route.quarter;
    for (this.mark.draw(t.mark, { x: n.x, y: n.y, scale: ms.glyphScale }, 0); this.rings.length < t.pulses.length; ) this.rings.push(y(this.doc, "path", { class: "rv-halo-line", d: this.d }, this.ringLayer));
    const o = ms.halo;
    this.rings.forEach((i, r) => {
      const a = t.pulses[r];
      if (!a) {
        L(i, 0);
        return;
      }
      C(i, "style", `stroke-width: ${$(a.still ? o.still : o.start + o.grow * a.phase)}px`), L(i, (a.still ? o.alphaStill : o.alpha * (1 - a.phase)) * a.opacity);
    });
  }
}
class lE {
  constructor(t, s, n, o) {
    this.box = n, this.root = y(t, "text", { class: "rv-cl-header", x: n.x, y: n.y + kt.header / 2 + Te(Lt.header.size) }, s), Jo(this.root, n.text), this.width = o.measure.width(n.text, Lt.header);
  }
  box;
  root;
  width;
  rect() {
    return { x: this.box.x, y: this.box.y, width: this.width, height: kt.header };
  }
  draw(t) {
    L(this.root, t);
  }
}
class yu {
  constructor(t, s, n) {
    this.doc = t, this.env = n, this.root = y(t, "g", { class: "rv-cl-tally-line" }, s);
  }
  doc;
  env;
  root;
  text = null;
  show(t, s) {
    if (L(this.root, s), s <= 0 || t.text === this.text) return;
    for (this.text = t.text; this.root.firstChild; ) this.root.firstChild.remove();
    const n = Lt.tally.line / 2;
    for (const o of Kp(t, this.env.measure)) {
      if (o.kind === "text") {
        const r = y(this.doc, "text", { class: "rv-cl-tally", x: o.x, y: n + Te(Lt.tally.size) }, this.root);
        r.textContent = o.text;
        continue;
      }
      const i = tg(this.doc, o.key ?? "none");
      C(i, "transform", Qt(o.x + o.width / 2, n, iE)), this.root.appendChild(i);
    }
  }
}
class cE {
  root;
  lines;
  constructor(t, s, n, o) {
    this.root = y(t, "g", { class: "rv-cl-tally-view", transform: Qt(n.x, n.y) }, s), this.lines = [new yu(t, this.root, o), new yu(t, this.root, o)];
  }
  draw(t) {
    const [s, n] = this.lines;
    if (t.from.text === t.to.text || t.p >= 1) {
      s.show(t.to, 0), n.show(t.to, 1);
      return;
    }
    s.show(t.from, 1 - t.p), n.show(t.to, t.p);
  }
}
function hE(e) {
  let t = 1 / 0, s = 1 / 0, n = -1 / 0, o = -1 / 0;
  for (const i of e)
    t = Math.min(t, i.x), s = Math.min(s, i.y), n = Math.max(n, i.x), o = Math.max(o, i.y);
  return Number.isFinite(t) ? { x: t, y: s, width: n - t, height: o - s } : { x: 0, y: 0, width: 0, height: 0 };
}
class uE {
  constructor(t, s) {
    this.engine = t, this.env = s;
    const n = s.document;
    this.model = t.model, this.aspect = Xa(s.aspect), this.layout = UO({ model: t.model, measure: s.measure, tallies: t.tallies() }, this.aspect), this.element = y(n, "g", { class: "rv-scene rv-checklist" });
    const o = y(n, "defs", {}, this.element), i = `${s.idPrefix}-hatch`;
    this.pattern = y(n, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), y(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = y(n, "g", { class: "rv-world" }, this.element), this.content = y(n, "g", { class: "rv-content" }, this.world);
    const r = y(n, "g", {}, this.content), a = y(n, "g", {}, this.content), l = y(n, "g", {}, this.content);
    this.tally = new cE(n, r, this.layout.tally, s);
    for (const [c, h] of this.layout.headers) this.headers.set(c, new lE(n, r, h, s));
    for (const [c, h] of this.layout.links) this.links.set(c, new aE(n, a, h));
    for (const [c, h] of this.layout.items) this.items.set(c, new rE(n, l, h, this.model, s, `url(#${i})`));
  }
  engine;
  env;
  element;
  world;
  content;
  layout;
  model;
  aspect;
  items = /* @__PURE__ */ new Map();
  links = /* @__PURE__ */ new Map();
  headers = /* @__PURE__ */ new Map();
  tally;
  pattern;
  obstacleCache = /* @__PURE__ */ new Map();
  zoom = NaN;
  fits(t) {
    return Xa(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  rectOf(t) {
    const s = this.layout.items.get(t);
    if (s) return mt(s.rect, vu.item);
    const n = this.layout.links.get(t);
    return n ? mt(hE(n.points), vu.link) : void 0;
  }
  bounds(t, s) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const n = [];
    for (const o of t.ids) {
      const i = this.rectOf(o);
      i && n.push(i);
    }
    return n.length === 0 ? this.bounds({ kind: "all" }, s) : { rect: ce(n), scale: 1 };
  }
  anchor(t) {
    const s = this.layout.items.get(t);
    if (s) return s.rect;
    const n = this.layout.links.get(t);
    return n ? { x: n.mid.x - 1, y: n.mid.y - 1, width: 2, height: 2 } : void 0;
  }
  obstacles(t) {
    const s = this.obstacleCache.get(t);
    if (s) return s;
    const n = this.state(t), o = [], i = [];
    for (const [a, l] of this.items) {
      if (!n.drawn.has(a)) continue;
      o.push(mt(l.rect, Nn.item));
      const c = l.badgeRect(n.objects.get(a)?.badge ?? null);
      c && o.push(mt(c, 2)), o.push(...l.cornerRects());
    }
    for (const [a, l] of this.headers) this.model.ids(a).some((c) => n.drawn.has(c)) && o.push(mt(l.rect(), Nn.text));
    o.push(mt({ ...this.layout.tally, width: Jp(n.moment.tally, this.env.measure) }, Nn.text));
    for (const [a, l] of this.layout.links) n.drawn.has(a) && i.push(l.points);
    this.layout.gap && o.push(this.layout.gap), o.push(...this.sideRects());
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  sideRects() {
    const t = [], s = this.layout.arrangement === "below" ? this.layout.columns.get("risk") : void 0;
    for (const [n, o] of this.layout.columns) {
      const i = Nn.far, r = Nn.clear;
      t.push({ x: o.x, y: o.y - i, width: o.width, height: i - r });
      const l = s !== void 0 && n !== "risk" ? s.y - kt.header - r : o.y + o.height + i, c = o.y + o.height + r;
      l > c && t.push({ x: o.x, y: c, width: o.width, height: l - c });
    }
    return t;
  }
  draw(t, s) {
    Math.abs(s.zoom - this.zoom) < 2e-3 || (this.zoom = s.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, s.zoom))}) rotate(45)`)), this.tally.draw(t.tally);
    for (const [n, o] of this.headers) o.draw(t.headers[n]);
    for (const [n, o] of this.links) {
      const i = t.objects.get(n);
      i && o.draw(i);
    }
    for (const [n, o] of this.items) {
      const i = t.objects.get(n);
      i && o.draw(i, t.results.get(n), t.busyPhase);
    }
  }
  covers() {
    const t = [];
    for (const s of this.links.values()) t.push(...s.covers());
    for (const s of this.items.values()) t.push(...s.covers());
    return t;
  }
  shapes(t) {
    return sE(this.engine, this.layout, t);
  }
  calloutSide(t) {
    const s = this.layout.items.get(t)?.section;
    return s === void 0 ? null : s === "ask" ? "left" : "right";
  }
  destroy() {
    this.element.remove();
  }
}
class dE {
  constructor(t) {
    this.scene = t, this.model = new ql(t), this.machine = new We(this.model.index, t.steps, Vp(this.model)), this.selection = eE(this);
  }
  scene;
  model;
  machine;
  selection;
  get stepCount() {
    return this.machine.stepCount;
  }
  get kinds() {
    return this.machine.kinds;
  }
  get states() {
    return this.machine.states;
  }
  state(t) {
    return this.machine.state(t);
  }
  tallies() {
    return this.machine.states.map((t) => t.moment.tally);
  }
  seeds(t) {
    return this.machine.seeds(t);
  }
  frame(t, s, n, o) {
    return t < 0 ? du(this.model, this.machine, -1, 0, o, !1) : CO(this.model, this.machine, t, s, n, o);
  }
  leaving(t, s, n) {
    return du(this.model, this.machine, t, s, n, !0);
  }
  createView(t) {
    return new uE(this, t);
  }
}
function $i(e) {
  const t = {};
  for (const [s, n] of Object.entries(e)) n !== void 0 && (t[s] = n);
  return t;
}
function fE(e) {
  const t = {
    version: 1,
    template: "checklist",
    title: e.title,
    asks: e.asks.map((s) => $i({ ...s })),
    work: (e.work ?? []).map((s) => $i({ ...s, answers: s.answers ?? [] })),
    risks: (e.risks ?? []).map((s) => $i({ ...s, about: s.about ?? [] })),
    steps: e.steps.map((s) => $i({ ...s }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const eg = (e) => Kt().min(1).max(e), sg = Kt().meta({ enum: [...ur] }), Ql = yt(eg(Pe.detail.hard)).max(Pe.details.hard).optional().describe("One to three short lines on what was asked or what the item is, drawn under the label from the start"), tc = Se().optional().describe('true: not drawn until a step lists it in "show"'), pE = {
  note: te.note,
  ref: yt(Ml).max(st.refEntries.hard).optional(),
  data: Sl.optional()
}, gE = jt({
  id: Dt,
  label: ae.describe("The ask in a few words"),
  details: Ql,
  result: sg.optional().describe('How the work answered it: done, partly, not-done, changed or dropped. Leave it out so that a step ticks it with "check"'),
  outcome: eg(Pe.outcome.hard).optional().describe("One short line on how the work answered the ask, drawn only while the ask has a result"),
  hidden: tc,
  ...pE,
  change: Qn().optional().meta({ not: {}, description: "Not allowed: an ask's result says what the work did" })
}), mE = jt({
  id: Dt,
  label: ae.describe("What the agent built or changed"),
  details: Ql,
  answers: yt($e).max(Pe.answers.hard).optional().describe("Ids of the asks this work answers; none for work nobody asked for"),
  hidden: tc,
  ...te,
  change: te.change.describe("Only for work that changed or removed something that existed before; leave it out on new work")
}), bE = jt({
  id: Dt,
  label: ae.describe("What could still go wrong"),
  details: Ql,
  level: Kt().meta({ enum: [...dr] }).optional().describe("low, medium or high"),
  about: yt($e).max(Pe.about.hard).optional().describe("Ids of the asks and work items the risk concerns. Not drawn"),
  hidden: tc,
  ...te
}), vE = {
  asks: yt(gE).min(1).max(Pe.asks.hard).describe("What the person asked for, in the order they asked"),
  work: yt(mE).max(Pe.work.hard).optional().describe("What the agent did"),
  risks: yt(bE).max(Pe.risks.hard).optional().describe("What is still open or could go wrong")
}, wE = {
  check: Us($e, sg.nullable()).optional().describe("Map from ask id to its result at this step, or null to return the ask to the result of its definition")
}, yE = Mn("checklist", vE, wE), xE = `
.rv-root .rv-cl-box { fill: var(--rv-surface); stroke: var(--rv-text); stroke-width: 1.5; }
.rv-root .rv-cl-box-line { fill: none; stroke: var(--rv-text); stroke-width: 1.5; }
.rv-root .rv-cl-box-empty { fill: var(--rv-surface); stroke: var(--rv-mid); stroke-width: 1.4; }
.rv-root .rv-cl-box-accent { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1.5; }
.rv-root .rv-cl-ink { fill: none; stroke: var(--rv-text); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-cl-ink-fill { fill: var(--rv-text); stroke: none; }
.rv-root .rv-cl-mid { fill: none; stroke: var(--rv-mid); stroke-width: 1.6; stroke-linecap: round; }
.rv-root .rv-cl-paper { fill: none; stroke: var(--rv-surface); stroke-width: 1.7; stroke-linecap: round; }
.rv-root .rv-cl-triangle { fill: var(--rv-surface); stroke: var(--rv-text); stroke-width: 1.5; stroke-linejoin: round; }
.rv-root .rv-cl-detail { fill: var(--rv-text-2); font-size: ${String(Lt.detail.size)}px; font-weight: ${String(Lt.detail.weight)}; }
.rv-root .rv-cl-outcome, .rv-root .rv-cl-outcome tspan { font-style: italic; }
.rv-root .rv-cl-header { fill: var(--rv-text-2); font-size: ${String(Lt.header.size)}px; font-weight: ${String(Lt.header.weight)}; }
.rv-root .rv-cl-tally { fill: var(--rv-text); font-size: ${String(Lt.tally.size)}px; font-weight: ${String(Lt.tally.weight)}; }
`, kE = Sn({
  name: "checklist",
  summary: "What the person asked for set against what the agent did: each ask ticked with its result (done, partly, not done, done differently, dropped), the work linked to the asks it answers, work nobody asked for, and the risks still open, under a running tally; for the end of a piece of work whose request had several parts. Not for how the built thing works (flow, sequence, states), which files changed (tree) or what changed in them (code), or a number before and after (chart).",
  example: "checklist-order-emails.json",
  schema: yE,
  css: xE,
  normalise: fE,
  check: TO,
  size: (e) => vO(e),
  engine: (e) => new dE(e)
});
function ng(e, t = 0) {
  const s = e.map((i, r) => r).sort((i, r) => e[i].left - e[r].left || i - r), n = [], o = new Array(e.length).fill(0);
  for (const i of s) {
    const r = e[i];
    let a = 0;
    for (; a < n.length && n[a].some((l) => r.left < l.right + t && l.left < r.right + t); ) a++;
    a === n.length && n.push([]), n[a].push(r), o[i] = a;
  }
  return o;
}
function Ho(e) {
  return e.length === 0 ? 0 : Math.max(...e) + 1;
}
function Bo(e) {
  return [...e].length;
}
const Ya = 10n;
function Uo(e) {
  return Ya ** BigInt(Math.max(0, e));
}
function oo(e) {
  const t = Xs(e), s = t.startsWith("-"), n = s ? t.slice(1) : t, [o = "0", i = ""] = n.split("."), r = BigInt(`${o}${i}`);
  return { int: s ? -r : r, scale: i.length };
}
function xu(e) {
  return oo(e).scale;
}
function ec(e, t) {
  const s = Math.max(e.scale, t.scale);
  return [e.int * Uo(s - e.scale), t.int * Uo(s - t.scale), s];
}
function $E(e, t) {
  const [s, n] = ec(e, t);
  return s < n ? -1 : s > n ? 1 : 0;
}
function ME(e, t) {
  const [s, n, o] = ec(e, t);
  return { int: s - n, scale: o };
}
function Vo(e, t) {
  return { int: e.int * t, scale: e.scale };
}
function SE(e, t) {
  const [s, n] = ec(e, t);
  if (n <= 0n) return 0n;
  const o = s / n;
  return o * n < s ? o + 1n : o;
}
function og(e, t) {
  if (e.scale <= t) return e;
  const s = Uo(e.scale - t), n = e.int < 0n, o = n ? -e.int : e.int;
  let i = o / s;
  return o % s * 2n >= s && (i += 1n), { int: n ? -i : i, scale: t };
}
function Xo(e, t) {
  let s = e.int, n = e.scale;
  for (; n > 0 && s % Ya === 0n; )
    s /= Ya, n--;
  t !== void 0 && t > n && (s *= Uo(t - n), n = t);
  const o = s < 0n, i = (o ? -s : s).toString().padStart(n + 1, "0"), r = i.slice(0, i.length - n), a = n > 0 ? `.${i.slice(i.length - n)}` : "";
  return `${o ? "-" : ""}${r}${a}`;
}
function Lo(e) {
  return Number(Xo(e));
}
function he(e) {
  return Xs(e);
}
function ig(e, t) {
  const s = oo(e), n = oo(t);
  return og(ME(n, s), Math.min(3, Math.max(s.scale, n.scale)));
}
function OE(e, t) {
  return Lo(ig(e, t));
}
function Js(e, t, s) {
  return `${Xo(ig(e, t))} ${s}`;
}
function EE(e, t) {
  const s = 10 ** t, n = Math.floor(e * s + 0.5 + 1e-9);
  return Xo({ int: BigInt(n), scale: t });
}
function _E(e) {
  if (e === void 0) return null;
  const t = /^(\d\d):(\d\d)$/.exec(e);
  return t ? Number(t[1]) * 60 + Number(t[2]) : null;
}
const ta = 86400;
function rg(e) {
  return e === "h" ? 3600 : 60;
}
function sc(e, t) {
  const s = (e % ta + ta) % ta, n = Math.floor(s / 3600), o = Math.floor(s % 3600 / 60), i = s % 60, r = (a) => String(a).padStart(2, "0");
  return t ? `${r(n)}:${r(o)}:${r(i)}` : `${r(n)}:${r(o)}`;
}
function ag(e, t, s) {
  const n = og(Vo(t, BigInt(rg(s))), 0);
  return e * 60 + Number(n.int / Uo(n.scale));
}
function $n(e, t, s) {
  const n = ag(e, oo(t), s);
  return sc(n, n % 60 !== 0);
}
function TE(e, t, s) {
  const n = e * 60 + Math.floor(t * rg(s) + 0.5 + 1e-9);
  return sc(n, n % 60 !== 0);
}
function zE(e, t, s) {
  if (s !== null) {
    const i = e.map((a) => ag(s, a, t)), r = i.some((a) => a % 60 !== 0);
    return i.map((a) => sc(a, r));
  }
  const n = e.map((i) => {
    const r = Xo(i), a = r.indexOf(".");
    return a < 0 ? 0 : r.length - a - 1;
  }), o = Math.max(0, ...n);
  return e.map((i, r) => {
    const a = Xo(i, o);
    return r === e.length - 1 ? `${a} ${t}` : a;
  });
}
function qa(e, t, s, n) {
  return n === null ? s !== null ? $n(s, e, t) : `${he(e)} ${t}` : s !== null ? TE(s, e, t) : `${EE(e, Math.max(xu(n[0]), xu(n[1])))} ${t}`;
}
const RE = 8n, CE = {
  min: { steps: [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720], base: 1440 },
  h: { steps: [0.25, 0.5, 1, 2, 3, 6, 12], base: 24 }
};
function ku(e, t) {
  return t >= 0 ? { int: BigInt(e) * 10n ** BigInt(t), scale: 0 } : { int: BigInt(e), scale: -t };
}
function lg(e, t) {
  return $E(Vo(e, RE), t) >= 0;
}
function $u(e, t, s) {
  for (let n = s; n < s + 400; n++)
    for (const o of [1, 2, 5]) {
      const i = ku(o, n), r = t === 1n ? i : Vo(i, t);
      if (lg(r, e)) return r;
    }
  return ku(1, s + 400);
}
function AE(e, t) {
  if (t === "min" || t === "h") {
    const n = CE[t];
    for (const o of n.steps) {
      const i = oo(o);
      if (lg(i, e)) return i;
    }
    return $u(e, BigInt(n.base), 0);
  }
  const s = Math.floor(Math.log10(Math.max(Number.MIN_VALUE, Lo(e) / 8))) - 1;
  return $u(e, 1n, Number.isFinite(s) ? s : -30);
}
function IE(e, t, s) {
  const n = oo(e), o = AE(n, t), i = SE(n, o), r = [];
  for (let l = 0n; l <= i; l++) r.push(Vo(o, l));
  const a = Vo(o, i);
  return { unit: t, max: e, step: Lo(o), end: Lo(a), ticks: r.map(Lo), labels: zE(r, t, s) };
}
const PE = ["idle", "busy", "ok", "error", "off"], LE = ["idle", "ok", "error", "off"], jE = [
  { name: "group", line: !1, hideable: !0, noun: "group", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "lane", line: !1, hideable: !1, noun: "lane", patch: { status: null, badge: !0, label: !0, sublabel: !0 } },
  { name: "span", line: !1, hideable: !0, noun: "span", patch: { status: PE, badge: !0, label: !0, sublabel: !1 } },
  { name: "event", line: !1, hideable: !0, noun: "event", patch: { status: LE, badge: !1, label: !0, sublabel: !1 } }
];
function NE(e, t) {
  return t === null ? null : e.end <= t ? "done" : e.start < t ? "running" : "pending";
}
function WE(e, t) {
  return t === null ? null : e <= t ? "done" : "pending";
}
class nc {
  constructor(t) {
    this.scene = t, this.unit = t.unit, this.clock = _E(t.clock), this.groupIds = new Set(t.groups.map((o) => o.id)), this.laneIds = new Set(t.lanes.map((o) => o.id));
    let s = 0;
    const n = (o, i) => {
      const r = !this.index.get(o.id);
      this.index.add({ ends: null, sublabel: null, hidden: !1, change: null, ...o, order: s++ }), r && i.push(o.id);
    };
    t.groups.forEach((o, i) => n({ id: o.id, type: "group", path: ["groups", i], containers: [], label: o.label, hidden: o.hidden ?? !1, change: o.change ?? null, lane: null, group: null }, this.groups)), t.lanes.forEach((o, i) => {
      const r = o.group !== void 0 && this.groupIds.has(o.group) ? o.group : null;
      n({ id: o.id, type: "lane", path: ["lanes", i], containers: r === null ? [] : [r], label: o.label, sublabel: o.sublabel ?? null, change: o.change ?? null, lane: null, group: r }, this.lanes);
    }), t.spans.forEach((o, i) => {
      const r = this.laneIds.has(o.lane) ? o.lane : null;
      n({ id: o.id, type: "span", path: ["spans", i], containers: r === null ? [] : [r], label: o.label, hidden: o.hidden ?? !1, change: o.change ?? null, lane: r, group: null }, this.spans);
    }), t.events.forEach((o, i) => {
      const r = o.lane !== void 0 && this.laneIds.has(o.lane) ? o.lane : null;
      n({ id: o.id, type: "event", path: ["events", i], containers: r === null ? [] : [r], label: o.label, hidden: o.hidden ?? !1, change: o.change ?? null, lane: r, group: null }, this.events);
    }), this.index.seal(), this.lastings = this.foldTimes(), this.max = this.computeMax();
  }
  scene;
  index = new En(jE);
  groups = [];
  lanes = [];
  spans = [];
  events = [];
  lastings;
  unit;
  clock;
  max;
  axisCache = null;
  laneIds;
  groupIds;
  get(t) {
    return this.index.get(t);
  }
  typeOf(t) {
    return this.index.get(t)?.type;
  }
  isTimed(t) {
    const s = this.typeOf(t);
    return s === "span" || s === "event";
  }
  laneOf(t) {
    return this.index.get(t)?.lane ?? null;
  }
  groupOf(t) {
    return this.index.get(t)?.group ?? null;
  }
  lanesOf(t) {
    return this.lanes.filter((s) => this.groupOf(s) === t);
  }
  spansOf(t) {
    return this.spans.filter((s) => this.laneOf(s) === t);
  }
  eventsOf(t) {
    return this.events.filter((s) => this.laneOf(s) === t);
  }
  lasting(t) {
    const s = this.lastings[t + 1];
    if (!s) throw new RangeError(`No step ${String(t)} in this scene.`);
    return s;
  }
  get axis() {
    return this.axisCache || (this.axisCache = IE(this.max > 0 ? this.max : 1, this.unit, this.clock)), this.axisCache;
  }
  everNow() {
    return this.lastings.some((t) => t.now !== null) || this.scene.steps.some((t) => typeof t.now == "number");
  }
  variants(t, s) {
    const n = this.index.get(t), o = /* @__PURE__ */ new Set(), i = s === "badge" ? null : n?.[s];
    typeof i == "string" && o.add(i);
    for (const r of this.scene.steps) {
      const a = r.set?.[t]?.[s];
      typeof a == "string" && o.add(a);
    }
    return [...o];
  }
  longest(t, s) {
    let n = null;
    for (const o of this.variants(t, s)) (n === null || [...o].length > [...n].length) && (n = o);
    return n;
  }
  marked(t) {
    return this.index.get(t)?.change !== null || this.scene.steps.some((s) => s.mark?.[t] !== void 0 && s.mark[t] !== "none");
  }
  spanTimes(t) {
    const s = [];
    for (const n of this.lastings) {
      const o = n.spans.get(t);
      o && s.push(o);
    }
    return s;
  }
  eventTimes(t) {
    const s = [];
    for (const n of this.lastings) {
      const o = n.events.get(t);
      o !== void 0 && s.push(o);
    }
    return s;
  }
  arrivals(t, s) {
    const n = [];
    for (const [o, i] of s.spans) i.end === t && n.push(o);
    for (const [o, i] of s.events) i === t && n.push(o);
    return n;
  }
  foldTimes() {
    const t = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
    for (const a of this.scene.spans)
      n.has(a.id) || this.index.get(a.id)?.type !== "span" || n.set(a.id, { start: a.start, end: a.end });
    for (const a of this.scene.events)
      o.has(a.id) || this.index.get(a.id)?.type !== "event" || o.set(a.id, a.time);
    for (const [a, l] of n) t.set(a, l);
    for (const [a, l] of o) s.set(a, l);
    let i = { spans: new Map(t), events: new Map(s), now: null, named: [] };
    const r = [i];
    for (const a of this.scene.steps) {
      const l = new Map(i.spans), c = new Map(i.events), h = [];
      for (const [d, f] of Object.entries(a.times ?? {})) {
        const p = this.typeOf(d);
        if (p === "span") {
          const g = l.get(d), b = n.get(d);
          if (!g || !b) continue;
          l.set(d, f === null ? b : { start: typeof f.start == "number" ? f.start : g.start, end: typeof f.end == "number" ? f.end : g.end }), h.push(d);
        } else if (p === "event") {
          const g = o.get(d);
          if (g === void 0) continue;
          c.set(d, f === null ? g : typeof f.time == "number" ? f.time : c.get(d) ?? g), h.push(d);
        }
      }
      const u = a.now === void 0 ? i.now : typeof a.now == "number" && a.now >= 0 ? a.now : null;
      i = { spans: l, events: c, now: u, named: h }, r.push(i);
    }
    return r;
  }
  computeMax() {
    let t = 0;
    for (const s of this.lastings) {
      for (const n of s.spans.values()) Number.isFinite(n.end) && (t = Math.max(t, n.end));
      for (const n of s.events.values()) Number.isFinite(n) && (t = Math.max(t, n));
      s.now !== null && (t = Math.max(t, s.now));
    }
    return t;
  }
}
const Ft = {
  line: 1.3,
  pad: 1.2,
  axis: 60,
  labelExtra: 2.4,
  bar: 1.6,
  header: 2.5,
  tab: 1.6,
  under: 1,
  edges: 2.4,
  pictureX: 6.2,
  pictureY: 6,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60
};
function ZE(e, t) {
  const s = e.longest(t, "label") ?? "";
  let n = "";
  for (const i of e.spanTimes(t)) {
    const r = Js(i.start, i.end, e.unit);
    Bo(r) > Bo(n) && (n = r);
  }
  const o = e.longest(t, "badge");
  return `${s}  ${n}${o !== null ? ` ${o}` : ""}`;
}
function Mu(e, t, s) {
  const n = Vn(t, "ui") + Ft.pad, o = e.map((i) => i / s * Ft.axis);
  return { left: Math.min(...o) - n / 2, right: Math.max(...o) + n / 2 };
}
function GE(e, t) {
  return e.spanTimes(t).map((s) => (s.start + s.end) / 2);
}
function Su(e, t, s) {
  const n = [];
  if (t !== null) for (const o of e.spansOf(t)) n.push(Mu(GE(e, o), ZE(e, o), s));
  for (const o of e.eventsOf(t)) n.push(Mu(e.eventTimes(o), e.longest(o, "label") ?? "", s));
  return Ho(ng(n));
}
function DE(e) {
  let t = 0;
  for (const s of e.lanes) {
    const n = e.longest(s, "badge"), o = Vn(e.longest(s, "label") ?? "", "semibold") + (n !== null ? Vn(` ${n}`, "ui") : 0);
    t = Math.max(t, o, Vn(e.longest(s, "sublabel") ?? "", "ui"));
  }
  return t;
}
function FE(e) {
  const t = e.axis.end, s = DE(e) + Ft.labelExtra, n = /* @__PURE__ */ new Map();
  let o = 0;
  for (const d of e.lanes) {
    const f = Su(e, d, t), p = Ft.line * f + Ft.bar + Ft.pad;
    n.set(d, { lines: f, height: p }), o += p;
  }
  const i = Su(e, null, t), r = Ft.line + (e.everNow() ? Ft.tab : 0) + Ft.line * i + (e.eventsOf(null).length > 0 ? Ft.under : 0), a = Ft.header * e.groups.length, l = Ft.edges + s + Ft.pad + Ft.axis, c = Ft.edges + r + o + a, h = e.scene.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), u = h.length === 0 ? 0 : Math.max(...h.map(Bo)) <= Ft.titleChars ? Ft.titleShort : Ft.titleLong;
  return { labelColumn: s, lanes: n, globalLines: i, above: r, groups: a, width: l, height: c, titleRoom: u, pictureWidth: l + Ft.pictureX, pictureHeight: c + Ft.pictureY + u };
}
const Mo = /* @__PURE__ */ new Map(), HE = 64;
function BE(e) {
  const t = e.lanes.flatMap((s) => [...e.variants(s, "label"), ...e.variants(s, "sublabel")]).sort((s, n) => Bo(n) - Bo(s) || s.localeCompare(n)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${Tt(t)})` : "";
}
function UE(e) {
  const t = new nc(e), s = FE(t), n = 'Steps whose "camera" names a few lanes still show those readable.';
  return {
    width: s.pictureWidth,
    height: s.pictureHeight,
    narrower: `Shorten the labels, sublabels and badges of the lanes${BE(t)}: the axis keeps its length, so the label column is what makes the picture wider. ${n}`,
    lower: `Use fewer lanes or groups, shorten the labels of spans and events, or put fewer spans in one lane. ${n}`
  };
}
function VE(e) {
  const t = JSON.stringify(e), s = Mo.get(t);
  if (s) return s;
  const n = UE(e);
  if (Mo.size >= HE) {
    const o = Mo.keys().next().value;
    o !== void 0 && Mo.delete(o);
  }
  return Mo.set(t, n), n;
}
const ke = {
  lanes: { recommended: 8, hard: 16 },
  groups: { recommended: 3, hard: 4 },
  spans: { recommended: 16, hard: 40 },
  spansPerLane: { recommended: 4, hard: 12 },
  events: { recommended: 6, hard: 16 },
  timesPerStep: { recommended: 6, hard: 40 },
  shortSpan: 100
}, XE = ["ms", "s", "min", "h", "d"], cg = /^([01][0-9]|2[0-3]):[0-5][0-9]$/, Ka = (e) => Ss().meta({ minimum: 0 }).describe(e), YE = jt({
  id: Dt,
  label: ae,
  hidden: Se().optional(),
  ...te
}), qE = jt({
  id: Dt,
  label: ae.describe("Who does the work: a route, a worker, a job"),
  sublabel: ao.optional(),
  group: Dt.optional().describe('Id of the group whose frame holds this lane. The lanes of one group follow each other in "lanes"'),
  ...te
}), KE = jt({
  id: Dt,
  label: ae.describe("Names the work. The duration is drawn after it by itself"),
  lane: Dt.describe("Id of the lane that holds this span"),
  start: Ka("In the scene's unit, at least 0"),
  end: Ka("In the scene's unit, greater than start"),
  hidden: Se().optional(),
  ...te
}), JE = jt({
  id: Dt,
  label: ae,
  time: Ka("In the scene's unit, at least 0"),
  lane: Dt.optional().describe("Id of the lane the event is in. Without it the event belongs to the whole axis"),
  hidden: Se().optional(),
  ...te
}), QE = jt({
  start: Ss().optional(),
  end: Ss().optional(),
  time: Ss().optional()
}).describe('For a span: "start", "end" or both. For an event: "time"'), t_ = {
  unit: Le(XE).describe("Unit of every time in the scene"),
  clock: Kt().meta({ pattern: cg.source }).optional().describe('"HH:MM", 24-hour: the time of day at time 0. Only with the unit "min" or "h"'),
  groups: yt(YE).max(ke.groups.hard).optional().describe('Frames around lanes, for example "Before" and "After"'),
  lanes: yt(qE).min(1).max(ke.lanes.hard).describe("Rows, top to bottom"),
  spans: yt(KE).max(ke.spans.hard).optional().describe("Stretches of work. Spans of one lane never overlap"),
  events: yt(JE).max(ke.events.hard).optional().describe("Moments")
}, e_ = {
  times: Us($e, Ko([QE, Hd()])).meta({ maxProperties: ke.timesPerStep.hard }).optional().describe("Move spans and events in time: id → new times, or null to return to the definition. A key left out keeps its value"),
  now: Ss().meta({ minimum: 0 }).nullable().optional().describe("The time where the now line stands, or null for no now line")
}, s_ = Mn("timeline", t_, e_), n_ = ["time", "now", "now-off"], hg = "now", ug = "now-off", Ja = { forward: 1200, back: Zt.main, fade: Zt.main };
function Qa(e) {
  return `time:${e}`;
}
function o_(e, t) {
  return e !== null && e < t ? Ja.forward : Ja.back;
}
function dg(e) {
  return {
    kinds: n_,
    initial: () => e.lasting(-1),
    lasting: (t, s, n, o) => e.lasting(o),
    moment: () => null,
    nameable: (t, s) => {
      if (!(s !== "show" && s !== "hide" || e.typeOf(t) !== "lane"))
        return { message: "Lanes cannot be hidden.", hint: `Hide the spans and events of ${T(t)}, or put the lane in a group and hide the group.` };
    },
    seeds: (t, s) => {
      const n = [];
      Object.keys(s.times ?? {}).filter((a) => e.isTimed(a)).forEach((a, l) => n.push({ id: Qa(a), kind: "time", targets: [a], stepOrder: l, sceneOrder: e.index.order(a), timing: { at: "t0", duration: Zt.main } }));
      const i = t.prev.lasting.now, r = t.cur.lasting.now;
      if (r !== null && r !== i) {
        const a = i !== null ? e.arrivals(r, t.cur.lasting) : [];
        n.push({ id: hg, kind: "now", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: o_(i, r), arrives: a }], self: null } });
      }
      return r === null && i !== null && n.push({ id: ug, kind: "now-off", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: Ja.fade } }), n;
    }
  };
}
const i_ = 'The now line shows which spans are running. Use "busy", "ok", "error" or "off".', r_ = /^"([^"]+)" cannot be shown here: its lane "([^"]+)" is hidden at this step\.$/, Yo = `Times count from 0: "start", "end" and "time" are numbers of at least 0 in the scene's unit.`;
function fg(...e) {
  return e.filter((t) => t !== void 0 && t !== "").join(" ");
}
function fr(e) {
  return e.join(", ");
}
function ea(e, t, s, n, o, i) {
  const r = o === "lane" ? t.lanes : t.groups;
  if (r.includes(n)) return;
  const a = No(o), l = t.get(n);
  if (r.length === 0) {
    e.error(s, `No ${o} with id ${T(n)}: the scene has no "${o}s".`, `Add a ${o} with the id ${T(n)} to "${o}s", or remove "${o}" from this ${i}.`);
    return;
  }
  if (l) {
    e.error(s, `${T(n)} is ${l.type === "event" ? "an" : "a"} ${l.type}, not a ${o}.`, `${a}s: ${fr(r)}.`);
    return;
  }
  e.error(s, `No ${o} with id ${T(n)}.`, fg(ve(n, r), `${a}s: ${fr(r)}.`));
}
function a_(e, t, s) {
  const n = t.lanes.flatMap((h, u) => h.group === s ? [u] : []), o = n[0], i = n[n.length - 1];
  if (o === void 0 || i === void 0 || i - o + 1 === n.length) return;
  const r = [];
  for (let h = o; h <= i; h++) {
    const u = t.lanes[h];
    if (!u) continue;
    const d = u.group === s, f = r[r.length - 1];
    f && f.inside === d ? f.ids.push(u.id) : r.push({ inside: d, ids: [u.id], start: h });
  }
  const a = r[0], l = r.find((h, u) => u > 0 && h.inside);
  if (!a || !l) return;
  const c = r.map((h) => Tt(h.ids)).join(", then ");
  e.error(["lanes", l.start, "group"], `Lanes of group ${T(s)} are not listed together: ${c}.`, `Move ${T(l.ids[0] ?? "")} next to ${T(a.ids[a.ids.length - 1] ?? "")} in "lanes".`);
}
function l_(e, t, s) {
  for (const n of e.index.duplicates)
    s.error([...n.path, "id"], `The id ${T(n.id)} is already used at ${as(n.first)}.`, "Ids are unique in the whole scene: groups, lanes, spans and events together. Rename one of the two.");
  Qe(s, ["lanes"], t.lanes.length, ke.lanes, "lanes", "Merge lanes whose work the story does not tell apart, or split the picture into two scenes."), Qe(s, ["groups"], t.groups.length, ke.groups, "groups", 'Use two groups, before and after, or move the same spans with "times" instead.'), Qe(s, ["spans"], t.spans.length, ke.spans, "spans", "Merge short spans into one, or split the picture into two scenes."), Qe(s, ["events"], t.events.length, ke.events, "events", "Keep the moments the story names."), t.groups.forEach((n, o) => ue(s, ["groups", o], n)), t.lanes.forEach((n, o) => {
    ue(s, ["lanes", o], n), n.group !== void 0 && ea(s, e, ["lanes", o, "group"], n.group, "group", "lane");
    const i = t.spans.filter((r) => r.lane === n.id).length;
    i > ke.spansPerLane.hard ? s.error(["lanes", o], `Lane ${T(n.id)} holds ${String(i)} spans; the limit is ${String(ke.spansPerLane.hard)}.`, "Merge spans that follow each other into one, or move some into another lane.") : i > ke.spansPerLane.recommended && s.warn(["lanes", o], `Lane ${T(n.id)} holds ${String(i)} spans; up to ${String(ke.spansPerLane.recommended)} reads best.`, "Merge spans that follow each other into one, or move some into another lane.");
  }), t.spans.forEach((n, o) => {
    ue(s, ["spans", o], n), ea(s, e, ["spans", o, "lane"], n.lane, "lane", "span");
  }), t.events.forEach((n, o) => {
    ue(s, ["events", o], n), n.lane !== void 0 && ea(s, e, ["events", o, "lane"], n.lane, "lane", "event");
  });
  for (const n of e.groups) a_(s, t, n);
}
function c_(e, t) {
  const s = e.clock;
  if (s !== void 0) {
    if (!cg.test(s)) {
      t.error(["clock"], `"clock" must be a time of day written "HH:MM", from "00:00" to "23:59", not ${T(s)}.`, 'Write the time of day at time 0, for example "02:00", or leave "clock" out.');
      return;
    }
    e.unit !== "min" && e.unit !== "h" && t.error(["clock"], '"clock" needs the unit "min" or "h".', 'Write times in minutes or hours from the clock time, or leave "clock" out.');
  }
}
function Mi(e, t) {
  if (e.typeOf(t) === "event") {
    const n = e.scene.events.find((o) => o.id === t)?.time ?? 0;
    return `{ "time": ${he(n)} }`;
  }
  const s = e.scene.spans.find((n) => n.id === t);
  return `{ "start": ${he(s?.start ?? 0)}, "end": ${he(s?.end ?? 1)} }`;
}
function h_(e, t, s) {
  const n = [...e.spans, ...e.events];
  t.steps.forEach((o, i) => {
    const r = ["steps", i];
    typeof o.now == "number" && o.now < 0 && s.error([...r, "now"], '"now" must be a number of at least 0, or null.', `${he(o.now)} is before the start of the axis. ${Yo}`);
    const a = Object.entries(o.times ?? {});
    a.length > ke.timesPerStep.hard ? s.error([...r, "times"], `"times" has ${String(a.length)} entries; the limit is ${String(ke.timesPerStep.hard)}.`, "Move fewer spans and events in one step.") : a.length > ke.timesPerStep.recommended && s.warn([...r, "times"], `"times" has ${String(a.length)} entries; up to ${String(ke.timesPerStep.recommended)} reads best.`, "Move the spans of one change in one step and the rest in the next.");
    for (const [l, c] of a) {
      const h = [...r, "times", l], u = e.typeOf(l);
      if (u === void 0) {
        s.error(h, `No span or event with id ${T(l)}.`, fg(ve(l, n), n.length > 0 ? `Spans and events: ${fr(n)}.` : "The scene has no spans or events."));
        continue;
      }
      if (u === "lane" || u === "group") {
        const f = u === "lane" ? [...e.spansOf(l), ...e.eventsOf(l)] : e.lanesOf(l).flatMap((p) => [...e.spansOf(p), ...e.eventsOf(p)]);
        s.error(h, `"times" moves spans and events, and ${T(l)} is a ${u}.`, f.length > 0 ? `Name its spans and events one by one: ${fr(f)}.` : `The ${u} holds no spans or events to move.`);
        continue;
      }
      if (c === null) continue;
      const d = Object.keys(c);
      u === "event" && (c.start !== void 0 || c.end !== void 0) ? s.error(h, `"times.${l}" is an event; it takes "time" only.`, `Write ${Mi(e, l)}.`) : u === "span" && c.time !== void 0 ? s.error(h, `"times.${l}" is a span; it takes "start" and "end" only.`, `Write ${Mi(e, l)}, or leave out the one that stays.`) : d.length === 0 && s.error(h, `"times.${l}" is empty.`, u === "event" ? `Write ${Mi(e, l)}, or null to return the event to its definition.` : `Give the span a new "start", "end" or both, as in ${Mi(e, l)}, or write null to return it to its definition.`);
    }
  });
}
function u_(e, t) {
  return e.start < t.end && t.start < e.end;
}
function tl(e) {
  return `${he(e.start)} to ${he(e.end)}`;
}
function d_(e, t) {
  const s = t.errors.length;
  return e.spans.forEach((n, o) => {
    n.start < 0 && t.error(["spans", o, "start"], `Span ${T(n.id)} starts at ${he(n.start)}, before 0.`, Yo), n.end <= n.start && t.error(["spans", o, "end"], n.end === n.start ? `Span ${T(n.id)} ends at ${he(n.end)}, where it starts.` : `Span ${T(n.id)} ends at ${he(n.end)}, before it starts at ${he(n.start)}.`, '"end" must be greater than "start". A moment with no length is an event.');
  }), e.events.forEach((n, o) => {
    n.time < 0 && t.error(["events", o, "time"], `Event ${T(n.id)} is at ${he(n.time)}, before 0.`, Yo);
  }), t.errors.length === s;
}
function f_(e, t, s) {
  const n = s.errors.length, o = e.lasting(t);
  for (const i of o.named) {
    const r = ["steps", t, "times", i], a = o.spans.get(i);
    if (a) {
      a.start < 0 && s.error(r, `"times" moves span ${T(i)} to start at ${he(a.start)}, before 0.`, Yo), a.end <= a.start && s.error(r, `"times" makes span ${T(i)} end at ${he(a.end)}, ${a.end === a.start ? "where it starts" : `before it starts at ${he(a.start)}`}.`, '"end" must be greater than "start". A key left out keeps its value from the step before.');
      continue;
    }
    const l = o.events.get(i);
    l !== void 0 && l < 0 && s.error(r, `"times" moves event ${T(i)} to ${he(l)}, before 0.`, Yo);
  }
  return s.errors.length === n;
}
function Ou(e, t, s, n) {
  if (t < 0)
    return ["spans", Math.max(e.scene.spans.findIndex((r) => r.id === s), e.scene.spans.findIndex((r) => r.id === n))];
  const o = e.lasting(t).named;
  return ["steps", t, "times", o.includes(s) ? s : n];
}
function p_(e, t) {
  const s = /* @__PURE__ */ new Set(), n = e.lasting(-1).spans;
  for (let o = -1; o < e.scene.steps.length; o++) {
    const i = e.lasting(o);
    if (o >= 0 && i.named.length === 0 || o >= 0 && !f_(e, o, t)) continue;
    const r = o < 0 ? "" : ` at steps[${String(o)}]`;
    for (const a of e.lanes) {
      const l = e.get(a)?.label ?? a, c = e.spansOf(a);
      for (let h = 0; h < c.length; h++)
        for (let u = h + 1; u < c.length; u++) {
          const d = c[h], f = c[u];
          if (o >= 0 && !i.named.includes(d) && !i.named.includes(f)) continue;
          const p = i.spans.get(d), g = i.spans.get(f), b = n.get(d), m = n.get(f);
          if (!p || !g || !b || !m) continue;
          const x = `${d}\0${f}`;
          if (s.has(x)) continue;
          const [M, w] = b.start <= m.start ? [d, f] : [f, d], v = i.spans.get(M), k = i.spans.get(w);
          if (u_(p, g))
            s.add(x), t.error(Ou(e, o, f, d), `Spans ${T(M)} and ${T(w)} overlap in lane ${T(a)}${r}: ${tl(v)} and ${tl(k)}.`, `Put one of them in another lane, or change its times so that one ends before the other starts. Work that runs at the same time as other work in ${T(l)} goes into a lane of its own.`);
          else if (o >= 0 && v.start >= k.end) {
            s.add(x);
            const E = i.named.includes(M) ? M : w, S = E === M ? w : M;
            t.error(Ou(e, o, E, S), `"times" moves span ${T(E)} past span ${T(S)} in lane ${T(a)}${r}.`, "Spans of one lane keep their order. Put one of them in another lane.");
          }
        }
    }
  }
}
function g_(e, t) {
  const s = e.axis.end / ke.shortSpan, n = /* @__PURE__ */ new Set();
  for (let o = -1; o < e.scene.steps.length; o++) {
    const i = e.lasting(o);
    for (const [r, a] of i.spans) {
      if (n.has(r) || a.end - a.start >= s || o >= 0 && !i.named.includes(r)) continue;
      n.add(r);
      const l = e.scene.spans.findIndex((h) => h.id === r), c = o < 0 ? ["spans", l] : ["steps", o, "times", r];
      t.warn(c, `Span ${T(r)} is shorter than a hundredth of the axis${o < 0 ? "" : ` at steps[${String(o)}]`} and will be hard to see.`, "Draw a moment this short as an event, or use a smaller unit.");
    }
  }
}
function m_(e, t) {
  e.scene.steps.forEach((s, n) => {
    const o = e.lasting(n - 1), i = e.lasting(n);
    for (const r of i.named) {
      const a = ["steps", n, "times", r], l = i.spans.get(r), c = o.spans.get(r);
      l && c && l.start === c.start && l.end === c.end && t.warn(a, `"times.${r}" changes nothing: span ${T(r)} already runs from ${tl(l)} here.`, "Remove the entry, or give the span its new times.");
      const h = i.events.get(r);
      h !== void 0 && h === o.events.get(r) && t.warn(a, `"times.${r}" changes nothing: event ${T(r)} is already at ${he(h)} here.`, "Remove the entry, or give the event its new time.");
    }
  });
}
function b_(e, t) {
  const s = e.axis.end / ke.shortSpan;
  e.scene.steps.forEach((n, o) => {
    const i = e.lasting(o - 1).now, r = e.lasting(o), a = r.now;
    if (i === null || a === null || i === a) return;
    const l = (c, h, u) => {
      const d = r.spans.get(u), f = r.events.get(u), p = d ? d.end : f;
      p === void 0 || p === a || Math.abs(p - a) > s || t.warn(c, `${T(h)} on ${T(u)} starts at once: its ${d ? "end" : "time"} is ${he(p)}, but the now line stops at ${he(a)}.`, "Write the same number in both to make the change wait for the line.");
    };
    for (const c of Object.keys(n.set ?? {})) l(["steps", o, "set", c], "set", c);
    for (const c of Object.keys(n.mark ?? {})) l(["steps", o, "mark", c], "mark", c);
    (n.pulse ?? []).forEach((c, h) => l(["steps", o, "pulse", h], "pulse", c));
  });
}
function v_(e, t, s) {
  if (!d_(t, s)) return;
  const n = s.errors.length;
  if (p_(e, s), e.max <= 0) {
    s.error([t.spans.length > 0 ? "spans" : t.events.length > 0 ? "events" : "lanes"], "Every time in the scene is 0.", "Give at least one span or event a time greater than 0.");
    return;
  }
  s.errors.length > n || (g_(e, s), m_(e, s), b_(e, s));
}
function w_(e, t, s) {
  const n = s.sink, o = new nc(t), i = n.errors.length;
  l_(o, t, n), c_(t, n), h_(o, t, n), Ht(n, ["title"], t.title, st.sceneTitle, "The title"), Ht(n, ["summary"], t.summary, st.summary, "The summary"), On(n, t.steps.length, s.inDeck), n.errors.length === i && v_(o, t, n);
  const a = new We(o.index, t.steps, dg(o)).refs(n), l = n.errors.length;
  t.steps.forEach((c, h) => a.checkCommon(h, c));
  for (const c of n.errors.slice(l)) {
    c.message === 'A span cannot have the status "active".' && (c.hint = i_);
    const h = r_.exec(c.message), u = h ? o.groupOf(h[2] ?? "") : null;
    if (!h || u === null) continue;
    const [, d = "", f = ""] = h;
    c.message = `${T(d)} cannot be shown here: its lane ${T(f)} is in the group ${T(u)}, which is hidden at this step.`, c.hint = `Show ${T(u)} in the same step or earlier, or show ${T(d)} at a later step. Lanes cannot be shown or hidden themselves.`;
  }
}
function y_(e, t) {
  return e.start === t.start && e.end === t.end;
}
function el(e, t, s, n) {
  return s >= 1 ? [{ value: t, opacity: 1 }] : s <= 0 ? [{ value: e, opacity: 1 }] : [
    { value: e, opacity: 1 - s },
    { value: t, opacity: s }
  ];
}
function x_(e, t, s, n, o) {
  const i = y_(t, s), r = el(Js(t.start, t.end, e.unit), Js(s.start, s.end, e.unit), n).map(({ value: c, opacity: h }) => ({ text: c, opacity: h })), a = r.length === 2 && r[0]?.text === r[1]?.text ? [{ text: r[1]?.text ?? "", opacity: 1 }] : r;
  if (i || n >= 1) return { copies: [{ ...s, opacity: 1 }], durations: a };
  if (o === "reduced") return { copies: el(t, s, n).map(({ value: c, opacity: h }) => ({ ...c, opacity: h })), durations: a };
  const l = Ae(n);
  return { copies: [{ start: Wt(t.start, s.start, l), end: Wt(t.end, s.end, l), opacity: 1 }], durations: a };
}
function k_(e, t, s, n) {
  return e === t || s >= 1 ? { copies: [{ time: t, opacity: 1 }] } : n === "reduced" ? { copies: el(e, t, s).map(({ value: o, opacity: i }) => ({ time: o, opacity: i })) } : { copies: [{ time: Wt(e, t, Ae(s)), opacity: 1 }] };
}
function $_(e, t, s, n, o, i) {
  const r = (c) => qa(c, e.unit, e.clock, null);
  if (s === null) {
    if (t === null) return [];
    const c = ie(n.byId.get(ug), o);
    return c >= 1 ? [] : [{ time: t, opacity: 1 - c, tab: r(t) }];
  }
  if (t === s) return [{ time: s, opacity: 1, tab: r(s) }];
  const a = ie(n.byId.get(hg), o);
  if (t === null) return a <= 0 ? [] : [{ time: s, opacity: a, tab: r(s) }];
  if (a >= 1) return [{ time: s, opacity: 1, tab: r(s) }];
  if (a <= 0) return [{ time: t, opacity: 1, tab: r(t) }];
  if (i === "reduced")
    return [
      { time: t, opacity: 1 - a, tab: r(t) },
      { time: s, opacity: a, tab: r(s) }
    ];
  const l = Wt(t, s, Ae(a));
  return [{ time: l, opacity: 1, tab: qa(l, e.unit, e.clock, [t, s]) }];
}
function M_(e, t, s, n) {
  if (n !== "full") return !1;
  const o = t.state(s);
  return o.pulse.length > 0 ? !0 : e.spans.some((i) => o.drawn.has(i) && o.objects.get(i)?.status === "busy");
}
function S_(e, t, s, n, o, i) {
  const r = Math.max(0, n), a = e.lasting(s - 1), l = e.lasting(s), c = /* @__PURE__ */ new Map();
  for (const [u, d] of l.spans) {
    const f = a.spans.get(u) ?? d;
    c.set(u, x_(e, f, d, ie(o.byId.get(Qa(u)), r), i));
  }
  const h = /* @__PURE__ */ new Map();
  for (const [u, d] of l.events) {
    const f = a.events.get(u) ?? d;
    h.set(u, k_(f, d, ie(o.byId.get(Qa(u)), r), i));
  }
  return {
    common: t.commonFrame(s, r, o, i),
    loops: M_(e, t, s, i),
    step: s,
    t: r,
    motion: i,
    objects: t.objectFrames(s, r, o, i, () => 1),
    spans: c,
    events: h,
    now: $_(e, a.now, l.now, o, r, i),
    busyPhase: lo(r, i)
  };
}
function Eu(e, t, s, n, o, i) {
  const r = e.lasting(s), a = t.settled(s, n, o, i), l = /* @__PURE__ */ new Map();
  for (const [u, d] of r.spans) l.set(u, { copies: [{ ...d, opacity: 1 }], durations: [{ text: Js(d.start, d.end, e.unit), opacity: 1 }] });
  const c = /* @__PURE__ */ new Map();
  for (const [u, d] of r.events) c.set(u, { copies: [{ time: d, opacity: 1 }] });
  const h = r.now === null ? [] : [{ time: r.now, opacity: 1, tab: qa(r.now, e.unit, e.clock, null) }];
  return { common: a.common, step: s, t: 0, motion: o, objects: a.objects, spans: l, events: c, now: h, busyPhase: 0 };
}
const Ge = 13, rt = {
  lane: j.label,
  sub: j.sublabel,
  span: { size: 13, weight: 500, family: "sans", line: 17 },
  duration: { size: 12, weight: 400, family: "mono", line: 15 },
  tick: { size: 12, weight: 400, family: "mono", line: 15 },
  tab: { size: 12, weight: 600, family: "mono", line: 15 },
  group: j.groupLabel
}, X = {
  pad: Ft.pad * Ge,
  gap: Ft.pad * Ge,
  line: Ft.line * Ge,
  band: Ft.bar * Ge,
  lanePad: Ft.pad / 2 * Ge,
  header: Ft.header * Ge,
  tab: Ft.tab * Ge,
  tickRow: Ft.line * Ge,
  axis: Ft.axis * Ge,
  bar: 14,
  barMin: 4,
  diamond: 14,
  textGap: 8,
  sep: 8,
  glyph: 13.5,
  glyphGap: 4,
  badgeGap: 6,
  markX: 0.5 * Ge,
  labelX: 1.4 * Ge,
  labelEnd: 1 * Ge,
  frameInset: 0.5 * Ft.pad * Ge,
  frameGap: 2,
  frameRadius: 12,
  titleX: 14,
  tabHeight: 16,
  tabPadX: 6,
  tabLift: 4.8,
  tabClear: 15,
  overhang: 6,
  minAxis: 312,
  under: 13,
  subGap: 8
}, io = { pad: 0.6 * 13, frameInset: 0.3 * 13, markX: 7.5, x0: 22, textReach: 4 }, _u = 16 / 9, Tu = 1.25, O_ = 4;
function sl(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / _u) / Math.log(Tu));
  return _u * Tu ** Math.max(-8, Math.min(8, t));
}
function rs(e, t) {
  return e.x0 + t / e.end * e.length;
}
function pg(e, t) {
  const s = e.label === null ? 0 : t.width(e.label, rt.span), n = t.width(e.duration, rt.duration), o = e.badge === null ? 0 : X.badgeGap + qt(e.badge, t);
  return (e.marked ? X.glyph + X.glyphGap : 0) + s + X.sep + n + o;
}
function gg(e, t, s) {
  const n = rs(e, t);
  return { left: n, right: Math.max(rs(e, s), n + X.barMin) };
}
function qo(e, t, s, n) {
  return Math.max(s, Math.min(n - t, e - t / 2));
}
function bn(e, t, s) {
  return Math.max(0, ...e.map((n) => s.width(n, t)));
}
function E_(e, t) {
  const s = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map();
  for (const o of e.spans) {
    const i = e.spanTimes(o).map((c) => Js(c.start, c.end, e.unit)), r = e.variants(o, "badge"), a = e.variants(o, "label"), l = (e.marked(o) ? X.glyph + X.glyphGap : 0) + bn(a, rt.span, t) + X.sep + bn(i, rt.duration, t) + (r.length > 0 ? X.badgeGap + Math.max(...r.map((c) => qt(c, t))) : 0);
    s.set(o, l);
  }
  for (const o of e.events) n.set(o, bn(e.variants(o, "label"), rt.span, t));
  return { span: s, event: n };
}
function __(e, t) {
  let s = 0;
  for (const n of e.lanes) {
    const o = bn(e.variants(n, "label"), rt.lane, t), i = e.variants(n, "badge"), r = i.length > 0 ? X.badgeGap + Math.max(...i.map((a) => qt(a, t))) : 0;
    s = Math.max(s, o + r, bn(e.variants(n, "sublabel"), rt.sub, t));
  }
  return X.labelX + s + X.labelEnd;
}
function mg(e, t) {
  return e ? t ? { height: Math.max(X.tab, X.tabHeight + X.tabClear), lift: X.tabClear } : { height: X.tab, lift: X.tabLift } : { height: 0, lift: 0 };
}
function T_(e, t, s, n) {
  const o = e.model, i = [];
  if (o.typeOf(s) === "span")
    for (const l of o.spanTimes(s)) {
      const c = gg(t, l.start, l.end);
      i.push((c.left + c.right) / 2);
    }
  else
    for (const l of o.eventTimes(s)) i.push(rs(t, l));
  let r = 1 / 0, a = -1 / 0;
  for (const l of i) {
    const c = qo(l, n, t.textLeft, t.textRight);
    r = Math.min(r, c), a = Math.max(a, c + n);
  }
  return i.length > 0 ? { left: r, right: a } : { left: 0, right: 0 };
}
function z_(e, t) {
  return [...t === null ? [] : e.model.spansOf(t), ...e.model.eventsOf(t)];
}
function pr(e, t, s) {
  const n = z_(e, s), o = n.map((i) => T_(e, t, i, (e.model.typeOf(i) === "span" ? e.texts.span.get(i) : e.texts.event.get(i)) ?? 0));
  return { ids: n, extents: o, lines: ng(o, X.textGap) };
}
function bg(e) {
  return e.portrait ? io.x0 : X.pad + e.labelWidth + X.gap;
}
function vg(e) {
  return e < X.axis - 0.5;
}
function wg(e, t) {
  const s = e.portrait ? io.pad : X.pad;
  return Math.max(s, (vg(t) ? e.lastHalf : e.tickOverhang) + X.overhang);
}
function ji(e, t) {
  const s = bg(e);
  return Math.max(s + t + wg(e, t), e.portrait ? s + e.labelLine + io.pad : 0);
}
function yg(e, t) {
  const s = bg(e), n = e.portrait ? s - io.textReach : s - X.gap / 2;
  return { x0: s, length: t, end: e.end, textLeft: n, textRight: s + t + wg(e, t) - X.overhang };
}
function xg(e, t) {
  return X.lanePad * 2 + X.line * (t + (e.portrait ? 1 : 0)) + X.band;
}
function sa(e, t) {
  const s = yg(e, t);
  let n = 2 * X.pad + X.tickRow + mg(e.hasNow, e.model.eventsOf(null).length > 0).height + X.line * Ho(pr(e, s, null).lines) + e.under;
  for (const o of e.model.lanes) n += xg(e, Ho(pr(e, s, o).lines));
  return n + X.header * e.model.groups.length;
}
function R_(e, t) {
  const s = en(e.model.scene.steps.flatMap((l) => l.title !== void 0 ? [l.title] : []), ht.height * t, e.measure), n = (ht.height * t - 2 * ht.pad) / Math.max(1, ht.height - 2 * ht.pad - s), o = (l) => ji(e, l) / sa(e, l), i = o(X.axis);
  if (i > n) {
    const l = ht.height * t - 2 * ht.pad, c = (b) => Math.min(l / ji(e, b), l / n / sa(e, b), ht.maxScale);
    let h = Math.min(X.axis, e.minLength), u = X.axis;
    if (o(h) < n)
      for (let b = 0; b < 24; b++) {
        const m = (h + u) / 2;
        o(m) < n ? h = m : u = m;
      }
    const d = o(h) >= n || Math.abs(o(h) - n) <= Math.abs(o(u) - n) ? h : u, f = c(d);
    if (f < ht.maxScale) return d;
    let p = d, g = X.axis;
    for (let b = 0; b < 24; b++) {
      const m = (p + g) / 2;
      c(m) >= f * 0.999 ? p = m : g = m;
    }
    return p;
  }
  let r = X.axis;
  const a = ji(e, X.axis) - X.axis;
  if (i >= n) return r;
  for (let l = 0; l < 4; l++) r = Math.min(X.axis * O_, Math.max(X.axis, n * sa(e, r) - a));
  return r;
}
function* C_(e) {
  for (const t of e.lanes) {
    for (const s of e.variants(t, "label")) yield [s, rt.lane];
    for (const s of e.variants(t, "sublabel")) yield [s, rt.sub];
  }
  for (const t of [...e.spans, ...e.events]) for (const s of e.variants(t, "label")) yield [s, rt.span];
  for (const t of e.spans) for (const s of e.spanTimes(t)) yield [Js(s.start, s.end, e.unit), rt.duration];
  for (const t of e.axis.labels) yield [t, rt.tick];
  for (const t of e.groups) for (const s of e.variants(t, "label")) yield [s, rt.group];
}
function A_(e, t) {
  let s = 0;
  for (const n of e.lanes) {
    const o = e.variants(n, "badge"), i = o.length > 0 ? X.badgeGap + Math.max(...o.map((a) => qt(a, t))) : 0, r = bn(e.variants(n, "sublabel"), rt.sub, t);
    s = Math.max(s, bn(e.variants(n, "label"), rt.lane, t) + i + (r > 0 ? X.subGap + r : 0));
  }
  return s;
}
function nl(e, t, s) {
  return s && e.clock === null ? t.split(" ")[0] ?? "" : t;
}
function I_(e, t, s) {
  const n = e.axis, o = n.labels, i = o[o.length - 1] ?? "", r = nl(e, i, !0), a = o.map((c, h) => t.width(nl(e, c, h === o.length - 1), rt.tick)), l = Math.max(1, o.length - 1);
  return {
    model: e,
    measure: t,
    texts: E_(e, t),
    portrait: s,
    labelWidth: s ? 0 : __(e, t),
    labelLine: s ? A_(e, t) : 0,
    lastHalf: t.width(r, rt.tick) / 2,
    tickOverhang: t.width(i, rt.tick) - t.width(r, rt.tick) / 2,
    minLength: Math.max(X.minAxis, l * (Math.max(0, ...a) + Ge)),
    hasNow: e.everNow(),
    under: e.eventsOf(null).length > 0 ? X.under : 0,
    end: n.end
  };
}
function P_(e, t) {
  const s = e.model.axis, n = vg(t.length);
  return s.ticks.map((o, i) => {
    const r = rs(t, o), a = s.labels[i] ?? "";
    if (!(i === s.ticks.length - 1) || e.model.clock !== null) return { value: o, x: r, label: a, labelX: r, anchor: "middle" };
    const c = e.measure.width(nl(e.model, a, !0), rt.tick) / 2;
    return n ? { value: o, x: r, label: a, labelX: r + c, anchor: "end" } : { value: o, x: r, label: a, labelX: r - c, anchor: "start" };
  });
}
function L_(e, t, s, n = s < 1) {
  Rs(t, C_(e));
  const o = I_(e, t, n), i = o.hasNow, r = R_(o, sl(s)), a = yg(o, r), l = ji(o, r), c = n ? io.frameInset : X.frameInset, h = l - c, u = /* @__PURE__ */ new Map(), d = pr(o, a, null), f = Ho(d.lines), p = X.pad + X.tickRow / 2, g = X.pad + X.tickRow + X.line * f, b = mg(i, d.ids.length > 0), m = g + b.height;
  d.ids.forEach((O, R) => {
    const P = d.lines[R] ?? 0;
    u.set(O, { id: O, lane: null, line: P, y: g - (P + 0.5) * X.line, width: o.texts.event.get(O) ?? 0, extent: d.extents[R] ?? { left: 0, right: 0 } });
  });
  const x = /* @__PURE__ */ new Map(), M = /* @__PURE__ */ new Map(), w = [], v = (O, R, P) => {
    if (R <= O) return;
    const W = w[w.length - 1];
    W && W.group === null && P === null && Math.abs(W.bottom - O) < 0.01 ? W.bottom = R : w.push({ top: O, bottom: R, group: P });
  };
  v(m, m + o.under, null);
  let k = m + o.under, E = null;
  const S = (O) => {
    if (!E) return;
    const R = E.top + X.frameGap;
    M.set(E.id, { id: E.id, rect: { x: c, y: R, width: h - c, height: O - X.frameGap - R }, titleY: R + (X.header - X.frameGap) / 2 }), v(E.top, O, E.id), E = null;
  };
  for (const O of e.lanes) {
    const R = e.groupOf(O);
    E && E.id !== R && S(k), R !== null && !E && !M.has(R) && (E = { id: R, top: k }, k += X.header);
    const P = pr(o, a, O), W = Ho(P.lines), N = xg(o, W), at = k + N - X.lanePad - X.band, V = at + X.band / 2;
    P.ids.forEach((lt, Y) => {
      const J = P.lines[Y] ?? 0, wt = (e.typeOf(lt) === "span" ? o.texts.span.get(lt) : o.texts.event.get(lt)) ?? 0;
      u.set(lt, { id: lt, lane: O, line: J, y: at - (J + 0.5) * X.line, width: wt, extent: P.extents[Y] ?? { left: 0, right: 0 } });
    });
    let q, it;
    if (n)
      q = k + X.lanePad + X.line / 2, it = q;
    else {
      const lt = e.variants(O, "sublabel").length > 0, Y = rt.lane.line + (lt ? rt.sub.line : 0), J = Math.max(k + 3, Math.min(k + N - 3 - Y, V - rt.lane.line / 2));
      q = J + rt.lane.line / 2, it = J + rt.lane.line + rt.sub.line / 2;
    }
    const Q = R !== null ? 1 : 0;
    x.set(O, { id: O, group: R, top: k, height: N, lines: W, barY: V, bandTop: at, labelY: q, subY: it, row: { x: c + Q, y: k, width: h - c - 2 * Q, height: N } }), R === null && v(k, k + N, null), k += N;
  }
  S(k);
  for (const O of e.groups)
    M.has(O) || (M.set(O, { id: O, rect: { x: c, y: k + X.frameGap, width: h - c, height: X.header - 2 * X.frameGap }, titleY: k + X.header / 2 }), v(k, k + X.header, O), k += X.header);
  const z = Math.max(m, k);
  return {
    bounds: { x: 0, y: 0, width: l, height: z + X.pad },
    portrait: n,
    ...a,
    axisY: m,
    tickY: p,
    tabY: g,
    tabBottom: m - b.lift,
    hasNow: i,
    markX: n ? c + io.markX : X.pad + X.markX,
    labelX: n ? a.x0 : X.pad + X.labelX,
    labelWidth: o.labelWidth,
    frameLeft: c,
    frameRight: h,
    bottom: z,
    groups: M,
    lanes: x,
    texts: u,
    ticks: P_(o, a),
    blocks: w
  };
}
function _r(e, t) {
  const s = e.scene, n = e.typeOf(t), o = n === "group" ? s.groups.find((r) => r.id === t) : n === "lane" ? s.lanes.find((r) => r.id === t) : n === "span" ? s.spans.find((r) => r.id === t) : s.events.find((r) => r.id === t), i = {};
  return o?.note !== void 0 && (i.note = o.note), o?.ref !== void 0 && (i.ref = o.ref), o?.data !== void 0 && (i.data = o.data), i;
}
function zu(e, t) {
  return e.clock !== null ? $n(e.clock, t, e.unit) : he(t);
}
function Ru(e, t) {
  const s = e.clock !== null ? "" : ` ${e.unit}`;
  return `from ${zu(e, t.start)} to ${zu(e, t.end)}${s}`;
}
function kg(e, t) {
  return e.clock !== null ? $n(e.clock, t, e.unit) : `${he(t)} ${e.unit}`;
}
function j_(e, t) {
  return e.clock !== null ? $n(e.clock, t, e.unit) : `${he(t)} ${e.unit}`;
}
function N_(e, t) {
  return e.start < t.end && t.start < e.end;
}
function W_(e, t, s, n) {
  const o = n.lasting, i = o.spans.get(t);
  if (!i) return;
  const r = e.laneOf(t), a = [];
  r !== null && s.drawn.has(r) && a.push({ role: "inside", id: r, label: s.label(r) });
  const l = (r === null ? [] : e.spansOf(r)).filter((g) => g !== t && s.drawn.has(g));
  let c = null, h = null;
  for (const g of l) {
    const b = o.spans.get(g);
    b && (b.end <= i.start && (c === null || b.end > c.end) && (c = { id: g, end: b.end }), b.start >= i.end && (h === null || b.start < h.start) && (h = { id: g, start: b.start }));
  }
  c && a.push({ role: "after", id: c.id, label: s.label(c.id) }), h && a.push({ role: "before", id: h.id, label: s.label(h.id) });
  for (const g of e.spans) {
    const b = e.laneOf(g), m = o.spans.get(g);
    g === t || b === r || b === null || !m || !s.drawn.has(g) || !N_(i, m) || a.push({ role: "overlaps", id: g, label: s.label(g), viaLabel: s.label(b) });
  }
  const u = s.step >= 0 && o.named.includes(t) ? e.lasting(s.step - 1).spans.get(t) : void 0, d = { lane: r, start: i.start, end: i.end, duration: OE(i.start, i.end) };
  u && (d.previous = { start: u.start, end: u.end }), d.unit = e.unit, e.clock !== null && (d.clock = { start: $n(e.clock, i.start, e.unit), end: $n(e.clock, i.end, e.unit) });
  const f = NE(i, o.now);
  d.progress = f;
  const p = [`${Ru(e, i).replace(/^f/, "F")}, ${Js(i.start, i.end, e.unit)} long.`];
  if (u && p.push(`Before this step: ${Ru(e, u)}.`), o.now !== null) {
    const g = f === "done" ? "Done" : f === "running" ? "Running" : "Not started";
    p.push(`${g} at the now line (${kg(e, o.now)}).`);
  }
  return { type: "span", noun: "Span", ..._r(e, t), extra: d, relations: a, inline: p };
}
function Z_(e, t, s, n) {
  const o = n.lasting, i = o.events.get(t);
  if (i === void 0) return;
  const r = e.laneOf(t), a = [];
  r !== null && s.drawn.has(r) && a.push({ role: "inside", id: r, label: s.label(r) });
  for (const d of r === null ? e.spans : e.spansOf(r)) {
    const f = o.spans.get(d), p = e.laneOf(d);
    !f || !s.drawn.has(d) || p === null || f.start > i || i > f.end || a.push({ role: "during", id: d, label: s.label(d), viaLabel: s.label(p) });
  }
  const l = s.step >= 0 && o.named.includes(t) ? e.lasting(s.step - 1).events.get(t) : void 0, c = { lane: r, time: i };
  l !== void 0 && (c.previous = { time: l }), c.unit = e.unit, e.clock !== null && (c.clock = { time: $n(e.clock, i, e.unit) });
  const h = WE(i, o.now);
  c.progress = h;
  const u = [`At ${j_(e, i)}.`];
  return o.now !== null && u.push(`${h === "done" ? "Happened by" : "Not yet at"} the now line (${kg(e, o.now)}).`), { type: "event", noun: "Event", ..._r(e, t), extra: c, relations: a, inline: u };
}
function G_(e, t, s) {
  const n = [], o = e.groupOf(t);
  o !== null && s.drawn.has(o) && n.push({ role: "inside", id: o, label: s.label(o) });
  for (const i of [...e.spansOf(t), ...e.eventsOf(t)]) s.drawn.has(i) && n.push({ role: "contains", id: i, label: s.label(i) });
  return { type: "lane", noun: "Lane", ..._r(e, t), relations: n };
}
function D_(e, t, s) {
  const n = e.lanesOf(t).filter((o) => s.drawn.has(o)).map((o) => ({ role: "contains", id: o, label: s.label(o) }));
  return { type: "group", noun: "Group", ..._r(e, t), relations: n };
}
function F_(e) {
  const t = e.model;
  return {
    state: (s) => e.state(s),
    order: (s) => [...t.groups, ...t.lanes, ...t.spans, ...t.events].filter((n) => s.has(n)),
    label: (s, n) => n.objects.get(s)?.label ?? s,
    facts: (s, n) => {
      const o = n.state;
      switch (t.typeOf(s)) {
        case "group":
          return D_(t, s, n);
        case "lane":
          return G_(t, s, n);
        case "span":
          return W_(t, s, n, o);
        case "event":
          return Z_(t, s, n, o);
        default:
          return;
      }
    }
  };
}
function H_(e, t) {
  const s = e.engine, n = s.model, o = s.state(Math.max(-1, Math.min(s.stepCount - 1, t.step))), i = [];
  for (const r of n.groups) {
    const a = e.layout.groups.get(r);
    a && o.drawn.has(r) && i.push({ id: r, form: "body", rect: a.rect, radius: X.frameRadius });
  }
  for (const r of n.lanes) {
    const a = e.layout.lanes.get(r);
    a && o.drawn.has(r) && i.push({ id: r, form: "inset", rect: a.row });
  }
  for (const r of n.spans) {
    if (!o.drawn.has(r)) continue;
    const a = e.shapeOfSpan(r, t);
    a && i.push(a);
  }
  for (const r of n.events) {
    if (!o.drawn.has(r)) continue;
    const a = e.shapeOfEvent(r, t);
    a && i.push(a);
  }
  return i;
}
const Cu = 0.75, na = 0.9, B_ = 8, Cn = 3, U_ = 12;
function oc(e) {
  return e > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(e * 100)}%, var(--rv-text))` : null;
}
function $g(e, t) {
  return t ? `${e} rv-m-${t}` : e;
}
function Mg(e, t) {
  return new we(e, t, Ke, (s, n) => n === "idle" ? null : _n(s, n));
}
function Tr(e, t) {
  return new we(e, t, Ye, (s, n) => ({ element: qe(s, n), dots: [] }));
}
function oa(e, t, s) {
  return `M${$(e)} ${$(t - s)}L${$(e + s)} ${$(t)}L${$(e)} ${$(t + s)}L${$(e - s)} ${$(t)}Z`;
}
function ol(e) {
  return e.p >= 0.5 ? e.to : e.from;
}
class ic {
  root;
  lines;
  constructor(t, s, n, o) {
    this.root = y(t, "g", {}, s), this.lines = o.map((i) => ({ el: y(t, "line", { class: n, y1: i.top, y2: i.bottom }, this.root), block: i }));
  }
  draw(t, s) {
    for (const { el: n, block: o } of this.lines)
      C(n, "x1", t), C(n, "x2", t), L(n, s(o));
  }
}
function rc(e, t, s, n) {
  vt(t.mark).forEach(([o, i], r) => {
    const a = e[r];
    a && (a.mark !== o && (a.mark = o, C(a.el, "class", $g(n, o))), C(a.el, "d", s), L(a.el, i));
  });
}
class V_ {
  constructor(t, s, n, o, i, r) {
    this.id = o, this.box = i;
    const a = i.rect, l = At(a.x, a.y, a.width, a.height, X.frameRadius);
    this.back = y(t, "g", { class: "rv-tl-group", "data-id": o }, s), this.fill = y(t, "path", { class: "rv-group-frame rv-group-fill", d: l }, this.back), this.front = y(t, "g", { class: "rv-tl-group-front" }, n), this.rings = new ye(t, y(t, "g", {}, this.front)), this.outlines = [0, 1].map(() => ({ el: y(t, "path", { class: "rv-group-frame rv-group-outline", d: l }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new Gt(t, this.front, "rv-group-label rv-tl-title", rt.group, r.measure)), this.mark = Tr(t, this.front), this.badge = new es(t, this.front, r);
  }
  id;
  box;
  back;
  front;
  fill;
  outlines;
  labels;
  mark;
  badge;
  rings;
  titleWidth = 0;
  shown = 0;
  titleRect(t = this.titleWidth) {
    return { x: this.box.rect.x + X.titleX, y: this.box.titleY - rt.group.line / 2, width: Math.max(1, t), height: rt.group.line };
  }
  covers() {
    return this.shown <= 0 ? [] : [this.mark.cover(It.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t) {
    const s = t ? t.visible * Xt(t) : 0;
    if (this.shown = s, L(this.back, t ? t.visible : 0), L(this.front, s), !t || s <= 0) return;
    const n = this.box.rect;
    L(this.fill, Xt(t)), rc(this.outlines, t, At(n.x, n.y, n.width, n.height, X.frameRadius), "rv-group-frame rv-group-outline");
    const o = Ot(t.mark, "removed");
    vt(t.label).forEach(([i, r], a) => {
      const l = this.labels[a];
      l && (l.set(i, { x: n.x + X.titleX, y: this.box.titleY - rt.group.line / 2, anchor: "start", width: 1e5, line: rt.group.line }), l.opacity(r), l.strike(o), a === 1 && (this.titleWidth = Math.max(0, ...l.lineWidths())));
    }), this.mark.draw(t.mark, { x: n.x + X.titleX + this.titleWidth + X.glyphGap + X.glyph / 2, y: this.box.titleY, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: n.x + n.width - 18, y: this.box.titleY, scale: 1, align: "end" }), this.rings.draw(t.pulses, (i) => ({ d: At(n.x - i, n.y - i, n.width + 2 * i, n.height + 2 * i, X.frameRadius + i) }));
  }
}
class X_ {
  constructor(t, s, n, o, i, r, a) {
    this.id = n, this.box = o, this.layout = i;
    const l = o.row;
    this.rule = r ? y(t, "line", { class: "rv-tl-rule", x1: l.x, x2: l.x + l.width, y1: o.top, y2: o.top }, s) : null, this.root = y(t, "g", { class: "rv-tl-lane", "data-id": n }, s), this.rings = new ye(t, y(t, "g", {}, this.root));
    const c = i.markX;
    this.bars = [0, 1].map(() => ({ el: y(t, "line", { class: "rv-tl-markbar", x1: c, x2: c, y1: o.top + 3, y2: o.top + o.height - 3 }, this.root), mark: void 0 })), this.labels = [0, 1].map(() => new Gt(t, this.root, "rv-tl-lane-label", rt.lane, a.measure)), this.subs = [0, 1].map(() => new Gt(t, this.root, "rv-tl-lane-sub", rt.sub, a.measure)), this.mark = Tr(t, this.root), this.badge = new es(t, this.root, a), this.measure = a.measure;
  }
  id;
  box;
  layout;
  root;
  rule;
  bars;
  mark;
  labels;
  subs;
  badge;
  rings;
  measure;
  labelWidth = 0;
  lineWidth = 0;
  shown = 0;
  labelRect() {
    const t = this.layout.labelX, s = this.box.labelY - rt.lane.line / 2;
    return this.layout.portrait ? { x: t, y: s, width: Math.max(1, this.lineWidth), height: rt.lane.line } : { x: t, y: s, width: Math.max(1, this.labelWidth), height: this.box.subY + rt.sub.line / 2 - s };
  }
  covers() {
    return this.shown <= 0 ? [] : [this.mark.cover(It.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t) {
    const s = t ? t.visible * Xt(t) : 0;
    if (this.shown = s, L(this.root, s), this.rule && L(this.rule, t ? t.visible : 0), !t || s <= 0) return;
    const n = this.layout.labelX;
    vt(t.mark).forEach(([h, u], d) => {
      const f = this.bars[d];
      f && (f.mark !== h && (f.mark = h, C(f.el, "class", $g("rv-tl-markbar", h))), L(f.el, h === null ? 0 : u));
    });
    const o = Ot(t.mark, "removed");
    vt(t.label).forEach(([h, u], d) => {
      const f = this.labels[d];
      f && (f.set(h, { x: n, y: this.box.labelY - rt.lane.line / 2, anchor: "start", width: 1e5, line: rt.lane.line }), f.opacity(u), f.strike(o), f.fill(oc(o)), d === 1 && (this.labelWidth = Math.max(0, ...f.lineWidths())));
    });
    const i = ol(t.badge), r = i === null ? 0 : X.badgeGap + qt(i, this.measure), a = this.layout.portrait ? n + this.labelWidth + r + X.subGap : n;
    let l = 0;
    vt(t.sublabel).forEach(([h, u], d) => {
      const f = this.subs[d];
      f && (f.set(h, { x: a, y: this.box.subY - rt.sub.line / 2, anchor: "start", width: 1e5, line: rt.sub.line }), f.opacity(u), d === 1 && (l = Math.max(0, ...f.lineWidths())));
    }), this.lineWidth = this.labelWidth + r + (l > 0 ? X.subGap + l : 0), this.mark.draw(t.mark, { x: this.layout.markX, y: this.box.labelY, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: n + this.labelWidth + X.badgeGap + vs.overhang, y: this.box.labelY, scale: 1, align: "start" });
    const c = this.box.row;
    this.rings.draw(t.pulses, (h) => ({ d: At(c.x - h, c.y - h, c.width + 2 * h, c.height + 2 * h, 4 + h) }));
  }
}
class Y_ {
  root;
  clip;
  fill;
  pending;
  hatch;
  outlines;
  rings;
  constructor(t, s, n, o, i) {
    this.root = y(t, "g", { class: "rv-tl-bar" }, s);
    const r = y(t, "clipPath", { id: o }, n);
    this.clip = y(t, "path", {}, r), this.rings = new ye(t, y(t, "g", {}, this.root)), this.fill = y(t, "path", { class: "rv-tl-light" }, this.root), this.pending = [0, 1].map(() => y(t, "rect", { class: "rv-tl-faint", "clip-path": `url(#${o})` }, this.root)), this.hatch = y(t, "path", { class: "rv-hatch-fill", fill: i }, this.root), this.outlines = [0, 1].map(() => ({ el: y(t, "path", { class: "rv-tl-outline" }, this.root), mark: void 0 }));
  }
  draw(t, s, n, o, i) {
    if (L(this.root, i), i <= 0) return;
    const r = At(s.x, s.y, s.width, s.height, s.height / 2), a = Ot(t.status, "off");
    C(this.clip, "d", r), C(this.fill, "d", r), L(this.fill, 1 - a), this.pending.forEach((l, c) => {
      const h = o[c], u = s.x + s.width;
      if (!h || n.end <= h.time || a >= 1) {
        L(l, 0);
        return;
      }
      const d = h.time <= n.start ? 0 : (h.time - n.start) / Math.max(1e-12, n.end - n.start), f = s.x + d * s.width;
      C(l, "x", f), C(l, "y", s.y - 1), C(l, "width", u - f + 1), C(l, "height", s.height + 2), L(l, h.opacity * (1 - a));
    }), C(this.hatch, "d", r), L(this.hatch, Ot(t.status, "error")), rc(this.outlines, t, r, "rv-tl-outline"), this.rings.draw(t.pulses, (l) => ({ d: At(s.x - l, s.y - l, s.width + 2 * l, s.height + 2 * l, s.height / 2 + l) }));
  }
}
class q_ {
  constructor(t, s, n) {
    this.doc = t, this.env = n, this.root = y(t, "g", {}, s), this.labels = [0, 1].map(() => new Gt(t, this.root, "rv-tl-span-label rv-tl-halo", rt.span, n.measure)), this.mark = Tr(t, this.root), this.badge = new es(t, this.root, n), this.status = Mg(t, this.root);
  }
  doc;
  env;
  root;
  status;
  mark;
  labels;
  durations = [];
  badge;
  covers() {
    return [this.status.cover((t) => t === "idle" ? null : It.status(t)), this.mark.cover(It.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t, s, n, o, i, r, a) {
    L(this.root, a);
    const l = this.env.measure, c = ol(t.label), h = n.reduce((M, w) => w.opacity > M.opacity ? w : M, n[0] ?? { text: "", opacity: 0 }).text, u = ol(t.badge), d = t.mark.to !== null || t.mark.from !== null && t.mark.p < 1, f = pg({ label: c, duration: h, badge: u, marked: d }, l), p = qo(s.x + s.width / 2, f, i.textLeft, i.textRight), g = o.y;
    let b = p;
    d ? (this.mark.draw(t.mark, { x: b + X.glyph / 2, y: g, scale: na }, 0), b += X.glyph + X.glyphGap) : this.mark.draw({ from: null, to: null, p: 1 }, { x: b, y: g, scale: na }, 0);
    const m = Ot(t.status, "off"), x = Ot(t.mark, "removed");
    for (vt(t.label).forEach(([M, w], v) => {
      const k = this.labels[v];
      k && (k.set(M, { x: b, y: g - rt.span.line / 2, anchor: "start", width: 1e5, line: rt.span.line }), k.opacity(w), k.strike(x), k.fill(oc(Math.max(m, x))));
    }), b += (c === null ? 0 : l.width(c, rt.span)) + X.sep; this.durations.length < n.length; ) this.durations.push(y(this.doc, "text", { class: "rv-tl-duration rv-mono rv-tl-halo" }, this.root));
    return this.durations.forEach((M, w) => {
      const v = n[w];
      if (!v) {
        L(M, 0);
        return;
      }
      Jo(M, v.text), C(M, "x", b), C(M, "y", g + Te(rt.duration.size)), L(M, v.opacity);
    }), b += l.width(h, rt.duration), this.badge.draw(t.badge, { x: b + X.badgeGap + vs.overhang, y: g, scale: 1, align: "start" }), this.status.draw(t.status, { x: s.x + s.width / 2, y: s.y + s.height / 2, scale: na }, r), { x: p, y: g - rt.span.line / 2, width: f, height: rt.span.line };
  }
}
class K_ {
  constructor(t, s, n, o, i, r, a, l, c, h) {
    this.doc = t, this.defs = o, this.id = i, this.text = r, this.lane = a, this.layout = l, this.env = c, this.hatch = h, this.barRoot = y(t, "g", { class: "rv-tl-span", "data-id": i }, s), this.textRoot = y(t, "g", { class: a.group !== null ? "rv-tl-span-text rv-tl-in-group" : "rv-tl-span-text" }, n);
  }
  doc;
  defs;
  id;
  text;
  lane;
  layout;
  env;
  hatch;
  barRoot;
  textRoot;
  bars = [];
  texts = [];
  shown = 0;
  barRect(t) {
    const s = gg(this.layout, t.start, t.end);
    return { x: s.left, y: this.lane.barY - X.bar / 2, width: s.right - s.left, height: X.bar };
  }
  textRect(t, s) {
    const n = this.barRect(t);
    return { x: qo(n.x + n.width / 2, s, this.layout.textLeft, this.layout.textRight), y: this.text.y - rt.span.line / 2, width: s, height: rt.span.line };
  }
  covers() {
    return this.shown <= 0 ? [] : this.texts.flatMap((t) => t.covers());
  }
  draw(t, s, n, o) {
    const i = t && s ? t.visible * Xt(t) : 0;
    if (this.shown = i, L(this.barRoot, i), L(this.textRoot, i), !(!t || !s || i <= 0)) {
      for (; this.bars.length < s.copies.length; ) this.bars.push(new Y_(this.doc, this.barRoot, this.defs, `${this.env.idPrefix}-tlclip-${this.id}-${String(this.bars.length)}`, this.hatch));
      for (; this.texts.length < s.copies.length; ) this.texts.push(new q_(this.doc, this.textRoot, this.env));
      this.bars.forEach((r, a) => {
        const l = s.copies[a];
        if (!l) {
          r.draw(t, { x: 0, y: 0, width: 0, height: 0 }, { start: 0, end: 0 }, [], 0);
          return;
        }
        r.draw(t, this.barRect(l), l, n, l.opacity);
      }), this.texts.forEach((r, a) => {
        const l = s.copies[a];
        if (!l) {
          L(r.root, 0);
          return;
        }
        r.draw(t, this.barRect(l), s.durations, this.text, this.layout, o, l.opacity);
      });
    }
  }
}
class J_ {
  constructor(t, s, n, o, i, r, a, l, c, h) {
    this.doc = t, this.diamondLayer = n, this.textLayer = o, this.id = i, this.text = r, this.lane = a, this.layout = l, this.env = c, this.hatch = h, this.guideRoot = y(t, "g", { class: "rv-tl-event-guide" }, s), this.root = y(t, "g", { class: "rv-tl-event", "data-id": i }, this.diamondLayer), this.textRoot = y(t, "g", { class: a?.group ? "rv-tl-event-text rv-tl-in-group" : "rv-tl-event-text" }, this.textLayer);
  }
  doc;
  diamondLayer;
  textLayer;
  id;
  text;
  lane;
  layout;
  env;
  hatch;
  guides = [];
  guideRoot;
  root;
  textRoot;
  copies = [];
  labels = [];
  shown = 0;
  centreY() {
    return this.lane ? this.lane.barY : this.layout.axisY;
  }
  box(t) {
    const s = X.diamond / 2;
    return { x: rs(this.layout, t) - s, y: this.centreY() - s, width: X.diamond, height: X.diamond };
  }
  textRect(t, s) {
    return { x: qo(rs(this.layout, t), s, this.layout.textLeft, this.layout.textRight), y: this.text.y - rt.span.line / 2, width: s, height: rt.span.line };
  }
  outline(t) {
    const s = this.box(t), n = X.diamond / 2;
    return { d: oa(n, n, n), x: s.x, y: s.y, box: s };
  }
  covers() {
    return this.shown <= 0 ? [] : this.copies.flatMap((t) => [t.status.cover((s) => s === "idle" ? null : It.status(s)), t.mark.cover(It.mark)]).filter((t) => t !== null);
  }
  copy(t) {
    let s = this.copies[t];
    if (!s) {
      const n = y(this.doc, "g", {}, this.root), o = new ye(this.doc, y(this.doc, "g", {}, n)), i = y(this.doc, "path", { class: "rv-tl-light" }, n), r = [0, 1].map(() => y(this.doc, "path", { class: "rv-tl-faint" }, n)), a = y(this.doc, "path", { class: "rv-hatch-fill", fill: this.hatch }, n), l = [0, 1].map(() => ({ el: y(this.doc, "path", { class: "rv-tl-outline" }, n), mark: void 0 }));
      s = { root: n, fill: i, pending: r, hatch: a, outlines: l, status: Mg(this.doc, n), mark: Tr(this.doc, n), rings: o }, this.copies[t] = s;
    }
    return s;
  }
  label(t) {
    let s = this.labels[t];
    if (!s) {
      const n = y(this.doc, "g", {}, this.textRoot);
      s = { root: n, blocks: [0, 1].map(() => new Gt(this.doc, n, "rv-tl-span-label rv-tl-halo", rt.span, this.env.measure)) }, this.labels[t] = s;
    }
    return s;
  }
  drawGuides(t, s) {
    if (this.lane === null) {
      for (; this.guides.length < t.length; ) this.guides.push(new ic(this.doc, this.guideRoot, "rv-tl-guide-line", this.layout.blocks));
      this.guides.forEach((n, o) => {
        const i = t[o];
        L(n.root, i?.opacity ?? 0), i && i.opacity > 0 && n.draw(rs(this.layout, i.time), s);
      });
    }
  }
  draw(t, s, n, o, i) {
    const r = t ? t.visible * Xt(t) : 0;
    this.shown = r;
    for (const f of [this.guideRoot, this.root, this.textRoot]) L(f, r);
    if (!t || r <= 0) return;
    const a = this.centreY(), l = X.diamond / 2, c = Ot(t.status, "off"), h = Ot(t.mark, "removed"), u = Math.max(...[t.label.from, t.label.to].map((f) => f === null ? 0 : this.env.measure.width(f, rt.span))), d = Math.max(s.length, this.copies.length, this.labels.length);
    for (let f = 0; f < d; f++) {
      const p = s[f], g = this.copy(f), b = this.label(f);
      if (L(g.root, p?.opacity ?? 0), L(b.root, p?.opacity ?? 0), !p || p.opacity <= 0) continue;
      const m = rs(this.layout, p.time), x = oa(m, a, l);
      C(g.fill, "d", x), L(g.fill, 1 - c), g.pending.forEach((w, v) => {
        const k = n[v], E = k !== void 0 && p.time > k.time;
        C(w, "d", x), L(w, E && k ? k.opacity * (1 - c) : 0);
      }), C(g.hatch, "d", x), L(g.hatch, Ot(t.status, "error")), rc(g.outlines, t, x, "rv-tl-outline"), g.status.draw(t.status, { x: m - l, y: a - l, scale: Cu }, o), g.mark.draw(t.mark, { x: m - l, y: a + l, scale: Cu }, 0), g.rings.draw(t.pulses, (w) => ({ d: oa(m, a, l + w * Math.SQRT2) }));
      const M = qo(m, u, this.layout.textLeft, this.layout.textRight);
      vt(t.label).forEach(([w, v], k) => {
        const E = b.blocks[k];
        E && (E.set(w, { x: M + u / 2, y: this.text.y - rt.span.line / 2, anchor: "middle", width: 1e5, line: rt.span.line }), E.opacity(v), E.strike(h), E.fill(oc(Math.max(c, h))));
      });
    }
    this.drawGuides(s, i);
  }
}
class Q_ {
  constructor(t, s, n, o) {
    this.doc = t, this.parent = s, this.layout = n, this.env = o;
  }
  doc;
  parent;
  layout;
  env;
  items = [];
  shownTabs = [];
  tabRect(t, s) {
    const n = this.layout, o = this.env.measure.width(s, rt.tab) + 2 * X.tabPadX, i = n.tabBottom - X.tabHeight;
    return { x: Math.max(n.frameLeft, Math.min(n.bounds.width - n.frameLeft - o, rs(n, t) - o / 2)), y: i, width: o, height: X.tabHeight };
  }
  tabs() {
    return this.shownTabs;
  }
  draw(t, s) {
    for (; this.items.length < t.length; ) {
      const n = y(this.doc, "g", { class: "rv-tl-now" }, this.parent), o = new ic(this.doc, n, "rv-tl-now-line", [{ top: this.layout.tabBottom, bottom: this.layout.axisY, group: null }, ...this.layout.blocks]), i = y(this.doc, "rect", { class: "rv-tl-tab", rx: 4 }, n), r = y(this.doc, "text", { class: "rv-tl-tab-text rv-mono", "text-anchor": "middle" }, n);
      this.items.push({ root: n, column: o, tab: i, text: r });
    }
    this.shownTabs = [], this.items.forEach((n, o) => {
      const i = t[o];
      if (L(n.root, i?.opacity ?? 0), !i || i.opacity <= 0) return;
      const r = rs(this.layout, i.time), a = this.tabRect(i.time, i.tab);
      this.shownTabs.push(a), n.column.draw(r, s), C(n.tab, "x", a.x), C(n.tab, "y", a.y), C(n.tab, "width", a.width), C(n.tab, "height", a.height), Jo(n.text, i.tab), C(n.text, "x", a.x + a.width / 2), C(n.text, "y", a.y + a.height / 2 + Te(rt.tab.size));
    });
  }
}
class tT {
  constructor(t, s) {
    this.engine = t, this.env = s;
    const n = s.document;
    this.model = t.model, this.aspect = sl(s.aspect), this.portrait = s.aspect < 1, this.layout = L_(t.model, s.measure, this.aspect, this.portrait);
    const o = this.layout;
    this.element = y(n, "g", { class: "rv-scene rv-timeline" });
    const i = y(n, "defs", {}, this.element), r = `${s.idPrefix}-hatch`;
    this.pattern = y(n, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, i), y(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern);
    const a = `url(#${r})`;
    this.world = y(n, "g", { class: "rv-world" }, this.element), this.content = y(n, "g", { class: "rv-content" }, this.world);
    const l = () => y(n, "g", {}, this.content), c = l(), h = l(), u = l(), d = l(), f = l(), p = l(), g = l(), b = l(), m = l(), x = l();
    this.tickGuides = o.ticks.map(() => new ic(n, u, "rv-tl-tick-guide", o.blocks)), y(n, "line", { class: "rv-tl-axis", x1: o.x0, x2: o.x0 + o.length, y1: o.axisY, y2: o.axisY }, u);
    for (const w of o.ticks) {
      y(n, "line", { class: "rv-tl-axis", x1: w.x, x2: w.x, y1: o.axisY - 4, y2: o.axisY }, u);
      const v = y(n, "text", { class: "rv-tl-tick rv-mono", x: w.labelX, y: o.tickY + Te(rt.tick.size), "text-anchor": w.anchor }, x);
      v.textContent = w.label;
    }
    for (const w of this.model.groups) {
      const v = o.groups.get(w);
      v && this.groups.set(w, new V_(n, c, f, w, v, s));
    }
    let M = null;
    for (const w of this.model.lanes) {
      const v = o.lanes.get(w);
      if (!v) continue;
      const k = M !== null && Math.abs(M.top + M.height - v.top) < 0.5;
      this.lanes.set(w, new X_(n, h, w, v, o, k, s)), M = v;
    }
    for (const w of this.model.spans) {
      const v = o.texts.get(w), k = o.lanes.get(this.model.laneOf(w) ?? "");
      v && k && this.spans.set(w, new K_(n, p, m, i, w, v, k, o, s, a));
    }
    for (const w of this.model.events) {
      const v = o.texts.get(w), k = this.model.laneOf(w), E = k === null ? null : o.lanes.get(k) ?? null;
      v && this.events.set(w, new J_(n, d, b, m, w, v, E, o, s, a));
    }
    this.now = new Q_(n, g, o, s);
  }
  engine;
  env;
  element;
  world;
  content;
  layout;
  model;
  aspect;
  groups = /* @__PURE__ */ new Map();
  lanes = /* @__PURE__ */ new Map();
  spans = /* @__PURE__ */ new Map();
  events = /* @__PURE__ */ new Map();
  now;
  tickGuides;
  portrait;
  pattern;
  obstacleCache = /* @__PURE__ */ new Map();
  placeCache = /* @__PURE__ */ new Map();
  zoom = NaN;
  fits(t) {
    return sl(t) === this.aspect && t < 1 === this.portrait;
  }
  stepOf(t) {
    return Math.min(this.engine.stepCount - 1, Math.max(-1, t));
  }
  spanRect(t, s) {
    const n = this.spans.get(t), o = this.model.lasting(this.stepOf(s)).spans.get(t);
    return n && o ? n.barRect(o) : void 0;
  }
  eventRect(t, s) {
    const n = this.events.get(t), o = this.model.lasting(this.stepOf(s)).events.get(t);
    return n && o !== void 0 ? n.box(o) : void 0;
  }
  spanTextRect(t, s) {
    const n = this.spans.get(t), o = this.engine.state(this.stepOf(s)), i = this.model.lasting(this.stepOf(s)).spans.get(t);
    if (!n || !i) return;
    const r = o.objects.get(t), a = pg({ label: r?.label ?? null, duration: Js(i.start, i.end, this.model.unit), badge: r?.badge ?? null, marked: (r?.mark ?? null) !== null }, this.env.measure);
    return n.textRect(i, a);
  }
  eventTextRect(t, s) {
    const n = this.events.get(t), o = this.model.lasting(this.stepOf(s)).events.get(t), i = this.engine.state(this.stepOf(s)).objects.get(t)?.label ?? null;
    if (!(!n || o === void 0 || i === null))
      return n.textRect(o, this.env.measure.width(i, rt.span));
  }
  placeOf(t) {
    if (this.placeCache.has(t)) return this.placeCache.get(t);
    const s = this.model.typeOf(t);
    let n;
    if (s === "group") n = this.layout.groups.get(t)?.rect;
    else if (s === "lane") n = this.layout.lanes.get(t)?.row;
    else if (s === "span" || s === "event") {
      const o = [];
      for (let i = -1; i < this.engine.stepCount; i++) {
        const r = s === "span" ? this.spanRect(t, i) : this.eventRect(t, i), a = s === "span" ? this.spanTextRect(t, i) : this.eventTextRect(t, i);
        r && o.push(r), a && o.push(a);
      }
      n = o.length > 0 ? ce(o) : void 0;
    }
    return this.placeCache.set(t, n), n;
  }
  bounds(t, s) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const n = t.ids.map((o) => this.placeOf(o)).filter((o) => o !== void 0);
    return n.length === 0 ? this.bounds({ kind: "all" }, s) : { rect: mt(ce(n), B_), scale: 1 };
  }
  anchor(t, s) {
    const n = this.model.typeOf(t);
    if (n === "group") return this.groups.get(t)?.titleRect();
    if (n === "lane") return this.lanes.get(t)?.labelRect();
    if (n === "span") return this.spanTextRect(t, s.step) ?? this.spanRect(t, s.step);
    if (n === "event") return this.eventRect(t, s.step);
  }
  obstacles(t) {
    const s = this.obstacleCache.get(t);
    if (s) return s;
    const n = this.engine.state(this.stepOf(t)), o = [], i = [], r = this.layout;
    o.push({ x: r.x0 - 30, y: r.tickY - rt.tick.line / 2, width: r.length + 60, height: rt.tick.line }), i.push([{ x: r.x0, y: r.axisY }, { x: r.x0 + r.length, y: r.axisY }]);
    for (const [c, h] of this.groups) n.drawn.has(c) && o.push(mt(h.titleRect(this.env.measure.width(n.objects.get(c)?.label ?? "", rt.group)), Cn));
    for (const [c, h] of this.lanes) {
      if (!n.drawn.has(c)) continue;
      const u = n.objects.get(c), d = Math.max(this.env.measure.width(u?.label ?? "", rt.lane), u?.sublabel ? this.env.measure.width(u.sublabel, rt.sub) : 0), f = h.labelRect();
      o.push(mt({ ...f, width: d + (u?.badge ? X.badgeGap + qt(u.badge, this.env.measure) : 0) }, Cn));
    }
    for (const c of this.spans.keys()) {
      if (!n.drawn.has(c)) continue;
      const h = this.spanRect(c, t), u = this.spanTextRect(c, t);
      h && o.push(mt(h, Cn)), u && o.push(mt(u, Cn));
    }
    for (const c of this.events.keys()) {
      if (!n.drawn.has(c)) continue;
      const h = this.eventRect(c, t), u = this.eventTextRect(c, t);
      h && o.push(mt(h, Cn + 4)), u && o.push(mt(u, Cn));
    }
    const a = this.model.lasting(this.stepOf(t)).now;
    if (a !== null) {
      const c = rs(r, a);
      o.push({ x: c - 30, y: r.tabY, width: 60, height: r.axisY - r.tabY }), i.push([{ x: c, y: r.axisY }, { x: c, y: r.bottom }]);
    }
    const l = { rects: o, lines: i };
    return this.obstacleCache.set(t, l), l;
  }
  draw(t, s) {
    Math.abs(s.zoom - this.zoom) < 2e-3 || (this.zoom = s.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, s.zoom))}) rotate(45)`));
    for (const [o, i] of this.groups) i.draw(t.objects.get(o));
    for (const [o, i] of this.lanes) i.draw(t.objects.get(o));
    for (const [o, i] of this.spans) i.draw(t.objects.get(o), t.spans.get(o), t.now, t.busyPhase);
    const n = (o) => o.group === null ? 1 : t.objects.get(o.group)?.visible ?? 0;
    this.tickGuides.forEach((o, i) => o.draw(this.layout.ticks[i]?.x ?? 0, n));
    for (const [o, i] of this.events) i.draw(t.objects.get(o), t.events.get(o)?.copies ?? [], t.now, t.busyPhase, n);
    this.now.draw(t.now, n);
  }
  covers() {
    const t = [];
    for (const s of this.groups.values()) t.push(...s.covers());
    for (const s of this.lanes.values()) t.push(...s.covers());
    for (const s of this.spans.values()) t.push(...s.covers());
    for (const s of this.events.values()) t.push(...s.covers());
    for (const s of this.now.tabs()) t.push({ rect: s, radius: 4 });
    return t;
  }
  shapes(t) {
    return H_(this, t);
  }
  shapeOfSpan(t, s) {
    const n = this.spans.get(t);
    if (!n) return null;
    const o = s.frame?.spans.get(t)?.copies, i = o && o.length > 0 ? o.reduce((a, l) => l.opacity >= a.opacity ? l : a) : this.model.lasting(this.stepOf(s.step)).spans.get(t);
    if (!i) return null;
    const r = n.barRect(i);
    return r.width >= U_ ? { id: t, form: "inset", rect: r } : { id: t, form: "body", rect: r, radius: r.height / 2 };
  }
  shapeOfEvent(t, s) {
    const n = this.events.get(t);
    if (!n) return null;
    const o = s.frame?.events.get(t)?.copies, i = o && o.length > 0 ? o.reduce((r, a) => a.opacity >= r.opacity ? a : r).time : this.model.lasting(this.stepOf(s.step)).events.get(t);
    return i === void 0 ? null : { id: t, form: "body", rect: n.box(i), radius: 0, outline: n.outline(i) };
  }
  destroy() {
    this.element.remove();
  }
}
class eT {
  constructor(t) {
    this.scene = t, this.model = new nc(t), this.machine = new We(this.model.index, t.steps, dg(this.model)), this.selection = F_(this);
  }
  scene;
  model;
  machine;
  selection;
  get stepCount() {
    return this.machine.stepCount;
  }
  get kinds() {
    return this.machine.kinds;
  }
  get states() {
    return this.machine.states;
  }
  state(t) {
    return this.machine.state(t);
  }
  seeds(t) {
    return this.machine.seeds(t);
  }
  frame(t, s, n, o) {
    return t < 0 ? Eu(this.model, this.machine, -1, 0, o, !1) : S_(this.model, this.machine, t, s, n, o);
  }
  leaving(t, s, n) {
    return Eu(this.model, this.machine, t, s, n, !0);
  }
  createView(t) {
    return new tT(this, t);
  }
}
function Fn(e) {
  const t = {};
  for (const [s, n] of Object.entries(e)) n !== void 0 && (t[s] = n);
  return t;
}
function sT(e) {
  const { times: t, ...s } = e, n = Fn({ ...s });
  if (t !== void 0) {
    const o = {};
    for (const [i, r] of Object.entries(t)) o[i] = r === null ? null : Fn({ ...r });
    n.times = o;
  }
  return n;
}
function nT(e) {
  const t = {
    version: 1,
    template: "timeline",
    title: e.title,
    unit: e.unit,
    groups: (e.groups ?? []).map((s) => Fn({ ...s })),
    lanes: e.lanes.map((s) => Fn({ ...s })),
    spans: (e.spans ?? []).map((s) => Fn({ ...s })),
    events: (e.events ?? []).map((s) => Fn({ ...s })),
    steps: e.steps.map(sT)
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), e.clock !== void 0 && (t.clock = e.clock), t;
}
const oT = "color-mix(in srgb, var(--rv-middle) 45%, var(--rv-paper))", iT = "color-mix(in srgb, var(--rv-middle) 12%, var(--rv-paper))", rT = `
.rv-root .rv-tl-group-front .rv-group-outline { fill: none; }
.rv-root .rv-tl-light { fill: ${oT}; }
.rv-root .rv-tl-faint { fill: ${iT}; }
.rv-root .rv-tl-outline { fill: none; stroke: var(--rv-text); stroke-width: 1.2; stroke-linejoin: round; }
.rv-root .rv-tl-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-tl-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 5 3; }
.rv-root .rv-tl-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 4 3; }
.rv-root .rv-tl-axis { stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-tl-tick { fill: var(--rv-text-2); font-size: ${String(rt.tick.size)}px; font-weight: ${String(rt.tick.weight)}; }
.rv-root .rv-tl-tick-guide { stroke: var(--rv-mid); stroke-opacity: 0.16; stroke-width: 1; }
.rv-root .rv-tl-rule { stroke: var(--rv-mid); stroke-opacity: 0.45; stroke-width: 0.8; }
.rv-root .rv-tl-guide-line { stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-tl-now-line { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-tl-tab { fill: var(--rv-accent-fill); }
.rv-root .rv-tl-tab-text { fill: var(--rv-on-accent); font-size: ${String(rt.tab.size)}px; font-weight: ${String(rt.tab.weight)}; }
.rv-root .rv-tl-lane-label { fill: var(--rv-text); font-size: ${String(rt.lane.size)}px; font-weight: ${String(rt.lane.weight)}; }
.rv-root .rv-tl-lane-sub { fill: var(--rv-text-2); font-size: ${String(rt.sub.size)}px; font-weight: ${String(rt.sub.weight)}; }
.rv-root .rv-tl-span-label { fill: var(--rv-text); font-size: ${String(rt.span.size)}px; font-weight: ${String(rt.span.weight)}; }
.rv-root .rv-tl-duration { fill: var(--rv-text-2); font-size: ${String(rt.duration.size)}px; font-weight: ${String(rt.duration.weight)}; }
.rv-root .rv-tl-halo, .rv-root .rv-tl-halo text { paint-order: stroke; stroke: var(--rv-bg); stroke-width: 3px; stroke-linejoin: round; }
.rv-root .rv-tl-in-group .rv-tl-halo, .rv-root .rv-tl-in-group .rv-tl-halo text { stroke: var(--rv-frame-fill); }
.rv-root .rv-tl-markbar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-tl-markbar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-tl-markbar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-tl-markbar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
`, Au = Sn({
  name: "timeline",
  summary: "When things happen and how long they take, as bars on one time axis with measured or scheduled times: requests in a waterfall, work done one after another against the same work in parallel, a build or a speed fix before and after, the waits between the retries of one call, from a log or a schedule, the jobs of a schedule; a now line shows what has finished by a given moment. Not for the order of calls when their length does not matter (sequence), stages without times (pipeline), totals compared as numbers (chart), or the statuses of one thing (states).",
  example: "timeline-parallel-requests.json",
  schema: s_,
  css: rT,
  normalise: nT,
  check: w_,
  size: (e) => VE(e),
  engine: (e) => new eT(e)
});
function aT(e, t) {
  if (typeof e != "object" || e === null || Array.isArray(e)) return e;
  const s = e.lanes;
  if (!Array.isArray(s)) return e;
  let n = !1;
  const o = s.map((i, r) => {
    if (typeof i != "object" || i === null || Array.isArray(i) || !Object.prototype.hasOwnProperty.call(i, "hidden")) return i;
    const { hidden: a, ...l } = i, c = typeof l.id == "string" ? l.id : String(r);
    return t(r, c), n = !0, l;
  });
  return n ? { ...e, lanes: o } : e;
}
const lT = {
  ...Au,
  validate(e, t) {
    const s = t.sink.errors.length, n = aT(e, (i, r) => t.sink.error(["lanes", i, "hidden"], `Lane ${JSON.stringify(r)} has "hidden".`, "Lanes cannot be hidden. Put the lane in a group and hide the group.")), o = Au.validate(n, t);
    return t.sink.errors.length > s ? void 0 : o;
  }
}, cT = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  chart: nO,
  checklist: kE,
  flow: v1,
  pipeline: yM,
  sequence: $$,
  table: T2,
  timeline: lT
}, Symbol.toStringTag, { value: "Module" })), gr = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function Iu(e) {
  const t = gr.indexOf(e);
  return t < 0 ? gr.length : t;
}
const si = new Map(
  Object.values(cT).sort((e, t) => Iu(e.name) - Iu(t.name) || (e.name < t.name ? -1 : e.name > t.name ? 1 : 0)).map((e) => [e.name, e])
), An = "http://www.w3.org/2000/svg";
class hT {
  constructor(t) {
    this.scene = t;
  }
  scene;
  kinds = cl();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(t) {
    const s = this.scene.steps[t];
    if (!s) throw new RangeError(`No step ${String(t)} in this scene.`);
    return s.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: Zt.short } }] : [];
  }
  base(t) {
    const s = { kind: "all" };
    return { common: { titles: t, callouts: [], camera: { from: s, to: s, p: 1, fade: 1 }, sceneFade: 1 }, label: Jt(this.scene.title, this.scene.title, 1) };
  }
  frame(t, s, n, o) {
    if (t < 0) return this.base([]);
    const i = [], r = t > 0 ? this.scene.steps[t - 1]?.title : void 0, a = _s(s, o);
    r !== void 0 && a > 0 && i.push({ key: `title:${String(t - 1)}`, step: t - 1, text: r, opacity: a });
    const l = this.scene.steps[t]?.title, c = ie(n.byId.get("title"), s);
    return l !== void 0 && c > 0 && i.push({ key: `title:${String(t)}`, step: t, text: l, opacity: c }), this.base(i);
  }
  leaving(t, s, n) {
    const o = this.scene.steps[t]?.title, i = _s(s, n);
    return this.base(o !== void 0 && i > 0 ? [{ key: `title:${String(t)}`, step: t, text: o, opacity: i }] : []);
  }
  createView(t) {
    return new uT(this.scene, t);
  }
}
const In = { x: 0, y: 0, width: 420, height: 160 };
class uT {
  element;
  world;
  content;
  constructor(t, s) {
    const n = s.document;
    this.element = n.createElementNS(An, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = n.createElementNS(An, "g"), this.element.appendChild(this.world), this.content = n.createElementNS(An, "g"), this.world.appendChild(this.content);
    const o = n.createElementNS(An, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(In.width)), o.setAttribute("height", String(In.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const i = n.createElementNS(An, "text");
    i.setAttribute("x", String(In.width / 2)), i.setAttribute("y", "70"), i.setAttribute("class", "rv-placeholder-title"), i.textContent = t.title, this.content.appendChild(i);
    const r = n.createElementNS(An, "text");
    r.setAttribute("x", String(In.width / 2)), r.setAttribute("y", "100"), r.setAttribute("class", "rv-placeholder-note"), r.textContent = `The ${t.template} template is not available in this build.`, this.content.appendChild(r);
  }
  bounds() {
    return { rect: { ...In }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...In }], lines: [] };
  }
  fits() {
    return !0;
  }
  draw() {
  }
  destroy() {
    this.element.remove();
  }
}
const dT = { drawn: si, named: gr };
function Sg(e) {
  return W0(e, dT);
}
function fT(e) {
  const t = si.get(e.template);
  return t ? t.engine(e) : new hT(e);
}
function ac(e) {
  return new Z0(e, fT);
}
function Og(e) {
  const t = Sg(e);
  if (!t.ok) throw new ll(t.issues, t.warnings);
  return ac(t.value);
}
function mz(e) {
  const t = Og(e);
  return t.flat.map((s) => t.stepInfo(s.index));
}
const pT = `
.rv-root {
  --rv-bg: var(--rv-canvas);
  --rv-surface: var(--rv-paper);
  --rv-frame-fill: var(--rv-raised);
  --rv-open-fill: var(--rv-raised);
  --rv-line: var(--rv-rule);
  --rv-edge: var(--rv-ink);
  --rv-mid: var(--rv-middle);
  --rv-frame-line: var(--rv-rule);
  --rv-text: var(--rv-ink);
  --rv-text-2: var(--rv-middle);
  --rv-text-3: var(--rv-middle);
  --rv-accent-line: var(--rv-accent);
  --rv-accent-text: var(--rv-accent);
  --rv-accent-fill: var(--rv-accent);
  --rv-strong: var(--rv-ink);
  --rv-on-strong: var(--rv-on-accent);
  --rv-note-bg: var(--rv-ink);
  --rv-note-text: var(--rv-paper);
  --rv-hatch: color-mix(in srgb, var(--rv-ink) 30%, transparent);
  --rv-ring: var(--rv-ink);
  --rv-halo: var(--rv-accent-soft);
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--rv-bg);
  color: var(--rv-text);
  font-family: ${$a};
  font-size: 13px;
  font-style: normal;
  font-variant: normal;
  font-weight: 400;
  letter-spacing: normal;
  word-spacing: normal;
  line-height: normal;
  text-transform: none;
  text-shadow: none;
  text-indent: 0;
  text-align: left;
  white-space: normal;
  direction: ltr;
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  border: 0;
  -webkit-font-smoothing: antialiased;
  user-select: none;
}
.rv-root, .rv-root * { transition: none; animation: none; }
.rv-root * { letter-spacing: normal; word-spacing: normal; text-transform: none; font-style: normal; font-variant: normal; text-shadow: none; }
.rv-root, .rv-root[data-theme="light"] {
  --rv-paper: #ffffff;
  --rv-middle: #666666;
  --rv-ink: #171717;
  --rv-accent: #2b16ff;
  --rv-canvas: #fafafa;
  --rv-raised: #f2f2f2;
  --rv-rule: #d4d4d4;
  --rv-accent-soft: #ebe9ff;
  --rv-on-accent: #ffffff;
}
.rv-root[data-theme="dark"] {
  --rv-paper: #111111;
  --rv-middle: #a1a1a1;
  --rv-ink: #ededed;
  --rv-accent: #7f73ff;
  --rv-canvas: #0a0a0a;
  --rv-raised: #1a1a1a;
  --rv-rule: #333333;
  --rv-accent-soft: #1b1742;
  --rv-on-accent: #0a0a0a;
}
.rv-root svg.rv-svg { position: absolute; inset: 0; display: block; width: 100%; height: 100%; overflow: visible; transform-origin: 0 0; }
.rv-root text { font-family: ${$a}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${cf}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${j.frameTitle.size}px; font-weight: ${j.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${j.stubName.size}px; font-weight: ${j.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${j.label.size}px; font-weight: ${j.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${j.sublabel.size}px; font-weight: ${j.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${j.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${j.groupLabel.size}px; font-weight: ${j.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${j.edgeLabel.size}px; font-weight: ${j.edgeLabel.weight}; }
.rv-root .rv-edge-highlight { fill: none; stroke: var(--rv-halo); stroke-width: 9; stroke-linecap: round; }
.rv-root .rv-ring { fill: none; stroke: var(--rv-ring); stroke-width: 1.6; }
.rv-root .rv-halo-line { fill: none; stroke: var(--rv-ring); stroke-linecap: round; }
.rv-root .rv-chip { fill: var(--rv-surface); stroke: var(--rv-line); stroke-width: 1.2; }
.rv-root .rv-chip-strong { fill: var(--rv-strong); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-chip-accent { fill: var(--rv-accent-line); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-chip-mark-changed { fill: var(--rv-surface); stroke: var(--rv-accent-line); stroke-width: 1.5; }
.rv-root .rv-chip-mark-removed { fill: var(--rv-surface); stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-glyph-ink { fill: none; stroke: var(--rv-text); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-glyph-paper { fill: none; stroke: var(--rv-on-strong); stroke-width: 1.7; stroke-linecap: round; }
.rv-root .rv-glyph-on-accent { fill: none; stroke: var(--rv-on-accent); stroke-width: 1.7; stroke-linecap: round; }
.rv-root .rv-glyph-accent { fill: none; stroke: var(--rv-accent-line); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-glyph-mid { fill: none; stroke: var(--rv-mid); stroke-width: 1.6; stroke-linecap: round; }
.rv-root .rv-dot-ink { fill: var(--rv-text); }
.rv-root .rv-badge-box { fill: var(--rv-surface); stroke: var(--rv-line); stroke-width: 1.1; }
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${j.badge.size}px; font-weight: ${j.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${j.title.size}px; font-weight: ${j.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${j.callout.size}px; font-weight: ${j.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function gT(e) {
  return pT.replace(/PREFIX/g, e);
}
const Eg = {
  maxScale: ht.maxScale,
  pad: ht.pad
};
function _g(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function Hn(e, t) {
  const s = e.rect, n = Math.max(1, t.width - 2 * t.pad), o = Math.max(1, t.height - t.top - 2 * t.pad), i = n / Math.max(1, s.width), r = o / Math.max(1, s.height), a = Eg.maxScale / Math.max(1e-6, e.scale), l = Math.max(1e-4, Math.min(i, r, a));
  return { cx: s.x + s.width / 2, cy: s.y + s.height / 2, zoom: l };
}
function Tg(e, t, s, n) {
  if (s <= 0) return e;
  if (s >= 1) return t;
  const o = _g(n), i = Math.exp(Math.log(e.zoom) * (1 - s) + Math.log(t.zoom) * s), r = t.zoom / e.zoom;
  if (Math.abs(1 - r) < 1e-3)
    return { cx: e.cx + (t.cx - e.cx) * s, cy: e.cy + (t.cy - e.cy) * s, zoom: i };
  const a = o.x + t.zoom * (e.cx - t.cx) / (1 - r), l = o.y + t.zoom * (e.cy - t.cy) / (1 - r), c = (a - o.x) / e.zoom + e.cx, h = (l - o.y) / e.zoom + e.cy;
  return { cx: c - (a - o.x) / i, cy: h - (l - o.y) / i, zoom: i };
}
function Bn(e, t) {
  const s = _g(t);
  return { x: s.x - e.cx * e.zoom, y: s.y - e.cy * e.zoom, scale: e.zoom };
}
function cn(e, t, s, n) {
  const o = Bn(e, t);
  return { x: o.x + s * o.scale, y: o.y + n * o.scale };
}
const oe = {
  rings: [0, 22, 52, 96, 150],
  angles: [90, 270, 0, 180, 45, 135, 315, 225, 60, 120, 300, 240, 30, 150, 330, 210],
  grid: 32,
  gridCells: 24,
  gridMin: 8,
  order: 2,
  forbid: 1e12,
  cover: 1e8,
  object: 5e6,
  area: 1e3,
  leaderText: 1e6,
  line: 900,
  length: 2,
  narrower: [176, 132, 100],
  sided: [80, 64],
  narrowCost: 2e3,
  bigShare: 0.25
};
class mT {
  constructor(t, s, n) {
    this.doc = t, this.measure = n, this.root = y(t, "g", { class: "rv-hud" }, s), this.noteLayer = y(t, "g", {}, this.root), this.titleLayer = y(t, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(t, s) {
    const n = /* @__PURE__ */ new Set(), o = Ef(s);
    for (const i of t) {
      n.add(i.key);
      let r = this.titles.get(i.key);
      if (!r) {
        const a = y(this.doc, "g", {}, this.titleLayer), l = y(this.doc, "rect", { class: "rv-title-rule", x: xt.titleX, y: xt.titleY + 2, width: 3, rx: 1.5 }, a);
        r = { root: a, rule: l, text: new Gt(this.doc, a, "rv-title-text", j.title, this.measure) }, this.titles.set(i.key, r);
      }
      r.text.set(i.text, { x: xt.titleX + 13, y: xt.titleY, anchor: "start", width: o, line: j.title.line }), C(r.rule, "height", Math.max(1, r.text.lineCount()) * j.title.line - 4), L(r.root, i.opacity);
    }
    for (const [i, r] of this.titles)
      n.has(i) || (r.root.remove(), this.titles.delete(i));
  }
  noteSize(t, s = xt.noteMax) {
    const n = fe(t, j.callout, s, this.measure);
    let o = 0;
    for (const i of n) o = Math.max(o, this.measure.width(i, j.callout));
    return { width: Math.ceil(o) + 2 * xt.notePadX, height: n.length * j.callout.line + 2 * xt.notePadY, lines: n };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(t, s, n, o, i, r = [], a, l = null) {
    const c = oe.bigShare * i.width * i.height, h = r.filter((g) => g.width * g.height <= c), u = a ? [xt.noteMax] : [xt.noteMax, ...oe.narrower.filter((g) => g < xt.noteMax)], d = (g, b) => {
      let m = null;
      return (g !== null && !a ? [...u, ...oe.sided] : u).forEach((x, M) => {
        if (m && m.score < b) return;
        const w = this.placeWrapped(t, x, s, n, o, i, h, a, g);
        if (!Number.isFinite(w.score)) return;
        const v = w.score + M * oe.narrowCost;
        (!m || v < m.score) && (m = { score: v, placement: w.placement });
      }), m;
    };
    return ((l !== null ? d(l, oe.leaderText) : null) ?? d(null, oe.cover))?.placement ?? { dx: 0, dy: 0, ...this.noteSize(t), wrap: xt.noteMax };
  }
  placeWrapped(t, s, n, o, i, r, a, l, c = null) {
    const h = l ?? this.noteSize(t, s), u = h.width, d = h.height, f = n.x + n.width / 2, p = n.y + n.height / 2, g = (S) => Math.max(r.x, Math.min(r.x + r.width - u, S)), b = (S) => Math.max(r.y, Math.min(r.y + r.height - d, S)), m = [];
    for (const S of oe.rings) {
      const z = xt.noteGap + S;
      for (const O of oe.angles) {
        const R = Math.cos(O * Math.PI / 180), P = -Math.sin(O * Math.PI / 180), W = Math.min(
          Math.abs(R) > 1e-6 ? (n.width / 2 + z + u / 2) / Math.abs(R) : 1 / 0,
          Math.abs(P) > 1e-6 ? (n.height / 2 + z + d / 2) / Math.abs(P) : 1 / 0
        );
        m.push([g(f + R * W - u / 2), b(p + P * W - d / 2)]);
      }
    }
    const x = Math.min(oe.grid, Math.max(oe.gridMin, Math.round(Math.min(r.width, r.height) / oe.gridCells)));
    for (let S = r.y; S <= r.y + r.height - d; S += x)
      for (let z = r.x; z <= r.x + r.width - u; z += x) m.push([z, S]);
    const M = (S) => zn(S, n) >= 0.5 * Math.min(S.width * S.height, n.width * n.height), w = o.rects.filter((S) => !M(S)), v = [];
    for (const S of o.lines)
      for (let z = 0; z + 1 < S.length; z++) {
        const O = S[z], R = S[z + 1];
        v.push([O.x, O.y, R.x, R.y]);
      }
    let k = m[0] ?? [f, p], E = 1 / 0;
    return m.forEach(([S, z], O) => {
      if (c === "left" && S + u > n.x - xt.noteGap / 2 || c === "right" && S < n.x + n.width + xt.noteGap / 2) return;
      const R = { x: S, y: z, width: u, height: d }, P = Math.max(S, Math.min(f, S + u)), W = Math.max(z, Math.min(p, z + d)), N = Math.max(n.x, Math.min(P, n.x + n.width)), at = Math.max(n.y, Math.min(W, n.y + n.height));
      let V = O * oe.order + Math.hypot(P - N, W - at) * oe.length;
      zn(R, n) > 0 && (V += oe.forbid);
      for (const Q of a) (zn(R, Q) > 0 || zn(Q, n) === 0 && po(P, W, N, at, Q)) && (V += oe.forbid);
      for (const Q of i) {
        if (V >= E) return;
        zn(R, Q.bubble) > 0 && (V += oe.forbid), po(P, W, N, at, Q.bubble) && (V += oe.forbid);
        const [lt, Y, J, wt] = Q.leader;
        po(lt, Y, J, wt, R) && (V += oe.forbid);
      }
      let q = 0, it = 0;
      for (const Q of w) {
        if (V >= E) return;
        const lt = zn(R, Q);
        lt > 0 && (q += lt, it++), po(P, W, N, at, Q) && (V += oe.leaderText);
      }
      q > 0 && (V += oe.cover + it * oe.object + q * oe.area);
      for (const [Q, lt, Y, J] of v) {
        if (V >= E) return;
        po(Q, lt, Y, J, R) && (V += oe.line);
      }
      V < E && (E = V, k = [S, z]);
    }), { score: E, placement: { dx: k[0] - f, dy: k[1] - p, width: u, height: d, wrap: s } };
  }
  leader(t, s) {
    const n = t.x + t.width / 2, o = t.y + t.height / 2, i = n + s.dx, r = o + s.dy, a = Math.max(i, Math.min(n, i + s.width)), l = Math.max(r, Math.min(o, r + s.height)), c = Math.max(t.x, Math.min(a, t.x + t.width)), h = Math.max(t.y, Math.min(l, t.y + t.height));
    return [a, l, c, h];
  }
  drawNote(t, s, n) {
    let o = this.notes.get(t.key);
    if (!o) {
      const f = y(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [x, M] of this.notes) Pu(x, t.key) > 0 && (p === null || Pu(x, this.keyOf(p)) < 0) && (p = M.root);
      this.noteLayer.insertBefore(f, p);
      const g = y(this.doc, "line", { class: "rv-note-leader" }, f), b = y(this.doc, "circle", { class: "rv-note-dot", r: xt.noteDot }, f), m = y(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: m, leader: g, dot: b, text: new Gt(this.doc, f, "rv-note-text", j.callout, this.measure), size: null, value: "" }, this.notes.set(t.key, o);
    }
    const i = s.x + s.width / 2, r = s.y + s.height / 2, a = i + n.dx, l = r + n.dy;
    C(o.box, "x", a), C(o.box, "y", l), C(o.box, "width", n.width), C(o.box, "height", n.height), o.text.set(t.text, { x: a + xt.notePadX, y: l + xt.notePadY, anchor: "start", width: n.wrap + 1, line: j.callout.line });
    const c = Math.max(a, Math.min(i, a + n.width)), h = Math.max(l, Math.min(r, l + n.height)), u = Math.max(s.x, Math.min(c, s.x + s.width)), d = Math.max(s.y, Math.min(h, s.y + s.height));
    return C(o.leader, "x1", c), C(o.leader, "y1", h), C(o.leader, "x2", u), C(o.leader, "y2", d), C(o.dot, "cx", u), C(o.dot, "cy", d), L(o.root, t.opacity), { x: a, y: l, width: n.width, height: n.height };
  }
  keyOf(t) {
    for (const [s, n] of this.notes) if (n.root === t) return s;
    return "";
  }
  retainNotes(t) {
    for (const [s, n] of this.notes)
      t.has(s) || (n.root.remove(), this.notes.delete(s));
  }
  clear() {
    this.drawTitles([], 0), this.retainNotes(/* @__PURE__ */ new Set());
  }
}
function Pu(e, t) {
  const s = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), n = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(s.length, n.length); o++) {
    const i = s[o], r = n[o];
    if (i !== r)
      return i === void 0 ? -1 : r === void 0 ? 1 : typeof i == "number" && typeof r == "number" ? i - r : String(i) < String(r) ? -1 : 1;
  }
  return 0;
}
const Pt = {
  select: 4,
  focus: 8,
  point: 14,
  pointWidth: 6,
  bracket: 10,
  inset: { select: 4, focus: 0.75, point: 1.5, bracket: 6 },
  lineBracket: 7,
  pointerGap: 5,
  back: { radius: 11, gap: 6 },
  hit: { line: 6, body: 2, back: 13 },
  width: { select: 1.8, hover: 1.6, focus: 2.2, point: 6 },
  dot: { length: 2.2, gap: 2.4 },
  coverGap: 1.5
}, Ie = 1e5, bT = `
.rv-root .rv-sign path { fill: none; }
.rv-root .rv-sign-select { stroke: var(--rv-accent-line); stroke-width: 1.8; }
.rv-root .rv-sign-bracket { stroke: var(--rv-accent-line); stroke-width: 3; stroke-linecap: square; stroke-linejoin: miter; }
.rv-root .rv-sign-hover { stroke: var(--rv-mid); stroke-width: 1.6; }
.rv-root .rv-sign-focus { stroke: var(--rv-ring); stroke-width: 2.2; stroke-dasharray: 0.01 4.6; stroke-linecap: round; }
.rv-root .rv-sign-point { stroke: var(--rv-accent-line); stroke-opacity: 0.38; stroke-width: ${String(Pt.pointWidth)}; }
.rv-root .rv-sign-line { stroke-linecap: butt; stroke-linejoin: round; }
.rv-root .rv-sign-inset.rv-sign-select, .rv-root .rv-sign-inset.rv-sign-hover { stroke-width: 1.4; }
.rv-root .rv-sign-inset.rv-sign-bracket { stroke-width: 2.2; }
.rv-root .rv-sign-inset.rv-sign-focus { stroke-width: 1.8; stroke-dasharray: 0.01 3.6; }
.rv-root .rv-sign-halo.rv-sign-inset { stroke: var(--rv-paper); stroke-opacity: 1; }
.rv-root .rv-sign-halo.rv-sign-inset.rv-sign-select, .rv-root .rv-sign-halo.rv-sign-inset.rv-sign-hover { stroke-width: 4.4; }
.rv-root .rv-sign-halo.rv-sign-inset.rv-sign-bracket { stroke-width: 5.2; }
.rv-root .rv-sign-halo.rv-sign-inset.rv-sign-focus { stroke-width: 4.8; }
.rv-root .rv-sign-halo.rv-sign-inset.rv-sign-point { stroke-width: 8; }
.rv-root .rv-sign-line.rv-sign-select { stroke-opacity: 0.45; stroke-width: 8; }
.rv-root .rv-sign-line.rv-sign-hover { stroke-opacity: 0.5; stroke-width: 8; }
.rv-root .rv-sign-line.rv-sign-focus { stroke-opacity: 0.2; stroke-width: 16; stroke-dasharray: none; }
.rv-root .rv-sign-line.rv-sign-point { stroke-opacity: 0.22; stroke-width: 26; }
.rv-root .rv-band { stroke-linejoin: round; }
.rv-root .rv-sign .rv-band-cut { fill: black; stroke: black; stroke-linejoin: round; }
.rv-root .rv-sign-ends { stroke: var(--rv-accent-line); stroke-width: 2.2; stroke-linecap: round; }
.rv-root .rv-sign-pointer { fill: var(--rv-accent-line) !important; stroke: var(--rv-bg); stroke-width: 1.4; stroke-linejoin: round; }
.rv-root .rv-back-box { fill: var(--rv-surface); stroke: var(--rv-line); stroke-width: 1.2; }
.rv-root .rv-back.rv-hot .rv-back-box { stroke: var(--rv-accent-line); stroke-width: 1.8; }
.rv-root .rv-back-glyph { fill: none; stroke: var(--rv-text); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-marquee { fill: var(--rv-halo); stroke: var(--rv-accent-line); stroke-width: 1.2; stroke-dasharray: 4 3; }
.rv-root .rv-tip-box { fill: var(--rv-surface); stroke: var(--rv-line); stroke-width: 1; }
.rv-root .rv-tip-title { fill: var(--rv-text); font-size: ${String(j.callout.size)}px; font-weight: 600; }
.rv-root .rv-tip-text { fill: var(--rv-text-2); font-size: ${String(j.callout.size)}px; font-weight: ${String(j.callout.weight)}; }
.rv-root .rv-point-box { fill: var(--rv-accent-fill); }
.rv-root .rv-point-text { fill: var(--rv-on-accent); font-size: ${String(j.callout.size)}px; font-weight: ${String(j.callout.weight)}; }
.rv-root .rv-point-leader { stroke: var(--rv-accent-fill); stroke-width: 1.4; }
`, vT = "M0 0L0 15.5L4 11.8L7.1 18.4L9.8 17.2L6.8 10.7L12 10.6Z";
function Es(e, t) {
  const s = t({ x: e.x, y: e.y }), n = t({ x: e.x + e.width, y: e.y + e.height });
  return { x: Math.min(s.x, n.x), y: Math.min(s.y, n.y), width: Math.abs(n.x - s.x), height: Math.abs(n.y - s.y) };
}
function Lu(e, t) {
  if (e.form !== "line") return Es(e.rect, t);
  let s = 1 / 0, n = 1 / 0, o = -1 / 0, i = -1 / 0;
  const r = (a) => {
    s = Math.min(s, a.x), n = Math.min(n, a.y), o = Math.max(o, a.x), i = Math.max(i, a.y);
  };
  for (const a of e.points) r(t(a));
  for (const a of e.areas) {
    const l = Es(a, t);
    r(l), r({ x: l.x + l.width, y: l.y + l.height });
  }
  return { x: s, y: n, width: Math.max(0, o - s), height: Math.max(0, i - n) };
}
function Ni(e, t) {
  return { x: e.x - t, y: e.y - t, width: Math.max(0, e.width + 2 * t), height: Math.max(0, e.height + 2 * t) };
}
function wT(e) {
  return e.map((t, s) => `${s === 0 ? "M" : "L"}${$(t.x)} ${$(t.y)}`).join("");
}
function ju(e, t) {
  const s = Math.min(t, e.width / 3, e.height / 3), n = e.x, o = e.y, i = e.x + e.width, r = e.y + e.height;
  return [
    `M${$(n)} ${$(o + s)}V${$(o)}H${$(n + s)}`,
    `M${$(i - s)} ${$(o)}H${$(i)}V${$(o + s)}`,
    `M${$(i)} ${$(r - s)}V${$(r)}H${$(i - s)}`,
    `M${$(n + s)} ${$(r)}H${$(n)}V${$(r - s)}`
  ].join("");
}
function Nu(e, t, s) {
  const n = t.x - e.x, o = t.y - e.y, i = Math.hypot(n, o) || 1, r = -o / i, a = n / i;
  return `M${$(e.x + r * s)} ${$(e.y + a * s)}L${$(e.x - r * s)} ${$(e.y - a * s)}`;
}
function yT(e) {
  let t = 0;
  for (let n = 1; n < e.length; n++) t += Math.hypot(e[n].x - e[n - 1].x, e[n].y - e[n - 1].y);
  let s = 0;
  for (let n = 1; n < e.length; n++) {
    const o = e[n - 1], i = e[n], r = Math.hypot(i.x - o.x, i.y - o.y);
    if (s + r >= t / 2 && r > 0) {
      const a = (t / 2 - s) / r;
      return { at: { x: o.x + (i.x - o.x) * a, y: o.y + (i.y - o.y) * a }, normal: { x: -(i.y - o.y) / r, y: (i.x - o.x) / r } };
    }
    s += r;
  }
  return { at: e[0] ?? { x: 0, y: 0 }, normal: { x: 0, y: -1 } };
}
const xT = {
  point: { offset: Pt.point, width: Pt.width.point, dotted: !1 },
  focus: { offset: Pt.focus, width: Pt.width.focus, dotted: !0 },
  hover: { offset: Pt.select, width: Pt.width.hover, dotted: !1 },
  select: { offset: Pt.select, width: Pt.width.select, dotted: !1 }
};
function kT(e, t, s) {
  const n = Math.max(1e-6, s);
  return { outer: (2 * e + t) / n, inner: Math.max(0, 2 * e - t) / n };
}
class $T {
  root;
  line;
  cut;
  constructor(t, s, n, o, i) {
    const r = y(t, "mask", { id: o, maskUnits: "userSpaceOnUse", x: -Ie, y: -Ie, width: 2 * Ie, height: 2 * Ie }, n);
    y(t, "rect", { x: -Ie, y: -Ie, width: 2 * Ie, height: 2 * Ie, fill: "white" }, r), this.cut = y(t, "path", { class: "rv-band-cut" }, r), this.root = y(t, "g", { mask: `url(#${o})` }, s), this.line = y(t, "path", { class: `rv-band rv-sign-${i}` }, this.root), L(this.root, 0);
  }
  draw(t, s, n, o) {
    if (L(this.root, t ? 1 : 0), !t) return;
    const i = xT[s], r = kT(i.offset, i.width, o);
    C(this.line, "d", n), C(this.cut, "d", n);
    const a = i.dotted ? `${$(Pt.dot.length / o)} ${$(Pt.dot.gap / o)}` : "none";
    C(this.line, "style", `stroke-width: ${$(r.outer)}px; stroke-dasharray: ${a}; stroke-linecap: butt`), C(this.cut, "style", `stroke-width: ${$(r.inner)}px`);
  }
}
function MT(e, t) {
  const s = t({ x: e.x, y: e.y }), n = t({ x: e.x + 1, y: e.y }), o = Math.hypot(n.x - s.x, n.y - s.y);
  return { transform: `${Qt(s.x, s.y)} scale(${$(o)})`, scale: o, box: Es(e.box, t) };
}
function ST(e, t) {
  const s = Es(e.rect, t), n = s.width / Math.max(1e-6, e.rect.width);
  return { rect: Ni(s, Pt.coverGap), radius: e.radius * n + Pt.coverGap };
}
class Wu {
  constructor(t, s, n) {
    this.doc = t, this.id = n, this.root = y(t, "g", { class: "rv-signs" }, s), this.defs = y(t, "defs", {}, this.root), this.coverMask = y(t, "mask", { id: `${this.id}-covers`, maskUnits: "userSpaceOnUse", x: -Ie, y: -Ie, width: 2 * Ie, height: 2 * Ie }, this.defs), y(t, "rect", { x: -Ie, y: -Ie, width: 2 * Ie, height: 2 * Ie, fill: "white" }, this.coverMask), this.shapesRoot = y(t, "g", { class: "rv-sign-shapes" }, this.root), this.backRoot = y(t, "g", { class: "rv-back" }, this.root), y(this.doc, "circle", { class: "rv-back-box", r: Pt.back.radius }, this.backRoot), y(this.doc, "path", { class: "rv-back-glyph", d: "M2 -5L-3 0L2 5" }, this.backRoot), L(this.backRoot, 0);
  }
  doc;
  root;
  shapesRoot;
  views = [];
  backRoot;
  id;
  coverMask;
  coverPaths = [];
  defs;
  view(t) {
    let s = this.views[t];
    if (!s) {
      const n = y(this.doc, "g", { class: "rv-sign" }, this.shapesRoot), o = y(this.doc, "g", { class: "rv-sign-outline" }, n), i = (a) => new $T(this.doc, o, this.defs, `${this.id}-${String(t)}-${a}`, a), r = { point: y(this.doc, "path", {}, n), focus: y(this.doc, "path", {}, n), hover: y(this.doc, "path", {}, n), select: y(this.doc, "path", {}, n), bracket: y(this.doc, "path", {}, n) };
      s = {
        root: n,
        outline: o,
        halos: r,
        bands: { point: i("point"), focus: i("focus"), hover: i("hover"), select: i("select") },
        point: y(this.doc, "path", {}, n),
        focus: y(this.doc, "path", {}, n),
        hover: y(this.doc, "path", {}, n),
        select: y(this.doc, "path", {}, n),
        bracket: y(this.doc, "path", {}, n),
        pointer: y(this.doc, "path", { class: "rv-sign-pointer", d: vT }, n)
      }, this.views[t] = s;
    }
    return s;
  }
  drawCovers(t, s) {
    let n = 0;
    for (const o of t) {
      if (o.rect.width <= 0 || o.rect.height <= 0) continue;
      const { rect: i, radius: r } = ST(o, s);
      let a = this.coverPaths[n];
      a || (a = y(this.doc, "path", { fill: "black" }, this.coverMask), this.coverPaths[n] = a), C(a, "d", At(i.x, i.y, i.width, i.height, r)), C(a, "visibility", null), n++;
    }
    for (let o = n; o < this.coverPaths.length; o++) C(this.coverPaths[o], "visibility", "hidden");
    C(this.shapesRoot, "mask", n > 0 ? `url(#${this.id}-covers)` : null);
  }
  draw(t, s, n = []) {
    this.drawCovers(t.some((i) => i.opacity > 0 && (i.selected || i.hovered || i.focused || i.pointed)) ? n : [], s);
    let o = 0;
    for (const i of t)
      i.opacity <= 0 || !(i.selected || i.hovered || i.focused || i.pointed) || i.shapes.forEach((r, a) => {
        const l = this.view(o++);
        L(l.root, i.opacity), this.drawShape(l, r, i, s, a === 0);
      });
    for (let i = o; i < this.views.length; i++) {
      const r = this.views[i];
      r && L(r.root, 0);
    }
  }
  drawShape(t, s, n, o, i) {
    const r = (v, k, E, S) => {
      L(v, k ? 1 : 0), k && (C(v, "class", E), C(v, "d", S));
    }, a = n.hovered && !n.selected;
    for (const v of Object.values(t.halos)) L(v, 0);
    if (s.form === "line") {
      for (const W of Object.values(t.bands)) W.draw(!1, "select", "", 1);
      const v = s.points.map(o), k = wT(v);
      r(t.point, n.pointed, "rv-sign-line rv-sign-point", k), r(t.focus, n.focused, "rv-sign-line rv-sign-focus", k), r(t.hover, a, "rv-sign-line rv-sign-hover", k), r(t.select, n.selected, "rv-sign-line rv-sign-select", k);
      const E = v[0], S = v[v.length - 1], z = E && S && v.length > 1 ? `${Nu(E, v[1], Pt.lineBracket)}${Nu(S, v[v.length - 2], Pt.lineBracket)}` : "";
      r(t.bracket, n.selected && z !== "", "rv-sign-ends", z);
      const O = yT(v), R = { x: O.at.x + O.normal.x * 4, y: O.at.y + O.normal.y * 4 }, P = Math.atan2(O.normal.y, O.normal.x) * 180 / Math.PI - 45;
      this.pointer(t, n.pointed && i, R, P);
      return;
    }
    const l = s.form === "inset", c = s.form === "body" && s.outline ? MT(s.outline, o) : null;
    C(t.outline, "transform", c?.transform ?? null);
    for (const v of ["point", "focus", "hover", "select"]) {
      const k = c !== null && (v === "point" ? n.pointed : v === "focus" ? n.focused : v === "hover" ? a : n.selected);
      t.bands[v].draw(k, v, k && s.form === "body" && s.outline ? s.outline.d : "", c?.scale ?? 1);
    }
    if (c) {
      for (const E of [t.point, t.focus, t.hover, t.select]) L(E, 0);
      const v = c.box;
      r(t.bracket, n.selected, "rv-sign-bracket", ju(Ni(Es(s.rect, o), Pt.select), Pt.bracket));
      const k = Pt.point + Pt.pointWidth / 2 + 1;
      this.pointer(t, n.pointed && i, { x: v.x - k * 0.72, y: v.y - k * 0.72 }, 180);
      return;
    }
    const h = Es(s.rect, o), u = h.width / Math.max(1e-6, s.rect.width), d = s.form === "body" ? s.radius * u : 2, f = (v) => {
      const k = Ni(h, v);
      return At(k.x, k.y, k.width, k.height, Math.max(0, d + v));
    }, p = l ? Pt.inset : { select: Pt.select, focus: Pt.focus, point: Pt.point }, g = l ? -u : 1, b = l ? "rv-sign-inset " : "", m = s.form === "inset" && s.halo === !0, x = (v, k, E, S) => {
      r(t[v], k, `${b}rv-sign-${E}`, S), r(t.halos[v], k && m, `rv-sign-halo ${b}rv-sign-${E}`, S);
    };
    x("point", n.pointed, "point", f(g * p.point)), x("focus", n.focused, "focus", f(g * p.focus)), x("hover", a, "hover", f(g * p.select)), x("select", n.selected, "select", f(g * p.select)), x("bracket", n.selected, "bracket", ju(Ni(h, g * p.select), l ? Pt.inset.bracket : Pt.bracket));
    const M = l ? Pt.pointerGap : Pt.point + Pt.pointWidth / 2 + 1, w = { x: h.x - M * 0.72, y: h.y - M * 0.72 };
    this.pointer(t, n.pointed && i, w, 180);
  }
  pointer(t, s, n, o) {
    L(t.pointer, s ? 1 : 0), s && C(t.pointer, "transform", `${Qt(n.x, n.y)} rotate(${$(o)})`);
  }
  drawBack(t, s) {
    L(this.backRoot, t ? 1 : 0), t && (C(this.backRoot, "transform", Qt(t.x, t.y)), C(this.backRoot, "class", s ? "rv-back rv-hot" : "rv-back"));
  }
  static backCentre(t) {
    return { x: t.x - Pt.back.radius - Pt.back.gap, y: t.y };
  }
}
class OT {
  rect;
  constructor(t, s) {
    this.rect = y(t, "rect", { class: "rv-marquee" }, s), L(this.rect, 0);
  }
  draw(t) {
    L(this.rect, t ? 1 : 0), t && (C(this.rect, "x", t.x), C(this.rect, "y", t.y), C(this.rect, "width", t.width), C(this.rect, "height", t.height));
  }
}
class Zu {
  root;
  leader;
  box;
  title;
  body;
  key = "";
  size = { width: 0, height: 0 };
  constructor(t, s, n, o) {
    this.root = y(t, "g", { class: o === "note" ? "rv-tip" : "rv-point-tip" }, s), this.leader = y(t, "line", { class: "rv-point-leader" }, this.root), this.box = y(t, "rect", { class: o === "note" ? "rv-tip-box" : "rv-point-box", rx: 8 }, this.root), this.title = o === "note" ? new Gt(t, this.root, "rv-tip-title", { ...j.callout, weight: 600 }, n) : null, this.body = new Gt(t, this.root, o === "note" ? "rv-tip-text" : "rv-point-text", j.callout, n), L(this.root, 0);
  }
  layout(t, s) {
    return { x: t + xt.notePadX, y: s + xt.notePadY, anchor: "start", width: xt.noteMax + 1, line: j.callout.line };
  }
  measureText(t, s) {
    const n = `${t ?? ""}\0${s}`;
    if (n === this.key) return this.size;
    this.title?.set(t, this.layout(0, 0)), this.body.set(s, this.layout(0, 0));
    const o = [...this.title?.lineWidths() ?? [], ...this.body.lineWidths()], i = (this.title?.lineCount() ?? 0) + this.body.lineCount();
    return this.key = n, this.size = { width: Math.ceil(Math.max(0, ...o)) + 2 * xt.notePadX, height: i * j.callout.line + 2 * xt.notePadY }, this.size;
  }
  draw(t, s, n, o = null) {
    if (L(this.root, s !== null && n ? 1 : 0), s === null || !n) return;
    const i = this.measureText(t, s);
    C(this.box, "x", n.x), C(this.box, "y", n.y), C(this.box, "width", i.width), C(this.box, "height", i.height), L(this.leader, o ? 1 : 0), o && (C(this.leader, "x1", o[0]), C(this.leader, "y1", o[1]), C(this.leader, "x2", o[2]), C(this.leader, "y2", o[3]));
    const r = this.title?.lineCount() ?? 0;
    this.title?.set(t, this.layout(n.x, n.y)), this.body.set(s, { ...this.layout(n.x, n.y), y: n.y + xt.notePadY + r * j.callout.line });
  }
}
const on = {
  double: 400,
  near: 6,
  drag: 4,
  wheelGap: 300,
  wheelRate: 15e-4,
  pinchRate: 0.01,
  lineHeight: 16
};
class ET {
  constructor(t, s, n) {
    this.root = t, this.viewer = s, this.now = n, t.tabIndex = 0, t.style.touchAction = "none", t.style.outline = "none", this.listen(t, "pointerdown", (o) => this.down(o)), this.listen(t, "pointermove", (o) => this.moveTo(o)), this.listen(t, "pointerup", (o) => this.up(o)), this.listen(t, "pointercancel", (o) => this.cancel(o)), this.listen(t, "pointerleave", (o) => {
      o.pointerType !== "touch" && !this.press && this.viewer.hoverAt(null);
    }), this.listen(t, "wheel", (o) => this.wheel(o), { passive: !1 }), this.listen(t, "keydown", (o) => this.key(o)), this.listen(t, "focus", (o) => this.focused(o)), this.listen(t, "blur", () => this.viewer.blur()), this.listen(t, "dblclick", (o) => o.preventDefault());
  }
  root;
  viewer;
  now;
  cleanups = [];
  pointers = /* @__PURE__ */ new Map();
  press = null;
  pinch = null;
  recent = null;
  lastWheel = -1 / 0;
  mouseDown = !1;
  listen(t, s, n, o) {
    t.addEventListener(s, n, o), this.cleanups.push(() => t.removeEventListener(s, n, o));
  }
  local(t) {
    const s = this.root.getBoundingClientRect();
    return { x: t.clientX - s.left, y: t.clientY - s.top };
  }
  down(t) {
    if (t.pointerType === "mouse" && t.button !== 0) return;
    const s = this.local(t);
    this.pointers.set(t.pointerId, s);
    try {
      this.root.setPointerCapture(t.pointerId);
    } catch {
      this.mouseDown = !0;
    }
    if (this.mouseDown = !0, this.root.ownerDocument.activeElement !== this.root && this.root.focus({ preventScroll: !0 }), this.pointers.size === 2) {
      this.press = null, this.viewer.showMarquee(null), this.pinch = this.pinchOf(), this.viewer.finish(this.viewer.begin(), "zoom");
      return;
    }
    this.pointers.size > 2 || (this.press = { pointer: t.pointerId, x0: s.x, y0: s.y, x: s.x, y: s.y, shift: t.shiftKey, mode: "press", before: this.viewer.begin() });
  }
  pinchOf() {
    const [t, s] = [...this.pointers.values()];
    return !t || !s ? null : { distance: Math.max(1, Math.hypot(s.x - t.x, s.y - t.y)), x: (t.x + s.x) / 2, y: (t.y + s.y) / 2 };
  }
  moveTo(t) {
    const s = this.local(t);
    if (this.pointers.has(t.pointerId) && this.pointers.set(t.pointerId, s), this.pinch) {
      const o = this.pinchOf();
      if (!o) return;
      this.viewer.panBy(o.x - this.pinch.x, o.y - this.pinch.y), this.viewer.zoomAt(o.x, o.y, o.distance / this.pinch.distance), this.pinch = o, t.preventDefault();
      return;
    }
    const n = this.press;
    if (!n || n.pointer !== t.pointerId) {
      if (t.pointerType !== "touch" && !this.mouseDown) {
        const o = this.viewer.hit(s.x, s.y);
        this.viewer.hoverAt(o), this.root.style.cursor = o?.kind === "object" && this.viewer.isOpenable(o.id) ? "zoom-in" : o ? "pointer" : "";
      }
      return;
    }
    n.mode === "press" && Math.hypot(s.x - n.x0, s.y - n.y0) > on.drag && (n.mode = n.shift ? "rect" : "pan", this.viewer.hoverAt(null), n.mode === "pan" && (this.recent = null, this.root.style.cursor = "grabbing", this.viewer.finish(n.before, "pan"))), n.mode === "pan" && this.viewer.panBy(s.x - n.x, s.y - n.y), n.mode === "rect" && this.viewer.showMarquee(this.marquee(n, s)), n.x = s.x, n.y = s.y, t.preventDefault();
  }
  marquee(t, s) {
    return { x: Math.min(t.x0, s.x), y: Math.min(t.y0, s.y), width: Math.abs(s.x - t.x0), height: Math.abs(s.y - t.y0) };
  }
  release(t) {
    this.pointers.delete(t.pointerId);
    try {
      this.root.releasePointerCapture(t.pointerId);
    } catch {
      this.mouseDown = this.pointers.size > 0;
    }
    this.mouseDown = this.pointers.size > 0, this.pointers.size < 2 && (this.pinch = null);
  }
  up(t) {
    const s = this.press, n = this.local(t);
    if (this.release(t), !s || s.pointer !== t.pointerId || (this.press = null, this.root.style.cursor = "", s.mode === "pan")) return;
    if (s.mode === "rect") {
      this.viewer.showMarquee(null), this.recent = null, this.viewer.addAll(this.viewer.enclosed(this.marquee(s, n))), this.viewer.finish(s.before, "select");
      return;
    }
    const o = this.viewer.hit(n.x, n.y);
    this.click(o?.kind === "back" ? "back" : o?.kind === "object" ? o.id : null, s.shift, n.x, n.y);
  }
  cancel(t) {
    this.release(t), this.press?.pointer === t.pointerId && (this.press = null, this.viewer.showMarquee(null));
  }
  nearRecent(t, s, n) {
    const o = this.recent;
    return this.recent = null, !o || s === null || n === null || t - o.time > on.double ? null : Math.hypot(s - o.x, n - o.y) <= on.near ? o : null;
  }
  click(t, s, n, o) {
    const i = this.now(), r = this.nearRecent(i, n, o);
    if (r?.kind === "entered") return;
    const a = this.viewer.begin();
    if (t === "back" || r?.kind === "empty" && t === null && !s && this.viewer.canGoBack()) {
      this.viewer.goBack(), this.viewer.finish(a, "open");
      return;
    }
    if (t !== null) {
      if (!s && this.viewer.isOpenable(t)) {
        this.viewer.clickObject(t, !1), this.viewer.openInView(t), this.viewer.finish(a, "open"), n !== null && o !== null && (this.recent = { time: i, x: n, y: o, kind: "entered" });
        return;
      }
      this.viewer.clickObject(t, s), this.viewer.finish(a, "select");
      return;
    }
    if (s) {
      this.viewer.finish(a, "select");
      return;
    }
    const l = this.viewer.canGoBack();
    this.viewer.clear(), this.viewer.finish(a, "select"), l && n !== null && o !== null && (this.recent = { time: i, x: n, y: o, kind: "empty" });
  }
  wheel(t) {
    t.preventDefault();
    const s = this.local(t), n = t.deltaMode === 1 ? on.lineHeight : t.deltaMode === 2 ? 400 : 1, o = t.deltaY * n;
    if (o === 0) return;
    const i = this.now();
    i - this.lastWheel > on.wheelGap && (this.recent = null, this.viewer.finish(this.viewer.begin(), "zoom")), this.lastWheel = i, this.viewer.zoomAt(s.x, s.y, Math.exp(-o * (t.ctrlKey ? on.pinchRate : on.wheelRate)));
  }
  key(t) {
    if (!(t.altKey || t.ctrlKey || t.metaKey))
      switch (t.key) {
        case "Tab":
          this.viewer.tab(t.shiftKey) && t.preventDefault();
          return;
        case "Enter":
        case " ": {
          const s = this.viewer.focused();
          if (s === null || (t.preventDefault(), t.repeat)) return;
          this.click(s, t.shiftKey, null, null);
          return;
        }
        case "Escape": {
          this.recent = null, this.press = null, this.viewer.showMarquee(null);
          const s = this.viewer.begin();
          this.viewer.clear(), this.viewer.finish(s, "select"), t.preventDefault();
          return;
        }
        case "Backspace": {
          if (!this.viewer.canGoBack()) return;
          t.preventDefault(), this.recent = null;
          const s = this.viewer.begin();
          this.viewer.goBack(), this.viewer.finish(s, "open");
          return;
        }
        default:
          return;
      }
  }
  focused(t) {
    let s = !1;
    try {
      s = this.root.matches(":focus-visible");
    } catch {
      s = !1;
    }
    if (!s || this.mouseDown) return;
    const n = t.relatedTarget, o = n instanceof Node && (this.root.compareDocumentPosition(n) & 4) !== 0;
    this.viewer.focusEdge(o);
  }
  destroy() {
    for (const t of this.cleanups.splice(0)) t();
    this.root.removeAttribute("tabindex");
  }
}
function _T(e, t) {
  return t === null ? [] : [...e.drill?.holders(t) ?? [], t];
}
function mr(e, t, s, n) {
  const o = t.drill, i = n !== void 0 && o ? n : o?.open(s.step) ?? null, r = n !== void 0 && o ? o.drawn(s.step, n) : t.state(s.step).drawn;
  return { scene: e, source: t, ...s, drawn: r, openPath: _T(t, i), picture: t.picture?.() ?? e.template };
}
function zg(e, t) {
  const s = e.items.find((n) => n.id === t);
  return s ? { id: t, label: s.label, type: s.type, text: e.text, payload: e } : null;
}
function Gu(e, t) {
  if (!e.drawn.has(t)) return null;
  const s = Ig(e, [t]);
  return s ? zg(s, t) : null;
}
function il(e, t, s) {
  const n = e.drill;
  if (!n) return;
  const o = n.holders(s), i = o[o.length - 1] ?? null;
  return n.drawn(t, i).has(s) ? i : void 0;
}
function TT(e, t, s, n) {
  const o = mr(e, t, s);
  if (o.drawn.has(n)) return Gu(o, n);
  const i = il(t, s.step, n);
  return i === void 0 ? null : Gu(mr(e, t, s, i), n);
}
function Rg(e, t) {
  for (let s = t; s >= 0; s--) {
    const n = e.steps[s]?.part;
    if (n !== void 0) return n;
  }
  return null;
}
function Cg(e, t) {
  const s = new Set(e), n = t.filter((o) => s.has(o));
  for (const o of s) n.includes(o) || n.push(o);
  return n;
}
function zT(e, t, s) {
  if (t.length === 0) return null;
  const n = new Set(e), o = t.filter((i) => !n.has(i));
  return Cg(o.length > 0 ? o : t, s)[0] ?? null;
}
function RT(e, t) {
  if (e.length !== t.length) return !1;
  const s = new Set(e);
  return t.every((n) => s.has(n));
}
function Ag(e, t) {
  const s = e.source;
  return { step: e.step, state: s.state(e.step, t), drawn: e.drawn, openPath: e.openPath, label: (n) => s.label(n, s.state(e.step, n)) };
}
function CT(e, t) {
  const s = Ag(e, t), n = e.source.facts(t, s), o = s.state.objects.get(t);
  if (!n || !o) return;
  const i = { id: t, type: n.type };
  n.kind !== void 0 && (i.kind = n.kind), i.label = s.label(t), o.sublabel !== null && (i.sublabel = o.sublabel), n.note !== void 0 && (i.note = n.note), n.ref && n.ref.length > 0 && (i.ref = n.ref.map((r) => ({ ...r }))), n.data && Object.keys(n.data).length > 0 && (i.data = { ...n.data });
  for (const [r, a] of Object.entries(n.extra ?? {})) i[r] = a;
  return i.state = {
    status: o.status,
    badge: o.badge,
    mark: n.mark !== void 0 ? n.mark : o.mark,
    emphasis: s.state.emphasis.get(t) ?? "normal",
    packets: (n.packets ?? []).map((r) => ({ ...r })),
    callouts: s.state.callouts.filter((r) => r.at === t).map((r) => r.text)
  }, i.relations = n.relations.map((r) => ({ ...r })), { item: i, facts: n };
}
function Ig(e, t) {
  if (t.length === 0) return null;
  const s = Cg(t, e.source.order(e.drawn)).flatMap((i) => {
    const r = CT(e, i);
    return r ? [r] : [];
  });
  if (s.length === 0) return null;
  const n = e.step >= 0 ? e.scene.steps[e.step] : void 0, o = {
    sceneId: e.scene.id ?? null,
    sceneTitle: e.scene.title,
    template: e.scene.template,
    index: e.index,
    step: e.step,
    stepCount: e.scene.steps.length,
    part: e.step >= 0 ? Rg(e.scene, e.step) : null,
    stepTitle: n?.title ?? null,
    say: n?.say ?? null,
    openPath: [...e.openPath],
    items: s.map((i) => i.item),
    text: ""
  };
  return o.text = GT(o, s.map((i) => i.facts), e), o;
}
const AT = {
  "sends-to": "Sends to",
  "receives-from": "Receives from",
  from: "From",
  to: "To",
  inside: "Inside",
  contains: "Contains",
  after: "After",
  before: "Before",
  "row-of": "Row of",
  "column-of": "Column of",
  "cell-of": "Cell of",
  "has-risk": "Risks"
};
function IT(e) {
  const t = AT[e];
  if (t) return t;
  const s = e.replace(/-/g, " ");
  return `${s[0]?.toUpperCase() ?? ""}${s.slice(1)}`;
}
function Pn(e) {
  return /[.!?…]["”')]?$/.test(e) ? e : `${e}.`;
}
function PT(e) {
  return e === null ? "null" : typeof e == "number" ? Xs(e) : String(e);
}
function LT(e) {
  const t = e.line !== void 0 ? `${e.file}:${String(e.line)}` : e.file;
  return e.symbol !== void 0 ? `${t} (${e.symbol})` : t;
}
function jT(e) {
  return e.label !== null ? `packet ${T(e.label)} (${e.tone})` : `packet (${e.tone})`;
}
function NT(e, t) {
  const s = [`${t.noun} ${T(e.label)} (id ${e.id})`];
  return e.sublabel !== void 0 && s.push(T(e.sublabel)), s.push(...t.where ?? []), s.join(", ");
}
function WT(e) {
  const t = [], s = e.state;
  return s.status !== "idle" && t.push(`Status: ${s.status}.`), s.badge !== null && t.push(`Badge: ${T(s.badge)}.`), s.mark !== null && t.push(`Marked as ${s.mark}.`), s.emphasis === "focused" && t.push("In focus."), s.emphasis === "dimmed" && t.push("Dimmed, out of focus."), t;
}
function ZT(e, t, s) {
  const n = [[`${String(s)}. ${Pn(NT(e, t))}`, ...(t.lead ?? []).map(Pn), ...WT(e), ...(t.inline ?? []).map(Pn)].join(" ")], o = (a) => n.push(`   ${a}`);
  e.note !== void 0 && o(`Note: ${Pn(e.note)}`), e.ref && o(`Code: ${e.ref.map(LT).join("; ")}.`), e.data && o(`Facts: ${Object.entries(e.data).map(([a, l]) => `${a} = ${PT(l)}`).join("; ")}.`);
  for (const a of t.sentences ?? []) o(Pn(a));
  const i = new Set(t.told ?? []), r = /* @__PURE__ */ new Map();
  for (const a of e.relations) {
    if (i.has(a.role)) continue;
    const l = a.viaLabel ? `${a.label} (${a.viaLabel})` : a.label;
    r.set(a.role, [...r.get(a.role) ?? [], l]);
  }
  for (const [a, l] of r) o(`${IT(a)}: ${l.join(", ")}.`);
  e.state.packets.length > 0 && o(`Moving here now: ${e.state.packets.map(jT).join(", ")}.`);
  for (const a of e.state.callouts) o(`Callout: ${T(a)}.`);
  for (const a of t.after ?? []) o(Pn(a));
  return n;
}
function GT(e, t, s) {
  const n = (a) => s.source.label(a, s.source.state(s.step, a)), o = [`in the picture ${T(e.sceneTitle)} (${s.picture})`];
  s.sceneCount > 1 && o.push(`scene ${String(s.sceneNumber)} of ${String(s.sceneCount)}`), e.step < 0 ? o.push("before the first step") : (o.push(`at step ${String(e.step + 1)} of ${String(e.stepCount)}`), e.part !== null && o.push(`chapter ${T(e.part)}`));
  const i = [`The viewer selected ${hn(e.items.length, "object")} ${o.join(", ")}.`], r = s.source.lead?.(s.step) ?? null;
  return r !== null && i.push(r), e.openPath.length > 0 && i.push(`The picture is opened to show what is inside ${e.openPath.map((a) => T(n(a))).join(" › ")}.`), e.stepTitle !== null && i.push(`Title at this step: ${T(e.stepTitle)}.`), e.items.forEach((a, l) => {
    const c = t[l];
    c && i.push(...ZT(a, c, l + 1));
  }), e.say !== null && i.push(`Narration at this step: ${T(e.say)}`), i.join(`
`);
}
function DT(e) {
  return e === null ? "null" : JSON.stringify(e);
}
function FT(e, t, s) {
  const n = [`in the picture ${T(e.scene.title)} (${e.picture})`];
  if (e.sceneCount > 1 && n.push(`scene ${String(e.sceneNumber)} of ${String(e.sceneCount)}`), e.step < 0) n.push("before the first step");
  else {
    n.push(`at step ${String(e.step + 1)} of ${String(e.scene.steps.length)}`);
    const r = Rg(e.scene, e.step);
    r !== null && n.push(`chapter ${T(r)}`);
  }
  return `${`The viewer is looking inside ${t.map((r) => T(r.label)).join(" › ")} ${n.join(", ")}.`} ${s ? "The viewer opened it." : "The show opened it at this step."}`;
}
function HT(e, t, s, n) {
  const o = t?.drill;
  if (!t || !o) return null;
  const i = mr(e, t, s, n);
  if (i.openPath.length === 0) return null;
  const r = i.openPath.map((l) => ({ id: l, label: t.label(l, t.state(i.step, l)) })), a = n !== void 0 && n !== o.open(i.step);
  return { sceneId: e.id ?? null, step: i.step, openPath: r, byViewer: a, text: FT(i, r, a) };
}
function Du(e) {
  return e === null ? "null" : JSON.stringify(e);
}
const So = 400, BT = 800, Fu = 400, UT = 0.5, Hu = 80;
function VT(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function XT(e, t, s, n) {
  const o = Bn(e, t);
  return { x: (s - o.x) / o.scale, y: (n - o.y) / o.scale };
}
function YT(e, t) {
  let s = 1 / 0;
  for (let n = 1; n < t.length; n++) {
    const o = t[n - 1], i = t[n], r = i.x - o.x, a = i.y - o.y, l = r * r + a * a, c = l > 0 ? Math.max(0, Math.min(1, ((e.x - o.x) * r + (e.y - o.y) * a) / l)) : 0;
    s = Math.min(s, Math.hypot(e.x - (o.x + r * c), e.y - (o.y + a * c)));
  }
  return s;
}
function Bu(e, t) {
  return e.x >= t.x && e.x <= t.x + t.width && e.y >= t.y && e.y <= t.y + t.height;
}
function qT(e, t) {
  return t.x >= e.x && t.y >= e.y && t.x + t.width <= e.x + e.width && t.y + t.height <= e.y + e.height;
}
class KT {
  constructor(t, s, n, o, i, r, a, l, c, h, u = "rv") {
    this.program = t, this.step = s, this.now = n, this.motion = o, this.hooks = i, this.interactive = r, this.doc = a, this.signParent = l, this.idPrefix = u, this.marquee = new OT(a, c), this.noteTip = new Zu(a, c, h, "note"), this.pointTip = new Zu(a, c, h, "point"), this.placed = Du(this.openPlace());
  }
  program;
  step;
  now;
  motion;
  hooks;
  interactive;
  doc;
  signParent;
  idPrefix;
  selection = [];
  emitted = "null";
  placed = "null";
  pathMoved = !1;
  hover = null;
  backHot = !1;
  focus = null;
  focusShown = !1;
  pointing = null;
  pointOpened = null;
  open = void 0;
  openMove = null;
  move = null;
  last = null;
  signs = null;
  signsView = null;
  marquee;
  noteTip;
  pointTip;
  marqueeRect = null;
  pointPlace = null;
  notePlace = null;
  onSelect = null;
  where() {
    const t = this.step();
    return { entry: this.program.sceneOf(t), local: t >= 0 ? this.program.at(t).step : -1 };
  }
  source() {
    return this.where().entry.engine.selection;
  }
  scope(t = this.open) {
    const { entry: s, local: n } = this.where(), o = s.engine.selection;
    return o ? mr(s.scene, o, { index: this.step(), step: n, sceneNumber: s.index + 1, sceneCount: this.program.scenes.length }, t) : null;
  }
  drawnIds() {
    return this.scope()?.drawn ?? /* @__PURE__ */ new Set();
  }
  tabOrder() {
    const t = this.scope();
    return t ? t.source.order(t.drawn) : [];
  }
  effectiveOpen() {
    const t = this.source()?.drill;
    return t ? this.open !== void 0 ? this.open : t.open(this.where().local) : null;
  }
  payload() {
    const t = this.scope();
    return t ? Ig(t, this.selection) : null;
  }
  selected() {
    return this.selection;
  }
  openPlace() {
    const { entry: t, local: s } = this.where(), n = this.pointOpened ? this.pointOpened.before : this.open;
    return HT(t.scene, t.engine.selection, { index: this.step(), step: s, sceneNumber: t.index + 1, sceneCount: this.program.scenes.length }, n);
  }
  sync() {
    const t = this.payload(), s = DT(t);
    s !== this.emitted && (this.emitted = s, this.hooks.emitSelect(t));
    const n = this.openPlace(), o = Du(n);
    o !== this.placed && (this.placed = o, this.hooks.emitPlace(n));
  }
  openKey() {
    return JSON.stringify(this.scope()?.openPath ?? []);
  }
  prune() {
    this.last && (this.last.shapes = null);
    const t = this.drawnIds();
    this.selection = this.selection.filter((s) => t.has(s)), this.hover && !t.has(this.hover.id) && (this.hover = null), this.focus !== null && !t.has(this.focus) && (this.focus = null);
  }
  known(t) {
    if (typeof t != "string") return !1;
    const s = this.scope();
    return s !== null && s.source.state(s.step, t).objects.has(t);
  }
  resolve(t, s) {
    const n = { applied: [], skipped: [] };
    for (const o of t)
      this.known(o) ? s.has(o) ? n.applied.includes(o) || n.applied.push(o) : n.skipped.push({ id: o, reason: "hidden" }) : n.skipped.push({ id: String(o), reason: "unknown" });
    return n;
  }
  discard() {
    this.pathMoved = !1, this.pointing = null, this.pointOpened = null, this.open = void 0, this.openMove = null, this.move = null, this.marqueeRect = null;
  }
  endHover() {
    this.hover && (this.hover = null, this.hooks.invalidate());
  }
  hovered() {
    return this.hover?.id ?? null;
  }
  afterStep(t) {
    this.endHover(), t && (this.selection = [], this.focus = null), this.prune(), this.sync();
  }
  relayout() {
    this.move?.to.kind === "view" && (this.move = null), this.pointPlace = null, this.notePlace = null, this.last && (this.last.shapes = null);
  }
  returnToStep() {
    if (this.pointing = null, this.pointOpened = null, this.open !== void 0) {
      const t = this.effectiveOpen();
      this.open = void 0, this.beginOpening(t, this.effectiveOpen(), So), this.prune(), this.sync();
    }
    this.move && this.moveCamera({ kind: "step" }), this.hooks.invalidate();
  }
  progress(t) {
    return this.motion() === "reduced" ? 1 : t.start === null ? t.offset : Math.min(1, t.offset + (this.now() - t.start) / t.duration);
  }
  beginOpening(t, s, n = BT) {
    const o = this.openMove, i = o && t !== s && o.from === s ? Math.max(0, 1 - this.progress(o)) : 0;
    return this.openMove = { from: t, start: null, offset: i, duration: n }, this.endHover(), (1 - i) * n;
  }
  setOpen(t, s) {
    const n = this.effectiveOpen();
    this.open = t;
    const o = n !== t ? this.beginOpening(n, t) : So;
    this.prune(), this.sync(), this.moveCamera(s, o);
  }
  moveCamera(t, s = So) {
    const n = this.last?.camera ?? null;
    if (!n) {
      this.move = t.kind === "step" ? null : { from: { cx: 0, cy: 0, zoom: 1 }, to: t, start: null, duration: 0 }, this.hooks.invalidate();
      return;
    }
    this.move = { from: n, to: t, start: null, duration: this.motion() === "reduced" ? 0 : s }, this.hooks.invalidate();
  }
  steering() {
    return this.move !== null;
  }
  opening() {
    if (!this.source()?.drill || this.open === void 0 && !this.openMove) return null;
    const t = this.effectiveOpen();
    let s = 1, n = t;
    return this.openMove && (this.openMove.start === null && (this.openMove.start = this.now()), s = this.progress(this.openMove), n = this.openMove.from, s >= 1 && (this.openMove = null)), { from: n, to: t, p: s };
  }
  frame(t, s, n, o, i) {
    const r = this.opening(), a = t.engine.selection?.drill;
    return r && a ? a.frame(s, n, o, i, r) : t.engine.frame(s, n, o, i);
  }
  camera(t, s, n, o) {
    const i = this.move;
    if (!i) return t;
    i.start === null && (i.start = this.now());
    const r = i.to.kind === "view" ? i.to.view : i.to.kind === "region" ? Hn(s.bounds(i.to.region, n), o) : t, a = i.duration > 0 ? Math.min(1, (this.now() - i.start) / i.duration) : 1;
    return a >= 1 ? (i.to.kind === "step" ? this.move = null : (i.from = r, i.duration = 0), r) : Tg(i.from, r, Ae(a), o);
  }
  busy() {
    const t = this.now();
    return this.openMove || this.move && this.move.duration > 0 ? !0 : this.hover !== null && t - this.hover.since < Fu + 20;
  }
  shapes() {
    const t = this.last;
    if (!t) return [];
    if (!t.shapes) {
      const s = this.drawnIds();
      t.shapes = (t.view.shapes?.(t.at) ?? []).filter((n) => s.has(n.id));
    }
    return t.shapes;
  }
  toScreen() {
    const t = this.last;
    return t ? (s) => cn(t.camera, t.viewport, s.x, s.y) : null;
  }
  spotOf(t) {
    const s = this.toScreen();
    if (!s) return null;
    const n = (o) => {
      const i = this.hit(o.x, o.y);
      return i?.kind === "object" && i.id === t;
    };
    for (const o of this.shapes()) {
      if (o.id !== t) continue;
      if (o.form === "line") {
        const a = o.points.map(s), l = a[Math.floor(a.length / 2)];
        if (l && n(l)) return l;
        continue;
      }
      const i = Es(o.rect, s), r = { x: i.x + i.width / 2, y: i.y + i.height / 2 };
      if (n(r)) return r;
      for (let a = i.y + 2; a < i.y + i.height; a += 4) for (let l = i.x + 2; l < i.x + i.width; l += 4) if (n({ x: l, y: a })) return { x: l, y: a };
    }
    return null;
  }
  backSpot() {
    return this.backCentre();
  }
  backCentre() {
    const t = this.last, s = this.toScreen();
    if (!this.interactive || !t || !s || !t.view.back) return null;
    const n = t.view.back(t.at);
    return n ? Wu.backCentre(s(n)) : null;
  }
  hit(t, s) {
    const n = this.backCentre();
    if (n && Math.hypot(t - n.x, s - n.y) <= Pt.hit.back) return { kind: "back" };
    const o = this.toScreen();
    if (!o) return null;
    const i = { x: t, y: s }, r = this.shapes();
    for (let a = r.length - 1; a >= 0; a--) {
      const l = r[a];
      if (l.form === "line") {
        if (YT(i, l.points.map(o)) <= Pt.hit.line || l.areas.some((u) => Bu(i, Es(u, o)))) return { kind: "object", id: l.id };
        continue;
      }
      const c = Es(l.rect, o), h = l.form === "body" ? Pt.hit.body : 0;
      if (Bu(i, { x: c.x - h, y: c.y - h, width: c.width + 2 * h, height: c.height + 2 * h })) return { kind: "object", id: l.id };
    }
    return null;
  }
  enclosed(t) {
    const s = this.toScreen();
    if (!s) return [];
    const n = /* @__PURE__ */ new Map();
    for (const r of this.shapes()) n.set(r.id, (n.get(r.id) ?? !0) && qT(t, Lu(r, s)));
    const o = [...n].filter(([, r]) => r).map(([r]) => r);
    return this.tabOrder().filter((r) => o.includes(r));
  }
  isOpenable(t) {
    return this.source()?.drill?.openable(t) ? !(this.scope()?.openPath ?? []).includes(t) : !1;
  }
  canGoBack() {
    return this.effectiveOpen() !== null;
  }
  begin() {
    return this.pathMoved = !1, [...this.selection];
  }
  finish(t, s) {
    this.hooks.emitInteract(s);
    const n = this.pathMoved;
    this.pathMoved = !1;
    const o = this.selection;
    if (RT(t, o) && !n || o.length === 0 || !this.onSelect) return;
    const i = this.payload(), r = zT(t, o, this.tabOrder()), a = i && r !== null ? zg(i, r) : null;
    if (a)
      try {
        this.onSelect(a);
      } catch (l) {
        this.hooks.emitError(l instanceof Error ? l : new Error(String(l)));
      }
  }
  clickObject(t, s) {
    s ? this.selection.includes(t) ? this.selection = this.selection.filter((n) => n !== t) : this.selection = [...this.selection, t] : this.selection = [t], this.sync(), this.hooks.invalidate();
  }
  addAll(t) {
    this.selection = [...this.selection, ...t.filter((s) => !this.selection.includes(s))], this.sync(), this.hooks.invalidate();
  }
  clear() {
    this.selection = [], this.sync(), this.hooks.invalidate();
  }
  openInView(t) {
    const s = this.openKey();
    this.pointOpened = null, this.setOpen(t, { kind: "region", region: { kind: "open", id: t } }), this.openKey() !== s && (this.pathMoved = !0);
  }
  goBack() {
    const t = this.effectiveOpen(), s = this.source()?.drill;
    if (t === null || !s) return !1;
    const n = s.holders(t), o = n[n.length - 1] ?? null, i = this.openKey();
    return this.pointOpened = null, this.setOpen(o, o !== null ? { kind: "region", region: { kind: "open", id: o } } : { kind: "step" }), this.openKey() !== i && (this.pathMoved = !0), !0;
  }
  hoverAt(t) {
    const s = t?.kind === "object" ? t.id : null, n = t?.kind === "back";
    n !== this.backHot && (this.backHot = n, this.hooks.invalidate()), (this.hover?.id ?? null) !== s && (this.hover = s === null ? null : { id: s, since: this.now() }, this.hooks.invalidate());
  }
  tab(t) {
    const s = this.tabOrder(), n = this.focus === null ? -1 : s.indexOf(this.focus), o = t ? n < 0 ? s.length - 1 : n - 1 : n + 1;
    return this.hooks.invalidate(), o < 0 || o >= s.length ? (this.focus = null, !1) : (this.focus = s[o] ?? null, this.focusShown = !0, !0);
  }
  focusEdge(t) {
    const s = this.tabOrder();
    this.focus = (t ? s[s.length - 1] : s[0]) ?? null, this.focusShown = !0, this.hooks.invalidate();
  }
  focused() {
    return this.focus;
  }
  blur() {
    this.focus = null, this.focusShown = !1, this.hooks.invalidate();
  }
  showMarquee(t) {
    this.marqueeRect = t, this.hooks.invalidate();
  }
  current() {
    return this.last?.camera ?? null;
  }
  limits() {
    const t = this.last;
    if (!t) return null;
    const s = t.view.bounds({ kind: "all" }, t.at);
    return { min: Hn(s, t.viewport).zoom * UT, max: ht.maxScale / Math.max(1e-6, s.scale), rect: s.rect, viewport: t.viewport };
  }
  place(t) {
    if (!Number.isFinite(t.cx) || !Number.isFinite(t.cy) || !Number.isFinite(t.zoom) || t.zoom <= 0) return;
    const s = this.limits();
    let n = t;
    if (s) {
      const o = Math.max(s.min, Math.min(s.max, t.zoom)), i = s.rect, r = Math.max(0, s.viewport.width / 2 - Hu) / o, a = Math.max(0, (s.viewport.height - s.viewport.top) / 2 - Hu) / o, l = (c, h, u) => Math.max(h, Math.min(u, c));
      n = { zoom: o, cx: l(t.cx, i.x - r, i.x + i.width + r), cy: l(t.cy, i.y - a, i.y + i.height + a) };
    }
    this.move = { from: n, to: { kind: "view", view: n }, start: this.now(), duration: 0 }, this.hooks.invalidate();
  }
  panBy(t, s) {
    const n = this.current();
    n && this.place({ cx: n.cx - t / n.zoom, cy: n.cy - s / n.zoom, zoom: n.zoom });
  }
  zoomAt(t, s, n) {
    const o = this.current(), i = this.last;
    if (!o || !i) return;
    const r = this.limits(), a = r ? Math.max(r.min, Math.min(r.max, o.zoom * n)) : o.zoom * n, l = XT(o, i.viewport, t, s), c = VT(i.viewport);
    this.place({ cx: l.x - (t - c.x) / a, cy: l.y - (s - c.y) / a, zoom: a });
  }
  select(t) {
    const s = this.resolve(t, this.drawnIds());
    return this.selection = s.applied, this.sync(), this.hooks.invalidate(), s;
  }
  point(t, s) {
    const n = this.source()?.drill;
    let o = this.drawnIds();
    if (n) {
      const r = this.where().local, a = this.scope()?.openPath ?? [];
      for (const l of t) {
        if (!this.known(l) || o.has(l)) continue;
        const c = il(this.source(), r, l);
        if (c == null || !a.every((u) => n.holders(l).includes(u))) continue;
        this.pointOpened || (this.pointOpened = { before: this.open });
        const h = this.pointOpened;
        this.setOpen(c, { kind: "step" }), this.pointOpened = h, o = this.drawnIds();
        break;
      }
    }
    const i = this.resolve(t, o);
    return this.pointPlace = null, this.pointing = i.applied.length > 0 ? { ids: i.applied, text: typeof s.text == "string" && s.text !== "" ? s.text : null } : null, s.zoom === !0 && i.applied.length > 0 && this.moveCamera({ kind: "region", region: { kind: "ids", ids: i.applied } }), this.hooks.invalidate(), i;
  }
  openFromCode(t) {
    if (t === null) {
      const o = this.open !== void 0 || this.pointOpened !== null || this.pointing !== null, i = this.effectiveOpen();
      this.pointing = null, this.pointOpened = null, this.pointPlace = null, this.open = void 0;
      const r = i !== this.effectiveOpen() ? this.beginOpening(i, this.effectiveOpen()) : So;
      return this.prune(), this.sync(), (o || this.move) && this.moveCamera({ kind: "step" }, r), { applied: [], skipped: [] };
    }
    if (!this.known(t)) return { applied: [], skipped: [{ id: String(t), reason: "unknown" }] };
    const s = this.source(), n = s?.drill;
    return !s || !n?.openable(t) ? { applied: [], skipped: [{ id: t, reason: "no-inside" }] } : il(s, this.where().local, t) === void 0 ? { applied: [], skipped: [{ id: t, reason: "hidden" }] } : (this.pointing = null, this.pointOpened = null, this.pointPlace = null, this.selection = [t], this.setOpen(t, { kind: "region", region: { kind: "open", id: t } }), { applied: [t], skipped: [] });
  }
  clearPoint() {
    if (!this.pointing && !this.pointOpened) return;
    this.pointing = null;
    const t = this.pointOpened;
    this.pointOpened = null;
    let s = So;
    if (t) {
      const n = this.effectiveOpen();
      this.open = t.before, n !== this.effectiveOpen() && (s = this.beginOpening(n, this.effectiveOpen())), this.prune(), this.sync();
    }
    this.moveCamera({ kind: "step" }, s);
  }
  fit(t) {
    if (t === void 0)
      return this.move && this.moveCamera({ kind: "step" }), { applied: [], skipped: [] };
    const s = this.resolve(t, this.drawnIds());
    return s.applied.length > 0 && this.moveCamera({ kind: "region", region: { kind: "ids", ids: s.applied } }), s;
  }
  noteOf(t) {
    const s = this.scope();
    if (!s) return null;
    const n = Ag(s, t), o = s.source.facts(t, n);
    return o?.note !== void 0 ? { title: n.label(t), text: o.note } : null;
  }
  draw(t, s, n, o, i) {
    this.last = { view: t, at: s, camera: n, viewport: o, shapes: null }, this.signsView !== t && (this.signs?.root.remove(), this.signs = new Wu(this.doc, this.signParent, `${this.idPrefix}s-sign`), this.signsView = t);
    const r = (N) => cn(n, o, N.x, N.y), a = /* @__PURE__ */ new Set([...this.selection, ...this.pointing?.ids ?? []]);
    this.hover && a.add(this.hover.id);
    const l = this.focusShown ? this.focus : null;
    l !== null && a.add(l);
    const c = /* @__PURE__ */ new Map();
    if (a.size > 0)
      for (const N of this.shapes()) a.has(N.id) && c.set(N.id, [...c.get(N.id) ?? [], N]);
    const h = s.frame?.objects, u = [...c].map(([N, at]) => ({
      shapes: at,
      selected: this.selection.includes(N),
      hovered: this.hover?.id === N,
      focused: l === N,
      pointed: this.pointing?.ids.includes(N) === !0,
      opacity: h?.get(N)?.visible ?? 1
    }));
    this.signs?.draw(u, r, u.length > 0 ? t.covers?.() ?? [] : []), this.signs?.drawBack(this.backCentre(), this.backHot), this.marquee.draw(this.marqueeRect);
    const d = { x: 8, y: 8, width: o.width - 16, height: o.height - 16 }, f = (N) => {
      const at = c.get(N);
      if (!at || at.length === 0) return null;
      const V = at.map((Q) => Lu(Q, r)), q = Math.min(...V.map((Q) => Q.x)), it = Math.min(...V.map((Q) => Q.y));
      return { x: q, y: it, width: Math.max(...V.map((Q) => Q.x + Q.width)) - q, height: Math.max(...V.map((Q) => Q.y + Q.height)) - it };
    }, p = this.hover, g = p && this.now() - p.since >= Fu ? this.noteOf(p.id) : null, b = p && g ? f(p.id) : null;
    if (!p || !g || !b)
      this.notePlace = null, this.noteTip.draw(null, null, null);
    else {
      const N = this.noteTip.measureText(g.title, g.text), at = [p.id, g.title, g.text, o.width, o.height, s.step, Math.round(n.cx), Math.round(n.cy), Math.round(n.zoom * 200)].join("|");
      (!this.notePlace || this.notePlace.key !== at && i) && (this.notePlace = { key: at, place: this.hooks.placeNote(`${g.title}
${g.text}`, b, t, s, n, o, N) });
      const V = this.notePlace.place, q = b.x + b.width / 2, it = b.y + b.height / 2, Q = Math.max(d.x, Math.min(d.x + d.width - N.width, q + V.dx)), lt = Math.max(d.y, Math.min(d.y + d.height - N.height, it + V.dy));
      this.noteTip.draw(g.title, g.text, { x: Q, y: lt });
    }
    const m = this.pointing?.ids[0], x = this.pointing?.text ?? null, M = m !== void 0 && x !== null ? f(m) : null;
    if (!M || x === null || m === void 0) {
      this.pointPlace = null, this.pointTip.draw(null, null, null);
      return;
    }
    const w = [m, x, o.width, o.height, s.step, Math.round(n.cx), Math.round(n.cy), Math.round(n.zoom * 200)].join("|");
    (!this.pointPlace || this.pointPlace.key !== w && i) && (this.pointPlace = { key: w, place: this.hooks.placeNote(x, M, t, s, n, o) });
    const v = this.pointPlace.place, k = M.x + M.width / 2, E = M.y + M.height / 2, S = k + v.dx, z = E + v.dy, O = Math.max(S, Math.min(k, S + v.width)), R = Math.max(z, Math.min(E, z + v.height)), P = Math.max(M.x, Math.min(O, M.x + M.width)), W = Math.max(M.y, Math.min(R, M.y + M.height));
    this.pointTip.draw(null, x, { x: S, y: z }, [O, R, P, W]);
  }
  destroy() {
    this.signs?.root.remove(), this.signs = null, this.onSelect = null;
  }
}
function Pg(e) {
  const t = e.defaultView;
  return {
    now: () => t?.performance ? t.performance.now() : Date.now(),
    requestFrame: (s) => t ? t.requestAnimationFrame(s) : setTimeout(() => s(Date.now()), 16),
    cancelFrame: (s) => {
      t ? t.cancelAnimationFrame(s) : clearTimeout(s);
    },
    measure: jx(e),
    observeSize: (s, n) => {
      const o = () => {
        const r = s.getBoundingClientRect();
        n(r.width, r.height);
      }, i = t?.ResizeObserver;
      if (i) {
        const r = new i((a) => {
          const l = a[a.length - 1];
          l && n(l.contentRect.width, l.contentRect.height);
        });
        return r.observe(s), o(), () => r.disconnect();
      }
      return o(), t?.addEventListener("resize", o), () => t?.removeEventListener("resize", o);
    },
    media: (s) => {
      const n = t?.matchMedia?.(s);
      return n ? {
        matches: () => n.matches,
        subscribe: (o) => (n.addEventListener("change", o), () => n.removeEventListener("change", o))
      } : null;
    }
  };
}
const JT = ["light", "dark", "auto"], QT = ["full", "reduced", "auto"], Uu = ["step", "error", "select", "place", "interact"], Vu = Ju([]);
let tz = 0;
const ez = 16 / 9;
class zr {
  constructor(t, s, n, o, i) {
    this.host = t, this.program = i ?? Og(n);
    const r = o.step ?? 0;
    if (!Number.isInteger(r) || r < -1 || r >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(r)}.`);
    this.themeSetting = Xu(o.theme ?? "auto"), this.motionSetting = Yu(o.motion ?? "auto"), this.current = r, this.ready = new Promise((d) => {
      this.resolveReady = d;
    });
    const a = s.ownerDocument;
    this.prefix = `rv${String(++tz)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const l = a.createElement("style");
    l.textContent = [gT(this.prefix), bT, ...[...si.values()].map((d) => d.css)].join(`
`), this.root.appendChild(l), this.svg = a.createElementNS(Vi, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.measure = Zx(a, t.measure, Wx(a, s)), this.root.appendChild(this.measure.element), this.stage = y(a, "g", { class: "rv-stage" }, this.svg), this.hud = new mT(a, this.svg, this.measure);
    const c = y(a, "g", { class: "rv-viewer" });
    this.hud.root.insertBefore(c, this.hud.root.firstChild);
    const h = y(a, "g", { class: "rv-viewer-hud" }, this.hud.root), u = o.interactive ?? !0;
    this.viewer = new KT(
      this.program,
      () => this.current,
      () => t.now(),
      () => this.motion,
      {
        placeNote: (d, f, p, g, b, m, x) => this.placeNote(d, f, p, g, b, m, x),
        emitSelect: (d) => this.emit("select", d),
        emitPlace: (d) => this.emit("place", d),
        emitInteract: (d) => this.emit("interact", { kind: d }),
        emitError: (d) => this.emit("error", d),
        invalidate: () => this.invalidate()
      },
      u,
      a,
      c,
      h,
      this.measure,
      this.prefix
    ), this.input = u ? new ET(this.root, this.viewer, () => t.now()) : null, this.themeWatch = t.media("(prefers-color-scheme: dark)"), this.motionWatch = t.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion), s.appendChild(this.root), this.cleanups.push(t.observeSize(s, (d, f) => this.resize(d, f)));
    for (const d of this.program.scenes) this.createView(d);
    this.enterStep(r, !1);
  }
  host;
  ready;
  resolveReady = null;
  program;
  root;
  svg;
  measure;
  stage;
  hud;
  layerTransform = "";
  views = /* @__PURE__ */ new Map();
  prefix;
  listeners = /* @__PURE__ */ new Map();
  retimings = /* @__PURE__ */ new Map();
  cleanups = [];
  placements = /* @__PURE__ */ new Map();
  titleInsets = /* @__PURE__ */ new Map();
  current;
  t = 0;
  running = !0;
  rate = 1;
  runWithin = null;
  timeline = Vu;
  activeRetiming = /* @__PURE__ */ new Map();
  pending = null;
  width = 0;
  height = 0;
  frameHandle = 0;
  lastTime = null;
  destroyed = !1;
  themeSetting;
  motionSetting;
  motion = "full";
  stepsCache = null;
  drawn = !1;
  themeWatch;
  motionWatch;
  viewer;
  input;
  aspect() {
    return this.width > 0 && this.height > 0 ? this.width / this.height : ez;
  }
  createView(t) {
    const s = this.root.ownerDocument, n = this.views.get(t.index), o = t.engine.createView({ document: s, measure: this.measure, idPrefix: `${this.prefix}s${String(t.index)}`, aspect: this.aspect() });
    C(o.element, "visibility", "hidden"), n ? (n.view.element.replaceWith(o.element), n.view.destroy()) : this.stage.appendChild(o.element), this.views.set(t.index, { view: o, scene: t, snapshot: null }), this.placements.clear();
  }
  guard() {
    if (this.destroyed) throw new Error("This visual was destroyed.");
  }
  get step() {
    return this.current;
  }
  get paused() {
    return !this.running;
  }
  get steps() {
    return this.stepsCache || (this.stepsCache = this.program.flat.map((t) => this.program.stepInfo(t.index, this.retimings.get(t.index)))), this.stepsCache;
  }
  resolveMotion() {
    return this.motionSetting === "auto" ? this.motionWatch?.matches() ? "reduced" : "full" : this.motionSetting;
  }
  applyTheme() {
    const t = this.themeSetting === "auto" ? this.themeWatch?.matches() ? "dark" : "light" : this.themeSetting;
    this.root.setAttribute("data-theme", t), this.invalidate();
  }
  applyMotion() {
    const t = this.resolveMotion();
    if (t !== this.motion) {
      if (this.motion = t, this.root.setAttribute("data-motion", t), this.current >= 0) {
        const s = this.timeline.runEnd;
        this.timeline = this.program.timeline(this.current, this.activeRetiming, t), this.t >= s && (this.t = this.timeline.runEnd + (this.t - s));
      }
      this.invalidate();
    }
  }
  enterStep(t, s) {
    this.runWithin = null, this.current = t, this.activeRetiming = new Map(this.retimings.get(t) ?? []), this.timeline = t >= 0 ? this.program.timeline(t, this.activeRetiming, this.motion) : Vu, this.t = s ? 0 : this.timeline.runEnd, this.lastTime = null;
  }
  refreshRetiming() {
    const t = this.retimings.get(this.current) ?? /* @__PURE__ */ new Map();
    t.size === this.activeRetiming.size && [...t].every(([n, o]) => this.activeRetiming.get(n) === o) || this.current < 0 || (this.activeRetiming = new Map(t), this.timeline = this.program.timeline(this.current, this.activeRetiming, this.motion));
  }
  emit(t, s) {
    const n = this.listeners.get(t);
    if (!n || n.size === 0) {
      t === "error" && console.error(s);
      return;
    }
    for (const o of [...n])
      try {
        o(s);
      } catch (i) {
        t !== "error" ? this.emit("error", i instanceof Error ? i : new Error(String(i))) : console.error(i);
      }
  }
  settle(t) {
    const s = this.pending;
    this.pending = null, s?.resolve({ completed: t });
  }
  checkStep(t) {
    if (typeof t != "number" || !Number.isInteger(t) || t < -1 || t >= this.program.length)
      throw new RangeError(`Step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(t)}.`);
  }
  emitStep(t) {
    const s = this.program.sceneOf(t);
    this.emit("step", { index: t, sceneId: s.scene.id ?? null, step: t >= 0 ? this.program.at(t).step : -1 });
  }
  setStep(t, s = {}) {
    if (this.guard(), this.checkStep(t), t === this.current)
      return this.viewer.returnToStep(), Promise.resolve({ completed: !0 });
    const n = t >= 0 && (s.animate ?? t === this.current + 1), o = this.sceneChanges(t);
    this.settle(!1), this.viewer.discard(), this.enterStep(t, n), this.running = !0;
    const i = new Promise((r) => {
      this.pending = { resolve: r, kind: n ? "run" : "draw" };
    });
    return this.hasSize() || this.settle(!0), this.invalidate(), this.emitStep(t), this.viewer.afterStep(o), i;
  }
  sceneChanges(t) {
    return this.program.sceneOf(t).index !== this.program.sceneOf(this.current).index;
  }
  next() {
    return this.guard(), this.current + 1 >= this.program.length ? Promise.resolve({ completed: !0 }) : this.setStep(this.current + 1);
  }
  prev() {
    return this.guard(), this.current <= -1 ? Promise.resolve({ completed: !0 }) : this.setStep(this.current - 1, { animate: !1 });
  }
  seek(t, s) {
    if (this.guard(), this.checkStep(t), typeof s != "number" || !Number.isFinite(s) || s < 0) throw new RangeError(`The time must be a finite number of at least 0; got ${String(s)}.`);
    const n = t !== this.current, o = n && this.sceneChanges(t);
    this.runWithin = null, this.settle(!1), n && this.viewer.discard(), n ? this.enterStep(t, !0) : this.refreshRetiming(), this.t = t >= 0 ? s : 0, this.running = !1, this.lastTime = null, n && this.emitStep(t), n && this.viewer.afterStep(o), this.drawNow();
  }
  pause() {
    this.guard(), this.running = !1, this.lastTime = null, this.layerTransform && this.drawNow();
  }
  resume() {
    this.guard(), this.running = !0, this.lastTime = null, this.invalidate();
  }
  setRate(t) {
    if (this.guard(), typeof t != "number" || !Number.isFinite(t) || t < 0.1 || t > 10) throw new RangeError(`The rate must be a finite number from 0.1 to 10; got ${String(t)}.`);
    this.rate = t;
  }
  retime(t, s) {
    if (this.guard(), typeof t != "number" || !Number.isInteger(t) || t < 0 || t >= this.program.length) throw new RangeError(`Step must be an integer from 0 to ${String(this.program.length - 1)}; got ${String(t)}.`);
    if (typeof s != "object" || s === null) throw new RangeError("Times must be an object that maps action ids to starts.");
    const n = new Set(this.program.timeline(t).actions.map((i) => i.id));
    for (const [i, r] of Object.entries(s)) {
      if (!n.has(i)) throw new RangeError(`Step ${String(t)} has no action ${JSON.stringify(i)}.`);
      if (r !== null && (typeof r != "number" || !Number.isFinite(r) || r < 0)) throw new RangeError(`The start of ${JSON.stringify(i)} must be a finite number of at least 0, or null; got ${String(r)}.`);
    }
    const o = new Map(this.retimings.get(t) ?? []);
    for (const [i, r] of Object.entries(s))
      r === null ? o.delete(i) : o.set(i, r);
    o.size === 0 ? this.retimings.delete(t) : this.retimings.set(t, o), this.stepsCache = null;
  }
  setTheme(t) {
    this.guard(), this.themeSetting = Xu(t), this.applyTheme();
  }
  setMotion(t) {
    this.guard(), this.motionSetting = Yu(t), this.applyMotion();
  }
  select(t) {
    return this.guard(), this.viewer.select(ia(t));
  }
  clearSelection() {
    this.guard(), this.viewer.select([]);
  }
  getSelection() {
    return this.guard(), this.viewer.payload();
  }
  getPlace() {
    return this.guard(), this.viewer.openPlace();
  }
  open(t) {
    return this.guard(), this.viewer.openFromCode(t);
  }
  point(t, s = {}) {
    if (this.guard(), typeof s != "object" || s === null) throw new TypeError("The options of point must be an object: { text?: string, zoom?: boolean }.");
    return this.viewer.point(ia(t), s);
  }
  clearPoint() {
    this.guard(), this.viewer.clearPoint();
  }
  fit(t) {
    return this.guard(), this.viewer.fit(t === void 0 ? void 0 : ia(t));
  }
  setSelectHandler(t) {
    this.viewer.onSelect = t;
  }
  on(t, s) {
    if (this.guard(), !Uu.includes(t)) throw new RangeError(`Unknown event ${JSON.stringify(t)}. Events: ${Uu.join(", ")}.`);
    if (typeof s != "function") throw new TypeError("The handler must be a function.");
    let n = this.listeners.get(t);
    return n || (n = /* @__PURE__ */ new Set(), this.listeners.set(t, n)), n.add(s), () => {
      n.delete(s);
    };
  }
  destroy() {
    if (!this.destroyed) {
      this.destroyed = !0, this.frameHandle && this.host.cancelFrame(this.frameHandle), this.frameHandle = 0;
      for (const t of this.cleanups.splice(0)) t();
      this.input?.destroy(), this.viewer.destroy();
      for (const t of this.views.values()) t.view.destroy();
      this.views.clear(), this.root.remove(), this.settle(!1), this.listeners.clear(), this.resolveReady?.(), this.resolveReady = null;
    }
  }
  hasSize() {
    return this.width > 0 && this.height > 0;
  }
  resize(t, s) {
    if (this.destroyed) return;
    const n = this.hasSize(), o = Math.max(0, t), i = Math.max(0, s);
    if (!(n && o === this.width && i === this.height)) {
      if (this.width = o, this.height = i, this.svg.setAttribute("viewBox", `0 0 ${String(Math.max(1, this.width))} ${String(Math.max(1, this.height))}`), this.placements.clear(), this.titleInsets.clear(), n && !this.hasSize() && this.settle(!0), this.hasSize()) {
        let r = !1;
        for (const a of [...this.views.values()])
          a.view.fits(this.aspect()) || (this.createView(a.scene), r = !0);
        r && this.viewer.relayout();
      }
      !n && this.hasSize() && this.running && this.t < this.timeline.runEnd && (this.t = this.timeline.runEnd), this.invalidate();
    }
  }
  invalidate() {
    this.destroyed || this.frameHandle || !this.hasSize() || (this.frameHandle = this.host.requestFrame((t) => this.tick(t)));
  }
  tick(t) {
    if (this.frameHandle = 0, this.destroyed) return;
    this.running && this.lastTime !== null && this.advance(Math.max(0, t - this.lastTime)), this.lastTime = this.running ? t : null;
    const s = this.drawNow(), n = this.pending;
    n && (n.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), (this.running && (this.t < Math.max(this.timeline.runEnd, Bg(this.motion)) || s) || this.viewer.busy()) && this.invalidate();
  }
  advance(t) {
    let s = t;
    const n = this.timeline.runEnd;
    if (this.runWithin !== null && this.t < n) {
      const o = Math.max(this.rate, n / this.runWithin), i = (n - this.t) / o;
      if (s <= i) {
        this.t += s * o;
        return;
      }
      this.t = n, s -= i;
    }
    this.t += s * this.rate;
  }
  clock() {
    return this.t;
  }
  goTo(t, s, n) {
    const o = this.current;
    this.setStep(t, { animate: s }), this.current === t && t !== o && n !== null && (this.runWithin = n);
  }
  viewport(t) {
    let s = this.titleInsets.get(t.index);
    return s === void 0 && (s = en(t.scene.steps.flatMap((n) => n.title !== void 0 ? [n.title] : []), this.width, this.measure), this.titleInsets.set(t.index, Math.max(0, s))), { width: this.width, height: this.height, top: this.titleInsets.get(t.index) ?? 0, pad: Eg.pad };
  }
  drawNow() {
    if (!this.hasSize() || this.destroyed) return !1;
    try {
      const t = this.render();
      return this.drawn || (this.drawn = !0, this.resolveReady?.(), this.resolveReady = null), t;
    } catch (t) {
      return this.emit("error", t instanceof Error ? t : new Error(String(t))), !1;
    }
  }
  render() {
    const t = this.current, s = this.program.sceneOf(t), n = this.views.get(s.index);
    if (!n) return !1;
    const o = t >= 0 ? this.program.at(t).step : -1, i = this.viewer.frame(s, o, this.t, this.timeline, this.motion), r = this.viewport(s), a = this.cameraFor(n.view, i, o, r), l = { step: o, frame: i }, c = this.viewer.camera(a.view, n.view, l, r), h = this.viewer.steering(), u = h ? 1 : i.common.camera.fade, d = this.timeline.byId.get("scene"), f = t > 0 && d !== void 0 && this.t < d.start + d.duration, p = f ? ie(d, this.t) : 1, g = [...i.common.titles], b = [], m = f ? this.program.sceneOf(t - 1) : null;
    for (const [v, k] of this.views)
      v !== s.index && v !== m?.index && C(k.view.element, "visibility", "hidden");
    if (m && m.index !== s.index) {
      const v = this.views.get(m.index);
      if (v) {
        const k = this.program.at(t - 1).step, E = m.engine.leaving(k, this.t, this.motion), S = this.viewport(m), z = Hn(v.view.bounds(E.common.camera.to, { step: k, frame: E }), S);
        this.place(v, z, 1, S), C(v.view.element, "visibility", null), L(v.view.element, 1 - p), v.view.draw(E, { zoom: z.zoom, fromZoom: z.zoom, toZoom: z.zoom, p: 1 }), g.push(...E.common.titles.map((O) => ({ ...O, opacity: O.opacity * (1 - p) })));
        for (const O of E.common.callouts) b.push({ frame: { ...O, opacity: O.opacity * (1 - p) }, placed: v, at: { step: k, frame: E }, camera: z, target: z, viewport: S });
      }
    }
    const x = i.common.camera.p, M = !h && this.running && !f && i.common.camera.fade >= 1 && x > 0 && x < 1, w = h ? c : M ? a.from : a.view;
    this.place(n, w, u, r), this.composite(M ? { from: a.from, view: a.view, viewport: r } : null), C(n.view.element, "visibility", null), L(n.view.element, p), n.view.draw(i, h ? { zoom: c.zoom, fromZoom: c.zoom, toZoom: c.zoom, p: 1 } : { zoom: w.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p: x }), this.crossFade(n, a.from, u, r), this.hud.drawTitles(g, this.width);
    for (const v of i.common.callouts) {
      const k = v.step === o ? a.to : a.from;
      b.push({ frame: v, placed: n, at: l, camera: c, target: k, viewport: r });
    }
    return this.drawNotes(b), this.viewer.draw(n.view, l, c, r, h ? !this.viewer.busy() : x >= 1), i.loops === !0;
  }
  cameraFor(t, s, n, o) {
    const i = s.common.camera, r = Hn(t.bounds(i.from, { step: n - 1, frame: s }), o), a = Hn(t.bounds(i.to, { step: n, frame: s }), o);
    return { view: Tg(r, a, i.p, o), from: r, to: a };
  }
  place(t, s, n, o) {
    const i = Bn(s, o);
    C(t.view.world, "transform", Qt(i.x, i.y, i.scale)), L(t.view.world, Math.min(1, Math.max(0, n))), n >= 1 && t.snapshot && (t.snapshot.remove(), t.snapshot = null);
  }
  // While the camera moves in playback, the scene stays drawn at the camera the move starts from and the
  // svg is moved as a whole by a CSS transform on its own compositing layer, so the browser only composites
  // the move instead of painting the picture again in every frame. The HUD inside the svg gets the inverse
  // transform, so titles and callouts stay where they are on screen. When the move ends, or the visual is
  // paused or sought, the scene is drawn at the real camera and the layer is dropped, so the picture is
  // rasterised sharp again.
  composite(t) {
    let s = "", n = null;
    if (t) {
      const o = Bn(t.from, t.viewport), i = Bn(t.view, t.viewport), r = i.scale / o.scale, a = i.x - r * o.x, l = i.y - r * o.y;
      s = `translate(${$(a)}px, ${$(l)}px) scale(${String(Math.round(r * 1e6) / 1e6)})`, n = Qt(-a / r, -l / r, 1 / r);
    }
    C(this.hud.root, "transform", n), s !== this.layerTransform && (this.layerTransform = s, s ? (this.svg.style.transform = s, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(t, s, n, o) {
    if (n >= 1) return;
    const i = t.view.content.cloneNode(!0), r = Bn(s, o), a = y(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: Qt(r.x, r.y, r.scale) });
    L(a, 1 - n), a.appendChild(i), t.snapshot ? t.snapshot.replaceWith(a) : t.view.element.insertBefore(a, t.view.world), t.snapshot = a;
  }
  placementsFor(t, s, n, o, i) {
    const r = `${String(t.scene.index)}|${String(s)}|${String(this.width)}x${String(this.height)}|${i?.key ?? ""}`, a = this.placements.get(r);
    if (a) return a;
    const l = /* @__PURE__ */ new Map();
    this.placements.set(r, l);
    const c = s >= 0 ? t.scene.scene.steps[s] : void 0, h = c?.callout ?? [];
    if (h.length === 0) return l;
    const u = t.view, d = { step: s, frame: i?.frame ?? null }, f = i ? Hn(u.bounds({ kind: "all" }, d), o) : n, p = (w) => {
      const v = cn(f, o, w.x, w.y);
      return { x: v.x, y: v.y, width: w.width * f.zoom, height: w.height * f.zoom };
    }, g = u.obstacles(s, d), b = {
      rects: g.rects.map(p),
      lines: g.lines.map((w) => w.map((v) => cn(f, o, v.x, v.y)))
    };
    (this.titleInsets.get(t.scene.index) ?? 0) > 0 && b.rects.push({ x: 0, y: 0, width: Math.min(this.width, xt.titleMax + 40), height: xt.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, x = [], M = (c?.focus ?? []).flatMap((w) => {
      const v = u.anchor(w, d);
      return v ? [p(v)] : [];
    });
    return h.forEach((w, v) => {
      const k = u.anchor(w.at, d);
      if (!k) return;
      const E = p(k), S = this.hud.place(w.text, E, b, x, m, M, void 0, u.calloutSide?.(w.at) ?? null);
      x.push({ bubble: { x: E.x + E.width / 2 + S.dx, y: E.y + E.height / 2 + S.dy, width: S.width, height: S.height }, leader: this.hud.leader(E, S) }), l.set(`callout:${String(s)}:${String(v)}`, S);
    }), l;
  }
  screenObstacles(t, s, n, o, i) {
    const r = t.obstacles(s.step, s), a = {
      rects: r.rects.map((l) => {
        const c = cn(n, o, l.x, l.y);
        return { x: c.x, y: c.y, width: l.width * n.zoom, height: l.height * n.zoom };
      }),
      lines: r.lines.map((l) => l.map((c) => cn(n, o, c.x, c.y)))
    };
    return (this.titleInsets.get(i) ?? 0) > 0 && a.rects.push({ x: 0, y: 0, width: Math.min(this.width, xt.titleMax + 40), height: xt.titleY + 44 }), a;
  }
  placeNote(t, s, n, o, i, r, a) {
    const l = this.program.sceneOf(this.current).index, c = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 };
    return this.hud.place(t, s, this.screenObstacles(n, o, i, r, l), [], c, [], a);
  }
  drawNotes(t) {
    const s = /* @__PURE__ */ new Set();
    for (const n of t) {
      const o = this.placementsFor(n.placed, n.frame.step, n.target, n.viewport, n.frame.view).get(n.frame.key), i = n.placed.view.anchor(n.frame.at, n.frame.view ? { step: n.at.step, frame: n.frame.view.frame } : n.at);
      if (!o || !i) continue;
      const r = cn(n.camera, n.viewport, i.x, i.y);
      this.hud.drawNote(n.frame, { x: r.x, y: r.y, width: i.width * n.camera.zoom, height: i.height * n.camera.zoom }, o), s.add(n.frame.key);
    }
    this.hud.retainNotes(s);
  }
}
function ia(e) {
  if (!Array.isArray(e)) throw new TypeError("Give the ids as an array of strings.");
  return e;
}
function Xu(e) {
  if (!JT.includes(e)) throw new RangeError(`Unknown theme ${JSON.stringify(e)}. Use "light", "dark" or "auto".`);
  return e;
}
function Yu(e) {
  if (!QT.includes(e)) throw new RangeError(`Unknown motion ${JSON.stringify(e)}. Use "full", "reduced" or "auto".`);
  return e;
}
function sz(e, t) {
  if (!(e instanceof zr)) throw new TypeError("onSelect needs a visual made by this library.");
  e.setSelectHandler(t);
}
function nz(e, t, s, n) {
  if (!(e instanceof zr)) throw new TypeError("goTo needs a visual made by this library.");
  e.goTo(t, s, n);
}
function oz(e, t, s, n = {}) {
  return new zr(e, t, s, n, ac(s));
}
function iz(e, t, s, n = {}) {
  return new zr(e, t, s, n);
}
function bz(e, t, s = {}) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return iz(Pg(e.ownerDocument), e, t, s);
}
function rl(e, t) {
  if (e === null) return !0;
  switch (typeof e) {
    case "string":
    case "boolean":
      return !0;
    case "number":
      return Number.isFinite(e) && !Object.is(e, -0);
    case "object":
      break;
    default:
      return !1;
  }
  const s = e;
  if (t.has(s)) return !1;
  t.add(s);
  let n = !0;
  if (Array.isArray(s))
    for (let o = 0; o < s.length && n; o++) n = o in s && rl(s[o], t);
  else {
    const o = Object.getPrototypeOf(s);
    if (o !== Object.prototype && o !== null) n = !1;
    else for (const i of Object.keys(s)) if (!rl(s[i], t)) {
      n = !1;
      break;
    }
  }
  return t.delete(s), n;
}
function rz(e) {
  return rl(e, /* @__PURE__ */ new Set()) ? JSON.stringify(e) : null;
}
const az = 900;
function ra(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
function aa() {
  return [...si.keys()];
}
function lz(e) {
  const t = [];
  if (!ra(e)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const s = e.template;
  if (typeof s != "string")
    t.push({ path: "template", message: s === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${Tt(aa())}.` });
  else if (!si.has(s)) {
    const n = gr.includes(s), o = n ? void 0 : ve(s, aa());
    t.push({
      path: "template",
      message: n ? `The template ${T(s)} is not drawn by this build of the library.` : `Unknown template ${T(s)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${Tt(aa())}.`
    });
  }
  if (!ra(e.data)) t.push({ path: "data", message: e.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const n of ["template", "steps"])
      n in e.data && t.push({ path: `data.${n}`, message: `"${n}" belongs beside "data", not inside it.`, hint: `Move "${n}" to the top level of the visual.` });
  Array.isArray(e.steps) || t.push({ path: "steps", message: e.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const n of Object.keys(e))
    uz.has(n) || t.push({ path: as([n]), message: `A visual has no field ${T(n)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${T(n)} into "data" if it belongs to the scene, or remove it.` });
  return ra(e.data) && "scenes" in e.data && t.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), t;
}
function cz(e) {
  return { version: 1, ...e.data, template: e.template, steps: e.steps };
}
const hz = /* @__PURE__ */ new Set(["template", "steps"]), uz = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function dz(e) {
  if (e === "") return "";
  const t = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(e), s = t?.[1] ?? "", n = t?.[2] ?? "";
  return hz.has(s) ? e : s === "" ? `data${e}` : `data.${s}${n}`;
}
function la(e) {
  return e.map((t) => ({ ...t, path: dz(t.path) }));
}
const qu = /* @__PURE__ */ new WeakMap();
function Ku(e) {
  const t = e.warnings.map((s) => ({ ...s }));
  return e.ok ? { ok: !0, value: structuredClone(e.value), warnings: t } : { ok: !1, issues: e.issues.map((s) => ({ ...s })), warnings: t };
}
function Lg(e) {
  if (typeof e != "object" || e === null) return ca(e);
  const t = rz(e);
  if (t === null) return ca(e);
  const s = qu.get(e);
  if (s && s.key === t) return Ku(s.result);
  const n = ca(e);
  let o;
  try {
    o = Ku(n);
  } catch {
    return n;
  }
  return qu.set(e, { key: t, result: o }), n;
}
function ca(e) {
  const t = lz(e);
  if (t.length > 0) return { ok: !1, issues: t, warnings: [] };
  const s = Sg(cz(e));
  return s.ok ? { ok: !0, value: s.value, warnings: la(s.warnings) } : { ok: !1, issues: la(s.issues), warnings: la(s.warnings) };
}
function fz(e, t, s, n) {
  const o = Lg(s);
  if (!o.ok) throw new ll(o.issues, o.warnings);
  const i = n.theme, r = oz(e, t, o.value, { theme: i, step: -1 }), a = n.onSelect;
  typeof a == "function" && sz(r, (c) => a(c));
  const l = n.fullLength === !0 ? null : az;
  return {
    viz: r,
    goTo(c, h) {
      nz(r, c, h.animate, l);
    },
    destroy() {
      r.destroy();
    }
  };
}
function vz(e, t, s) {
  const n = Lg(e);
  if (!n.ok) throw new ll(n.issues, n.warnings);
  const o = ac(n.value), i = s ?? o.length - 1;
  if (typeof i != "number" || !Number.isInteger(i) || i < -1 || i >= o.length)
    throw new RangeError(`Step must be an integer from -1 to ${String(o.length - 1)}; got ${String(i)}.`);
  if (typeof t != "string") return null;
  const r = o.sceneOf(i), a = r.engine.selection;
  if (!a) return null;
  const l = i >= 0 ? o.at(i).step : -1;
  return TT(r.scene, a, { index: i, step: l, sceneNumber: r.index + 1, sceneCount: o.scenes.length }, t);
}
function wz(e, t, s) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return fz(Pg(e.ownerDocument), e, t, s);
}
export {
  ll as VizValidationError,
  bz as createViz,
  vz as describeElement,
  mz as listSteps,
  wz as mount,
  Sg as validateScene,
  Lg as validateVisual
};
