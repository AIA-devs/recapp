const sa = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function po(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : sa.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class zr {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], r = []) {
    this.prefix = e, this.errors = n, this.warnings = r;
  }
  error(e, n, r) {
    this.errors.push(Yr([...this.prefix, ...e], n, r));
  }
  warn(e, n, r) {
    this.warnings.push(Yr([...this.prefix, ...e], n, r));
  }
  child(e) {
    return new zr([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function Yr(t, e, n) {
  const r = { path: po(t), message: e };
  return n !== void 0 && (r.hint = n), r;
}
class mo extends Error {
  issues;
  warnings;
  constructor(e, n = []) {
    const r = e[0], s = r ? `${r.path === "" ? "(root)" : r.path}: ${r.message}` : "Invalid input.", o = e.length > 1 ? ` (and ${e.length - 1} more)` : "";
    super(`Invalid visual. ${s}${o}`), this.name = "VizValidationError", this.issues = e, this.warnings = n;
  }
}
function oa(t, e) {
  if (t.kind !== e.kind) return !1;
  if (t.kind === "open" && e.kind === "open") return t.id === e.id;
  if (t.kind === "ids" && e.kind === "ids") {
    const n = new Set(t.ids), r = new Set(e.ids);
    if (n.size !== r.size) return !1;
    for (const s of n) if (!r.has(s)) return !1;
    return !0;
  }
  return !0;
}
function ze(t) {
  return t > 0 ? t >= 1 ? 1 : t : 0;
}
function $e(t, e, n) {
  return t + (e - t) * n;
}
function We(t, e, n) {
  return { from: t, to: e, p: t === e ? 1 : n };
}
const ia = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], aa = ["insert", "update", "delete", "addColumn", "removeColumn"], ce = {
  lead: 800,
  main: 800,
  short: 300,
  packetPerEdge: 1200,
  wait: 300,
  pause: 1500,
  reduced: 200,
  leave: 300,
  loop: 1200
};
function Or(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const r of ia) e.set(r, n++);
  for (const r of t) e.has(r) || e.set(r, n++);
  for (const r of aa) e.set(r, n);
  return n++, e.set("scene", n), e;
}
const ca = Or();
function go(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), r = e.motion ?? "full", s = e.kinds ?? ca, o = t.some((g) => g.timing.at === "lead") ? ce.lead : 0, i = t.some((g) => g.kind === "appear") ? o + ce.main : o, a = /* @__PURE__ */ new Map();
  let c = i, l = i, u = i, h = !0;
  for (const g of t) {
    const w = g.timing;
    switch (w.at) {
      case "lead":
        a.set(g.id, { seed: g, start: 0, duration: ce.lead });
        break;
      case "t0":
        a.set(g.id, { seed: g, start: o, duration: w.duration });
        break;
      case "t1":
        a.set(g.id, { seed: g, start: i, duration: w.duration });
        break;
      case "mover":
        a.set(g.id, { seed: g, start: i, duration: w.segments.reduce(($, P) => $ + P.duration, 0) });
        break;
      case "message":
        a.set(g.id, { seed: g, start: c, duration: w.duration }), c += w.duration;
        break;
      case "packet":
        !h && !w.withPrevious && (l = u), h = !1, a.set(g.id, { seed: g, start: l, duration: w.duration }), u = Math.max(u, l + w.duration);
        break;
    }
  }
  for (const [g, w] of n) {
    const $ = a.get(g);
    $ && ($.start = w);
  }
  const d = /* @__PURE__ */ new Map(), f = (g, w) => {
    g !== null && d.set(g, Math.min(d.get(g) ?? 1 / 0, w));
  };
  for (const g of a.values()) {
    const w = g.seed.timing;
    if (w.at === "packet" && f(w.arrives, g.start + g.duration), w.at === "mover") {
      let $ = g.start;
      for (const P of w.segments) {
        $ += P.duration;
        for (const L of P.arrives) f(L, $);
      }
      f(w.self, g.start + g.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const g of a.values()) {
    const w = g.seed.waitFor;
    if (w === void 0) continue;
    const $ = d.get(w);
    $ !== void 0 && (p.add(g.seed.id), g.duration = ce.wait, n.has(g.seed.id) || (g.start = $));
  }
  if (r === "reduced")
    for (const g of a.values())
      !n.has(g.seed.id) && (g.seed.timing.at === "message" || p.has(g.seed.id)) && (g.start = o), g.duration = ce.reduced;
  const m = (g) => s.get(g.kind) ?? 1e3, x = [...a.values()].sort((g, w) => g.start - w.start || m(g.seed) - m(w.seed) || g.seed.stepOrder - w.seed.stepOrder || g.seed.sceneOrder - w.seed.sceneOrder || la(g.seed.id, w.seed.id)).map((g) => ({ id: g.seed.id, kind: g.seed.kind, targets: [...g.seed.targets], start: g.start, duration: g.duration }));
  let v = 0, y = 1 / 0, k = -1 / 0;
  for (const g of x)
    v = Math.max(v, g.start + g.duration), a.get(g.id)?.seed.timing.at === "packet" && (y = Math.min(y, g.start), k = Math.max(k, g.start + g.duration));
  return {
    motion: r,
    actions: x,
    byId: new Map(x.map((g) => [g.id, g])),
    runEnd: v,
    t0: o,
    t1: i,
    waiting: p,
    packetSpan: y === 1 / 0 ? null : { p0: y, p1: k }
  };
}
function la(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function rt(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : ze((e - t.start) / t.duration) : 1;
}
function ua(t, e, n) {
  const r = t.runEnd, s = e.start + e.duration;
  if (n < r || t.packetSpan === null)
    return n >= e.start && n < s ? (n - e.start) / e.duration : null;
  const { p0: o, p1: i } = t.packetSpan, a = r + ce.pause;
  if (n < a) return null;
  const c = i - o + ce.pause, l = Math.floor((n - a) / c), u = n - (a + l * c), h = e.start - o;
  return u >= h && u < h + e.duration ? (u - h) / e.duration : null;
}
function tn(t, e) {
  return 1 - ze(t / (e === "reduced" ? ce.reduced : ce.leave));
}
const F = {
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
}, Tt = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function cr(t) {
  const e = Object.values(t).filter((r) => typeof r == "number");
  return Object.entries(t).filter(([r, s]) => e.indexOf(+r) === -1).map(([r, s]) => s);
}
function Xr(t, e = "|") {
  return t.map((n) => ko(n)).join(e);
}
function lr(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class ha {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function Er(t) {
  return new ha(t);
}
function da(t) {
  return t == null;
}
function Pr(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function fa(t, e) {
  const n = t / e, r = Math.round(n), s = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - r) < s ? 0 : n - r;
}
function wt(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function vo(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function st(t) {
  return vo(t._zod.def) ?? t._zod.def.shape;
}
function bo(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const r = n();
      return wt(this, e, r), r;
    },
    enumerable: !0,
    configurable: !0
  });
}
function yo(t, e, n) {
  e in t ? wt(t, e, n) : t[e] = n;
}
function Ot(t, e, n, r) {
  const s = st(e);
  for (const o of n) {
    const i = Object.getOwnPropertyDescriptor(s, o);
    i.enumerable && (i.get ? bo(t, o, () => {
      const a = e._zod.def.shape[o];
      return r ? r(a, o) : a;
    }) : yo(t, o, r ? r(i.value, o) : i.value));
  }
}
function pa(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const r = Object.getOwnPropertyDescriptor(e, n);
    r.enumerable && (r.get ? bo(t, n, () => e[n]) : yo(t, n, r.value));
  }
}
function Ae(...t) {
  const e = {};
  for (const n of t) {
    const r = Object.getOwnPropertyDescriptors(n);
    Object.assign(e, r);
  }
  return Object.defineProperties({}, e);
}
function ma(t) {
  return JSON.stringify(t);
}
function ga(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const wo = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function Sn(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const va = /* @__PURE__ */ Er(() => {
  if (Be.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function Ct(t) {
  if (Sn(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(Sn(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function xo(t) {
  return Ct(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const ba = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function Nt(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function xt(t, e, n) {
  const r = new t._zod.constr(e ?? t._zod.def);
  return (!e || n?.parent) && (r._zod.parent = t), r;
}
function H(t) {
  const e = t;
  if (!e)
    return {};
  if (typeof e == "string")
    return { error: () => e };
  if (e?.message !== void 0) {
    if (e?.error !== void 0)
      throw new Error("Cannot specify both `message` and `error` params");
    e.error = e.message;
  }
  return delete e.message, typeof e.error == "string" ? { ...e, error: () => e.error } : e;
}
function ko(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function ya(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const $o = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, wa = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function xa(t, e) {
  const n = t._zod.def, r = n.checks;
  if (r && r.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const o = {};
  return Ot(o, t, Nn(t, e)), xt(t, Ae(n, { shape: o, checks: [] }));
}
function Nn(t, e) {
  const n = st(t), r = [];
  for (const s of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, s)?.enumerable)
      throw new Error(`Unrecognized key: "${String(s)}"`);
    e[s] && r.push(s);
  }
  return r;
}
function ka(t, e) {
  const n = t._zod.def, r = n.checks;
  if (r && r.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const o = new Set(Nn(t, e)), i = {};
  return Ot(i, t, Reflect.ownKeys(st(t)).filter((a) => !o.has(a))), xt(t, Ae(n, { shape: i, checks: [] }));
}
function $a(t, e) {
  if (!Ct(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const s = st(t);
    for (const o of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(s, o) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return xt(t, Ae(t._zod.def, { shape: _o(t, e) }));
}
function _o(t, e) {
  const n = {};
  return Ot(n, t, Reflect.ownKeys(st(t))), pa(n, e), n;
}
function _a(t, e) {
  if (!Ct(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return xt(t, Ae(t._zod.def, { shape: _o(t, e) }));
}
function Ma(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  Ot(n, t, Reflect.ownKeys(st(t))), Ot(n, e, Reflect.ownKeys(st(e)));
  const r = Ae(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return xt(t, r);
}
function Qr(t, e, n, r = "partial") {
  const o = e._zod.def.checks;
  if (o && o.length > 0)
    throw new Error(`.${r}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(Nn(e, n)) : void 0, c = {};
  return Ot(c, e, Reflect.ownKeys(st(e)), t && ((l, u) => a && !a.has(u) ? l : new t({ type: "optional", innerType: l }))), xt(e, Ae(e._zod.def, { shape: c, checks: [] }));
}
function Sa(t, e, n) {
  const r = n ? new Set(Nn(e, n)) : void 0, s = {};
  return Ot(s, e, Reflect.ownKeys(st(e)), (o, i) => (
    // overwrite with non-optional
    r && !r.has(i) ? o : new t({ type: "nonoptional", innerType: o })
  )), xt(e, Ae(e._zod.def, { shape: s }));
}
function tt(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function za(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function jt(t, e) {
  return e.map((n) => {
    var r;
    return (r = n).path ?? (r.path = []), n.path.unshift(t), n;
  });
}
function Wt(t) {
  return typeof t == "string" ? t : t?.message;
}
function es(t) {
  const e = [];
  for (const n of t ?? []) {
    const r = n._zod.def;
    if (!/_(length|size)$|_equals$/.test(r.check))
      break;
    const s = r.maximum ?? r.length ?? r.size;
    s >= 0 && e.push([s, n]);
  }
  return e;
}
function ur(t, e, n) {
  var r;
  for (let s = e; s < t.length; s++)
    (r = t[s]).schema ?? (r.schema = n);
}
function mt(t, e, n) {
  var r;
  const s = t.inst?._zod?.traits;
  s?.has("$ZodType") && (s.has("$ZodCheck") ? (r = t).schema ?? (r.schema = t.inst) : t.schema = t.inst);
  const o = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : Wt(t.inst?._zod.def?.error?.(t)) ?? Wt(o?.(t)) ?? Wt(e?.error?.(t)) ?? Wt(n.customError?.(t)) ?? Wt(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const Oa = /[\uD800-\uDBFF]/;
function Tr(t) {
  const e = t.length;
  if (!Oa.test(t))
    return e;
  let n = e;
  for (let r = 0; r < e - 1; r++)
    (t.charCodeAt(r) & 64512) === 55296 && (t.charCodeAt(r + 1) & 64512) === 56320 && (n--, r++);
  return n;
}
function Ir(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function Ea(t) {
  const e = typeof t;
  switch (e) {
    case "number":
      return Number.isNaN(t) ? "nan" : "number";
    case "object": {
      if (t === null)
        return "null";
      if (Array.isArray(t))
        return "array";
      const n = t;
      if (n && Object.getPrototypeOf(n) !== Object.prototype && "constructor" in n && n.constructor)
        return n.constructor.name;
    }
  }
  return e;
}
function nn(...t) {
  const [e, n, r] = t;
  return typeof e == "string" ? {
    message: e,
    code: "custom",
    input: n,
    inst: r
  } : { ...e };
}
function Pa(t, e) {
  for (const n in e) {
    const r = Object.getOwnPropertyDescriptor(e, n);
    r.get ? Object.defineProperty(t, n, { ...r, enumerable: !1 }) : Ta(t, n, r.value);
  }
}
function gt(t, e, n, r = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: r, value: n }), n;
}
function Mo(t, e, n) {
  return gt(t, e, n, !1);
}
function So(t, e) {
  for (const n in t) {
    const r = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return gt(this, n, r(this));
      },
      set(s) {
        gt(this, n, s);
      }
    });
  }
  return e;
}
function Ta(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : gt(this, e, n.bind(this));
    },
    set(r) {
      gt(this, e, r);
    }
  });
}
function Ia(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let Jn, ut = !1;
const Aa = {
  configurable: !0,
  get() {
    ut = !0;
  }
};
function se(t, e, n) {
  const r = Object.getPrototypeOf(t._zod);
  if (e in r && Jn !== t._zod) {
    Jn = void 0;
    return;
  }
  Jn = t._zod, Object.defineProperty(r, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, Aa);
      const s = ut;
      ut = !1;
      try {
        const o = n(this);
        return ut ? delete this[e] : Object.defineProperty(this, e, { configurable: !0, writable: !0, value: o }), ut = ut || s, o;
      } catch (o) {
        throw delete this[e], ut = ut || s, o;
      }
    },
    set(s) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, value: s });
    }
  });
}
function Ra(t, e, n, r) {
  const s = Ia(t, e);
  s && Object.defineProperty(s, e, {
    configurable: !0,
    get() {
      const o = { configurable: !0, writable: !0, enumerable: r, value: void 0 };
      return Object.defineProperty(this, e, o), o.value = n(this), Object.defineProperty(this, e, o), o.value;
    },
    set(o) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, enumerable: r, value: o });
    }
  });
}
const ja = "~constantCatch";
function Za(t) {
  const e = () => t;
  return e[ja] = !0, e;
}
var ts;
const Kn = { value: void 0, enumerable: !1 };
let ns = "captureStackTrace" in Error ? Error : null;
function Ca(t) {
  const e = ns;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return ns = null, new t();
      }
      try {
        return new t();
      } finally {
        e.stackTraceLimit = n;
      }
    }
  }
  return new t();
}
function S(t, e, n, r) {
  const s = {};
  function o(d) {
    this.def = d, this.constr = h, this.traits = /* @__PURE__ */ new Set();
  }
  o.prototype = s;
  const i = n, a = i && /* @__PURE__ */ new WeakSet();
  function c(d, f) {
    if (d._zod) {
      if (d._zod.traits.has(t))
        return;
    } else {
      Kn.value = new o(f);
      try {
        Object.defineProperty(d, "_zod", Kn);
      } finally {
        Kn.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, f), a) {
      const m = Object.getPrototypeOf(d), x = d._zod.constr.prototype;
      let v = m;
      for (; v && v !== x; )
        v = Object.getPrototypeOf(v);
      const y = v ?? m;
      a.has(y) || (a.add(y), Pa(y, i));
    }
    const p = h.prototype;
    for (const m in p)
      Object.prototype.hasOwnProperty.call(p, m) && (m in d || (d[m] = p[m].bind(d)));
  }
  const l = r?.Parent ?? Object;
  class u extends l {
  }
  Object.defineProperty(u, "name", { value: t });
  function h(d) {
    const f = r?.Parent ? Ca(u) : this;
    c(f, d);
    const p = f._zod.deferred;
    if (p) {
      for (const x of p)
        x();
      f._zod.deferred = void 0;
    }
    const m = globalThis.__zod_globalConfig?.postProcessor;
    return m && m(f), f;
  }
  return Object.defineProperty(h, "init", { value: c }), Object.defineProperty(h, Symbol.hasInstance, {
    value: (d) => r?.Parent && d instanceof r.Parent ? !0 : d?._zod?.traits?.has(t)
  }), Object.defineProperty(h, "name", { value: t }), h;
}
class Mt extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class zo extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(ts = globalThis).__zod_globalConfig ?? (ts.__zod_globalConfig = {});
const Be = globalThis.__zod_globalConfig;
function Ye(t) {
  return t && Object.assign(Be, t), Be;
}
function Na() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, lr, 2)), t.message;
}
function La(t) {
  this._zod.message = t;
}
const Da = {
  get: Na,
  set: La,
  enumerable: !0,
  configurable: !0
}, qn = { value: void 0, enumerable: !1 }, rs = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Fa = (t, e) => {
  t.name = "$ZodError", qn.value = e, Object.defineProperty(t, "issues", qn), qn.value = void 0, Object.defineProperty(t, "message", Da);
  const n = Object.getPrototypeOf(t);
  rs.has(n) || (rs.add(n), Object.defineProperty(n, "toString", {
    configurable: !0,
    enumerable: !1,
    get() {
      const r = () => this.message;
      return Object.defineProperty(this, "toString", { value: r, configurable: !0, writable: !0 }), r;
    },
    set(r) {
      Object.defineProperty(this, "toString", { value: r, configurable: !0, writable: !0 });
    }
  }));
}, Ua = S("$ZodError", Fa);
function Ga(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function Wa(t, e = (n) => n.message) {
  const n = {}, r = [];
  for (const s of t.issues)
    s.path.length > 0 ? Ga(n, s.path[0], () => []).push(e(s)) : r.push(e(s));
  return { formErrors: r, fieldErrors: n };
}
function Ha(t, e = (n) => n.message) {
  const n = { _errors: [] }, r = (s, o = []) => {
    for (const i of s.issues)
      if (i.code === "invalid_union" && i.errors.length)
        i.errors.map((a) => r({ issues: a }, [...o, ...i.path]));
      else if (i.code === "invalid_key")
        r({ issues: i.issues }, [...o, ...i.path]);
      else if (i.code === "invalid_element")
        r({ issues: i.issues }, [...o, ...i.path]);
      else {
        const a = [...o, ...i.path];
        if (a.length === 0)
          n._errors.push(e(i));
        else {
          let c = n, l = 0;
          for (; l < a.length; ) {
            const u = a[l], h = l === a.length - 1;
            if (u === "_errors") {
              h && c._errors.push(e(i)), l++;
              continue;
            }
            Object.prototype.hasOwnProperty.call(c, u) || Object.defineProperty(c, u, {
              value: { _errors: [] },
              enumerable: !0,
              writable: !0,
              configurable: !0
            });
            const d = c[u];
            h && d._errors.push(e(i)), c = d, l++;
          }
        }
      }
  };
  return r(t), n;
}
function Ln(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const Ar = (t) => {
  const e = (n, r, s, o) => {
    const i = s ? { ...s, async: !1 } : { async: !1 }, a = n._zod.run({ value: r, issues: [] }, i);
    if (a instanceof Promise)
      throw new Mt();
    if (a.issues.length) {
      const c = new (o?.Err ?? t)(a.issues.map((l) => mt(l, i, Ye())));
      throw wo(c, o?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, Rr = (t) => {
  const e = async (n, r, s, o) => {
    const i = s ? { ...s, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: r, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (o?.Err ?? t)(a.issues.map((l) => mt(l, i, Ye())));
      throw wo(c, o?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, jr = (t) => (e, n, r) => {
  const s = r ? { ...r, async: !1 } : { async: !1 }, o = e._zod.run({ value: n, issues: [] }, s);
  if (o instanceof Promise)
    throw new Mt();
  return o.issues.length ? Oo(t, o.issues, s) : { success: !0, data: o.value };
};
function Oo(t, e, n) {
  let r;
  return {
    success: !1,
    get error() {
      return r || (r = new t(e.map((s) => mt(s, n, Ye()))), e = void 0, n = void 0), r;
    },
    set error(s) {
      r = s, e = void 0, n = void 0;
    }
  };
}
const Zr = (t) => async (e, n, r) => {
  const s = r ? { ...r, async: !0 } : { async: !0 };
  let o = e._zod.run({ value: n, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length ? Oo(t, o.issues, s) : { success: !0, data: o.value };
}, Ba = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), Va = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Ja = ((t, e, n) => {
  const r = t._zod.bag.validator;
  if (r !== void 0) {
    if (r(e) !== Ba)
      return !0;
    if (r.definite === !0 && n === void 0)
      return !1;
  }
  return Ka(t, e, n);
});
function Ka(t, e, n) {
  const r = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, s = t._zod.bag.fallbackRun;
  let o;
  if (s ? (r[Va] = !0, o = s({ value: e, issues: [] }, r)) : o = t._zod.run({ value: e, issues: [] }, r), o instanceof Promise)
    throw new Mt();
  return o.issues.length === 0;
}
const qa = async (t, e, n) => {
  const r = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let s = t._zod.run({ value: e, issues: [] }, r);
  return s instanceof Promise && (s = await s), s.issues.length === 0;
}, Ya = (t) => {
  const e = Ar(t), n = (r, s, o, i) => {
    const a = o ? { ...o, direction: "backward" } : { direction: "backward" };
    return e(r, s, a, Ln(n, i));
  };
  return n;
}, Xa = (t) => {
  const e = Ar(t), n = (r, s, o, i) => e(r, s, o, Ln(n, i));
  return n;
}, Qa = (t) => {
  const e = Rr(t), n = async (r, s, o, i) => {
    const a = o ? { ...o, direction: "backward" } : { direction: "backward" };
    return await e(r, s, a, Ln(n, i));
  };
  return n;
}, ec = (t) => {
  const e = Rr(t), n = async (r, s, o, i) => await e(r, s, o, Ln(n, i));
  return n;
}, tc = (t) => (e, n, r) => {
  const s = r ? { ...r, direction: "backward" } : { direction: "backward" };
  return jr(t)(e, n, s);
}, nc = (t) => (e, n, r) => jr(t)(e, n, r), rc = (t) => async (e, n, r) => {
  const s = r ? { ...r, direction: "backward" } : { direction: "backward" };
  return Zr(t)(e, n, s);
}, sc = (t) => async (e, n, r) => Zr(t)(e, n, r), oc = /^[cC][0-9a-z]{6,}$/, ic = /^[0-9a-z]+$/, ac = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, cc = /^[0-9a-vA-V]{20}$/, lc = /^[A-Za-z0-9]{27}$/, uc = /^[a-zA-Z0-9_-]{21}$/;
function hc(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const dc = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, fc = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, ss = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, pc = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, mc = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function gc() {
  return new RegExp(mc, "u");
}
const vc = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, bc = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, yc = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, wc = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, xc = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, kc = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, $c = /^https?$/, _c = /^\+[1-9]\d{6,14}$/, Eo = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function Mc(t) {
  return new RegExp(`^${t}$`);
}
const Sc = /* @__PURE__ */ Mc(Eo);
function hr(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function zc(t) {
  return new RegExp(`^${hr(t)}$`);
}
function Oc(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${hr({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, r = t.local ? `${n}|${hr({ precision: t.precision })}` : n;
  return new RegExp(`^${Eo}T(?:${r})$`);
}
const Ec = /^[\s\S]{0,}$/, Pc = /^-?\d+$/, Cr = /^-?\d+(?:\.\d+)?$/, Tc = /^(?:true|false)$/i, Ic = /^[^A-Z]*$/, Ac = /^[^a-z]*$/, Ee = /* @__PURE__ */ S("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), Nr = (t) => {
  const e = t.value;
  return !da(e) && e.length !== void 0;
}, zn = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, Po = /* @__PURE__ */ S("$ZodCheckLessThan", (t, e) => {
  Ee.init(t, e);
  const n = zn[typeof e.value];
  t._zod.check = (r) => {
    (e.inclusive ? r.value <= e.value : r.value < e.value) || r.issues.push({
      origin: zn[typeof r.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: r.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), To = /* @__PURE__ */ S("$ZodCheckGreaterThan", (t, e) => {
  Ee.init(t, e);
  const n = zn[typeof e.value];
  t._zod.check = (r) => {
    (e.inclusive ? r.value >= e.value : r.value > e.value) || r.issues.push({
      origin: zn[typeof r.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: r.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), Rc = /* @__PURE__ */ S("$ZodCheckMultipleOf", (t, e) => {
  Ee.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : fa(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), jc = /* @__PURE__ */ S("$ZodCheckNumberFormat", (t, e) => {
  Ee.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), r = n ? "int" : "number", [s, o] = $o[e.format];
  t._zod.check = (i) => {
    const a = i.value;
    if (n) {
      if (!Number.isInteger(a)) {
        i.issues.push({
          expected: r,
          format: e.format,
          code: "invalid_type",
          continue: !1,
          input: a,
          inst: t
        });
        return;
      }
      if (!Number.isSafeInteger(a)) {
        a > 0 ? i.issues.push({
          input: a,
          code: "too_big",
          maximum: Number.MAX_SAFE_INTEGER,
          note: "Integers must be within the safe integer range.",
          inst: t,
          origin: r,
          inclusive: !0,
          continue: !e.abort
        }) : i.issues.push({
          input: a,
          code: "too_small",
          minimum: Number.MIN_SAFE_INTEGER,
          note: "Integers must be within the safe integer range.",
          inst: t,
          origin: r,
          inclusive: !0,
          continue: !e.abort
        });
        return;
      }
    }
    a < s && i.issues.push({
      origin: "number",
      input: a,
      code: "too_small",
      minimum: s,
      inclusive: !0,
      inst: t,
      continue: !e.abort
    }), a > o && i.issues.push({
      origin: "number",
      input: a,
      code: "too_big",
      maximum: o,
      inclusive: !0,
      inst: t,
      continue: !e.abort
    });
  };
}), Zc = /* @__PURE__ */ S("$ZodCheckMaxLength", (t, e) => {
  var n;
  Ee.init(t, e), (n = t._zod.def).when ?? (n.when = Nr), t._zod.check = (r) => {
    const s = r.value, o = s.length;
    if ((typeof s == "string" && o > e.maximum ? Tr(s) : o) <= e.maximum)
      return;
    const a = Ir(s);
    r.issues.push({
      origin: a,
      code: "too_big",
      maximum: e.maximum,
      inclusive: !0,
      input: s,
      inst: t,
      continue: !e.abort
    });
  };
}), Cc = /* @__PURE__ */ S("$ZodCheckMinLength", (t, e) => {
  var n;
  Ee.init(t, e), (n = t._zod.def).when ?? (n.when = Nr), t._zod.check = (r) => {
    const s = r.value, o = s.length;
    if ((typeof s == "string" && o >= e.minimum && o < e.minimum * 2 ? Tr(s) : o) >= e.minimum)
      return;
    const a = Ir(s);
    r.issues.push({
      origin: a,
      code: "too_small",
      minimum: e.minimum,
      inclusive: !0,
      input: s,
      inst: t,
      continue: !e.abort
    });
  };
}), Nc = /* @__PURE__ */ S("$ZodCheckLengthEquals", (t, e) => {
  var n;
  Ee.init(t, e), (n = t._zod.def).when ?? (n.when = Nr), t._zod.check = (r) => {
    const s = r.value, o = s.length, i = typeof s == "string" && o >= e.length && o <= e.length * 2 ? Tr(s) : o;
    if (i === e.length)
      return;
    const a = Ir(s), c = i > e.length;
    r.issues.push({
      origin: a,
      ...c ? { code: "too_big", maximum: e.length } : { code: "too_small", minimum: e.length },
      inclusive: !0,
      exact: !0,
      input: r.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Dn = /* @__PURE__ */ S("$ZodCheckStringFormat", (t, e) => {
  var n, r;
  Ee.init(t, e), e.pattern ? (n = t._zod).check ?? (n.check = (s) => {
    e.pattern.lastIndex = 0, !e.pattern.test(s.value) && s.issues.push({
      origin: "string",
      code: "invalid_format",
      format: e.format,
      input: s.value,
      ...e.pattern ? { pattern: e.pattern.toString() } : {},
      inst: t,
      continue: !e.abort
    });
  }) : (r = t._zod).check ?? (r.check = () => {
  });
}), Lc = /* @__PURE__ */ S("$ZodCheckRegex", (t, e) => {
  Dn.init(t, e), t._zod.check = (n) => {
    e.pattern.lastIndex = 0, !e.pattern.test(n.value) && n.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: n.value,
      pattern: e.pattern.toString(),
      inst: t,
      continue: !e.abort
    });
  };
}), Dc = /* @__PURE__ */ S("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = Ic), Dn.init(t, e);
}), Fc = /* @__PURE__ */ S("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = Ac), Dn.init(t, e);
}), Uc = /* @__PURE__ */ S("$ZodCheckIncludes", (t, e) => {
  Ee.init(t, e);
  const n = Nt(e.includes), r = new RegExp(typeof e.position == "number" ? `^.{${e.position},}${n}` : n);
  e.pattern = r, t._zod.check = (s) => {
    s.value.includes(e.includes, e.position) || s.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: e.includes,
      input: s.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Gc = /* @__PURE__ */ S("$ZodCheckStartsWith", (t, e) => {
  Ee.init(t, e);
  const n = new RegExp(`^${Nt(e.prefix)}.*`);
  e.pattern ?? (e.pattern = n), t._zod.check = (r) => {
    r.value.startsWith(e.prefix) || r.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: e.prefix,
      input: r.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Wc = /* @__PURE__ */ S("$ZodCheckEndsWith", (t, e) => {
  Ee.init(t, e);
  const n = new RegExp(`.*${Nt(e.suffix)}$`);
  e.pattern ?? (e.pattern = n), t._zod.check = (r) => {
    r.value.endsWith(e.suffix) || r.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: e.suffix,
      input: r.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Hc = /* @__PURE__ */ S("$ZodCheckOverwrite", (t, e) => {
  Ee.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class Bc {
  constructor(e = [], n = {}) {
    this.content = [], this.indent = 0, this.args = e, this.closed = n;
  }
  // the compiler catches a child's throw and keeps writing into this doc, so the indent has to unwind with it
  indented(e) {
    this.indent += 1;
    try {
      e(this);
    } finally {
      this.indent -= 1;
    }
  }
  write(e) {
    if (typeof e == "function") {
      e(this, { execution: "sync" }), e(this, { execution: "async" });
      return;
    }
    const r = e.split(`
`).filter((i) => i), s = Math.min(...r.map((i) => i.length - i.trimStart().length)), o = r.map((i) => i.slice(s)).map((i) => " ".repeat(this.indent * 2) + i);
    for (const i of o)
      this.content.push(i);
  }
  compile() {
    const e = Function, n = this?.content ?? [""];
    return new e(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {
${n.join(`
`)}
};`)(...Object.values(this.closed));
  }
}
const Vc = {
  major: 4,
  minor: 6,
  patch: 7
}, le = /* @__PURE__ */ S("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = Vc;
  const r = t._zod.def.checks, s = t._zod.traits.has("$ZodCheck") ? [t, ...r ?? []] : r?.length ? [...r] : [];
  for (const o of s)
    for (const i of o._zod.onattach)
      i(t);
  if (s.length === 0)
    (n = t._zod).deferred ?? (n.deferred = []), t._zod.deferred?.push(() => {
      t._zod.run = t._zod.parse;
    });
  else {
    const o = (a, c, l) => {
      if (a.memo)
        return a;
      let u = tt(a), h;
      for (const d of c) {
        if (d._zod.def.when) {
          if (za(a) || !d._zod.def.when(a))
            continue;
        } else if (u)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new Mt();
        if (h || p instanceof Promise)
          h = (h ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (ur(a.issues, f, t), u || (u = tt(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          ur(a.issues, f, t), u || (u = tt(a, f));
        }
      }
      return h ? h.then(() => a) : a;
    }, i = (a, c, l) => {
      if (tt(a))
        return a.aborted = !0, a;
      const u = o(c, s, l);
      if (u instanceof Promise) {
        if (l.async === !1)
          throw new Mt();
        return u.then((h) => t._zod.parse(h, l));
      }
      return t._zod.parse(u, l);
    };
    t._zod.run = (a, c) => {
      if (c.skipChecks)
        return t._zod.parse(a, c);
      if (c.direction === "backward") {
        const u = t._zod.parse({ value: a.value, issues: [] }, { ...c, skipChecks: !0 });
        return u instanceof Promise ? u.then((h) => i(h, a, c)) : i(u, a, c);
      }
      const l = t._zod.parse(a, c);
      if (l instanceof Promise) {
        if (c.async === !1)
          throw new Mt();
        return l.then((u) => o(u, s, c));
      }
      return o(l, s, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Mo(this, "~standard", Ao(this));
  },
  set "~standard"(t) {
    gt(this, "~standard", t);
  }
}), Io = (t, e) => t.issues.length ? { issues: t.issues.map((n) => mt(n, e, Ye())) } : { value: t.value };
async function Jc(t, e) {
  const n = { async: !0 };
  return Io(await t._zod.run({ value: e, issues: [] }, n), n);
}
function Ao(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const r = t._zod.run({ value: e, issues: [] }, n);
        if (!(r instanceof Promise))
          return Io(r, n);
      } catch {
      }
      return Jc(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const Lr = /* @__PURE__ */ S("$ZodString", (t, e) => {
  le.init(t, e), t._zod.pattern = e.pattern ?? Ec, t._zod.parse = (n, r) => {
    if (e.coerce)
      try {
        n.value = String(n.value);
      } catch {
      }
    return typeof n.value == "string" || n.issues.push({
      expected: "string",
      code: "invalid_type",
      input: n.value,
      inst: t
    }), n;
  };
}), ae = /* @__PURE__ */ S("$ZodStringFormat", (t, e) => {
  Dn.init(t, e), Lr.init(t, e);
}), Kc = /* @__PURE__ */ S("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = fc), ae.init(t, e);
}), qc = /* @__PURE__ */ S("$ZodUUID", (t, e) => {
  if (e.version) {
    const r = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    }[e.version];
    if (r === void 0)
      throw new Error(`Invalid UUID version: "${e.version}"`);
    e.pattern ?? (e.pattern = ss(r));
  } else
    e.pattern ?? (e.pattern = ss());
  ae.init(t, e);
}), Yc = /* @__PURE__ */ S("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = pc), ae.init(t, e);
}), Ro = 1, On = 2;
function jo(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function Xc(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? jo(t) || On : Qc(t, e);
}
function Qc(t, e) {
  if (!e.normalize && e.protocol?.source === $c.source && !/^https?:\/\//i.test(t))
    return Ro;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? On;
    }
    return new URL(t);
  } catch {
    return On;
  }
}
const el = /[\t\n\r]/g;
function os(t) {
  return t.replace(el, "");
}
function tl(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function nl(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const rl = /* @__PURE__ */ S("$ZodURL", (t, e) => {
  ae.init(t, e), t._zod.check = (n) => {
    try {
      const r = n.value.trim(), s = Xc(r, e);
      if (s === Ro) {
        n.issues.push({
          code: "invalid_format",
          format: "url",
          note: "Invalid URL format",
          input: n.value,
          inst: t,
          continue: !e.abort
        });
        return;
      }
      if (s === On) {
        n.issues.push({
          code: "invalid_format",
          format: "url",
          input: n.value,
          inst: t,
          continue: !e.abort
        });
        return;
      }
      if (s === !0) {
        n.value = os(r);
        return;
      }
      e.hostname && !tl(s, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !nl(s, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? s.href : os(r);
      return;
    } catch {
      n.issues.push({
        code: "invalid_format",
        format: "url",
        input: n.value,
        inst: t,
        continue: !e.abort
      });
    }
  };
}), sl = /* @__PURE__ */ S("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = gc()), ae.init(t, e);
}), ol = /* @__PURE__ */ S("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? uc : hc(e.length)), ae.init(t, e);
}), il = /* @__PURE__ */ S("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = oc), ae.init(t, e);
}), al = /* @__PURE__ */ S("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = ic), ae.init(t, e);
}), cl = /* @__PURE__ */ S("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = ac), ae.init(t, e);
}), ll = /* @__PURE__ */ S("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = cc), ae.init(t, e);
}), ul = /* @__PURE__ */ S("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = lc), ae.init(t, e);
}), hl = /* @__PURE__ */ S("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = Oc(e)), ae.init(t, e);
}), dl = /* @__PURE__ */ S("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = Sc), ae.init(t, e);
}), fl = /* @__PURE__ */ S("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = zc(e)), ae.init(t, e);
}), pl = /* @__PURE__ */ S("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = dc), ae.init(t, e);
}), ml = /* @__PURE__ */ S("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = vc), ae.init(t, e);
}), gl = /^[0-9a-fA-F:.]+$/;
function Zo(t) {
  return gl.test(t) ? jo(`http://[${t}]`) : !1;
}
const vl = /* @__PURE__ */ S("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = bc), ae.init(t, e), t._zod.check = (n) => {
    Zo(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), bl = /* @__PURE__ */ S("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = yc), ae.init(t, e);
});
function yl(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, r] = e;
  if (!r)
    return !1;
  const s = Number(r);
  return `${s}` !== r || s < 0 || s > 128 ? !1 : Zo(n);
}
const wl = /* @__PURE__ */ S("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = wc), ae.init(t, e), t._zod.check = (n) => {
    yl(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function Co(t) {
  if (t === "")
    return !0;
  if (/\s/.test(t) || t.length % 4 !== 0)
    return !1;
  try {
    return atob(t), !0;
  } catch {
    return !1;
  }
}
const No = /^[0-9a-zA-Z+/]*={0,2}$/, xl = /* @__PURE__ */ S("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = No), ae.init(t, e), t._zod.check = (n) => {
    Co(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Dr = /^[A-Za-z0-9_-]*$/;
function kl(t) {
  if (!Dr.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (r) => r === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return Co(n);
}
const $l = /* @__PURE__ */ S("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = Dr), ae.init(t, e), t._zod.check = (n) => {
    kl(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), _l = /* @__PURE__ */ S("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = _c), ae.init(t, e);
});
function Ml(t, e = null) {
  try {
    const n = t.split(".");
    if (n.length !== 3)
      return !1;
    const [r] = n;
    if (!r)
      return !1;
    const s = JSON.parse(atob(r));
    return !("typ" in s && s?.typ !== "JWT" || !s.alg || e && (!("alg" in s) || s.alg !== e));
  } catch {
    return !1;
  }
}
const Sl = /* @__PURE__ */ S("$ZodJWT", (t, e) => {
  ae.init(t, e), t._zod.check = (n) => {
    Ml(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Lo = /* @__PURE__ */ S("$ZodNumber", (t, e) => {
  le.init(t, e), t._zod.pattern = Cr, t._zod.parse = (n, r) => {
    if (e.coerce)
      try {
        n.value = Number(n.value);
      } catch {
      }
    const s = n.value;
    if (typeof s == "number" && !Number.isNaN(s) && Number.isFinite(s))
      return n;
    const o = typeof s == "number" ? Number.isNaN(s) ? "NaN" : Number.isFinite(s) ? void 0 : String(s) : void 0;
    return n.issues.push({
      expected: "number",
      code: "invalid_type",
      input: s,
      inst: t,
      ...o ? { received: o } : {}
    }), n;
  };
}), zl = /* @__PURE__ */ S("$ZodNumberFormat", (t, e) => {
  jc.init(t, e), Lo.init(t, e);
}), Ol = /* @__PURE__ */ S("$ZodBoolean", (t, e) => {
  le.init(t, e), t._zod.pattern = Tc, t._zod.parse = (n, r) => {
    if (e.coerce)
      try {
        n.value = !!n.value;
      } catch {
      }
    const s = n.value;
    return typeof s == "boolean" || n.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input: s,
      inst: t
    }), n;
  };
}), El = /* @__PURE__ */ S("$ZodUnknown", (t, e) => {
  le.init(t, e), t._zod.parse = (n) => n;
}), Pl = /* @__PURE__ */ S("$ZodNever", (t, e) => {
  le.init(t, e), t._zod.parse = (n, r) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function Tl(t, e) {
  const n = es(t._zod.def.checks);
  if (!n.length)
    return;
  const r = Math.min(...n.map((o) => o[0])), s = t._zod.parse;
  t._zod.parse = (o, i) => {
    const a = e(o.value);
    if (a > r && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of es(t._zod.def.checks))
        if (a > c && l._zod.def.when(o)) {
          const u = o.issues.length;
          return l._zod.check(o), o.issues[u].continue = !1, ur(o.issues, u, t), o;
        }
    }
    return s(o, i);
  };
}
const Il = (t) => Array.isArray(t) ? t.length : -1;
function is(t, e, n) {
  t.issues.length && e.issues.push(...jt(n, t.issues)), e.value[n] = t.value;
}
const Al = /* @__PURE__ */ S("$ZodArray", (t, e) => {
  le.init(t, e);
  const n = Be.memoizer;
  n?.attach(t), t._zod.parse = (r, s) => {
    const o = r.value;
    if (!Array.isArray(o))
      return r.issues.push({
        expected: "array",
        code: "invalid_type",
        input: o,
        inst: t
      }), r;
    r.value = n ? n.alloc(t, r, Array(o.length), s) : Array(o.length);
    const i = [], a = s?.abortEarly;
    for (let c = 0; c < o.length; c++) {
      const l = o[c], u = e.element._zod.run({
        value: l,
        issues: []
      }, s);
      if (u instanceof Promise)
        i.push(u.then((h) => is(h, r, c)));
      else if (is(u, r, c), a && u.issues.length !== 0 && tt(u))
        break;
    }
    return i.length ? Promise.all(i).then(() => r) : r;
  }, Tl(t, Il);
});
function En(t, e, n, r, s, o) {
  const i = n in r, a = o === "optional";
  if (!(!i && a && s === "optional")) {
    if (t.issues.length) {
      if (s !== void 0 && a && !i)
        return;
      e.issues.push(...jt(n, t.issues));
    }
    if (!i && s === void 0) {
      t.issues.length || e.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: void 0,
        path: [n]
      });
      return;
    }
    t.value === void 0 ? (i || s === "defaulted" && !a) && (e.value[n] = void 0) : e.value[n] = t.value;
  }
}
const Rl = [];
function Do(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), r = n.length ? n : Rl, s = r.length ? [...e, ...r] : e;
  for (const i of s)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const o = ya(t.shape);
  return {
    ...t,
    allKeys: s,
    symbolKeys: r,
    // string-only: handleCatchall matches it against `for...in`, which never yields a symbol
    keySet: new Set(e),
    numKeys: e.length,
    optionalKeys: new Set(o)
  };
}
function Fo(t, e, n, r, s, o, i) {
  const a = [], c = s.keySet, l = s.catchall._zod, u = l.def.type, h = l.optin, d = l.optout;
  let f = 0;
  for (const p in e) {
    if (i && n.issues.length !== f) {
      if (tt(n, f))
        break;
      f = n.issues.length;
    }
    if (c.has(p))
      continue;
    if (p === "__proto__") {
      u === "never" && a.push(p);
      continue;
    }
    if (u === "never") {
      a.push(p);
      continue;
    }
    const m = l.run({ value: e[p], issues: [] }, r);
    m instanceof Promise ? t.push(m.then((x) => En(x, n, p, e, h, d))) : En(m, n, p, e, h, d);
  }
  return a.length && n.issues.push({
    code: "unrecognized_keys",
    keys: a,
    input: e,
    inst: o,
    // Describes the shape of the input, not the validity of the parsed value, so it never aborts. The parse still fails; the schema's own checks just get to run first, and an enclosing intersection can reconcile the key against a sibling operand.
    continue: !0
  }), t.length ? Promise.all(t).then(() => n) : n;
}
const jl = /* @__PURE__ */ S("$ZodObject", (t, e) => {
  le.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), r = n?.get ? n.get.raw : e.shape ?? {};
  if (r) {
    const l = () => {
      const u = { ...r };
      return Object.defineProperty(e, "shape", { value: u }), l.raw = u, u;
    };
    l.raw = r, Object.defineProperty(e, "shape", { get: l });
  }
  const s = Er(() => Do(e));
  se(t, "propValues", (l) => {
    const u = l.def.shape, h = {};
    for (const d in u) {
      const f = u[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(h, d) || wt(h, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          h[d].add(p);
        f.optin !== void 0 && h[d].add(void 0);
      }
    }
    return h;
  });
  const o = Sn, i = e.catchall;
  let a;
  const c = Be.memoizer;
  c?.attach(t), t._zod.parse = (l, u) => {
    a ?? (a = s.value);
    const h = l.value;
    if (!o(h))
      return l.issues.push({
        expected: "object",
        code: "invalid_type",
        input: h,
        inst: t
      }), l;
    l.value = c ? c.alloc(t, l, {}, u) : {};
    const d = [], f = a.shape, p = u?.abortEarly;
    let m = l.issues.length;
    for (const x of a.allKeys) {
      if (p && l.issues.length !== m) {
        if (tt(l, m))
          break;
        m = l.issues.length;
      }
      if (x === "__proto__")
        continue;
      const v = f[x], y = v._zod.optin, k = v._zod.optout, g = v._zod.run({ value: h[x], issues: [] }, u);
      g instanceof Promise ? d.push(g.then((w) => En(w, l, x, h, y, k))) : En(g, l, x, h, y, k);
    }
    return i ? Fo(d, h, l, u, s.value, t, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), Zl = /* @__PURE__ */ S("$ZodObjectJIT", (t, e) => {
  jl.init(t, e);
  const n = t._zod.parse, r = Er(() => Do(e)), s = Be.memoizer, o = (f) => {
    const p = r.value, m = p.symbolKeys, x = new Bc(["payload", "ctx"], { shape: f, inst: t, memo: s, syms: m }), v = (w) => `shape[${w}]._zod.run({ value: input[${w}], issues: [] }, ctx)`, y = (w, $) => `
          let ${w}_ab = false;
          for (let i = 0; i < ${w}.issues.length; i++) {
            const iss = ${w}.issues[i];
            iss.path = iss.path ? [${$}, ...iss.path] : [${$}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${w}_ab = true;
          }
          if (${w}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    x.write("const input = payload.value;");
    const k = /* @__PURE__ */ Object.create(null);
    let g = 0;
    for (const w of p.allKeys)
      k[w] = `key_${g++}`;
    x.write(s ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const w of p.allKeys) {
      if (w === "__proto__")
        continue;
      const $ = k[w], P = typeof w == "symbol" ? `syms[${m.indexOf(w)}]` : ma(w), L = `${P} in input`, W = f[w], U = W?._zod?.optin, j = U !== void 0, V = W?._zod?.optout === "optional";
      if (x.write(`const ${$} = ${v(P)};`), j && V) {
        const K = U === "optional" ? `${$}_present` : `${$}.value !== undefined || ${$}_present`;
        x.write(`
        const ${$}_present = ${L};
        if (!${$}.issues.length || ${$}_present) {
          if (${$}.issues.length) {${y($, P)}
          }

          if (${K}) {
            newResult[${P}] = ${$}.value;
          }
        }

      `);
      } else j ? (x.write(`
        if (${$}.issues.length) {${y($, P)}
        }
      `), U === "defaulted" ? x.write(`newResult[${P}] = ${$}.value;`) : x.write(`
        if (${$}.value !== undefined || ${L}) {
          newResult[${P}] = ${$}.value;
        }
      `)) : x.write(`
        const ${$}_present = ${L};
        if (${$}.issues.length) {${y($, P)}
        }
        if (!${$}_present && !${$}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${P}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${$}_present) {
          newResult[${P}] = ${$}.value;
        }

      `);
    }
    return x.write("payload.value = newResult;"), x.write("return payload;"), x.compile();
  };
  let i;
  const a = Sn, c = !Be.jitless, u = c && va.value, h = e.catchall;
  let d;
  t._zod.parse = (f, p) => {
    d ?? (d = r.value);
    const m = f.value;
    return a(m) ? c && u && p?.async === !1 && p.jitless !== !0 ? (i || (i = o(e.shape)), f = i(f, p), h ? Fo([], m, f, p, d, t, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: t
    }), f);
  };
});
function as(t, e, n, r) {
  for (const o of t)
    if (o.issues.length === 0)
      return e.value = o.value, e;
  const s = t.filter((o) => !tt(o));
  return s.length === 1 ? (e.value = s[0].value, s[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((o) => o.issues.map((i) => mt(i, r, Ye())))
  }), e);
}
const Cl = /* @__PURE__ */ S("$ZodUnion", (t, e) => {
  le.init(t, e), se(t, "optin", (r) => r.def.options.some((s) => s._zod.optin === "defaulted") ? "defaulted" : r.def.options.some((s) => s._zod.optin !== void 0) ? "optional" : void 0), se(t, "optout", (r) => r.def.options.some((s) => s._zod.optout === "optional") ? "optional" : void 0), se(t, "values", (r) => {
    if (r.def.options.every((s) => s._zod.values))
      return new Set(r.def.options.flatMap((s) => Array.from(s._zod.values)));
  }), se(t, "pattern", (r) => {
    if (r.def.options.every((s) => s._zod.pattern)) {
      const s = r.def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${s.map((o) => Pr(o.source)).join("|")})$`);
    }
  });
  const n = e.options.length === 1 ? e.options[0]._zod.run : null;
  t._zod.parse = (r, s) => {
    if (n)
      return n(r, s);
    let o = !1;
    const i = [];
    for (const a of e.options) {
      const c = a._zod.run({
        value: r.value,
        issues: []
      }, s);
      if (c instanceof Promise)
        i.push(c), o = !0;
      else {
        if (c.issues.length === 0)
          return c;
        i.push(c);
      }
    }
    return o ? Promise.all(i).then((a) => as(a, r, t, s)) : as(i, r, t, s);
  };
}), Nl = /* @__PURE__ */ S("$ZodIntersection", (t, e) => {
  le.init(t, e), t._zod.parse = (n, r) => {
    const s = n.value, o = e.left._zod.run({ value: s, issues: [] }, r), i = e.right._zod.run({ value: s, issues: [] }, r);
    return o instanceof Promise || i instanceof Promise ? Promise.all([o, i]).then(([c, l]) => cs(n, c, l)) : cs(n, o, i);
  };
});
function dr(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (Ct(t) && Ct(e)) {
    const n = Object.keys(e), r = Object.keys(t).filter((o) => n.indexOf(o) !== -1), s = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(s, "__proto__") && delete s.__proto__;
    for (const o of r) {
      if (o === "__proto__")
        continue;
      const i = dr(t[o], e[o]);
      if (!i.valid)
        return {
          valid: !1,
          mergeErrorPath: [o, ...i.mergeErrorPath]
        };
      s[o] = i.data;
    }
    return { valid: !0, data: s };
  }
  if (Array.isArray(t) && Array.isArray(e)) {
    if (t.length !== e.length)
      return { valid: !1, mergeErrorPath: [] };
    const n = [];
    for (let r = 0; r < t.length; r++) {
      const s = t[r], o = e[r], i = dr(s, o);
      if (!i.valid)
        return {
          valid: !1,
          mergeErrorPath: [r, ...i.mergeErrorPath]
        };
      n.push(i.data);
    }
    return { valid: !0, data: n };
  }
  return { valid: !1, mergeErrorPath: [] };
}
function cs(t, e, n) {
  const r = /* @__PURE__ */ new Map();
  let s;
  const o = /* @__PURE__ */ new Map(), i = (l, u) => {
    let h;
    if (l.code === "unrecognized_keys" && !l.path?.length)
      s ?? (s = l), h = l.keys;
    else if (l.code === "invalid_key" && l.origin === "record" && l.path?.length === 1) {
      const d = String(l.path[0]);
      o.has(d) || o.set(d, l), h = [d];
    } else
      return !1;
    for (const d of h)
      r.has(d) || r.set(d, {}), r.get(d)[u] = !0;
    return !0;
  };
  for (const l of e.issues)
    i(l, "l") || t.issues.push(l);
  for (const l of n.issues)
    i(l, "r") || t.issues.push(l);
  const a = [...r].filter(([, l]) => l.l && l.r).map(([l]) => l);
  if (a.length) {
    const l = s ? a.filter((u) => s.keys.includes(u)) : [];
    l.length && t.issues.push({ ...s, keys: l });
    for (const u of a)
      !l.includes(u) && o.has(u) && t.issues.push(o.get(u));
  }
  const c = dr(e.value, n.value);
  if (!c.valid) {
    if (tt(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const Ll = /* @__PURE__ */ S("$ZodRecord", (t, e) => {
  le.init(t, e);
  const n = Be.memoizer;
  n?.attach(t), t._zod.parse = (r, s) => {
    const o = r.value;
    if (!Ct(o))
      return r.issues.push({
        expected: "record",
        code: "invalid_type",
        input: o,
        inst: t
      }), r;
    const i = [], a = e.keyType._zod.values;
    if (a && !e.partial) {
      r.value = n ? n.alloc(t, r, {}, s) : {};
      const c = /* @__PURE__ */ new Set();
      for (const u of a)
        if (typeof u == "string" || typeof u == "number" || typeof u == "symbol") {
          if (c.add(typeof u == "number" ? u.toString() : u), u === "__proto__")
            continue;
          const h = e.keyType._zod.run({ value: u, issues: [] }, s);
          if (h instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          if (h.issues.length) {
            r.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: h.issues.map((p) => mt(p, s, Ye())),
              input: u,
              path: [u],
              inst: t
            });
            continue;
          }
          const d = h.value;
          if (d === "__proto__")
            continue;
          const f = e.valueType._zod.run({ value: o[u], issues: [] }, s);
          f instanceof Promise ? i.push(f.then((p) => {
            p.issues.length && r.issues.push(...jt(u, p.issues)), r.value[d] = p.value;
          })) : (f.issues.length && r.issues.push(...jt(u, f.issues)), r.value[d] = f.value);
        }
      let l;
      for (const u in o)
        if (!c.has(u))
          if (e.mode === "loose") {
            if (u === "__proto__")
              continue;
            r.value[u] = o[u];
          } else
            l = l ?? [], l.push(u);
      l && l.length > 0 && r.issues.push({
        code: "unrecognized_keys",
        input: o,
        inst: t,
        keys: l,
        continue: !0
      });
    } else {
      r.value = n ? n.alloc(t, r, {}, s) : {};
      let c;
      for (const l of Reflect.ownKeys(o)) {
        if (l === "__proto__" || !Object.prototype.propertyIsEnumerable.call(o, l))
          continue;
        let u = e.keyType._zod.run({ value: l, issues: [] }, s);
        if (u instanceof Promise)
          throw new Error("Async schemas not supported in object keys currently");
        if (typeof l == "string" && Cr.test(l) && u.issues.length) {
          const p = e.keyType._zod.run({ value: Number(l), issues: [] }, s);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (u = p);
        }
        if (u.issues.length) {
          e.mode === "loose" ? r.value[l] = o[l] : a ? (c = c ?? [], c.push(l)) : r.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: u.issues.map((p) => mt(p, s, Ye())),
            input: l,
            path: [l],
            inst: t
          });
          continue;
        }
        const d = u.value;
        if (d === "__proto__")
          continue;
        const f = e.valueType._zod.run({ value: o[l], issues: [] }, s);
        f instanceof Promise ? i.push(f.then((p) => {
          p.issues.length && r.issues.push(...jt(l, p.issues)), r.value[d] = p.value;
        })) : (f.issues.length && r.issues.push(...jt(l, f.issues)), r.value[d] = f.value);
      }
      c && c.length > 0 && r.issues.push({
        code: "unrecognized_keys",
        input: o,
        inst: t,
        keys: c,
        continue: !0
      });
    }
    return i.length ? Promise.all(i).then(() => r) : r;
  };
}), Dl = /* @__PURE__ */ S("$ZodEnum", (t, e) => {
  le.init(t, e);
  const n = cr(e.entries), r = new Set(n);
  t._zod.values = r, se(t, "pattern", (s) => {
    const o = cr(s.def.entries).filter((i) => ba.has(typeof i));
    return new RegExp(o.length ? `^(${o.map((i) => Nt(i.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (s, o) => {
    const i = s.value;
    return r.has(i) || s.issues.push({
      code: "invalid_value",
      values: n,
      input: i,
      inst: t
    }), s;
  };
}), Fl = /* @__PURE__ */ S("$ZodLiteral", (t, e) => {
  le.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, se(t, "pattern", (r) => {
    const s = r.def.values;
    return new RegExp(s.length ? `^(${s.map((o) => typeof o == "string" ? Nt(o) : o ? Nt(o.toString()) : String(o)).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (r, s) => {
    const o = r.value;
    return n.has(o) || r.issues.push({
      code: "invalid_value",
      values: e.values,
      input: o,
      inst: t
    }), r;
  };
}), Ul = /* @__PURE__ */ S("$ZodTransform", (t, e) => {
  le.init(t, e), t._zod.optin = "optional", Be.memoizer?.guard(t), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      throw new zo(t.constructor.name);
    const s = e.transform(n.value, n);
    if (r.async)
      return (s instanceof Promise ? s : Promise.resolve(s)).then((i) => (n.value = i, n));
    if (s instanceof Promise)
      throw new Mt();
    return n.value = s, n;
  };
});
function ls(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const Uo = /* @__PURE__ */ S("$ZodOptional", (t, e) => {
  le.init(t, e), se(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", se(t, "values", (n) => {
    const r = n.def.innerType._zod.values;
    return r ? /* @__PURE__ */ new Set([...r, void 0]) : void 0;
  }), se(t, "pattern", (n) => {
    const r = n.def.innerType._zod.pattern;
    return r ? new RegExp(`^(${Pr(r.source)})?$`) : void 0;
  }), t._zod.parse = (n, r) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const s = e.innerType._zod.run({ value: n.value, issues: [] }, r);
      return s instanceof Promise ? s.then((o) => ls(n, o)) : ls(n, s);
    }
    return e.innerType._zod.run(n, r);
  };
}), Gl = /* @__PURE__ */ S("$ZodExactOptional", (t, e) => {
  Uo.init(t, e), se(t, "values", (n) => n.def.innerType._zod.values), se(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, r) => e.innerType._zod.run(n, r);
}), Wl = /* @__PURE__ */ S("$ZodNullable", (t, e) => {
  le.init(t, e), se(t, "optin", (n) => n.def.innerType._zod.optin), se(t, "optout", (n) => n.def.innerType._zod.optout), se(t, "pattern", (n) => {
    const r = n.def.innerType._zod.pattern;
    return r ? new RegExp(`^(${Pr(r.source)}|null)$`) : void 0;
  }), se(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, r) => n.value === null ? n : e.innerType._zod.run(n, r);
}), Hl = /* @__PURE__ */ S("$ZodDefault", (t, e) => {
  le.init(t, e), t._zod.optin = "defaulted", se(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      return e.innerType._zod.run(n, r);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const s = e.innerType._zod.run(n, r);
    return s instanceof Promise ? s.then((o) => us(o, e)) : us(s, e);
  };
});
function us(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const Bl = /* @__PURE__ */ S("$ZodPrefault", (t, e) => {
  le.init(t, e), t._zod.optin = "defaulted", se(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, r) => (r.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, r));
}), Vl = /* @__PURE__ */ S("$ZodNonOptional", (t, e) => {
  le.init(t, e), se(t, "values", (n) => {
    const r = n.def.innerType._zod.values;
    return r ? new Set([...r].filter((s) => s !== void 0)) : void 0;
  }), t._zod.parse = (n, r) => {
    const s = e.innerType._zod.run(n, r);
    return s instanceof Promise ? s.then((o) => hs(o, t)) : hs(s, t);
  };
});
function hs(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function ds(t, e, n, r) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((s) => mt(s, r, Ye()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const Jl = /* @__PURE__ */ S("$ZodCatch", (t, e) => {
  le.init(t, e), se(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), se(t, "optout", (n) => n.def.innerType._zod.optout), se(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      return e.innerType._zod.run(n, r);
    const s = e.innerType._zod.run({ value: n.value, issues: [] }, r);
    return s instanceof Promise ? s.then((o) => ds(n, o, e, r)) : ds(n, s, e, r);
  };
}), Kl = /* @__PURE__ */ S("$ZodPipe", (t, e) => {
  le.init(t, e), se(t, "values", (n) => n.def.in._zod.values), se(t, "optin", (n) => n.def.in._zod.optin), se(t, "optout", (n) => n.def.out._zod.optout), se(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, r) => {
    if (r.direction === "backward") {
      const o = e.out._zod.run(n, r);
      return o instanceof Promise ? o.then((i) => un(i, e.in, r)) : un(o, e.in, r);
    }
    const s = e.in._zod.run(n, r);
    return s instanceof Promise ? s.then((o) => un(o, e.out, r)) : un(s, e.out, r);
  };
});
function un(t, e, n) {
  return t.issues.some((r) => r.code !== "unrecognized_keys") ? (t.aborted = !0, t) : e._zod.run({ value: t.value, issues: t.issues }, n);
}
const ql = /* @__PURE__ */ S("$ZodReadonly", (t, e) => {
  le.init(t, e), se(t, "propValues", (n) => n.def.innerType._zod.propValues), se(t, "values", (n) => n.def.innerType._zod.values), se(t, "optin", (n) => n.def.innerType?._zod?.optin), se(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      return e.innerType._zod.run(n, r);
    const s = e.innerType._zod.run(n, r);
    return s instanceof Promise ? s.then(fs) : fs(s);
  };
});
function fs(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const Yl = /* @__PURE__ */ S("$ZodCustom", (t, e) => {
  Ee.init(t, e), le.init(t, e), t._zod.parse = (n, r) => n, t._zod.check = (n) => {
    const r = n.value, s = e.fn(r);
    if (s instanceof Promise)
      return s.then((o) => ps(o, n, r, t));
    ps(s, n, r, t);
  };
});
function ps(t, e, n, r) {
  if (!t) {
    const s = {
      code: "custom",
      input: n,
      inst: r,
      // incorporates params.error into issue reporting
      path: [...r._zod.def.path ?? []],
      // incorporates params.error into issue reporting
      continue: !r._zod.def.abort
      // params: inst._zod.def.params,
    };
    r._zod.def.params && (s.params = r._zod.def.params), e.issues.push(nn(s));
  }
}
class Xl extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const fr = "~memo", ms = [];
function Go(t) {
  return t !== null && typeof t == "object";
}
function Yn(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const Wo = /* @__PURE__ */ new WeakMap(), Vt = 0, kn = 1, Yt = 2;
function $n(t, e, n) {
  const r = Wo.get(t);
  if (r !== void 0)
    return r ? Yt : Vt;
  if (e.has(t))
    return Yt;
  e.add(t);
  let s = Vt;
  const o = (u) => {
    if (s !== Yt && u?._zod) {
      const h = $n(u, e);
      h > s && (s = h);
    }
  }, i = (u, h) => {
    let d = Vt;
    for (const f of Reflect.ownKeys(u)) {
      const p = Object.getOwnPropertyDescriptor(u, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? kn : p.value?._zod ? $n(p.value, e) : Vt;
      m > d && (d = m);
    }
    return d;
  }, a = (u) => {
    u > s && (s = u);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const u = vo(c);
      a(u ? i(u) : kn), o(c.catchall);
      break;
    }
    case "array":
      o(c.element);
      break;
    case "tuple":
      for (const u of c.items)
        o(u);
      o(c.rest);
      break;
    case "record":
    case "map":
      o(c.keyType), o(c.valueType);
      break;
    case "set":
      o(c.valueType);
      break;
    case "union":
      for (const u of c.options)
        o(u);
      break;
    case "intersection":
      o(c.left), o(c.right);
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
      o(c.innerType);
      break;
    case "pipe":
      o(c.in), o(c.out);
      break;
    case "function":
      o(c.input), o(c.output);
      break;
    // `$ZodLazy` caches its inner on the def, so a resolved edge is followed exactly
    case "lazy": {
      const u = c._cachedInner ?? void 0;
      a(u ? $n(u, e) : kn);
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
      for (const u in c) {
        const h = Object.getOwnPropertyDescriptor(c, u);
        if (!h || h.get)
          continue;
        const d = h.value;
        if (!(!d || typeof d != "object")) {
          if (d._zod)
            o(d);
          else if (Array.isArray(d))
            for (const f of d)
              o(f);
        }
      }
  }
  return e.delete(t), Ql(t, s);
}
function Ql(t, e) {
  return e !== kn && Wo.set(t, e === Yt), e;
}
function eu(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let hn;
const dn = [], tu = {
  alloc(t, e, n) {
    const r = hn;
    if (!r)
      return n;
    hn = void 0;
    const s = { value: n, issues: null };
    return r.set(e.value, s), dn.push(s), n;
  },
  guard(t) {
    var e;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const n = t._zod.parse, r = (s, o) => {
        if (o.direction !== "backward" && ru(o, s.value))
          throw new Xl();
        return n(s, o);
      };
      t._zod.parse = r, t._zod.run === n && (t._zod.run = r);
    });
  },
  attach(t) {
    var e;
    let n, r = !1, s, o;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const i = t._zod.parse, a = (c, l) => {
        if (n === void 0) {
          const v = $n(t, /* @__PURE__ */ new Set());
          if (v === Vt)
            return t._zod.parse = i, t._zod.run === a && (t._zod.run = i), i(c, l);
          v === Yt || r ? n = !0 : r = !0;
        }
        const u = c.value;
        if (!Go(u))
          return i(c, l);
        let h = l[fr];
        h || (h = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[fr] = h);
        let d;
        s === l ? d = o : (d = eu(h, t), s = l, o = d);
        const f = d.get(u);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...Yn(f.issues)) : (c.memo = !0, h.backEdges ?? (h.backEdges = /* @__PURE__ */ new WeakSet()), h.backEdges.add(f.value)), c;
        hn = d;
        const p = dn.length, m = i(c, l);
        hn = void 0;
        const x = dn.length > p ? dn.pop() : void 0;
        return m instanceof Promise ? m.then((v) => (x && (x.issues = v.issues.length ? Yn(v.issues) : ms), v)) : (x && (x.issues = m.issues.length ? Yn(m.issues) : ms), m);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function nu() {
  return tu;
}
function ru(t, e) {
  const n = t[fr]?.backEdges;
  return n !== void 0 && Go(e) && n.has(e);
}
const su = () => {
  const t = {
    string: { unit: "characters", verb: "to have" },
    file: { unit: "bytes", verb: "to have" },
    array: { unit: "items", verb: "to have" },
    set: { unit: "items", verb: "to have" },
    map: { unit: "entries", verb: "to have" }
  };
  function e(o) {
    return t[o] ?? null;
  }
  const n = {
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
  }, r = {
    // Compatibility: "nan" -> "NaN" for display
    nan: "NaN"
    // All other type names omitted - they fall back to raw values via ?? operator
  };
  function s(o, i) {
    return o === "number" && typeof i == "number" && !Number.isFinite(i) ? String(i) : r[o] ?? o;
  }
  return (o) => {
    switch (o.code) {
      case "invalid_type": {
        const i = s(o.expected), a = Ea(o.input), c = s(a, o.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return o.values.length === 1 ? `Invalid input: expected ${ko(o.values[0])}` : `Invalid option: expected one of ${Xr(o.values, "|")}`;
      case "too_big": {
        const i = o.exact ? "exactly " : o.inclusive ? "<=" : "<", a = e(o.origin);
        return a ? `Too big: expected ${o.origin ?? "value"} to have ${i}${o.maximum.toString()} ${a.unit ?? "elements"}` : `Too big: expected ${o.origin ?? "value"} to be ${i}${o.maximum.toString()}`;
      }
      case "too_small": {
        const i = o.exact ? "exactly " : o.inclusive ? ">=" : ">", a = e(o.origin);
        return a ? `Too small: expected ${o.origin} to have ${i}${o.minimum.toString()} ${a.unit}` : `Too small: expected ${o.origin} to be ${i}${o.minimum.toString()}`;
      }
      case "invalid_format": {
        const i = o;
        return i.format === "starts_with" ? `Invalid string: must start with "${i.prefix}"` : i.format === "ends_with" ? `Invalid string: must end with "${i.suffix}"` : i.format === "includes" ? `Invalid string: must include "${i.includes}"` : i.format === "regex" ? `Invalid string: must match pattern ${i.pattern}` : `Invalid ${n[i.format] ?? o.format}`;
      }
      case "not_multiple_of":
        return `Invalid number: must be a multiple of ${o.divisor}`;
      case "unrecognized_keys":
        return `Unrecognized key${o.keys.length > 1 ? "s" : ""}: ${Xr(o.keys, ", ")}`;
      case "invalid_key":
        return `Invalid key in ${o.origin}`;
      case "invalid_union":
        return o.options && Array.isArray(o.options) && o.options.length > 0 ? `Invalid discriminator value. Expected ${o.options.map((a) => `'${a}'`).join(" | ")}` : o.inclusive === !1 ? "Invalid input: more than one option matched" : "Invalid input";
      case "invalid_element":
        return `Invalid value in ${o.origin}`;
      default:
        return "Invalid input";
    }
  };
};
function ou() {
  return {
    localeError: su()
  };
}
var gs;
class iu {
  constructor() {
    this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map();
  }
  add(e, ...n) {
    const r = n[0];
    return this._map.set(e, r), r && typeof r == "object" && "id" in r && this._idmap.set(r.id, e), this;
  }
  clear() {
    return this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map(), this;
  }
  remove(e) {
    const n = this._map.get(e);
    return n && typeof n == "object" && "id" in n && this._idmap.delete(n.id), this._map.delete(e), this;
  }
  get(e) {
    const n = e._zod.parent;
    if (n) {
      const r = { ...this.get(n) ?? {} };
      delete r.id;
      const s = { ...r, ...this._map.get(e) };
      return Object.keys(s).length ? s : void 0;
    }
    return this._map.get(e);
  }
  has(e) {
    return this._map.has(e);
  }
}
function au() {
  return new iu();
}
(gs = globalThis).__zod_globalRegistry ?? (gs.__zod_globalRegistry = au());
const Jt = globalThis.__zod_globalRegistry;
function Ho(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function cu(t, e) {
  return new t(Ho({ type: "string", ...H(e) }));
}
// @__NO_SIDE_EFFECTS__
function lu(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function uu(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function hu(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function du(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function fu(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function pu(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function mu(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function gu(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function vu(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function bu(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function yu(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function wu(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function xu(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ku(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function $u(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function _u(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Mu(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Su(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function zu(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ou(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Eu(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Pu(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Tu(t, e) {
  return new t({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Iu(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Au(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ru(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ju(t, e) {
  return new t(Ho({ type: "number", checks: [], ...H(e) }));
}
// @__NO_SIDE_EFFECTS__
function Zu(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Cu(t, e) {
  return new t({
    type: "boolean",
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Nu(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function Lu(t, e) {
  return new t({
    type: "never",
    ...H(e)
  });
}
// @__NO_SIDE_EFFECTS__
function vs(t, e) {
  return new Po({
    check: "less_than",
    ...H(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Xn(t, e) {
  return new Po({
    check: "less_than",
    ...H(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function bs(t, e) {
  return new To({
    check: "greater_than",
    ...H(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Qn(t, e) {
  return new To({
    check: "greater_than",
    ...H(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function ys(t, e) {
  return new Rc({
    check: "multiple_of",
    ...H(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function Bo(t, e) {
  return new Zc({
    check: "max_length",
    ...H(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Pn(t, e) {
  return new Cc({
    check: "min_length",
    ...H(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Vo(t, e) {
  return new Nc({
    check: "length_equals",
    ...H(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function Du(t, e) {
  return new Lc({
    check: "string_format",
    format: "regex",
    ...H(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function Fu(t) {
  return new Dc({
    check: "string_format",
    format: "lowercase",
    ...H(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Uu(t) {
  return new Fc({
    check: "string_format",
    format: "uppercase",
    ...H(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Gu(t, e) {
  return new Uc({
    check: "string_format",
    format: "includes",
    ...H(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function Wu(t, e) {
  return new Gc({
    check: "string_format",
    format: "starts_with",
    ...H(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Hu(t, e) {
  return new Wc({
    check: "string_format",
    format: "ends_with",
    ...H(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Gt(t) {
  return new Hc({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function Bu(t) {
  return /* @__PURE__ */ Gt((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function Vu() {
  return /* @__PURE__ */ Gt((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function Ju() {
  return /* @__PURE__ */ Gt((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Ku() {
  return /* @__PURE__ */ Gt((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function qu() {
  return /* @__PURE__ */ Gt((t) => ga(t));
}
// @__NO_SIDE_EFFECTS__
function Yu(t, e, n) {
  return new t({
    type: "array",
    element: e,
    // get element() {
    //   return element;
    // },
    ...H(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Xu(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...H(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Qu(t, e) {
  const n = /* @__PURE__ */ eh((r) => (r.addIssue = (s) => {
    if (typeof s == "string")
      r.issues.push(nn(s, r.value, n._zod.def));
    else {
      const o = s;
      o.fatal && (o.continue = !1), o.code ?? (o.code = "custom"), "input" in o || (o.input = r.value), o.inst ?? (o.inst = n), o.continue ?? (o.continue = !n._zod.def.abort), r.issues.push(nn(o));
    }
  }, t(r.value, r)), e);
  return n;
}
// @__NO_SIDE_EFFECTS__
function eh(t, e) {
  const n = new Ee({
    check: "custom",
    ...H(e)
  });
  return n._zod.check = t, n;
}
function Xt(t, ...e) {
  for (const n of e)
    for (const r of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, r) && wt(t, r, n[r]);
  return t;
}
function Jo(t) {
  let e = t?.target ?? "draft-2020-12";
  return e === "draft-4" && (e = "draft-04"), e === "draft-7" && (e = "draft-07"), {
    processors: t.processors ?? {},
    metadataRegistry: t?.metadata ?? Jt,
    target: e,
    unrepresentable: t?.unrepresentable ?? "throw",
    override: t?.override ?? (() => {
    }),
    io: t?.io ?? "output",
    counter: 0,
    seen: /* @__PURE__ */ new Map(),
    sharedDefsExtractedFor: void 0,
    sharedEmitDoneFor: void 0,
    cycles: t?.cycles ?? "ref",
    reused: t?.reused ?? "inline",
    intersections: [],
    deferred: [],
    external: t?.external ?? void 0
  };
}
function vt(t, e, n, r, s) {
  const o = typeof e.unrepresentable == "function" ? e.unrepresentable({ zodSchema: t, path: r.path, message: s }) : e.unrepresentable;
  if (o === "any")
    return !1;
  if (o === void 0 || o === "throw")
    throw new Error(s);
  return Object.assign(n, o), !0;
}
function ve(t, e, n = { path: [], schemaPath: [] }) {
  var r;
  const s = t._zod.def, o = e.seen.get(t);
  if (o)
    return o.count++, n.schemaPath.includes(t) && (o.cycle = n.path), o.schema;
  const i = { schema: {}, count: 1, cycle: void 0, path: n.path };
  e.seen.set(t, i), e.sharedDefsExtractedFor = void 0, e.sharedEmitDoneFor = void 0;
  const a = t._zod.toJSONSchema?.();
  if (a)
    i.schema = a;
  else {
    const u = {
      ...n,
      schemaPath: [...n.schemaPath, t],
      path: n.path
    };
    if (t._zod.processJSONSchema)
      t._zod.processJSONSchema(e, i.schema, u);
    else {
      const d = i.schema, f = e.processors[s.type];
      if (!f)
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${s.type}`);
      f(t, e, d, u);
    }
    const h = t._zod.parent;
    h && (i.ref || (i.ref = h), ve(h, e, u), e.seen.get(h).isParent = !0);
  }
  const c = e.metadataRegistry.get(t);
  return c && Xt(i.schema, c), e.io === "input" && Se(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((r = i.schema).default ?? (r.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function ws(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function Ko(t, e) {
  const n = t.seen.get(e);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  if (t.external && t.sharedDefsExtractedFor === t.external)
    return;
  const r = /* @__PURE__ */ new Map();
  for (const i of t.seen.entries()) {
    const a = t.metadataRegistry.get(i[0])?.id;
    if (a) {
      const c = r.get(a);
      if (c && c !== i[0])
        throw new Error(`Duplicate schema id "${a}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      r.set(a, i[0]);
    }
  }
  const s = (i) => {
    const a = t.target === "draft-2020-12" ? "$defs" : "definitions";
    if (t.external) {
      const h = t.external.registry.get(i[0])?.id, d = t.external.uri ?? ((p) => p);
      if (h)
        return { ref: d(h) };
      const f = i[1].defId ?? i[1].schema.id ?? `schema${t.counter++}`;
      return i[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${ws(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const u = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: u, ref: l + ws(u) };
  }, o = (i) => {
    if (i[1].schema.$ref)
      return;
    const a = i[1], { ref: c, defId: l } = s(i);
    a.def = { ...a.schema }, l && (a.defId = l);
    const u = a.schema;
    for (const h in u)
      delete u[h];
    u.$ref = c;
  };
  if (t.cycles === "throw")
    for (const i of t.seen.entries()) {
      const a = i[1];
      if (a.cycle)
        throw new Error(`Cycle detected: #/${a.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
    }
  for (const i of t.seen.entries()) {
    const a = i[1];
    if (e === i[0]) {
      o(i);
      continue;
    }
    if (t.external) {
      const l = t.external.registry.get(i[0])?.id;
      if (e !== i[0] && l) {
        o(i);
        continue;
      }
    }
    if (t.metadataRegistry.get(i[0])?.id) {
      o(i);
      continue;
    }
    if (a.cycle) {
      o(i);
      continue;
    }
    a.count > 1 && t.reused === "ref" && o(i);
  }
  t.external && (t.sharedDefsExtractedFor = t.external);
}
function qo(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const r of e) {
    if (!r || typeof r != "object")
      return;
    qo(r);
    const s = Object.keys(r);
    if (s.length !== 1 || s[0] !== "type")
      return;
    const o = r.type;
    for (const i of Array.isArray(o) ? o : [o]) {
      if (typeof i != "string")
        return;
      n.includes(i) || n.push(i);
    }
  }
  delete t.anyOf, t.type = n.length === 1 ? n[0] : n;
}
const Yo = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), xs = ["oneOf", "anyOf"];
function ks(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function pr(t) {
  const e = [];
  for (const o of t) {
    if (typeof o != "object" || o.type !== "object")
      return null;
    for (const i in o)
      if (!Yo.has(i))
        return null;
    e.push(o);
  }
  const n = {}, r = /* @__PURE__ */ new Set();
  for (const o of e) {
    for (const i in o.properties) {
      if (Object.prototype.hasOwnProperty.call(n, i))
        continue;
      const a = [];
      for (const l of e) {
        const u = l.properties?.[i] ?? ks(l);
        u != null && (a.some((h) => JSON.stringify(h) === JSON.stringify(u)) || a.push(u));
      }
      const c = a.length === 1 ? a[0] : pr(a) ?? { allOf: a };
      wt(n, i, c);
    }
    for (const i of o.required ?? [])
      r.add(i);
  }
  const s = { type: "object", properties: n };
  if (r.size && (s.required = [...r]), e.every((o) => o.additionalProperties === !1))
    s.additionalProperties = !1;
  else {
    const o = [];
    for (const i of e) {
      const a = ks(i);
      a && !o.some((c) => JSON.stringify(c) === JSON.stringify(a)) && o.push(a);
    }
    o.length === 1 ? s.additionalProperties = o[0] : o.length > 1 && (s.additionalProperties = { allOf: o });
  }
  return s;
}
function th(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const s of Yo)
    if (s in t)
      return;
  const n = e.filter((s) => xs.some((o) => Array.isArray(s[o])));
  let r = null;
  if (!n.length)
    r = pr(e);
  else {
    const s = n[0], o = xs.find((c) => Array.isArray(s[c]));
    if (Object.keys(s).length !== 1)
      return;
    const i = e.filter((c) => c !== s), a = s[o].map((c) => pr([...i, c]));
    if (a.some((c) => !c))
      return;
    r = { [o]: a };
  }
  r && (delete t.allOf, Xt(t, r));
}
function Xo(t, e) {
  const n = t.seen.get(e);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const r = (a) => {
    const c = t.seen.get(a);
    if (c.ref === null)
      return;
    const l = c.def ?? c.schema, u = { ...l }, h = c.ref;
    if (c.ref = null, h) {
      r(h);
      const f = t.seen.get(h), p = f.schema;
      if (p.$ref && (t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(p)) : Xt(l, p), Xt(l, u), a._zod.parent === h)
        for (const x in l)
          x === "$ref" || x === "allOf" || x in u || delete l[x];
      if (p.$ref && f.def)
        for (const x in l)
          x === "$ref" || x === "allOf" || x in f.def && JSON.stringify(l[x]) === JSON.stringify(f.def[x]) && delete l[x];
    }
    const d = a._zod.parent;
    if (d && d !== h) {
      r(d);
      const f = t.seen.get(d);
      if (f?.schema.$ref && (l.$ref = f.schema.$ref, f.def))
        for (const p in l)
          p === "$ref" || p === "allOf" || p in f.def && JSON.stringify(l[p]) === JSON.stringify(f.def[p]) && delete l[p];
    }
    t.override({
      zodSchema: a,
      jsonSchema: l,
      path: c.path ?? []
    });
  };
  if (!t.external || t.sharedEmitDoneFor !== t.external) {
    for (const a of [...t.seen.entries()].reverse())
      r(a[0]);
    if (t.target !== "openapi-3.0")
      for (const a of t.seen.entries())
        qo(a[1].def ?? a[1].schema);
    for (const a of t.deferred)
      a();
    if (t.intersections.length) {
      const a = /* @__PURE__ */ new Map();
      for (const c of t.seen.values())
        for (const l of [c.schema, c.def]) {
          const u = l?.allOf;
          if (!Array.isArray(u))
            continue;
          const h = a.get(u);
          h ? h.push(l) : a.set(u, [l]);
        }
      for (const c of t.intersections)
        for (const l of a.get(c) ?? [])
          th(l);
    }
  }
  const s = {};
  if (t.target === "draft-2020-12" ? s.$schema = "https://json-schema.org/draft/2020-12/schema" : t.target === "draft-07" ? s.$schema = "http://json-schema.org/draft-07/schema#" : t.target === "draft-04" ? s.$schema = "http://json-schema.org/draft-04/schema#" : t.target, t.external?.uri) {
    const a = t.external.registry.get(e)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    s.$id = t.external.uri(a);
  }
  Xt(s, n.defId ? n.schema : n.def ?? n.schema);
  const o = t.metadataRegistry.get(e)?.id;
  o !== void 0 && s.id === o && delete s.id;
  const i = t.external?.defs ?? {};
  if (!t.external || t.sharedEmitDoneFor !== t.external)
    for (const a of t.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, wt(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? s.$defs = i : s.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(s));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: Tn(e, "input", t.processors),
          output: Tn(e, "output", t.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function Se(t, e) {
  const n = e ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(t))
    return !1;
  n.seen.add(t);
  const r = t._zod.def;
  if (r.type === "transform")
    return !0;
  if (r.type === "array")
    return Se(r.element, n);
  if (r.type === "set")
    return Se(r.valueType, n);
  if (r.type === "lazy")
    return Se(r.getter(), n);
  if (r.type === "promise" || r.type === "optional" || r.type === "nonoptional" || r.type === "nullable" || r.type === "readonly" || r.type === "default" || r.type === "prefault" || r.type === "catch")
    return Se(r.innerType, n);
  if (r.type === "intersection")
    return Se(r.left, n) || Se(r.right, n);
  if (r.type === "record" || r.type === "map")
    return Se(r.keyType, n) || Se(r.valueType, n);
  if (r.type === "pipe")
    return t._zod.traits.has("$ZodCodec") ? !0 : Se(r.in, n) || Se(r.out, n);
  if (r.type === "object") {
    for (const s in r.shape)
      if (Se(r.shape[s], n))
        return !0;
    return !1;
  }
  if (r.type === "union") {
    for (const s of r.options)
      if (Se(s, n))
        return !0;
    return !1;
  }
  if (r.type === "tuple") {
    for (const s of r.items)
      if (Se(s, n))
        return !0;
    return !!(r.rest && Se(r.rest, n));
  }
  return !1;
}
const nh = (t, e = {}) => (n) => {
  const r = Jo({ ...n, processors: e });
  return ve(t, r), Ko(r, t), Xo(r, t);
}, Tn = (t, e, n = {}) => (r) => {
  const { libraryOptions: s, target: o } = r ?? {}, i = Jo({ ...s ?? {}, target: o, io: e, processors: n });
  return ve(t, i), Ko(i, t), Xo(i, t);
}, Lt = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, Dt = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, $s = (t, e) => {
  Lt(t, "minimum", e), Dt(t, "maximum", e);
}, Qo = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, ei = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, ti = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, ni = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, _s = (t, e) => Lt(t, "minimum", e.minimum), Ms = (t, e) => Dt(t, "maximum", e.maximum), Ss = (t) => (e, n) => {
  ni(e, n.format);
  const [r, s] = t[n.format];
  Lt(e, "minimum", r), Dt(e, "maximum", s);
}, rh = {
  greater_than: (t, e) => Lt(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => Dt(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => Qo(t, e.value),
  number_format: Ss($o),
  bigint_format: Ss(wa),
  min_length: _s,
  max_length: Ms,
  length_equals: (t, e) => $s(t, e.length),
  min_size: _s,
  max_size: Ms,
  size_equals: (t, e) => $s(t, e.size),
  string_format: (t, e) => {
    ni(t, e.format), e.pattern && ei(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => ti(t, e.mime)
};
function He(t) {
  const e = {}, n = t._zod.def, r = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const o of r)
    rh[o._zod.def.check]?.(e, o._zod.def);
  const s = t._zod.bag;
  s.minimum !== void 0 && Lt(e, "minimum", s.minimum), s.exclusiveMinimum !== void 0 && Lt(e, "exclusiveMinimum", s.exclusiveMinimum), s.maximum !== void 0 && Dt(e, "maximum", s.maximum), s.exclusiveMaximum !== void 0 && Dt(e, "exclusiveMaximum", s.exclusiveMaximum), s.multipleOf !== void 0 && Qo(e, s.multipleOf), s.format !== void 0 && (e.format ?? (e.format = s.format), s.format.includes("int") && (e.isInt = !0)), s.mime && ti(e, s.mime);
  for (const o of s.patterns ?? [])
    ei(e, o);
  return e;
}
const sh = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, oh = /* @__PURE__ */ new Map([
  [No, xc],
  [Dr, kc]
]), ri = (t) => oh.get(t) ?? t, ih = (t, e, n, r) => {
  const s = n;
  s.type = "string";
  const { minimum: o, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: u } = He(t);
  if (typeof o == "number" && (s.minLength = o), typeof i == "number" && (s.maxLength = i), a && (s.format = sh[a] ?? a, s.format === "" && delete s.format, (a === "time" || u) && delete s.format), l && (s.contentEncoding = l), c && c.size > 0) {
    const h = [...c].map(ri);
    h.length === 1 ? s.pattern = h[0].source : h.length > 1 && (s.allOf = [
      ...h.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, ah = (t, e, n, r) => {
  const s = n, { minimum: o, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: u } = He(t);
  s.type = u ? "integer" : "number";
  const h = typeof l == "number" && l >= (o ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), f = e.target === "draft-04" || e.target === "openapi-3.0";
  if (h ? f ? (s.minimum = l, s.exclusiveMinimum = !0) : s.exclusiveMinimum = l : typeof o == "number" && (s.minimum = o), d ? f ? (s.maximum = c, s.exclusiveMaximum = !0) : s.exclusiveMaximum = c : typeof i == "number" && (s.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const v of a)
      Number.isFinite(v) && v !== 0 ? p.add(Math.abs(v)) : vt(t, e, s, r, `A multipleOf divisor of ${v} cannot be represented in JSON Schema`);
    const [m, ...x] = p;
    m !== void 0 && (s.multipleOf = m), x.length && (s.allOf = [...s.allOf ?? [], ...x.map((v) => ({ multipleOf: v }))]);
  }
}, ch = (t, e, n, r) => {
  n.type = "boolean";
}, lh = (t, e, n, r) => {
  n.not = {};
}, uh = (t, e, n, r) => {
}, hh = (t, e, n, r) => {
  const s = t._zod.def, o = cr(s.entries);
  if (o.length === 0) {
    n.not = {};
    return;
  }
  o.every((i) => typeof i == "number") && (n.type = "number"), o.every((i) => typeof i == "string") && (n.type = "string"), n.enum = o;
}, dh = (t, e, n, r) => {
  const s = t._zod.def;
  if (s.values.length === 0) {
    n.not = {};
    return;
  }
  const o = [];
  for (const i of s.values)
    if (i === void 0) {
      if (vt(t, e, n, r, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (vt(t, e, n, r, "BigInt literals cannot be represented in JSON Schema"))
        return;
      o.push(Number(i));
    } else
      o.push(i);
  if (o.length !== 0) if (o.length === 1) {
    const i = o[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    o.every((i) => typeof i == "number") && (n.type = "number"), o.every((i) => typeof i == "string") && (n.type = "string"), o.every((i) => typeof i == "boolean") && (n.type = "boolean"), o.every((i) => i === null) && (n.type = "null"), n.enum = o;
}, fh = (t, e, n, r) => {
  vt(t, e, n, r, "Custom types cannot be represented in JSON Schema");
}, ph = (t, e, n, r) => {
  vt(t, e, n, r, "Transforms cannot be represented in JSON Schema");
}, mh = (t, e, n, r) => {
  const s = n, o = t._zod.def, { minimum: i, maximum: a } = He(t);
  typeof i == "number" && (s.minItems = i), typeof a == "number" && (s.maxItems = a), s.type = "array", s.items = ve(o.element, e, {
    ...r,
    path: [...r.path, "items"]
  });
};
function In(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? In(e.out) : e.type === "catch" ? In(e.innerType) : t._zod.optin;
}
const gh = (t, e, n, r) => {
  const s = n, o = t._zod.def, i = o.shape;
  if (Object.getOwnPropertySymbols(i).length && vt(t, e, s, r, "Symbol keys cannot be represented in JSON Schema"))
    return;
  s.type = "object", s.properties = {};
  for (const l in i)
    wt(s.properties, l, ve(i[l], e, {
      ...r,
      path: [...r.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const u = o.shape[l];
    (e.io === "input" ? In(u) === void 0 : u._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (s.required = c), o.catchall?._zod.def.type === "never" ? s.additionalProperties = !1 : o.catchall ? o.catchall && (s.additionalProperties = ve(o.catchall, e, {
    ...r,
    path: [...r.path, "additionalProperties"]
  })) : e.io === "output" && (s.additionalProperties = !1);
}, vh = (t, e, n, r) => {
  const s = t._zod.def, o = s.inclusive === !1, i = s.options.map((a, c) => ve(a, e, {
    ...r,
    path: [...r.path, o ? "oneOf" : "anyOf", c]
  }));
  o ? n.oneOf = i : n.anyOf = i;
}, bh = (t, e, n, r) => {
  const s = t._zod.def, o = ve(s.left, e, {
    ...r,
    path: [...r.path, "allOf", 0]
  }), i = ve(s.right, e, {
    ...r,
    path: [...r.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(o) ? o.allOf : [o],
    ...a(i) ? i.allOf : [i]
  ];
  n.allOf = c, e.intersections.push(c);
};
function mr(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const p = t.get(e)?.def;
    if (!p)
      return e;
    const m = mr(t, p, n);
    return m === p ? e : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = e[p];
    if (!Array.isArray(m))
      continue;
    const x = m.map((v) => mr(t, v, n));
    x.some((v, y) => v !== m[y]) && (e = { ...e, [p]: x });
  }
  const r = Array.isArray(e.type) ? e.type : [e.type], s = !r.includes("string") && r.some((p) => p === "number" || p === "integer"), o = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!s && !o?.some((p) => typeof p == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: u, format: h, id: d, ...f } = e;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), s && (f.type = "string", o || (f.pattern = (r.includes("number") ? Cr : Pc).source)), f;
}
const gr = /* @__PURE__ */ new WeakMap();
function yh(t) {
  const e = /* @__PURE__ */ new Map();
  for (const r of t.seen.values())
    r.def && !e.has(r.schema) && e.set(r.schema, r);
  const n = /* @__PURE__ */ new Map();
  for (const r of gr.get(t) ?? []) {
    const s = t.seen.get(r), o = (s?.def ?? s?.schema)?.propertyNames;
    if (!o || o === !0 || n.has(o))
      continue;
    const i = mr(e, o, /* @__PURE__ */ new Set());
    i !== o && n.set(o, i);
  }
  if (n.size)
    for (const r of t.seen.values())
      for (const s of [r.schema, r.def]) {
        const o = s && n.get(s.propertyNames);
        o && (s.propertyNames = o);
      }
}
const wh = (t, e, n, r) => {
  const s = n, o = t._zod.def;
  s.type = "object";
  const i = o.keyType, a = He(i).patterns;
  if (o.mode === "loose" && a && a.size > 0) {
    const u = ve(o.valueType, e, {
      ...r,
      path: [...r.path, "patternProperties", "*"]
    });
    s.patternProperties = {};
    for (const h of a)
      wt(s.patternProperties, ri(h).source, u);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      s.propertyNames = ve(o.keyType, e, {
        ...r,
        path: [...r.path, "propertyNames"]
      });
      let u = gr.get(e);
      u || (u = [], gr.set(e, u), e.deferred.push(() => yh(e))), u.push(t);
    }
    s.additionalProperties = ve(o.valueType, e, {
      ...r,
      path: [...r.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && In(o.valueType) !== void 0;
  if (c && !o.partial && !l) {
    const u = [...c].filter((h) => typeof h == "string" || typeof h == "number");
    u.length > 0 && (s.required = u.map(String));
  }
}, xh = (t, e, n, r) => {
  const s = t._zod.def, o = ve(s.innerType, e, r), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = s.innerType, n.nullable = !0) : n.anyOf = [o, { type: "null" }];
}, kh = (t, e, n, r) => {
  const s = t._zod.def;
  ve(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType;
}, Fr = /* @__PURE__ */ Symbol();
function si(t, e, n, r, s) {
  let o = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (o = !0, null));
  return o ? (vt(e, n, r, s, "BigInt defaults cannot be represented in JSON Schema"), Fr) : JSON.parse(i);
}
const $h = (t, e, n, r) => {
  const s = t._zod.def;
  ve(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType;
  const i = si(s.defaultValue, t, e, n, r);
  i !== Fr && (n.default = i);
}, _h = (t, e, n, r) => {
  const s = t._zod.def;
  ve(s.innerType, e, r);
  const o = e.seen.get(t);
  if (o.ref = s.innerType, e.io !== "input")
    return;
  const i = si(s.defaultValue, t, e, n, r);
  i !== Fr && (n._prefault = i);
}, Mh = (t, e, n, r) => {
  const s = t._zod.def;
  ve(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType;
  let i;
  try {
    i = s.catchValue(void 0);
  } catch {
    vt(t, e, n, r, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, Sh = (t, e, n, r) => {
  const s = t._zod.def, o = s.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? o ? s.out : s.in : s.out;
  ve(i, e, r);
  const a = e.seen.get(t);
  a.ref = i;
}, zh = (t, e, n, r) => {
  const s = t._zod.def;
  ve(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType, n.readOnly = !0;
}, oi = (t, e, n, r) => {
  const s = t._zod.def;
  ve(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType;
}, zs = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function fn(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    enumerable: !1,
    get() {
      const r = n(this);
      return Object.defineProperty(this, e, { value: r, configurable: !0, writable: !0 }), r;
    },
    set(r) {
      Object.defineProperty(this, e, { value: r, configurable: !0, writable: !0 });
    }
  });
}
const Oh = (t, e) => {
  Ua.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  zs.has(n) || (zs.add(n), fn(n, "format", (r) => (s) => Ha(r, s)), fn(n, "flatten", (r) => (s) => Wa(r, s)), fn(n, "addIssue", (r) => (s) => {
    r.issues.push(s), r.message = JSON.stringify(r.issues, lr, 2);
  }), fn(n, "addIssues", (r) => (s) => {
    r.issues.push(...s), r.message = JSON.stringify(r.issues, lr, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, Fe = /* @__PURE__ */ S("ZodError", Oh, void 0, {
  Parent: Error
}), Eh = /* @__PURE__ */ Ar(Fe), Ph = /* @__PURE__ */ Rr(Fe), Th = /* @__PURE__ */ jr(Fe), Ih = /* @__PURE__ */ Zr(Fe), Ah = /* @__PURE__ */ Ya(Fe), Rh = /* @__PURE__ */ Xa(Fe), jh = /* @__PURE__ */ Qa(Fe), Zh = /* @__PURE__ */ ec(Fe), Ch = /* @__PURE__ */ tc(Fe), Nh = /* @__PURE__ */ nc(Fe), Lh = /* @__PURE__ */ rc(Fe), Dh = /* @__PURE__ */ sc(Fe);
function Fh() {
  Be.localeError || Ye(ou());
}
function Fn() {
  Be.memoizer || Ye({ memoizer: nu() });
}
const ue = /* @__PURE__ */ S("ZodType", (t, e) => (Fh(), le.init(t, e), t.def = e, t.type = e.type, t), {
  check(...t) {
    const e = this.def;
    return this.clone(Ae(e, {
      checks: [
        ...e.checks ?? [],
        ...t.map((n) => typeof n == "function" ? { _zod: { check: n, def: { check: "custom" }, onattach: [] } } : n)
      ]
    }), { parent: !0 });
  },
  with(...t) {
    return this.check(...t);
  },
  clone(t, e) {
    return xt(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(jd(t, e));
  },
  superRefine(t, e) {
    return this.check(Zd(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ Gt(t));
  },
  optional() {
    return Ts(this);
  },
  exactOptional() {
    return kd(this);
  },
  nullable() {
    return Is(this);
  },
  nullish() {
    return Ts(Is(this));
  },
  nonoptional(t) {
    return Od(this, t);
  },
  array() {
    return be(this);
  },
  or(t) {
    return Ur([this, t]);
  },
  and(t) {
    return bd(this, t);
  },
  transform(t) {
    return As(this, xd(t));
  },
  default(t) {
    return Md(this, t);
  },
  prefault(t) {
    return zd(this, t);
  },
  catch(t) {
    return Pd(this, t);
  },
  pipe(t) {
    return As(this, t);
  },
  readonly() {
    return Ad(this);
  },
  describe(t) {
    const e = this.clone();
    return Jt.add(e, { description: t }), e;
  },
  meta(...t) {
    if (t.length === 0)
      return Jt.get(this);
    const e = this.clone();
    return Jt.add(e, t[0]), e;
  },
  isOptional() {
    return this.safeParse(void 0).success;
  },
  isNullable() {
    return this.safeParse(null).success;
  },
  apply(t, ...e) {
    return e.length === 0 ? t(this) : t(this, ...e);
  },
  // Overrides core's `~standard` to add `jsonSchema`. Must stay a prototype entry: redefining it per instance demotes instances to dictionary mode.
  get "~standard"() {
    return Mo(this, "~standard", {
      ...Ao(this),
      jsonSchema: {
        input: Tn(this, "input"),
        output: Tn(this, "output")
      }
    });
  },
  set "~standard"(t) {
    gt(this, "~standard", t);
  },
  parse: function t(e, n) {
    return Eh(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await Ph(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return Th(this, t, e);
  },
  async safeParseAsync(t, e) {
    return Ih(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    gt(this, "spa", t);
  },
  validate(t, e) {
    return Ja(this, t, e);
  },
  validateAsync(t, e) {
    return qa(this, t, e);
  },
  encode: function t(e, n) {
    return Ah(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return Rh(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await jh(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await Zh(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return Ch(this, t, e);
  },
  safeDecode(t, e) {
    return Nh(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return Lh(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return Dh(this, t, e);
  },
  toJSONSchema(t) {
    return nh(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return Jt.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), ii = /* @__PURE__ */ S(
  "_ZodString",
  (t, e) => {
    Lr.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => ih(t, n, r);
  },
  /* @__PURE__ */ So({
    format: (t) => He(t).format ?? null,
    minLength: (t) => He(t).minimum ?? null,
    maxLength: (t) => He(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ Du(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ Gu(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ Wu(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ Hu(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ Pn(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ Bo(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ Vo(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ Pn(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ Fu(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ Uu(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ Vu());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ Bu(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Ju());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ Ku());
    },
    slugify() {
      return this.check(/* @__PURE__ */ qu());
    }
  })
), Uh = /* @__PURE__ */ S("ZodString", (t, e) => {
  Lr.init(t, e), ii.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ lu(Vh, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ mu(Kh, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ Pu(ud, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ gu(qh, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ uu(Jh, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ hu(pn, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ du(pn, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ fu(pn, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ pu(pn, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ vu(Yh, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ bu(Xh, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ yu(Qh, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ wu(ed, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ zu(ad, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ Ou(cd, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ xu(td, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ ku(nd, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ $u(rd, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ _u(sd, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ Mu(od, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ Su(id, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ Eu(ld, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ Tu(Gh, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ Iu(Wh, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ Au(Hh, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ Ru(Bh, t));
  }
});
function Ve(t) {
  return /* @__PURE__ */ cu(Uh, t);
}
const he = /* @__PURE__ */ S("ZodStringFormat", (t, e) => {
  ae.init(t, e), ii.init(t, e);
}), Gh = /* @__PURE__ */ S("ZodISODateTime", (t, e) => {
  hl.init(t, e), he.init(t, e);
}), Wh = /* @__PURE__ */ S("ZodISODate", (t, e) => {
  dl.init(t, e), he.init(t, e);
}), Hh = /* @__PURE__ */ S("ZodISOTime", (t, e) => {
  fl.init(t, e), he.init(t, e);
}), Bh = /* @__PURE__ */ S("ZodISODuration", (t, e) => {
  pl.init(t, e), he.init(t, e);
}), Vh = /* @__PURE__ */ S("ZodEmail", (t, e) => {
  Yc.init(t, e), he.init(t, e);
}), Jh = /* @__PURE__ */ S("ZodGUID", (t, e) => {
  Kc.init(t, e), he.init(t, e);
}), pn = /* @__PURE__ */ S("ZodUUID", (t, e) => {
  qc.init(t, e), he.init(t, e);
}), Kh = /* @__PURE__ */ S("ZodURL", (t, e) => {
  rl.init(t, e), he.init(t, e);
}), qh = /* @__PURE__ */ S("ZodEmoji", (t, e) => {
  sl.init(t, e), he.init(t, e);
}), Yh = /* @__PURE__ */ S("ZodNanoID", (t, e) => {
  ol.init(t, e), he.init(t, e);
}), Xh = /* @__PURE__ */ S("ZodCUID", (t, e) => {
  il.init(t, e), he.init(t, e);
}), Qh = /* @__PURE__ */ S("ZodCUID2", (t, e) => {
  al.init(t, e), he.init(t, e);
}), ed = /* @__PURE__ */ S("ZodULID", (t, e) => {
  cl.init(t, e), he.init(t, e);
}), td = /* @__PURE__ */ S("ZodXID", (t, e) => {
  ll.init(t, e), he.init(t, e);
}), nd = /* @__PURE__ */ S("ZodKSUID", (t, e) => {
  ul.init(t, e), he.init(t, e);
}), rd = /* @__PURE__ */ S("ZodIPv4", (t, e) => {
  ml.init(t, e), he.init(t, e);
}), sd = /* @__PURE__ */ S("ZodIPv6", (t, e) => {
  vl.init(t, e), he.init(t, e);
}), od = /* @__PURE__ */ S("ZodCIDRv4", (t, e) => {
  bl.init(t, e), he.init(t, e);
}), id = /* @__PURE__ */ S("ZodCIDRv6", (t, e) => {
  wl.init(t, e), he.init(t, e);
}), ad = /* @__PURE__ */ S("ZodBase64", (t, e) => {
  xl.init(t, e), he.init(t, e);
}), cd = /* @__PURE__ */ S("ZodBase64URL", (t, e) => {
  $l.init(t, e), he.init(t, e);
}), ld = /* @__PURE__ */ S("ZodE164", (t, e) => {
  _l.init(t, e), he.init(t, e);
}), ud = /* @__PURE__ */ S("ZodJWT", (t, e) => {
  Sl.init(t, e), he.init(t, e);
}), ai = /* @__PURE__ */ S(
  "ZodNumber",
  (t, e) => {
    Lo.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => ah(t, n, r, s), t.isFinite = !0;
  },
  /* @__PURE__ */ So({
    minValue: (t) => {
      const { minimum: e, exclusiveMinimum: n } = He(t);
      return Math.max(e ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (t) => {
      const { maximum: e, exclusiveMaximum: n } = He(t);
      return Math.min(e ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (t) => {
      const { isInt: e, multipleOf: n } = He(t);
      return !!e || !!n?.some(Number.isSafeInteger);
    },
    format: (t) => He(t).format ?? null
  }, {
    gt(t, e) {
      return this.check(/* @__PURE__ */ bs(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ Qn(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ Qn(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ vs(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ Xn(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ Xn(t, e));
    },
    int(t) {
      return this.check(Os(t));
    },
    safe(t) {
      return this.check(Os(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ bs(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ Qn(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ vs(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ Xn(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ ys(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ ys(t, e));
    },
    finite() {
      return this;
    }
  })
);
function ci(t) {
  return /* @__PURE__ */ ju(ai, t);
}
const hd = /* @__PURE__ */ S("ZodNumberFormat", (t, e) => {
  zl.init(t, e), ai.init(t, e);
});
function Os(t) {
  return /* @__PURE__ */ Zu(hd, t);
}
const dd = /* @__PURE__ */ S("ZodBoolean", (t, e) => {
  Ol.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => ch(t, n, r);
});
function Un(t) {
  return /* @__PURE__ */ Cu(dd, t);
}
const fd = /* @__PURE__ */ S("ZodUnknown", (t, e) => {
  El.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => uh();
});
function An() {
  return /* @__PURE__ */ Nu(fd);
}
const pd = /* @__PURE__ */ S("ZodNever", (t, e) => {
  Pl.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => lh(t, n, r);
});
function li(t) {
  return /* @__PURE__ */ Lu(pd, t);
}
const md = /* @__PURE__ */ S("ZodArray", (t, e) => {
  Fn(), Al.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => mh(t, n, r, s), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ Pn(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ Pn(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ Bo(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ Vo(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function be(t, e) {
  return /* @__PURE__ */ Yu(md, t, e);
}
const ui = /* @__PURE__ */ S("ZodObject", (t, e) => {
  Fn(), Zl.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => gh(t, n, r, s), Ra(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return ot(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(Ae(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(Ae(this._zod.def, { catchall: An() }));
  },
  loose() {
    return this.clone(Ae(this._zod.def, { catchall: An() }));
  },
  strict() {
    return this.clone(Ae(this._zod.def, { catchall: li() }));
  },
  strip() {
    return this.clone(Ae(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return $a(this, t);
  },
  safeExtend(t) {
    return _a(this, t);
  },
  merge(t) {
    return Ma(this, t);
  },
  pick(t) {
    return xa(this, t);
  },
  omit(t) {
    return ka(this, t);
  },
  partial(...t) {
    return Qr(hi, this, t[0]);
  },
  exactPartial(...t) {
    return Qr(di, this, t[0], "exactPartial");
  },
  required(...t) {
    return Sa(fi, this, t[0]);
  }
});
function Je(t, e) {
  return new ui({
    type: "object",
    shape: t,
    catchall: li(),
    ...H(e)
  });
}
function Es(t, e) {
  return new ui({
    type: "object",
    shape: t,
    catchall: An(),
    ...H(e)
  });
}
const gd = /* @__PURE__ */ S("ZodUnion", (t, e) => {
  Cl.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => vh(t, n, r, s), t.options = e.options;
});
function Ur(t, e) {
  return new gd({
    type: "union",
    options: t,
    ...H(e)
  });
}
const vd = /* @__PURE__ */ S("ZodIntersection", (t, e) => {
  Nl.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => bh(t, n, r, s);
});
function bd(t, e) {
  return new vd({
    type: "intersection",
    left: t,
    right: e
  });
}
const Ps = /* @__PURE__ */ S("ZodRecord", (t, e) => {
  Fn(), Ll.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => wh(t, n, r, s), t.keyType = e.keyType, t.valueType = e.valueType;
});
function vr(t, e, n) {
  return !e || !e._zod ? new Ps({
    type: "record",
    keyType: Ve(),
    valueType: t,
    ...H(e)
  }) : new Ps({
    type: "record",
    keyType: t,
    valueType: e,
    ...H(n)
  });
}
const br = /* @__PURE__ */ S("ZodEnum", (t, e) => {
  Dl.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (r, s, o) => hh(t, r, s), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (r, s) => {
    const o = {};
    for (const i of r)
      if (n.has(i))
        o[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new br({
      ...e,
      checks: [],
      ...H(s),
      entries: o
    });
  }, t.exclude = (r, s) => {
    const o = { ...e.entries };
    for (const i of r)
      if (n.has(i))
        delete o[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new br({
      ...e,
      checks: [],
      ...H(s),
      entries: o
    });
  };
});
function ot(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((r) => [r, r])) : t;
  return new br({
    type: "enum",
    entries: n,
    ...H(e)
  });
}
const yd = /* @__PURE__ */ S("ZodLiteral", (t, e) => {
  Fl.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => dh(t, n, r, s), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function Ft(t, e) {
  return new yd({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...H(e)
  });
}
const wd = /* @__PURE__ */ S("ZodTransform", (t, e) => {
  Fn(), Ul.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => ph(t, n, r, s), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      throw new zo(t.constructor.name);
    n.addIssue = (o) => {
      if (typeof o == "string")
        n.issues.push(nn(o, n.value, e));
      else {
        const i = o;
        i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = t), n.issues.push(nn(i));
      }
    };
    const s = e.transform(n.value, n);
    return s instanceof Promise ? s.then((o) => (n.value = o, n)) : (n.value = s, n);
  };
});
function xd(t) {
  return new wd({
    type: "transform",
    transform: t
  });
}
const hi = /* @__PURE__ */ S("ZodOptional", (t, e) => {
  Uo.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => oi(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Ts(t) {
  return new hi({
    type: "optional",
    innerType: t
  });
}
const di = /* @__PURE__ */ S("ZodExactOptional", (t, e) => {
  Gl.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => oi(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function kd(t) {
  return new di({
    type: "optional",
    innerType: t
  });
}
const $d = /* @__PURE__ */ S("ZodNullable", (t, e) => {
  Wl.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => xh(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Is(t) {
  return new $d({
    type: "nullable",
    innerType: t
  });
}
const _d = /* @__PURE__ */ S("ZodDefault", (t, e) => {
  Hl.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => $h(t, n, r, s), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function Md(t, e) {
  return new _d({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : xo(e);
    }
  });
}
const Sd = /* @__PURE__ */ S("ZodPrefault", (t, e) => {
  Bl.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => _h(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function zd(t, e) {
  return new Sd({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : xo(e);
    }
  });
}
const fi = /* @__PURE__ */ S("ZodNonOptional", (t, e) => {
  Vl.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => kh(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Od(t, e) {
  return new fi({
    type: "nonoptional",
    innerType: t,
    ...H(e)
  });
}
const Ed = /* @__PURE__ */ S("ZodCatch", (t, e) => {
  Jl.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => Mh(t, n, r, s), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function Pd(t, e) {
  return new Ed({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : Za(e)
  });
}
const Td = /* @__PURE__ */ S("ZodPipe", (t, e) => {
  Kl.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => Sh(t, n, r, s), t.in = e.in, t.out = e.out;
});
function As(t, e) {
  return new Td({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const Id = /* @__PURE__ */ S("ZodReadonly", (t, e) => {
  ql.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => zh(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Ad(t) {
  return new Id({
    type: "readonly",
    innerType: t
  });
}
const Rd = /* @__PURE__ */ S("ZodCustom", (t, e) => {
  Yl.init(t, e), ue.init(t, e), t._zod.processJSONSchema = (n, r, s) => fh(t, n, r, s);
});
function jd(t, e = {}) {
  return /* @__PURE__ */ Xu(Rd, t, e);
}
function Zd(t, e) {
  return /* @__PURE__ */ Qu(t, e);
}
const Cd = /^[a-z][a-z0-9-]*$/, Gn = ["idle", "active", "busy", "ok", "error", "off"], pi = ["idle", "active", "error", "off"], Wn = ["added", "changed", "removed"], Nd = ["added", "changed", "removed", "none"], Ut = Ve().regex(Cd).describe("Lowercase letters, digits and hyphens, starting with a letter"), Ge = Ve().min(1).describe("Id of an object in this scene"), Re = (t) => Ve().min(1).max(t), Ld = Je({
  file: Ve().min(1).describe("Path relative to the repository root"),
  line: ci().int().min(1).optional(),
  symbol: Ve().min(1).optional()
}), Dd = vr(
  Ve().min(F.dataKey.min).max(F.dataKey.max),
  Ur([Ve().max(F.valueText.hard), ci(), Un()])
), Fd = ot(Wn), Gr = {
  note: Re(F.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: be(Ld).max(F.refEntries.hard).optional(),
  data: Dd.optional(),
  change: Fd.optional().describe("What the work did to this object")
}, Hn = Re(F.label.hard), mi = Re(F.sublabel.hard), Ud = Je({
  status: ot(Gn).nullable().optional(),
  badge: Re(F.badge.hard).nullable().optional(),
  label: Hn.nullable().optional(),
  sublabel: mi.nullable().optional()
}), Gd = Je({
  at: Ge,
  text: Re(F.calloutText.hard)
}), Wd = {
  say: Re(F.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: Re(F.part.hard).optional().describe("Starts a chapter with this title"),
  title: Re(F.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: be(Ge).optional(),
  hide: be(Ge).optional(),
  set: vr(Ge, Ud).optional(),
  mark: vr(Ge, ot(Nd)).optional(),
  camera: Ur([Ft("all"), be(Ge).min(1)]).optional(),
  focus: be(Ge).min(1).optional(),
  pulse: be(Ge).optional(),
  callout: be(Gd).max(F.calloutsPerStep.hard).optional()
}, Wr = Re(F.sceneTitle.hard), gi = Re(F.summary.hard);
function Hd(t, e, n) {
  const r = Je({ ...Wd, ...n });
  return Je({
    version: Ft(1).optional(),
    id: Ut.optional(),
    template: Ft(t),
    title: Wr,
    summary: gi.optional(),
    ...e,
    steps: be(r).min(F.stepsHard.min).max(F.stepsHard.max)
  });
}
const Rs = Je({
  version: Ft(1),
  title: Wr,
  scenes: be(An()).min(F.scenesHard.min).max(F.scenesHard.max)
}), js = Es({
  version: Ft(1).optional(),
  id: Ut.optional(),
  template: Ve(),
  title: Wr,
  summary: gi.optional(),
  steps: be(
    Es({
      say: Re(F.say.hard).optional(),
      part: Re(F.part.hard).optional(),
      title: Re(F.stepTitle.hard).optional()
    })
  ).min(F.stepsHard.min).max(F.stepsHard.max)
});
function Rn(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function jn(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function Z(t) {
  return JSON.stringify(t);
}
function De(t) {
  return t.map(Z).join(", ");
}
function Bd(t, e) {
  if (t === e) return 0;
  const n = t.length + 1, r = e.length + 1;
  let s = new Array(r), o = new Array(r);
  for (let i = 0; i < r; i++) s[i] = i;
  for (let i = 1; i < n; i++) {
    o[0] = i;
    for (let a = 1; a < r; a++) {
      const c = t[i - 1] === e[a - 1] ? 0 : 1;
      o[a] = Math.min((s[a] ?? 0) + 1, (o[a - 1] ?? 0) + 1, (s[a - 1] ?? 0) + c);
    }
    [s, o] = [o, s];
  }
  return s[r - 1] ?? 0;
}
function Vd(t, e) {
  let n, r = 1 / 0;
  const s = t.toLowerCase();
  for (const i of e) {
    const a = Bd(s, i.toLowerCase());
    a < r && (r = a, n = i);
  }
  if (n === void 0) return;
  const o = Math.max(2, Math.ceil(t.length / 3));
  if (r <= o || n.toLowerCase().includes(s) || s.includes(n.toLowerCase())) return n;
}
function bt(t, e) {
  const n = Vd(t, e);
  return n === void 0 ? void 0 : `Did you mean ${Z(n)}?`;
}
function er(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${Z(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function rn(t) {
  return typeof t != "object" || t === null ? void 0 : t._zod?.def;
}
function Kt(t) {
  let e = t;
  for (let n = 0; n < 20; n++) {
    const r = rn(e);
    if (!r) return e;
    if (r.type === "optional" || r.type === "nullable" || r.type === "default" || r.type === "readonly" || r.type === "catch")
      e = r.innerType;
    else if (r.type === "lazy" && r.getter)
      e = r.getter();
    else if (r.type === "pipe")
      e = r.in;
    else
      return e;
  }
  return e;
}
function Zs(t, e) {
  const n = rn(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const r of n.options) {
    const s = Kt(r), o = rn(s);
    if (o?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || o?.type === "array" && Array.isArray(e)) return s;
  }
  return t;
}
function Jd(t, e, n) {
  let r = Kt(t), s = n;
  for (const o of e) {
    r = Kt(Zs(r, s));
    const i = rn(r);
    if (!i) return;
    if (i.type === "object" && i.shape && typeof o == "string")
      r = i.shape[o];
    else if (i.type === "array" && typeof o == "number")
      r = i.element;
    else if (i.type === "record")
      r = i.valueType;
    else
      return;
    s = vi(s, [o]), r = Kt(r);
  }
  return Kt(Zs(r, s));
}
function Kd(t, e, n) {
  const r = rn(Jd(t, e, n));
  return r?.type === "object" && r.shape ? Object.keys(r.shape) : [];
}
function vi(t, e) {
  let n = t;
  for (const r of e) {
    if (n === null || typeof n != "object") return;
    n = n[r];
  }
  return n;
}
function yr(t) {
  switch (t) {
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
      return t;
  }
}
function qd(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function Cs(t) {
  const e = [];
  for (const r of t) {
    const s = r[0];
    s && (s.code === "invalid_type" ? e.push(yr(s.expected)) : s.code === "invalid_value" && e.push(s.values.map((o) => JSON.stringify(o)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function Yd(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${Z(e === "" ? "node-1" : e)}.`;
}
const Xd = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function Bn(t, e, n, r, s = []) {
  for (const o of t) {
    const i = [...s, ...o.path];
    Qd(o, i, e, n, r);
  }
}
function Qd(t, e, n, r, s) {
  const o = vi(r, e), i = qd(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = Kd(n, e, r);
      for (const c of t.keys) {
        const u = bt(c, a) ?? (a.length > 0 ? `Allowed fields here: ${De(a)}.` : void 0);
        s.error([...e, c], `Unknown field ${Z(c)}.`, u);
      }
      return;
    }
    case "invalid_type": {
      o === void 0 ? s.error(e, `Missing required field ${Z(i)}.`, `Add ${Z(i)} as ${yr(t.expected)}.`) : s.error(e, `Expected ${yr(t.expected)}, got ${er(o)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((u) => JSON.stringify(u));
      if (o === void 0) {
        s.error(e, `Missing required field ${Z(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof o == "string" ? bt(o, t.values.filter((u) => typeof u == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      s.error(e, `${jn(er(o))} is not allowed for ${Z(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? s.error(e, `${Z(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? s.error(e, `${Z(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, Xd[i]) : s.error(e, `${Z(i)} must be at least ${String(t.minimum)}.`);
      return;
    }
    case "too_big": {
      if (t.origin === "string") {
        const a = typeof o == "string" ? o.length : 0;
        s.error(e, `${Z(i)} is ${String(a)} characters long; the limit is ${String(t.maximum)}.`, "Shorten the text.");
      } else if (t.origin === "array" || t.origin === "set") {
        const a = Array.isArray(o) ? o.length : 0;
        s.error(e, `${Z(i)} has ${String(a)} entries; the limit is ${String(t.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        s.error(e, `${Z(i)} must be at most ${String(t.maximum)}.`);
      return;
    }
    case "invalid_format": {
      t.format === "regex" && typeof o == "string" ? s.error(e, `${Z(o)} is not a valid id.`, Yd(o)) : s.error(e, `${Z(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && o !== void 0 && typeof o == "object") {
        Bn(a, n, r, s, e);
        return;
      }
      o === void 0 ? s.error(e, `Missing required field ${Z(i)}.`, `Use ${Cs(t.errors)}.`) : s.error(e, `${jn(er(o))} is not allowed for ${Z(i)}.`, `Use ${Cs(t.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(e[e.length - 1]);
      e[e.length - 2] === "data" ? s.error(e, `The key ${Z(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : s.error(e, a === "" ? "An empty key names no object." : `The key ${Z(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      s.error(e, t.message);
  }
}
function ef(t, e) {
  const n = t.width > Tt.width, r = t.height > Tt.height;
  if (!n && !r) return;
  const s = Math.ceil(t.width), o = Math.ceil(t.height), i = [n ? `${String(s)} label sizes wide (the budget is ${String(Tt.width)})` : "", r ? `${String(o)} label sizes high (the budget is ${String(Tt.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", r ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(Tt.text)} px in a picture of ${Tt.picture}.`, a);
}
function tf(t) {
  return {
    name: t.name,
    summary: t.summary,
    schema: t.schema,
    css: t.css ?? "",
    validate(e, n) {
      const r = t.schema.safeParse(e);
      if (!r.success) {
        Bn(r.error.issues, t.schema, e, n.sink);
        return;
      }
      const s = t.normalise(r.data), o = n.sink.errors.length;
      if (t.check(r.data, s, n), n.sink.errors.length > o) return;
      const i = t.size?.(s) ?? null;
      return i && ef(i, n.sink), s;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function Ie(t, e, n, r, s) {
  typeof n == "string" && n.length > r.recommended && n.length <= r.hard && t.warn(e, `${s} is ${String(n.length)} characters long; up to ${String(r.recommended)} reads best.`, "Shorten it if you can.");
}
function tr(t, e, n) {
  if (Ie(t, [...e, "label"], n.label, F.label, "The label"), Ie(t, [...e, "sublabel"], n.sublabel, F.sublabel, "The sublabel"), Ie(t, [...e, "note"], n.note, F.note, "The note"), n.ref && n.ref.length > F.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(F.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const r = Object.entries(n.data);
    r.length > F.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(r.length)} entries; the limit is ${String(F.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : r.length > F.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(r.length)} entries; up to ${String(F.dataEntries.recommended)} reads best.`);
    for (const [s, o] of r) {
      const i = String(o);
      i.length > F.valueText.hard ? t.error([...e, "data", s], `The value of ${Z(s)} is ${String(i.length)} characters long as text; the limit is ${String(F.valueText.hard)}.`, "Shorten the value.") : i.length > F.valueText.recommended && t.warn([...e, "data", s], `The value of ${Z(s)} is ${String(i.length)} characters long; up to ${String(F.valueText.recommended)} reads best.`);
    }
  }
}
function nf(t, e, n) {
  Ie(t, [...e, "say"], n.say, F.say, '"say"'), Ie(t, [...e, "part"], n.part, F.part, '"part"'), Ie(t, [...e, "title"], n.title, F.stepTitle, "The title");
  for (const [s, o] of Object.entries(n.set ?? {}))
    Ie(t, [...e, "set", s, "badge"], o.badge, F.badge, "The badge"), Ie(t, [...e, "set", s, "label"], o.label, F.label, "The label"), Ie(t, [...e, "set", s, "sublabel"], o.sublabel, F.sublabel, "The sublabel");
  const r = n.callout ?? [];
  r.length > F.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(r.length)} callouts in one step; up to ${String(F.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), r.forEach((s, o) => Ie(t, [...e, "callout", o, "text"], s.text, F.calloutText, "The callout text"));
}
function rf(t, e, n) {
  const r = n ? F.stepsInDeckRecommended : F.stepsRecommended;
  (e < r.min || e > r.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(r.min)} to ${String(r.max)} read best${n ? " inside a deck" : ""}.`);
}
function sf(t) {
  const e = [];
  let n = t[0], r = n;
  const s = () => {
    n === void 0 || r === void 0 || e.push(n === r ? `steps[${String(n)}]` : `steps[${String(n)}] to steps[${String(r)}]`);
  };
  for (let o = 1; o < t.length; o++) {
    const i = t[o];
    i === void 0 || r === void 0 || (i === r + 1 || (s(), n = i), r = i);
  }
  return s(), e.length <= 1 ? e[0] ?? "" : `${e.slice(0, -1).join(", ")} and ${e[e.length - 1] ?? ""}`;
}
function mn(t, e, n, r, s, o = "Split the picture into several scenes, or move details into an inner part.") {
  n > r.hard ? t.error(e, `${String(n)} ${s}; the limit is ${String(r.hard)}.`, o) : n > r.recommended && t.warn(e, `${String(n)} ${s}; up to ${String(r.recommended)} reads best.`);
}
function of(t, e) {
  return `${t}->${e}`;
}
function af(t, e, n, r = "edge", s = "edges") {
  const o = /* @__PURE__ */ new Map();
  n.forEach((i, a) => {
    const c = `${i.from}\0${i.to}`;
    o.set(c, [...o.get(c) ?? [], a]);
  });
  for (const i of o.values())
    if (!(i.length < 2))
      for (const a of i) {
        const c = n[a];
        !c || c.id !== void 0 || t.error(
          [...e, s, a, "id"],
          `Several ${r}s go from ${Z(c.from)} to ${Z(c.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${r}, for example ${Z(`${c.from}-${c.to}-${String(i.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function cf(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function lf(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, r] of t) e.set(n, { ...r });
  return e;
}
function uf(t, e, n) {
  for (const r of e ?? []) {
    const s = t.get(r);
    s && (s.hidden = !1);
  }
  for (const r of n ?? []) {
    const s = t.get(r);
    s && (s.hidden = !0);
  }
}
function hf(t, e) {
  if (e)
    for (const [n, r] of Object.entries(e)) {
      const s = t.get(n);
      s && (s.mark = r === "none" ? null : r);
    }
}
function Ns(t, e) {
  const n = [], r = /* @__PURE__ */ new Set([t]), s = [...e.containers(t)];
  for (; s.length > 0; ) {
    const o = s.shift();
    r.has(o) || (r.add(o), n.push(o), s.push(...e.containers(o)));
  }
  return n;
}
function df(t, e, n) {
  const r = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) r.set(c, "normal");
    return r;
  }
  const s = new Set(t), o = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (s.has(c) || Ns(c, e).some((l) => s.has(l))) && o.add(c);
  const i = new Set(o);
  for (const c of s) {
    const l = e.ends(c);
    l && (i.add(l[0]), i.add(l[1]));
  }
  for (const c of e.ids()) {
    const l = e.ends(c);
    l && o.has(l[0]) && o.has(l[1]) && i.add(c);
  }
  const a = /* @__PURE__ */ new Set();
  for (const c of i)
    if (n.has(c))
      for (const l of Ns(c, e)) a.add(l);
  for (const c of e.ids()) r.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return r;
}
const ff = ["status", "badge", "label", "sublabel"];
class Ls {
  constructor(e, n, r) {
    this.index = e, this.containersOf = n, this.dynamic = r;
  }
  index;
  containersOf;
  dynamic;
  partsOf = null;
  ids() {
    return this.index.ids();
  }
  containers(e) {
    return this.containersOf(e);
  }
  ends(e) {
    return this.index.ends(e);
  }
  parts(e) {
    if (!this.dynamic) return this.index.parts(e);
    if (!this.partsOf) {
      this.partsOf = /* @__PURE__ */ new Map();
      for (const n of this.index.objects.values())
        for (const r of this.containersOf(n.id)) this.partsOf.set(r, [...this.partsOf.get(r) ?? [], n.id]);
    }
    return this.partsOf.get(e) ?? [];
  }
}
function Ds(t, e, n, r = (s) => t.containers(s)) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Set(), i = (c) => {
    const l = s.get(c);
    if (l !== void 0) return l;
    const u = t.get(c), h = e.get(c);
    if (!u || !h || o.has(c)) return !1;
    o.add(c);
    let d = !h.hidden;
    d && n && (d = n(c));
    for (const f of r(c)) {
      if (!d) break;
      t.get(f) && (d = i(f));
    }
    return d && u.ends && (d = i(u.ends[0]) && i(u.ends[1])), o.delete(c), s.set(c, d), d;
  }, a = /* @__PURE__ */ new Set();
  for (const c of t.ids()) i(c) && a.add(c);
  return a;
}
function pf(t, e, n) {
  const r = e.containers;
  if (!r) return new Ls(t, (o) => t.containers(o), !1);
  const s = /* @__PURE__ */ new Map();
  return new Ls(
    t,
    (o) => {
      let i = s.get(o);
      return i || (i = r(o, n) ?? t.containers(o), s.set(o, i)), i;
    },
    !0
  );
}
function mf(t, e, n) {
  const r = n.region?.(t, e) ?? null;
  return r || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function Fs(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function gf(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function vf(t, e, n) {
  const r = t, s = (d, f, p, m, x, v, y) => {
    const k = n.gate ? (j) => n.gate(j, m) : null, g = pf(r, n, m), w = (j) => g.containers(j), $ = Ds(t, f, k, w), P = k ? Ds(t, f, null, w) : $, L = n.drawn, W = L ? new Set([...$].filter((j) => L(j, m, $))) : $, U = v?.focus ? [...v.focus] : null;
    return {
      index: d,
      objects: f,
      visible: $,
      placed: P,
      drawn: W,
      graph: g,
      set: p,
      camera: x,
      region: mf(x, m, n),
      focus: U,
      emphasis: df(U, g, $),
      title: v?.title ?? null,
      pulse: [...new Set(v?.pulse ?? [])],
      callouts: (v?.callout ?? []).map((j) => ({ at: j.at, text: j.text })),
      lasting: m,
      moment: n.moment(v, { index: d, lasting: m, visible: $, drawn: W, objects: f, previous: y })
    };
  }, o = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) o.set(d.id, cf(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, f] of o) i.set(d, Fs(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", u = o;
  const h = [s(-1, o, a, c, l, null, null)];
  return e.forEach((d, f) => {
    u = lf(u);
    for (const [m, x] of u) {
      const v = i.get(m);
      v && gf(x, v);
    }
    const p = c;
    c = n.lasting(p, d, u, f), i = /* @__PURE__ */ new Map();
    for (const [m, x] of u) i.set(m, Fs(x));
    if (uf(u, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, x]) => [m, { ...x }]));
      for (const [m, x] of Object.entries(d.set)) {
        if (!t.get(m)) continue;
        let y = a.get(m) ?? {};
        for (const k of ff) {
          const g = x[k];
          g !== void 0 && (g === null ? y = Object.fromEntries(Object.entries(y).filter(([w]) => w !== k)) : y[k] = g);
        }
        Object.keys(y).length > 0 ? a.set(m, y) : a.delete(m);
      }
    }
    for (const [m, x] of u) {
      const v = a.get(m);
      v && (v.status !== void 0 && (x.status = v.status), v.badge !== void 0 && (x.badge = v.badge), v.label !== void 0 && (x.label = v.label), v.sublabel !== void 0 && (x.sublabel = v.sublabel));
    }
    hf(u, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), h.push(s(f, u, a, c, l, d, h[h.length - 1] ?? null));
  }), h;
}
function gn(t, e, n) {
  const r = 1 - n;
  return 3 * r * r * n * t + 3 * r * n * n * e + n * n * n;
}
function bf(t, e, n) {
  const r = 1 - n;
  return 3 * r * r * t + 6 * r * n * (e - t) + 3 * n * n * (1 - e);
}
function yf(t, e, n, r) {
  return (s) => {
    if (!(s > 0)) return 0;
    if (s >= 1) return 1;
    let o = s;
    for (let i = 0; i < 8; i++) {
      const a = gn(t, n, o) - s;
      if (Math.abs(a) < 1e-7) break;
      const c = bf(t, n, o);
      if (Math.abs(c) < 1e-6) break;
      o -= a / c;
    }
    if (!(o >= 0 && o <= 1) || Math.abs(gn(t, n, o) - s) > 1e-5) {
      let i = 0, a = 1;
      o = s;
      for (let c = 0; c < 40; c++) {
        const l = gn(t, n, o);
        if (Math.abs(l - s) < 1e-7) break;
        l < s ? i = o : a = o, o = (i + a) / 2;
      }
    }
    return gn(e, r, o);
  };
}
const _n = yf(0.42, 0, 0.58, 1);
function wf(t, e) {
  return t.length === e.length && t.every((n, r) => n === e[r]);
}
function bi(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const s = t.prev.graph.containers(e), o = t.cur.graph.containers(e);
  if (!wf(s, o)) return { kind: "template" };
  for (const i of o)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return bi(t, i, n + 1);
  return { kind: "own", id: e };
}
function yi(t, e) {
  return t.prev.visible.has(e) === t.cur.visible.has(e) ? { kind: "template" } : bi(t, e, 0);
}
function xf(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function nr(t) {
  return [...new Set(t ?? [])];
}
function kf(t, e) {
  for (const [n, r] of e.emphasis)
    if (r === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function $f(t, e) {
  const { index: n, prev: r, cur: s } = t, o = [], i = (l) => n.order(l), a = { at: "t0", duration: ce.main }, c = { at: "t0", duration: ce.short };
  for (const l of n.objects.values()) {
    if (r.drawn.has(l.id) === s.drawn.has(l.id)) continue;
    const u = yi(t, l.id);
    if (u.kind !== "own" || u.id !== l.id) continue;
    const h = s.drawn.has(l.id), d = h ? "appear" : "disappear";
    o.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: xf(h ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, u) => o.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, u) => o.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), kf(r, s) && o.push({ id: "focus", kind: "focus", targets: nr(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), nr(e.pulse).forEach((l, u) => o.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: u, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, u) => o.push({ id: `callout:${String(u)}`, kind: "callout", targets: [l.at], stepOrder: u, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && o.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !oa(r.region, s.region)) {
    const l = s.region, u = l.kind === "ids" ? nr(l.ids) : l.kind === "open" ? [l.id] : [];
    o.push({ id: "camera", kind: "camera", targets: u, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return o;
}
function qt(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function _f(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: ze((e - t) / ce.reduced), still: !0 };
  const r = e - t, s = r % ce.loop / ce.loop, o = r < ce.loop ? ze(r / ce.short) : 1;
  return { phase: s, opacity: o, still: !1 };
}
function Mf(t) {
  const { index: e, prev: n, cur: r, timeline: s, motion: o } = t, i = Math.max(0, t.t), a = (h) => rt(s.byId.get(h), i), c = tn(i, o), l = s.byId.has("focus") ? a("focus") : 1, u = /* @__PURE__ */ new Map();
  for (const h of e.objects.values()) {
    const d = h.id, f = n.objects.get(d), p = r.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), x = r.drawn.has(d);
    let v = x ? 1 : 0, y = null;
    if (m !== x) {
      y = x ? "appear" : "disappear";
      const P = yi(t, d), L = P.kind === "template" ? t.carried(d, x) : a(`${x ? "appear" : "disappear"}:${P.id}`);
      v = x ? L : 1 - L;
    }
    const k = (P, L) => {
      const W = s.byId.get(P === "mark" ? `mark:${d}` : `set:${d}`);
      if (W) return rt(W, i);
      if (!L) return 1;
      const U = t.carries?.(d, P);
      return U ? rt(s.byId.get(U), i) : 1;
    }, g = [];
    n.pulse.includes(d) && c > 0 && g.push({ phase: 0.35, opacity: c, still: !0 });
    const w = s.byId.get(`pulse:${d}`);
    if (w) {
      const P = _f(w.start, i, o);
      P && g.push(P);
    }
    const $ = !m && x ? qt(r, d) : m && !x && v > 0 ? qt(n, d) : $e(qt(n, d), qt(r, d), l);
    u.set(d, {
      id: d,
      visible: v,
      entering: v > 0 && v < 1 ? y : null,
      dim: $,
      status: We(f.status, p.status, k("status", f.status !== p.status)),
      badge: We(f.badge, p.badge, k("badge", f.badge !== p.badge)),
      label: We(f.label, p.label, k("label", f.label !== p.label)),
      sublabel: We(f.sublabel, p.sublabel, k("sublabel", f.sublabel !== p.sublabel)),
      mark: We(f.mark, p.mark, k("mark", f.mark !== p.mark)),
      pulses: g
    });
  }
  return u;
}
function Sf(t, e, n) {
  const r = /* @__PURE__ */ new Map();
  for (const s of t.index.objects.values()) {
    const o = e.objects.get(s.id);
    o && r.set(s.id, {
      id: s.id,
      visible: e.drawn.has(s.id) ? 1 : 0,
      entering: null,
      dim: qt(e, s.id),
      status: We(o.status, o.status, 1),
      badge: We(o.badge, o.badge, 1),
      label: We(o.label, o.label, 1),
      sublabel: We(o.sublabel, o.sublabel, 1),
      mark: We(o.mark, o.mark, 1),
      pulses: e.pulse.includes(s.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return r;
}
function zf(t, e, n, r, s) {
  const o = (d) => rt(n.byId.get(d), r), i = tn(r, s), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = o("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, f) => c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && r < p.start || c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: rt(p, r) });
  });
  const l = n.byId.get("camera"), u = rt(l, r), h = s === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? u : 1 } : { from: t.region, to: e.region, p: l ? _n(u) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: h, sceneFade: 1 };
}
function Of(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, r) => ({ key: `callout:${String(t.index)}:${String(r)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Ef(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % ce.loop / ce.loop;
}
function Pf(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === Gn.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const Tf = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class If {
  constructor(e, n, r, s = {}) {
    this.index = e, this.states = n, this.sink = r, this.hooks = s;
  }
  index;
  states;
  sink;
  hooks;
  drawnSteps(e) {
    const n = [];
    for (const r of this.states) r.index >= 0 && r.drawn.has(e) && n.push(r.index);
    return n;
  }
  reason(e, n) {
    const r = this.index.get(e), s = n.objects.get(e);
    if (!r || !s) return "it does not exist";
    if (s.hidden) return "it is hidden";
    if (n.visible.has(e) && !n.drawn.has(e)) return this.hooks.drawnReason?.(e, n) ?? "it is not drawn at this step";
    const o = this.hooks.gateReason?.(e, n);
    if (o !== void 0) return o;
    for (const i of n.graph.containers(e)) {
      const a = this.index.get(i);
      if (a && !n.visible.has(i)) return `its ${a.type} ${Z(i)} is ${n.objects.get(i)?.hidden ? "hidden" : "not visible"}`;
    }
    if (r.ends) {
      const i = r.ends.find((a) => !n.visible.has(a));
      if (i !== void 0) return `its end ${Z(i)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(e) {
    const n = this.drawnSteps(e);
    if (n.length > 0) return `It is visible at ${sf(n)}.`;
    const r = this.states.every((o) => o.objects.get(e)?.hidden !== !1), s = this.hooks.gateHint?.(e);
    return r ? `It is not visible at any step. Reveal it with "show"${s ? ` and ${s}` : ""} first.` : s ? `It is not visible at any step. ${jn(s)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = Tf.exec(e);
    if (!n) return;
    const [, r, s] = n;
    if (!this.index.get(r) || !this.index.get(s)) return;
    const o = this.index.linesAt(r).filter((a) => {
      const c = this.index.ends(a);
      return c !== void 0 && (c[0] === r && c[1] === s || c[0] === s && c[1] === r);
    });
    if (o.length === 0) return `No line joins ${Z(r)} and ${Z(s)}.`;
    const i = o.map((a) => {
      const c = this.index.ends(a);
      return `${Z(a)} (from ${Z(c?.[0] ?? "")} to ${Z(c?.[1] ?? "")})`;
    });
    return `${o.length === 1 ? "The line" : "The lines"} between ${Z(r)} and ${Z(s)}: ${i.join(", ")}. Use ${o.length === 1 ? "its" : "one of their"} id${o.length === 1 ? "" : "s"}.`;
  }
  exists(e, n, r, s) {
    const o = this.index.get(n);
    if (!o) {
      this.sink.error(e, `No object with id ${Z(n)}.`, this.lineHint(n) ?? bt(n, s ?? this.index.ids()));
      return;
    }
    const i = this.hooks.nameable?.(n, r);
    if (i !== void 0) {
      const a = typeof i == "string" ? i : i.message, c = typeof i == "string" ? void 0 : i.hint;
      this.sink.error(e, a, c ?? `Remove ${Z(n)} from ${Z(r)}.`);
      return;
    }
    return o;
  }
  visible(e, n, r, s) {
    const o = this.exists(e, n, s);
    if (o) {
      if (!r.drawn.has(n)) {
        this.sink.error(e, `${Z(n)} is not visible at this step, so ${s === "callout" ? "a callout" : Z(s)} cannot name it: ${this.reason(n, r)}.`, this.visibilityHint(n));
        return;
      }
      return o;
    }
  }
  blockedBy(e, n) {
    for (const r of n.graph.containers(e.id)) {
      const s = this.index.get(r);
      if (s && !n.placed.has(r)) return `its ${s.type} ${Z(r)} is hidden`;
    }
    for (const r of e.ends ?? [])
      if (this.index.get(r) && !n.placed.has(r)) return `its end ${Z(r)} is hidden`;
  }
  checkCommon(e, n) {
    const r = this.states[e], s = this.states[e + 1];
    if (!r || !s) return;
    const o = ["steps", e];
    nf(this.sink, o, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, u) => {
        const h = [...o, c, u], d = this.exists(h, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(h, `${Z(l)} is ${Rn(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (c === "show") {
          r.objects.get(l)?.hidden === !1 && this.sink.warn(h, `${Z(l)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, s);
          p && this.sink.error(h, `${Z(l)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else i.has(l) && this.sink.error(h, `${Z(l)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [c, l] of Object.entries(n.set ?? {})) {
      const u = [...o, "set", c], h = this.exists(u, c, "set"), d = h ? this.index.types.get(h.type) : void 0;
      if (!h || !d) continue;
      const f = jn(Rn(h.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...u, m], `${f} has no ${Z(m)} to set.`, `${f} accepts: ${Pf(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...u, "status"], `${f} cannot have the status ${Z(p)}.`, `${f} accepts the statuses ${De(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...o, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...o, "camera", l], c, s, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...o, "focus", l], c, s, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...o, "pulse", l], c, s, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...o, "callout", l, "at"], c.at, s, "callout"));
  }
}
class wi {
  constructor(e, n, r) {
    this.index = e, this.steps = n, this.hooks = r, this.states = vf(e, n, r), this.kinds = Or(r.kinds ?? []);
  }
  index;
  steps;
  hooks;
  states;
  kinds;
  get stepCount() {
    return this.steps.length;
  }
  state(e) {
    const n = this.states[e + 1];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    return n;
  }
  context(e) {
    const n = this.hooks.gate ? this.hooks.gate.bind(this.hooks) : null;
    return { index: this.index, prev: this.state(e - 1), cur: this.state(e), gate: n };
  }
  seeds(e) {
    const n = this.steps[e];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    const r = this.context(e);
    return [...$f(r, n), ...this.hooks.seeds?.(r, n) ?? []];
  }
  objectFrames(e, n, r, s, o) {
    const i = this.context(e), a = this.hooks.carries;
    return Mf({ ...i, timeline: r, t: n, motion: s, carried: o, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, r, s) {
    return zf(this.state(e - 1), this.state(e), r, n, s);
  }
  settled(e, n, r, s = !0) {
    const o = s ? tn(n, r) : 0, i = this.state(e);
    return { objects: Sf({ index: this.index }, i, o), common: Of(i, o) };
  }
  refs(e) {
    return new If(this.index, this.states, e, this.hooks);
  }
}
class Af {
  objects = /* @__PURE__ */ new Map();
  duplicates = [];
  types;
  partsOf = /* @__PURE__ */ new Map();
  linesOf = /* @__PURE__ */ new Map();
  sealed = !1;
  constructor(e) {
    this.types = new Map(e.map((n) => [n.name, n]));
  }
  add(e) {
    if (this.sealed) throw new Error("The object index is sealed.");
    const n = this.objects.get(e.id);
    if (n) {
      this.duplicates.push({ id: e.id, path: e.path, first: n.path });
      return;
    }
    this.objects.set(e.id, e);
  }
  seal() {
    this.sealed = !0;
    for (const e of this.objects.values()) {
      const n = this.types.get(e.type);
      if (n && n.line !== (e.ends !== null)) throw new Error(`The object type "${n.name}" is ${n.line ? "a line, so" : "not a line, so"} "${e.id}" must ${n.line ? "have" : "not have"} ends.`);
      for (const r of e.containers) this.partsOf.set(r, [...this.partsOf.get(r) ?? [], e.id]);
      if (e.ends)
        for (const r of new Set(e.ends)) this.linesOf.set(r, [...this.linesOf.get(r) ?? [], e.id]);
    }
    return this;
  }
  get(e) {
    return this.objects.get(e);
  }
  typeOf(e) {
    const n = this.objects.get(e);
    return n ? this.types.get(n.type) : void 0;
  }
  ids() {
    return this.objects.keys();
  }
  containers(e) {
    return this.objects.get(e)?.containers ?? [];
  }
  ends(e) {
    return this.objects.get(e)?.ends ?? void 0;
  }
  parts(e) {
    return this.partsOf.get(e) ?? [];
  }
  linesAt(e) {
    return this.linesOf.get(e) ?? [];
  }
  order(e) {
    return this.objects.get(e)?.order ?? 1 / 0;
  }
}
const Rf = [
  { name: "node", line: !1, hideable: !0, patch: { status: Gn, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, hideable: !0, patch: { status: pi, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], jf = "";
function $t(t) {
  return t ?? jf;
}
class Hr {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const r = rr(n.ends[0], n.ends[1]);
      this.edgesByPair.set(r, [...this.edgesByPair.get(r) ?? [], n.id]);
    }
  }
  scene;
  index = new Af(Rf);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(e, n, r, s) {
    const o = { owner: n, direction: e.direction, depth: r, path: s, nodes: [], edges: [], groups: [] };
    this.levels.set($t(n), o);
    const i = n === null ? [] : [n], a = { level: n, levelDepth: r, group: null, kind: null, style: null, hasInside: !1, sublabel: null, ends: null };
    e.nodes.forEach((c, l) => {
      const u = [...s, "nodes", l];
      this.index.add({
        ...a,
        id: c.id,
        type: "node",
        order: this.order++,
        path: u,
        containers: c.group !== void 0 ? [c.group, ...i] : [...i],
        group: c.group ?? null,
        kind: c.kind,
        hasInside: c.inside !== void 0,
        label: c.label,
        sublabel: c.sublabel ?? null,
        hidden: c.hidden ?? !1,
        change: c.change ?? null,
        node: c
      }), o.nodes.includes(c.id) || o.nodes.push(c.id), c.inside && this.addLevel(c.inside, c.id, r + 1, [...u, "inside"]);
    }), e.edges.forEach((c, l) => {
      this.index.add({
        ...a,
        id: c.id,
        type: "edge",
        order: this.order++,
        path: [...s, "edges", l],
        containers: [...i],
        ends: [c.from, c.to],
        style: c.style,
        label: c.label ?? null,
        hidden: c.hidden ?? !1,
        change: c.change ?? null,
        edge: c
      }), o.edges.includes(c.id) || o.edges.push(c.id);
    }), e.groups.forEach((c, l) => {
      this.index.add({
        ...a,
        id: c.id,
        type: "group",
        order: this.order++,
        path: [...s, "groups", l],
        containers: [...i],
        label: c.label,
        hidden: c.hidden ?? !1,
        change: c.change ?? null,
        groupDef: c
      }), o.groups.includes(c.id) || o.groups.push(c.id);
    });
  }
  get objects() {
    return this.index.objects;
  }
  get(e) {
    return this.index.get(e);
  }
  level(e) {
    return this.levels.get($t(e));
  }
  ancestors(e) {
    const n = [];
    let r = this.index.get(e)?.level ?? null, s = 0;
    for (; r !== null && s++ < 16; )
      n.unshift(r), r = this.index.get(r)?.level ?? null;
    return n;
  }
  edgesJoining(e, n) {
    return [...this.edgesByPair.get(rr(e, n)) ?? [], ...this.edgesByPair.get(rr(n, e)) ?? []].sort((r, s) => this.index.order(r) - this.index.order(s));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function rr(t, e) {
  return `${t}\0${e}`;
}
function qe(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function Zt(t, e, n) {
  const r = qe(n);
  if (r === null) return !1;
  const s = t.get(e);
  return s?.type === "edge" && s.level === (t.get(r)?.level ?? null) && s.ends !== null && (s.ends[0] === r || s.ends[1] === r);
}
function Zf(t, e, n) {
  const r = qe(n);
  return r === null || e === r || t.get(e)?.level === r ? !0 : Zt(t, e, n);
}
function Cf(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function Nf(t, e, n) {
  const r = [];
  for (let s = 0; s + 1 < e.length; s++) {
    const o = e[s] ?? "", i = e[s + 1] ?? "", a = t.edgesJoining(o, i).filter((u) => n.has(u)), l = a.find((u) => t.get(u)?.ends?.[0] === o) ?? a[0] ?? null;
    r.push({ from: o, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === o });
  }
  return r;
}
function Us(t, e) {
  const n = Cf(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function xi(t) {
  return {
    initial: () => Us(t, null),
    lasting: (e, n) => n.open === void 0 ? e : Us(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((r, s) => ({
        index: s,
        path: [...r.path],
        hops: Nf(t, r.path, n.visible),
        label: r.label ?? null,
        tone: r.tone,
        withPrevious: r.with === "previous" && s > 0
      }))
    }),
    gate: (e, n) => {
      const r = t.get(e)?.level ?? null;
      return r === null || n.openNodes.has(r);
    },
    region: (e, n) => {
      const r = n.openPath[n.openPath.length - 1];
      return e === "all" && r !== void 0 ? { kind: "open", id: r } : null;
    },
    resetsCamera: (e, n) => e.open !== n.open,
    gateReason: (e, n) => {
      const r = t.get(e)?.level ?? null;
      if (r !== null && n.visible.has(r) && !n.lasting.openNodes.has(r)) return `it is inside ${Z(r)}, which is not open`;
    },
    gateHint: (e) => {
      const n = t.ancestors(e), r = n[n.length - 1];
      return r === void 0 ? void 0 : `open ${Z(r)} with "open"`;
    },
    drawn: (e, n) => Zf(t, e, n),
    drawnReason: (e, n) => {
      const r = n.lasting.openPath[n.lasting.openPath.length - 1];
      return r === void 0 ? void 0 : `while ${Z(r)} is open, only its inside and its own edges are drawn`;
    },
    seeds: (e) => {
      const { prev: n, cur: r } = e, s = [];
      if (n.lasting.open !== r.lasting.open) {
        const o = n.lasting.openPath.filter((a) => !r.lasting.openNodes.has(a)).reverse(), i = r.lasting.openPath.filter((a) => !n.lasting.openNodes.has(a));
        s.push({ id: "open", kind: "open", targets: [...o, ...i], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
      }
      for (const o of r.moment.packets)
        s.push({
          id: `packet:${String(o.index)}`,
          kind: "packet",
          targets: [...new Set(o.path)],
          stepOrder: o.index,
          sceneOrder: 0,
          timing: { at: "packet", duration: ce.packetPerEdge * Math.max(1, o.path.length - 1), withPrevious: o.withPrevious, arrives: o.path[o.path.length - 1] ?? null }
        });
      return s;
    }
  };
}
function et(t) {
  return t === null ? "at the top level" : `inside ${Z(t)}`;
}
function Lf(t) {
  const e = [], n = (r, s, o, i) => {
    e.push({ level: r, owner: s, depth: o, path: i }), r.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, o + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function ki(t, e, n) {
  af(n, e, t.edges ?? []), t.nodes.forEach((r, s) => {
    r.inside && ki(r.inside, [...e, "nodes", s, "inside"], n);
  });
}
function Df(t, e, n) {
  for (const s of t.index.duplicates)
    n.error([...s.path, "id"], `The id ${Z(s.id)} is already used at ${po(s.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const s of Lf(e)) {
    const o = s.level.nodes.map((a) => a.id), i = s.level.groups.map((a) => a.id);
    s.depth > F.insideDepth.hard ? n.error(s.path, `Inner flows nest at most ${String(F.insideDepth.hard)} levels deep; this one is at level ${String(s.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : s.depth > F.insideDepth.recommended && n.warn(s.path, `This inner flow is at level ${String(s.depth)}; one level of "inside" reads best.`), mn(n, [...s.path, "nodes"], s.level.nodes.length, F.nodesPerLevel, "nodes on one level"), mn(n, [...s.path, "edges"], s.level.edges.length, F.edgesPerLevel, "edges on one level"), mn(n, [...s.path, "groups"], s.level.groups.length, F.groupsPerLevel, "groups on one level"), s.level.nodes.forEach((a, c) => {
      const l = [...s.path, "nodes", c];
      if (tr(n, l, a), a.group !== void 0) {
        const u = t.get(a.group);
        !u || u.type !== "group" ? n.error([...l, "group"], `No group with id ${Z(a.group)} ${et(s.owner)}.`, bt(a.group, i) ?? (i.length > 0 ? `Groups here: ${De(i)}.` : `Add the group to "groups" ${et(s.owner)}.`)) : u.level !== s.owner && n.error([...l, "group"], `The group ${Z(a.group)} is ${et(u.level)}, but this node is ${et(s.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), s.level.edges.forEach((a, c) => {
      const l = [...s.path, "edges", c];
      tr(n, l, a);
      for (const u of ["from", "to"]) {
        const h = a[u], d = t.get(h);
        d ? d.type !== "node" ? n.error([...l, u], `${Z(h)} is ${Rn(d.type)}, not a node.`, "Edges join nodes.") : d.level !== s.owner && n.error([...l, u], `The node ${Z(h)} is ${et(d.level)}, but this edge is ${et(s.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, u], `No node with id ${Z(h)}.`, bt(h, o) ?? `Nodes ${et(s.owner)}: ${De(o)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), s.level.groups.forEach((a, c) => tr(n, [...s.path, "groups", c], a));
  }
  const r = t.nodeCount();
  mn(n, ["nodes"], r, F.nodesPerScene, "nodes in the scene, all levels together");
}
class Ff {
  constructor(e, n) {
    this.model = e, this.refs = n;
  }
  model;
  refs;
  check(e) {
    const n = this.model.scene.steps[e], r = this.refs.states[e + 1];
    if (!n || !r) return;
    const s = ["steps", e];
    if (this.refs.checkCommon(e, n), n.open !== void 0 && n.open !== null) {
      const i = [...this.model.objects.values()].filter((c) => c.hasInside).map((c) => c.id), a = this.refs.exists([...s, "open"], n.open, "open", i);
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...s, "open"], `${Z(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${De(i)}.` : 'Give the node an "inside" flow first.') : a && !r.visible.has(n.open) && this.refs.sink.error([...s, "open"], `${Z(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, r)}.`, this.refs.visibilityHint(n.open));
    }
    const o = n.send ?? [];
    o.length > F.packetsPerStep.recommended && this.refs.sink.warn([...s, "send"], `${String(o.length)} packets in one step; up to ${String(F.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), o.forEach((i, a) => this.checkPacket([...s, "send", a], i, a, r));
  }
  checkPacket(e, n, r, s) {
    const o = this.refs.sink;
    Ie(o, [...e, "label"], n.label, F.packetLabel, "The packet label"), r === 0 && n.with !== void 0 && o.error([...e, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((u) => u.type === "node").map((u) => u.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((u, h) => {
      const d = [...e, "path", h], f = this.model.get(u);
      if (!f) {
        o.error(d, `No node with id ${Z(u)}.`, bt(u, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        o.error(d, `${Z(u)} is ${Rn(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        o.error(d, `${Z(u)} is ${et(f.level)}, but the packet starts ${et(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
        return;
      }
      if (h > 0 && n.path[h - 1] === u) {
        o.error(d, `The path visits ${Z(u)} twice in a row.`, "Remove the repeated id."), l = !1;
        return;
      }
      s.visible.has(u) || (o.error(d, `${Z(u)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(u, s)}.`, this.refs.visibilityHint(u)), l = !1);
    }), !!l)
      for (let u = 0; u + 1 < n.path.length; u++) {
        const h = n.path[u] ?? "", d = n.path[u + 1] ?? "", f = this.model.edgesJoining(h, d);
        f.some((p) => s.visible.has(p)) || (f.length > 0 ? o.error([...e, "path", u + 1], `The edge between ${Z(h)} and ${Z(d)} is not visible at this step.`, `Show ${Z(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : o.error([...e, "path", u + 1], `No edge joins ${Z(h)} and ${Z(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function Uf(t, e, n) {
  const r = n.sink;
  ki(t, [], r);
  const s = new Hr(e);
  Df(s, e, r), Ie(r, ["title"], e.title, F.sceneTitle, "The title"), Ie(r, ["summary"], e.summary, F.summary, "The summary"), rf(r, e.steps.length, n.inDeck);
  const o = new wi(s.index, e.steps, xi(s)), i = new Ff(s, o.refs(r));
  return e.steps.forEach((a, c) => i.check(c)), { model: s, states: o.states };
}
function Gs(t, e, n) {
  return Zt(t, e, n) ? qe(n) : null;
}
function $i(t, e, n, r, s) {
  const o = /* @__PURE__ */ new Map();
  if (qe(e) === null && qe(n) === null) return o;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = Gs(t, i.id, e), c = Gs(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, u = (h, d) => {
      h === null ? l.line += d : l.stubs.set(h, (l.stubs.get(h) ?? 0) + d);
    };
    a === c ? u(c, 1) : (u(a, r), u(c, s)), o.set(i.id, l);
  }
  return o;
}
function Gf(t, e, n, r, s, o) {
  const i = Math.max(0, r), a = e.state(n - 1), c = e.state(n), l = s.byId.get("open"), u = l ? rt(l, i) : 1, h = e.objectFrames(n, i, s, o, (k, g) => o === "reduced" ? u : ze(g ? 2 * u - 1 : 2 * u)), d = /* @__PURE__ */ new Map();
  for (const k of t.objects.values()) {
    if (!k.hasInside) continue;
    const g = a.lasting.openNodes.has(k.id), w = c.lasting.openNodes.has(k.id);
    let $ = w ? 1 : 0;
    l && g !== w && (o === "reduced" ? $ = w ? u : 1 - u : $ = w ? _n(ze(2 * u)) : 1 - _n(ze(2 * u - 1))), d.set(k.id, $);
  }
  const f = l ? o === "reduced" ? 1 - u : 1 - ze(2 * u) : 0, p = l ? o === "reduced" ? u : ze(2 * u - 1) : 1, m = $i(t, a.lasting, c.lasting, f, p), x = /* @__PURE__ */ new Map(), v = [];
  for (const k of c.moment.packets) {
    const g = s.byId.get(`packet:${String(k.index)}`);
    if (!g) continue;
    const w = t.get(k.path[0] ?? "")?.level ?? null, $ = { key: `packet:${String(k.index)}`, level: w, hops: k.hops, label: k.label, tone: k.tone };
    if (o === "reduced") {
      if (i < g.start) continue;
      const L = ze((i - g.start) / ce.reduced);
      v.push({ ...$, fraction: 1, opacity: L, still: !0 });
      for (const W of k.hops) W.edge !== null && x.set(W.edge, Math.max(x.get(W.edge) ?? 0, L));
      continue;
    }
    const P = ua(s, g, i);
    P !== null && v.push({ ...$, fraction: _n(P), opacity: 1, still: !1 });
  }
  let y = o === "full" && (v.length > 0 || s.packetSpan !== null || c.pulse.length > 0);
  if (o === "full" && !y) {
    for (const [k, g] of c.objects)
      if (g.status === "busy" && c.visible.has(k)) {
        y = !0;
        break;
      }
  }
  return {
    common: e.commonFrame(n, i, s, o),
    loops: y,
    step: n,
    t: i,
    motion: o,
    objects: h,
    open: d,
    forms: m,
    highlight: x,
    packets: v,
    busyPhase: Ef(i, o)
  };
}
function Ws(t, e, n, r, s, o) {
  const i = e.state(n), a = e.settled(n, r, s, o), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: s, objects: a.objects, open: c, forms: $i(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], busyPhase: 0 };
}
function Wf(t, e) {
  const n = 1 - e, r = n * n * n, s = 3 * n * n * e, o = 3 * n * e * e, i = e * e * e;
  return { x: r * t[0].x + s * t[1].x + o * t[2].x + i * t[3].x, y: r * t[0].y + s * t[1].y + o * t[2].y + i * t[3].y };
}
class _i {
  points;
  lengths;
  length;
  constructor(e) {
    this.points = e.length > 0 ? e : [{ x: 0, y: 0 }], this.lengths = [0];
    let n = 0;
    for (let r = 1; r < this.points.length; r++) {
      const s = this.points[r - 1], o = this.points[r];
      n += Math.hypot(o.x - s.x, o.y - s.y), this.lengths.push(n);
    }
    this.length = n;
  }
  at(e) {
    const n = Math.max(0, Math.min(1, e)) * this.length;
    let r = 0, s = this.lengths.length - 1;
    for (; r < s - 1; ) {
      const h = r + s >> 1;
      (this.lengths[h] ?? 0) <= n ? r = h : s = h;
    }
    const o = this.points[r], i = this.points[s] ?? o, a = this.lengths[r] ?? 0, l = (this.lengths[s] ?? a) - a, u = l > 0 ? (n - a) / l : 0;
    return { point: { x: o.x + (i.x - o.x) * u, y: o.y + (i.y - o.y) * u }, angle: Math.atan2(i.y - o.y, i.x - o.x) };
  }
}
function Hf(t, e = 16) {
  const n = [];
  return t.forEach((r, s) => {
    for (let o = s === 0 ? 0 : 1; o <= e; o++) n.push(Wf(r, o / e));
  }), n;
}
function Qt(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, r = -1 / 0, s = -1 / 0;
  for (const o of t)
    e = Math.min(e, o.x), n = Math.min(n, o.y), r = Math.max(r, o.x + o.width), s = Math.max(s, o.y + o.height);
  return { x: e, y: n, width: r - e, height: s - n };
}
function ct(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function kt(t, e) {
  const n = Math.min(t.x + t.width, e.x + e.width) - Math.max(t.x, e.x), r = Math.min(t.y + t.height, e.y + e.height) - Math.max(t.y, e.y);
  return n > 0 && r > 0 ? n * r : 0;
}
function vn(t, e, n) {
  if (t === 0) return e >= 0;
  const r = e / t;
  if (t < 0) {
    if (r > n[1]) return !1;
    r > n[0] && (n[0] = r);
  } else {
    if (r < n[0]) return !1;
    r < n[1] && (n[1] = r);
  }
  return !0;
}
const lt = [0, 1];
function wr(t, e, n, r, s) {
  const o = s.x + s.width, i = s.y + s.height;
  if (t < s.x && n < s.x || t > o && n > o || e < s.y && r < s.y || e > i && r > i) return !1;
  const a = n - t, c = r - e;
  return lt[0] = 0, lt[1] = 1, !vn(-a, t - s.x, lt) || !vn(a, o - t, lt) || !vn(-c, e - s.y, lt) || !vn(c, i - e, lt) ? !1 : lt[1] - lt[0] > 0.02;
}
class Bf {
  constructor(e = 48) {
    this.size = e;
  }
  size;
  cells = /* @__PURE__ */ new Map();
  keys(e) {
    const n = [], r = Math.floor(e.x / this.size), s = Math.floor((e.x + e.width) / this.size), o = Math.floor(e.y / this.size), i = Math.floor((e.y + e.height) / this.size);
    for (let a = r; a <= s; a++) for (let c = o; c <= i; c++) n.push(`${String(a)},${String(c)}`);
    return n;
  }
  addRect(e, n) {
    const r = { owner: e, rect: n, segment: null };
    for (const s of this.keys(n)) this.cells.set(s, [...this.cells.get(s) ?? [], r]);
  }
  addLine(e, n) {
    for (let r = 0; r + 1 < n.length; r++) {
      const s = n[r], o = n[r + 1], i = { x: Math.min(s.x, o.x), y: Math.min(s.y, o.y), width: Math.abs(o.x - s.x), height: Math.abs(o.y - s.y) }, a = { owner: e, rect: i, segment: [s.x, s.y, o.x, o.y] };
      for (const c of this.keys(i)) {
        const l = this.cells.get(c);
        l ? l.push(a) : this.cells.set(c, [a]);
      }
    }
  }
  hits(e, n) {
    for (const r of this.keys(e))
      for (const s of this.cells.get(r) ?? [])
        if (!n.has(s.owner)) {
          if (s.segment) {
            const [o, i, a, c] = s.segment;
            if (wr(o, i, a, c, e)) return !0;
          } else if (kt(s.rect, e) > 0) return !0;
        }
    return !1;
  }
}
const xr = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Mi = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', J = {
  label: { size: 13.5, weight: 600, family: "sans", line: 18 },
  sublabel: { size: 11.5, weight: 400, family: "sans", line: 15 },
  sublabelMono: { size: 11, weight: 400, family: "mono", line: 15 },
  edgeLabel: { size: 11.5, weight: 500, family: "sans", line: 15 },
  groupLabel: { size: 11.5, weight: 600, family: "sans", line: 14 },
  badge: { size: 10.5, weight: 600, family: "sans", line: 13 },
  packet: { size: 10.5, weight: 600, family: "sans", line: 13 },
  callout: { size: 12.5, weight: 400, family: "sans", line: 17 },
  title: { size: 15, weight: 600, family: "sans", line: 20 },
  frameTitle: { size: 12.5, weight: 600, family: "sans", line: 16 }
};
function Vf(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? Mi : xr}`;
}
function Jf(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const Si = "http://www.w3.org/2000/svg", Hs = /* @__PURE__ */ new WeakMap();
function z(t) {
  return (Math.round(t * 100) / 100).toString();
}
function G(t, e, n) {
  let r = Hs.get(t);
  r || (r = /* @__PURE__ */ new Map(), Hs.set(t, r));
  const s = n === null ? null : typeof n == "number" ? z(n) : n, o = r.get(e);
  if (s === null) {
    if (o === void 0) return;
    r.delete(e), t.removeAttribute(e);
    return;
  }
  o !== s && (r.set(e, s), t.setAttribute(e, s));
}
function X(t, e) {
  const n = e >= 0.999 ? 1 : e <= 1e-3 ? 0 : e;
  G(t, "opacity", n === 1 ? null : n), G(t, "visibility", n === 0 ? "hidden" : null);
}
function Kf(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function A(t, e, n = {}, r) {
  const s = t.createElementNS(Si, e);
  for (const [o, i] of Object.entries(n)) G(s, o, i);
  return r && r.appendChild(s), s;
}
function nt(t, e, n = 1) {
  const r = `translate(${z(t)} ${z(e)})`;
  return Math.abs(n - 1) < 1e-6 ? r : `${r} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
const qf = 0.35, Mn = { height: 18, pad: 16, overhang: 8 };
function zi(t, e) {
  return Math.ceil(e.width(t, J.badge)) + Mn.pad;
}
function St(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function Br(t) {
  return 1 - (1 - qf) * t.dim;
}
function sn(t, e, n, r, s) {
  const o = Math.min(s, n / 2, r / 2);
  return `M${z(t + o)} ${z(e)}H${z(t + n - o)}A${z(o)} ${z(o)} 0 0 1 ${z(t + n)} ${z(e + o)}V${z(e + r - o)}A${z(o)} ${z(o)} 0 0 1 ${z(t + n - o)} ${z(e + r)}H${z(t + o)}A${z(o)} ${z(o)} 0 0 1 ${z(t)} ${z(e + r - o)}V${z(e + o)}A${z(o)} ${z(o)} 0 0 1 ${z(t + o)} ${z(e)}Z`;
}
function zt(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const Ht = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class Oi {
  constructor(e, n, r = "rv-ring") {
    this.doc = e, this.parent = n, this.cls = r;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(e, n) {
    for (; this.paths.length < e.length; ) this.paths.push(A(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((r, s) => {
      const o = e[s];
      if (!o) {
        X(r, 0);
        return;
      }
      const i = o.still ? Ht.still : Ht.start + Ht.grow * o.phase, a = n(i);
      G(r, "d", a.d), G(r, "transform", a.transform ?? null), X(r, (o.still ? Ht.alphaStill : Ht.alpha * (1 - o.phase)) * o.opacity);
    });
  }
}
class on {
  constructor(e, n, r, s) {
    this.doc = e, this.order = r, this.build = s, this.group = A(e, "g", {}, n);
  }
  doc;
  order;
  build;
  group;
  cache = /* @__PURE__ */ new Map();
  get(e) {
    let n = this.cache.get(e);
    if (!n) {
      const r = this.build(this.doc, e);
      if (!r) return null;
      n = r;
      const s = this.order.indexOf(e);
      let o = null, i = 1 / 0;
      for (const [a, c] of this.cache) {
        const l = this.order.indexOf(a);
        l > s && l < i && (o = c.element, i = l);
      }
      this.group.insertBefore(n.element, o), this.cache.set(e, n);
    }
    return n;
  }
  draw(e, n, r) {
    G(this.group, "transform", `${nt(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${z(n.rotate)})` : ""}`);
    const s = /* @__PURE__ */ new Map();
    e.from !== null && e.p < 1 && s.set(e.from, (s.get(e.from) ?? 0) + (1 - e.p)), e.to !== null && e.p > 0 && s.set(e.to, (s.get(e.to) ?? 0) + e.p);
    for (const [o, i] of this.cache) s.has(o) || X(i.element, 0);
    for (const [o, i] of s) {
      const a = this.get(o);
      a && (X(a.element, i), a.dots.forEach((c, l) => {
        const u = Math.sin(2 * Math.PI * (r - l * 0.16));
        G(c, "cy", r === 0 ? 0 : -1.6 * Math.max(0, u)), X(c, r === 0 ? 1 : 0.45 + 0.55 * Math.max(0, u));
      }));
    }
  }
}
class Ei {
  constructor(e, n, r) {
    this.env = r, this.group = A(e, "g", {}, n);
    for (let s = 0; s < 2; s++) {
      const o = A(e, "g", {}, this.group), i = A(e, "rect", { class: "rv-badge-box", height: Mn.height, y: -18 / 2, rx: Mn.height / 2 }, o), a = A(e, "text", { class: "rv-badge-text", "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, o);
      this.pills.push({ root: o, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(e, n) {
    G(this.group, "transform", nt(n.x, n.y, n.scale)), [
      [e.from, e.from === e.to ? 0 : 1 - e.p],
      [e.to, e.from === e.to ? 1 : e.p]
    ].forEach(([s, o], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (s === null || o <= 0) {
        X(a.root, 0);
        return;
      }
      a.value !== s && (a.value = s, a.text.textContent = s, a.width = zi(s, this.env.measure));
      const c = n.align === "end" ? Mn.overhang - a.width : -8;
      G(a.box, "x", c), G(a.box, "width", a.width), G(a.text, "x", c + a.width / 2), X(a.root, o);
    });
  }
}
function ge(t, e, n, r) {
  const s = { d: n };
  return r && (s.class = r), A(t, "path", s, e);
}
function Yf(t, e) {
  const n = A(t, "g", { class: "rv-kind" });
  switch (e) {
    case "service":
      ge(t, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), A(t, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      ge(t, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), ge(t, n, "M4.6 6.6H10");
      break;
    case "worker":
      ge(t, n, "M13 8A5 5 0 1 1 11.4 4.4"), ge(t, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      ge(t, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      A(t, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), ge(t, n, "M1.8 5.8H14.2");
      break;
    case "database":
      ge(t, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), ge(t, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      ge(t, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      A(t, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), ge(t, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      A(t, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), A(t, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), A(t, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      ge(t, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      A(t, "circle", { cx: 8, cy: 8, r: 6.2 }, n), ge(t, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      A(t, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function Pi(t, e) {
  const n = A(t, "g", { class: `rv-status rv-status-${e}` }), r = [];
  switch (e) {
    case "active":
      A(t, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      A(t, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let s = 0; s < 3; s++) r.push(A(t, "circle", { cx: -6 + s * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      A(t, "circle", { r: 8, class: "rv-chip" }, n), ge(t, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      A(t, "circle", { r: 8, class: "rv-chip-strong" }, n), ge(t, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      A(t, "circle", { r: 8, class: "rv-chip" }, n), ge(t, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: r };
}
function Vr(t, e) {
  const n = A(t, "g", { class: `rv-markglyph rv-markglyph-${e}` });
  switch (e) {
    case "added":
      A(t, "circle", { r: 7.5, class: "rv-chip-accent" }, n), ge(t, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      A(t, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), ge(t, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      A(t, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), ge(t, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function Xf(t) {
  const e = A(t, "g", { class: "rv-open-sign" });
  A(t, "circle", { r: 8, class: "rv-chip" }, e);
  for (const [n, r] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    A(t, "rect", { x: n, y: r, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, e);
  return e;
}
function Qf(t) {
  const e = A(t, "g", { class: "rv-chevron" });
  return A(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), ge(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const ep = new Set("iljtf.,;:'|!()[]{} "), tp = new Set("mwMW@%");
function np(t) {
  return t === " " || ep.has(t) ? 0.3 : tp.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const Ti = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const r of t) n += np(r);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function rp(t) {
  let e = null;
  if (t)
    try {
      e = t.createElement("canvas").getContext("2d");
    } catch {
      e = null;
    }
  if (!e && typeof OffscreenCanvas < "u")
    try {
      e = new OffscreenCanvas(8, 8).getContext("2d");
    } catch {
      e = null;
    }
  if (!e) return Ti;
  const n = e, r = /* @__PURE__ */ new Map();
  return {
    width(s, o) {
      const i = Vf(o), a = `${i}\0${s}`, c = r.get(a);
      if (c !== void 0) return c;
      n.font = i;
      const l = n.measureText(s).width;
      return r.set(a, l), l;
    }
  };
}
function yt(t, e, n, r) {
  const s = t.split(/\s+/).filter((a) => a.length > 0);
  if (s.length === 0) return [""];
  const o = [];
  let i = "";
  for (const a of s) {
    const c = i === "" ? a : `${i} ${a}`;
    if (i === "" || r.width(c, e) <= n) {
      i = c;
      continue;
    }
    o.push(i), i = a;
  }
  return i !== "" && o.push(i), o;
}
function kr(t, e, n) {
  let r = 0;
  for (const s of t) r = Math.max(r, n.width(s, e));
  return r;
}
class pt {
  constructor(e, n, r, s, o) {
    this.doc = e, this.font = s, this.measure = o, this.group = A(e, "g", {}, n), this.text = A(e, "text", { class: r, "dominant-baseline": "central" }, this.group);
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
  set(e, n) {
    if (e !== this.current) {
      for (this.current = e, this.lines = e === null ? [] : yt(e, this.font, n.width, this.measure), this.widths = this.lines.map((r) => this.measure.width(r, this.font)); this.spans.length < this.lines.length; ) this.spans.push(A(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((r, s) => Kf(r, this.lines[s] ?? ""));
    }
    G(this.text, "text-anchor", n.anchor), this.spans.forEach((r, s) => {
      G(r, "x", n.x), G(r, "y", n.y + s * n.line + n.line / 2);
    }), this.layout = n;
  }
  layout = null;
  strike(e, n = "rv-strike") {
    const r = this.layout;
    if (r) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(A(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((s, o) => {
        const i = this.widths[o] ?? 0;
        if (o >= this.lines.length || e <= 0) {
          X(s, 0);
          return;
        }
        const a = r.anchor === "start" ? r.x : r.anchor === "middle" ? r.x - i / 2 : r.x - i, c = r.y + o * r.line + r.line / 2 + 0.5;
        G(s, "x1", a - 1), G(s, "x2", a + i + 1), G(s, "y1", c), G(s, "y2", c), X(s, e);
      });
    }
  }
  opacity(e) {
    X(this.group, e);
  }
  fill(e) {
    G(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const Ce = { length: 8, half: 4.6, back: 1 }, ht = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function sp(t, e, n) {
  const r = (o) => ({ x: o.x + e, y: o.y + n }), s = (o) => o ? { ...o, x: o.x + e, y: o.y + n } : null;
  return {
    segments: t.segments.map((o) => o.map(r)),
    mid: r(t.mid),
    axis: t.axis,
    label: s(t.label),
    labelAside: s(t.labelAside),
    end: r(t.end),
    endDirection: t.endDirection,
    start: r(t.start)
  };
}
function op(t) {
  const e = t.segments.map((m) => [...m]), n = e[e.length - 1], r = t.endDirection;
  n && (n[3] = { x: n[3].x - r.x * Ce.length, y: n[3].y - r.y * Ce.length }, n[2] = { x: n[2].x - r.x * Ce.length * 0.5, y: n[2].y - r.y * Ce.length * 0.5 });
  let s = "";
  e.forEach((m, x) => {
    x === 0 && (s += `M${z(m[0].x)} ${z(m[0].y)}`), s += `C${z(m[1].x)} ${z(m[1].y)} ${z(m[2].x)} ${z(m[2].y)} ${z(m[3].x)} ${z(m[3].y)}`;
  });
  const o = t.end, i = { x: o.x - r.x * (Ce.length + Ce.back), y: o.y - r.y * (Ce.length + Ce.back) }, a = { x: -r.y, y: r.x }, c = `M${z(o.x)} ${z(o.y)}L${z(i.x + a.x * Ce.half)} ${z(i.y + a.y * Ce.half)}L${z(i.x - a.x * Ce.half)} ${z(i.y - a.y * Ce.half)}Z`, l = Hf(t.segments, ht.samples);
  let u = 0, h = 1 / 0;
  l.forEach((m, x) => {
    const v = Math.hypot(m.x - t.mid.x, m.y - t.mid.y);
    v < h && (h = v, u = x);
  });
  const d = l[Math.max(0, u - 1)] ?? t.mid, f = l[Math.min(l.length - 1, u + 1)] ?? t.mid, p = new _i(l);
  return { samples: l, line: s, arrow: c, mid: t.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class Ii {
  constructor(e, n, r, s, o, i, a, c = "rv-edge") {
    this.doc = e, this.id = r, this.route = s, this.style = o, this.labelBox = i, this.geometry = op(s), this.root = A(e, "g", { class: c, "data-id": r }, n), this.highlight = A(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = A(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: A(e, "path", { class: `rv-edge-line rv-s-${o}`, d: this.geometry.line }, this.root),
        arrow: A(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new pt(e, this.root, "rv-edge-label", J.edgeLabel, a.measure)), this.extra = A(e, "g", {}, this.root), this.mark = new on(e, this.root, Wn, (l, u) => ({ element: Vr(l, u), dots: [] })), this.status = new on(e, this.root, pi, (l, u) => u === "active" ? { element: Qf(l), dots: [] } : u === "error" || u === "off" ? Pi(l, u) : null);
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
  status;
  mark;
  labelRect(e) {
    const n = this.route;
    if (!n.label || !n.labelAside) return null;
    const r = typeof e == "number" ? e : e === void 0 || e === "idle" ? 0 : 1;
    return {
      x: $e(n.label.x, n.labelAside.x, r),
      y: $e(n.label.y, n.labelAside.y, r),
      width: n.label.width,
      height: n.label.height
    };
  }
  draw(e, n, r = 1) {
    const s = e.visible * Br(e) * r;
    if (X(this.root, s), s <= 0) return;
    X(this.highlight, n);
    const o = St(e.status, "active");
    zt(e.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, G(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), G(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), G(m.line, "style", o > 0 ? `stroke-width: ${z((this.style === "data" ? ht.dataWidth : ht.width) + ht.activeExtra * o)}px` : null), X(m.line, f), X(m.arrow, f));
    });
    const i = St(e.mark, "removed"), a = this.labelRect(1 - St(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    zt(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const x = this.route.axis === "horizontal", v = this.labelBox?.textWidth ?? a.width, y = x ? a.x + c + (a.width - c - v) / 2 : a.x + c;
      m.set(d, { x: y, y: a.y, anchor: "start", width: v + 1, line: J.edgeLabel.line }), m.opacity(f), m.strike(i);
    });
    const l = a ? { x: a.x + ht.markInset, y: a.y + J.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? ht.glyphScale : 1 }, 0);
    const u = this.geometry.mid;
    for (this.status.draw(e.status, { x: u.x, y: u.y, scale: ht.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(A(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const h = ht.halo;
    this.rings.forEach((d, f) => {
      const p = e.pulses[f];
      if (!p) {
        X(d, 0);
        return;
      }
      G(d, "style", `stroke-width: ${z(p.still ? h.still : h.start + h.grow * p.phase)}px`), X(d, (p.still ? h.alphaStill : h.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const I = {
  nodeGap: 30,
  dummyGap: 16,
  blockGap: 30,
  groupPad: 16,
  groupHeader: 26,
  layerGap: 20,
  minRankGapRight: 64,
  minRankGapDown: 52,
  thin: 10,
  lineHalf: 7,
  labelPadMain: 6,
  frameClear: 24,
  margin: 12,
  portSpread: 28,
  portGap: 22,
  portEdge: 4,
  laneGap: 14,
  gutterLaneMax: 40,
  lanePad: 28,
  gutterPad: 26,
  bendClear: 8,
  startClear: 12,
  endClear: 20,
  corner: 10,
  snap: 6,
  straightReach: 90,
  foldGain: 1.08,
  foldMax: 6,
  zoomCap: 1.35,
  readableZoom: 11 / 13.5,
  referenceHeight: 720,
  referencePad: 72
};
function Bs(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const f of t) n.set(f, []);
  for (const f of e) n.get(f.from)?.push(f);
  const r = /* @__PURE__ */ new Set(), s = /* @__PURE__ */ new Map();
  for (const f of t) {
    if (s.get(f)) continue;
    const p = [{ id: f, next: 0 }];
    for (s.set(f, 1); p.length > 0; ) {
      const m = p[p.length - 1], x = n.get(m.id) ?? [];
      if (m.next >= x.length) {
        s.set(m.id, 2), p.pop();
        continue;
      }
      const v = x[m.next++], y = s.get(v.to) ?? 0;
      y === 1 ? r.add(v.id) : y === 0 && (s.set(v.to, 1), p.push({ id: v.to, next: 0 }));
    }
  }
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const f of t)
    o.set(f, []), i.set(f, []);
  for (const f of e) {
    const [p, m] = r.has(f.id) ? [f.to, f.from] : [f.from, f.to];
    o.get(p)?.push(m), i.get(m)?.push(p);
  }
  const a = new Map(t.map((f) => [f, i.get(f)?.length ?? 0])), c = t.filter((f) => a.get(f) === 0), l = [];
  for (; c.length > 0; ) {
    const f = c.shift();
    l.push(f);
    for (const p of o.get(f) ?? []) {
      const m = (a.get(p) ?? 0) - 1;
      a.set(p, m), m === 0 && c.push(p);
    }
  }
  const u = new Set(l);
  for (const f of t) u.has(f) || l.push(f);
  const h = /* @__PURE__ */ new Map();
  for (const f of l) {
    let p = 0;
    for (const m of i.get(f) ?? []) p = Math.max(p, (h.get(m) ?? 0) + 1);
    h.set(f, p);
  }
  for (let f = 0; f < 4; f++)
    for (let p = l.length - 1; p >= 0; p--) {
      const m = l[p], x = i.get(m) ?? [], v = o.get(m) ?? [];
      x.length === 0 && v.length > 0 && h.set(m, Math.min(...v.map((y) => h.get(y) ?? 0)) - 1);
    }
  const d = Math.min(0, ...h.values());
  for (const [f, p] of h) h.set(f, p - d);
  return { rank: h, reversed: r };
}
function ip(t) {
  const e = t.nodes.map((g) => g.id), n = new Set(e), r = new Set(t.groups.map((g) => g.id)), s = /* @__PURE__ */ new Map();
  for (const g of t.nodes) s.set(g.id, g.group !== null && r.has(g.group) ? `g:${g.group}` : `n:${g.id}`);
  const o = t.edges.filter((g) => n.has(g.from) && n.has(g.to) && g.from !== g.to), i = [], a = /* @__PURE__ */ new Set();
  for (const g of t.nodes) {
    const w = s.get(g.id);
    a.has(w) || (a.add(w), i.push(w));
  }
  const c = [];
  for (const g of o) {
    const w = s.get(g.from), $ = s.get(g.to);
    w !== $ && c.push({ id: g.id, from: w, to: $ });
  }
  const l = Bs(i, c), u = /* @__PURE__ */ new Set();
  for (const g of c)
    u.add(g.from), u.add(g.to);
  const h = i.filter((g) => !u.has(g));
  if (h.length > 1) {
    const g = Math.max(0, ...[...l.rank].filter(([$]) => u.has($)).map(([, $]) => $)) + 1, w = u.size > 0 ? g : Math.ceil(Math.sqrt(h.length * 1.6));
    h.forEach(($, P) => l.rank.set($, P % Math.max(1, w)));
  }
  const d = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map();
  for (const g of i) {
    const w = t.nodes.filter((U) => s.get(U.id) === g).map((U) => U.id), $ = new Set(w), P = o.filter((U) => $.has(U.from) && $.has(U.to)).map((U) => ({ id: U.id, from: U.from, to: U.to })), L = Bs(w, P);
    let W = 0;
    for (const U of w) {
      const j = L.rank.get(U) ?? 0;
      f.set(U, j), W = Math.max(W, j);
    }
    d.set(g, W + 1);
  }
  const p = /* @__PURE__ */ new Map();
  for (const g of i) {
    const w = l.rank.get(g) ?? 0;
    p.set(w, Math.max(p.get(w) ?? 1, d.get(g) ?? 1));
  }
  const m = /* @__PURE__ */ new Map(), x = [];
  let v = 0;
  for (const g of [...p.keys()].sort((w, $) => w - $))
    m.set(g, v), v > 0 && x.push(v), v += p.get(g) ?? 1;
  const y = /* @__PURE__ */ new Map();
  for (const g of e) {
    const w = s.get(g);
    y.set(g, (m.get(l.rank.get(w) ?? 0) ?? 0) + (f.get(g) ?? 0));
  }
  const k = /* @__PURE__ */ new Set();
  for (const g of o) (y.get(g.from) ?? 0) > (y.get(g.to) ?? 0) && k.add(g.id);
  return { rank: y, reversed: k, breaks: x, maxRank: Math.max(0, v - 1) };
}
function _t(t, e) {
  const n = (r) => r.kind === "node" || r.kind === "title";
  return n(t) && n(e) ? I.nodeGap : n(t) || n(e) ? (I.nodeGap + I.dummyGap) / 2 : I.dummyGap;
}
function ap(t) {
  const e = t.right, n = [], r = /* @__PURE__ */ new Map(), s = new Set(t.groups.map((b) => b.id));
  for (const { node: b, layer: O } of t.nodes) {
    const E = e ? b.height : b.width, _ = { key: `n:${b.id}`, kind: "node", layer: O, c: E, m: e ? b.width : b.height, anchor: E / 2, group: b.group !== null && s.has(b.group) ? b.group : null, node: b, pos: 0, offset: 0 };
    n.push(_), r.set(_.key, _);
  }
  for (const b of t.anchors) {
    const O = Math.max(I.thin, 2 * b.corridor), E = { key: b.key, kind: "anchor", layer: b.layer, c: O, m: 0, anchor: O / 2, group: null, pos: 0, offset: 0 };
    n.push(E), r.set(E.key, E);
  }
  const o = /* @__PURE__ */ new Map();
  for (const b of n) {
    if (b.group === null) continue;
    const O = o.get(b.group);
    o.set(b.group, O ? { first: Math.min(O.first, b.layer), last: Math.max(O.last, b.layer) } : { first: b.layer, last: b.layer });
  }
  const i = Math.min(0, ...n.map((b) => b.layer));
  for (const b of t.groups)
    o.has(b.id) || (n.push({ key: `h:${b.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: b.id, pos: 0, offset: 0 }), o.set(b.id, { first: i, last: i }));
  const a = [];
  for (const b of t.edges) {
    const O = r.get(b.from), E = r.get(b.to);
    if (!O || !E || O.layer >= E.layer) continue;
    const _ = b.edge, T = O.group, R = E.group, N = O.layer, te = E.layer, ne = (N + te) / 2;
    let ye = N + 1;
    for (let oe = N + 1; oe < te; oe += 2) Math.abs(oe - ne) < Math.abs(ye - ne) && (ye = oe);
    const xe = [O];
    let me = null, Te = null;
    const fe = Math.max(I.lineHalf, _.corridor);
    for (let oe = N + 1; oe < te; oe++) {
      let ke = null;
      const it = T !== null ? o.get(T) : void 0, je = R !== null ? o.get(R) : void 0;
      if (T !== null && T === R) ke = T;
      else {
        const Ue = it !== void 0 && oe <= it.last, at = je !== void 0 && oe >= je.first;
        Ue && at ? ke = oe - N <= te - oe ? T : R : Ue ? ke = T : at && (ke = R);
      }
      let Ze;
      if (oe === ye && b.labelled && _.label) {
        const Ue = _.labelGap + _.statusRoom;
        Ze = e ? { key: `l:${_.id}`, kind: "label", layer: oe, c: _.label.height + Ue + fe, m: _.label.width + 2 * I.labelPadMain, anchor: _.label.height + Ue, group: ke, pos: 0, offset: 0 } : { key: `l:${_.id}`, kind: "label", layer: oe, c: fe + Ue + _.label.width, m: _.label.height + 2 * I.labelPadMain, anchor: fe, group: ke, pos: 0, offset: 0 }, me = Ze;
      } else {
        const Ue = Math.max(I.thin, 2 * _.corridor);
        Ze = { key: `d:${_.id}:${String(oe)}`, kind: "dummy", layer: oe, c: Ue, m: 0, anchor: Ue / 2, group: ke, pos: 0, offset: 0 };
      }
      oe === ye && (Te = Ze), n.push(Ze), xe.push(Ze);
    }
    xe.push(E), a.push({ id: _.id, edge: _, elements: xe, labelEl: me, midEl: Te ?? O });
  }
  const c = new Map(t.groups.map((b) => [b.id, b.labelWidth]));
  if (!e)
    for (const [b, O] of o)
      a.some(
        (_) => _.elements.some((T, R) => R > 0 && T.layer === O.first && T.group === b && _.elements[R - 1].group !== b)
      ) && n.push({ key: `t:${b}`, kind: "title", layer: O.first, c: c.get(b) ?? 0, m: 0, anchor: 0, group: b, pos: 0, offset: 0 });
  const l = Math.min(...n.map((b) => b.layer)), u = Math.max(...n.map((b) => b.layer));
  for (const [b, O] of o)
    for (let E = O.first; E <= O.last; E++)
      n.some((_) => _.layer === E && _.group === b) || n.push({ key: `h:${b}:${String(E)}`, kind: "hold", layer: E, c: 0, m: 0, anchor: 0, group: b, pos: 0, offset: 0 });
  const h = Array.from({ length: u - l + 1 }, () => []);
  for (const b of n) h[b.layer - l]?.push(b);
  const d = (b) => b - l, f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map(), m = /* @__PURE__ */ new Map(), x = (b, O, E) => {
    let _ = m.get(b);
    _ || (_ = /* @__PURE__ */ new Map(), m.set(b, _)), _.set(O, E);
  };
  for (const b of a)
    for (let O = 0; O + 1 < b.elements.length; O++) {
      const E = b.elements[O], _ = b.elements[O + 1];
      p.set(E, [...p.get(E) ?? [], _]), f.set(_, [...f.get(_) ?? [], E]);
      const T = E.kind !== "node" && _.kind !== "node" ? 8 : E.kind !== "node" || _.kind !== "node" ? 2 : 1;
      x(E, _, T), x(_, E, T);
    }
  const v = t.nodes.map(({ node: b }) => r.get(`n:${b.id}`)).filter((b) => b !== void 0);
  hp(h, f, p, v, a);
  const y = /* @__PURE__ */ new Map();
  for (const [b, O] of o) y.set(b, { group: b, first: O.first, last: O.last, members: n.filter((E) => E.group === b), size: 0, top: 0 });
  fp(h, a, y, d), pp(a);
  for (const b of y.values()) mp(b, h, d, f, p, m, e, c.get(b.group) ?? 0);
  gp(h, y, f, p, m);
  const k = (b) => {
    if (b.group !== null) {
      const O = y.get(b.group);
      if (O) return O.top + b.offset;
    }
    return b.pos;
  };
  vp(a, h, d, y, k);
  const g = bp(a, k), w = /* @__PURE__ */ new Map();
  for (const b of a) {
    const O = b.elements[0], E = b.elements[b.elements.length - 1], _ = [{ layer: O.layer, m: 0, c: g.get(`out:${b.id}`) ?? k(O) + O.anchor, el: O, side: "start" }];
    for (let T = 1; T + 1 < b.elements.length; T++) {
      const R = b.elements[T], N = k(R) + R.anchor;
      R.kind === "label" ? _.push({ layer: R.layer, m: 0, c: N, el: R, side: "start" }, { layer: R.layer, m: 0, c: N, el: R, side: "end" }) : _.push({ layer: R.layer, m: 0, c: N, el: R, side: "through" });
    }
    _.push({ layer: E.layer, m: 0, c: g.get(`in:${b.id}`) ?? k(E) + E.anchor, el: E, side: "end" });
    for (let T = 1; T < _.length; T++) {
      const R = _[T], N = _[T - 1];
      (R.el.kind === "dummy" && Math.abs(R.c - N.c) < I.snap || Math.abs(R.c - N.c) < 0.5) && (R.c = N.c);
    }
    for (let T = _.length - 2; T > 0; T--) {
      const R = _[T], N = _[T + 1];
      R.el.kind === "dummy" && Math.abs(R.c - N.c) < I.snap && (R.c = N.c);
    }
    for (let T = 1; T < _.length; T++) {
      const R = _[T], N = _[T - 1];
      R.el.kind === "node" && Math.abs(R.c - N.c) < 2 && (R.c = N.c);
    }
    w.set(b.id, _);
  }
  const $ = [];
  for (const [b, O] of w)
    for (let E = 0; E + 1 < O.length; E++) {
      const _ = O[E], T = O[E + 1];
      _.layer === T.layer || Math.abs(_.c - T.c) < 0.5 || $.push({ chain: b, index: E, layer: _.layer, a: _, b: T, lo: 0, hi: 0, lane: 0 });
    }
  const P = /* @__PURE__ */ new Map();
  for (const b of $) P.set(b.layer, [...P.get(b.layer) ?? [], b]);
  const L = /* @__PURE__ */ new Map(), W = (b, O) => b.el.kind === "node" ? O === "start" ? I.startClear : I.endClear : b.el.kind === "label" ? I.corner : 0;
  for (const [b, O] of P) {
    const E = cp(O.map((T) => [Math.min(T.a.c, T.b.c) - I.laneGap / 2, Math.max(T.a.c, T.b.c) + I.laneGap / 2]));
    let _ = Math.max(...O.map((T) => W(T.a, "start") + W(T.b, "end"))) + 2 * I.corner + (E - 1) * I.laneGap;
    for (const T of y.values())
      T.last === b && (_ += I.groupPad + I.bendClear), T.first === b + 1 && (_ += I.groupPad + I.bendClear + (e ? 0 : I.groupHeader));
    L.set(d(b + 1), _);
  }
  const U = h.map((b) => Math.max(0, ...b.map((O) => O.m))), j = /* @__PURE__ */ new Map(), V = /* @__PURE__ */ new Map();
  for (const b of y.values())
    j.set(b.group, I.groupPad + (e ? 0 : I.groupHeader)), V.set(b.group, I.groupPad);
  const K = [...y.values()].map((b) => ({ ...b, first: d(b.first), last: d(b.last) }));
  let Q = Ks(h, U, K, j, V, e, L);
  if (e) {
    let b = !1;
    for (const O of K) {
      const E = Js(O, Q, U, V) - Vs(O, Q, U, j), _ = (c.get(O.group) ?? 0) + 2 * I.groupPad;
      if (E < _) {
        const T = (_ - E) / 2;
        j.set(O.group, (j.get(O.group) ?? 0) + T), V.set(O.group, (V.get(O.group) ?? 0) + T), b = !0;
      }
    }
    b && (Q = Ks(h, U, K, j, V, e, L));
  }
  const re = (b) => Q[d(b.layer)] ?? 0, q = /* @__PURE__ */ new Map();
  for (const b of v) q.set(b.node?.id ?? b.key, { m: re(b) - b.m / 2, c: k(b), mw: b.m, cw: b.c });
  const de = /* @__PURE__ */ new Map();
  for (const b of K) {
    const O = Vs(b, Q, U, j), E = Js(b, Q, U, V);
    let _ = 1 / 0, T = -1 / 0;
    for (const ne of b.members) {
      if (ne.kind === "hold" || ne.kind === "title") continue;
      const ye = Q[d(ne.layer)] ?? 0;
      _ = Math.min(_, ye - ne.m / 2), T = Math.max(T, ye + ne.m / 2);
    }
    let R = _ === 1 / 0 ? O : _ - I.groupPad - (e ? 0 : I.groupHeader), N = T === -1 / 0 ? E : T + I.groupPad;
    const te = e ? (c.get(b.group) ?? 0) + 2 * I.groupPad : 0;
    if (N - R < te) {
      const ne = (te - (N - R)) / 2;
      R = Math.max(O, R - ne), N = Math.min(E, Math.max(N + ne, R + te));
    }
    de.set(b.group, { m: R, c: b.top, mw: N - R, cw: b.size });
  }
  for (const b of w.values())
    for (const O of b) {
      const E = O.el, _ = re(E), T = E.node?.attach, R = O.c - k(E);
      E.kind === "node" ? O.m = O.side === "start" ? _ + E.m / 2 - (T?.far(R, E.c) ?? 0) : _ - E.m / 2 + (T?.near(R, E.c) ?? 0) : E.kind === "label" ? O.m = O.side === "start" ? _ - E.m / 2 : _ + E.m / 2 : O.m = _;
    }
  const pe = /* @__PURE__ */ new Map();
  for (const b of a) for (const O of b.elements) O.kind !== "node" && pe.set(O, b.id);
  const Y = [...de.values()];
  for (const b of $) {
    const O = Math.min(b.a.c, b.b.c) - I.bendClear, E = Math.max(b.a.c, b.b.c) + I.bendClear, _ = (N, te) => te > O && N < E;
    let T = b.a.m, R = b.b.m;
    b.a.el.kind === "node" ? T = re(b.a.el) + b.a.el.m / 2 + I.startClear : b.a.el.kind === "label" && (T = b.a.m + I.corner), b.b.el.kind === "node" ? R = re(b.b.el) - b.b.el.m / 2 - I.endClear : b.b.el.kind === "label" && (R = b.b.m - I.corner);
    for (const N of h[d(b.a.layer)] ?? [])
      N === b.a.el || N.kind !== "node" && N.kind !== "label" || pe.get(N) === b.chain || _(k(N), k(N) + N.c) && (T = Math.max(T, re(N) + N.m / 2 + I.bendClear));
    for (const N of h[d(b.b.layer)] ?? [])
      N === b.b.el || N.kind !== "node" && N.kind !== "label" || pe.get(N) === b.chain || _(k(N), k(N) + N.c) && (R = Math.min(R, re(N) - N.m / 2 - I.bendClear));
    for (const N of Y) {
      if (!_(N.c, N.c + N.cw)) continue;
      const te = N.m, ne = N.m + N.mw;
      te > b.a.m && te < b.b.m && (R = Math.min(R, te - I.bendClear)), ne > b.a.m && ne < b.b.m && (T = Math.max(T, ne + I.bendClear));
    }
    if (R - T < 2) {
      const N = (Q[d(b.a.layer)] ?? 0) + (U[d(b.a.layer)] ?? 0) / 2, te = (Q[d(b.b.layer)] ?? 0) - (U[d(b.b.layer)] ?? 0) / 2, ne = Math.min(b.b.m - 1, Math.max(b.a.m + 1, (N + te) / 2));
      T = ne - 1, R = ne + 1;
    }
    b.lo = T, b.hi = R;
  }
  for (const b of P.values()) lp(b);
  const Pe = /* @__PURE__ */ new Map();
  for (const b of a) {
    const O = w.get(b.id) ?? [], E = /* @__PURE__ */ new Map();
    for (const fe of $) fe.chain === b.id && E.set(fe.index, fe.lane);
    const _ = [];
    O.forEach((fe, oe) => {
      _.push({ m: fe.m, c: fe.c });
      const ke = E.get(oe), it = O[oe + 1];
      ke !== void 0 && it && _.push({ m: ke, c: fe.c }, { m: ke, c: it.c });
    });
    const T = Zi(Ai(_));
    let R = null, N = null;
    const te = b.edge.label;
    if (te && b.labelEl) {
      const fe = re(b.labelEl), oe = k(b.labelEl) + b.labelEl.anchor;
      e ? (R = { m: fe - te.width / 2, c: oe - b.edge.labelGap - te.height, mw: te.width, cw: te.height }, N = { ...R, c: R.c - b.edge.statusRoom }) : (R = { m: fe - te.height / 2, c: oe + b.edge.labelGap, mw: te.height, cw: te.width }, N = { ...R, c: R.c + b.edge.statusRoom });
    }
    const ne = O[0], ye = O[O.length - 1], xe = b.midEl, me = O.find((fe) => fe.el === xe), Te = xe === b.elements[0] || !me ? { m: ne.m, c: ne.c } : { m: re(xe), c: me.c };
    Pe.set(b.id, { cubics: T, first: { m: ne.m, c: ne.c }, last: { m: ye.m, c: ye.c }, label: R, labelAside: N, mid: Te });
  }
  let M = 1 / 0, D = -1 / 0, C = 1 / 0, ee = -1 / 0;
  const B = (b) => {
    M = Math.min(M, b.m), D = Math.max(D, b.m + b.mw), C = Math.min(C, b.c), ee = Math.max(ee, b.c + b.cw);
  };
  for (const b of q.values()) B(b);
  for (const b of de.values()) B(b);
  for (const b of Pe.values()) {
    for (const O of b.cubics) for (const E of O) B({ m: E.m, c: E.c, mw: 0, cw: 0 });
    b.label && B(b.label), b.labelAside && B(b.labelAside);
  }
  for (const b of h) for (const O of b) O.kind === "anchor" && B({ m: re(O), c: k(O), mw: 0, cw: O.c });
  return M === 1 / 0 && (M = 0, D = 0, C = 0, ee = 0), { nodes: q, groups: de, chains: Pe, extent: { m0: M, m1: D, c0: C, c1: ee } };
}
function cp(t) {
  const e = [];
  for (const [s, o] of t) e.push([s, 1], [o, -1]);
  e.sort((s, o) => s[0] - o[0] || s[1] - o[1]);
  let n = 0, r = 0;
  for (const [, s] of e)
    n += s, r = Math.max(r, n);
  return Math.max(1, r);
}
function lp(t) {
  const e = (o) => [Math.min(o.a.c, o.b.c), Math.max(o.a.c, o.b.c)], n = t.slice().sort((o, i) => e(o)[0] - e(i)[0]), r = [];
  let s = -1 / 0;
  for (const o of n) {
    const [i, a] = e(o), c = r[r.length - 1];
    c && i < s + I.laneGap ? (c.push(o), s = Math.max(s, a)) : (r.push([o]), s = a);
  }
  for (const o of r) {
    const i = (f) => (f.a.c + f.b.c) / 2, a = o.filter((f) => f.b.c < f.a.c).sort((f, p) => i(f) - i(p)), c = o.filter((f) => f.b.c > f.a.c).sort((f, p) => i(p) - i(f)), l = [...a, ...c], u = Math.max(...l.map((f) => f.lo)), h = Math.min(...l.map((f) => f.hi)), d = l.length;
    if (d === 1 || h - u >= 0) {
      const f = Math.max(0, h - u), p = d > 1 ? Math.min(I.laneGap * 1.5, f / (d - 1)) : 0, m = (u + h) / 2;
      l.forEach((x, v) => {
        x.lane = d === 1 ? (x.lo + x.hi) / 2 : m + (v - (d - 1) / 2) * p;
      });
    } else
      for (const f of l) f.lane = (f.lo + f.hi) / 2;
  }
}
function Ai(t) {
  const e = [];
  for (const n of t) {
    const r = e[e.length - 1];
    r && Math.abs(r.m - n.m) < 0.01 && Math.abs(r.c - n.c) < 0.01 || e.push(n);
  }
  for (let n = e.length - 2; n > 0; n--) {
    const r = e[n - 1], s = e[n], o = e[n + 1], i = Math.hypot(o.m - r.m, o.c - r.c) || 1, a = Math.abs((s.m - r.m) * (o.c - r.c) - (s.c - r.c) * (o.m - r.m)) / i, c = (s.m - r.m) * (o.m - s.m) + (s.c - r.c) * (o.c - s.c);
    a < 0.05 && c >= 0 && e.splice(n, 1);
  }
  return e;
}
function Vs(t, e, n, r) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (r.get(t.group) ?? 0);
}
function Js(t, e, n, r) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (r.get(t.group) ?? 0);
}
function Ks(t, e, n, r, s, o, i) {
  const a = [], c = o ? I.minRankGapRight : I.minRankGapDown;
  let l = 0;
  for (let u = 0; u < t.length; u++) {
    if (u === 0) {
      a.push(0);
      continue;
    }
    let h = I.layerGap;
    const d = t[u]?.some((f) => f.kind === "node") ? u - 1 : u;
    h = Math.max(h, (c - (e[d] ?? 0)) / 2, i.get(u) ?? 0);
    for (const f of n)
      f.first === u && (h = Math.max(h, (r.get(f.group) ?? 0) + I.frameClear)), f.last === u - 1 && (h = Math.max(h, (s.get(f.group) ?? 0) + I.frameClear));
    l += (e[u - 1] ?? 0) / 2 + h + (e[u] ?? 0) / 2, a.push(l);
  }
  return a;
}
function up(t, e, n) {
  const r = t[n], s = t[n + 1];
  if (!r || !s || r.length === 0 || s.length === 0) return 0;
  const o = new Map(s.map((u, h) => [u, h])), i = [];
  for (const u of r) {
    const h = [];
    for (const d of e.get(u) ?? []) {
      const f = o.get(d);
      f !== void 0 && h.push(f);
    }
    h.sort((d, f) => d - f), i.push(...h);
  }
  const a = new Array(s.length + 1).fill(0);
  let c = 0, l = 0;
  for (const u of i) {
    let h = 0;
    for (let d = u + 1; d > 0; d -= d & -d) h += a[d] ?? 0;
    c += l - h;
    for (let d = u + 1; d <= s.length; d += d & -d) a[d] = (a[d] ?? 0) + 1;
    l++;
  }
  return c;
}
function qs(t, e) {
  let n = 0;
  for (let r = 0; r + 1 < t.length; r++) n += up(t, e, r);
  return n;
}
function bn(t, e) {
  let n = 0;
  for (const r of t) for (const s of e) r > s && n++;
  return n;
}
function hp(t, e, n, r, s) {
  const o = /* @__PURE__ */ new Map();
  let i = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const x = m.pop();
      if (o.has(x)) continue;
      o.set(x, i++);
      const v = n.get(x) ?? [];
      for (let y = v.length - 1; y >= 0; y--) m.push(v[y]);
    }
  };
  for (const p of t) for (const m of p) m.kind === "anchor" && (e.get(m)?.length ?? 0) === 0 && a(m);
  for (const p of r) (e.get(p)?.length ?? 0) === 0 && a(p);
  for (const p of r) a(p);
  for (const p of s) for (const m of p.elements) o.has(m) || o.set(m, i++);
  for (const p of t) for (const m of p) o.has(m) || o.set(m, i++);
  const c = /* @__PURE__ */ new Map(), l = (p) => {
    const m = /* @__PURE__ */ new Map();
    for (const x of t)
      for (const v of x) {
        if (v.group === null) continue;
        const y = m.get(v.group) ?? { sum: 0, n: 0 };
        y.sum += p(v), y.n += 1, m.set(v.group, y);
      }
    for (const [x, v] of m) c.set(x, v.sum / v.n);
  }, u = (p) => o.get(p) ?? 0;
  l(u);
  for (let p = 0; p < t.length; p++) t[p] = Ys(t[p] ?? [], u, c);
  let h = t.map((p) => p.slice()), d = qs(t, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, x = /* @__PURE__ */ new Map();
    for (const g of t) g.forEach((w, $) => x.set(w, g.length > 1 ? $ / (g.length - 1) : 0.5));
    const v = m ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const g of v) {
      const w = t[g] ?? [], $ = (L) => {
        const U = ((m ? e.get(L) : n.get(L)) ?? []).map((j) => x.get(j)).filter((j) => j !== void 0);
        return U.length === 0 ? x.get(L) ?? 0 : U.reduce((j, V) => j + V, 0) / U.length;
      }, P = new Map(w.map((L) => [L, $(L)]));
      t[g] = Ys(w, (L) => P.get(L) ?? 0, c), t[g]?.forEach((L, W, U) => x.set(L, U.length > 1 ? W / (U.length - 1) : 0.5));
    }
    const y = /* @__PURE__ */ new Map();
    for (const g of t) g.forEach((w, $) => y.set(w, g.length > 1 ? $ / (g.length - 1) : 0.5));
    l((g) => y.get(g) ?? 0), dp(t, e, n);
    const k = qs(t, n);
    k < d ? (d = k, h = t.map((g) => g.slice()), f = 0) : f++;
  }
  for (let p = 0; p < t.length; p++) t[p] = h[p] ?? [];
}
function dp(t, e, n) {
  const r = /* @__PURE__ */ new Map();
  for (const o of t) o.forEach((i, a) => r.set(i, a));
  const s = (o, i) => (i.get(o) ?? []).map((a) => r.get(a) ?? 0);
  for (let o = 0; o < 6; o++) {
    let i = !1;
    for (let a = 0; a < t.length; a++) {
      const c = t[a];
      if (c)
        for (let l = 0; l + 1 < c.length; l++) {
          const u = c[l], h = c[l + 1];
          if (u.group !== h.group || u.kind === "title" || h.kind === "title") continue;
          const d = s(u, e), f = s(h, e), p = s(u, n), m = s(h, n), x = bn(d, f) + bn(p, m);
          bn(f, d) + bn(m, p) < x && (c[l] = h, c[l + 1] = u, r.set(u, l + 1), r.set(h, l), i = !0);
        }
    }
    if (!i) break;
  }
}
function Ys(t, e, n) {
  const r = [], s = /* @__PURE__ */ new Map();
  for (const u of t) {
    if (u.group === null) {
      r.push({ key: e(u), els: [u], group: null });
      continue;
    }
    let h = s.get(u.group);
    h || (h = { key: 0, els: [], group: u.group }, s.set(u.group, h), r.push(h)), h.els.push(u);
  }
  const o = (u) => u.kind === "title" ? -1 / 0 : e(u);
  for (const u of s.values()) {
    u.els.sort((d, f) => o(d) - o(f));
    const h = u.els.filter((d) => d.kind !== "title");
    u.key = h.length > 0 ? h.reduce((d, f) => d + e(f), 0) / h.length : 0;
  }
  const i = r.map((u, h) => ({ entry: u, index: h }));
  i.sort((u, h) => u.entry.key - h.entry.key || u.index - h.index);
  const a = i.map((u) => u.entry), c = a.map((u, h) => u.group !== null ? h : -1).filter((u) => u >= 0), l = a.filter((u) => u.group !== null).sort((u, h) => (n.get(u.group ?? "") ?? 0) - (n.get(h.group ?? "") ?? 0) || (u.group ?? "").localeCompare(h.group ?? ""));
  return c.forEach((u, h) => {
    a[u] = l[h];
  }), a.flatMap((u) => u.els);
}
function fp(t, e, n, r) {
  for (const s of n.values())
    for (const o of e) {
      const i = o.elements.filter((l) => l.group !== s.group && l.layer >= s.first && l.layer <= s.last && l.kind !== "node");
      if (i.length < 2) continue;
      const a = (l) => {
        const u = t[r(l.layer)] ?? [], h = u.indexOf(l), d = u.findIndex((f) => f.group === s.group);
        return d < 0 || h < 0 ? null : h < d ? "before" : "after";
      }, c = a(i[0]);
      if (c !== null)
        for (const l of i.slice(1)) {
          const u = a(l);
          if (u === c || u === null) continue;
          const h = t[r(l.layer)] ?? [];
          if (h.splice(h.indexOf(l), 1), c === "before") h.splice(h.findIndex((d) => d.group === s.group), 0, l);
          else {
            let d = -1;
            h.forEach((f, p) => {
              f.group === s.group && (d = p);
            }), h.splice(d + 1, 0, l);
          }
        }
    }
}
function Ri(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(I.portEdge, n.nearStart), Math.max(I.portEdge, n.nearEnd)] : [Math.max(I.portEdge, n.farStart), Math.max(I.portEdge, n.farEnd)] : [I.portEdge, I.portEdge];
}
function ji(t, e) {
  return Math.max(I.portGap, t + e);
}
function pp(t) {
  const e = /* @__PURE__ */ new Map(), n = (r, s, o) => {
    const i = e.get(r) ?? { near: [], far: [] };
    i[s].push(o), e.set(r, i);
  };
  for (const r of t) {
    const s = r.elements[0], o = r.elements[r.elements.length - 1];
    s.kind === "node" && n(s, "far", r.edge.corridor), o.kind === "node" && n(o, "near", r.edge.corridor);
  }
  for (const [r, s] of e) {
    let o = r.c;
    for (const i of ["near", "far"]) {
      const a = s[i], c = a.length;
      if (c < 1) continue;
      const [l, u] = Ri(r.node, i), h = Math.max(0, ...a);
      o = Math.max(o, l + u + (c - 1) * ji(h, h) + (c > 1 ? 0 : 2 * I.portEdge));
    }
    o > r.c + 0.01 && (r.c = Math.ceil(o / 2) * 2, r.anchor = r.c / 2);
  }
}
function mp(t, e, n, r, s, o, i, a) {
  const c = new Set(t.members), l = [];
  for (let y = t.first; y <= t.last; y++) l.push((e[n(y)] ?? []).filter((k) => c.has(k)));
  for (const y of l) {
    let k = 0;
    y.forEach((g, w) => {
      w > 0 && (k += _t(y[w - 1], g)), g.offset = k, k += g.c;
    });
  }
  for (let y = 0; y < 30; y++) {
    const k = y % 2 === 0 ? l : l.slice().reverse();
    for (const g of k)
      g.forEach((w, $) => {
        if (w.kind === "title") return;
        const P = [...r.get(w) ?? [], ...s.get(w) ?? []].filter((K) => c.has(K));
        let L = w.offset;
        if (P.length > 0) {
          let K = 0, Q = 0;
          for (const re of P) {
            const q = o.get(w)?.get(re) ?? 1;
            K += q * (re.offset + re.anchor), Q += q;
          }
          L = K / Q - w.anchor;
        }
        const W = g[$ - 1], U = g[$ + 1], j = W ? W.offset + W.c + _t(W, w) : -1 / 0, V = U ? U.offset - w.c - _t(w, U) : 1 / 0;
        w.offset = Math.min(Math.max(L, j), Math.max(j, V));
      });
  }
  const u = l.find((y) => y.some((k) => k.kind === "title")), h = u?.find((y) => y.kind === "title");
  if (u && h) {
    const y = t.members.filter((w) => w.kind !== "hold" && w.kind !== "title");
    h.offset = y.length > 0 ? Math.min(...y.map((w) => w.offset)) : 0;
    let k = h.offset + h.c, g = h;
    for (const w of u)
      w === h || w.kind === "hold" || (w.offset = Math.max(w.offset, k + _t(g, w)), k = w.offset + w.c, g = w);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const y of t.members)
    y.kind !== "hold" && (d = Math.min(d, y.offset), f = Math.max(f, y.offset + y.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = I.groupPad + (i ? I.groupHeader : 0);
  let m = f - d;
  const x = i ? I.groupHeader : a;
  let v = 0;
  m < x && (v = (x - m) / 2, m = x);
  for (const y of t.members) y.offset = y.kind === "hold" ? p + v : y.offset - d + p + v;
  t.size = p + m + I.groupPad;
}
function gp(t, e, n, r, s) {
  const o = [], i = /* @__PURE__ */ new Map();
  for (const v of e.values()) {
    const y = { kind: "block", block: v, top: 0 };
    o.push(y);
    for (const k of v.members) i.set(k, y);
  }
  for (const v of t)
    for (const y of v) {
      if (i.has(y)) continue;
      const k = { kind: "el", el: y, top: 0 };
      o.push(k), i.set(y, k);
    }
  const a = (v) => v.kind === "el" ? v.el.c : v.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const v of o)
    c.set(v, /* @__PURE__ */ new Map()), l.set(v, /* @__PURE__ */ new Map());
  for (const v of t)
    for (let y = 0; y + 1 < v.length; y++) {
      const k = v[y], g = v[y + 1], w = i.get(k), $ = i.get(g);
      if (w === $) continue;
      const P = w.kind === "block" || $.kind === "block" ? I.blockGap : _t(k, g), L = l.get(w)?.get($) ?? -1 / 0;
      P > L && (l.get(w)?.set($, P), c.get($)?.set(w, P));
    }
  const u = new Map(o.map((v) => [v, c.get(v)?.size ?? 0])), h = o.filter((v) => u.get(v) === 0), d = [];
  for (; h.length > 0; ) {
    const v = h.shift();
    d.push(v);
    for (const y of l.get(v)?.keys() ?? []) {
      const k = (u.get(y) ?? 0) - 1;
      u.set(y, k), k === 0 && h.push(y);
    }
  }
  if (d.length < o.length) {
    const v = new Set(d);
    for (const y of o) v.has(y) || d.push(y);
  }
  for (const v of d) {
    let y = 0;
    for (const [k, g] of c.get(v) ?? []) y = Math.max(y, k.top + a(k) + g);
    v.top = y;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [v, y] of i) f.set(v, y.kind === "block" ? v.offset + v.anchor : v.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const v of o) {
    const y = [], k = v.kind === "el" ? [v.el] : v.block.members;
    for (const g of k)
      for (const w of [...n.get(g) ?? [], ...r.get(g) ?? []]) {
        const $ = i.get(w);
        !$ || $ === v || y.push({ own: f.get(g) ?? 0, other: $, otherRel: f.get(w) ?? 0, w: s.get(g)?.get(w) ?? 1 });
      }
    p.set(v, y);
  }
  const m = /* @__PURE__ */ new Map();
  for (const v of o) m.set(v, { preds: [...c.get(v) ?? []], succs: [...l.get(v) ?? []] });
  const x = d.slice().reverse();
  for (let v = 0; v < 60; v++) {
    const y = v % 2 === 0 ? d : x;
    let k = 0;
    for (const g of y) {
      const w = p.get(g) ?? [];
      if (w.length === 0) continue;
      let $ = 0, P = 0;
      for (const K of w)
        $ += K.w * (K.other.top + K.otherRel - K.own), P += K.w;
      const L = $ / P;
      let W = -1 / 0, U = 1 / 0;
      const j = m.get(g);
      for (const [K, Q] of j?.preds ?? []) W = Math.max(W, K.top + a(K) + Q);
      for (const [K, Q] of j?.succs ?? []) U = Math.min(U, K.top - a(g) - Q);
      W > U && (U = W);
      const V = Math.min(Math.max(L, W), U);
      k = Math.max(k, Math.abs(V - g.top)), g.top = V;
    }
    if (k < 0.05 && v > 4) break;
  }
  for (const v of o)
    v.kind === "el" ? v.el.pos = v.top : v.block.top = v.top;
}
function vp(t, e, n, r, s) {
  const o = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? r.get(l.group) : void 0;
    return h ? h.top + h.size + I.blockGap : s(l) + l.c + _t(l, u);
  }, i = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? r.get(l.group) : void 0;
    return h ? h.top - I.blockGap : s(l) - _t(u, l);
  }, a = (l, u) => {
    const h = e[n(l.layer)] ?? [], d = h.indexOf(l), f = h[d - 1], p = h[d + 1], m = s(l) + u;
    if (f && o(f, l) > m + 0.01 || p && m + l.c > i(p, l) + 0.01) return !1;
    const x = l.group !== null ? r.get(l.group) : void 0;
    if (x) {
      const v = l.offset + u;
      if (v < I.groupPad - 0.01 || v + l.c > x.size - I.groupPad + 0.01) return !1;
      l.offset = v;
    } else l.pos += u;
    return !0;
  }, c = (l) => l.kind === "node" ? s(l) + (l.node?.attach?.centre(l.c) ?? l.c / 2) : s(l) + l.anchor;
  for (let l = 0; l < 3; l++)
    for (const u of t)
      for (let h = 1; h + 1 < u.elements.length; h++) {
        const d = u.elements[h];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = s(d) + d.anchor, p = [c(u.elements[h - 1]) - f, c(u.elements[h + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < I.straightReach).sort((m, x) => Math.abs(m) - Math.abs(x));
        for (const m of p) if (a(d, m)) break;
      }
}
function bp(t, e) {
  const n = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map(), s = (o, i, a, c, l) => {
    let u = r.get(o);
    u || (u = /* @__PURE__ */ new Map(), r.set(o, u)), u.set(i, [...u.get(i) ?? [], { key: a, other: c, corridor: l }]);
  };
  for (const o of t) {
    const i = o.elements[0], a = o.elements[o.elements.length - 1], c = o.elements[1], l = o.elements[o.elements.length - 2];
    i.kind === "node" && s(i, "far", `out:${o.id}`, e(c) + c.anchor, o.edge.corridor), a.kind === "node" && s(a, "near", `in:${o.id}`, e(l) + l.anchor, o.edge.corridor);
  }
  for (const [o, i] of r)
    for (const [a, c] of i) {
      c.sort(($, P) => $.other - P.other || $.key.localeCompare(P.key));
      const l = e(o), [u, h] = Ri(o.node, a), d = l + u, f = l + o.c - h, p = Math.min(Math.max(d, l + (o.node?.attach?.centre(o.c) ?? o.c / 2)), Math.max(d, f)), m = c.length;
      if (m === 1) {
        const $ = c[0];
        n.set($.key, p);
        continue;
      }
      const x = [];
      for (let $ = 0; $ + 1 < m; $++) x.push(Math.max(I.portSpread, ji(c[$].corridor, c[$ + 1].corridor)));
      const v = x.reduce(($, P) => $ + P, 0), y = v > 0 ? Math.min(1, Math.max(0, f - d) / v) : 0, k = v * y;
      let g = p - k / 2;
      g < d && (g = d), g + k > f && (g = Math.max(d, f - k));
      let w = g;
      c.forEach(($, P) => {
        n.set($.key, w), w += (x[P] ?? 0) * y;
      });
    }
  return n;
}
function Xs(t, e) {
  return [t, { m: t.m + (e.m - t.m) / 3, c: t.c + (e.c - t.c) / 3 }, { m: t.m + 2 * (e.m - t.m) / 3, c: t.c + 2 * (e.c - t.c) / 3 }, e];
}
const yn = 0.5523;
function Zi(t) {
  const e = [];
  if (t.length < 2) return e;
  let n = t[0];
  for (let r = 1; r < t.length; r++) {
    const s = t[r], o = t[r + 1];
    if (!o) {
      Math.hypot(s.m - n.m, s.c - n.c) > 0.01 && e.push(Xs(n, s));
      break;
    }
    const i = t[r - 1], a = Math.hypot(s.m - i.m, s.c - i.c), c = Math.hypot(o.m - s.m, o.c - s.c), l = Math.min(I.corner, a / 2, c / 2), u = { m: (s.m - i.m) / (a || 1), c: (s.c - i.c) / (a || 1) }, h = { m: (o.m - s.m) / (c || 1), c: (o.c - s.c) / (c || 1) }, d = { m: s.m - u.m * l, c: s.c - u.c * l }, f = { m: s.m + h.m * l, c: s.c + h.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(Xs(n, d)), l > 0.01 && e.push([d, { m: d.m + u.m * l * yn, c: d.c + u.c * l * yn }, { m: f.m - h.m * l * yn, c: f.c - h.c * l * yn }, f]), n = f;
  }
  return e;
}
function Qs(t, e) {
  return Math.max(0, t.bands.findIndex(([n, r]) => e >= n && e <= r));
}
function eo(t, e, n) {
  const r = t.direction === "right", s = new Set(t.nodes.map((M) => M.id)), i = t.edges.filter((M) => s.has(M.from) && s.has(M.to) && M.from !== M.to).map((M) => {
    const D = e.reversed.has(M.id), C = D ? M.to : M.from, ee = D ? M.from : M.to;
    return { edge: M, u: C, v: ee, reversed: D, bu: Qs(n, e.rank.get(C) ?? 0), bv: Qs(n, e.rank.get(ee) ?? 0) };
  }), a = i.filter((M) => M.bu !== M.bv), c = [];
  n.bands.forEach(([M, D], C) => {
    const ee = a.some((_) => _.bv === C) ? 1 : 0, B = { right: r, nodes: [], anchors: [], edges: [], groups: [] }, b = /* @__PURE__ */ new Set();
    for (const _ of t.nodes) {
      const T = e.rank.get(_.id) ?? 0;
      T < M || T > D || (b.add(_.id), B.nodes.push({ node: _, layer: 2 * (T - M + ee) }));
    }
    const O = new Set(t.nodes.filter((_) => b.has(_.id) && _.group !== null).map((_) => _.group));
    B.groups = t.groups.filter((_) => O.has(_.id) || C === 0 && !t.nodes.some((T) => T.group === _.id));
    const E = 2 * (D - M + ee + 1);
    for (const _ of i)
      if (_.bu === C && _.bv === C) B.edges.push({ edge: _.edge, from: `n:${_.u}`, to: `n:${_.v}`, labelled: !0 });
      else if (_.bu === C) {
        const T = `x:${_.edge.id}`;
        B.anchors.push({ key: T, layer: E, corridor: _.edge.corridor }), B.edges.push({ edge: _.edge, from: `n:${_.u}`, to: T, labelled: !0 });
      } else if (_.bv === C) {
        const T = `e:${_.edge.id}`;
        B.anchors.push({ key: T, layer: 0, corridor: _.edge.corridor }), B.edges.push({ edge: _.edge, from: T, to: `n:${_.v}`, labelled: !1 });
      }
    c.push(ap(B));
  });
  const l = Math.min(I.gutterLaneMax, Math.max(I.laneGap, ...a.map((M) => 2 * M.edge.corridor))), u = /* @__PURE__ */ new Map();
  for (const M of a) {
    const D = M.bv - 1;
    u.set(D, [...u.get(D) ?? [], M]);
  }
  const h = [];
  let d = 0;
  c.forEach((M, D) => {
    h.push({ dm: -M.extent.m0, dc: d - M.extent.c0 });
    const C = u.get(D)?.length ?? 0;
    d += M.extent.c1 - M.extent.c0 + 2 * I.gutterPad + Math.max(0, C - 1) * l;
  });
  const f = (M, D) => ({ m: D.m + (h[M]?.dm ?? 0), c: D.c + (h[M]?.dc ?? 0) }), p = (M, D) => ({ ...D, m: D.m + (h[M]?.dm ?? 0), c: D.c + (h[M]?.dc ?? 0) }), m = (M) => {
    const D = c[M.bu]?.chains.get(M.edge.id);
    return D ? f(M.bu, D.last) : { m: 0, c: 0 };
  }, x = Math.max(0, ...c.map((M) => M.extent.m1 - M.extent.m0)), v = [...a].sort((M, D) => m(M).c - m(D).c || M.edge.id.localeCompare(D.edge.id)), y = /* @__PURE__ */ new Map(), k = /* @__PURE__ */ new Map();
  v.forEach((M, D) => {
    y.set(M, x + I.lanePad + (v.length - 1 - D) * I.laneGap), k.set(M, -28 - D * I.laneGap);
  });
  const g = /* @__PURE__ */ new Map();
  for (const [M, D] of u) {
    const C = D.slice().sort((b, O) => m(b).c - m(O).c || b.edge.id.localeCompare(O.edge.id)), ee = c[M], B = (h[M]?.dc ?? 0) + (ee?.extent.c1 ?? 0) + I.gutterPad;
    C.forEach((b, O) => g.set(b, B + (C.length - 1 - O) * l));
  }
  const w = (M) => r ? { x: M.m, y: M.c } : { x: M.c, y: M.m }, $ = (M) => r ? { x: M.m, y: M.c, width: M.mw, height: M.cw } : { x: M.c, y: M.m, width: M.cw, height: M.mw }, P = /* @__PURE__ */ new Map(), L = /* @__PURE__ */ new Map(), W = /* @__PURE__ */ new Map();
  c.forEach((M, D) => {
    for (const [C, ee] of M.nodes) {
      const B = p(D, ee);
      P.set(C, $(B));
      const b = e.rank.get(C) ?? 0, O = W.get(b);
      W.set(b, O ? { m0: Math.min(O.m0, B.m), m1: Math.max(O.m1, B.m + B.mw), c0: Math.min(O.c0, B.c), c1: Math.max(O.c1, B.c + B.cw) } : { m0: B.m, m1: B.m + B.mw, c0: B.c, c1: B.c + B.cw });
    }
    for (const [C, ee] of M.groups) L.set(C, $(p(D, ee)));
  });
  const U = (M, D) => D.map((C) => f(M, C)), j = /* @__PURE__ */ new Map();
  for (const M of i) {
    const D = c[M.bu]?.chains.get(M.edge.id);
    if (!D) continue;
    let C = D.cubics.map((R) => U(M.bu, R)), ee = f(M.bu, D.mid);
    const B = D.label ? p(M.bu, D.label) : null, b = D.labelAside ? p(M.bu, D.labelAside) : null;
    if (M.bu !== M.bv) {
      const R = c[M.bv]?.chains.get(M.edge.id);
      if (!R) continue;
      const N = f(M.bu, D.last), te = f(M.bv, R.first), ne = y.get(M) ?? x, ye = k.get(M) ?? 0, xe = g.get(M) ?? N.c;
      C.push(...Zi(Ai([N, { m: ne, c: N.c }, { m: ne, c: xe }, { m: ye, c: xe }, { m: ye, c: te.c }, te]))), C.push(...R.cubics.map((me) => U(M.bv, me))), D.label || (ee = { m: ne, c: (N.c + xe) / 2 });
    }
    if (M.reversed && (C = C.slice().reverse().map((R) => [R[3], R[2], R[1], R[0]])), C.length === 0) continue;
    const O = C.map((R) => R.map(w)), E = O[O.length - 1];
    let _ = { x: E[3].x - E[2].x, y: E[3].y - E[2].y };
    Math.hypot(_.x, _.y) < 0.01 && (_ = { x: E[3].x - E[0].x, y: E[3].y - E[0].y });
    const T = Math.hypot(_.x, _.y) || 1;
    j.set(M.edge.id, {
      id: M.edge.id,
      segments: O,
      mid: w(ee),
      axis: r ? "horizontal" : "vertical",
      label: B ? $(B) : null,
      labelAside: b ? $(b) : null,
      start: O[0][0],
      end: E[3],
      endDirection: { x: _.x / T, y: _.y / T }
    });
  }
  let V = 1 / 0, K = 1 / 0, Q = -1 / 0, re = -1 / 0;
  const q = (M) => {
    V = Math.min(V, M.x), K = Math.min(K, M.y), Q = Math.max(Q, M.x + M.width), re = Math.max(re, M.y + M.height);
  };
  for (const M of P.values()) q(M);
  for (const M of L.values()) q(M);
  for (const M of j.values()) {
    M.label && q(M.label), M.labelAside && q(M.labelAside);
    for (const D of M.segments) for (const C of D) q({ x: C.x, y: C.y, width: 0, height: 0 });
  }
  V === 1 / 0 && (V = 0, K = 0, Q = 0, re = 0);
  const de = I.margin - V, pe = I.margin - K, Y = (M) => ({ x: M.x + de, y: M.y + pe, width: M.width, height: M.height }), Pe = (M) => ({ x: M.x + de, y: M.y + pe });
  for (const [M, D] of P) P.set(M, Y(D));
  for (const [M, D] of L) L.set(M, Y(D));
  for (const [M, D] of j)
    j.set(M, {
      ...D,
      segments: D.segments.map((C) => C.map(Pe)),
      mid: Pe(D.mid),
      label: D.label ? Y(D.label) : null,
      labelAside: D.labelAside ? Y(D.labelAside) : null,
      start: Pe(D.start),
      end: Pe(D.end)
    });
  return {
    layout: { direction: t.direction, width: Q - V + 2 * I.margin, height: re - K + 2 * I.margin, nodes: P, groups: L, edges: j, bands: n.bands.length },
    rankExtent: W
  };
}
function $r(t, e, n) {
  const r = I.referenceHeight - I.referencePad, s = I.referenceHeight * n - I.referencePad;
  return Math.min(I.zoomCap, s / Math.max(1, t), r / Math.max(1, e));
}
function yp(t, e, n, r) {
  const s = (p, m) => {
    let x = 1 / 0, v = -1 / 0, y = 1 / 0, k = -1 / 0;
    for (let g = p; g <= m; g++) {
      const w = t.rankExtent.get(g);
      w && (x = Math.min(x, w.m0), v = Math.max(v, w.m1), y = Math.min(y, w.c0), k = Math.max(k, w.c1));
    }
    return x === 1 / 0 ? { main: 0, cross: 0 } : { main: v - x, cross: k - y };
  }, o = t.layout, i = n ? o.width : o.height, a = n ? o.height : o.width, c = s(0, e.maxRank), l = Math.max(0, i - c.main), u = Math.max(0, a - c.cross), h = (p, m) => n ? $r(p, m, r) : $r(m, p, r);
  let d = null, f = h(i, a);
  for (let p = 2; p <= Math.min(I.foldMax, e.breaks.length + 1); p++) {
    const m = wp(e, p, (k, g) => s(k, g).main);
    if (!m) continue;
    let x = 0, v = 0;
    for (const [k, g] of m) {
      const w = s(k, g);
      x = Math.max(x, w.main), v += w.cross + u * 0.5;
    }
    v += u * 0.5 + (p - 1) * (2 * I.gutterPad + I.laneGap), x += l + 2 * I.lanePad + 2 * I.laneGap;
    const y = h(x, v);
    y > f * (f >= I.readableZoom ? I.foldGain : 1.02) && (d = { bands: m }, f = y);
  }
  return d;
}
function wp(t, e, n) {
  const r = t.maxRank, s = [0, ...t.breaks.filter((h) => h > 0 && h <= r)], o = s.length;
  if (e > o) return null;
  const i = (h) => h + 1 < o ? s[h + 1] - 1 : r, a = /* @__PURE__ */ new Map(), c = (h, d) => {
    const f = `${String(h)}|${String(d)}`, p = a.get(f);
    if (p) return p;
    let m;
    if (d === 1) m = { cost: n(s[h], r), split: [] };
    else {
      m = { cost: 1 / 0, split: [] };
      for (let x = h + 1; x <= o - d + 1; x++) {
        const v = n(s[h], i(x - 1)), y = c(x, d - 1), k = Math.max(v, y.cost);
        k < m.cost - 0.01 && (m = { cost: k, split: [x, ...y.split] });
      }
    }
    return a.set(f, m), m;
  }, l = c(0, e);
  if (!Number.isFinite(l.cost)) return null;
  const u = [0, ...l.split];
  return u.map((h, d) => [s[h], d + 1 < u.length ? s[u[d + 1]] - 1 : r]);
}
function xp(t) {
  const e = ip(t), n = eo(t, e, { bands: [[0, e.maxRank]] });
  if (t.aspect === void 0 || e.breaks.length === 0) return n.layout;
  const r = t.direction === "right", s = yp(n, e, r, t.aspect);
  if (!s) return n.layout;
  const o = eo(t, e, s).layout, i = (c) => $r(c.width, c.height, t.aspect ?? 1), a = i(n.layout);
  return i(o) > a * (a >= I.readableZoom ? I.foldGain : 1.02) ? o : n.layout;
}
function kp(t) {
  switch (t) {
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
const ie = {
  minWidth: 136,
  maxText: 164,
  minHeight: 50,
  padX: 14,
  padY: 11,
  glyph: 16,
  glyphGap: 8,
  capRy: 6,
  pipeRx: 9,
  fold: 12,
  figure: 30,
  subGap: 2
}, dt = {
  maxText: 124,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function Zn(t, e, n) {
  const r = t.get(e), s = /* @__PURE__ */ new Set(), o = r?.[n];
  typeof o == "string" && s.add(o);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && s.add(a);
  }
  return [...s];
}
function $p(t, e) {
  const n = Zn(t, e, "sublabel");
  return n.length > 0 && n.every(Jf) ? J.sublabelMono : J.sublabel;
}
function Ci(t, e, n) {
  return t * J.label.line + (e > 0 ? ie.subGap + e * n.line : 0);
}
function _p(t, e, n) {
  const s = t.get(e)?.kind ?? "generic", o = kp(s), i = $p(t, e), a = Zn(t, e, "label"), c = Zn(t, e, "sublabel");
  let l = 0, u = 1, h = 0;
  for (const P of a) {
    const L = yt(P, J.label, ie.maxText, n);
    u = Math.max(u, L.length), l = Math.max(l, kr(L, J.label, n));
  }
  for (const P of c) {
    const L = yt(P, i, ie.maxText, n);
    h = Math.max(h, L.length), l = Math.max(l, kr(L, i, n));
  }
  l = Math.ceil(l);
  const d = Ci(u, h, i), f = o !== "person", p = f ? ie.glyph + ie.glyphGap : 0;
  let m = ie.padX, x = ie.padX, v = ie.padY, y = ie.padY;
  o === "cylinder" ? (v = ie.capRy * 2 + 7, y = 9) : o === "pipe" ? (m = ie.pipeRx * 2 + 6, x = ie.pipeRx + 12) : o === "cloud" ? (m = 22, x = 22, v = 15, y = 15) : o === "page" ? x = ie.padX + 4 : o === "person" && (v = 8 + ie.figure + 6, y = 6, m = 8, x = 8);
  let k = m + p + l + x, g = v + d + y;
  o === "person" ? k = Math.max(k, 76) : k = Math.max(k, ie.minWidth), o !== "person" && (g = Math.max(g, ie.minHeight + (o === "cylinder" ? 8 : 0))), k = Math.ceil(k / 2) * 2, g = Math.ceil(g / 2) * 2;
  const w = p + l, $ = o === "person" ? (k - l) / 2 : m + (k - m - x - w) / 2;
  return {
    id: e,
    shape: o,
    kind: s,
    width: k,
    height: g,
    glyph: f,
    textX: o === "person" ? k / 2 : $ + p,
    textTop: v,
    textBottom: g - y,
    textWidth: l,
    centred: o === "person",
    subStyle: i
  };
}
function Mp(t, e, n) {
  const r = Zn(t, e, "label"), s = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), o = t.scene.steps.some((l) => {
    const u = l.set?.[e]?.status;
    return typeof u == "string" && u !== "idle";
  });
  if (r.length === 0) return null;
  let i = 0, a = 1;
  for (const l of r) {
    const u = yt(l, J.edgeLabel, dt.maxText, n);
    a = Math.max(a, u.length), i = Math.max(i, kr(u, J.edgeLabel, n));
  }
  const c = s ? dt.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * J.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: o ? dt.statusRoom : 0 };
}
const _e = {
  title: 30,
  radius: 12,
  padX: 8,
  statusGap: 16,
  textGap: 7,
  markGap: 14,
  badgeInset: 10,
  minWidth: 240
}, Xe = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18
}, Qe = {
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
  badgeDx: 24,
  openDx: 19
}, Me = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, It = 11, to = 13, Oe = { height: 18, pad: 18, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3 }, no = 1.25, _r = 16 / 9;
function ro(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / _r) / Math.log(no));
  return _r * no ** Math.max(-8, Math.min(8, e));
}
const en = { size: 12, weight: 600, family: "sans", line: 16 };
function Jr(t, e, n) {
  const r = e === "error" ? Oe.errorRoom : 0;
  return t === null ? (e === "event" ? Oe.eventDot : Oe.dotWidth) + r : Math.ceil(n.width(t, J.packet)) + Oe.pad + r;
}
function Sp(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const r of t.scene.steps)
    for (const s of r.send ?? []) {
      const o = Jr(s.label ?? null, s.tone, e);
      for (let i = 0; i + 1 < s.path.length; i++)
        for (const a of t.edgesJoining(s.path[i] ?? "", s.path[i + 1] ?? "")) {
          const c = n.get(a) ?? { across: 0, along: 0 };
          n.set(a, { across: Math.max(c.across, Oe.height / 2 + Oe.clear), along: Math.max(c.along, o / 2 + Oe.clear) });
        }
    }
  return n;
}
function wn(t, e, n) {
  const r = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - r * r)));
}
function zp(t, e) {
  const n = e - 2 * Me.side, r = Math.max(2, Math.round(n / Me.bumpWidth)), s = n / r;
  if (t < Me.side || t > e - Me.side) return Me.base;
  const o = Math.min(r - 1, Math.floor((t - Me.side) / s)), i = Me.side + (o + 0.5) * s, a = s * Me.bumpRadius, c = Me.base + Math.sqrt(Math.max(0, a * a - (s / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function so(t, e) {
  const n = e - Me.base, r = n * Me.lobe, s = (e + Me.base) / 2, o = Math.sqrt(Math.max(0, r * r - (n / 2) ** 2)), i = t - s;
  return Math.abs(i) >= r ? Me.side : Math.max(0, Me.side + o - Math.sqrt(r * r - i * i));
}
function Op(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (r, s) => wn(r - s / 2, s / 2, ie.capRy), far: (r, s) => wn(r - s / 2, s / 2, ie.capRy), centre: (r) => r / 2 };
    case "pipe":
      return e ? { near: (r, s) => wn(r - s / 2, s / 2, ie.pipeRx), far: (r, s) => wn(r - s / 2, s / 2, ie.pipeRx), centre: (r) => r / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => Qe.headCy - Qe.headR - 1, far: () => 2, centre: (s) => s / 2 };
      const r = (s) => s < Qe.shoulderTop ? n / 2 - Qe.headR - 1 : s <= Qe.shoulderBottom ? n / 2 - Qe.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: r, far: r, centre: () => (Qe.shoulderTop + Qe.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (r, s) => Math.max(0, so(r, s) - 1), far: (r, s) => Math.max(0, so(r, s) - 1), centre: (r) => (r + Me.base) / 2 } : { near: (r) => Math.max(0, zp(r, n) - 1), far: () => 0, centre: (r) => r / 2 };
    default:
      return;
  }
}
function Ni(t, e, n) {
  let r = 0;
  const s = /* @__PURE__ */ new Set();
  for (const o of t.scene.steps) {
    const i = o.set?.[e]?.badge;
    typeof i == "string" && s.add(i);
  }
  for (const o of s) r = Math.max(r, Math.ceil(n.width(o, J.badge)) + 16);
  return r;
}
function Ep(t, e, n, r) {
  const s = Ni(t, e.id, r), o = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: It, nearEnd: It, farStart: s > 0 ? to : 6, farEnd: o ? It : 6 } : { nearStart: It + 3, nearEnd: s > 0 ? Math.max(to, s - 8 + 4) : 6, farStart: It, farEnd: o ? It : 6 };
}
function Pp(t, e, n) {
  const r = t.get(e), s = /* @__PURE__ */ new Set([r?.label ?? ""]);
  let o = 0, i = r?.change !== null && r?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && s.add(l.label), typeof l?.badge == "string" && (o = Math.max(o, n.width(l.badge, J.badge) + 16)), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of s) a = Math.max(a, n.width(c, J.groupLabel));
  return Math.ceil(a + (i ? 24 : 0) + (o > 0 ? o + 16 : 0) + 8);
}
function Li(t, e) {
  const n = /* @__PURE__ */ new Set(), r = t.get(e)?.label;
  typeof r == "string" && n.add(r);
  for (const s of t.scene.steps) {
    const o = s.set?.[e]?.label;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function Tp(t, e, n, r) {
  let s = 0;
  for (const o of Li(t, e)) s = Math.max(s, n.width(o, r));
  return Math.ceil(s);
}
const Cn = " › ";
function Ip(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((r, s) => r[1] - s[1]), n[0][0];
}
function Di(t, e, n) {
  const r = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map();
  for (const p of t.objects.values())
    if (p.type === "node" && r.set(p.id, _p(t, p.id, e)), p.type === "edge") {
      const m = Mp(t, p.id, e);
      m && s.set(p.id, m);
    }
  const o = Sp(t, e), i = /* @__PURE__ */ new Map();
  for (const [p, m] of t.levels) {
    const x = m.direction === "right", v = {
      direction: m.direction,
      aspect: n,
      nodes: m.nodes.map((y) => {
        const k = r.get(y), g = t.get(y)?.group ?? null, w = { id: y, width: k?.width ?? ie.minWidth, height: k?.height ?? ie.minHeight, group: g !== null && m.groups.includes(g) ? g : null };
        if (!k) return w;
        const $ = Op(k, x);
        return { ...w, reserve: Ep(t, k, x, e), ...$ ? { attach: $ } : {} };
      }),
      edges: m.edges.map((y) => t.get(y)).filter((y) => y !== void 0 && y.ends !== null).map((y) => {
        const k = s.get(y.id), g = o.get(y.id);
        return {
          id: y.id,
          from: y.ends?.[0] ?? "",
          to: y.ends?.[1] ?? "",
          label: k ? { width: k.width, height: k.height } : null,
          labelGap: dt.labelGap,
          statusRoom: k?.statusRoom ?? 0,
          corridor: g ? x ? g.across : g.along : 0
        };
      }),
      groups: m.groups.map((y) => ({ id: y, labelWidth: Pp(t, y, e) }))
    };
    i.set(p, xp(v));
  }
  const a = i.get($t(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), d = (p, m, x, v, y) => {
    c.set(p, { key: p, owner: m, layout: x, x: v, y });
    for (const [k, g] of x.nodes) l.set(k, { x: g.x + v, y: g.y + y, width: g.width, height: g.height });
    for (const [k, g] of x.groups) l.set(k, { x: g.x + v, y: g.y + y, width: g.width, height: g.height });
  };
  d($t(null), null, a, 0, 0);
  const f = (p) => {
    const m = c.get($t(p)), x = t.level(p);
    if (!(!m || !x))
      for (const v of x.nodes) {
        const y = i.get($t(v)), k = m.layout.nodes.get(v), g = r.get(v);
        if (!y || !k || !g) continue;
        const w = { x: k.x + m.x, y: k.y + m.y, width: k.width, height: k.height }, P = t.ancestors(v).map((C) => t.get(C)?.label ?? C).join(Cn), L = Math.max(1, ...Li(t, v).map((C) => yt(C, J.label, g.textWidth, e).length)), W = _e.title + (L - 1) * J.frameTitle.line, U = J.frameTitle.size / J.label.size, j = (P ? e.width(P + Cn, J.frameTitle) : 0) + g.textWidth * U, V = _e.padX + _e.statusGap + _e.textGap + j + _e.markGap + 14 + Ni(t, v, e) + _e.badgeInset + 12, K = [];
        for (const C of x.edges) {
          const ee = t.get(C), B = m.layout.edges.get(C);
          if (!ee?.ends || !B || ee.ends[0] !== v && ee.ends[1] !== v) continue;
          const b = ee.ends[1] === v, O = b ? ee.ends[0] : ee.ends[1], E = b ? B.end : B.start, _ = m.layout.nodes.get(O), T = Ip(E, k), R = T === "left" || T === "right" ? (_ ? _.y + _.height / 2 : E.y) * 1e3 + E.y : (_ ? _.x + _.width / 2 : E.x) * 1e3 + E.x;
          K.push({ edge: C, other: O, side: T, incoming: b, order: R, label: s.get(C), nameWidth: Tp(t, O, e, en) });
        }
        const Q = /* @__PURE__ */ new Map();
        for (const C of K) Q.set(C.side, [...Q.get(C.side) ?? [], C]);
        for (const C of Q.values()) C.sort((ee, B) => ee.order - B.order || ee.edge.localeCompare(B.edge));
        const re = (C, ee) => ee === "left" || ee === "right" ? Math.max(Xe.pitchSide, (C.label?.height ?? 0) + dt.labelGap + en.line + 8) : Math.max(C.nameWidth, 2 * ((C.label?.width ?? 0) + dt.labelGap)) + Xe.pitchEnd, q = (C) => (Q.get(C) ?? []).reduce((ee, B) => ee + re(B, C), 0) + 2 * Xe.margin, de = Math.max(y.width, V, _e.minWidth, q("top"), q("bottom")), pe = W + Math.max(y.height, q("left"), q("right")), Y = { x: w.x + w.width / 2 - de / 2, y: w.y + w.height / 2 - pe / 2, width: de, height: pe }, Pe = Y.x + (de - y.width) / 2, M = Y.y + W + (pe - W - y.height) / 2, D = [Y];
        for (const [C, ee] of Q) {
          const B = C === "left" || C === "right", b = ee.reduce((E, _) => E + re(_, C), 0);
          let O = B ? Y.y + W + (pe - W) / 2 - b / 2 : Y.x + de / 2 - b / 2;
          for (const E of ee) {
            const _ = re(E, C), T = O + _ / 2;
            O += _;
            const R = E.label?.width ?? 0, N = E.label?.height ?? 0, te = Math.max(Xe.length, B ? R + Xe.labelRoom : N + Xe.labelRoom), ne = C === "right" || C === "bottom" ? 1 : -1, ye = B ? { x: C === "right" ? Y.x + de : Y.x, y: T } : { x: T, y: C === "bottom" ? Y.y + pe : Y.y }, xe = B ? { x: ye.x + ne * te, y: T } : { x: T, y: ye.y + ne * te }, me = E.incoming ? xe : ye, Te = E.incoming ? ye : xe, fe = { x: (me.x + Te.x) / 2, y: (me.y + Te.y) / 2 }, oe = Te.x - me.x, ke = Te.y - me.y, it = Math.hypot(oe, ke) || 1;
            let je = null, Ze = null;
            E.label && (B ? (je = { x: fe.x - R / 2, y: fe.y - dt.labelGap - N, width: R, height: N }, Ze = { ...je, y: je.y - E.label.statusRoom }) : (je = { x: fe.x + dt.labelGap, y: fe.y - N / 2, width: R, height: N }, Ze = { ...je, x: je.x + E.label.statusRoom }));
            const Ue = {
              segments: [[me, { x: me.x + oe / 3, y: me.y + ke / 3 }, { x: me.x + 2 * oe / 3, y: me.y + 2 * ke / 3 }, Te]],
              mid: fe,
              axis: B ? "horizontal" : "vertical",
              label: je,
              labelAside: Ze,
              start: me,
              end: Te,
              endDirection: { x: oe / it, y: ke / it }
            }, at = en.line;
            let Vn, cn;
            if (B) {
              const Pt = xe.x + ne * Xe.nameGap;
              Vn = { x: Pt, y: T - at / 2, anchor: C === "right" ? "start" : "end" }, cn = { x: C === "right" ? Pt : Pt - E.nameWidth, y: T - at / 2, width: E.nameWidth, height: at };
            } else {
              const Pt = C === "bottom" ? xe.y + Xe.nameGap : xe.y - Xe.nameGap - at;
              Vn = { x: T, y: Pt, anchor: "middle" }, cn = { x: T - E.nameWidth / 2, y: Pt, width: E.nameWidth, height: at };
            }
            const qr = Qt([
              { x: Math.min(me.x, Te.x), y: Math.min(me.y, Te.y), width: Math.abs(oe), height: Math.abs(ke) },
              cn,
              ...Ze ? [Ze] : [],
              ...je ? [je] : []
            ]);
            D.push(qr);
            const ra = { edge: E.edge, owner: v, other: E.other, side: C, route: Ue, name: Vn, nameRect: cn, bounds: qr };
            let ln = h.get(E.edge);
            ln || (ln = /* @__PURE__ */ new Map(), h.set(E.edge, ln)), ln.set(v, ra);
          }
        }
        u.set(v, { id: v, rect: Y, title: W, prefix: P, bounds: Qt(D) }), d($t(v), v, y, Pe, M), f(v);
      }
  };
  return f(null), { aspect: n, levels: c, nodes: r, edgeLabels: s, rects: l, frames: u, stubs: h, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const Ke = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18 }, Fi = 9, oo = 12, Ui = 9, Ne = { sample: 3, fadeClear: 12, fadeEnd: 8, margin: 1.5 }, ft = { node: 6, label: 3, glyph: Ui };
function Ap(t, e, n) {
  const r = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const s = ie.capRy;
      return {
        body: `M0 ${z(s)}A${z(e / 2)} ${z(s)} 0 0 1 ${z(e)} ${z(s)}V${z(n - s)}A${z(e / 2)} ${z(s)} 0 0 1 0 ${z(n - s)}Z`,
        detail: `M0 ${z(s)}A${z(e / 2)} ${z(s)} 0 0 0 ${z(e)} ${z(s)}`,
        status: { x: 2, y: s + 1 },
        mark: { x: 2, y: n - s - 1 },
        badge: { x: e, y: s },
        badgeAlign: "end",
        open: { x: e - 2, y: n - s - 1 },
        ring: r
      };
    }
    case "pipe": {
      const s = ie.pipeRx;
      return {
        body: `M${z(s)} 0H${z(e - s)}A${z(s)} ${z(n / 2)} 0 0 1 ${z(e - s)} ${z(n)}H${z(s)}A${z(s)} ${z(n / 2)} 0 0 1 ${z(s)} 0Z`,
        detail: `M${z(e - s)} 0A${z(s)} ${z(n / 2)} 0 0 0 ${z(e - s)} ${z(n)}`,
        status: { x: s * 0.7, y: 3 },
        mark: { x: s * 0.7, y: n - 3 },
        badge: { x: e - s * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: e - s * 0.4, y: n - 3 },
        ring: r
      };
    }
    case "person": {
      const s = Qe, o = e / 2, i = `M${z(o + s.headR)} ${s.headCy}A${s.headR} ${s.headR} 0 1 1 ${z(o - s.headR)} ${s.headCy}A${s.headR} ${s.headR} 0 1 1 ${z(o + s.headR)} ${s.headCy}Z`, a = z(o - s.shoulderHalf), c = z(o + s.shoulderHalf), l = `M${a} ${s.shoulderBottom}V${s.curveY}C${a} ${s.curveCtrlY} ${z(o - s.curveCtrlX)} ${s.shoulderTop} ${z(o)} ${s.shoulderTop}C${z(o + s.curveCtrlX)} ${s.shoulderTop} ${c} ${s.curveCtrlY} ${c} ${s.curveY}V${s.shoulderBottom}Z`;
      return {
        body: `${i}${l}`,
        detail: null,
        status: { x: o + s.statusDx, y: s.statusY },
        mark: { x: o + s.statusDx, y: s.markY },
        badge: { x: o + s.badgeDx, y: s.statusY },
        badgeAlign: "start",
        open: { x: o + s.openDx, y: s.markY },
        ring: { x: o - s.shoulderHalf, y: s.figureTop, width: 2 * s.shoulderHalf, height: s.shoulderBottom - s.figureTop }
      };
    }
    case "cloud": {
      const s = Me, o = (n - s.base) * s.lobe, i = e - 2 * s.side, a = Math.max(2, Math.round(i / s.bumpWidth)), c = i / a;
      let l = `M${z(s.side)} ${z(n)}H${z(e - s.side)}A${z(o)} ${z(o)} 0 0 0 ${z(e - s.side)} ${z(s.base)}`;
      for (let u = 0; u < a; u++) {
        const h = e - s.side - (u + 1) * c;
        l += `A${z(c * s.bumpRadius)} ${z(c * s.bumpRadius)} 0 0 0 ${z(h)} ${z(s.base)}`;
      }
      return l += `A${z(o)} ${z(o)} 0 0 0 ${z(s.side)} ${z(n)}Z`, {
        body: l,
        detail: null,
        status: { x: s.side + 8, y: s.base - 3 },
        mark: { x: s.side + 8, y: n },
        badge: { x: e - s.side + 4, y: s.base - 2 },
        badgeAlign: "end",
        open: { x: e - s.side + 2, y: n },
        ring: r
      };
    }
    case "page": {
      const s = ie.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${z(e - s)}L${z(e)} ${z(s)}V${z(n - 4)}A4 4 0 0 1 ${z(e - 4)} ${z(n)}H4A4 4 0 0 1 0 ${z(n - 4)}Z`,
        detail: `M${z(e - s)} 0V${z(s)}H${z(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - s, y: 0 },
        badgeAlign: "end",
        open: { x: e, y: n },
        ring: r
      };
    }
    default:
      return { body: sn(0, 0, e, n, Fi), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: r };
  }
}
function Rp(t, e) {
  const n = t.ring, r = n.x + n.width / 2, s = n.y + n.height / 2, o = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${z(r)} ${z(s)}) scale(${z(o)} ${z(i)}) translate(${z(-r)} ${z(-s)})` };
}
class jp {
  constructor(e, n, r, s, o, i, a, c) {
    this.id = r, this.rect = s, this.box = o, this.env = i, this.frame = a, this.paths = Ap(o, s.width, s.height), this.dx = (s.width - o.width) / 2, this.dy = o.shape === "person" ? 0 : (s.height - o.height) / 2, this.local = a ? { x: a.rect.x - s.x, y: a.rect.y - s.y, width: a.rect.width, height: a.rect.height } : null, this.root = A(e, "g", { class: `rv-node rv-kind-${o.kind}`, "data-id": r, transform: nt(s.x, s.y) }, n);
    const l = A(e, "g", {}, this.root);
    this.rings = new Oi(e, l), this.fill = A(e, "path", { class: "rv-body", d: this.paths.body }, this.root), a && (this.openFill = A(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = A(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = A(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let h = 0; h < 2; h++)
      this.outlines.push({
        closed: A(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? A(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = A(e, "line", { class: "rv-frame-rule" }, this.root)), o.glyph && (this.kind = Yf(e, o.kind), this.root.appendChild(this.kind)), this.labelGroup = A(e, "g", {}, this.root), this.labels = [0, 1].map(() => new pt(e, this.labelGroup, "rv-label", J.label, i.measure)), a && (this.prefix = new pt(e, this.root, "rv-frame-prefix", J.frameTitle, i.measure)), this.subGroup = A(e, "g", {}, this.root);
    const u = o.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new pt(e, this.subGroup, u, o.subStyle, i.measure)), a && (this.open = Xf(e), this.root.appendChild(this.open), G(this.open, "transform", nt(this.paths.open.x, this.paths.open.y))), this.mark = new on(e, this.root, Wn, (h, d) => ({ element: Vr(h, d), dots: [] })), this.status = new on(e, this.root, Gn, (h, d) => d === "idle" ? null : Pi(h, d)), this.badge = new Ei(e, this.root, i);
  }
  id;
  rect;
  box;
  env;
  frame;
  root;
  rings;
  fill;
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
  badge;
  open = null;
  paths;
  local;
  dx;
  dy;
  lineCache = /* @__PURE__ */ new Map();
  lines(e, n) {
    if (e === null) return 0;
    const r = `${n ? "s" : "l"}:${e}`;
    let s = this.lineCache.get(r);
    return s === void 0 && (s = yt(e, n ? this.box.subStyle : J.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(r, s)), s;
  }
  textTop(e, n) {
    const r = Ci(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - r) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: $e(0, n.x, e), y: $e(0, n.y, e), width: $e(this.rect.width, n.width, e), height: $e(this.rect.height, n.height, e) };
  }
  draw(e, n, r, s) {
    const o = e.visible * Br(e);
    if (X(this.root, o), o <= 0) return;
    const i = this.local ? ze(n) : 0, a = this.box, c = St(e.status, "off"), l = St(e.status, "error"), u = St(e.mark, "removed"), h = this.morphRect(i), d = sn(h.x, h.y, h.width, h.height, $e(Fi, _e.radius, i));
    if (this.openFill) {
      G(this.openFill, "d", d);
      for (const q of this.outlines) q.open && G(q.open, "d", d);
    }
    X(this.fill, (1 - c) * (1 - i)), this.openFill && X(this.openFill, i), G(this.hatch, "d", i > 0.5 ? d : this.paths.body), X(this.hatch, l), this.detail && X(this.detail, 1 - i), zt(e.mark).forEach(([q, de], pe) => {
      const Y = this.outlines[pe];
      if (Y) {
        if (Y.mark !== q) {
          Y.mark = q;
          const Pe = `rv-outline${q ? ` rv-m-${q}` : ""}`;
          G(Y.closed, "class", Pe), Y.open && G(Y.open, "class", Pe);
        }
        X(Y.closed, de * (Y.open ? 1 - i : 1)), Y.open && X(Y.open, de * i);
      }
    });
    const f = a.centred ? "middle" : "start";
    zt(e.label).forEach(([q, de], pe) => {
      const Y = this.labels[pe];
      Y && (Y.set(q, { x: 0, y: 0, anchor: f, width: a.textWidth, line: J.label.line }), Y.opacity(de), Y.strike(u), Y.fill(c > 0 ? `color-mix(in srgb, var(--rv-text-3) ${z(c * 100)}%, var(--rv-text))` : null));
    });
    const p = this.textTop(e.label.to, e.sublabel.to), m = a.textX + this.dx;
    let x = m, v = p, y = 1;
    const k = J.frameTitle.size / J.label.size, g = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * k, w = this.local, $ = w ? w.y + _e.title / 2 : 0, P = w ? w.x + _e.padX + _e.statusGap + _e.textGap : 0, L = s ? `${s}${Cn}` : "", W = L ? this.env.measure.width(L, J.frameTitle) : 0;
    if (w && this.frame) {
      const q = Math.max(1, this.lines(e.label.to, !1)), de = P + W + (a.centred ? g / 2 : 0), pe = w.y + (this.frame.title - q * J.label.line * k) / 2;
      x = $e(m, de, i), v = $e(p, pe, i), y = $e(1, k, i);
    }
    G(this.labelGroup, "transform", nt(x, v, y)), this.kind && (G(this.kind, "transform", nt(m - ie.glyph - ie.glyphGap, p + J.label.line / 2 - ie.glyph / 2)), X(this.kind, 1 - i));
    const U = p + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * J.label.line + ie.subGap);
    zt(e.sublabel).forEach(([q, de], pe) => {
      const Y = this.subs[pe];
      Y && (Y.set(q, { x: m, y: U, anchor: f, width: a.textWidth, line: a.subStyle.line }), Y.opacity(de * (1 - i)));
    });
    const j = ze(2 * i - 1);
    if (this.prefix && w && (this.prefix.set(L || null, { x: h.x + (P - w.x), y: h.y + (_e.title - J.frameTitle.line) / 2, anchor: "start", width: 1e5, line: J.frameTitle.line }), this.prefix.opacity(j)), this.rule && this.frame) {
      const q = h.y + this.frame.title;
      G(this.rule, "x1", h.x), G(this.rule, "x2", h.x + h.width), G(this.rule, "y1", q), G(this.rule, "y2", q), X(this.rule, j);
    }
    const V = this.paths;
    this.open && X(this.open, 1 - i);
    const K = w ? { x: w.x + _e.padX + Ui - 1, y: $ } : V.status;
    this.status.draw(e.status, { x: $e(V.status.x, K.x, i), y: $e(V.status.y, K.y, i), scale: 1 }, r);
    const Q = w ? { x: P + W + g + _e.markGap, y: $ } : V.mark;
    this.mark.draw(e.mark, { x: $e(V.mark.x, Q.x, i), y: $e(V.mark.y, Q.y, i), scale: 1 }, 0);
    const re = w ? { x: w.x + w.width - _e.badgeInset, y: $ } : V.badge;
    this.badge.draw(e.badge, { x: $e(V.badge.x, re.x, i), y: $e(V.badge.y, re.y, i), scale: 1, align: i > 0.5 ? "end" : V.badgeAlign }), this.rings.draw(e.pulses, (q) => i > 0 ? { d: sn(h.x - q, h.y - q, h.width + 2 * q, h.height + 2 * q, _e.radius + q) } : Rp(V, q));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = zi(e, this.env.measure), r = this.paths.badge;
    return { x: r.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + r.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - ft.glyph, y: this.rect.y + n.y - ft.glyph, width: 2 * ft.glyph, height: 2 * ft.glyph });
    return e;
  }
}
class Zp {
  constructor(e, n, r, s, o) {
    this.id = r, this.rect = s, this.root = A(e, "g", { class: "rv-group", "data-id": r }, n), this.rings = new Oi(e, A(e, "g", {}, this.root));
    const i = { x: s.x, y: s.y, width: s.width, height: s.height, rx: oo };
    A(e, "rect", { ...i, class: "rv-group-frame rv-group-fill" }, this.root);
    for (let a = 0; a < 2; a++) this.outlines.push({ el: A(e, "rect", { ...i, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 });
    this.labels = [0, 1].map(() => new pt(e, this.root, "rv-group-label", J.groupLabel, o.measure)), this.mark = new on(e, this.root, Wn, (a, c) => ({ element: Vr(a, c), dots: [] })), this.badge = new Ei(e, this.root, o);
  }
  id;
  rect;
  root;
  outlines = [];
  labels;
  badge;
  mark;
  rings;
  titleWidth = 0;
  titleRect() {
    return { x: this.rect.x, y: this.rect.y, width: Math.min(this.rect.width, Ke.padX * 2 + this.titleWidth + 2 * Ke.markGap), height: Ke.height };
  }
  outline() {
    const e = this.rect;
    return [
      { x: e.x, y: e.y },
      { x: e.x + e.width, y: e.y },
      { x: e.x + e.width, y: e.y + e.height },
      { x: e.x, y: e.y + e.height },
      { x: e.x, y: e.y }
    ];
  }
  draw(e) {
    const n = e.visible * Br(e);
    if (X(this.root, n), n <= 0) return;
    zt(e.mark).forEach(([i, a], c) => {
      const l = this.outlines[c];
      l && (l.mark !== i && (l.mark = i, G(l.el, "class", `rv-group-frame rv-group-outline${i ? ` rv-m-${i}` : ""}`)), X(l.el, a));
    });
    const r = St(e.mark, "removed");
    zt(e.label).forEach(([i, a], c) => {
      const l = this.labels[c];
      l && (l.set(i, { x: this.rect.x + Ke.padX, y: this.rect.y + Ke.top, anchor: "start", width: Math.max(60, this.rect.width - 2 * Ke.padX), line: J.groupLabel.line }), l.opacity(a), l.strike(r), c === 1 && (this.titleWidth = Math.max(0, ...l.lineWidths())));
    });
    const s = this.rect.y + Ke.top + J.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: this.rect.x + Ke.padX + this.titleWidth + Ke.markGap, y: s, scale: 0.9 }, 0), this.badge.draw(e.badge, { x: this.rect.x + this.rect.width - Ke.badgeInset, y: s, scale: 1, align: "end" });
    const o = this.rect;
    this.rings.draw(e.pulses, (i) => ({ d: sn(o.x - i, o.y - i, o.width + 2 * i, o.height + 2 * i, oo + i) }));
  }
}
class Cp {
  constructor(e, n, r, s, o, i) {
    this.stub = r, this.line = new Ii(e, n, r.edge, r.route, s, o, i, "rv-edge rv-stub"), this.name = new pt(e, this.line.extra, "rv-stub-name", en, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, r) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(r, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: en.line });
  }
}
class Np {
  constructor(e, n, r) {
    this.env = r, this.root = A(e, "g", { class: "rv-packet" }, n), this.shape = A(e, "path", { class: "rv-packet-shape" }, this.root), this.cross = A(e, "path", { class: "rv-packet-cross" }, this.root), this.text = A(e, "text", { "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, this.root);
  }
  env;
  root;
  shape;
  text;
  cross;
  tone = "";
  label = void 0;
  width = 0;
  setup(e, n) {
    if (this.tone === e && this.label === n) return;
    this.tone = e, this.label = n, G(this.root, "class", `rv-packet rv-packet-${e}`);
    const r = e === "error" ? Oe.errorRoom : 0, s = Oe.height, o = Jr(n, e, this.env.measure);
    this.width = o;
    const i = o / 2, a = Oe.dotWidth / 2;
    let c;
    if (e === "event") {
      const l = n === null ? i : 7;
      c = n === null ? `M0 ${-i}L${i} 0 0 ${i}${-i} 0Z` : `M${-i} 0L${-i + l} ${-s / 2}H${i - l}L${i} 0L${i - l} ${s / 2}H${-i + l}Z`;
    } else {
      const l = n === null ? Math.min(i, a) : s / 2;
      c = sn(-i, -(n === null ? a : s / 2), o, n === null ? 2 * a : s, l);
    }
    if (G(this.shape, "d", c), G(this.text, "x", r / 2), this.text.textContent = n ?? "", e === "error") {
      const l = -i + 9;
      G(this.cross, "d", `M${z(l - 2.6)} -2.6L${z(l + 2.6)} 2.6M${z(l + 2.6)} -2.6L${z(l - 2.6)} 2.6`), X(this.cross, 1);
    } else X(this.cross, 0);
  }
}
class Lp {
  constructor(e, n, r) {
    this.owner = r, this.root = A(e, "g", { class: "rv-level" }, n), this.groups = A(e, "g", {}, this.root), this.edges = A(e, "g", {}, this.root), this.nodes = A(e, "g", {}, this.root), this.frames = A(e, "g", {}, this.root), this.stubs = A(e, "g", {}, this.root), this.packets = A(e, "g", {}, this.root);
  }
  owner;
  root;
  groups;
  edges;
  nodes;
  frames;
  stubs;
  packets;
  packetViews = /* @__PURE__ */ new Map();
}
class Dp {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const r = n.document;
    this.model = e.model, this.aspect = ro(n.aspect), this.layout = Di(e.model, n.measure, this.aspect), this.element = A(r, "g", { class: "rv-scene rv-flow" });
    const s = A(r, "defs", {}, this.element), o = `${n.idPrefix}-hatch`;
    this.pattern = A(r, "pattern", { id: o, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, s), A(r, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = A(r, "g", { class: "rv-world" }, this.element), this.content = A(r, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${o})`);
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
  tracks = /* @__PURE__ */ new Map();
  fields = /* @__PURE__ */ new Map();
  obstacleCache = /* @__PURE__ */ new Map();
  zoom = NaN;
  buildLevel(e, n) {
    const r = this.model.level(e);
    if (!r) return;
    const s = this.env.document, o = new Lp(s, this.content, e);
    this.levels.set(e, o);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of r.groups) {
      const l = this.layout.rects.get(c);
      l && this.groups.set(c, new Zp(s, o.groups, c, l, this.env));
    }
    for (const c of r.edges) {
      const l = i?.layout.edges.get(c), u = this.model.get(c);
      if (!l || !u || !i) continue;
      const h = u.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new Ii(s, o.edges, c, sp(l, i.x, i.y), h, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, x] of f) p.set(m, new Cp(s, o.stubs, x, h, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of r.nodes) {
      const l = this.layout.rects.get(c), u = this.layout.nodes.get(c);
      if (!l || !u) continue;
      const h = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new jp(s, h ? o.frames : o.nodes, c, l, u, this.env, h, n)), h && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return ro(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  frameBounds(e, n) {
    const r = this.layout.frames.get(e);
    if (!r) return this.layout.rects.get(e) ?? this.layout.top;
    const s = [r.rect];
    for (const [o, i] of this.layout.stubs) {
      const a = i.get(e);
      a && n.drawn.has(o) && s.push(a.bounds);
    }
    return Qt(s);
  }
  rectOf(e, n) {
    const r = this.model.get(e);
    if (!r) return;
    const s = qe(n.lasting);
    if (r.type === "node") {
      if (e === s) return this.frameBounds(e, n);
      const a = this.layout.rects.get(e);
      return a ? ct(a, 10) : void 0;
    }
    if (r.type === "group") return this.layout.rects.get(e);
    if (s !== null && Zt(this.model, e, n.lasting)) return this.stubs.get(e)?.get(s)?.stub.bounds;
    const o = this.edges.get(e);
    if (!o) return;
    const i = o.labelRect(n.objects.get(e)?.status);
    return ct(Qt([...o.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), 6);
  }
  bounds(e, n) {
    const r = this.state(n.step);
    if (e.kind === "all") {
      const o = qe(r.lasting);
      return { rect: o !== null ? this.frameBounds(o, r) : this.layout.top, scale: 1 };
    }
    if (e.kind === "open") return { rect: this.frameBounds(e.id, r), scale: 1 };
    const s = [];
    for (const o of e.ids) {
      const i = this.rectOf(o, r);
      i && s.push(i);
    }
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: Qt(s), scale: 1 };
  }
  anchor(e, n) {
    const r = this.model.get(e);
    if (!r) return;
    const s = this.state(n.step), o = qe(s.lasting);
    if (r.type === "edge") {
      if (o !== null && Zt(this.model, e, s.lasting)) {
        const c = this.stubs.get(e)?.get(o);
        if (!c) return;
        const l = c.line.labelRect(s.objects.get(e)?.status), u = c.stub.route.mid;
        return l ?? { x: u.x - 5, y: u.y - 5, width: 10, height: 10 };
      }
      const i = this.edges.get(e);
      if (!i) return;
      const a = i.geometry.mid;
      return i.labelRect(s.objects.get(e)?.status) ?? { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
    }
    if (r.type === "group") return this.groups.get(e)?.titleRect() ?? this.layout.rects.get(e);
    if (e === o) {
      const i = this.layout.frames.get(e);
      if (i) return { x: i.rect.x, y: i.rect.y, width: i.rect.width, height: i.title };
    }
    return this.layout.rects.get(e);
  }
  obstacles(e) {
    const n = this.obstacleCache.get(e);
    if (n) return n;
    const r = this.state(e), s = qe(r.lasting), o = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!r.drawn.has(c)) continue;
      const u = r.objects.get(c);
      if (c === s && l.frame) {
        o.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      o.push(ct(l.rect, ft.node));
      const h = l.badgeRect(u?.badge ?? null);
      h && o.push(ct(h, 2)), o.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      r.drawn.has(c) && o.push(l.titleRect());
    for (const [c, l] of this.edges) {
      if (!r.drawn.has(c)) continue;
      const u = r.objects.get(c)?.status;
      if (s !== null && Zt(this.model, c, r.lasting)) {
        const d = this.stubs.get(c)?.get(s);
        if (!d) continue;
        const f = d.line.labelRect(u);
        f && o.push(ct(f, ft.label)), o.push(ct(d.stub.nameRect, ft.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const h = l.labelRect(u);
      h && o.push(ct(h, ft.label)), i.push(l.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of r.moment.packets) {
      const l = Jr(c.label, c.tone, this.env.measure), u = this.trackFor(e, `packet:${String(c.index)}`, c.hops, this.model.get(c.path[0] ?? "")?.level ?? null, l);
      if (u)
        for (const h of u.hops) {
          const d = Math.max(8, l / 2);
          for (let f = h.lo; f <= h.hi + 0.01; f += d) {
            const p = h.line.at(h.line.length > 0 ? f / h.line.length : 0).point;
            o.push({ x: p.x - l / 2, y: p.y - Oe.height / 2, width: l, height: Oe.height });
          }
        }
    }
    const a = { rects: o, lines: i };
    return this.obstacleCache.set(e, a), a;
  }
  field(e, n) {
    const r = `${String(e)}|${n ?? ""}`, s = this.fields.get(r);
    if (s) return s;
    const o = this.state(e), i = qe(o.lasting), a = new Bf();
    for (const [l, u] of this.nodes)
      this.model.get(l)?.level !== n || !o.drawn.has(l) || l === i || a.addRect(l, ct(u.rect, 2));
    for (const [l, u] of this.edges) {
      if (this.model.get(l)?.level !== n || !o.drawn.has(l) || Zt(this.model, l, o.lasting)) continue;
      a.addLine(l, u.geometry.samples);
      const h = u.labelRect(o.objects.get(l)?.status);
      h && a.addRect(l, h);
    }
    for (const [l, u] of this.groups)
      this.model.get(l)?.level !== n || !o.drawn.has(l) || (a.addLine(l, u.outline()), a.addRect(l, u.titleRect()));
    const c = n !== null ? this.layout.frames.get(n) : void 0;
    if (c) {
      const l = c.rect;
      a.addLine(n ?? "", [
        { x: l.x, y: l.y },
        { x: l.x + l.width, y: l.y },
        { x: l.x + l.width, y: l.y + l.height },
        { x: l.x, y: l.y + l.height },
        { x: l.x, y: l.y }
      ]), a.addRect(n ?? "", { x: l.x, y: l.y, width: l.width, height: c.title });
    }
    return this.fields.set(r, a), a;
  }
  trackFor(e, n, r, s, o) {
    const i = `${String(e)}|${n}|${String(o)}`;
    if (this.tracks.has(i)) return this.tracks.get(i) ?? null;
    const a = this.field(e, s), c = /* @__PURE__ */ new Set();
    for (const f of r) f.edge !== null && c.add(f.edge);
    const l = [];
    let u = 0;
    const h = Oe.height;
    for (const f of r) {
      const p = f.edge === null ? void 0 : this.edges.get(f.edge);
      if (!p)
        return this.tracks.set(i, null), null;
      const m = f.forward ? p.geometry.samples : [...p.geometry.samples].reverse(), x = new _i(m), v = x.length, y = (j, V) => {
        const K = x.at(j / Math.max(1, v)).point, Q = x.at(V / Math.max(1, v)).point, re = Math.hypot(Q.x - K.x, Q.y - K.y) || 1;
        return { x: (Q.x - K.x) / re, y: (Q.y - K.y) / re };
      }, k = (j) => Math.abs(j.x) * (o / 2) + Math.abs(j.y) * (h / 2) + Oe.clear;
      let g = k(y(0, Math.min(v, 6))), w = v - k(y(v, Math.max(0, v - 6)));
      w < g && (g = v / 2, w = v / 2);
      const $ = /* @__PURE__ */ new Set([...c, f.from, f.to]), P = Math.max(1, Math.ceil((w - g) / Ne.sample) + 1), L = new Uint8Array(P);
      for (let j = 0; j < P; j++) {
        const V = Math.min(w, g + j * Ne.sample), K = x.at(v > 0 ? V / v : 0).point;
        L[j] = a.hits({ x: K.x - o / 2 - Ne.margin, y: K.y - h / 2 - Ne.margin, width: o + 2 * Ne.margin, height: h + 2 * Ne.margin }, $) ? 1 : 0;
      }
      const W = new Float32Array(P).fill(1 / 0);
      for (let j = 0; j < P; j++) W[j] = L[j] ? 0 : j > 0 ? (W[j - 1] ?? 1 / 0) + Ne.sample : 1 / 0;
      for (let j = P - 2; j >= 0; j--) W[j] = Math.min(W[j] ?? 1 / 0, (W[j + 1] ?? 1 / 0) + Ne.sample);
      const U = new Float32Array(P);
      for (let j = 0; j < P; j++) U[j] = ze((W[j] ?? 1 / 0) / Ne.fadeClear);
      l.push({ line: x, lo: g, hi: w, start: u, clear: U }), u += v;
    }
    const d = { hops: l, total: u, width: o };
    return this.tracks.set(i, d), d;
  }
  placePacket(e, n) {
    if (n.still) {
      for (let x = e.hops.length - 1; x >= 0; x--) {
        const v = e.hops[x];
        for (let y = v.clear.length - 1; y >= 0; y--) {
          if ((v.clear[y] ?? 0) < 1) continue;
          const k = Math.min(v.hi, v.lo + y * Ne.sample);
          return { point: v.line.at(v.line.length > 0 ? k / v.line.length : 0).point, opacity: n.opacity };
        }
      }
      const m = e.hops[e.hops.length - 1];
      return m ? { point: m.line.at(m.line.length > 0 ? m.hi / m.line.length : 1).point, opacity: n.opacity } : null;
    }
    const r = n.fraction * e.total;
    let s = e.hops[0];
    for (const m of e.hops) r >= m.start - 1e-3 && (s = m);
    if (!s) return null;
    const o = r - s.start, i = Math.min(s.hi, Math.max(s.lo, o)), a = o < s.lo ? s.lo - o : o > s.hi ? o - s.hi : 0, c = o < s.lo ? s.lo : s.line.length - s.hi, l = 1 - ze(a / Math.max(Ne.fadeEnd, c)), u = (i - s.lo) / Ne.sample, h = Math.max(0, Math.min(s.clear.length - 1, Math.floor(u))), d = Math.min(s.clear.length - 1, h + 1), f = u - h, p = (s.clear[h] ?? 1) * (1 - f) + (s.clear[d] ?? 1) * f;
    return { point: s.line.at(s.line.length > 0 ? i / s.line.length : 0).point, opacity: n.opacity * l * p };
  }
  prefixOf(e, n) {
    return this.model.ancestors(e).map((r) => n.objects.get(r)?.label.to ?? this.model.get(r)?.label ?? r).join(Cn);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, G(this.pattern, "patternTransform", `scale(${z(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [s, o] of this.groups) {
      const i = e.objects.get(s);
      i && o.draw(i);
    }
    for (const [s, o] of this.edges) {
      const i = e.objects.get(s);
      if (!i) continue;
      const a = e.forms.get(s);
      o.draw(i, e.highlight.get(s) ?? 0, a ? a.line : 1);
      const c = this.stubs.get(s);
      if (c)
        for (const [l, u] of c) {
          const h = u.stub.other;
          u.draw(i, a?.stubs.get(l) ?? 0, e.objects.get(h)?.label.to ?? this.model.get(h)?.label ?? h);
        }
    }
    for (const [s, o] of this.nodes) {
      const i = e.objects.get(s);
      i && o.draw(i, e.open.get(s) ?? 0, e.busyPhase, o.frame ? this.prefixOf(s, e) : "");
    }
    for (const [s, o] of this.levels)
      s !== null && G(o.root, "visibility", (e.open.get(s) ?? 0) > 0 ? null : "hidden");
    const r = /* @__PURE__ */ new Set();
    for (const s of e.packets) {
      const o = this.levels.get(s.level);
      if (!o) continue;
      let i = o.packetViews.get(s.key);
      i || (i = new Np(this.env.document, o.packets, this.env), o.packetViews.set(s.key, i)), i.setup(s.tone, s.label);
      const a = this.trackFor(e.step, s.key, s.hops, s.level, i.width), c = a ? this.placePacket(a, s) : null;
      c && (G(i.root, "transform", nt(c.point.x, c.point.y)), X(i.root, c.opacity), r.add(i));
    }
    for (const s of this.levels.values()) for (const o of s.packetViews.values()) r.has(o) || X(o.root, 0);
  }
  destroy() {
    this.element.remove();
  }
}
class Fp {
  constructor(e) {
    this.scene = e, this.model = new Hr(e), this.machine = new wi(this.model.index, e.steps, xi(this.model));
  }
  scene;
  model;
  machine;
  get stepCount() {
    return this.machine.stepCount;
  }
  get kinds() {
    return this.machine.kinds;
  }
  get states() {
    return this.machine.states;
  }
  state(e) {
    return this.machine.state(e);
  }
  seeds(e) {
    return this.machine.seeds(e);
  }
  frame(e, n, r, s) {
    return e < 0 ? Ws(this.model, this.machine, -1, 0, s, !1) : Gf(this.model, this.machine, e, n, r, s);
  }
  leaving(e, n, r) {
    return Ws(this.model, this.machine, e, n, r, !0);
  }
  createView(e) {
    return new Dp(this, e);
  }
}
const Bt = /* @__PURE__ */ new Map(), Up = 64;
function Gp(t) {
  const e = JSON.stringify(t), n = Bt.get(e);
  if (n) return n;
  const r = Wp(t);
  if (Bt.size >= Up) {
    const s = Bt.keys().next().value;
    s !== void 0 && Bt.delete(s);
  }
  return Bt.set(e, r), r;
}
function Wp(t) {
  const e = new Hr(t), n = Di(e, Ti, _r), r = J.label.size;
  let s = n.top.width / r, o = n.top.height / r, i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const u of t.steps) if (typeof u.open == "string") for (const h of [...e.ancestors(u.open), u.open]) a.add(h);
  for (const u of a) {
    const h = n.frames.get(u);
    if (!h) continue;
    const d = h.bounds.width / r, f = h.bounds.height / r;
    Math.max(d / 110, f / 60) > Math.max(s / 110, o / 60) && (s = d, o = f, i = `the inside of "${u}"`);
  }
  const c = [...e.objects.values()].filter((u) => u.type === "node" && typeof u.label == "string").map((u) => u.label).sort((u, h) => h.length - u.length || u.localeCompare(h)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${De(c)})` : "";
  return {
    width: s,
    height: o,
    narrower: `Make ${i} narrower: shorten the longest labels${l}, leave out nodes and edges the story does not need, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${i} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function an(t) {
  const e = {};
  for (const [n, r] of Object.entries(t)) r !== void 0 && (e[n] = r);
  return e;
}
function Hp(t) {
  return an({ ...t, id: t.id ?? of(t.from, t.to), style: t.style ?? "sync" });
}
function Bp(t) {
  return an({ ...t });
}
function Vp(t) {
  const { inside: e, ...n } = t, r = an({ ...n });
  return e && (r.inside = Gi(e)), r;
}
function Gi(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(Vp),
    edges: (t.edges ?? []).map(Hp),
    groups: (t.groups ?? []).map(Bp)
  };
}
function Jp(t) {
  const { send: e, ...n } = t, r = an({ ...n });
  return e && (r.send = e.map((s) => an({ ...s, tone: s.tone ?? "request" }))), r;
}
function Kp(t) {
  const e = Gi(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(Jp)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const qp = [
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
], Yp = ["sync", "async", "data"], Wi = ["right", "down"], Xp = ["request", "response", "event", "data", "error"], Hi = Je({
  id: Ut.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: Ge,
  to: Ge,
  label: Hn.optional(),
  style: ot(Yp).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: Un().optional(),
  ...Gr
}), Bi = Je({
  id: Ut,
  label: Hn,
  hidden: Un().optional(),
  ...Gr
}), Vi = Je({
  id: Ut,
  kind: ot(qp),
  label: Hn,
  sublabel: mi.optional(),
  group: Ut.optional().describe("Id of a group on the same level"),
  hidden: Un().optional(),
  get inside() {
    return Qp.optional();
  },
  ...Gr
}), Qp = Je({
  direction: ot(Wi).optional(),
  get nodes() {
    return be(Vi).min(1);
  },
  edges: be(Hi).optional(),
  groups: be(Bi).optional()
}), em = Je({
  path: be(Ge).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Ve().min(1).max(F.packetLabel.hard).optional(),
  tone: ot(Xp).optional(),
  with: Ft("previous").optional().describe("Start together with the packet before it")
}), tm = {
  direction: ot(Wi).optional(),
  nodes: be(Vi).min(1),
  edges: be(Hi).optional(),
  groups: be(Bi).optional()
}, nm = {
  send: be(em).max(F.packetsPerStep.hard).optional(),
  open: Ve().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, rm = Hd("flow", tm, nm), sm = `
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
.rv-root .rv-packet text { font-size: 10.5px; font-weight: 600; }
`, om = tf({
  name: "flow",
  summary: "Use for a system of services, queues, databases, users and outside systems, and what travels between them: who calls whom, in which order, and what changed; a node can open to show a smaller flow inside it. Do not use it for code line by line, for rows of data, or for a long exchange of messages between two or three parties over time.",
  schema: rm,
  css: sm,
  normalise: Kp,
  check: (t, e, n) => {
    Uf(t, e, n);
  },
  size: (t) => Gp(t),
  engine: (t) => new Fp(t)
}), im = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: om
}, Symbol.toStringTag, { value: "Module" })), Et = new Map(Object.values(im).map((t) => [t.name, t])), Kr = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function am(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function io(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function xn() {
  return [.../* @__PURE__ */ new Set([...Et.keys(), ...Kr])];
}
function Ji(t, e, n) {
  if (typeof t != "object" || t === null || Array.isArray(t)) {
    e.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const r = t, s = r.template;
  if (s === void 0) {
    e.error(["template"], 'Missing required field "template".', `Use one of: ${De(xn())}.`);
    return;
  }
  if (typeof s != "string") {
    e.error(["template"], '"template" must be text.', `Use one of: ${De(xn())}.`);
    return;
  }
  !n && r.version === void 0 && e.error(["version"], 'Missing required field "version".', 'Add "version": 1.');
  const o = Et.get(s);
  if (o) {
    const a = e.errors.length, c = o.validate(t, { sink: e, inDeck: n });
    return c && e.errors.length === a ? c : void 0;
  }
  if (Kr.includes(s)) {
    e.warn(
      ["template"],
      `The template ${Z(s)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${De([...Et.keys()])}.`
    );
    const a = js.safeParse(t);
    if (!a.success) {
      Bn(a.error.issues, js, t, e);
      return;
    }
    return { ...a.data, version: 1 };
  }
  const i = bt(s, xn());
  e.error(["template"], `Unknown template ${Z(s)}.`, `${i ? `${i} ` : ""}Templates: ${De(xn())}.`);
}
function cm(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function lm(t, e) {
  const n = Rs.safeParse(t);
  if (!n.success && (Bn(n.error.issues, Rs, t, e), !Array.isArray(t.scenes)))
    return;
  const r = Array.isArray(t.scenes) ? t.scenes : [];
  r.length > F.scenesRecommended && e.warn(["scenes"], `The deck has ${String(r.length)} scenes; up to ${String(F.scenesRecommended)} reads best.`);
  const s = /* @__PURE__ */ new Map(), o = [];
  if (r.forEach((i, a) => {
    const c = e.child(["scenes", a]);
    if (typeof i == "object" && i !== null && !Array.isArray(i)) {
      const u = i.id;
      if (u === void 0)
        c.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof u == "string") {
        const h = s.get(u);
        h !== void 0 ? c.error(["id"], `The scene id ${Z(u)} is already used by scenes[${String(h)}].`, "Scene ids are unique within a deck.") : s.set(u, a);
      }
    }
    const l = Ji(i, c, !0);
    l && o.push(cm(l));
  }), !(e.failed || !n.success))
    return { version: 1, title: n.data.title, scenes: o };
}
function Ki(t) {
  const e = new zr();
  let n;
  try {
    am(t) ? n = lm(t, e) : n = Ji(t, e, !1);
  } catch (r) {
    e.error([], `The visuals library failed while checking this input (${r instanceof Error ? r.message : String(r)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), n = void 0;
  }
  return !n || e.failed ? (e.errors.length === 0 && e.error([], "The input is not a valid scene or deck."), { ok: !1, issues: e.errors, warnings: e.warnings }) : { ok: !0, value: n, warnings: e.warnings };
}
const At = "http://www.w3.org/2000/svg";
class um {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = Or();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(e) {
    const n = this.scene.steps[e];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: ce.short } }] : [];
  }
  base(e) {
    const n = { kind: "all" };
    return { common: { titles: e, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: We(this.scene.title, this.scene.title, 1) };
  }
  frame(e, n, r, s) {
    if (e < 0) return this.base([]);
    const o = [], i = e > 0 ? this.scene.steps[e - 1]?.title : void 0, a = tn(n, s);
    i !== void 0 && a > 0 && o.push({ key: `title:${String(e - 1)}`, step: e - 1, text: i, opacity: a });
    const c = this.scene.steps[e]?.title, l = rt(r.byId.get("title"), n);
    return c !== void 0 && l > 0 && o.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(o);
  }
  leaving(e, n, r) {
    const s = this.scene.steps[e]?.title, o = tn(n, r);
    return this.base(s !== void 0 && o > 0 ? [{ key: `title:${String(e)}`, step: e, text: s, opacity: o }] : []);
  }
  createView(e) {
    return new hm(this.scene, e);
  }
}
const Rt = { x: 0, y: 0, width: 420, height: 160 };
class hm {
  element;
  world;
  content;
  constructor(e, n) {
    const r = n.document;
    this.element = r.createElementNS(At, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = r.createElementNS(At, "g"), this.element.appendChild(this.world), this.content = r.createElementNS(At, "g"), this.world.appendChild(this.content);
    const s = r.createElementNS(At, "rect");
    s.setAttribute("x", "0"), s.setAttribute("y", "0"), s.setAttribute("width", String(Rt.width)), s.setAttribute("height", String(Rt.height)), s.setAttribute("rx", "14"), s.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(s);
    const o = r.createElementNS(At, "text");
    o.setAttribute("x", String(Rt.width / 2)), o.setAttribute("y", "70"), o.setAttribute("class", "rv-placeholder-title"), o.textContent = e.title, this.content.appendChild(o);
    const i = r.createElementNS(At, "text");
    i.setAttribute("x", String(Rt.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...Rt }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...Rt }], lines: [] };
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
class dm {
  constructor(e) {
    this.value = e, this.isDeck = io(e);
    const n = io(e) ? e.scenes : [e];
    this.title = e.title;
    let r = 0;
    n.forEach((s, o) => {
      const i = Et.get(s.template), a = i ? i.engine(s) : new um(s), c = { index: o, scene: s, engine: a, first: r };
      this.scenes.push(c);
      for (let l = 0; l < a.stepCount; l++) this.flat.push({ index: r + l, scene: c, step: l });
      r += a.stepCount;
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
  at(e) {
    const n = this.flat[e];
    if (!n) throw new RangeError(`Step ${String(e)} is out of range.`);
    return n;
  }
  sceneOf(e) {
    if (e < 0) {
      const n = this.scenes[0];
      if (!n) throw new RangeError("The program has no scenes.");
      return n;
    }
    return this.at(e).scene;
  }
  seeds(e) {
    const n = this.at(e), r = n.scene.engine.seeds(n.step);
    return n.step === 0 && n.scene.index > 0 && r.push({ id: "scene", kind: "scene", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } }), r;
  }
  timeline(e, n, r = "full") {
    const s = { motion: r, kinds: this.at(e).scene.engine.kinds };
    return n && (s.retiming = n), go(this.seeds(e), s);
  }
  stepInfo(e, n) {
    const r = this.at(e), s = r.scene.scene.steps;
    let o = null;
    for (let c = r.step; c >= 0; c--) {
      const l = s[c]?.part;
      if (l !== void 0) {
        o = l;
        break;
      }
    }
    const i = s[r.step], a = this.timeline(e, n);
    return {
      index: e,
      sceneId: r.scene.scene.id ?? null,
      sceneTitle: r.scene.scene.title,
      step: r.step,
      part: o,
      chapterStart: i?.part !== void 0,
      title: i?.title ?? null,
      say: i?.say ?? null,
      actions: a.actions,
      minMs: a.runEnd
    };
  }
}
function qi(t) {
  const e = Ki(t);
  if (!e.ok) throw new mo(e.issues, e.warnings);
  return new dm(e.value);
}
function Em(t) {
  const e = qi(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const fm = `
.rv-root {
  --rv-paper: #faf9f6;
  --rv-middle: #8e8a83;
  --rv-ink: #1e1d1b;
  --rv-accent: #e5177e;
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--rv-bg);
  color: var(--rv-text);
  font-family: ${xr};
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
.rv-root * { letter-spacing: normal; word-spacing: normal; text-transform: none; font-style: normal; font-variant: normal; text-shadow: none; }
.rv-root[data-theme="light"] {
  --rv-bg: color-mix(in srgb, var(--rv-paper) 91%, var(--rv-middle));
  --rv-surface: var(--rv-paper);
  --rv-frame-fill: color-mix(in srgb, var(--rv-paper) 82%, var(--rv-middle));
  --rv-open-fill: color-mix(in srgb, var(--rv-paper) 94%, var(--rv-middle));
  --rv-line: var(--rv-ink);
  --rv-edge: color-mix(in srgb, var(--rv-ink) 74%, var(--rv-middle));
  --rv-mid: var(--rv-middle);
  --rv-frame-line: color-mix(in srgb, var(--rv-middle) 70%, var(--rv-paper));
  --rv-text: var(--rv-ink);
  --rv-text-2: color-mix(in srgb, var(--rv-ink) 52%, var(--rv-middle));
  --rv-text-3: color-mix(in srgb, var(--rv-middle) 62%, var(--rv-ink));
  --rv-accent-line: var(--rv-accent);
  --rv-accent-text: color-mix(in srgb, var(--rv-accent) 76%, var(--rv-ink));
  --rv-accent-fill: color-mix(in srgb, var(--rv-accent) 84%, var(--rv-ink));
  --rv-on-accent: var(--rv-paper);
  --rv-strong: var(--rv-ink);
  --rv-on-strong: var(--rv-paper);
  --rv-note-bg: var(--rv-ink);
  --rv-note-text: var(--rv-paper);
  --rv-hatch: color-mix(in srgb, var(--rv-ink) 30%, transparent);
  --rv-ring: var(--rv-ink);
  --rv-halo: color-mix(in srgb, var(--rv-accent) 28%, transparent);
}
.rv-root[data-theme="dark"] {
  --rv-bg: color-mix(in srgb, var(--rv-ink) 93%, var(--rv-middle));
  --rv-surface: color-mix(in srgb, var(--rv-ink) 81%, var(--rv-middle));
  --rv-frame-fill: color-mix(in srgb, var(--rv-ink) 87%, var(--rv-middle));
  --rv-open-fill: color-mix(in srgb, var(--rv-ink) 90%, var(--rv-middle));
  --rv-line: color-mix(in srgb, var(--rv-paper) 86%, var(--rv-middle));
  --rv-edge: color-mix(in srgb, var(--rv-paper) 64%, var(--rv-middle));
  --rv-mid: var(--rv-middle);
  --rv-frame-line: color-mix(in srgb, var(--rv-middle) 62%, var(--rv-ink));
  --rv-text: var(--rv-paper);
  --rv-text-2: color-mix(in srgb, var(--rv-paper) 62%, var(--rv-middle));
  --rv-text-3: color-mix(in srgb, var(--rv-middle) 80%, var(--rv-paper));
  --rv-accent-line: color-mix(in srgb, var(--rv-accent) 86%, var(--rv-paper));
  --rv-accent-text: color-mix(in srgb, var(--rv-accent) 58%, var(--rv-paper));
  --rv-accent-fill: color-mix(in srgb, var(--rv-accent) 66%, var(--rv-paper));
  --rv-on-accent: var(--rv-ink);
  --rv-strong: var(--rv-paper);
  --rv-on-strong: var(--rv-ink);
  --rv-note-bg: var(--rv-paper);
  --rv-note-text: var(--rv-ink);
  --rv-hatch: color-mix(in srgb, var(--rv-paper) 26%, transparent);
  --rv-ring: var(--rv-paper);
  --rv-halo: color-mix(in srgb, var(--rv-accent) 34%, transparent);
}
.rv-root svg.rv-svg { position: absolute; inset: 0; display: block; width: 100%; height: 100%; overflow: hidden; }
.rv-root text { font-family: ${xr}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${Mi}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: 12.5px; font-weight: 600; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: 12px; font-weight: 600; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: 13.5px; font-weight: 600; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: 11.5px; font-weight: 400; }
.rv-root .rv-sublabel.rv-mono { font-size: 11px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: 11.5px; font-weight: 600; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: 11.5px; font-weight: 500; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: 10.5px; font-weight: 600; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: 15px; font-weight: 600; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: 12.5px; font-weight: 400; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function pm(t) {
  return fm.replace(/PREFIX/g, t);
}
const Mr = {
  maxScale: 1.35,
  pad: 36
};
function Yi(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function sr(t, e) {
  const n = t.rect, r = Math.max(1, e.width - 2 * e.pad), s = Math.max(1, e.height - e.top - 2 * e.pad), o = r / Math.max(1, n.width), i = s / Math.max(1, n.height), a = Mr.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(o, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function mm(t, e, n, r) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const s = Yi(r), o = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: o };
  const a = s.x + e.zoom * (t.cx - e.cx) / (1 - i), c = s.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - s.x) / t.zoom + t.cx, u = (c - s.y) / t.zoom + t.cy;
  return { cx: l - (a - s.x) / o, cy: u - (c - s.y) / o, zoom: o };
}
function Sr(t, e) {
  const n = Yi(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function or(t, e, n, r) {
  const s = Sr(t, e);
  return { x: s.x + n * s.scale, y: s.y + r * s.scale };
}
const we = {
  titleX: 22,
  titleY: 18,
  titleMax: 560,
  titleGap: 14,
  noteMax: 236,
  notePadX: 11,
  notePadY: 8,
  noteGap: 16
}, Le = {
  rings: [0, 22, 52, 96, 150],
  angles: [90, 270, 0, 180, 45, 135, 315, 225, 60, 120, 300, 240, 30, 150, 330, 210],
  order: 6,
  hard: 1e6,
  outside: 50,
  line: 900,
  length: 2
};
function Xi(t) {
  return Math.max(160, Math.min(we.titleMax, t * 0.62 - we.titleX));
}
function gm(t, e, n) {
  return yt(t, J.title, Xi(e), n).length * J.title.line;
}
class vm {
  constructor(e, n, r) {
    this.doc = e, this.measure = r, this.root = A(e, "g", { class: "rv-hud" }, n), this.noteLayer = A(e, "g", {}, this.root), this.titleLayer = A(e, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(e, n) {
    const r = /* @__PURE__ */ new Set(), s = Xi(n);
    for (const o of e) {
      r.add(o.key);
      let i = this.titles.get(o.key);
      if (!i) {
        const a = A(this.doc, "g", {}, this.titleLayer), c = A(this.doc, "rect", { class: "rv-title-rule", x: we.titleX, y: we.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new pt(this.doc, a, "rv-title-text", J.title, this.measure) }, this.titles.set(o.key, i);
      }
      i.text.set(o.text, { x: we.titleX + 13, y: we.titleY, anchor: "start", width: s, line: J.title.line }), G(i.rule, "height", Math.max(1, i.text.lineCount()) * J.title.line - 4), X(i.root, o.opacity);
    }
    for (const [o, i] of this.titles)
      r.has(o) || (i.root.remove(), this.titles.delete(o));
  }
  noteSize(e) {
    const n = yt(e, J.callout, we.noteMax, this.measure);
    let r = 0;
    for (const s of n) r = Math.max(r, this.measure.width(s, J.callout));
    return { width: Math.ceil(r) + 2 * we.notePadX, height: n.length * J.callout.line + 2 * we.notePadY, lines: n };
  }
  place(e, n, r, s, o) {
    const i = this.noteSize(e), a = i.width, c = i.height, l = n.x + n.width / 2, u = n.y + n.height / 2, h = [];
    for (const k of Le.rings) {
      const g = we.noteGap + k;
      for (const w of Le.angles) {
        const $ = Math.cos(w * Math.PI / 180), P = -Math.sin(w * Math.PI / 180), L = Math.min(
          Math.abs($) > 1e-6 ? (n.width / 2 + g + a / 2) / Math.abs($) : 1 / 0,
          Math.abs(P) > 1e-6 ? (n.height / 2 + g + c / 2) / Math.abs(P) : 1 / 0
        );
        h.push([l + $ * L - a / 2, u + P * L - c / 2]);
      }
    }
    const d = we.noteGap + (Le.rings[Le.rings.length - 1] ?? 0) + 2 * Math.max(a, c) + 8, f = { x: n.x - d, y: n.y - d, width: n.width + 2 * d, height: n.height + 2 * d }, p = (k) => kt(k, n) >= 0.5 * Math.min(k.width * k.height, n.width * n.height), m = r.rects.filter((k) => kt(k, f) > 0 && !p(k)), x = [];
    for (const k of r.lines)
      for (let g = 0; g + 1 < k.length; g++) {
        const w = k[g], $ = k[g + 1];
        Math.max(w.x, $.x) < f.x || Math.min(w.x, $.x) > f.x + f.width || Math.max(w.y, $.y) < f.y || Math.min(w.y, $.y) > f.y + f.height || x.push([w.x, w.y, $.x, $.y]);
      }
    let v = h[0] ?? [l, u], y = 1 / 0;
    return h.forEach(([k, g], w) => {
      const $ = { x: k, y: g, width: a, height: c };
      let P = w * Le.order + kt($, n) * Le.hard + (a * c - kt($, o)) * Le.outside;
      for (const V of s) P += kt($, V) > 0 ? Le.hard : 0;
      for (const V of m) {
        if (P >= y) return;
        kt($, V) > 0 && (P += Le.hard);
      }
      const L = Math.max(k, Math.min(l, k + a)), W = Math.max(g, Math.min(u, g + c)), U = Math.max(n.x, Math.min(L, n.x + n.width)), j = Math.max(n.y, Math.min(W, n.y + n.height));
      for (const V of m) {
        if (P >= y) return;
        wr(L, W, U, j, V) && (P += Le.hard);
      }
      for (const [V, K, Q, re] of x) {
        if (P >= y) return;
        wr(V, K, Q, re, $) && (P += Le.line);
      }
      P += Math.hypot(L - U, W - j) * Le.length, P < y && (y = P, v = [k, g]);
    }), { dx: v[0] - l, dy: v[1] - u, width: a, height: c };
  }
  drawNote(e, n, r) {
    let s = this.notes.get(e.key);
    if (!s) {
      const f = A(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [y, k] of this.notes) ao(y, e.key) > 0 && (p === null || ao(y, this.keyOf(p)) < 0) && (p = k.root);
      this.noteLayer.insertBefore(f, p);
      const m = A(this.doc, "line", { class: "rv-note-leader" }, f), x = A(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), v = A(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      s = { root: f, box: v, leader: m, dot: x, text: new pt(this.doc, f, "rv-note-text", J.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, s);
    }
    const o = n.x + n.width / 2, i = n.y + n.height / 2, a = o + r.dx, c = i + r.dy;
    G(s.box, "x", a), G(s.box, "y", c), G(s.box, "width", r.width), G(s.box, "height", r.height), s.text.set(e.text, { x: a + we.notePadX, y: c + we.notePadY, anchor: "start", width: we.noteMax + 1, line: J.callout.line });
    const l = Math.max(a, Math.min(o, a + r.width)), u = Math.max(c, Math.min(i, c + r.height)), h = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(u, n.y + n.height));
    return G(s.leader, "x1", l), G(s.leader, "y1", u), G(s.leader, "x2", h), G(s.leader, "y2", d), G(s.dot, "cx", h), G(s.dot, "cy", d), X(s.root, e.opacity), { x: a, y: c, width: r.width, height: r.height };
  }
  keyOf(e) {
    for (const [n, r] of this.notes) if (r.root === e) return n;
    return "";
  }
  retainNotes(e) {
    for (const [n, r] of this.notes)
      e.has(n) || (r.root.remove(), this.notes.delete(n));
  }
  clear() {
    this.drawTitles([], 0), this.retainNotes(/* @__PURE__ */ new Set());
  }
}
function ao(t, e) {
  const n = t.split(":").map((s) => /^\d+$/.test(s) ? Number(s) : s), r = e.split(":").map((s) => /^\d+$/.test(s) ? Number(s) : s);
  for (let s = 0; s < Math.max(n.length, r.length); s++) {
    const o = n[s], i = r[s];
    if (o !== i)
      return o === void 0 ? -1 : i === void 0 ? 1 : typeof o == "number" && typeof i == "number" ? o - i : String(o) < String(i) ? -1 : 1;
  }
  return 0;
}
function Qi(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: rp(t),
    observeSize: (n, r) => {
      const s = () => {
        const i = n.getBoundingClientRect();
        r(i.width, i.height);
      }, o = e?.ResizeObserver;
      if (o) {
        const i = new o((a) => {
          const c = a[a.length - 1];
          c && r(c.contentRect.width, c.contentRect.height);
        });
        return i.observe(n), s(), () => i.disconnect();
      }
      return s(), e?.addEventListener("resize", s), () => e?.removeEventListener("resize", s);
    },
    media: (n) => {
      const r = e?.matchMedia?.(n);
      return r ? {
        matches: () => r.matches,
        subscribe: (s) => (r.addEventListener("change", s), () => r.removeEventListener("change", s))
      } : null;
    }
  };
}
const bm = ["light", "dark", "auto"], ym = ["full", "reduced", "auto"], co = ["step", "error", "select", "interact"], lo = go([]);
let wm = 0;
const xm = 16 / 9;
class ea {
  constructor(e, n, r, s) {
    this.host = e, this.program = qi(r);
    const o = s.step ?? 0;
    if (!Number.isInteger(o) || o < -1 || o >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(o)}.`);
    this.themeSetting = uo(s.theme ?? "auto"), this.motionSetting = ho(s.motion ?? "auto"), this.current = o, this.ready = new Promise((c) => {
      this.resolveReady = c;
    });
    const i = n.ownerDocument;
    this.prefix = `rv${String(++wm)}`, this.root = i.createElement("div"), this.root.className = "rv-root";
    const a = i.createElement("style");
    a.textContent = [pm(this.prefix), ...[...Et.values()].map((c) => c.css)].join(`
`), this.root.appendChild(a), this.svg = i.createElementNS(Si, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = A(i, "g", { class: "rv-stage" }, this.svg), this.hud = new vm(i, this.svg, e.measure), this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
    for (const c of this.program.scenes) this.createView(c);
    n.appendChild(this.root), this.enterStep(o, !1), this.cleanups.push(e.observeSize(n, (c, l) => this.resize(c, l)));
  }
  host;
  ready;
  resolveReady = null;
  program;
  root;
  svg;
  stage;
  hud;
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
  timeline = lo;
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
  aspect() {
    return this.width > 0 && this.height > 0 ? this.width / this.height : xm;
  }
  createView(e) {
    const n = this.root.ownerDocument, r = this.views.get(e.index), s = e.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(e.index)}`, aspect: this.aspect() });
    G(s.element, "visibility", "hidden"), r ? (r.view.element.replaceWith(s.element), r.view.destroy()) : this.stage.appendChild(s.element), this.views.set(e.index, { view: s, scene: e, snapshot: null }), this.placements.clear();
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
    return this.stepsCache || (this.stepsCache = this.program.flat.map((e) => this.program.stepInfo(e.index, this.retimings.get(e.index)))), this.stepsCache;
  }
  resolveMotion() {
    return this.motionSetting === "auto" ? this.motionWatch?.matches() ? "reduced" : "full" : this.motionSetting;
  }
  applyTheme() {
    const e = this.themeSetting === "auto" ? this.themeWatch?.matches() ? "dark" : "light" : this.themeSetting;
    this.root.setAttribute("data-theme", e), this.invalidate();
  }
  applyMotion() {
    const e = this.resolveMotion();
    if (e !== this.motion) {
      if (this.motion = e, this.root.setAttribute("data-motion", e), this.current >= 0) {
        const n = this.timeline.runEnd;
        this.timeline = this.program.timeline(this.current, this.activeRetiming, e), this.t >= n && (this.t = this.timeline.runEnd + (this.t - n));
      }
      this.invalidate();
    }
  }
  enterStep(e, n) {
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : lo, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
  }
  refreshRetiming() {
    const e = this.retimings.get(this.current) ?? /* @__PURE__ */ new Map();
    e.size === this.activeRetiming.size && [...e].every(([r, s]) => this.activeRetiming.get(r) === s) || this.current < 0 || (this.activeRetiming = new Map(e), this.timeline = this.program.timeline(this.current, this.activeRetiming, this.motion));
  }
  emit(e, n) {
    const r = this.listeners.get(e);
    if (!r || r.size === 0) {
      e === "error" && console.error(n);
      return;
    }
    for (const s of [...r])
      try {
        s(n);
      } catch (o) {
        e !== "error" ? this.emit("error", o instanceof Error ? o : new Error(String(o))) : console.error(o);
      }
  }
  settle(e) {
    const n = this.pending;
    this.pending = null, n?.resolve({ completed: e });
  }
  checkStep(e) {
    if (typeof e != "number" || !Number.isInteger(e) || e < -1 || e >= this.program.length)
      throw new RangeError(`Step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(e)}.`);
  }
  emitStep(e) {
    const n = this.program.sceneOf(e);
    this.emit("step", { index: e, sceneId: n.scene.id ?? null, step: e >= 0 ? this.program.at(e).step : -1 });
  }
  setStep(e, n = {}) {
    if (this.guard(), this.checkStep(e), e === this.current) return Promise.resolve({ completed: !0 });
    const r = e >= 0 && (n.animate ?? e === this.current + 1);
    this.settle(!1), this.enterStep(e, r), this.running = !0;
    const s = new Promise((o) => {
      this.pending = { resolve: o, kind: r ? "run" : "draw" };
    });
    return this.hasSize() || this.settle(!0), this.invalidate(), this.emitStep(e), s;
  }
  next() {
    return this.guard(), this.current + 1 >= this.program.length ? Promise.resolve({ completed: !0 }) : this.setStep(this.current + 1);
  }
  prev() {
    return this.guard(), this.current <= -1 ? Promise.resolve({ completed: !0 }) : this.setStep(this.current - 1, { animate: !1 });
  }
  seek(e, n) {
    if (this.guard(), this.checkStep(e), typeof n != "number" || !Number.isFinite(n) || n < 0) throw new RangeError(`The time must be a finite number of at least 0; got ${String(n)}.`);
    const r = e !== this.current;
    this.runWithin = null, this.settle(!1), r ? this.enterStep(e, !0) : this.refreshRetiming(), this.t = e >= 0 ? n : 0, this.running = !1, this.lastTime = null, r && this.emitStep(e), this.drawNow();
  }
  pause() {
    this.guard(), this.running = !1, this.lastTime = null;
  }
  resume() {
    this.guard(), this.running = !0, this.lastTime = null, this.invalidate();
  }
  setRate(e) {
    if (this.guard(), typeof e != "number" || !Number.isFinite(e) || e < 0.1 || e > 10) throw new RangeError(`The rate must be a finite number from 0.1 to 10; got ${String(e)}.`);
    this.rate = e;
  }
  retime(e, n) {
    if (this.guard(), typeof e != "number" || !Number.isInteger(e) || e < 0 || e >= this.program.length) throw new RangeError(`Step must be an integer from 0 to ${String(this.program.length - 1)}; got ${String(e)}.`);
    if (typeof n != "object" || n === null) throw new RangeError("Times must be an object that maps action ids to starts.");
    const r = new Set(this.program.timeline(e).actions.map((o) => o.id));
    for (const [o, i] of Object.entries(n)) {
      if (!r.has(o)) throw new RangeError(`Step ${String(e)} has no action ${JSON.stringify(o)}.`);
      if (i !== null && (typeof i != "number" || !Number.isFinite(i) || i < 0)) throw new RangeError(`The start of ${JSON.stringify(o)} must be a finite number of at least 0, or null; got ${String(i)}.`);
    }
    const s = new Map(this.retimings.get(e) ?? []);
    for (const [o, i] of Object.entries(n))
      i === null ? s.delete(o) : s.set(o, i);
    s.size === 0 ? this.retimings.delete(e) : this.retimings.set(e, s), this.stepsCache = null;
  }
  setTheme(e) {
    this.guard(), this.themeSetting = uo(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = ho(e), this.applyMotion();
  }
  on(e, n) {
    if (this.guard(), !co.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${co.join(", ")}.`);
    if (typeof n != "function") throw new TypeError("The handler must be a function.");
    let r = this.listeners.get(e);
    return r || (r = /* @__PURE__ */ new Set(), this.listeners.set(e, r)), r.add(n), () => {
      r.delete(n);
    };
  }
  destroy() {
    if (!this.destroyed) {
      this.destroyed = !0, this.frameHandle && this.host.cancelFrame(this.frameHandle), this.frameHandle = 0;
      for (const e of this.cleanups.splice(0)) e();
      for (const e of this.views.values()) e.view.destroy();
      this.views.clear(), this.root.remove(), this.settle(!1), this.listeners.clear(), this.resolveReady?.(), this.resolveReady = null;
    }
  }
  hasSize() {
    return this.width > 0 && this.height > 0;
  }
  resize(e, n) {
    if (this.destroyed) return;
    const r = this.hasSize(), s = Math.max(0, e), o = Math.max(0, n);
    if (!(r && s === this.width && o === this.height)) {
      if (this.width = s, this.height = o, this.svg.setAttribute("viewBox", `0 0 ${String(Math.max(1, this.width))} ${String(Math.max(1, this.height))}`), this.placements.clear(), this.titleInsets.clear(), r && !this.hasSize() && this.settle(!0), this.hasSize())
        for (const i of [...this.views.values()]) i.view.fits(this.aspect()) || this.createView(i.scene);
      !r && this.hasSize() && this.running && this.t < this.timeline.runEnd && (this.t = this.timeline.runEnd), this.invalidate();
    }
  }
  invalidate() {
    this.destroyed || this.frameHandle || !this.hasSize() || (this.frameHandle = this.host.requestFrame((e) => this.tick(e)));
  }
  tick(e) {
    if (this.frameHandle = 0, this.destroyed) return;
    this.running && this.lastTime !== null && this.advance(Math.max(0, e - this.lastTime)), this.lastTime = this.running ? e : null;
    const n = this.drawNow(), r = this.pending;
    r && (r.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), this.running && (this.t < this.timeline.runEnd + ce.leave + ce.lead || n) && this.invalidate();
  }
  advance(e) {
    let n = e;
    const r = this.timeline.runEnd;
    if (this.runWithin !== null && this.t < r) {
      const s = Math.max(this.rate, r / this.runWithin), o = (r - this.t) / s;
      if (n <= o) {
        this.t += n * s;
        return;
      }
      this.t = r, n -= o;
    }
    this.t += n * this.rate;
  }
  goTo(e, n, r) {
    const s = this.current;
    this.setStep(e, { animate: n }), this.current === e && e !== s && r !== null && (this.runWithin = r);
  }
  viewport(e) {
    let n = this.titleInsets.get(e.index);
    if (n === void 0) {
      let r = 0;
      for (const s of e.scene.steps) s.title !== void 0 && (r = Math.max(r, gm(s.title, this.width, this.host.measure)));
      n = r > 0 ? we.titleY + r + we.titleGap - Mr.pad / 2 : 0, this.titleInsets.set(e.index, Math.max(0, n));
    }
    return { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: Mr.pad };
  }
  drawNow() {
    if (!this.hasSize() || this.destroyed) return !1;
    try {
      const e = this.render();
      return this.drawn || (this.drawn = !0, this.resolveReady?.(), this.resolveReady = null), e;
    } catch (e) {
      return this.emit("error", e instanceof Error ? e : new Error(String(e))), !1;
    }
  }
  render() {
    const e = this.current, n = this.program.sceneOf(e), r = this.views.get(n.index);
    if (!r) return !1;
    const s = e >= 0 ? this.program.at(e).step : -1, o = n.engine.frame(s, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(r.view, o, s, i), c = this.timeline.byId.get("scene"), l = e > 0 && c !== void 0 && this.t < c.start + c.duration, u = l ? rt(c, this.t) : 1, h = [...o.common.titles], d = [], f = l ? this.program.sceneOf(e - 1) : null;
    for (const [p, m] of this.views)
      p !== n.index && p !== f?.index && G(m.view.element, "visibility", "hidden");
    if (f && f.index !== n.index) {
      const p = this.views.get(f.index);
      if (p) {
        const m = this.program.at(e - 1).step, x = f.engine.leaving(m, this.t, this.motion), v = this.viewport(f), y = sr(p.view.bounds(x.common.camera.to, { step: m, frame: x }), v);
        this.place(p, y, 1, v), G(p.view.element, "visibility", null), X(p.view.element, 1 - u), p.view.draw(x, { zoom: y.zoom, fromZoom: y.zoom, toZoom: y.zoom, p: 1 }), h.push(...x.common.titles.map((k) => ({ ...k, opacity: k.opacity * (1 - u) })));
        for (const k of x.common.callouts) d.push({ frame: { ...k, opacity: k.opacity * (1 - u) }, placed: p, at: { step: m, frame: x }, camera: y, target: y, viewport: v });
      }
    }
    this.place(r, a.view, o.common.camera.fade, i), G(r.view.element, "visibility", null), X(r.view.element, u), r.view.draw(o, { zoom: a.view.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p: o.common.camera.p }), this.crossFade(r, a.from, o.common.camera.fade, i), this.hud.drawTitles(h, this.width);
    for (const p of o.common.callouts) {
      const m = p.step === s ? a.to : a.from;
      d.push({ frame: p, placed: r, at: { step: s, frame: o }, camera: a.view, target: m, viewport: i });
    }
    return this.drawNotes(d), o.loops === !0;
  }
  cameraFor(e, n, r, s) {
    const o = n.common.camera, i = sr(e.bounds(o.from, { step: r - 1, frame: n }), s), a = sr(e.bounds(o.to, { step: r, frame: n }), s);
    return { view: mm(i, a, o.p, s), from: i, to: a };
  }
  place(e, n, r, s) {
    const o = Sr(n, s);
    G(e.view.world, "transform", nt(o.x, o.y, o.scale)), X(e.view.world, Math.min(1, Math.max(0, r))), r >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
  }
  crossFade(e, n, r, s) {
    if (r >= 1) return;
    const o = e.view.content.cloneNode(!0), i = Sr(n, s), a = A(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: nt(i.x, i.y, i.scale) });
    X(a, 1 - r), a.appendChild(o), e.snapshot ? e.snapshot.replaceWith(a) : e.view.element.insertBefore(a, e.view.world), e.snapshot = a;
  }
  placementsFor(e, n, r, s) {
    const o = `${String(e.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(o);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(o, a);
    const l = (n >= 0 ? e.scene.scene.steps[n] : void 0)?.callout ?? [];
    if (l.length === 0) return a;
    const u = e.view, h = { step: n, frame: null }, d = (v) => {
      const y = or(r, s, v.x, v.y);
      return { x: y.x, y: y.y, width: v.width * r.zoom, height: v.height * r.zoom };
    }, f = u.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((v) => v.map((y) => or(r, s, y.x, y.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, we.titleMax + 40), height: we.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, x = [];
    return l.forEach((v, y) => {
      const k = u.anchor(v.at, h);
      if (!k) return;
      const g = d(k), w = this.hud.place(v.text, g, p, x, m);
      x.push({ x: g.x + g.width / 2 + w.dx, y: g.y + g.height / 2 + w.dy, width: w.width, height: w.height }), a.set(`callout:${String(n)}:${String(y)}`, w);
    }), a;
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const r of e) {
      const s = this.placementsFor(r.placed, r.frame.step, r.target, r.viewport).get(r.frame.key), o = r.placed.view.anchor(r.frame.at, r.at);
      if (!s || !o) continue;
      const i = or(r.camera, r.viewport, o.x, o.y);
      this.hud.drawNote(r.frame, { x: i.x, y: i.y, width: o.width * r.camera.zoom, height: o.height * r.camera.zoom }, s), n.add(r.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function uo(t) {
  if (!bm.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function ho(t) {
  if (!ym.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function km(t, e, n, r) {
  if (!(t instanceof ea)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, r);
}
function ta(t, e, n, r = {}) {
  return new ea(t, e, n, r);
}
function Pm(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return ta(Qi(t.ownerDocument), t, e, n);
}
const $m = 900;
function fo(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function ir() {
  return [...Et.keys()];
}
function _m(t) {
  const e = [];
  if (!fo(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${De(ir())}.` });
  else if (!Et.has(n)) {
    const r = Kr.includes(n), s = r ? void 0 : bt(n, ir());
    e.push({
      path: "template",
      message: r ? `The template ${Z(n)} is not drawn by this build of the library.` : `Unknown template ${Z(n)}.`,
      hint: `${s ? `${s} ` : ""}This build draws: ${De(ir())}.`
    });
  }
  if (!fo(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const r of ["template", "steps"])
      r in t.data && e.push({ path: `data.${r}`, message: `"${r}" belongs beside "data", not inside it.`, hint: `Move "${r}" to the top level of the visual.` });
  return Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." }), e;
}
function na(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const Mm = /* @__PURE__ */ new Set(["template", "steps"]);
function Sm(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", r = e?.[2] ?? "";
  return Mm.has(n) ? t : n === "" ? `data${t}` : `data.${n}${r}`;
}
function ar(t) {
  return t.map((e) => ({ ...e, path: Sm(e.path) }));
}
function zm(t) {
  const e = _m(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = Ki(na(t));
  return n.ok ? { ok: !0, value: n.value, warnings: ar(n.warnings) } : { ok: !1, issues: ar(n.issues), warnings: ar(n.warnings) };
}
function Om(t, e, n, r) {
  const s = zm(n);
  if (!s.ok) throw new mo(s.issues, s.warnings);
  const o = r.theme, i = ta(t, e, na(n), { theme: o, step: -1 }), a = r.fullLength === !0 ? null : $m;
  return {
    viz: i,
    goTo(c, l) {
      km(i, c, l.animate, a);
    },
    destroy() {
      i.destroy();
    }
  };
}
function Tm(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return Om(Qi(t.ownerDocument), t, e, n);
}
export {
  mo as VizValidationError,
  Pm as createViz,
  Em as listSteps,
  Tm as mount,
  Ki as validateScene,
  zm as validateVisual
};
