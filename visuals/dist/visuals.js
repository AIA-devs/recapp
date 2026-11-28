const Ka = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function qs(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : Ka.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class Ys {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], s = []) {
    this.prefix = e, this.errors = n, this.warnings = s;
  }
  error(e, n, s) {
    this.errors.push($r([...this.prefix, ...e], n, s));
  }
  warn(e, n, s) {
    this.warnings.push($r([...this.prefix, ...e], n, s));
  }
  child(e) {
    return new Ys([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function $r(t, e, n) {
  const s = { path: qs(t), message: e };
  return n !== void 0 && (s.hint = n), s;
}
class Xs extends Error {
  issues;
  warnings;
  constructor(e, n = []) {
    const s = e[0], r = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", o = e.length > 1 ? ` (and ${e.length - 1} more)` : "";
    super(`Invalid visual. ${r}${o}`), this.name = "VizValidationError", this.issues = e, this.warnings = n;
  }
}
function qa(t, e) {
  if (t.kind !== e.kind) return !1;
  if (t.kind === "open" && e.kind === "open") return t.id === e.id;
  if (t.kind === "ids" && e.kind === "ids") {
    const n = new Set(t.ids), s = new Set(e.ids);
    if (n.size !== s.size) return !1;
    for (const r of n) if (!s.has(r)) return !1;
    return !0;
  }
  return !0;
}
function ke(t) {
  return t > 0 ? t >= 1 ? 1 : t : 0;
}
function Me(t, e, n) {
  return t + (e - t) * n;
}
function Ke(t, e, n) {
  return { from: t, to: e, p: t === e ? 1 : n };
}
const Ya = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], Xa = ["insert", "update", "delete", "addColumn", "removeColumn"], me = {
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
function Qs(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of Ya) e.set(s, n++);
  for (const s of t) e.has(s) || e.set(s, n++);
  for (const s of Xa) e.set(s, n);
  return n++, e.set("scene", n), e;
}
const Qa = Qs();
function Yo(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), s = e.motion ?? "full", r = e.kinds ?? Qa, o = t.some((b) => b.timing.at === "lead") ? me.lead : 0, i = t.some((b) => b.kind === "appear") ? o + me.main : o, a = /* @__PURE__ */ new Map();
  let c = i, l = i, u = i, h = !0;
  for (const b of t) {
    const x = b.timing;
    switch (x.at) {
      case "lead":
        a.set(b.id, { seed: b, start: 0, duration: me.lead });
        break;
      case "t0":
        a.set(b.id, { seed: b, start: o, duration: x.duration });
        break;
      case "t1":
        a.set(b.id, { seed: b, start: i, duration: x.duration });
        break;
      case "mover":
        a.set(b.id, { seed: b, start: i, duration: x.segments.reduce((k, z) => k + z.duration, 0) });
        break;
      case "message":
        a.set(b.id, { seed: b, start: c, duration: x.duration }), c += x.duration;
        break;
      case "packet":
        !h && !x.withPrevious && (l = u), h = !1, a.set(b.id, { seed: b, start: l, duration: x.duration }), u = Math.max(u, l + x.duration);
        break;
    }
  }
  for (const [b, x] of n) {
    const k = a.get(b);
    k && (k.start = x);
  }
  const d = /* @__PURE__ */ new Map(), f = (b, x) => {
    b !== null && d.set(b, Math.min(d.get(b) ?? 1 / 0, x));
  };
  for (const b of a.values()) {
    const x = b.seed.timing;
    if (x.at === "packet" && f(x.arrives, b.start + b.duration), x.at === "mover") {
      let k = b.start;
      for (const z of x.segments) {
        k += z.duration;
        for (const S of z.arrives) f(S, k);
      }
      f(x.self, b.start + b.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const b of a.values()) {
    const x = b.seed.waitFor;
    if (x === void 0) continue;
    const k = d.get(x);
    k !== void 0 && (p.add(b.seed.id), b.duration = me.wait, n.has(b.seed.id) || (b.start = k));
  }
  if (s === "reduced")
    for (const b of a.values())
      !n.has(b.seed.id) && (b.seed.timing.at === "message" || p.has(b.seed.id)) && (b.start = o), b.duration = me.reduced;
  const m = (b) => r.get(b.kind) ?? 1e3, y = [...a.values()].sort((b, x) => b.start - x.start || m(b.seed) - m(x.seed) || b.seed.stepOrder - x.seed.stepOrder || b.seed.sceneOrder - x.seed.sceneOrder || ec(b.seed.id, x.seed.id)).map((b) => ({ id: b.seed.id, kind: b.seed.kind, targets: [...b.seed.targets], start: b.start, duration: b.duration }));
  let g = 0, w = 1 / 0, $ = -1 / 0;
  for (const b of y)
    g = Math.max(g, b.start + b.duration), a.get(b.id)?.seed.timing.at === "packet" && (w = Math.min(w, b.start), $ = Math.max($, b.start + b.duration));
  return {
    motion: s,
    actions: y,
    byId: new Map(y.map((b) => [b.id, b])),
    runEnd: g,
    t0: o,
    t1: i,
    waiting: p,
    packetSpan: w === 1 / 0 ? null : { p0: w, p1: $ }
  };
}
function ec(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function lt(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : ke((e - t.start) / t.duration) : 1;
}
function tc(t, e, n) {
  const s = t.runEnd, r = e.start + e.duration;
  if (n < s || t.packetSpan === null)
    return n >= e.start && n < r ? (n - e.start) / e.duration : null;
  const { p0: o, p1: i } = t.packetSpan, a = s + me.pause;
  if (n < a) return null;
  const c = i - o + me.pause, l = Math.floor((n - a) / c), u = n - (a + l * c), h = e.start - o;
  return u >= h && u < h + e.duration ? (u - h) / e.duration : null;
}
function nc(t) {
  return t === "reduced" ? me.reduced : me.leave;
}
function mn(t, e) {
  return 1 - ke(t / (e === "reduced" ? me.reduced : me.leave));
}
const G = {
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
}, rt = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function zs(t) {
  const e = Object.values(t).filter((s) => typeof s == "number");
  return Object.entries(t).filter(([s, r]) => e.indexOf(+s) === -1).map(([s, r]) => r);
}
function Mr(t, e = "|") {
  return t.map((n) => si(n)).join(e);
}
function Os(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class sc {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function er(t) {
  return new sc(t);
}
function rc(t) {
  return t == null;
}
function tr(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function oc(t, e) {
  const n = t / e, s = Math.round(n), r = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < r ? 0 : n - s;
}
function Mt(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function Xo(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function ut(t) {
  return Xo(t._zod.def) ?? t._zod.def.shape;
}
function Qo(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const s = n();
      return Mt(this, e, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function ei(t, e, n) {
  e in t ? Mt(t, e, n) : t[e] = n;
}
function Ct(t, e, n, s) {
  const r = ut(e);
  for (const o of n) {
    const i = Object.getOwnPropertyDescriptor(r, o);
    i.enumerable && (i.get ? Qo(t, o, () => {
      const a = e._zod.def.shape[o];
      return s ? s(a, o) : a;
    }) : ei(t, o, s ? s(i.value, o) : i.value));
  }
}
function ic(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.enumerable && (s.get ? Qo(t, n, () => e[n]) : ei(t, n, s.value));
  }
}
function Fe(...t) {
  const e = {};
  for (const n of t) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(e, s);
  }
  return Object.defineProperties({}, e);
}
function ac(t) {
  return JSON.stringify(t);
}
function cc(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const ti = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function Fn(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const lc = /* @__PURE__ */ er(() => {
  if (Ye.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function Ht(t) {
  if (Fn(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(Fn(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function ni(t) {
  return Ht(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const uc = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function Vt(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function St(t, e, n) {
  const s = new t._zod.constr(e ?? t._zod.def);
  return (!e || n?.parent) && (s._zod.parent = t), s;
}
function K(t) {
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
function si(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function hc(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const ri = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, dc = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function fc(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const o = {};
  return Ct(o, t, ts(t, e)), St(t, Fe(n, { shape: o, checks: [] }));
}
function ts(t, e) {
  const n = ut(t), s = [];
  for (const r of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, r)?.enumerable)
      throw new Error(`Unrecognized key: "${String(r)}"`);
    e[r] && s.push(r);
  }
  return s;
}
function pc(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const o = new Set(ts(t, e)), i = {};
  return Ct(i, t, Reflect.ownKeys(ut(t)).filter((a) => !o.has(a))), St(t, Fe(n, { shape: i, checks: [] }));
}
function mc(t, e) {
  if (!Ht(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const r = ut(t);
    for (const o of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(r, o) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return St(t, Fe(t._zod.def, { shape: oi(t, e) }));
}
function oi(t, e) {
  const n = {};
  return Ct(n, t, Reflect.ownKeys(ut(t))), ic(n, e), n;
}
function gc(t, e) {
  if (!Ht(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return St(t, Fe(t._zod.def, { shape: oi(t, e) }));
}
function vc(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  Ct(n, t, Reflect.ownKeys(ut(t))), Ct(n, e, Reflect.ownKeys(ut(e)));
  const s = Fe(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return St(t, s);
}
function Sr(t, e, n, s = "partial") {
  const o = e._zod.def.checks;
  if (o && o.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(ts(e, n)) : void 0, c = {};
  return Ct(c, e, Reflect.ownKeys(ut(e)), t && ((l, u) => a && !a.has(u) ? l : new t({ type: "optional", innerType: l }))), St(e, Fe(e._zod.def, { shape: c, checks: [] }));
}
function bc(t, e, n) {
  const s = n ? new Set(ts(e, n)) : void 0, r = {};
  return Ct(r, e, Reflect.ownKeys(ut(e)), (o, i) => (
    // overwrite with non-optional
    s && !s.has(i) ? o : new t({ type: "nonoptional", innerType: o })
  )), St(e, Fe(e._zod.def, { shape: r }));
}
function ct(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function yc(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function Ut(t, e) {
  return e.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(t), n;
  });
}
function tn(t) {
  return typeof t == "string" ? t : t?.message;
}
function _r(t) {
  const e = [];
  for (const n of t ?? []) {
    const s = n._zod.def;
    if (!/_(length|size)$|_equals$/.test(s.check))
      break;
    const r = s.maximum ?? s.length ?? s.size;
    r >= 0 && e.push([r, n]);
  }
  return e;
}
function Es(t, e, n) {
  var s;
  for (let r = e; r < t.length; r++)
    (s = t[r]).schema ?? (s.schema = n);
}
function yt(t, e, n) {
  var s;
  const r = t.inst?._zod?.traits;
  r?.has("$ZodType") && (r.has("$ZodCheck") ? (s = t).schema ?? (s.schema = t.inst) : t.schema = t.inst);
  const o = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : tn(t.inst?._zod.def?.error?.(t)) ?? tn(o?.(t)) ?? tn(e?.error?.(t)) ?? tn(n.customError?.(t)) ?? tn(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const wc = /[\uD800-\uDBFF]/;
function nr(t) {
  const e = t.length;
  if (!wc.test(t))
    return e;
  let n = e;
  for (let s = 0; s < e - 1; s++)
    (t.charCodeAt(s) & 64512) === 55296 && (t.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function sr(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function xc(t) {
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
function gn(...t) {
  const [e, n, s] = t;
  return typeof e == "string" ? {
    message: e,
    code: "custom",
    input: n,
    inst: s
  } : { ...e };
}
function kc(t, e) {
  for (const n in e) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.get ? Object.defineProperty(t, n, { ...s, enumerable: !1 }) : $c(t, n, s.value);
  }
}
function wt(t, e, n, s = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function ii(t, e, n) {
  return wt(t, e, n, !1);
}
function ai(t, e) {
  for (const n in t) {
    const s = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return wt(this, n, s(this));
      },
      set(r) {
        wt(this, n, r);
      }
    });
  }
  return e;
}
function $c(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : wt(this, e, n.bind(this));
    },
    set(s) {
      wt(this, e, s);
    }
  });
}
function Mc(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let hs, mt = !1;
const Sc = {
  configurable: !0,
  get() {
    mt = !0;
  }
};
function ae(t, e, n) {
  const s = Object.getPrototypeOf(t._zod);
  if (e in s && hs !== t._zod) {
    hs = void 0;
    return;
  }
  hs = t._zod, Object.defineProperty(s, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, Sc);
      const r = mt;
      mt = !1;
      try {
        const o = n(this);
        return mt ? delete this[e] : Object.defineProperty(this, e, { configurable: !0, writable: !0, value: o }), mt = mt || r, o;
      } catch (o) {
        throw delete this[e], mt = mt || r, o;
      }
    },
    set(r) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, value: r });
    }
  });
}
function _c(t, e, n, s) {
  const r = Mc(t, e);
  r && Object.defineProperty(r, e, {
    configurable: !0,
    get() {
      const o = { configurable: !0, writable: !0, enumerable: s, value: void 0 };
      return Object.defineProperty(this, e, o), o.value = n(this), Object.defineProperty(this, e, o), o.value;
    },
    set(o) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, enumerable: s, value: o });
    }
  });
}
const zc = "~constantCatch";
function Oc(t) {
  const e = () => t;
  return e[zc] = !0, e;
}
var zr;
const ds = { value: void 0, enumerable: !1 };
let Or = "captureStackTrace" in Error ? Error : null;
function Ec(t) {
  const e = Or;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return Or = null, new t();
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
function E(t, e, n, s) {
  const r = {};
  function o(d) {
    this.def = d, this.constr = h, this.traits = /* @__PURE__ */ new Set();
  }
  o.prototype = r;
  const i = n, a = i && /* @__PURE__ */ new WeakSet();
  function c(d, f) {
    if (d._zod) {
      if (d._zod.traits.has(t))
        return;
    } else {
      ds.value = new o(f);
      try {
        Object.defineProperty(d, "_zod", ds);
      } finally {
        ds.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, f), a) {
      const m = Object.getPrototypeOf(d), y = d._zod.constr.prototype;
      let g = m;
      for (; g && g !== y; )
        g = Object.getPrototypeOf(g);
      const w = g ?? m;
      a.has(w) || (a.add(w), kc(w, i));
    }
    const p = h.prototype;
    for (const m in p)
      Object.prototype.hasOwnProperty.call(p, m) && (m in d || (d[m] = p[m].bind(d)));
  }
  const l = s?.Parent ?? Object;
  class u extends l {
  }
  Object.defineProperty(u, "name", { value: t });
  function h(d) {
    const f = s?.Parent ? Ec(u) : this;
    c(f, d);
    const p = f._zod.deferred;
    if (p) {
      for (const y of p)
        y();
      f._zod.deferred = void 0;
    }
    const m = globalThis.__zod_globalConfig?.postProcessor;
    return m && m(f), f;
  }
  return Object.defineProperty(h, "init", { value: c }), Object.defineProperty(h, Symbol.hasInstance, {
    value: (d) => s?.Parent && d instanceof s.Parent ? !0 : d?._zod?.traits?.has(t)
  }), Object.defineProperty(h, "name", { value: t }), h;
}
class Pt extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class ci extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(zr = globalThis).__zod_globalConfig ?? (zr.__zod_globalConfig = {});
const Ye = globalThis.__zod_globalConfig;
function it(t) {
  return t && Object.assign(Ye, t), Ye;
}
function Tc() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, Os, 2)), t.message;
}
function Pc(t) {
  this._zod.message = t;
}
const Ic = {
  get: Tc,
  set: Pc,
  enumerable: !0,
  configurable: !0
}, fs = { value: void 0, enumerable: !1 }, Er = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Ac = (t, e) => {
  t.name = "$ZodError", fs.value = e, Object.defineProperty(t, "issues", fs), fs.value = void 0, Object.defineProperty(t, "message", Ic);
  const n = Object.getPrototypeOf(t);
  Er.has(n) || (Er.add(n), Object.defineProperty(n, "toString", {
    configurable: !0,
    enumerable: !1,
    get() {
      const s = () => this.message;
      return Object.defineProperty(this, "toString", { value: s, configurable: !0, writable: !0 }), s;
    },
    set(s) {
      Object.defineProperty(this, "toString", { value: s, configurable: !0, writable: !0 });
    }
  }));
}, jc = E("$ZodError", Ac);
function Rc(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function Cc(t, e = (n) => n.message) {
  const n = {}, s = [];
  for (const r of t.issues)
    r.path.length > 0 ? Rc(n, r.path[0], () => []).push(e(r)) : s.push(e(r));
  return { formErrors: s, fieldErrors: n };
}
function Nc(t, e = (n) => n.message) {
  const n = { _errors: [] }, s = (r, o = []) => {
    for (const i of r.issues)
      if (i.code === "invalid_union" && i.errors.length)
        i.errors.map((a) => s({ issues: a }, [...o, ...i.path]));
      else if (i.code === "invalid_key")
        s({ issues: i.issues }, [...o, ...i.path]);
      else if (i.code === "invalid_element")
        s({ issues: i.issues }, [...o, ...i.path]);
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
  return s(t), n;
}
function ns(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const rr = (t) => {
  const e = (n, s, r, o) => {
    const i = r ? { ...r, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise)
      throw new Pt();
    if (a.issues.length) {
      const c = new (o?.Err ?? t)(a.issues.map((l) => yt(l, i, it())));
      throw ti(c, o?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, or = (t) => {
  const e = async (n, s, r, o) => {
    const i = r ? { ...r, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (o?.Err ?? t)(a.issues.map((l) => yt(l, i, it())));
      throw ti(c, o?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, ir = (t) => (e, n, s) => {
  const r = s ? { ...s, async: !1 } : { async: !1 }, o = e._zod.run({ value: n, issues: [] }, r);
  if (o instanceof Promise)
    throw new Pt();
  return o.issues.length ? li(t, o.issues, r) : { success: !0, data: o.value };
};
function li(t, e, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new t(e.map((r) => yt(r, n, it()))), e = void 0, n = void 0), s;
    },
    set error(r) {
      s = r, e = void 0, n = void 0;
    }
  };
}
const ar = (t) => async (e, n, s) => {
  const r = s ? { ...s, async: !0 } : { async: !0 };
  let o = e._zod.run({ value: n, issues: [] }, r);
  return o instanceof Promise && (o = await o), o.issues.length ? li(t, o.issues, r) : { success: !0, data: o.value };
}, Zc = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), Lc = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Dc = ((t, e, n) => {
  const s = t._zod.bag.validator;
  if (s !== void 0) {
    if (s(e) !== Zc)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return Fc(t, e, n);
});
function Fc(t, e, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, r = t._zod.bag.fallbackRun;
  let o;
  if (r ? (s[Lc] = !0, o = r({ value: e, issues: [] }, s)) : o = t._zod.run({ value: e, issues: [] }, s), o instanceof Promise)
    throw new Pt();
  return o.issues.length === 0;
}
const Uc = async (t, e, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let r = t._zod.run({ value: e, issues: [] }, s);
  return r instanceof Promise && (r = await r), r.issues.length === 0;
}, Gc = (t) => {
  const e = rr(t), n = (s, r, o, i) => {
    const a = o ? { ...o, direction: "backward" } : { direction: "backward" };
    return e(s, r, a, ns(n, i));
  };
  return n;
}, Wc = (t) => {
  const e = rr(t), n = (s, r, o, i) => e(s, r, o, ns(n, i));
  return n;
}, Bc = (t) => {
  const e = or(t), n = async (s, r, o, i) => {
    const a = o ? { ...o, direction: "backward" } : { direction: "backward" };
    return await e(s, r, a, ns(n, i));
  };
  return n;
}, Hc = (t) => {
  const e = or(t), n = async (s, r, o, i) => await e(s, r, o, ns(n, i));
  return n;
}, Vc = (t) => (e, n, s) => {
  const r = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return ir(t)(e, n, r);
}, Jc = (t) => (e, n, s) => ir(t)(e, n, s), Kc = (t) => async (e, n, s) => {
  const r = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return ar(t)(e, n, r);
}, qc = (t) => async (e, n, s) => ar(t)(e, n, s), Yc = /^[cC][0-9a-z]{6,}$/, Xc = /^[0-9a-z]+$/, Qc = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, el = /^[0-9a-vA-V]{20}$/, tl = /^[A-Za-z0-9]{27}$/, nl = /^[a-zA-Z0-9_-]{21}$/;
function sl(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const rl = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, ol = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, Tr = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, il = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, al = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function cl() {
  return new RegExp(al, "u");
}
const ll = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, ul = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, hl = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, dl = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, fl = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, pl = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, ml = /^https?$/, gl = /^\+[1-9]\d{6,14}$/, ui = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function vl(t) {
  return new RegExp(`^${t}$`);
}
const bl = /* @__PURE__ */ vl(ui);
function Ts(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function yl(t) {
  return new RegExp(`^${Ts(t)}$`);
}
function wl(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${Ts({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, s = t.local ? `${n}|${Ts({ precision: t.precision })}` : n;
  return new RegExp(`^${ui}T(?:${s})$`);
}
const xl = /^[\s\S]{0,}$/, kl = /^-?\d+$/, cr = /^-?\d+(?:\.\d+)?$/, $l = /^(?:true|false)$/i, Ml = /^[^A-Z]*$/, Sl = /^[^a-z]*$/, Le = /* @__PURE__ */ E("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), lr = (t) => {
  const e = t.value;
  return !rc(e) && e.length !== void 0;
}, Un = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, hi = /* @__PURE__ */ E("$ZodCheckLessThan", (t, e) => {
  Le.init(t, e);
  const n = Un[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value <= e.value : s.value < e.value) || s.issues.push({
      origin: Un[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), di = /* @__PURE__ */ E("$ZodCheckGreaterThan", (t, e) => {
  Le.init(t, e);
  const n = Un[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value >= e.value : s.value > e.value) || s.issues.push({
      origin: Un[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), _l = /* @__PURE__ */ E("$ZodCheckMultipleOf", (t, e) => {
  Le.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : oc(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), zl = /* @__PURE__ */ E("$ZodCheckNumberFormat", (t, e) => {
  Le.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), s = n ? "int" : "number", [r, o] = ri[e.format];
  t._zod.check = (i) => {
    const a = i.value;
    if (n) {
      if (!Number.isInteger(a)) {
        i.issues.push({
          expected: s,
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
          origin: s,
          inclusive: !0,
          continue: !e.abort
        }) : i.issues.push({
          input: a,
          code: "too_small",
          minimum: Number.MIN_SAFE_INTEGER,
          note: "Integers must be within the safe integer range.",
          inst: t,
          origin: s,
          inclusive: !0,
          continue: !e.abort
        });
        return;
      }
    }
    a < r && i.issues.push({
      origin: "number",
      input: a,
      code: "too_small",
      minimum: r,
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
}), Ol = /* @__PURE__ */ E("$ZodCheckMaxLength", (t, e) => {
  var n;
  Le.init(t, e), (n = t._zod.def).when ?? (n.when = lr), t._zod.check = (s) => {
    const r = s.value, o = r.length;
    if ((typeof r == "string" && o > e.maximum ? nr(r) : o) <= e.maximum)
      return;
    const a = sr(r);
    s.issues.push({
      origin: a,
      code: "too_big",
      maximum: e.maximum,
      inclusive: !0,
      input: r,
      inst: t,
      continue: !e.abort
    });
  };
}), El = /* @__PURE__ */ E("$ZodCheckMinLength", (t, e) => {
  var n;
  Le.init(t, e), (n = t._zod.def).when ?? (n.when = lr), t._zod.check = (s) => {
    const r = s.value, o = r.length;
    if ((typeof r == "string" && o >= e.minimum && o < e.minimum * 2 ? nr(r) : o) >= e.minimum)
      return;
    const a = sr(r);
    s.issues.push({
      origin: a,
      code: "too_small",
      minimum: e.minimum,
      inclusive: !0,
      input: r,
      inst: t,
      continue: !e.abort
    });
  };
}), Tl = /* @__PURE__ */ E("$ZodCheckLengthEquals", (t, e) => {
  var n;
  Le.init(t, e), (n = t._zod.def).when ?? (n.when = lr), t._zod.check = (s) => {
    const r = s.value, o = r.length, i = typeof r == "string" && o >= e.length && o <= e.length * 2 ? nr(r) : o;
    if (i === e.length)
      return;
    const a = sr(r), c = i > e.length;
    s.issues.push({
      origin: a,
      ...c ? { code: "too_big", maximum: e.length } : { code: "too_small", minimum: e.length },
      inclusive: !0,
      exact: !0,
      input: s.value,
      inst: t,
      continue: !e.abort
    });
  };
}), ss = /* @__PURE__ */ E("$ZodCheckStringFormat", (t, e) => {
  var n, s;
  Le.init(t, e), e.pattern ? (n = t._zod).check ?? (n.check = (r) => {
    e.pattern.lastIndex = 0, !e.pattern.test(r.value) && r.issues.push({
      origin: "string",
      code: "invalid_format",
      format: e.format,
      input: r.value,
      ...e.pattern ? { pattern: e.pattern.toString() } : {},
      inst: t,
      continue: !e.abort
    });
  }) : (s = t._zod).check ?? (s.check = () => {
  });
}), Pl = /* @__PURE__ */ E("$ZodCheckRegex", (t, e) => {
  ss.init(t, e), t._zod.check = (n) => {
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
}), Il = /* @__PURE__ */ E("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = Ml), ss.init(t, e);
}), Al = /* @__PURE__ */ E("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = Sl), ss.init(t, e);
}), jl = /* @__PURE__ */ E("$ZodCheckIncludes", (t, e) => {
  Le.init(t, e);
  const n = Vt(e.includes), s = new RegExp(typeof e.position == "number" ? `^.{${e.position},}${n}` : n);
  e.pattern = s, t._zod.check = (r) => {
    r.value.includes(e.includes, e.position) || r.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: e.includes,
      input: r.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Rl = /* @__PURE__ */ E("$ZodCheckStartsWith", (t, e) => {
  Le.init(t, e);
  const n = new RegExp(`^${Vt(e.prefix)}.*`);
  e.pattern ?? (e.pattern = n), t._zod.check = (s) => {
    s.value.startsWith(e.prefix) || s.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: e.prefix,
      input: s.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Cl = /* @__PURE__ */ E("$ZodCheckEndsWith", (t, e) => {
  Le.init(t, e);
  const n = new RegExp(`.*${Vt(e.suffix)}$`);
  e.pattern ?? (e.pattern = n), t._zod.check = (s) => {
    s.value.endsWith(e.suffix) || s.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: e.suffix,
      input: s.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Nl = /* @__PURE__ */ E("$ZodCheckOverwrite", (t, e) => {
  Le.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class Zl {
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
    const s = e.split(`
`).filter((i) => i), r = Math.min(...s.map((i) => i.length - i.trimStart().length)), o = s.map((i) => i.slice(r)).map((i) => " ".repeat(this.indent * 2) + i);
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
const Ll = {
  major: 4,
  minor: 6,
  patch: 7
}, ge = /* @__PURE__ */ E("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = Ll;
  const s = t._zod.def.checks, r = t._zod.traits.has("$ZodCheck") ? [t, ...s ?? []] : s?.length ? [...s] : [];
  for (const o of r)
    for (const i of o._zod.onattach)
      i(t);
  if (r.length === 0)
    (n = t._zod).deferred ?? (n.deferred = []), t._zod.deferred?.push(() => {
      t._zod.run = t._zod.parse;
    });
  else {
    const o = (a, c, l) => {
      if (a.memo)
        return a;
      let u = ct(a), h;
      for (const d of c) {
        if (d._zod.def.when) {
          if (yc(a) || !d._zod.def.when(a))
            continue;
        } else if (u)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new Pt();
        if (h || p instanceof Promise)
          h = (h ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (Es(a.issues, f, t), u || (u = ct(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          Es(a.issues, f, t), u || (u = ct(a, f));
        }
      }
      return h ? h.then(() => a) : a;
    }, i = (a, c, l) => {
      if (ct(a))
        return a.aborted = !0, a;
      const u = o(c, r, l);
      if (u instanceof Promise) {
        if (l.async === !1)
          throw new Pt();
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
          throw new Pt();
        return l.then((u) => o(u, r, c));
      }
      return o(l, r, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return ii(this, "~standard", pi(this));
  },
  set "~standard"(t) {
    wt(this, "~standard", t);
  }
}), fi = (t, e) => t.issues.length ? { issues: t.issues.map((n) => yt(n, e, it())) } : { value: t.value };
async function Dl(t, e) {
  const n = { async: !0 };
  return fi(await t._zod.run({ value: e, issues: [] }, n), n);
}
function pi(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const s = t._zod.run({ value: e, issues: [] }, n);
        if (!(s instanceof Promise))
          return fi(s, n);
      } catch {
      }
      return Dl(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const ur = /* @__PURE__ */ E("$ZodString", (t, e) => {
  ge.init(t, e), t._zod.pattern = e.pattern ?? xl, t._zod.parse = (n, s) => {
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
}), pe = /* @__PURE__ */ E("$ZodStringFormat", (t, e) => {
  ss.init(t, e), ur.init(t, e);
}), Fl = /* @__PURE__ */ E("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = ol), pe.init(t, e);
}), Ul = /* @__PURE__ */ E("$ZodUUID", (t, e) => {
  if (e.version) {
    const s = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    }[e.version];
    if (s === void 0)
      throw new Error(`Invalid UUID version: "${e.version}"`);
    e.pattern ?? (e.pattern = Tr(s));
  } else
    e.pattern ?? (e.pattern = Tr());
  pe.init(t, e);
}), Gl = /* @__PURE__ */ E("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = il), pe.init(t, e);
}), mi = 1, Gn = 2;
function gi(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function Wl(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? gi(t) || Gn : Bl(t, e);
}
function Bl(t, e) {
  if (!e.normalize && e.protocol?.source === ml.source && !/^https?:\/\//i.test(t))
    return mi;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? Gn;
    }
    return new URL(t);
  } catch {
    return Gn;
  }
}
const Hl = /[\t\n\r]/g;
function Pr(t) {
  return t.replace(Hl, "");
}
function Vl(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function Jl(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const Kl = /* @__PURE__ */ E("$ZodURL", (t, e) => {
  pe.init(t, e), t._zod.check = (n) => {
    try {
      const s = n.value.trim(), r = Wl(s, e);
      if (r === mi) {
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
      if (r === Gn) {
        n.issues.push({
          code: "invalid_format",
          format: "url",
          input: n.value,
          inst: t,
          continue: !e.abort
        });
        return;
      }
      if (r === !0) {
        n.value = Pr(s);
        return;
      }
      e.hostname && !Vl(r, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !Jl(r, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? r.href : Pr(s);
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
}), ql = /* @__PURE__ */ E("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = cl()), pe.init(t, e);
}), Yl = /* @__PURE__ */ E("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? nl : sl(e.length)), pe.init(t, e);
}), Xl = /* @__PURE__ */ E("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = Yc), pe.init(t, e);
}), Ql = /* @__PURE__ */ E("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = Xc), pe.init(t, e);
}), eu = /* @__PURE__ */ E("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = Qc), pe.init(t, e);
}), tu = /* @__PURE__ */ E("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = el), pe.init(t, e);
}), nu = /* @__PURE__ */ E("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = tl), pe.init(t, e);
}), su = /* @__PURE__ */ E("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = wl(e)), pe.init(t, e);
}), ru = /* @__PURE__ */ E("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = bl), pe.init(t, e);
}), ou = /* @__PURE__ */ E("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = yl(e)), pe.init(t, e);
}), iu = /* @__PURE__ */ E("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = rl), pe.init(t, e);
}), au = /* @__PURE__ */ E("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = ll), pe.init(t, e);
}), cu = /^[0-9a-fA-F:.]+$/;
function vi(t) {
  return cu.test(t) ? gi(`http://[${t}]`) : !1;
}
const lu = /* @__PURE__ */ E("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = ul), pe.init(t, e), t._zod.check = (n) => {
    vi(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), uu = /* @__PURE__ */ E("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = hl), pe.init(t, e);
});
function hu(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, s] = e;
  if (!s)
    return !1;
  const r = Number(s);
  return `${r}` !== s || r < 0 || r > 128 ? !1 : vi(n);
}
const du = /* @__PURE__ */ E("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = dl), pe.init(t, e), t._zod.check = (n) => {
    hu(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function bi(t) {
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
const yi = /^[0-9a-zA-Z+/]*={0,2}$/, fu = /* @__PURE__ */ E("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = yi), pe.init(t, e), t._zod.check = (n) => {
    bi(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), hr = /^[A-Za-z0-9_-]*$/;
function pu(t) {
  if (!hr.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return bi(n);
}
const mu = /* @__PURE__ */ E("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = hr), pe.init(t, e), t._zod.check = (n) => {
    pu(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), gu = /* @__PURE__ */ E("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = gl), pe.init(t, e);
});
function vu(t, e = null) {
  try {
    const n = t.split(".");
    if (n.length !== 3)
      return !1;
    const [s] = n;
    if (!s)
      return !1;
    const r = JSON.parse(atob(s));
    return !("typ" in r && r?.typ !== "JWT" || !r.alg || e && (!("alg" in r) || r.alg !== e));
  } catch {
    return !1;
  }
}
const bu = /* @__PURE__ */ E("$ZodJWT", (t, e) => {
  pe.init(t, e), t._zod.check = (n) => {
    vu(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), wi = /* @__PURE__ */ E("$ZodNumber", (t, e) => {
  ge.init(t, e), t._zod.pattern = cr, t._zod.parse = (n, s) => {
    if (e.coerce)
      try {
        n.value = Number(n.value);
      } catch {
      }
    const r = n.value;
    if (typeof r == "number" && !Number.isNaN(r) && Number.isFinite(r))
      return n;
    const o = typeof r == "number" ? Number.isNaN(r) ? "NaN" : Number.isFinite(r) ? void 0 : String(r) : void 0;
    return n.issues.push({
      expected: "number",
      code: "invalid_type",
      input: r,
      inst: t,
      ...o ? { received: o } : {}
    }), n;
  };
}), yu = /* @__PURE__ */ E("$ZodNumberFormat", (t, e) => {
  zl.init(t, e), wi.init(t, e);
}), wu = /* @__PURE__ */ E("$ZodBoolean", (t, e) => {
  ge.init(t, e), t._zod.pattern = $l, t._zod.parse = (n, s) => {
    if (e.coerce)
      try {
        n.value = !!n.value;
      } catch {
      }
    const r = n.value;
    return typeof r == "boolean" || n.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input: r,
      inst: t
    }), n;
  };
}), xu = /* @__PURE__ */ E("$ZodUnknown", (t, e) => {
  ge.init(t, e), t._zod.parse = (n) => n;
}), ku = /* @__PURE__ */ E("$ZodNever", (t, e) => {
  ge.init(t, e), t._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function $u(t, e) {
  const n = _r(t._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((o) => o[0])), r = t._zod.parse;
  t._zod.parse = (o, i) => {
    const a = e(o.value);
    if (a > s && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of _r(t._zod.def.checks))
        if (a > c && l._zod.def.when(o)) {
          const u = o.issues.length;
          return l._zod.check(o), o.issues[u].continue = !1, Es(o.issues, u, t), o;
        }
    }
    return r(o, i);
  };
}
const Mu = (t) => Array.isArray(t) ? t.length : -1;
function Ir(t, e, n) {
  t.issues.length && e.issues.push(...Ut(n, t.issues)), e.value[n] = t.value;
}
const Su = /* @__PURE__ */ E("$ZodArray", (t, e) => {
  ge.init(t, e);
  const n = Ye.memoizer;
  n?.attach(t), t._zod.parse = (s, r) => {
    const o = s.value;
    if (!Array.isArray(o))
      return s.issues.push({
        expected: "array",
        code: "invalid_type",
        input: o,
        inst: t
      }), s;
    s.value = n ? n.alloc(t, s, Array(o.length), r) : Array(o.length);
    const i = [], a = r?.abortEarly;
    for (let c = 0; c < o.length; c++) {
      const l = o[c], u = e.element._zod.run({
        value: l,
        issues: []
      }, r);
      if (u instanceof Promise)
        i.push(u.then((h) => Ir(h, s, c)));
      else if (Ir(u, s, c), a && u.issues.length !== 0 && ct(u))
        break;
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  }, $u(t, Mu);
});
function Wn(t, e, n, s, r, o) {
  const i = n in s, a = o === "optional";
  if (!(!i && a && r === "optional")) {
    if (t.issues.length) {
      if (r !== void 0 && a && !i)
        return;
      e.issues.push(...Ut(n, t.issues));
    }
    if (!i && r === void 0) {
      t.issues.length || e.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: void 0,
        path: [n]
      });
      return;
    }
    t.value === void 0 ? (i || r === "defaulted" && !a) && (e.value[n] = void 0) : e.value[n] = t.value;
  }
}
const _u = [];
function xi(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), s = n.length ? n : _u, r = s.length ? [...e, ...s] : e;
  for (const i of r)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const o = hc(t.shape);
  return {
    ...t,
    allKeys: r,
    symbolKeys: s,
    // string-only: handleCatchall matches it against `for...in`, which never yields a symbol
    keySet: new Set(e),
    numKeys: e.length,
    optionalKeys: new Set(o)
  };
}
function ki(t, e, n, s, r, o, i) {
  const a = [], c = r.keySet, l = r.catchall._zod, u = l.def.type, h = l.optin, d = l.optout;
  let f = 0;
  for (const p in e) {
    if (i && n.issues.length !== f) {
      if (ct(n, f))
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
    const m = l.run({ value: e[p], issues: [] }, s);
    m instanceof Promise ? t.push(m.then((y) => Wn(y, n, p, e, h, d))) : Wn(m, n, p, e, h, d);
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
const zu = /* @__PURE__ */ E("$ZodObject", (t, e) => {
  ge.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), s = n?.get ? n.get.raw : e.shape ?? {};
  if (s) {
    const l = () => {
      const u = { ...s };
      return Object.defineProperty(e, "shape", { value: u }), l.raw = u, u;
    };
    l.raw = s, Object.defineProperty(e, "shape", { get: l });
  }
  const r = er(() => xi(e));
  ae(t, "propValues", (l) => {
    const u = l.def.shape, h = {};
    for (const d in u) {
      const f = u[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(h, d) || Mt(h, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          h[d].add(p);
        f.optin !== void 0 && h[d].add(void 0);
      }
    }
    return h;
  });
  const o = Fn, i = e.catchall;
  let a;
  const c = Ye.memoizer;
  c?.attach(t), t._zod.parse = (l, u) => {
    a ?? (a = r.value);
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
    for (const y of a.allKeys) {
      if (p && l.issues.length !== m) {
        if (ct(l, m))
          break;
        m = l.issues.length;
      }
      if (y === "__proto__")
        continue;
      const g = f[y], w = g._zod.optin, $ = g._zod.optout, b = g._zod.run({ value: h[y], issues: [] }, u);
      b instanceof Promise ? d.push(b.then((x) => Wn(x, l, y, h, w, $))) : Wn(b, l, y, h, w, $);
    }
    return i ? ki(d, h, l, u, r.value, t, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), Ou = /* @__PURE__ */ E("$ZodObjectJIT", (t, e) => {
  zu.init(t, e);
  const n = t._zod.parse, s = er(() => xi(e)), r = Ye.memoizer, o = (f) => {
    const p = s.value, m = p.symbolKeys, y = new Zl(["payload", "ctx"], { shape: f, inst: t, memo: r, syms: m }), g = (x) => `shape[${x}]._zod.run({ value: input[${x}], issues: [] }, ctx)`, w = (x, k) => `
          let ${x}_ab = false;
          for (let i = 0; i < ${x}.issues.length; i++) {
            const iss = ${x}.issues[i];
            iss.path = iss.path ? [${k}, ...iss.path] : [${k}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${x}_ab = true;
          }
          if (${x}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    y.write("const input = payload.value;");
    const $ = /* @__PURE__ */ Object.create(null);
    let b = 0;
    for (const x of p.allKeys)
      $[x] = `key_${b++}`;
    y.write(r ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const x of p.allKeys) {
      if (x === "__proto__")
        continue;
      const k = $[x], z = typeof x == "symbol" ? `syms[${m.indexOf(x)}]` : ac(x), S = `${z} in input`, R = f[x], Z = R?._zod?.optin, W = Z !== void 0, te = R?._zod?.optout === "optional";
      if (y.write(`const ${k} = ${g(z)};`), W && te) {
        const V = Z === "optional" ? `${k}_present` : `${k}.value !== undefined || ${k}_present`;
        y.write(`
        const ${k}_present = ${S};
        if (!${k}.issues.length || ${k}_present) {
          if (${k}.issues.length) {${w(k, z)}
          }

          if (${V}) {
            newResult[${z}] = ${k}.value;
          }
        }

      `);
      } else W ? (y.write(`
        if (${k}.issues.length) {${w(k, z)}
        }
      `), Z === "defaulted" ? y.write(`newResult[${z}] = ${k}.value;`) : y.write(`
        if (${k}.value !== undefined || ${S}) {
          newResult[${z}] = ${k}.value;
        }
      `)) : y.write(`
        const ${k}_present = ${S};
        if (${k}.issues.length) {${w(k, z)}
        }
        if (!${k}_present && !${k}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${z}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${k}_present) {
          newResult[${z}] = ${k}.value;
        }

      `);
    }
    return y.write("payload.value = newResult;"), y.write("return payload;"), y.compile();
  };
  let i;
  const a = Fn, c = !Ye.jitless, u = c && lc.value, h = e.catchall;
  let d;
  t._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const m = f.value;
    return a(m) ? c && u && p?.async === !1 && p.jitless !== !0 ? (i || (i = o(e.shape)), f = i(f, p), h ? ki([], m, f, p, d, t, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: t
    }), f);
  };
});
function Ar(t, e, n, s) {
  for (const o of t)
    if (o.issues.length === 0)
      return e.value = o.value, e;
  const r = t.filter((o) => !ct(o));
  return r.length === 1 ? (e.value = r[0].value, r[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((o) => o.issues.map((i) => yt(i, s, it())))
  }), e);
}
const Eu = /* @__PURE__ */ E("$ZodUnion", (t, e) => {
  ge.init(t, e), ae(t, "optin", (s) => s.def.options.some((r) => r._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((r) => r._zod.optin !== void 0) ? "optional" : void 0), ae(t, "optout", (s) => s.def.options.some((r) => r._zod.optout === "optional") ? "optional" : void 0), ae(t, "values", (s) => {
    if (s.def.options.every((r) => r._zod.values))
      return new Set(s.def.options.flatMap((r) => Array.from(r._zod.values)));
  }), ae(t, "pattern", (s) => {
    if (s.def.options.every((r) => r._zod.pattern)) {
      const r = s.def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${r.map((o) => tr(o.source)).join("|")})$`);
    }
  });
  const n = e.options.length === 1 ? e.options[0]._zod.run : null;
  t._zod.parse = (s, r) => {
    if (n)
      return n(s, r);
    let o = !1;
    const i = [];
    for (const a of e.options) {
      const c = a._zod.run({
        value: s.value,
        issues: []
      }, r);
      if (c instanceof Promise)
        i.push(c), o = !0;
      else {
        if (c.issues.length === 0)
          return c;
        i.push(c);
      }
    }
    return o ? Promise.all(i).then((a) => Ar(a, s, t, r)) : Ar(i, s, t, r);
  };
}), Tu = /* @__PURE__ */ E("$ZodIntersection", (t, e) => {
  ge.init(t, e), t._zod.parse = (n, s) => {
    const r = n.value, o = e.left._zod.run({ value: r, issues: [] }, s), i = e.right._zod.run({ value: r, issues: [] }, s);
    return o instanceof Promise || i instanceof Promise ? Promise.all([o, i]).then(([c, l]) => jr(n, c, l)) : jr(n, o, i);
  };
});
function Ps(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (Ht(t) && Ht(e)) {
    const n = Object.keys(e), s = Object.keys(t).filter((o) => n.indexOf(o) !== -1), r = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(r, "__proto__") && delete r.__proto__;
    for (const o of s) {
      if (o === "__proto__")
        continue;
      const i = Ps(t[o], e[o]);
      if (!i.valid)
        return {
          valid: !1,
          mergeErrorPath: [o, ...i.mergeErrorPath]
        };
      r[o] = i.data;
    }
    return { valid: !0, data: r };
  }
  if (Array.isArray(t) && Array.isArray(e)) {
    if (t.length !== e.length)
      return { valid: !1, mergeErrorPath: [] };
    const n = [];
    for (let s = 0; s < t.length; s++) {
      const r = t[s], o = e[s], i = Ps(r, o);
      if (!i.valid)
        return {
          valid: !1,
          mergeErrorPath: [s, ...i.mergeErrorPath]
        };
      n.push(i.data);
    }
    return { valid: !0, data: n };
  }
  return { valid: !1, mergeErrorPath: [] };
}
function jr(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  let r;
  const o = /* @__PURE__ */ new Map(), i = (l, u) => {
    let h;
    if (l.code === "unrecognized_keys" && !l.path?.length)
      r ?? (r = l), h = l.keys;
    else if (l.code === "invalid_key" && l.origin === "record" && l.path?.length === 1) {
      const d = String(l.path[0]);
      o.has(d) || o.set(d, l), h = [d];
    } else
      return !1;
    for (const d of h)
      s.has(d) || s.set(d, {}), s.get(d)[u] = !0;
    return !0;
  };
  for (const l of e.issues)
    i(l, "l") || t.issues.push(l);
  for (const l of n.issues)
    i(l, "r") || t.issues.push(l);
  const a = [...s].filter(([, l]) => l.l && l.r).map(([l]) => l);
  if (a.length) {
    const l = r ? a.filter((u) => r.keys.includes(u)) : [];
    l.length && t.issues.push({ ...r, keys: l });
    for (const u of a)
      !l.includes(u) && o.has(u) && t.issues.push(o.get(u));
  }
  const c = Ps(e.value, n.value);
  if (!c.valid) {
    if (ct(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const Pu = /* @__PURE__ */ E("$ZodRecord", (t, e) => {
  ge.init(t, e);
  const n = Ye.memoizer;
  n?.attach(t), t._zod.parse = (s, r) => {
    const o = s.value;
    if (!Ht(o))
      return s.issues.push({
        expected: "record",
        code: "invalid_type",
        input: o,
        inst: t
      }), s;
    const i = [], a = e.keyType._zod.values;
    if (a && !e.partial) {
      s.value = n ? n.alloc(t, s, {}, r) : {};
      const c = /* @__PURE__ */ new Set();
      for (const u of a)
        if (typeof u == "string" || typeof u == "number" || typeof u == "symbol") {
          if (c.add(typeof u == "number" ? u.toString() : u), u === "__proto__")
            continue;
          const h = e.keyType._zod.run({ value: u, issues: [] }, r);
          if (h instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          if (h.issues.length) {
            s.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: h.issues.map((p) => yt(p, r, it())),
              input: u,
              path: [u],
              inst: t
            });
            continue;
          }
          const d = h.value;
          if (d === "__proto__")
            continue;
          const f = e.valueType._zod.run({ value: o[u], issues: [] }, r);
          f instanceof Promise ? i.push(f.then((p) => {
            p.issues.length && s.issues.push(...Ut(u, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(...Ut(u, f.issues)), s.value[d] = f.value);
        }
      let l;
      for (const u in o)
        if (!c.has(u))
          if (e.mode === "loose") {
            if (u === "__proto__")
              continue;
            s.value[u] = o[u];
          } else
            l = l ?? [], l.push(u);
      l && l.length > 0 && s.issues.push({
        code: "unrecognized_keys",
        input: o,
        inst: t,
        keys: l,
        continue: !0
      });
    } else {
      s.value = n ? n.alloc(t, s, {}, r) : {};
      let c;
      for (const l of Reflect.ownKeys(o)) {
        if (l === "__proto__" || !Object.prototype.propertyIsEnumerable.call(o, l))
          continue;
        let u = e.keyType._zod.run({ value: l, issues: [] }, r);
        if (u instanceof Promise)
          throw new Error("Async schemas not supported in object keys currently");
        if (typeof l == "string" && cr.test(l) && u.issues.length) {
          const p = e.keyType._zod.run({ value: Number(l), issues: [] }, r);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (u = p);
        }
        if (u.issues.length) {
          e.mode === "loose" ? s.value[l] = o[l] : a ? (c = c ?? [], c.push(l)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: u.issues.map((p) => yt(p, r, it())),
            input: l,
            path: [l],
            inst: t
          });
          continue;
        }
        const d = u.value;
        if (d === "__proto__")
          continue;
        const f = e.valueType._zod.run({ value: o[l], issues: [] }, r);
        f instanceof Promise ? i.push(f.then((p) => {
          p.issues.length && s.issues.push(...Ut(l, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(...Ut(l, f.issues)), s.value[d] = f.value);
      }
      c && c.length > 0 && s.issues.push({
        code: "unrecognized_keys",
        input: o,
        inst: t,
        keys: c,
        continue: !0
      });
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  };
}), Iu = /* @__PURE__ */ E("$ZodEnum", (t, e) => {
  ge.init(t, e);
  const n = zs(e.entries), s = new Set(n);
  t._zod.values = s, ae(t, "pattern", (r) => {
    const o = zs(r.def.entries).filter((i) => uc.has(typeof i));
    return new RegExp(o.length ? `^(${o.map((i) => Vt(i.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (r, o) => {
    const i = r.value;
    return s.has(i) || r.issues.push({
      code: "invalid_value",
      values: n,
      input: i,
      inst: t
    }), r;
  };
}), Au = /* @__PURE__ */ E("$ZodLiteral", (t, e) => {
  ge.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, ae(t, "pattern", (s) => {
    const r = s.def.values;
    return new RegExp(r.length ? `^(${r.map((o) => typeof o == "string" ? Vt(o) : o ? Vt(o.toString()) : String(o)).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (s, r) => {
    const o = s.value;
    return n.has(o) || s.issues.push({
      code: "invalid_value",
      values: e.values,
      input: o,
      inst: t
    }), s;
  };
}), ju = /* @__PURE__ */ E("$ZodTransform", (t, e) => {
  ge.init(t, e), t._zod.optin = "optional", Ye.memoizer?.guard(t), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new ci(t.constructor.name);
    const r = e.transform(n.value, n);
    if (s.async)
      return (r instanceof Promise ? r : Promise.resolve(r)).then((i) => (n.value = i, n));
    if (r instanceof Promise)
      throw new Pt();
    return n.value = r, n;
  };
});
function Rr(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const $i = /* @__PURE__ */ E("$ZodOptional", (t, e) => {
  ge.init(t, e), ae(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", ae(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), ae(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${tr(s.source)})?$`) : void 0;
  }), t._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const r = e.innerType._zod.run({ value: n.value, issues: [] }, s);
      return r instanceof Promise ? r.then((o) => Rr(n, o)) : Rr(n, r);
    }
    return e.innerType._zod.run(n, s);
  };
}), Ru = /* @__PURE__ */ E("$ZodExactOptional", (t, e) => {
  $i.init(t, e), ae(t, "values", (n) => n.def.innerType._zod.values), ae(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, s) => e.innerType._zod.run(n, s);
}), Cu = /* @__PURE__ */ E("$ZodNullable", (t, e) => {
  ge.init(t, e), ae(t, "optin", (n) => n.def.innerType._zod.optin), ae(t, "optout", (n) => n.def.innerType._zod.optout), ae(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${tr(s.source)}|null)$`) : void 0;
  }), ae(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, s) => n.value === null ? n : e.innerType._zod.run(n, s);
}), Nu = /* @__PURE__ */ E("$ZodDefault", (t, e) => {
  ge.init(t, e), t._zod.optin = "defaulted", ae(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const r = e.innerType._zod.run(n, s);
    return r instanceof Promise ? r.then((o) => Cr(o, e)) : Cr(r, e);
  };
});
function Cr(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const Zu = /* @__PURE__ */ E("$ZodPrefault", (t, e) => {
  ge.init(t, e), t._zod.optin = "defaulted", ae(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, s));
}), Lu = /* @__PURE__ */ E("$ZodNonOptional", (t, e) => {
  ge.init(t, e), ae(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((r) => r !== void 0)) : void 0;
  }), t._zod.parse = (n, s) => {
    const r = e.innerType._zod.run(n, s);
    return r instanceof Promise ? r.then((o) => Nr(o, t)) : Nr(r, t);
  };
});
function Nr(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function Zr(t, e, n, s) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((r) => yt(r, s, it()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const Du = /* @__PURE__ */ E("$ZodCatch", (t, e) => {
  ge.init(t, e), ae(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), ae(t, "optout", (n) => n.def.innerType._zod.optout), ae(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const r = e.innerType._zod.run({ value: n.value, issues: [] }, s);
    return r instanceof Promise ? r.then((o) => Zr(n, o, e, s)) : Zr(n, r, e, s);
  };
}), Fu = /* @__PURE__ */ E("$ZodPipe", (t, e) => {
  ge.init(t, e), ae(t, "values", (n) => n.def.in._zod.values), ae(t, "optin", (n) => n.def.in._zod.optin), ae(t, "optout", (n) => n.def.out._zod.optout), ae(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const o = e.out._zod.run(n, s);
      return o instanceof Promise ? o.then((i) => kn(i, e.in, s)) : kn(o, e.in, s);
    }
    const r = e.in._zod.run(n, s);
    return r instanceof Promise ? r.then((o) => kn(o, e.out, s)) : kn(r, e.out, s);
  };
});
function kn(t, e, n) {
  return t.issues.some((s) => s.code !== "unrecognized_keys") ? (t.aborted = !0, t) : e._zod.run({ value: t.value, issues: t.issues }, n);
}
const Uu = /* @__PURE__ */ E("$ZodReadonly", (t, e) => {
  ge.init(t, e), ae(t, "propValues", (n) => n.def.innerType._zod.propValues), ae(t, "values", (n) => n.def.innerType._zod.values), ae(t, "optin", (n) => n.def.innerType?._zod?.optin), ae(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const r = e.innerType._zod.run(n, s);
    return r instanceof Promise ? r.then(Lr) : Lr(r);
  };
});
function Lr(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const Gu = /* @__PURE__ */ E("$ZodCustom", (t, e) => {
  Le.init(t, e), ge.init(t, e), t._zod.parse = (n, s) => n, t._zod.check = (n) => {
    const s = n.value, r = e.fn(s);
    if (r instanceof Promise)
      return r.then((o) => Dr(o, n, s, t));
    Dr(r, n, s, t);
  };
});
function Dr(t, e, n, s) {
  if (!t) {
    const r = {
      code: "custom",
      input: n,
      inst: s,
      // incorporates params.error into issue reporting
      path: [...s._zod.def.path ?? []],
      // incorporates params.error into issue reporting
      continue: !s._zod.def.abort
      // params: inst._zod.def.params,
    };
    s._zod.def.params && (r.params = s._zod.def.params), e.issues.push(gn(r));
  }
}
class Wu extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const Is = "~memo", Fr = [];
function Mi(t) {
  return t !== null && typeof t == "object";
}
function ps(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const Si = /* @__PURE__ */ new WeakMap(), on = 0, Cn = 1, ln = 2;
function Nn(t, e, n) {
  const s = Si.get(t);
  if (s !== void 0)
    return s ? ln : on;
  if (e.has(t))
    return ln;
  e.add(t);
  let r = on;
  const o = (u) => {
    if (r !== ln && u?._zod) {
      const h = Nn(u, e);
      h > r && (r = h);
    }
  }, i = (u, h) => {
    let d = on;
    for (const f of Reflect.ownKeys(u)) {
      const p = Object.getOwnPropertyDescriptor(u, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? Cn : p.value?._zod ? Nn(p.value, e) : on;
      m > d && (d = m);
    }
    return d;
  }, a = (u) => {
    u > r && (r = u);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const u = Xo(c);
      a(u ? i(u) : Cn), o(c.catchall);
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
      a(u ? Nn(u, e) : Cn);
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
  return e.delete(t), Bu(t, r);
}
function Bu(t, e) {
  return e !== Cn && Si.set(t, e === ln), e;
}
function Hu(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let $n;
const Mn = [], Vu = {
  alloc(t, e, n) {
    const s = $n;
    if (!s)
      return n;
    $n = void 0;
    const r = { value: n, issues: null };
    return s.set(e.value, r), Mn.push(r), n;
  },
  guard(t) {
    var e;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const n = t._zod.parse, s = (r, o) => {
        if (o.direction !== "backward" && Ku(o, r.value))
          throw new Wu();
        return n(r, o);
      };
      t._zod.parse = s, t._zod.run === n && (t._zod.run = s);
    });
  },
  attach(t) {
    var e;
    let n, s = !1, r, o;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const i = t._zod.parse, a = (c, l) => {
        if (n === void 0) {
          const g = Nn(t, /* @__PURE__ */ new Set());
          if (g === on)
            return t._zod.parse = i, t._zod.run === a && (t._zod.run = i), i(c, l);
          g === ln || s ? n = !0 : s = !0;
        }
        const u = c.value;
        if (!Mi(u))
          return i(c, l);
        let h = l[Is];
        h || (h = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[Is] = h);
        let d;
        r === l ? d = o : (d = Hu(h, t), r = l, o = d);
        const f = d.get(u);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...ps(f.issues)) : (c.memo = !0, h.backEdges ?? (h.backEdges = /* @__PURE__ */ new WeakSet()), h.backEdges.add(f.value)), c;
        $n = d;
        const p = Mn.length, m = i(c, l);
        $n = void 0;
        const y = Mn.length > p ? Mn.pop() : void 0;
        return m instanceof Promise ? m.then((g) => (y && (y.issues = g.issues.length ? ps(g.issues) : Fr), g)) : (y && (y.issues = m.issues.length ? ps(m.issues) : Fr), m);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function Ju() {
  return Vu;
}
function Ku(t, e) {
  const n = t[Is]?.backEdges;
  return n !== void 0 && Mi(e) && n.has(e);
}
const qu = () => {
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
  }, s = {
    // Compatibility: "nan" -> "NaN" for display
    nan: "NaN"
    // All other type names omitted - they fall back to raw values via ?? operator
  };
  function r(o, i) {
    return o === "number" && typeof i == "number" && !Number.isFinite(i) ? String(i) : s[o] ?? o;
  }
  return (o) => {
    switch (o.code) {
      case "invalid_type": {
        const i = r(o.expected), a = xc(o.input), c = r(a, o.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return o.values.length === 1 ? `Invalid input: expected ${si(o.values[0])}` : `Invalid option: expected one of ${Mr(o.values, "|")}`;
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
        return `Unrecognized key${o.keys.length > 1 ? "s" : ""}: ${Mr(o.keys, ", ")}`;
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
function Yu() {
  return {
    localeError: qu()
  };
}
var Ur;
class Xu {
  constructor() {
    this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map();
  }
  add(e, ...n) {
    const s = n[0];
    return this._map.set(e, s), s && typeof s == "object" && "id" in s && this._idmap.set(s.id, e), this;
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
      const s = { ...this.get(n) ?? {} };
      delete s.id;
      const r = { ...s, ...this._map.get(e) };
      return Object.keys(r).length ? r : void 0;
    }
    return this._map.get(e);
  }
  has(e) {
    return this._map.has(e);
  }
}
function Qu() {
  return new Xu();
}
(Ur = globalThis).__zod_globalRegistry ?? (Ur.__zod_globalRegistry = Qu());
const an = globalThis.__zod_globalRegistry;
function _i(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function eh(t, e) {
  return new t(_i({ type: "string", ...K(e) }));
}
// @__NO_SIDE_EFFECTS__
function th(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function nh(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function sh(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function rh(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function oh(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ih(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ah(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ch(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function lh(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function uh(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function hh(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function dh(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function fh(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ph(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function mh(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function gh(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function vh(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function bh(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function yh(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function wh(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function xh(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function kh(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function $h(t, e) {
  return new t({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Mh(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Sh(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function _h(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function zh(t, e) {
  return new t(_i({ type: "number", checks: [], ...K(e) }));
}
// @__NO_SIDE_EFFECTS__
function Oh(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Eh(t, e) {
  return new t({
    type: "boolean",
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Th(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function Ph(t, e) {
  return new t({
    type: "never",
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Gr(t, e) {
  return new hi({
    check: "less_than",
    ...K(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function ms(t, e) {
  return new hi({
    check: "less_than",
    ...K(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Wr(t, e) {
  return new di({
    check: "greater_than",
    ...K(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function gs(t, e) {
  return new di({
    check: "greater_than",
    ...K(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Br(t, e) {
  return new _l({
    check: "multiple_of",
    ...K(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function zi(t, e) {
  return new Ol({
    check: "max_length",
    ...K(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Bn(t, e) {
  return new El({
    check: "min_length",
    ...K(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Oi(t, e) {
  return new Tl({
    check: "length_equals",
    ...K(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ih(t, e) {
  return new Pl({
    check: "string_format",
    format: "regex",
    ...K(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ah(t) {
  return new Il({
    check: "string_format",
    format: "lowercase",
    ...K(t)
  });
}
// @__NO_SIDE_EFFECTS__
function jh(t) {
  return new Al({
    check: "string_format",
    format: "uppercase",
    ...K(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Rh(t, e) {
  return new jl({
    check: "string_format",
    format: "includes",
    ...K(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ch(t, e) {
  return new Rl({
    check: "string_format",
    format: "starts_with",
    ...K(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Nh(t, e) {
  return new Cl({
    check: "string_format",
    format: "ends_with",
    ...K(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Qt(t) {
  return new Nl({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function Zh(t) {
  return /* @__PURE__ */ Qt((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function Lh() {
  return /* @__PURE__ */ Qt((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function Dh() {
  return /* @__PURE__ */ Qt((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Fh() {
  return /* @__PURE__ */ Qt((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Uh() {
  return /* @__PURE__ */ Qt((t) => cc(t));
}
// @__NO_SIDE_EFFECTS__
function Gh(t, e, n) {
  return new t({
    type: "array",
    element: e,
    // get element() {
    //   return element;
    // },
    ...K(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Wh(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...K(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Bh(t, e) {
  const n = /* @__PURE__ */ Hh((s) => (s.addIssue = (r) => {
    if (typeof r == "string")
      s.issues.push(gn(r, s.value, n._zod.def));
    else {
      const o = r;
      o.fatal && (o.continue = !1), o.code ?? (o.code = "custom"), "input" in o || (o.input = s.value), o.inst ?? (o.inst = n), o.continue ?? (o.continue = !n._zod.def.abort), s.issues.push(gn(o));
    }
  }, t(s.value, s)), e);
  return n;
}
// @__NO_SIDE_EFFECTS__
function Hh(t, e) {
  const n = new Le({
    check: "custom",
    ...K(e)
  });
  return n._zod.check = t, n;
}
function un(t, ...e) {
  for (const n of e)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && Mt(t, s, n[s]);
  return t;
}
function Ei(t) {
  let e = t?.target ?? "draft-2020-12";
  return e === "draft-4" && (e = "draft-04"), e === "draft-7" && (e = "draft-07"), {
    processors: t.processors ?? {},
    metadataRegistry: t?.metadata ?? an,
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
function xt(t, e, n, s, r) {
  const o = typeof e.unrepresentable == "function" ? e.unrepresentable({ zodSchema: t, path: s.path, message: r }) : e.unrepresentable;
  if (o === "any")
    return !1;
  if (o === void 0 || o === "throw")
    throw new Error(r);
  return Object.assign(n, o), !0;
}
function _e(t, e, n = { path: [], schemaPath: [] }) {
  var s;
  const r = t._zod.def, o = e.seen.get(t);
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
      const d = i.schema, f = e.processors[r.type];
      if (!f)
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${r.type}`);
      f(t, e, d, u);
    }
    const h = t._zod.parent;
    h && (i.ref || (i.ref = h), _e(h, e, u), e.seen.get(h).isParent = !0);
  }
  const c = e.metadataRegistry.get(t);
  return c && un(i.schema, c), e.io === "input" && Ne(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((s = i.schema).default ?? (s.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function Hr(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function Ti(t, e) {
  const n = t.seen.get(e);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  if (t.external && t.sharedDefsExtractedFor === t.external)
    return;
  const s = /* @__PURE__ */ new Map();
  for (const i of t.seen.entries()) {
    const a = t.metadataRegistry.get(i[0])?.id;
    if (a) {
      const c = s.get(a);
      if (c && c !== i[0])
        throw new Error(`Duplicate schema id "${a}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      s.set(a, i[0]);
    }
  }
  const r = (i) => {
    const a = t.target === "draft-2020-12" ? "$defs" : "definitions";
    if (t.external) {
      const h = t.external.registry.get(i[0])?.id, d = t.external.uri ?? ((p) => p);
      if (h)
        return { ref: d(h) };
      const f = i[1].defId ?? i[1].schema.id ?? `schema${t.counter++}`;
      return i[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${Hr(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const u = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: u, ref: l + Hr(u) };
  }, o = (i) => {
    if (i[1].schema.$ref)
      return;
    const a = i[1], { ref: c, defId: l } = r(i);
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
function Pi(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const s of e) {
    if (!s || typeof s != "object")
      return;
    Pi(s);
    const r = Object.keys(s);
    if (r.length !== 1 || r[0] !== "type")
      return;
    const o = s.type;
    for (const i of Array.isArray(o) ? o : [o]) {
      if (typeof i != "string")
        return;
      n.includes(i) || n.push(i);
    }
  }
  delete t.anyOf, t.type = n.length === 1 ? n[0] : n;
}
const Ii = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Vr = ["oneOf", "anyOf"];
function Jr(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function As(t) {
  const e = [];
  for (const o of t) {
    if (typeof o != "object" || o.type !== "object")
      return null;
    for (const i in o)
      if (!Ii.has(i))
        return null;
    e.push(o);
  }
  const n = {}, s = /* @__PURE__ */ new Set();
  for (const o of e) {
    for (const i in o.properties) {
      if (Object.prototype.hasOwnProperty.call(n, i))
        continue;
      const a = [];
      for (const l of e) {
        const u = l.properties?.[i] ?? Jr(l);
        u != null && (a.some((h) => JSON.stringify(h) === JSON.stringify(u)) || a.push(u));
      }
      const c = a.length === 1 ? a[0] : As(a) ?? { allOf: a };
      Mt(n, i, c);
    }
    for (const i of o.required ?? [])
      s.add(i);
  }
  const r = { type: "object", properties: n };
  if (s.size && (r.required = [...s]), e.every((o) => o.additionalProperties === !1))
    r.additionalProperties = !1;
  else {
    const o = [];
    for (const i of e) {
      const a = Jr(i);
      a && !o.some((c) => JSON.stringify(c) === JSON.stringify(a)) && o.push(a);
    }
    o.length === 1 ? r.additionalProperties = o[0] : o.length > 1 && (r.additionalProperties = { allOf: o });
  }
  return r;
}
function Vh(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const r of Ii)
    if (r in t)
      return;
  const n = e.filter((r) => Vr.some((o) => Array.isArray(r[o])));
  let s = null;
  if (!n.length)
    s = As(e);
  else {
    const r = n[0], o = Vr.find((c) => Array.isArray(r[c]));
    if (Object.keys(r).length !== 1)
      return;
    const i = e.filter((c) => c !== r), a = r[o].map((c) => As([...i, c]));
    if (a.some((c) => !c))
      return;
    s = { [o]: a };
  }
  s && (delete t.allOf, un(t, s));
}
function Ai(t, e) {
  const n = t.seen.get(e);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const s = (a) => {
    const c = t.seen.get(a);
    if (c.ref === null)
      return;
    const l = c.def ?? c.schema, u = { ...l }, h = c.ref;
    if (c.ref = null, h) {
      s(h);
      const f = t.seen.get(h), p = f.schema;
      if (p.$ref && (t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(p)) : un(l, p), un(l, u), a._zod.parent === h)
        for (const y in l)
          y === "$ref" || y === "allOf" || y in u || delete l[y];
      if (p.$ref && f.def)
        for (const y in l)
          y === "$ref" || y === "allOf" || y in f.def && JSON.stringify(l[y]) === JSON.stringify(f.def[y]) && delete l[y];
    }
    const d = a._zod.parent;
    if (d && d !== h) {
      s(d);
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
      s(a[0]);
    if (t.target !== "openapi-3.0")
      for (const a of t.seen.entries())
        Pi(a[1].def ?? a[1].schema);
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
          Vh(l);
    }
  }
  const r = {};
  if (t.target === "draft-2020-12" ? r.$schema = "https://json-schema.org/draft/2020-12/schema" : t.target === "draft-07" ? r.$schema = "http://json-schema.org/draft-07/schema#" : t.target === "draft-04" ? r.$schema = "http://json-schema.org/draft-04/schema#" : t.target, t.external?.uri) {
    const a = t.external.registry.get(e)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    r.$id = t.external.uri(a);
  }
  un(r, n.defId ? n.schema : n.def ?? n.schema);
  const o = t.metadataRegistry.get(e)?.id;
  o !== void 0 && r.id === o && delete r.id;
  const i = t.external?.defs ?? {};
  if (!t.external || t.sharedEmitDoneFor !== t.external)
    for (const a of t.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, Mt(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? r.$defs = i : r.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(r));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: Hn(e, "input", t.processors),
          output: Hn(e, "output", t.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function Ne(t, e) {
  const n = e ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(t))
    return !1;
  n.seen.add(t);
  const s = t._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return Ne(s.element, n);
  if (s.type === "set")
    return Ne(s.valueType, n);
  if (s.type === "lazy")
    return Ne(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return Ne(s.innerType, n);
  if (s.type === "intersection")
    return Ne(s.left, n) || Ne(s.right, n);
  if (s.type === "record" || s.type === "map")
    return Ne(s.keyType, n) || Ne(s.valueType, n);
  if (s.type === "pipe")
    return t._zod.traits.has("$ZodCodec") ? !0 : Ne(s.in, n) || Ne(s.out, n);
  if (s.type === "object") {
    for (const r in s.shape)
      if (Ne(s.shape[r], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const r of s.options)
      if (Ne(r, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const r of s.items)
      if (Ne(r, n))
        return !0;
    return !!(s.rest && Ne(s.rest, n));
  }
  return !1;
}
const Jh = (t, e = {}) => (n) => {
  const s = Ei({ ...n, processors: e });
  return _e(t, s), Ti(s, t), Ai(s, t);
}, Hn = (t, e, n = {}) => (s) => {
  const { libraryOptions: r, target: o } = s ?? {}, i = Ei({ ...r ?? {}, target: o, io: e, processors: n });
  return _e(t, i), Ti(i, t), Ai(i, t);
}, Jt = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, Kt = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, Kr = (t, e) => {
  Jt(t, "minimum", e), Kt(t, "maximum", e);
}, ji = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, Ri = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, Ci = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, Ni = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, qr = (t, e) => Jt(t, "minimum", e.minimum), Yr = (t, e) => Kt(t, "maximum", e.maximum), Xr = (t) => (e, n) => {
  Ni(e, n.format);
  const [s, r] = t[n.format];
  Jt(e, "minimum", s), Kt(e, "maximum", r);
}, Kh = {
  greater_than: (t, e) => Jt(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => Kt(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => ji(t, e.value),
  number_format: Xr(ri),
  bigint_format: Xr(dc),
  min_length: qr,
  max_length: Yr,
  length_equals: (t, e) => Kr(t, e.length),
  min_size: qr,
  max_size: Yr,
  size_equals: (t, e) => Kr(t, e.size),
  string_format: (t, e) => {
    Ni(t, e.format), e.pattern && Ri(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => Ci(t, e.mime)
};
function qe(t) {
  const e = {}, n = t._zod.def, s = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const o of s)
    Kh[o._zod.def.check]?.(e, o._zod.def);
  const r = t._zod.bag;
  r.minimum !== void 0 && Jt(e, "minimum", r.minimum), r.exclusiveMinimum !== void 0 && Jt(e, "exclusiveMinimum", r.exclusiveMinimum), r.maximum !== void 0 && Kt(e, "maximum", r.maximum), r.exclusiveMaximum !== void 0 && Kt(e, "exclusiveMaximum", r.exclusiveMaximum), r.multipleOf !== void 0 && ji(e, r.multipleOf), r.format !== void 0 && (e.format ?? (e.format = r.format), r.format.includes("int") && (e.isInt = !0)), r.mime && Ci(e, r.mime);
  for (const o of r.patterns ?? [])
    Ri(e, o);
  return e;
}
const qh = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, Yh = /* @__PURE__ */ new Map([
  [yi, fl],
  [hr, pl]
]), Zi = (t) => Yh.get(t) ?? t, Xh = (t, e, n, s) => {
  const r = n;
  r.type = "string";
  const { minimum: o, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: u } = qe(t);
  if (typeof o == "number" && (r.minLength = o), typeof i == "number" && (r.maxLength = i), a && (r.format = qh[a] ?? a, r.format === "" && delete r.format, (a === "time" || u) && delete r.format), l && (r.contentEncoding = l), c && c.size > 0) {
    const h = [...c].map(Zi);
    h.length === 1 ? r.pattern = h[0].source : h.length > 1 && (r.allOf = [
      ...h.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, Qh = (t, e, n, s) => {
  const r = n, { minimum: o, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: u } = qe(t);
  r.type = u ? "integer" : "number";
  const h = typeof l == "number" && l >= (o ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), f = e.target === "draft-04" || e.target === "openapi-3.0";
  if (h ? f ? (r.minimum = l, r.exclusiveMinimum = !0) : r.exclusiveMinimum = l : typeof o == "number" && (r.minimum = o), d ? f ? (r.maximum = c, r.exclusiveMaximum = !0) : r.exclusiveMaximum = c : typeof i == "number" && (r.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const g of a)
      Number.isFinite(g) && g !== 0 ? p.add(Math.abs(g)) : xt(t, e, r, s, `A multipleOf divisor of ${g} cannot be represented in JSON Schema`);
    const [m, ...y] = p;
    m !== void 0 && (r.multipleOf = m), y.length && (r.allOf = [...r.allOf ?? [], ...y.map((g) => ({ multipleOf: g }))]);
  }
}, ed = (t, e, n, s) => {
  n.type = "boolean";
}, td = (t, e, n, s) => {
  n.not = {};
}, nd = (t, e, n, s) => {
}, sd = (t, e, n, s) => {
  const r = t._zod.def, o = zs(r.entries);
  if (o.length === 0) {
    n.not = {};
    return;
  }
  o.every((i) => typeof i == "number") && (n.type = "number"), o.every((i) => typeof i == "string") && (n.type = "string"), n.enum = o;
}, rd = (t, e, n, s) => {
  const r = t._zod.def;
  if (r.values.length === 0) {
    n.not = {};
    return;
  }
  const o = [];
  for (const i of r.values)
    if (i === void 0) {
      if (xt(t, e, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (xt(t, e, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      o.push(Number(i));
    } else
      o.push(i);
  if (o.length !== 0) if (o.length === 1) {
    const i = o[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    o.every((i) => typeof i == "number") && (n.type = "number"), o.every((i) => typeof i == "string") && (n.type = "string"), o.every((i) => typeof i == "boolean") && (n.type = "boolean"), o.every((i) => i === null) && (n.type = "null"), n.enum = o;
}, od = (t, e, n, s) => {
  xt(t, e, n, s, "Custom types cannot be represented in JSON Schema");
}, id = (t, e, n, s) => {
  xt(t, e, n, s, "Transforms cannot be represented in JSON Schema");
}, ad = (t, e, n, s) => {
  const r = n, o = t._zod.def, { minimum: i, maximum: a } = qe(t);
  typeof i == "number" && (r.minItems = i), typeof a == "number" && (r.maxItems = a), r.type = "array", r.items = _e(o.element, e, {
    ...s,
    path: [...s.path, "items"]
  });
};
function Vn(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? Vn(e.out) : e.type === "catch" ? Vn(e.innerType) : t._zod.optin;
}
const cd = (t, e, n, s) => {
  const r = n, o = t._zod.def, i = o.shape;
  if (Object.getOwnPropertySymbols(i).length && xt(t, e, r, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  r.type = "object", r.properties = {};
  for (const l in i)
    Mt(r.properties, l, _e(i[l], e, {
      ...s,
      path: [...s.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const u = o.shape[l];
    (e.io === "input" ? Vn(u) === void 0 : u._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (r.required = c), o.catchall?._zod.def.type === "never" ? r.additionalProperties = !1 : o.catchall ? o.catchall && (r.additionalProperties = _e(o.catchall, e, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : e.io === "output" && (r.additionalProperties = !1);
}, ld = (t, e, n, s) => {
  const r = t._zod.def, o = r.inclusive === !1, i = r.options.map((a, c) => _e(a, e, {
    ...s,
    path: [...s.path, o ? "oneOf" : "anyOf", c]
  }));
  o ? n.oneOf = i : n.anyOf = i;
}, ud = (t, e, n, s) => {
  const r = t._zod.def, o = _e(r.left, e, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), i = _e(r.right, e, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(o) ? o.allOf : [o],
    ...a(i) ? i.allOf : [i]
  ];
  n.allOf = c, e.intersections.push(c);
};
function js(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const p = t.get(e)?.def;
    if (!p)
      return e;
    const m = js(t, p, n);
    return m === p ? e : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = e[p];
    if (!Array.isArray(m))
      continue;
    const y = m.map((g) => js(t, g, n));
    y.some((g, w) => g !== m[w]) && (e = { ...e, [p]: y });
  }
  const s = Array.isArray(e.type) ? e.type : [e.type], r = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), o = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!r && !o?.some((p) => typeof p == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: u, format: h, id: d, ...f } = e;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), r && (f.type = "string", o || (f.pattern = (s.includes("number") ? cr : kl).source)), f;
}
const Rs = /* @__PURE__ */ new WeakMap();
function hd(t) {
  const e = /* @__PURE__ */ new Map();
  for (const s of t.seen.values())
    s.def && !e.has(s.schema) && e.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of Rs.get(t) ?? []) {
    const r = t.seen.get(s), o = (r?.def ?? r?.schema)?.propertyNames;
    if (!o || o === !0 || n.has(o))
      continue;
    const i = js(e, o, /* @__PURE__ */ new Set());
    i !== o && n.set(o, i);
  }
  if (n.size)
    for (const s of t.seen.values())
      for (const r of [s.schema, s.def]) {
        const o = r && n.get(r.propertyNames);
        o && (r.propertyNames = o);
      }
}
const dd = (t, e, n, s) => {
  const r = n, o = t._zod.def;
  r.type = "object";
  const i = o.keyType, a = qe(i).patterns;
  if (o.mode === "loose" && a && a.size > 0) {
    const u = _e(o.valueType, e, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    r.patternProperties = {};
    for (const h of a)
      Mt(r.patternProperties, Zi(h).source, u);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      r.propertyNames = _e(o.keyType, e, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let u = Rs.get(e);
      u || (u = [], Rs.set(e, u), e.deferred.push(() => hd(e))), u.push(t);
    }
    r.additionalProperties = _e(o.valueType, e, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && Vn(o.valueType) !== void 0;
  if (c && !o.partial && !l) {
    const u = [...c].filter((h) => typeof h == "string" || typeof h == "number");
    u.length > 0 && (r.required = u.map(String));
  }
}, fd = (t, e, n, s) => {
  const r = t._zod.def, o = _e(r.innerType, e, s), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = r.innerType, n.nullable = !0) : n.anyOf = [o, { type: "null" }];
}, pd = (t, e, n, s) => {
  const r = t._zod.def;
  _e(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
}, dr = /* @__PURE__ */ Symbol();
function Li(t, e, n, s, r) {
  let o = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (o = !0, null));
  return o ? (xt(e, n, s, r, "BigInt defaults cannot be represented in JSON Schema"), dr) : JSON.parse(i);
}
const md = (t, e, n, s) => {
  const r = t._zod.def;
  _e(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
  const i = Li(r.defaultValue, t, e, n, s);
  i !== dr && (n.default = i);
}, gd = (t, e, n, s) => {
  const r = t._zod.def;
  _e(r.innerType, e, s);
  const o = e.seen.get(t);
  if (o.ref = r.innerType, e.io !== "input")
    return;
  const i = Li(r.defaultValue, t, e, n, s);
  i !== dr && (n._prefault = i);
}, vd = (t, e, n, s) => {
  const r = t._zod.def;
  _e(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
  let i;
  try {
    i = r.catchValue(void 0);
  } catch {
    xt(t, e, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, bd = (t, e, n, s) => {
  const r = t._zod.def, o = r.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? o ? r.out : r.in : r.out;
  _e(i, e, s);
  const a = e.seen.get(t);
  a.ref = i;
}, yd = (t, e, n, s) => {
  const r = t._zod.def;
  _e(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType, n.readOnly = !0;
}, Di = (t, e, n, s) => {
  const r = t._zod.def;
  _e(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
}, Qr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function Sn(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    enumerable: !1,
    get() {
      const s = n(this);
      return Object.defineProperty(this, e, { value: s, configurable: !0, writable: !0 }), s;
    },
    set(s) {
      Object.defineProperty(this, e, { value: s, configurable: !0, writable: !0 });
    }
  });
}
const wd = (t, e) => {
  jc.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  Qr.has(n) || (Qr.add(n), Sn(n, "format", (s) => (r) => Nc(s, r)), Sn(n, "flatten", (s) => (r) => Cc(s, r)), Sn(n, "addIssue", (s) => (r) => {
    s.issues.push(r), s.message = JSON.stringify(s.issues, Os, 2);
  }), Sn(n, "addIssues", (s) => (r) => {
    s.issues.push(...r), s.message = JSON.stringify(s.issues, Os, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, He = /* @__PURE__ */ E("ZodError", wd, void 0, {
  Parent: Error
}), xd = /* @__PURE__ */ rr(He), kd = /* @__PURE__ */ or(He), $d = /* @__PURE__ */ ir(He), Md = /* @__PURE__ */ ar(He), Sd = /* @__PURE__ */ Gc(He), _d = /* @__PURE__ */ Wc(He), zd = /* @__PURE__ */ Bc(He), Od = /* @__PURE__ */ Hc(He), Ed = /* @__PURE__ */ Vc(He), Td = /* @__PURE__ */ Jc(He), Pd = /* @__PURE__ */ Kc(He), Id = /* @__PURE__ */ qc(He);
function Ad() {
  Ye.localeError || it(Yu());
}
function rs() {
  Ye.memoizer || it({ memoizer: Ju() });
}
const ve = /* @__PURE__ */ E("ZodType", (t, e) => (Ad(), ge.init(t, e), t.def = e, t.type = e.type, t), {
  check(...t) {
    const e = this.def;
    return this.clone(Fe(e, {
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
    return St(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(Of(t, e));
  },
  superRefine(t, e) {
    return this.check(Ef(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ Qt(t));
  },
  optional() {
    return so(this);
  },
  exactOptional() {
    return mf(this);
  },
  nullable() {
    return ro(this);
  },
  nullish() {
    return so(ro(this));
  },
  nonoptional(t) {
    return xf(this, t);
  },
  array() {
    return Oe(this);
  },
  or(t) {
    return fr([this, t]);
  },
  and(t) {
    return hf(this, t);
  },
  transform(t) {
    return oo(this, pf(t));
  },
  default(t) {
    return bf(this, t);
  },
  prefault(t) {
    return wf(this, t);
  },
  catch(t) {
    return $f(this, t);
  },
  pipe(t) {
    return oo(this, t);
  },
  readonly() {
    return _f(this);
  },
  describe(t) {
    const e = this.clone();
    return an.add(e, { description: t }), e;
  },
  meta(...t) {
    if (t.length === 0)
      return an.get(this);
    const e = this.clone();
    return an.add(e, t[0]), e;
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
    return ii(this, "~standard", {
      ...pi(this),
      jsonSchema: {
        input: Hn(this, "input"),
        output: Hn(this, "output")
      }
    });
  },
  set "~standard"(t) {
    wt(this, "~standard", t);
  },
  parse: function t(e, n) {
    return xd(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await kd(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return $d(this, t, e);
  },
  async safeParseAsync(t, e) {
    return Md(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    wt(this, "spa", t);
  },
  validate(t, e) {
    return Dc(this, t, e);
  },
  validateAsync(t, e) {
    return Uc(this, t, e);
  },
  encode: function t(e, n) {
    return Sd(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return _d(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await zd(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await Od(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return Ed(this, t, e);
  },
  safeDecode(t, e) {
    return Td(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return Pd(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return Id(this, t, e);
  },
  toJSONSchema(t) {
    return Jh(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return an.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), Fi = /* @__PURE__ */ E(
  "_ZodString",
  (t, e) => {
    ur.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => Xh(t, n, s);
  },
  /* @__PURE__ */ ai({
    format: (t) => qe(t).format ?? null,
    minLength: (t) => qe(t).minimum ?? null,
    maxLength: (t) => qe(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ Ih(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ Rh(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ Ch(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ Nh(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ Bn(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ zi(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ Oi(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ Bn(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ Ah(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ jh(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ Lh());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ Zh(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Dh());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ Fh());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Uh());
    }
  })
), jd = /* @__PURE__ */ E("ZodString", (t, e) => {
  ur.init(t, e), Fi.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ th(Ld, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ ah(Fd, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ kh(nf, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ ch(Ud, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ nh(Dd, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ sh(_n, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ rh(_n, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ oh(_n, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ ih(_n, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ lh(Gd, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ uh(Wd, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ hh(Bd, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ dh(Hd, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ yh(Qd, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ wh(ef, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ fh(Vd, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ ph(Jd, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ mh(Kd, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ gh(qd, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ vh(Yd, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ bh(Xd, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ xh(tf, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ $h(Rd, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ Mh(Cd, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ Sh(Nd, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ _h(Zd, t));
  }
});
function Xe(t) {
  return /* @__PURE__ */ eh(jd, t);
}
const be = /* @__PURE__ */ E("ZodStringFormat", (t, e) => {
  pe.init(t, e), Fi.init(t, e);
}), Rd = /* @__PURE__ */ E("ZodISODateTime", (t, e) => {
  su.init(t, e), be.init(t, e);
}), Cd = /* @__PURE__ */ E("ZodISODate", (t, e) => {
  ru.init(t, e), be.init(t, e);
}), Nd = /* @__PURE__ */ E("ZodISOTime", (t, e) => {
  ou.init(t, e), be.init(t, e);
}), Zd = /* @__PURE__ */ E("ZodISODuration", (t, e) => {
  iu.init(t, e), be.init(t, e);
}), Ld = /* @__PURE__ */ E("ZodEmail", (t, e) => {
  Gl.init(t, e), be.init(t, e);
}), Dd = /* @__PURE__ */ E("ZodGUID", (t, e) => {
  Fl.init(t, e), be.init(t, e);
}), _n = /* @__PURE__ */ E("ZodUUID", (t, e) => {
  Ul.init(t, e), be.init(t, e);
}), Fd = /* @__PURE__ */ E("ZodURL", (t, e) => {
  Kl.init(t, e), be.init(t, e);
}), Ud = /* @__PURE__ */ E("ZodEmoji", (t, e) => {
  ql.init(t, e), be.init(t, e);
}), Gd = /* @__PURE__ */ E("ZodNanoID", (t, e) => {
  Yl.init(t, e), be.init(t, e);
}), Wd = /* @__PURE__ */ E("ZodCUID", (t, e) => {
  Xl.init(t, e), be.init(t, e);
}), Bd = /* @__PURE__ */ E("ZodCUID2", (t, e) => {
  Ql.init(t, e), be.init(t, e);
}), Hd = /* @__PURE__ */ E("ZodULID", (t, e) => {
  eu.init(t, e), be.init(t, e);
}), Vd = /* @__PURE__ */ E("ZodXID", (t, e) => {
  tu.init(t, e), be.init(t, e);
}), Jd = /* @__PURE__ */ E("ZodKSUID", (t, e) => {
  nu.init(t, e), be.init(t, e);
}), Kd = /* @__PURE__ */ E("ZodIPv4", (t, e) => {
  au.init(t, e), be.init(t, e);
}), qd = /* @__PURE__ */ E("ZodIPv6", (t, e) => {
  lu.init(t, e), be.init(t, e);
}), Yd = /* @__PURE__ */ E("ZodCIDRv4", (t, e) => {
  uu.init(t, e), be.init(t, e);
}), Xd = /* @__PURE__ */ E("ZodCIDRv6", (t, e) => {
  du.init(t, e), be.init(t, e);
}), Qd = /* @__PURE__ */ E("ZodBase64", (t, e) => {
  fu.init(t, e), be.init(t, e);
}), ef = /* @__PURE__ */ E("ZodBase64URL", (t, e) => {
  mu.init(t, e), be.init(t, e);
}), tf = /* @__PURE__ */ E("ZodE164", (t, e) => {
  gu.init(t, e), be.init(t, e);
}), nf = /* @__PURE__ */ E("ZodJWT", (t, e) => {
  bu.init(t, e), be.init(t, e);
}), Ui = /* @__PURE__ */ E(
  "ZodNumber",
  (t, e) => {
    wi.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => Qh(t, n, s, r), t.isFinite = !0;
  },
  /* @__PURE__ */ ai({
    minValue: (t) => {
      const { minimum: e, exclusiveMinimum: n } = qe(t);
      return Math.max(e ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (t) => {
      const { maximum: e, exclusiveMaximum: n } = qe(t);
      return Math.min(e ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (t) => {
      const { isInt: e, multipleOf: n } = qe(t);
      return !!e || !!n?.some(Number.isSafeInteger);
    },
    format: (t) => qe(t).format ?? null
  }, {
    gt(t, e) {
      return this.check(/* @__PURE__ */ Wr(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ gs(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ gs(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ Gr(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ ms(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ ms(t, e));
    },
    int(t) {
      return this.check(eo(t));
    },
    safe(t) {
      return this.check(eo(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ Wr(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ gs(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ Gr(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ ms(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ Br(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ Br(t, e));
    },
    finite() {
      return this;
    }
  })
);
function Gi(t) {
  return /* @__PURE__ */ zh(Ui, t);
}
const sf = /* @__PURE__ */ E("ZodNumberFormat", (t, e) => {
  yu.init(t, e), Ui.init(t, e);
});
function eo(t) {
  return /* @__PURE__ */ Oh(sf, t);
}
const rf = /* @__PURE__ */ E("ZodBoolean", (t, e) => {
  wu.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => ed(t, n, s);
});
function os(t) {
  return /* @__PURE__ */ Eh(rf, t);
}
const of = /* @__PURE__ */ E("ZodUnknown", (t, e) => {
  xu.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => nd();
});
function Jn() {
  return /* @__PURE__ */ Th(of);
}
const af = /* @__PURE__ */ E("ZodNever", (t, e) => {
  ku.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => td(t, n, s);
});
function Wi(t) {
  return /* @__PURE__ */ Ph(af, t);
}
const cf = /* @__PURE__ */ E("ZodArray", (t, e) => {
  rs(), Su.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => ad(t, n, s, r), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ Bn(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ Bn(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ zi(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ Oi(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function Oe(t, e) {
  return /* @__PURE__ */ Gh(cf, t, e);
}
const Bi = /* @__PURE__ */ E("ZodObject", (t, e) => {
  rs(), Ou.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => cd(t, n, s, r), _c(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return ht(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(Fe(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(Fe(this._zod.def, { catchall: Jn() }));
  },
  loose() {
    return this.clone(Fe(this._zod.def, { catchall: Jn() }));
  },
  strict() {
    return this.clone(Fe(this._zod.def, { catchall: Wi() }));
  },
  strip() {
    return this.clone(Fe(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return mc(this, t);
  },
  safeExtend(t) {
    return gc(this, t);
  },
  merge(t) {
    return vc(this, t);
  },
  pick(t) {
    return fc(this, t);
  },
  omit(t) {
    return pc(this, t);
  },
  partial(...t) {
    return Sr(Hi, this, t[0]);
  },
  exactPartial(...t) {
    return Sr(Vi, this, t[0], "exactPartial");
  },
  required(...t) {
    return bc(Ji, this, t[0]);
  }
});
function Qe(t, e) {
  return new Bi({
    type: "object",
    shape: t,
    catchall: Wi(),
    ...K(e)
  });
}
function to(t, e) {
  return new Bi({
    type: "object",
    shape: t,
    catchall: Jn(),
    ...K(e)
  });
}
const lf = /* @__PURE__ */ E("ZodUnion", (t, e) => {
  Eu.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => ld(t, n, s, r), t.options = e.options;
});
function fr(t, e) {
  return new lf({
    type: "union",
    options: t,
    ...K(e)
  });
}
const uf = /* @__PURE__ */ E("ZodIntersection", (t, e) => {
  Tu.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => ud(t, n, s, r);
});
function hf(t, e) {
  return new uf({
    type: "intersection",
    left: t,
    right: e
  });
}
const no = /* @__PURE__ */ E("ZodRecord", (t, e) => {
  rs(), Pu.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => dd(t, n, s, r), t.keyType = e.keyType, t.valueType = e.valueType;
});
function Cs(t, e, n) {
  return !e || !e._zod ? new no({
    type: "record",
    keyType: Xe(),
    valueType: t,
    ...K(e)
  }) : new no({
    type: "record",
    keyType: t,
    valueType: e,
    ...K(n)
  });
}
const Ns = /* @__PURE__ */ E("ZodEnum", (t, e) => {
  Iu.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (s, r, o) => sd(t, s, r), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (s, r) => {
    const o = {};
    for (const i of s)
      if (n.has(i))
        o[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new Ns({
      ...e,
      checks: [],
      ...K(r),
      entries: o
    });
  }, t.exclude = (s, r) => {
    const o = { ...e.entries };
    for (const i of s)
      if (n.has(i))
        delete o[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new Ns({
      ...e,
      checks: [],
      ...K(r),
      entries: o
    });
  };
});
function ht(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((s) => [s, s])) : t;
  return new Ns({
    type: "enum",
    entries: n,
    ...K(e)
  });
}
const df = /* @__PURE__ */ E("ZodLiteral", (t, e) => {
  Au.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => rd(t, n, s, r), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function qt(t, e) {
  return new df({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...K(e)
  });
}
const ff = /* @__PURE__ */ E("ZodTransform", (t, e) => {
  rs(), ju.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => id(t, n, s, r), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new ci(t.constructor.name);
    n.addIssue = (o) => {
      if (typeof o == "string")
        n.issues.push(gn(o, n.value, e));
      else {
        const i = o;
        i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = t), n.issues.push(gn(i));
      }
    };
    const r = e.transform(n.value, n);
    return r instanceof Promise ? r.then((o) => (n.value = o, n)) : (n.value = r, n);
  };
});
function pf(t) {
  return new ff({
    type: "transform",
    transform: t
  });
}
const Hi = /* @__PURE__ */ E("ZodOptional", (t, e) => {
  $i.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => Di(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function so(t) {
  return new Hi({
    type: "optional",
    innerType: t
  });
}
const Vi = /* @__PURE__ */ E("ZodExactOptional", (t, e) => {
  Ru.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => Di(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function mf(t) {
  return new Vi({
    type: "optional",
    innerType: t
  });
}
const gf = /* @__PURE__ */ E("ZodNullable", (t, e) => {
  Cu.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => fd(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function ro(t) {
  return new gf({
    type: "nullable",
    innerType: t
  });
}
const vf = /* @__PURE__ */ E("ZodDefault", (t, e) => {
  Nu.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => md(t, n, s, r), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function bf(t, e) {
  return new vf({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : ni(e);
    }
  });
}
const yf = /* @__PURE__ */ E("ZodPrefault", (t, e) => {
  Zu.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => gd(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function wf(t, e) {
  return new yf({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : ni(e);
    }
  });
}
const Ji = /* @__PURE__ */ E("ZodNonOptional", (t, e) => {
  Lu.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => pd(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function xf(t, e) {
  return new Ji({
    type: "nonoptional",
    innerType: t,
    ...K(e)
  });
}
const kf = /* @__PURE__ */ E("ZodCatch", (t, e) => {
  Du.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => vd(t, n, s, r), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function $f(t, e) {
  return new kf({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : Oc(e)
  });
}
const Mf = /* @__PURE__ */ E("ZodPipe", (t, e) => {
  Fu.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => bd(t, n, s, r), t.in = e.in, t.out = e.out;
});
function oo(t, e) {
  return new Mf({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const Sf = /* @__PURE__ */ E("ZodReadonly", (t, e) => {
  Uu.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => yd(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function _f(t) {
  return new Sf({
    type: "readonly",
    innerType: t
  });
}
const zf = /* @__PURE__ */ E("ZodCustom", (t, e) => {
  Gu.init(t, e), ve.init(t, e), t._zod.processJSONSchema = (n, s, r) => od(t, n, s, r);
});
function Of(t, e = {}) {
  return /* @__PURE__ */ Wh(zf, t, e);
}
function Ef(t, e) {
  return /* @__PURE__ */ Bh(t, e);
}
const Tf = /^[a-z][a-z0-9-]*$/, is = ["idle", "active", "busy", "ok", "error", "off"], Ki = ["idle", "active", "error", "off"], vn = ["added", "changed", "removed"], Pf = ["added", "changed", "removed", "none"], Yt = Xe().regex(Tf).describe("Lowercase letters, digits and hyphens, starting with a letter"), Je = Xe().min(1).describe("Id of an object in this scene"), Ue = (t) => Xe().min(1).max(t), If = Qe({
  file: Xe().min(1).describe("Path relative to the repository root"),
  line: Gi().int().min(1).optional(),
  symbol: Xe().min(1).optional()
}), Af = Cs(Xe().min(G.dataKey.min).max(G.dataKey.max), fr([Xe().max(G.valueText.hard), Gi(), os()])).meta({ maxProperties: G.dataEntries.hard }), jf = ht(vn), pr = {
  note: Ue(G.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: Oe(If).max(G.refEntries.hard).optional(),
  data: Af.optional(),
  change: jf.optional().describe("What the work did to this object")
}, as = Ue(G.label.hard), qi = Ue(G.sublabel.hard), Rf = Qe({
  status: ht(is).nullable().optional(),
  badge: Ue(G.badge.hard).nullable().optional(),
  label: as.nullable().optional(),
  sublabel: qi.nullable().optional()
}), Cf = Qe({
  at: Je,
  text: Ue(G.calloutText.hard)
}), Nf = {
  say: Ue(G.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: Ue(G.part.hard).optional().describe("Starts a chapter with this title"),
  title: Ue(G.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: Oe(Je).optional(),
  hide: Oe(Je).optional(),
  set: Cs(Je, Rf).optional(),
  mark: Cs(Je, ht(Pf)).optional(),
  camera: fr([qt("all"), Oe(Je).min(1)]).optional(),
  focus: Oe(Je).min(1).optional(),
  pulse: Oe(Je).optional(),
  callout: Oe(Cf).max(G.calloutsPerStep.hard).optional()
}, mr = Ue(G.sceneTitle.hard), Yi = Ue(G.summary.hard);
function Zf(t, e, n) {
  const s = Qe({ ...Nf, ...n });
  return Qe({
    version: qt(1).optional(),
    id: Yt.optional(),
    template: qt(t),
    title: mr,
    summary: Yi.optional(),
    ...e,
    steps: Oe(s).min(G.stepsHard.min).max(G.stepsHard.max)
  });
}
const io = Qe({
  version: qt(1),
  title: mr,
  scenes: Oe(Jn()).min(G.scenesHard.min).max(G.scenesHard.max)
}), ao = to({
  version: qt(1).optional(),
  id: Yt.optional(),
  template: Xe(),
  title: mr,
  summary: Yi.optional(),
  steps: Oe(
    to({
      say: Ue(G.say.hard).optional(),
      part: Ue(G.part.hard).optional(),
      title: Ue(G.stepTitle.hard).optional()
    })
  ).min(G.stepsHard.min).max(G.stepsHard.max)
});
function Kn(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function qn(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function N(t) {
  return JSON.stringify(t);
}
function We(t) {
  return t.map(N).join(", ");
}
function Zs(t, e, n = `${e}s`) {
  return `${t} ${t === 1 ? e : n}`;
}
function Lf(t, e) {
  if (t === e) return 0;
  const n = t.length + 1, s = e.length + 1;
  let r = new Array(s), o = new Array(s);
  for (let i = 0; i < s; i++) r[i] = i;
  for (let i = 1; i < n; i++) {
    o[0] = i;
    for (let a = 1; a < s; a++) {
      const c = t[i - 1] === e[a - 1] ? 0 : 1;
      o[a] = Math.min((r[a] ?? 0) + 1, (o[a - 1] ?? 0) + 1, (r[a - 1] ?? 0) + c);
    }
    [r, o] = [o, r];
  }
  return r[s - 1] ?? 0;
}
function Df(t, e) {
  let n, s = 1 / 0;
  const r = t.toLowerCase();
  for (const i of e) {
    const a = Lf(r, i.toLowerCase());
    a < s && (s = a, n = i);
  }
  if (n === void 0) return;
  const o = Math.max(2, Math.ceil(t.length / 3));
  if (s <= o || n.toLowerCase().includes(r) || r.includes(n.toLowerCase())) return n;
}
function kt(t, e) {
  const n = Df(t, e);
  return n === void 0 ? void 0 : `Did you mean ${N(n)}?`;
}
function vs(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${N(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function Ff(t) {
  if (!Number.isFinite(t)) return String(t);
  const e = String(t), n = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(e);
  if (!n) return e;
  const s = n[1] ?? "", r = `${n[2] ?? ""}${n[3] ?? ""}`, o = Number(n[4]) - (n[3]?.length ?? 0);
  if (o >= 0) return `${s}${r}${"0".repeat(o)}`;
  const i = r.length + o;
  return i > 0 ? `${s}${r.slice(0, i)}.${r.slice(i)}` : `${s}0.${"0".repeat(-i)}${r}`;
}
function bn(t) {
  return typeof t != "object" || t === null ? void 0 : t._zod?.def;
}
function cn(t) {
  let e = t;
  for (let n = 0; n < 20; n++) {
    const s = bn(e);
    if (!s) return e;
    if (s.type === "optional" || s.type === "nullable" || s.type === "default" || s.type === "readonly" || s.type === "catch")
      e = s.innerType;
    else if (s.type === "lazy" && s.getter)
      e = s.getter();
    else if (s.type === "pipe")
      e = s.in;
    else
      return e;
  }
  return e;
}
function co(t, e) {
  const n = bn(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const s of n.options) {
    const r = cn(s), o = bn(r);
    if (o?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || o?.type === "array" && Array.isArray(e)) return r;
  }
  return t;
}
function Uf(t, e, n) {
  let s = cn(t), r = n;
  for (const o of e) {
    s = cn(co(s, r));
    const i = bn(s);
    if (!i) return;
    if (i.type === "object" && i.shape && typeof o == "string")
      s = i.shape[o];
    else if (i.type === "array" && typeof o == "number")
      s = i.element;
    else if (i.type === "record")
      s = i.valueType;
    else
      return;
    r = Xi(r, [o]), s = cn(s);
  }
  return cn(co(s, r));
}
function Gf(t, e, n) {
  const s = bn(Uf(t, e, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function Xi(t, e) {
  let n = t;
  for (const s of e) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function Ls(t) {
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
function Wf(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function lo(t) {
  const e = [];
  for (const s of t) {
    const r = s[0];
    r && (r.code === "invalid_type" ? e.push(Ls(r.expected)) : r.code === "invalid_value" && e.push(r.values.map((o) => JSON.stringify(o)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function Bf(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${N(e === "" ? "node-1" : e)}.`;
}
const Hf = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function cs(t, e, n, s, r = []) {
  for (const o of t) {
    const i = [...r, ...o.path];
    Vf(o, i, e, n, s);
  }
}
function Vf(t, e, n, s, r) {
  const o = Xi(s, e), i = Wf(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = Gf(n, e, s);
      for (const c of t.keys) {
        const u = kt(c, a) ?? (a.length > 0 ? `Allowed fields here: ${We(a)}.` : void 0);
        r.error([...e, c], `Unknown field ${N(c)}.`, u);
      }
      return;
    }
    case "invalid_type": {
      o === void 0 ? r.error(e, `Missing required field ${N(i)}.`, `Add ${N(i)} as ${Ls(t.expected)}.`) : r.error(e, `Expected ${Ls(t.expected)}, got ${vs(o)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((u) => JSON.stringify(u));
      if (o === void 0) {
        r.error(e, `Missing required field ${N(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof o == "string" ? kt(o, t.values.filter((u) => typeof u == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      r.error(e, `${qn(vs(o))} is not allowed for ${N(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? r.error(e, `${N(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? r.error(e, `${N(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, Hf[i]) : r.error(e, `${N(i)} must be at least ${String(t.minimum)}.`);
      return;
    }
    case "too_big": {
      if (t.origin === "string") {
        const a = typeof o == "string" ? o.length : 0;
        r.error(e, `${N(i)} is ${String(a)} characters long; the limit is ${String(t.maximum)}.`, "Shorten the text.");
      } else if (t.origin === "array" || t.origin === "set") {
        const a = Array.isArray(o) ? o.length : 0;
        r.error(e, `${N(i)} has ${String(a)} entries; the limit is ${String(t.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        r.error(e, `${N(i)} must be at most ${String(t.maximum)}.`);
      return;
    }
    case "invalid_format": {
      t.format === "regex" && typeof o == "string" ? r.error(e, `${N(o)} is not a valid id.`, Bf(o)) : r.error(e, `${N(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && o !== void 0 && typeof o == "object") {
        cs(a, n, s, r, e);
        return;
      }
      o === void 0 ? r.error(e, `Missing required field ${N(i)}.`, `Use ${lo(t.errors)}.`) : r.error(e, `${qn(vs(o))} is not allowed for ${N(i)}.`, `Use ${lo(t.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(e[e.length - 1]);
      e[e.length - 2] === "data" ? r.error(e, `The key ${N(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : r.error(e, a === "" ? "An empty key names no object." : `The key ${N(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      r.error(e, t.message);
  }
}
function Jf(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function uo(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function zn(t) {
  return [.../* @__PURE__ */ new Set([...t.drawn.keys(), ...t.named])];
}
function Qi(t, e, n, s) {
  if (typeof t != "object" || t === null || Array.isArray(t)) {
    e.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const r = t, o = r.template;
  if (o === void 0) {
    e.error(["template"], 'Missing required field "template".', `Use one of: ${We(zn(s))}.`);
    return;
  }
  if (typeof o != "string") {
    e.error(["template"], '"template" must be text.', `Use one of: ${We(zn(s))}.`);
    return;
  }
  !n && r.version === void 0 && e.error(["version"], 'Missing required field "version".', 'Add "version": 1.');
  const i = s.drawn.get(o);
  if (i) {
    const c = e.errors.length, l = i.validate(t, { sink: e, inDeck: n });
    return l && e.errors.length === c ? l : void 0;
  }
  if (s.named.includes(o)) {
    e.warn(
      ["template"],
      `The template ${N(o)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${We([...s.drawn.keys()])}.`
    );
    const c = ao.safeParse(t);
    if (!c.success) {
      cs(c.error.issues, ao, t, e);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = kt(o, zn(s));
  e.error(["template"], `Unknown template ${N(o)}.`, `${a ? `${a} ` : ""}Templates: ${We(zn(s))}.`);
}
function Kf(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function qf(t, e, n) {
  const s = io.safeParse(t);
  if (!s.success && (cs(s.error.issues, io, t, e), !Array.isArray(t.scenes)))
    return;
  const r = Array.isArray(t.scenes) ? t.scenes : [];
  r.length > G.scenesRecommended && e.warn(["scenes"], `The deck has ${String(r.length)} scenes; up to ${String(G.scenesRecommended)} reads best.`);
  const o = /* @__PURE__ */ new Map(), i = [];
  if (r.forEach((a, c) => {
    const l = e.child(["scenes", c]);
    if (typeof a == "object" && a !== null && !Array.isArray(a)) {
      const h = a.id;
      if (h === void 0)
        l.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof h == "string") {
        const d = o.get(h);
        d !== void 0 ? l.error(["id"], `The scene id ${N(h)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : o.set(h, c);
      }
    }
    const u = Qi(a, l, !0, n);
    u && i.push(Kf(u));
  }), !(e.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: i };
}
function Yf(t, e) {
  const n = new Ys();
  let s;
  try {
    Jf(t) ? s = qf(t, n, e) : s = Qi(t, n, !1, e);
  } catch (r) {
    n.error([], `The visuals library failed while checking this input (${r instanceof Error ? r.message : String(r)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class Xf {
  constructor(e, n) {
    this.value = e, this.isDeck = uo(e);
    const s = uo(e) ? e.scenes : [e];
    this.title = e.title;
    let r = 0;
    s.forEach((o, i) => {
      const a = n(o), c = { index: i, scene: o, engine: a, first: r };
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
    const n = this.at(e), s = n.scene.engine.seeds(n.step);
    return n.step === 0 && n.scene.index > 0 && s.push({ id: "scene", kind: "scene", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } }), s;
  }
  timeline(e, n, s = "full") {
    const r = { motion: s, kinds: this.at(e).scene.engine.kinds };
    return n && (r.retiming = n), Yo(this.seeds(e), r);
  }
  stepInfo(e, n) {
    const s = this.at(e), r = s.scene.scene.steps;
    let o = null;
    for (let c = s.step; c >= 0; c--) {
      const l = r[c]?.part;
      if (l !== void 0) {
        o = l;
        break;
      }
    }
    const i = r[s.step], a = this.timeline(e, n);
    return {
      index: e,
      sceneId: s.scene.scene.id ?? null,
      sceneTitle: s.scene.scene.title,
      step: s.step,
      part: o,
      chapterStart: i?.part !== void 0,
      title: i?.title ?? null,
      say: i?.say ?? null,
      actions: a.actions,
      minMs: a.runEnd
    };
  }
}
function Qf(t, e) {
  const n = t.width > rt.width, s = t.height > rt.height;
  if (!n && !s) return;
  const r = Math.ceil(t.width), o = Math.ceil(t.height), i = [n ? `${String(r)} label sizes wide (the budget is ${String(rt.width)})` : "", s ? `${String(o)} label sizes high (the budget is ${String(rt.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", s ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(rt.text)} px in a picture of ${rt.picture}.`, a);
}
function ep(t) {
  return {
    name: t.name,
    summary: t.summary,
    example: t.example,
    schema: t.schema,
    css: t.css ?? "",
    validate(e, n) {
      const s = t.schema.safeParse(e);
      if (!s.success) {
        cs(s.error.issues, t.schema, e, n.sink);
        return;
      }
      const r = t.normalise(s.data), o = n.sink.errors.length;
      if (t.check(s.data, r, n), n.sink.errors.length > o) return;
      const i = t.size?.(r) ?? null;
      return i && Qf(i, n.sink), r;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function De(t, e, n, s, r) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && t.warn(e, `${r} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function bs(t, e, n) {
  if (De(t, [...e, "label"], n.label, G.label, "The label"), De(t, [...e, "sublabel"], n.sublabel, G.sublabel, "The sublabel"), De(t, [...e, "note"], n.note, G.note, "The note"), n.ref && n.ref.length > G.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(G.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > G.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(G.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > G.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(s.length)} entries; up to ${String(G.dataEntries.recommended)} reads best.`);
    for (const [r, o] of s) {
      const i = String(o);
      i.length > G.valueText.hard ? t.error([...e, "data", r], `The value of ${N(r)} is ${String(i.length)} characters long as text; the limit is ${String(G.valueText.hard)}.`, "Shorten the value.") : i.length > G.valueText.recommended && t.warn([...e, "data", r], `The value of ${N(r)} is ${String(i.length)} characters long; up to ${String(G.valueText.recommended)} reads best.`);
    }
  }
}
function tp(t, e, n) {
  De(t, [...e, "say"], n.say, G.say, '"say"'), De(t, [...e, "part"], n.part, G.part, '"part"'), De(t, [...e, "title"], n.title, G.stepTitle, "The title");
  for (const [r, o] of Object.entries(n.set ?? {}))
    De(t, [...e, "set", r, "badge"], o.badge, G.badge, "The badge"), De(t, [...e, "set", r, "label"], o.label, G.label, "The label"), De(t, [...e, "set", r, "sublabel"], o.sublabel, G.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > G.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(s.length)} callouts in one step; up to ${String(G.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((r, o) => De(t, [...e, "callout", o, "text"], r.text, G.calloutText, "The callout text"));
}
function np(t, e, n) {
  const s = n ? G.stepsInDeckRecommended : G.stepsRecommended;
  (e < s.min || e > s.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function sp(t) {
  const e = [];
  let n = t[0], s = n;
  const r = () => {
    n === void 0 || s === void 0 || e.push(n === s ? `steps[${String(n)}]` : `steps[${String(n)}] to steps[${String(s)}]`);
  };
  for (let o = 1; o < t.length; o++) {
    const i = t[o];
    i === void 0 || s === void 0 || (i === s + 1 || (r(), n = i), s = i);
  }
  return r(), e.length <= 1 ? e[0] ?? "" : `${e.slice(0, -1).join(", ")} and ${e[e.length - 1] ?? ""}`;
}
function On(t, e, n, s, r, o = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? t.error(e, `${String(n)} ${r}; the limit is ${String(s.hard)}.`, o) : n > s.recommended && t.warn(e, `${String(n)} ${r}; up to ${String(s.recommended)} reads best.`);
}
function rp(t, e) {
  return `${t}->${e}`;
}
function op(t, e, n, s = "edge", r = "edges") {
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
          [...e, r, a, "id"],
          `Several ${s}s go from ${N(c.from)} to ${N(c.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${N(`${c.from}-${c.to}-${String(i.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function ip(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function ap(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, s] of t) e.set(n, { ...s });
  return e;
}
function cp(t, e, n) {
  for (const s of e ?? []) {
    const r = t.get(s);
    r && (r.hidden = !1);
  }
  for (const s of n ?? []) {
    const r = t.get(s);
    r && (r.hidden = !0);
  }
}
function lp(t, e) {
  if (e)
    for (const [n, s] of Object.entries(e)) {
      const r = t.get(n);
      r && (r.mark = s === "none" ? null : s);
    }
}
function ho(t, e) {
  const n = [], s = /* @__PURE__ */ new Set([t]), r = [...e.containers(t)];
  for (; r.length > 0; ) {
    const o = r.shift();
    s.has(o) || (s.add(o), n.push(o), r.push(...e.containers(o)));
  }
  return n;
}
function ea(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) s.set(c, "normal");
    return s;
  }
  const r = new Set(t), o = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (r.has(c) || ho(c, e).some((l) => r.has(l))) && o.add(c);
  const i = new Set(o);
  for (const c of r) {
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
      for (const l of ho(c, e)) a.add(l);
  for (const c of e.ids()) s.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return s;
}
const up = ["status", "badge", "label", "sublabel"];
class fo {
  constructor(e, n, s) {
    this.index = e, this.containersOf = n, this.dynamic = s;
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
        for (const s of this.containersOf(n.id)) this.partsOf.set(s, [...this.partsOf.get(s) ?? [], n.id]);
    }
    return this.partsOf.get(e) ?? [];
  }
}
function Yn(t, e, n, s = (r) => t.containers(r)) {
  const r = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Set(), i = (c) => {
    const l = r.get(c);
    if (l !== void 0) return l;
    const u = t.get(c), h = e.get(c);
    if (!u || !h || o.has(c)) return !1;
    o.add(c);
    let d = !h.hidden;
    d && n && (d = n(c));
    for (const f of s(c)) {
      if (!d) break;
      t.get(f) && (d = i(f));
    }
    return d && u.ends && (d = i(u.ends[0]) && i(u.ends[1])), o.delete(c), r.set(c, d), d;
  }, a = /* @__PURE__ */ new Set();
  for (const c of t.ids()) i(c) && a.add(c);
  return a;
}
function ta(t, e, n) {
  const s = e.containers;
  if (!s) return new fo(t, (o) => t.containers(o), !1);
  const r = /* @__PURE__ */ new Map();
  return new fo(
    t,
    (o) => {
      let i = r.get(o);
      return i || (i = s(o, n) ?? t.containers(o), r.set(o, i)), i;
    },
    !0
  );
}
function hp(t, e, n) {
  const s = n.region?.(t, e) ?? null;
  return s || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function po(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function dp(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function fp(t, e, n) {
  const s = t, r = (d, f, p, m, y, g, w) => {
    const $ = n.gate ? (W) => n.gate(W, m) : null, b = ta(s, n, m), x = (W) => b.containers(W), k = Yn(t, f, $, x), z = $ ? Yn(t, f, null, x) : k, S = n.drawn, R = S ? new Set([...k].filter((W) => S(W, m, k))) : k, Z = g?.focus ? [...g.focus] : null;
    return {
      index: d,
      objects: f,
      visible: k,
      placed: z,
      drawn: R,
      graph: b,
      set: p,
      camera: y,
      region: hp(y, m, n),
      focus: Z,
      emphasis: ea(Z, b, k),
      title: g?.title ?? null,
      pulse: [...new Set(g?.pulse ?? [])],
      callouts: (g?.callout ?? []).map((W) => ({ at: W.at, text: W.text })),
      lasting: m,
      moment: n.moment(g, { index: d, lasting: m, visible: k, drawn: R, objects: f, previous: w })
    };
  }, o = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) o.set(d.id, ip(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, f] of o) i.set(d, po(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", u = o;
  const h = [r(-1, o, a, c, l, null, null)];
  return e.forEach((d, f) => {
    u = ap(u);
    for (const [m, y] of u) {
      const g = i.get(m);
      g && dp(y, g);
    }
    const p = c;
    c = n.lasting(p, d, u, f), i = /* @__PURE__ */ new Map();
    for (const [m, y] of u) i.set(m, po(y));
    if (cp(u, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, y]) => [m, { ...y }]));
      for (const [m, y] of Object.entries(d.set)) {
        if (!t.get(m)) continue;
        let w = a.get(m) ?? {};
        for (const $ of up) {
          const b = y[$];
          b !== void 0 && (b === null ? w = Object.fromEntries(Object.entries(w).filter(([x]) => x !== $)) : w[$] = b);
        }
        Object.keys(w).length > 0 ? a.set(m, w) : a.delete(m);
      }
    }
    for (const [m, y] of u) {
      const g = a.get(m);
      g && (g.status !== void 0 && (y.status = g.status), g.badge !== void 0 && (y.badge = g.badge), g.label !== void 0 && (y.label = g.label), g.sublabel !== void 0 && (y.sublabel = g.sublabel));
    }
    lp(u, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), h.push(r(f, u, a, c, l, d, h[h.length - 1] ?? null));
  }), h;
}
function En(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * n * t + 3 * s * n * n * e + n * n * n;
}
function pp(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * t + 6 * s * n * (e - t) + 3 * n * n * (1 - e);
}
function mp(t, e, n, s) {
  return (r) => {
    if (!(r > 0)) return 0;
    if (r >= 1) return 1;
    let o = r;
    for (let i = 0; i < 8; i++) {
      const a = En(t, n, o) - r;
      if (Math.abs(a) < 1e-7) break;
      const c = pp(t, n, o);
      if (Math.abs(c) < 1e-6) break;
      o -= a / c;
    }
    if (!(o >= 0 && o <= 1) || Math.abs(En(t, n, o) - r) > 1e-5) {
      let i = 0, a = 1;
      o = r;
      for (let c = 0; c < 40; c++) {
        const l = En(t, n, o);
        if (Math.abs(l - r) < 1e-7) break;
        l < r ? i = o : a = o, o = (i + a) / 2;
      }
    }
    return En(e, s, o);
  };
}
const It = mp(0.42, 0, 0.58, 1);
function gp(t, e) {
  return t.length === e.length && t.every((n, s) => n === e[s]);
}
function na(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const r = t.prev.graph.containers(e), o = t.cur.graph.containers(e);
  if (!gp(r, o)) return { kind: "template" };
  for (const i of o)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return na(t, i, n + 1);
  return { kind: "own", id: e };
}
function gr(t, e, n = 0) {
  if (t.prev.visible.has(e) === t.cur.visible.has(e)) return { kind: "template" };
  const s = t.drawn;
  if (s && (!s(e, t.prev.lasting, t.prev.visible) || !s(e, t.cur.lasting, t.cur.visible))) return { kind: "template" };
  const r = t.index.get(e)?.ends;
  if (r && n < 8) {
    for (const o of r)
      if (t.prev.visible.has(o) !== t.cur.visible.has(o) && !(!t.prev.drawn.has(o) && !t.cur.drawn.has(o)) && gr(t, o, n + 1).kind === "template")
        return { kind: "template" };
  }
  return na(t, e, 0);
}
function vp(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function ys(t) {
  return [...new Set(t ?? [])];
}
function bp(t, e) {
  for (const [n, s] of e.emphasis)
    if (s === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function yp(t, e) {
  const { index: n, prev: s, cur: r } = t, o = [], i = (l) => n.order(l), a = { at: "t0", duration: me.main }, c = { at: "t0", duration: me.short };
  for (const l of n.objects.values()) {
    if (s.drawn.has(l.id) === r.drawn.has(l.id)) continue;
    const u = gr(t, l.id);
    if (u.kind !== "own" || u.id !== l.id) continue;
    const h = r.drawn.has(l.id), d = h ? "appear" : "disappear";
    o.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: vp(h ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, u) => o.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, u) => o.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), bp(s, r) && o.push({ id: "focus", kind: "focus", targets: ys(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), ys(e.pulse).forEach((l, u) => o.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: u, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, u) => o.push({ id: `callout:${String(u)}`, kind: "callout", targets: [l.at], stepOrder: u, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && o.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !qa(s.region, r.region)) {
    const l = r.region, u = l.kind === "ids" ? ys(l.ids) : l.kind === "open" ? [l.id] : [];
    o.push({ id: "camera", kind: "camera", targets: u, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return o;
}
function Zn(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function wp(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: ke((e - t) / me.reduced), still: !0 };
  const s = e - t, r = s % me.loop / me.loop, o = s < me.loop ? ke(s / me.short) : 1;
  return { phase: r, opacity: o, still: !1 };
}
function xp(t) {
  const { index: e, prev: n, cur: s, timeline: r, motion: o } = t, i = Math.max(0, t.t), a = (h) => lt(r.byId.get(h), i), c = mn(i, o), l = r.byId.has("focus") ? a("focus") : 1, u = /* @__PURE__ */ new Map();
  for (const h of e.objects.values()) {
    const d = h.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), y = s.drawn.has(d);
    let g = y ? 1 : 0, w = null;
    if (m !== y) {
      w = y ? "appear" : "disappear";
      const z = gr(t, d), S = z.kind === "template" ? t.carried(d, y) : a(`${y ? "appear" : "disappear"}:${z.id}`);
      g = y ? S : 1 - S;
    }
    const $ = (z, S) => {
      const R = r.byId.get(z === "mark" ? `mark:${d}` : `set:${d}`);
      if (R) return lt(R, i);
      if (!S) return 1;
      const Z = t.carries?.(d, z);
      return Z ? lt(r.byId.get(Z), i) : 1;
    }, b = [];
    n.pulse.includes(d) && c > 0 && b.push({ phase: 0.35, opacity: c, still: !0 });
    const x = r.byId.get(`pulse:${d}`);
    if (x) {
      const z = wp(x.start, i, o);
      z && b.push(z);
    }
    const k = !m && y ? Zn(s, d) : Me(Zn(n, d), Zn(s, d), l);
    u.set(d, {
      id: d,
      visible: g,
      entering: g > 0 && g < 1 ? w : null,
      dim: k,
      status: Ke(f.status, p.status, $("status", f.status !== p.status)),
      badge: Ke(f.badge, p.badge, $("badge", f.badge !== p.badge)),
      label: Ke(f.label, p.label, $("label", f.label !== p.label)),
      sublabel: Ke(f.sublabel, p.sublabel, $("sublabel", f.sublabel !== p.sublabel)),
      mark: Ke(f.mark, p.mark, $("mark", f.mark !== p.mark)),
      pulses: b
    });
  }
  return u;
}
function kp(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const r of t.index.objects.values()) {
    const o = e.objects.get(r.id);
    o && s.set(r.id, {
      id: r.id,
      visible: e.drawn.has(r.id) ? 1 : 0,
      entering: null,
      dim: Zn(e, r.id),
      status: Ke(o.status, o.status, 1),
      badge: Ke(o.badge, o.badge, 1),
      label: Ke(o.label, o.label, 1),
      sublabel: Ke(o.sublabel, o.sublabel, 1),
      mark: Ke(o.mark, o.mark, 1),
      pulses: e.pulse.includes(r.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function $p(t, e, n, s, r) {
  const o = (d) => lt(n.byId.get(d), s), i = mn(s, r), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = o("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, f) => c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: lt(p, s) });
  });
  const l = n.byId.get("camera"), u = lt(l, s), h = r === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? u : 1 } : { from: t.region, to: e.region, p: l ? It(u) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: h, sceneFade: 1 };
}
function Mp(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, s) => ({ key: `callout:${String(t.index)}:${String(s)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Sp(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % me.loop / me.loop;
}
function _p(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === is.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const zp = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class Op {
  constructor(e, n, s, r = {}) {
    this.index = e, this.states = n, this.sink = s, this.hooks = r;
  }
  index;
  states;
  sink;
  hooks;
  drawnSteps(e) {
    const n = [];
    for (const s of this.states) s.index >= 0 && s.drawn.has(e) && n.push(s.index);
    return n;
  }
  reason(e, n) {
    const s = this.index.get(e), r = n.objects.get(e);
    if (!s || !r) return "it does not exist";
    if (r.hidden) return "it is hidden";
    if (n.visible.has(e) && !n.drawn.has(e)) return this.hooks.drawnReason?.(e, n) ?? "it is not drawn at this step";
    const o = this.hooks.gateReason?.(e, n);
    if (o !== void 0) return o;
    for (const i of n.graph.containers(e)) {
      const a = this.index.get(i);
      if (a && !n.visible.has(i)) return `its ${a.type} ${N(i)} is ${n.objects.get(i)?.hidden ? "hidden" : "not visible"}`;
    }
    if (s.ends) {
      const i = s.ends.find((a) => !n.visible.has(a));
      if (i !== void 0) return `its end ${N(i)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(e) {
    const n = this.drawnSteps(e);
    if (n.length > 0) return `It is visible at ${sp(n)}.`;
    const s = this.states.every((o) => o.objects.get(e)?.hidden !== !1), r = this.hooks.gateHint?.(e);
    return s ? `It is not visible at any step. Reveal it with "show"${r ? ` and ${r}` : ""} first.` : r ? `It is not visible at any step. ${qn(r)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = zp.exec(e);
    if (!n) return;
    const [, s, r] = n;
    if (!this.index.get(s) || !this.index.get(r)) return;
    const o = this.index.linesAt(s).filter((u) => {
      const h = this.index.ends(u);
      return h !== void 0 && (h[0] === s && h[1] === r || h[0] === r && h[1] === s);
    }), i = [...this.index.types.values()].filter((u) => u.line), a = (u) => (u === void 0 ? i[0]?.noun : this.index.typeOf(u)?.noun) ?? "line";
    if (o.length === 0) return `No ${a(void 0)} joins ${N(s)} and ${N(r)}.`;
    const c = o.map((u) => {
      const h = this.index.ends(u);
      return `${N(u)} (from ${N(h?.[0] ?? "")} to ${N(h?.[1] ?? "")})`;
    }), l = a(o[0]);
    return `${o.length === 1 ? `The ${l}` : `The ${l}s`} between ${N(s)} and ${N(r)}: ${c.join(", ")}. Use ${o.length === 1 ? "its" : "one of their"} id${o.length === 1 ? "" : "s"}.`;
  }
  exists(e, n, s, r) {
    const o = this.index.get(n);
    if (!o) {
      this.sink.error(e, `No object with id ${N(n)}.`, this.lineHint(n) ?? kt(n, r ?? this.index.ids()));
      return;
    }
    const i = this.hooks.nameable?.(n, s);
    if (i !== void 0) {
      const a = typeof i == "string" ? i : i.message, c = typeof i == "string" ? void 0 : i.hint;
      this.sink.error(e, a, c ?? `Remove ${N(n)} from ${N(s)}.`);
      return;
    }
    return o;
  }
  visible(e, n, s, r) {
    const o = this.exists(e, n, r);
    if (o) {
      if (!s.drawn.has(n)) {
        this.sink.error(e, `${N(n)} is not visible at this step, so ${r === "callout" ? "a callout" : N(r)} cannot name it: ${this.reason(n, s)}.`, this.visibilityHint(n));
        return;
      }
      return o;
    }
  }
  blockedBy(e, n) {
    for (const s of n.graph.containers(e.id)) {
      const r = this.index.get(s);
      if (r && !n.placed.has(s)) return `its ${r.type} ${N(s)} is hidden`;
    }
    for (const s of e.ends ?? [])
      if (this.index.get(s) && !n.placed.has(s)) return `its end ${N(s)} is hidden`;
  }
  checkCommon(e, n) {
    const s = this.states[e], r = this.states[e + 1];
    if (!s || !r) return;
    const o = ["steps", e];
    tp(this.sink, o, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, u) => {
        const h = [...o, c, u], d = this.exists(h, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(h, `${N(l)} is ${Kn(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (c === "show") {
          s.objects.get(l)?.hidden === !1 && this.sink.warn(h, `${N(l)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, r);
          p && this.sink.error(h, `${N(l)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else i.has(l) && this.sink.error(h, `${N(l)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [c, l] of Object.entries(n.set ?? {})) {
      const u = [...o, "set", c], h = this.exists(u, c, "set"), d = h ? this.index.types.get(h.type) : void 0;
      if (!h || !d) continue;
      const f = qn(Kn(h.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...u, m], `${f} has no ${N(m)} to set.`, `${f} accepts: ${_p(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...u, "status"], `${f} cannot have the status ${N(p)}.`, `${f} accepts the statuses ${We(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...o, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...o, "camera", l], c, r, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...o, "focus", l], c, r, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...o, "pulse", l], c, r, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...o, "callout", l, "at"], c.at, r, "callout"));
  }
}
class sa {
  constructor(e, n, s) {
    this.index = e, this.steps = n, this.hooks = s, this.states = fp(e, n, s), this.kinds = Qs(s.kinds ?? []);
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
    const n = this.hooks.gate ? this.hooks.gate.bind(this.hooks) : null, s = this.hooks.drawn ? this.hooks.drawn.bind(this.hooks) : null;
    return { index: this.index, prev: this.state(e - 1), cur: this.state(e), gate: n, drawn: s };
  }
  seeds(e) {
    const n = this.steps[e];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    const s = this.context(e);
    return [...yp(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(e, n, s, r, o) {
    const i = this.context(e), a = this.hooks.carries;
    return xp({ ...i, timeline: s, t: n, motion: r, carried: o, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, s, r) {
    return $p(this.state(e - 1), this.state(e), s, n, r);
  }
  settled(e, n, s, r = !0) {
    const o = r ? mn(n, s) : 0, i = this.state(e);
    return { objects: kp({ index: this.index }, i, o), common: Mp(i, o) };
  }
  refs(e) {
    return new Op(this.index, this.states, e, this.hooks);
  }
}
class Ep {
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
      for (const s of e.containers) this.partsOf.set(s, [...this.partsOf.get(s) ?? [], e.id]);
      if (e.ends)
        for (const s of new Set(e.ends)) this.linesOf.set(s, [...this.linesOf.get(s) ?? [], e.id]);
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
const Tp = [
  { name: "node", line: !1, hideable: !0, patch: { status: is, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: Ki, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Pp = "";
function Ot(t) {
  return t ?? Pp;
}
class vr {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = ws(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new Ep(Tp);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(e, n, s, r) {
    const o = { owner: n, direction: e.direction, depth: s, path: r, nodes: [], edges: [], groups: [] };
    this.levels.set(Ot(n), o);
    const i = n === null ? [] : [n], a = { level: n, levelDepth: s, group: null, kind: null, style: null, hasInside: !1, sublabel: null, ends: null };
    e.nodes.forEach((c, l) => {
      const u = [...r, "nodes", l];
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
      }), o.nodes.includes(c.id) || o.nodes.push(c.id), c.inside && this.addLevel(c.inside, c.id, s + 1, [...u, "inside"]);
    }), e.edges.forEach((c, l) => {
      this.index.add({
        ...a,
        id: c.id,
        type: "edge",
        order: this.order++,
        path: [...r, "edges", l],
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
        path: [...r, "groups", l],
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
    return this.levels.get(Ot(e));
  }
  ancestors(e) {
    const n = [];
    let s = this.index.get(e)?.level ?? null, r = 0;
    for (; s !== null && r++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(e, n) {
    return [...this.edgesByPair.get(ws(e, n)) ?? [], ...this.edgesByPair.get(ws(n, e)) ?? []].sort((s, r) => this.index.order(s) - this.index.order(r));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function ws(t, e) {
  return `${t}\0${e}`;
}
function Re(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function At(t, e, n) {
  const s = Re(n);
  if (s === null) return !1;
  const r = t.get(e);
  return r?.type === "edge" && r.level === (t.get(s)?.level ?? null) && r.ends !== null && (r.ends[0] === s || r.ends[1] === s);
}
function Ip(t, e, n) {
  const s = Re(n);
  return s === null || e === s || t.get(e)?.level === s ? !0 : At(t, e, n);
}
function ra(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function Ap(t, e, n) {
  const s = [];
  for (let r = 0; r + 1 < e.length; r++) {
    const o = e[r] ?? "", i = e[r + 1] ?? "", a = t.edgesJoining(o, i).filter((u) => n.has(u)), l = a.find((u) => t.get(u)?.ends?.[0] === o) ?? a[0] ?? null;
    s.push({ from: o, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === o });
  }
  return s;
}
function mo(t, e) {
  const n = ra(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function oa(t) {
  return {
    initial: () => mo(t, null),
    lasting: (e, n) => n.open === void 0 ? e : mo(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((s, r) => ({
        index: r,
        path: [...s.path],
        hops: Ap(t, s.path, n.drawn),
        label: s.label ?? null,
        tone: s.tone,
        withPrevious: s.with === "previous" && r > 0
      }))
    }),
    gate: (e, n) => {
      const s = t.get(e)?.level ?? null;
      return s === null || n.openNodes.has(s);
    },
    region: (e, n) => {
      const s = n.openPath[n.openPath.length - 1];
      return e === "all" && s !== void 0 ? { kind: "open", id: s } : null;
    },
    resetsCamera: (e, n) => e.open !== n.open,
    gateReason: (e, n) => {
      const s = t.get(e)?.level ?? null;
      if (s !== null && n.visible.has(s) && !n.lasting.openNodes.has(s)) return `it is inside ${N(s)}, which is not open`;
    },
    gateHint: (e) => {
      const n = t.ancestors(e), s = n[n.length - 1];
      return s === void 0 ? void 0 : `open ${N(s)} with "open"`;
    },
    drawn: (e, n) => Ip(t, e, n),
    drawnReason: (e, n) => {
      const s = n.lasting.openPath[n.lasting.openPath.length - 1];
      return s === void 0 ? void 0 : `while ${N(s)} is open, only its inside and its own edges are drawn`;
    },
    seeds: (e) => {
      const { prev: n, cur: s } = e, r = [];
      if (n.lasting.open !== s.lasting.open) {
        const o = n.lasting.openPath.filter((a) => !s.lasting.openNodes.has(a)).reverse(), i = s.lasting.openPath.filter((a) => !n.lasting.openNodes.has(a));
        r.push({ id: "open", kind: "open", targets: [...o, ...i], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
      }
      for (const o of s.moment.packets)
        r.push({
          id: `packet:${String(o.index)}`,
          kind: "packet",
          targets: [...new Set(o.path)],
          stepOrder: o.index,
          sceneOrder: 0,
          timing: { at: "packet", duration: me.packetPerEdge * Math.max(1, o.path.length - 1), withPrevious: o.withPrevious, arrives: o.path[o.path.length - 1] ?? null }
        });
      return r;
    }
  };
}
function at(t) {
  return t === null ? "at the top level" : `inside ${N(t)}`;
}
function jp(t) {
  const e = [], n = (s, r, o, i) => {
    e.push({ level: s, owner: r, depth: o, path: i }), s.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, o + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function ia(t, e, n) {
  op(n, e, t.edges ?? []), t.nodes.forEach((s, r) => {
    s.inside && ia(s.inside, [...e, "nodes", r, "inside"], n);
  });
}
function Rp(t, e, n) {
  for (const r of t.index.duplicates)
    n.error([...r.path, "id"], `The id ${N(r.id)} is already used at ${qs(r.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const r of jp(e)) {
    const o = r.level.nodes.map((a) => a.id), i = r.level.groups.map((a) => a.id);
    r.depth > G.insideDepth.hard ? n.error(r.path, `Inner flows nest at most ${String(G.insideDepth.hard)} levels deep; this one is at level ${String(r.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : r.depth > G.insideDepth.recommended && n.warn(r.path, `This inner flow is at level ${String(r.depth)}; one level of "inside" reads best.`), On(n, [...r.path, "nodes"], r.level.nodes.length, G.nodesPerLevel, "nodes on one level"), On(n, [...r.path, "edges"], r.level.edges.length, G.edgesPerLevel, "edges on one level"), On(n, [...r.path, "groups"], r.level.groups.length, G.groupsPerLevel, "groups on one level"), r.level.nodes.forEach((a, c) => {
      const l = [...r.path, "nodes", c];
      if (bs(n, l, a), a.group !== void 0) {
        const u = t.get(a.group);
        !u || u.type !== "group" ? n.error([...l, "group"], `No group with id ${N(a.group)} ${at(r.owner)}.`, kt(a.group, i) ?? (i.length > 0 ? `Groups here: ${We(i)}.` : `Add the group to "groups" ${at(r.owner)}.`)) : u.level !== r.owner && n.error([...l, "group"], `The group ${N(a.group)} is ${at(u.level)}, but this node is ${at(r.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), r.level.edges.forEach((a, c) => {
      const l = [...r.path, "edges", c];
      bs(n, l, a);
      for (const u of ["from", "to"]) {
        const h = a[u], d = t.get(h);
        d ? d.type !== "node" ? n.error([...l, u], `${N(h)} is ${Kn(d.type)}, not a node.`, "Edges join nodes.") : d.level !== r.owner && n.error([...l, u], `The node ${N(h)} is ${at(d.level)}, but this edge is ${at(r.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, u], `No node with id ${N(h)}.`, kt(h, o) ?? `Nodes ${at(r.owner)}: ${We(o)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), r.level.groups.forEach((a, c) => bs(n, [...r.path, "groups", c], a));
  }
  const s = t.nodeCount();
  On(n, ["nodes"], s, G.nodesPerScene, "nodes in the scene, all levels together");
}
class Cp {
  constructor(e, n) {
    this.model = e, this.refs = n;
  }
  model;
  refs;
  check(e) {
    const n = this.model.scene.steps[e], s = this.refs.states[e + 1];
    if (!n || !s) return;
    const r = ["steps", e];
    if (this.refs.checkCommon(e, n), n.open !== void 0 && n.open !== null) {
      const i = [...this.model.objects.values()].filter((c) => c.hasInside).map((c) => c.id), a = this.refs.exists([...r, "open"], n.open, "open", i);
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...r, "open"], `${N(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${We(i)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...r, "open"], `${N(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const o = n.send ?? [];
    o.length > G.packetsPerStep.recommended && this.refs.sink.warn([...r, "send"], `${String(o.length)} packets in one step; up to ${String(G.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), o.forEach((i, a) => this.checkPacket([...r, "send", a], i, a, s));
  }
  checkPacket(e, n, s, r) {
    const o = this.refs.sink;
    De(o, [...e, "label"], n.label, G.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && o.error([...e, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((u) => u.type === "node").map((u) => u.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((u, h) => {
      const d = [...e, "path", h], f = this.model.get(u);
      if (!f) {
        o.error(d, `No node with id ${N(u)}.`, kt(u, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        o.error(d, `${N(u)} is ${Kn(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        o.error(d, `${N(u)} is ${at(f.level)}, but the packet starts ${at(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
        return;
      }
      if (h > 0 && n.path[h - 1] === u) {
        o.error(d, `The path visits ${N(u)} twice in a row.`, "Remove the repeated id."), l = !1;
        return;
      }
      r.drawn.has(u) || (o.error(d, `${N(u)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(u, r)}.`, this.refs.visibilityHint(u)), l = !1);
    }), !!l)
      for (let u = 0; u + 1 < n.path.length; u++) {
        const h = n.path[u] ?? "", d = n.path[u + 1] ?? "", f = this.model.edgesJoining(h, d);
        f.some((p) => r.drawn.has(p)) || (f.length > 0 ? o.error([...e, "path", u + 1], `The edge between ${N(h)} and ${N(d)} is not visible at this step.`, `Show ${N(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : o.error([...e, "path", u + 1], `No edge joins ${N(h)} and ${N(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function Np(t, e, n) {
  const s = n.sink;
  ia(t, [], s);
  const r = new vr(e);
  Rp(r, e, s), De(s, ["title"], e.title, G.sceneTitle, "The title"), De(s, ["summary"], e.summary, G.summary, "The summary"), np(s, e.steps.length, n.inDeck);
  const o = new sa(r.index, e.steps, oa(r)), i = new Cp(r, o.refs(s));
  return e.steps.forEach((a, c) => i.check(c)), { model: r, states: o.states };
}
function go(t, e, n) {
  return At(t, e, n) ? Re(n) : null;
}
function br(t, e, n, s, r) {
  const o = /* @__PURE__ */ new Map();
  if (Re(e) === null && Re(n) === null) return o;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = go(t, i.id, e), c = go(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, u = (h, d) => {
      h === null ? l.line += d : l.stubs.set(h, (l.stubs.get(h) ?? 0) + d);
    };
    a === c ? u(c, 1) : (u(a, s), u(c, r)), o.set(i.id, l);
  }
  return o;
}
function aa(t, e, n, s, r, o) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = r.byId.get("open"), u = l ? lt(l, i) : 1, h = e.objectFrames(n, i, r, o, ($, b) => o === "reduced" ? u : ke(b ? 2 * u - 1 : 2 * u)), d = /* @__PURE__ */ new Map();
  for (const $ of t.objects.values()) {
    if (!$.hasInside) continue;
    const b = a.lasting.openNodes.has($.id), x = c.lasting.openNodes.has($.id);
    let k = x ? 1 : 0;
    l && b !== x && (o === "reduced" ? k = x ? u : 1 - u : k = x ? It(ke(2 * u)) : 1 - It(ke(2 * u - 1))), d.set($.id, k);
  }
  const f = l ? o === "reduced" ? 1 - u : 1 - ke(2 * u) : 0, p = l ? o === "reduced" ? u : ke(2 * u - 1) : 1, m = br(t, a.lasting, c.lasting, f, p), y = /* @__PURE__ */ new Map(), g = [];
  for (const $ of c.moment.packets) {
    const b = r.byId.get(`packet:${String($.index)}`);
    if (!b) continue;
    const x = t.get($.path[0] ?? "")?.level ?? null, k = { key: `packet:${String($.index)}`, level: x, hops: $.hops, label: $.label, tone: $.tone };
    if (o === "reduced") {
      if (i < b.start) continue;
      const S = ke((i - b.start) / me.reduced);
      g.push({ ...k, fraction: 1, opacity: S, still: !0 });
      for (const R of $.hops) R.edge !== null && y.set(R.edge, Math.max(y.get(R.edge) ?? 0, S));
      continue;
    }
    const z = tc(r, b, i);
    z !== null && g.push({ ...k, fraction: It(z), opacity: 1, still: !1 });
  }
  let w = o === "full" && (g.length > 0 || r.packetSpan !== null || c.pulse.length > 0);
  if (o === "full" && !w) {
    for (const [$, b] of c.objects)
      if (b.status === "busy" && c.drawn.has($)) {
        w = !0;
        break;
      }
  }
  return {
    common: e.commonFrame(n, i, r, o),
    loops: w,
    step: n,
    t: i,
    motion: o,
    objects: h,
    open: d,
    forms: m,
    highlight: y,
    packets: g,
    busyPhase: Sp(i, o)
  };
}
function Ds(t, e, n, s, r, o) {
  const i = e.state(n), a = e.settled(n, s, r, o), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: r, objects: a.objects, open: c, forms: br(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], busyPhase: 0 };
}
function Zp(t, e, n, s) {
  if (s === n.lasting) return n;
  const r = e.gate, o = r ? (p) => r(p, s) : null, i = ta(t, e, s), a = (p) => i.containers(p), c = Yn(t, n.objects, o, a), l = o ? Yn(t, n.objects, null, a) : c, u = e.drawn, h = u ? new Set([...c].filter((p) => u(p, s, c))) : c, f = e.region?.(n.camera, s) ?? null ?? (n.camera === "all" ? { kind: "all" } : { kind: "ids", ids: [...n.camera] });
  return { ...n, visible: c, placed: l, drawn: h, graph: i, region: f, emphasis: ea(n.focus, i, c), lasting: s };
}
function Lp(t, e) {
  const n = 1 - e, s = n * n * n, r = 3 * n * n * e, o = 3 * n * e * e, i = e * e * e;
  return { x: s * t[0].x + r * t[1].x + o * t[2].x + i * t[3].x, y: s * t[0].y + r * t[1].y + o * t[2].y + i * t[3].y };
}
class ca {
  points;
  lengths;
  length;
  constructor(e) {
    this.points = e.length > 0 ? e : [{ x: 0, y: 0 }], this.lengths = [0];
    let n = 0;
    for (let s = 1; s < this.points.length; s++) {
      const r = this.points[s - 1], o = this.points[s];
      n += Math.hypot(o.x - r.x, o.y - r.y), this.lengths.push(n);
    }
    this.length = n;
  }
  at(e) {
    const n = Math.max(0, Math.min(1, e)) * this.length;
    let s = 0, r = this.lengths.length - 1;
    for (; s < r - 1; ) {
      const h = s + r >> 1;
      (this.lengths[h] ?? 0) <= n ? s = h : r = h;
    }
    const o = this.points[s], i = this.points[r] ?? o, a = this.lengths[s] ?? 0, l = (this.lengths[r] ?? a) - a, u = l > 0 ? (n - a) / l : 0;
    return { point: { x: o.x + (i.x - o.x) * u, y: o.y + (i.y - o.y) * u }, angle: Math.atan2(i.y - o.y, i.x - o.x) };
  }
}
function la(t, e = 16) {
  const n = [];
  return t.forEach((s, r) => {
    for (let o = r === 0 ? 0 : 1; o <= e; o++) n.push(Lp(s, o / e));
  }), n;
}
function hn(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, s = -1 / 0, r = -1 / 0;
  for (const o of t)
    e = Math.min(e, o.x), n = Math.min(n, o.y), s = Math.max(s, o.x + o.width), r = Math.max(r, o.y + o.height);
  return { x: e, y: n, width: s - e, height: r - n };
}
function zt(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function Zt(t, e) {
  const n = Math.min(t.x + t.width, e.x + e.width) - Math.max(t.x, e.x), s = Math.min(t.y + t.height, e.y + e.height) - Math.max(t.y, e.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function Tn(t, e, n) {
  if (t === 0) return e >= 0;
  const s = e / t;
  if (t < 0) {
    if (s > n[1]) return !1;
    s > n[0] && (n[0] = s);
  } else {
    if (s < n[0]) return !1;
    s < n[1] && (n[1] = s);
  }
  return !0;
}
const ft = [0, 1];
function nn(t, e, n, s, r) {
  const o = r.x + r.width, i = r.y + r.height;
  if (t < r.x && n < r.x || t > o && n > o || e < r.y && s < r.y || e > i && s > i) return !1;
  const a = n - t, c = s - e;
  return ft[0] = 0, ft[1] = 1, !Tn(-a, t - r.x, ft) || !Tn(a, o - t, ft) || !Tn(-c, e - r.y, ft) || !Tn(c, i - e, ft) ? !1 : ft[1] - ft[0] > 0.02;
}
const Fs = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', ua = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', D = {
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
};
function Dp(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? ua : Fs}`;
}
function Fp(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const ha = "http://www.w3.org/2000/svg", vo = /* @__PURE__ */ new WeakMap();
function _(t) {
  return (Math.round(t * 100) / 100).toString();
}
function U(t, e, n) {
  let s = vo.get(t);
  s || (s = /* @__PURE__ */ new Map(), vo.set(t, s));
  const r = n === null ? null : typeof n == "number" ? _(n) : n, o = s.get(e);
  if (r === null) {
    if (o === void 0) return;
    s.delete(e), t.removeAttribute(e);
    return;
  }
  o !== r && (s.set(e, r), t.setAttribute(e, r));
}
function Y(t, e) {
  const n = e >= 0.999 ? 1 : e <= 1e-3 ? 0 : e;
  U(t, "opacity", n === 1 ? null : n), U(t, "visibility", n === 0 ? "hidden" : null);
}
function Up(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function j(t, e, n = {}, s) {
  const r = t.createElementNS(ha, e);
  for (const [o, i] of Object.entries(n)) U(r, o, i);
  return s && s.appendChild(r), r;
}
function Be(t, e, n = 1) {
  const s = `translate(${_(t)} ${_(e)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
function $e(t, e, n, s) {
  const r = { d: n };
  return s && (r.class = s), j(t, "path", r, e);
}
function Gp(t, e) {
  const n = j(t, "g", { class: "rv-kind" });
  switch (e) {
    case "service":
      $e(t, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), j(t, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      $e(t, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), $e(t, n, "M4.6 6.6H10");
      break;
    case "worker":
      $e(t, n, "M13 8A5 5 0 1 1 11.4 4.4"), $e(t, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      $e(t, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      j(t, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), $e(t, n, "M1.8 5.8H14.2");
      break;
    case "database":
      $e(t, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), $e(t, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      $e(t, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      j(t, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), $e(t, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      j(t, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), j(t, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), j(t, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      $e(t, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      j(t, "circle", { cx: 8, cy: 8, r: 6.2 }, n), $e(t, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      j(t, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function da(t, e) {
  const n = j(t, "g", { class: `rv-status rv-status-${e}` }), s = [];
  switch (e) {
    case "active":
      j(t, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      j(t, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let r = 0; r < 3; r++) s.push(j(t, "circle", { cx: -6 + r * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      j(t, "circle", { r: 8, class: "rv-chip" }, n), $e(t, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      j(t, "circle", { r: 8, class: "rv-chip-strong" }, n), $e(t, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      j(t, "circle", { r: 8, class: "rv-chip" }, n), $e(t, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function Xn(t, e) {
  const n = j(t, "g", { class: `rv-markglyph rv-markglyph-${e}` });
  switch (e) {
    case "added":
      j(t, "circle", { r: 7.5, class: "rv-chip-accent" }, n), $e(t, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      j(t, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), $e(t, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      j(t, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), $e(t, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function Wp(t) {
  const e = j(t, "g", { class: "rv-open-sign" });
  j(t, "circle", { r: 8, class: "rv-chip" }, e);
  for (const [n, s] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    j(t, "rect", { x: n, y: s, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, e);
  return e;
}
function Bp(t) {
  const e = j(t, "g", { class: "rv-chevron" });
  return j(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), $e(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const Hp = 0.35, dn = { height: 19, pad: 16, overhang: 8 };
function ls(t, e) {
  return Math.ceil(e.width(t, D.badge)) + dn.pad;
}
function jt(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function yr(t) {
  return 1 - (1 - Hp) * t.dim;
}
function Xt(t, e, n, s, r) {
  const o = Math.min(r, n / 2, s / 2);
  return `M${_(t + o)} ${_(e)}H${_(t + n - o)}A${_(o)} ${_(o)} 0 0 1 ${_(t + n)} ${_(e + o)}V${_(e + s - o)}A${_(o)} ${_(o)} 0 0 1 ${_(t + n - o)} ${_(e + s)}H${_(t + o)}A${_(o)} ${_(o)} 0 0 1 ${_(t)} ${_(e + s - o)}V${_(e + o)}A${_(o)} ${_(o)} 0 0 1 ${_(t + o)} ${_(e)}Z`;
}
function Rt(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const sn = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class fa {
  constructor(e, n, s = "rv-ring") {
    this.doc = e, this.parent = n, this.cls = s;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(e, n) {
    for (; this.paths.length < e.length; ) this.paths.push(j(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, r) => {
      const o = e[r];
      if (!o) {
        Y(s, 0);
        return;
      }
      const i = o.still ? sn.still : sn.start + sn.grow * o.phase, a = n(i);
      U(s, "d", a.d), U(s, "transform", a.transform ?? null), Y(s, (o.still ? sn.alphaStill : sn.alpha * (1 - o.phase)) * o.opacity);
    });
  }
}
class Wt {
  constructor(e, n, s, r) {
    this.doc = e, this.order = s, this.build = r, this.group = j(e, "g", {}, n);
  }
  doc;
  order;
  build;
  group;
  cache = /* @__PURE__ */ new Map();
  get(e) {
    let n = this.cache.get(e);
    if (!n) {
      const s = this.build(this.doc, e);
      if (!s) return null;
      n = s;
      const r = this.order.indexOf(e);
      let o = null, i = 1 / 0;
      for (const [a, c] of this.cache) {
        const l = this.order.indexOf(a);
        l > r && l < i && (o = c.element, i = l);
      }
      this.group.insertBefore(n.element, o), this.cache.set(e, n);
    }
    return n;
  }
  draw(e, n, s) {
    U(this.group, "transform", `${Be(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${_(n.rotate)})` : ""}`);
    const r = /* @__PURE__ */ new Map();
    e.from !== null && e.p < 1 && r.set(e.from, (r.get(e.from) ?? 0) + (1 - e.p)), e.to !== null && e.p > 0 && r.set(e.to, (r.get(e.to) ?? 0) + e.p);
    for (const [o, i] of this.cache) r.has(o) || Y(i.element, 0);
    for (const [o, i] of r) {
      const a = this.get(o);
      a && (Y(a.element, i), a.dots.forEach((c, l) => {
        const u = Math.sin(2 * Math.PI * (s - l * 0.16));
        U(c, "cy", s === 0 ? 0 : -1.6 * Math.max(0, u)), Y(c, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, u));
      }));
    }
  }
}
class pa {
  constructor(e, n, s) {
    this.env = s, this.group = j(e, "g", {}, n);
    for (let r = 0; r < 2; r++) {
      const o = j(e, "g", {}, this.group), i = j(e, "rect", { class: "rv-badge-box", height: dn.height, y: -19 / 2, rx: dn.height / 2 }, o), a = j(e, "text", { class: "rv-badge-text", "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, o);
      this.pills.push({ root: o, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(e, n) {
    U(this.group, "transform", Be(n.x, n.y, n.scale)), [
      [e.from, e.from === e.to ? 0 : 1 - e.p],
      [e.to, e.from === e.to ? 1 : e.p]
    ].forEach(([r, o], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (r === null || o <= 0) {
        Y(a.root, 0);
        return;
      }
      a.value !== r && (a.value = r, a.text.textContent = r, a.width = ls(r, this.env.measure));
      const c = n.align === "end" ? dn.overhang - a.width : -8;
      U(a.box, "x", c), U(a.box, "width", a.width), U(a.text, "x", c + a.width / 2), Y(a.root, o);
    });
  }
}
const Vp = new Set("iljtf.,;:'|!()[]{} "), Jp = new Set("mwMW@%");
function Kp(t) {
  return t === " " || Vp.has(t) ? 0.3 : Jp.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const Us = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const s of t) n += Kp(s);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function qp(t) {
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
  if (!e) return Us;
  const n = e, s = /* @__PURE__ */ new Map();
  return {
    width(r, o) {
      const i = Dp(o), a = `${i}\0${r}`, c = s.get(a);
      if (c !== void 0) return c;
      n.font = i;
      const l = n.measureText(r).width;
      return s.set(a, l), l;
    }
  };
}
function $t(t, e, n, s) {
  const r = t.split(/\s+/).filter((a) => a.length > 0);
  if (r.length === 0) return [""];
  const o = [];
  let i = "";
  for (const a of r) {
    const c = i === "" ? a : `${i} ${a}`;
    if (i === "" || s.width(c, e) <= n) {
      i = c;
      continue;
    }
    o.push(i), i = a;
  }
  return i !== "" && o.push(i), o;
}
function Gs(t, e, n) {
  let s = 0;
  for (const r of t) s = Math.max(s, n.width(r, e));
  return s;
}
class ot {
  constructor(e, n, s, r, o) {
    this.doc = e, this.font = r, this.measure = o, this.group = j(e, "g", {}, n), this.text = j(e, "text", { class: s, "dominant-baseline": "central" }, this.group);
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
      for (this.current = e, this.lines = e === null ? [] : $t(e, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(j(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, r) => Up(s, this.lines[r] ?? ""));
    }
    U(this.text, "text-anchor", n.anchor), this.spans.forEach((s, r) => {
      U(s, "x", n.x), U(s, "y", n.y + r * n.line + n.line / 2);
    }), this.layout = n;
  }
  layout = null;
  strike(e, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(j(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((r, o) => {
        const i = this.widths[o] ?? 0;
        if (o >= this.lines.length || e <= 0) {
          Y(r, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - i / 2 : s.x - i, c = s.y + o * s.line + s.line / 2 + 0.5;
        U(r, "x1", a - 1), U(r, "x2", a + i + 1), U(r, "y1", c), U(r, "y2", c), Y(r, e);
      });
    }
  }
  opacity(e) {
    Y(this.group, e);
  }
  fill(e) {
    U(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const Ge = { length: 8, half: 4.6, back: 1 }, gt = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function ma(t, e, n) {
  const s = (o) => ({ x: o.x + e, y: o.y + n }), r = (o) => o ? { ...o, x: o.x + e, y: o.y + n } : null;
  return {
    segments: t.segments.map((o) => o.map(s)),
    mid: s(t.mid),
    axis: t.axis,
    label: r(t.label),
    labelAside: r(t.labelAside),
    end: s(t.end),
    endDirection: t.endDirection,
    start: s(t.start)
  };
}
function Yp(t) {
  const e = t.segments.map((m) => [...m]), n = e[e.length - 1], s = t.endDirection;
  n && (n[3] = { x: n[3].x - s.x * Ge.length, y: n[3].y - s.y * Ge.length }, n[2] = { x: n[2].x - s.x * Ge.length * 0.5, y: n[2].y - s.y * Ge.length * 0.5 });
  let r = "";
  e.forEach((m, y) => {
    y === 0 && (r += `M${_(m[0].x)} ${_(m[0].y)}`), r += `C${_(m[1].x)} ${_(m[1].y)} ${_(m[2].x)} ${_(m[2].y)} ${_(m[3].x)} ${_(m[3].y)}`;
  });
  const o = t.end, i = { x: o.x - s.x * (Ge.length + Ge.back), y: o.y - s.y * (Ge.length + Ge.back) }, a = { x: -s.y, y: s.x }, c = `M${_(o.x)} ${_(o.y)}L${_(i.x + a.x * Ge.half)} ${_(i.y + a.y * Ge.half)}L${_(i.x - a.x * Ge.half)} ${_(i.y - a.y * Ge.half)}Z`, l = la(t.segments, gt.samples);
  let u = 0, h = 1 / 0;
  l.forEach((m, y) => {
    const g = Math.hypot(m.x - t.mid.x, m.y - t.mid.y);
    g < h && (h = g, u = y);
  });
  const d = l[Math.max(0, u - 1)] ?? t.mid, f = l[Math.min(l.length - 1, u + 1)] ?? t.mid, p = new ca(l);
  return { samples: l, line: r, arrow: c, mid: t.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class ga {
  constructor(e, n, s, r, o, i, a, c = "rv-edge") {
    this.doc = e, this.id = s, this.route = r, this.style = o, this.labelBox = i, this.geometry = Yp(r), this.root = j(e, "g", { class: c, "data-id": s }, n), this.highlight = j(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = j(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: j(e, "path", { class: `rv-edge-line rv-s-${o}`, d: this.geometry.line }, this.root),
        arrow: j(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new ot(e, this.root, "rv-edge-label", D.edgeLabel, a.measure)), this.extra = j(e, "g", {}, this.root), this.mark = new Wt(e, this.root, vn, (l, u) => ({ element: Xn(l, u), dots: [] })), this.status = new Wt(e, this.root, Ki, (l, u) => u === "active" ? { element: Bp(l), dots: [] } : u === "error" || u === "off" ? da(l, u) : null);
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
    const s = typeof e == "number" ? e : e === void 0 || e === "idle" ? 0 : 1;
    return {
      x: Me(n.label.x, n.labelAside.x, s),
      y: Me(n.label.y, n.labelAside.y, s),
      width: n.label.width,
      height: n.label.height
    };
  }
  draw(e, n, s = 1) {
    const r = e.visible * yr(e) * s;
    if (Y(this.root, r), r <= 0) return;
    Y(this.highlight, n);
    const o = jt(e.status, "active");
    Rt(e.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, U(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), U(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), U(m.line, "style", o > 0 ? `stroke-width: ${_((this.style === "data" ? gt.dataWidth : gt.width) + gt.activeExtra * o)}px` : null), Y(m.line, f), Y(m.arrow, f));
    });
    const i = jt(e.mark, "removed"), a = this.labelRect(1 - jt(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    Rt(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const y = this.route.axis === "horizontal", g = this.labelBox?.textWidth ?? a.width, w = y ? a.x + c + (a.width - c - g) / 2 : a.x + c;
      m.set(d, { x: w, y: a.y, anchor: "start", width: g + 1, line: D.edgeLabel.line }), m.opacity(f), m.strike(i);
    });
    const l = a ? { x: a.x + gt.markInset, y: a.y + D.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? gt.glyphScale : 1 }, 0);
    const u = this.geometry.mid;
    for (this.status.draw(e.status, { x: u.x, y: u.y, scale: gt.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(j(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const h = gt.halo;
    this.rings.forEach((d, f) => {
      const p = e.pulses[f];
      if (!p) {
        Y(d, 0);
        return;
      }
      U(d, "style", `stroke-width: ${_(p.still ? h.still : h.start + h.grow * p.phase)}px`), Y(d, (p.still ? h.alphaStill : h.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const je = {
  width: 1280,
  height: 720,
  pad: 36,
  maxScale: 1.35,
  minText: 11
}, T = {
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
function bo(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const f of t) n.set(f, []);
  for (const f of e) n.get(f.from)?.push(f);
  const s = /* @__PURE__ */ new Set(), r = /* @__PURE__ */ new Map();
  for (const f of t) {
    if (r.get(f)) continue;
    const p = [{ id: f, next: 0 }];
    for (r.set(f, 1); p.length > 0; ) {
      const m = p[p.length - 1], y = n.get(m.id) ?? [];
      if (m.next >= y.length) {
        r.set(m.id, 2), p.pop();
        continue;
      }
      const g = y[m.next++], w = r.get(g.to) ?? 0;
      w === 1 ? s.add(g.id) : w === 0 && (r.set(g.to, 1), p.push({ id: g.to, next: 0 }));
    }
  }
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const f of t)
    o.set(f, []), i.set(f, []);
  for (const f of e) {
    const [p, m] = s.has(f.id) ? [f.to, f.from] : [f.from, f.to];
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
  for (let f = 0; f < T.balancePasses; f++) {
    const p = f % 2 === 0 ? l.slice().reverse() : l;
    for (const m of p) {
      const y = i.get(m) ?? [], g = o.get(m) ?? [];
      if (y.length === 0 && g.length === 0) continue;
      const w = y.length > 0 ? Math.max(...y.map((k) => h.get(k) ?? 0)) + 1 : -1 / 0, $ = g.length > 0 ? Math.min(...g.map((k) => h.get(k) ?? 0)) - 1 : 1 / 0;
      if (w > $) continue;
      const b = [...y.map((k) => (h.get(k) ?? 0) + 1), ...g.map((k) => (h.get(k) ?? 0) - 1)].sort((k, z) => k - z), x = b[Math.floor((b.length - 1) / 2)] ?? 0;
      h.set(m, Math.min($, Math.max(w, x)));
    }
  }
  const d = Math.min(0, ...h.values());
  for (const [f, p] of h) h.set(f, p - d);
  return { rank: h, reversed: s };
}
function va(t, e = "units") {
  const n = t.nodes.map((S) => S.id), s = new Set(n), r = new Set(t.groups.map((S) => S.id)), o = /* @__PURE__ */ new Map();
  for (const S of t.nodes) o.set(S.id, e === "units" && S.group !== null && r.has(S.group) ? `g:${S.group}` : `n:${S.id}`);
  const i = t.edges.filter((S) => s.has(S.from) && s.has(S.to) && S.from !== S.to), a = [], c = /* @__PURE__ */ new Set();
  for (const S of t.nodes) {
    const R = o.get(S.id);
    c.has(R) || (c.add(R), a.push(R));
  }
  const l = [];
  for (const S of i) {
    const R = o.get(S.from), Z = o.get(S.to);
    R !== Z && l.push({ id: S.id, from: R, to: Z });
  }
  const u = bo(a, l), h = /* @__PURE__ */ new Set();
  for (const S of l)
    h.add(S.from), h.add(S.to);
  const d = a.filter((S) => !h.has(S));
  if (d.length > 1) {
    const S = Math.max(0, ...[...u.rank].filter(([Z]) => h.has(Z)).map(([, Z]) => Z)) + 1, R = h.size > 0 ? S : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((Z, W) => u.rank.set(Z, W % Math.max(1, R)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const S of a) {
    const R = t.nodes.filter((B) => o.get(B.id) === S).map((B) => B.id), Z = new Set(R), W = i.filter((B) => Z.has(B.from) && Z.has(B.to)).map((B) => ({ id: B.id, from: B.from, to: B.to })), te = bo(R, W);
    let V = 0;
    for (const B of R) {
      const ne = te.rank.get(B) ?? 0;
      p.set(B, ne), V = Math.max(V, ne);
    }
    f.set(S, V + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const S of a) {
    const R = u.rank.get(S) ?? 0;
    m.set(R, Math.max(m.get(R) ?? 1, f.get(S) ?? 1));
  }
  const y = /* @__PURE__ */ new Map(), g = [];
  let w = 0;
  for (const S of [...m.keys()].sort((R, Z) => R - Z))
    y.set(S, w), w > 0 && g.push(w), w += m.get(S) ?? 1;
  const $ = /* @__PURE__ */ new Map();
  for (const S of n) {
    const R = o.get(S);
    $.set(S, (y.get(u.rank.get(R) ?? 0) ?? 0) + (p.get(S) ?? 0));
  }
  const b = /* @__PURE__ */ new Set();
  for (const S of i) ($.get(S.from) ?? 0) > ($.get(S.to) ?? 0) && b.add(S.id);
  const x = Math.max(0, w - 1);
  if (e === "units") return { rank: $, reversed: b, breaks: g, maxRank: x };
  const k = /* @__PURE__ */ new Map();
  for (const S of t.nodes) {
    if (S.group === null || !r.has(S.group)) continue;
    const R = $.get(S.id) ?? 0, Z = k.get(S.group);
    k.set(S.group, Z ? [Math.min(Z[0], R), Math.max(Z[1], R)] : [R, R]);
  }
  const z = [];
  for (let S = 1; S <= x; S++) [...k.values()].some(([R, Z]) => R < S && S <= Z) || z.push(S);
  return { rank: $, reversed: b, breaks: z, maxRank: x };
}
function Tt(t, e) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(t) && n(e) ? T.nodeGap : n(t) || n(e) ? (T.nodeGap + T.dummyGap) / 2 : T.dummyGap;
}
function Xp(t) {
  const e = t.right, n = [], s = /* @__PURE__ */ new Map(), r = new Set(t.groups.map((v) => v.id));
  for (const { node: v, layer: O } of t.nodes) {
    const A = e ? v.height : v.width, P = { key: `n:${v.id}`, kind: "node", layer: O, c: A, m: e ? v.width : v.height, anchor: A / 2, group: v.group !== null && r.has(v.group) ? v.group : null, node: v, pos: 0, offset: 0 };
    n.push(P), s.set(P.key, P);
  }
  for (const v of t.anchors) {
    const O = Math.max(T.thin, T.corridorShare * v.corridor), A = { key: v.key, kind: "anchor", layer: v.layer, c: O, m: 0, anchor: O / 2, group: null, pos: 0, offset: 0, ...v.pin ? { pin: v.pin } : {} };
    n.push(A), s.set(A.key, A);
  }
  const o = /* @__PURE__ */ new Map();
  for (const v of n) {
    if (v.group === null) continue;
    const O = o.get(v.group);
    o.set(v.group, O ? { first: Math.min(O.first, v.layer), last: Math.max(O.last, v.layer) } : { first: v.layer, last: v.layer });
  }
  const i = Math.min(0, ...n.map((v) => v.layer));
  for (const v of t.groups)
    o.has(v.id) || (n.push({ key: `h:${v.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: v.id, pos: 0, offset: 0 }), o.set(v.id, { first: i, last: i }));
  const a = [];
  for (const v of t.edges) {
    const O = s.get(v.from), A = s.get(v.to);
    if (!O || !A || O.layer >= A.layer) continue;
    const P = v.edge, L = O.group, I = A.group, C = O.layer, X = A.layer, Q = (C + X) / 2;
    let fe = C + 1;
    for (let oe = C + 1; oe < X; oe += 2) Math.abs(oe - Q) < Math.abs(fe - Q) && (fe = oe);
    const we = [O];
    let Ce = null, tt = null;
    const ze = Math.max(T.lineHalf, T.corridorShare * 0.5 * P.corridor);
    for (let oe = C + 1; oe < X; oe++) {
      let Te = null;
      const _t = L !== null ? o.get(L) : void 0, dt = I !== null ? o.get(I) : void 0;
      if (L !== null && L === I) Te = L;
      else {
        const Ze = _t !== void 0 && oe <= _t.last, en = dt !== void 0 && oe >= dt.first;
        Ze && en ? Te = oe - C <= X - oe ? L : I : Ze ? Te = L : en && (Te = I);
      }
      let nt;
      if (oe === fe && v.labelled && P.label) {
        const Ze = P.labelGap + P.statusRoom;
        nt = e ? { key: `l:${P.id}`, kind: "label", layer: oe, c: P.label.height + Ze + ze, m: P.label.width + 2 * T.labelPadMain, anchor: P.label.height + Ze, group: Te, pos: 0, offset: 0 } : { key: `l:${P.id}`, kind: "label", layer: oe, c: ze + Ze + P.label.width, m: P.label.height + 2 * T.labelPadMain, anchor: ze, group: Te, pos: 0, offset: 0 }, Ce = nt;
      } else {
        const Ze = Math.max(T.thin, T.corridorShare * P.corridor);
        nt = { key: `d:${P.id}:${String(oe)}`, kind: "dummy", layer: oe, c: Ze, m: 0, anchor: Ze / 2, group: Te, pos: 0, offset: 0 };
      }
      oe === fe && (tt = nt), n.push(nt), we.push(nt);
    }
    we.push(A), a.push({ id: P.id, edge: P, elements: we, labelEl: Ce, midEl: tt ?? O });
  }
  const c = new Map(t.groups.map((v) => [v.id, v.labelWidth])), l = t.flip === !0 && !e, u = e || l ? 0 : T.groupHeader, h = l ? T.groupHeader : 0;
  if (!e)
    for (const [v, O] of o) {
      const A = l ? a.some((L) => L.elements.some((I, C) => C + 1 < L.elements.length && I.layer === O.last && I.group === v && L.elements[C + 1].group !== v)) : a.some((L) => L.elements.some((I, C) => C > 0 && I.layer === O.first && I.group === v && L.elements[C - 1].group !== v)), P = l ? O.last : O.first;
      A && n.push({ key: `t:${v}`, kind: "title", layer: P, c: c.get(v) ?? 0, m: 0, anchor: 0, group: v, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((v) => v.layer)), f = Math.max(...n.map((v) => v.layer));
  for (const [v, O] of o)
    for (let A = O.first; A <= O.last; A++)
      n.some((P) => P.layer === A && P.group === v) || n.push({ key: `h:${v}:${String(A)}`, kind: "hold", layer: A, c: 0, m: 0, anchor: 0, group: v, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const v of n) p[v.layer - d]?.push(v);
  const m = (v) => v - d, y = /* @__PURE__ */ new Map(), g = /* @__PURE__ */ new Map(), w = /* @__PURE__ */ new Map(), $ = (v, O, A) => {
    let P = w.get(v);
    P || (P = /* @__PURE__ */ new Map(), w.set(v, P)), P.set(O, A);
  };
  for (const v of a)
    for (let O = 0; O + 1 < v.elements.length; O++) {
      const A = v.elements[O], P = v.elements[O + 1];
      g.set(A, [...g.get(A) ?? [], P]), y.set(P, [...y.get(P) ?? [], A]);
      const L = A.kind !== "node" && P.kind !== "node" ? 8 : A.kind !== "node" || P.kind !== "node" ? 2 : 1;
      $(A, P, L), $(P, A, L);
    }
  const b = t.nodes.map(({ node: v }) => s.get(`n:${v.id}`)).filter((v) => v !== void 0);
  nm(p, y, g, b, a);
  const x = /* @__PURE__ */ new Map();
  for (const [v, O] of o) x.set(v, { group: v, first: O.first, last: O.last, members: n.filter((A) => A.group === v), size: 0, top: 0 });
  rm(p, a, x, m), om(a);
  for (const v of x.values()) im(v, p, m, y, g, w, e, c.get(v.group) ?? 0);
  am(p, x, y, g, w);
  const k = (v) => {
    if (v.group !== null) {
      const O = x.get(v.group);
      if (O) return O.top + v.offset;
    }
    return v.pos;
  };
  cm(a, p, m, x, k);
  const z = lm(a, k), S = /* @__PURE__ */ new Map();
  for (const v of a) {
    const O = v.elements[0], A = v.elements[v.elements.length - 1], P = [{ layer: O.layer, m: 0, c: z.get(`out:${v.id}`) ?? k(O) + O.anchor, el: O, side: "start" }];
    for (let L = 1; L + 1 < v.elements.length; L++) {
      const I = v.elements[L], C = k(I) + I.anchor;
      I.kind === "label" ? P.push({ layer: I.layer, m: 0, c: C, el: I, side: "start" }, { layer: I.layer, m: 0, c: C, el: I, side: "end" }) : P.push({ layer: I.layer, m: 0, c: C, el: I, side: "through" });
    }
    P.push({ layer: A.layer, m: 0, c: z.get(`in:${v.id}`) ?? k(A) + A.anchor, el: A, side: "end" });
    for (let L = 1; L < P.length; L++) {
      const I = P[L], C = P[L - 1];
      (I.el.kind === "dummy" && Math.abs(I.c - C.c) < T.snap || Math.abs(I.c - C.c) < 0.5) && (I.c = C.c);
    }
    for (let L = P.length - 2; L > 0; L--) {
      const I = P[L], C = P[L + 1];
      I.el.kind === "dummy" && Math.abs(I.c - C.c) < T.snap && (I.c = C.c);
    }
    for (let L = 1; L < P.length; L++) {
      const I = P[L], C = P[L - 1];
      I.el.kind === "node" && Math.abs(I.c - C.c) < 2 && (I.c = C.c);
    }
    S.set(v.id, P);
  }
  const R = [];
  for (const [v, O] of S)
    for (let A = 0; A + 1 < O.length; A++) {
      const P = O[A], L = O[A + 1];
      P.layer === L.layer || Math.abs(P.c - L.c) < 0.5 || R.push({ chain: v, index: A, layer: P.layer, a: P, b: L, lo: 0, hi: 0, lane: 0 });
    }
  const Z = /* @__PURE__ */ new Map();
  for (const v of R) Z.set(v.layer, [...Z.get(v.layer) ?? [], v]);
  const W = /* @__PURE__ */ new Map(), te = (v, O) => v.el.kind === "node" ? O === "start" ? T.startClear : T.endClear : v.el.kind === "label" ? T.corner : 0;
  for (const [v, O] of Z) {
    const A = Qp(O.map((L) => [Math.min(L.a.c, L.b.c) - T.laneGap / 2, Math.max(L.a.c, L.b.c) + T.laneGap / 2]));
    let P = Math.max(...O.map((L) => te(L.a, "start") + te(L.b, "end"))) + 2 * T.corner + (A - 1) * T.laneGap;
    for (const L of x.values())
      L.last === v && (P += T.groupPad + T.bendClear + h), L.first === v + 1 && (P += T.groupPad + T.bendClear + u);
    W.set(m(v + 1), P);
  }
  const V = p.map((v) => Math.max(0, ...v.map((O) => O.m))), B = /* @__PURE__ */ new Map(), ne = /* @__PURE__ */ new Map();
  for (const v of x.values())
    B.set(v.group, T.groupPad + u), ne.set(v.group, T.groupPad + h);
  const de = [...x.values()].map((v) => ({ ...v, first: m(v.first), last: m(v.last) })), re = [];
  for (const v of a) {
    const O = v.elements[0], A = v.elements[v.elements.length - 1], P = v.edge.run ?? 0;
    P > 0 && O.kind === "node" && A.kind === "node" && re.push({ a: m(O.layer), b: m(A.layer), half: (O.m + A.m) / 2, run: P });
  }
  let se = xo(p, V, de, B, ne, e, W, re);
  if (e) {
    let v = !1;
    for (const O of de) {
      const A = wo(O, se, V, ne) - yo(O, se, V, B), P = (c.get(O.group) ?? 0) + 2 * T.groupPad;
      if (A < P) {
        const L = (P - A) / 2;
        B.set(O.group, (B.get(O.group) ?? 0) + L), ne.set(O.group, (ne.get(O.group) ?? 0) + L), v = !0;
      }
    }
    v && (se = xo(p, V, de, B, ne, e, W, re));
  }
  const J = (v) => se[m(v.layer)] ?? 0, ie = /* @__PURE__ */ new Map();
  for (const v of b) ie.set(v.node?.id ?? v.key, { m: J(v) - v.m / 2, c: k(v), mw: v.m, cw: v.c });
  const ye = /* @__PURE__ */ new Map();
  for (const v of de) {
    const O = yo(v, se, V, B), A = wo(v, se, V, ne);
    let P = 1 / 0, L = -1 / 0;
    for (const Q of v.members) {
      if (Q.kind === "hold" || Q.kind === "title") continue;
      const fe = se[m(Q.layer)] ?? 0;
      P = Math.min(P, fe - Q.m / 2), L = Math.max(L, fe + Q.m / 2);
    }
    let I = P === 1 / 0 ? O : P - T.groupPad - u, C = L === -1 / 0 ? A : L + T.groupPad + h;
    const X = e ? (c.get(v.group) ?? 0) + 2 * T.groupPad : 0;
    if (C - I < X) {
      const Q = (X - (C - I)) / 2;
      I = Math.max(O, I - Q), C = Math.min(A, Math.max(C + Q, I + X));
    }
    ye.set(v.group, { m: I, c: v.top, mw: C - I, cw: v.size });
  }
  for (const v of S.values())
    for (const O of v) {
      const A = O.el, P = J(A), L = A.node?.attach, I = O.c - k(A);
      A.kind === "node" ? O.m = O.side === "start" ? P + A.m / 2 - (L?.far(I, A.c) ?? 0) : P - A.m / 2 + (L?.near(I, A.c) ?? 0) : A.kind === "label" ? O.m = O.side === "start" ? P - A.m / 2 : P + A.m / 2 : O.m = P;
    }
  const ce = /* @__PURE__ */ new Map();
  for (const v of a) for (const O of v.elements) O.kind !== "node" && ce.set(O, v.id);
  const et = [...ye.values()];
  for (const v of R) {
    const O = Math.min(v.a.c, v.b.c) - T.bendClear, A = Math.max(v.a.c, v.b.c) + T.bendClear, P = (C, X) => X > O && C < A;
    let L = v.a.m, I = v.b.m;
    v.a.el.kind === "node" ? L = J(v.a.el) + v.a.el.m / 2 + T.startClear : v.a.el.kind === "label" && (L = v.a.m + T.corner), v.b.el.kind === "node" ? I = J(v.b.el) - v.b.el.m / 2 - T.endClear : v.b.el.kind === "label" && (I = v.b.m - T.corner);
    for (const C of p[m(v.a.layer)] ?? [])
      C === v.a.el || C.kind !== "node" && C.kind !== "label" || ce.get(C) === v.chain || P(k(C), k(C) + C.c) && (L = Math.max(L, J(C) + C.m / 2 + T.bendClear));
    for (const C of p[m(v.b.layer)] ?? [])
      C === v.b.el || C.kind !== "node" && C.kind !== "label" || ce.get(C) === v.chain || P(k(C), k(C) + C.c) && (I = Math.min(I, J(C) - C.m / 2 - T.bendClear));
    for (const C of et) {
      if (!P(C.c, C.c + C.cw)) continue;
      const X = C.m, Q = C.m + C.mw;
      X > v.a.m && X < v.b.m && (I = Math.min(I, X - T.bendClear)), Q > v.a.m && Q < v.b.m && (L = Math.max(L, Q + T.bendClear));
    }
    if (I - L < 2) {
      const C = (se[m(v.a.layer)] ?? 0) + (V[m(v.a.layer)] ?? 0) / 2, X = (se[m(v.b.layer)] ?? 0) - (V[m(v.b.layer)] ?? 0) / 2, Q = Math.min(v.b.m - 1, Math.max(v.a.m + 1, (C + X) / 2));
      L = Q - 1, I = Q + 1;
    }
    v.lo = L, v.hi = I;
  }
  for (const v of Z.values()) em(v);
  const ee = /* @__PURE__ */ new Map();
  for (const v of a) {
    const O = S.get(v.id) ?? [], A = /* @__PURE__ */ new Map();
    for (const ze of R) ze.chain === v.id && A.set(ze.index, ze.lane);
    const P = [];
    O.forEach((ze, oe) => {
      P.push({ m: ze.m, c: ze.c });
      const Te = A.get(oe), _t = O[oe + 1];
      Te !== void 0 && _t && P.push({ m: Te, c: ze.c }, { m: Te, c: _t.c });
    });
    const L = Dn(Ln(P));
    let I = null, C = null;
    const X = v.edge.label;
    if (X && v.labelEl) {
      const ze = J(v.labelEl), oe = k(v.labelEl) + v.labelEl.anchor;
      e ? (I = { m: ze - X.width / 2, c: oe - v.edge.labelGap - X.height, mw: X.width, cw: X.height }, C = { ...I, c: I.c - v.edge.statusRoom }) : (I = { m: ze - X.height / 2, c: oe + v.edge.labelGap, mw: X.height, cw: X.width }, C = { ...I, c: I.c + v.edge.statusRoom });
    }
    const Q = O[0], fe = O[O.length - 1], we = v.midEl, Ce = O.find((ze) => ze.el === we), tt = we === v.elements[0] || !Ce ? { m: Q.m, c: Q.c } : { m: J(we), c: Ce.c };
    ee.set(v.id, { cubics: L, first: { m: Q.m, c: Q.c }, last: { m: fe.m, c: fe.c }, label: I, labelAside: C, mid: tt });
  }
  let he = 1 / 0, M = -1 / 0, F = 1 / 0, q = -1 / 0;
  const H = (v) => {
    he = Math.min(he, v.m), M = Math.max(M, v.m + v.mw), F = Math.min(F, v.c), q = Math.max(q, v.c + v.cw);
  };
  for (const v of ie.values()) H(v);
  for (const v of ye.values()) H(v);
  for (const v of ee.values()) {
    for (const O of v.cubics) for (const A of O) H({ m: A.m, c: A.c, mw: 0, cw: 0 });
    v.label && H(v.label), v.labelAside && H(v.labelAside);
  }
  for (const v of p) for (const O of v) O.kind === "anchor" && H({ m: J(O), c: k(O), mw: 0, cw: O.c });
  return he === 1 / 0 && (he = 0, M = 0, F = 0, q = 0), { nodes: ie, groups: ye, chains: ee, extent: { m0: he, m1: M, c0: F, c1: q } };
}
function Qp(t) {
  const e = [];
  for (const [r, o] of t) e.push([r, 1], [o, -1]);
  e.sort((r, o) => r[0] - o[0] || r[1] - o[1]);
  let n = 0, s = 0;
  for (const [, r] of e)
    n += r, s = Math.max(s, n);
  return Math.max(1, s);
}
function em(t) {
  const e = (o) => [Math.min(o.a.c, o.b.c), Math.max(o.a.c, o.b.c)], n = t.slice().sort((o, i) => e(o)[0] - e(i)[0]), s = [];
  let r = -1 / 0;
  for (const o of n) {
    const [i, a] = e(o), c = s[s.length - 1];
    c && i < r + T.laneGap ? (c.push(o), r = Math.max(r, a)) : (s.push([o]), r = a);
  }
  for (const o of s) {
    const i = (f) => (f.a.c + f.b.c) / 2, a = o.filter((f) => f.b.c < f.a.c).sort((f, p) => i(f) - i(p)), c = o.filter((f) => f.b.c > f.a.c).sort((f, p) => i(p) - i(f)), l = [...a, ...c], u = Math.max(...l.map((f) => f.lo)), h = Math.min(...l.map((f) => f.hi)), d = l.length;
    if (d === 1 || h - u >= 0) {
      const f = Math.max(0, h - u), p = d > 1 ? Math.min(T.laneGap * 1.5, f / (d - 1)) : 0, m = (u + h) / 2;
      l.forEach((y, g) => {
        y.lane = d === 1 ? (y.lo + y.hi) / 2 : m + (g - (d - 1) / 2) * p;
      });
    } else
      for (const f of l) f.lane = (f.lo + f.hi) / 2;
  }
}
function Ln(t) {
  const e = [];
  for (const n of t) {
    const s = e[e.length - 1];
    s && Math.abs(s.m - n.m) < 0.01 && Math.abs(s.c - n.c) < 0.01 || e.push(n);
  }
  for (let n = e.length - 2; n > 0; n--) {
    const s = e[n - 1], r = e[n], o = e[n + 1], i = Math.hypot(o.m - s.m, o.c - s.c) || 1, a = Math.abs((r.m - s.m) * (o.c - s.c) - (r.c - s.c) * (o.m - s.m)) / i, c = (r.m - s.m) * (o.m - r.m) + (r.c - s.c) * (o.c - r.c);
    a < 0.05 && c >= 0 && e.splice(n, 1);
  }
  return e;
}
function yo(t, e, n, s) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (s.get(t.group) ?? 0);
}
function wo(t, e, n, s) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (s.get(t.group) ?? 0);
}
function xo(t, e, n, s, r, o, i, a = []) {
  const c = [], l = o ? T.minRankGapRight : T.minRankGapDown;
  let u = 0;
  for (let h = 0; h < t.length; h++) {
    if (h === 0) {
      c.push(0);
      continue;
    }
    let d = T.layerGap;
    const f = t[h]?.some((p) => p.kind === "node") ? h - 1 : h;
    d = Math.max(d, (l - (e[f] ?? 0)) / 2, i.get(h) ?? 0);
    for (const p of n)
      p.first === h && (d = Math.max(d, (s.get(p.group) ?? 0) + T.frameClear)), p.last === h - 1 && (d = Math.max(d, (r.get(p.group) ?? 0) + T.frameClear));
    u += (e[h - 1] ?? 0) / 2 + d + (e[h] ?? 0) / 2;
    for (const p of a) p.b === h && p.a < h && (u = Math.max(u, (c[p.a] ?? 0) + p.half + p.run));
    c.push(u);
  }
  return c;
}
function tm(t, e, n) {
  const s = t[n], r = t[n + 1];
  if (!s || !r || s.length === 0 || r.length === 0) return 0;
  const o = new Map(r.map((u, h) => [u, h])), i = [];
  for (const u of s) {
    const h = [];
    for (const d of e.get(u) ?? []) {
      const f = o.get(d);
      f !== void 0 && h.push(f);
    }
    h.sort((d, f) => d - f), i.push(...h);
  }
  const a = new Array(r.length + 1).fill(0);
  let c = 0, l = 0;
  for (const u of i) {
    let h = 0;
    for (let d = u + 1; d > 0; d -= d & -d) h += a[d] ?? 0;
    c += l - h;
    for (let d = u + 1; d <= r.length; d += d & -d) a[d] = (a[d] ?? 0) + 1;
    l++;
  }
  return c;
}
function ko(t, e) {
  let n = 0;
  for (let s = 0; s + 1 < t.length; s++) n += tm(t, e, s);
  return n;
}
function Pn(t, e) {
  let n = 0;
  for (const s of t) for (const r of e) s > r && n++;
  return n;
}
function nm(t, e, n, s, r) {
  const o = /* @__PURE__ */ new Map();
  let i = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const y = m.pop();
      if (o.has(y)) continue;
      o.set(y, i++);
      const g = n.get(y) ?? [];
      for (let w = g.length - 1; w >= 0; w--) m.push(g[w]);
    }
  };
  for (const p of t) for (const m of p) m.kind === "anchor" && (e.get(m)?.length ?? 0) === 0 && a(m);
  for (const p of s) (e.get(p)?.length ?? 0) === 0 && a(p);
  for (const p of s) a(p);
  for (const p of r) for (const m of p.elements) o.has(m) || o.set(m, i++);
  for (const p of t) for (const m of p) o.has(m) || o.set(m, i++);
  const c = /* @__PURE__ */ new Map(), l = (p) => {
    const m = /* @__PURE__ */ new Map();
    for (const y of t)
      for (const g of y) {
        if (g.group === null) continue;
        const w = m.get(g.group) ?? { sum: 0, n: 0 };
        w.sum += p(g), w.n += 1, m.set(g.group, w);
      }
    for (const [y, g] of m) c.set(y, g.sum / g.n);
  }, u = (p) => o.get(p) ?? 0;
  l(u);
  for (let p = 0; p < t.length; p++) t[p] = $o(t[p] ?? [], u, c);
  let h = t.map((p) => p.slice()), d = ko(t, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, y = /* @__PURE__ */ new Map();
    for (const b of t) b.forEach((x, k) => y.set(x, b.length > 1 ? k / (b.length - 1) : 0.5));
    const g = m ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const b of g) {
      const x = t[b] ?? [], k = (S) => {
        const Z = ((m ? e.get(S) : n.get(S)) ?? []).map((W) => y.get(W)).filter((W) => W !== void 0);
        return Z.length === 0 ? y.get(S) ?? 0 : Z.reduce((W, te) => W + te, 0) / Z.length;
      }, z = new Map(x.map((S) => [S, k(S)]));
      t[b] = $o(x, (S) => z.get(S) ?? 0, c), t[b]?.forEach((S, R, Z) => y.set(S, Z.length > 1 ? R / (Z.length - 1) : 0.5));
    }
    const w = /* @__PURE__ */ new Map();
    for (const b of t) b.forEach((x, k) => w.set(x, b.length > 1 ? k / (b.length - 1) : 0.5));
    l((b) => w.get(b) ?? 0), sm(t, e, n);
    const $ = ko(t, n);
    $ < d ? (d = $, h = t.map((b) => b.slice()), f = 0) : f++;
  }
  for (let p = 0; p < t.length; p++) t[p] = h[p] ?? [];
}
function sm(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of t) o.forEach((i, a) => s.set(i, a));
  const r = (o, i) => (i.get(o) ?? []).map((a) => s.get(a) ?? 0);
  for (let o = 0; o < 6; o++) {
    let i = !1;
    for (let a = 0; a < t.length; a++) {
      const c = t[a];
      if (c)
        for (let l = 0; l + 1 < c.length; l++) {
          const u = c[l], h = c[l + 1];
          if (u.group !== h.group || u.kind === "title" || h.kind === "title" || u.pin || h.pin) continue;
          const d = r(u, e), f = r(h, e), p = r(u, n), m = r(h, n), y = Pn(d, f) + Pn(p, m);
          Pn(f, d) + Pn(m, p) < y && (c[l] = h, c[l + 1] = u, s.set(u, l + 1), s.set(h, l), i = !0);
        }
    }
    if (!i) break;
  }
}
function $o(t, e, n) {
  const s = (h) => h.pin === "first" ? -1e9 : h.pin === "last" ? 1e9 : e(h), r = [], o = /* @__PURE__ */ new Map();
  for (const h of t) {
    if (h.group === null) {
      r.push({ key: s(h), els: [h], group: null });
      continue;
    }
    let d = o.get(h.group);
    d || (d = { key: 0, els: [], group: h.group }, o.set(h.group, d), r.push(d)), d.els.push(h);
  }
  const i = (h) => h.kind === "title" ? -1 / 0 : s(h);
  for (const h of o.values()) {
    h.els.sort((f, p) => i(f) - i(p));
    const d = h.els.filter((f) => f.kind !== "title");
    h.key = d.length > 0 ? d.reduce((f, p) => f + s(p), 0) / d.length : 0;
  }
  const a = r.map((h, d) => ({ entry: h, index: d }));
  a.sort((h, d) => h.entry.key - d.entry.key || h.index - d.index);
  const c = a.map((h) => h.entry), l = c.map((h, d) => h.group !== null ? d : -1).filter((h) => h >= 0), u = c.filter((h) => h.group !== null).sort((h, d) => (n.get(h.group ?? "") ?? 0) - (n.get(d.group ?? "") ?? 0) || (h.group ?? "").localeCompare(d.group ?? ""));
  return l.forEach((h, d) => {
    c[h] = u[d];
  }), c.flatMap((h) => h.els);
}
function rm(t, e, n, s) {
  for (const r of n.values())
    for (const o of e) {
      const i = o.elements.filter((l) => l.group !== r.group && l.layer >= r.first && l.layer <= r.last && l.kind !== "node");
      if (i.length < 2) continue;
      const a = (l) => {
        const u = t[s(l.layer)] ?? [], h = u.indexOf(l), d = u.findIndex((f) => f.group === r.group);
        return d < 0 || h < 0 ? null : h < d ? "before" : "after";
      }, c = a(i[0]);
      if (c !== null)
        for (const l of i.slice(1)) {
          const u = a(l);
          if (u === c || u === null) continue;
          const h = t[s(l.layer)] ?? [];
          if (h.splice(h.indexOf(l), 1), c === "before") h.splice(h.findIndex((d) => d.group === r.group), 0, l);
          else {
            let d = -1;
            h.forEach((f, p) => {
              f.group === r.group && (d = p);
            }), h.splice(d + 1, 0, l);
          }
        }
    }
}
function ba(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(T.portEdge, n.nearStart), Math.max(T.portEdge, n.nearEnd)] : [Math.max(T.portEdge, n.farStart), Math.max(T.portEdge, n.farEnd)] : [T.portEdge, T.portEdge];
}
function ya(t, e) {
  return Math.max(T.portGap, Math.min(T.portCorridorMax, t + e));
}
function om(t) {
  const e = /* @__PURE__ */ new Map(), n = (s, r, o) => {
    const i = e.get(s) ?? { near: [], far: [] };
    i[r].push(o), e.set(s, i);
  };
  for (const s of t) {
    const r = s.elements[0], o = s.elements[s.elements.length - 1];
    r.kind === "node" && n(r, "far", s.edge.corridor), o.kind === "node" && n(o, "near", s.edge.corridor);
  }
  for (const [s, r] of e) {
    let o = s.c;
    for (const i of ["near", "far"]) {
      const a = r[i], c = a.length;
      if (c < 1 || s.node?.span) continue;
      const [l, u] = ba(s.node, i), h = Math.max(0, ...a);
      o = Math.max(o, l + u + (c - 1) * ya(h, h) + (c > 1 ? 0 : 2 * T.portEdge));
    }
    o > s.c + 0.01 && (s.c = Math.ceil(o / 2) * 2, s.anchor = s.c / 2);
  }
}
function im(t, e, n, s, r, o, i, a) {
  const c = new Set(t.members), l = [];
  for (let w = t.first; w <= t.last; w++) l.push((e[n(w)] ?? []).filter(($) => c.has($)));
  for (const w of l) {
    let $ = 0;
    w.forEach((b, x) => {
      x > 0 && ($ += Tt(w[x - 1], b)), b.offset = $, $ += b.c;
    });
  }
  for (let w = 0; w < 30; w++) {
    const $ = w % 2 === 0 ? l : l.slice().reverse();
    for (const b of $)
      b.forEach((x, k) => {
        if (x.kind === "title") return;
        const z = [...s.get(x) ?? [], ...r.get(x) ?? []].filter((V) => c.has(V));
        let S = x.offset;
        if (z.length > 0) {
          let V = 0, B = 0;
          for (const ne of z) {
            const de = o.get(x)?.get(ne) ?? 1;
            V += de * (ne.offset + ne.anchor), B += de;
          }
          S = V / B - x.anchor;
        }
        const R = b[k - 1], Z = b[k + 1], W = R ? R.offset + R.c + Tt(R, x) : -1 / 0, te = Z ? Z.offset - x.c - Tt(x, Z) : 1 / 0;
        x.offset = Math.min(Math.max(S, W), Math.max(W, te));
      });
  }
  const u = l.find((w) => w.some(($) => $.kind === "title")), h = u?.find((w) => w.kind === "title");
  if (u && h) {
    const w = t.members.filter((x) => x.kind !== "hold" && x.kind !== "title");
    h.offset = w.length > 0 ? Math.min(...w.map((x) => x.offset)) : 0;
    let $ = h.offset + h.c, b = h;
    for (const x of u)
      x === h || x.kind === "hold" || (x.offset = Math.max(x.offset, $ + Tt(b, x)), $ = x.offset + x.c, b = x);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const w of t.members)
    w.kind !== "hold" && (d = Math.min(d, w.offset), f = Math.max(f, w.offset + w.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = T.groupPad + (i ? T.groupHeader : 0);
  let m = f - d;
  const y = i ? T.groupHeader : a;
  let g = 0;
  m < y && (g = (y - m) / 2, m = y);
  for (const w of t.members) w.offset = w.kind === "hold" ? p + g : w.offset - d + p + g;
  t.size = p + m + T.groupPad;
}
function am(t, e, n, s, r) {
  const o = [], i = /* @__PURE__ */ new Map();
  for (const g of e.values()) {
    const w = { kind: "block", block: g, top: 0 };
    o.push(w);
    for (const $ of g.members) i.set($, w);
  }
  for (const g of t)
    for (const w of g) {
      if (i.has(w)) continue;
      const $ = { kind: "el", el: w, top: 0 };
      o.push($), i.set(w, $);
    }
  const a = (g) => g.kind === "el" ? g.el.c : g.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const g of o)
    c.set(g, /* @__PURE__ */ new Map()), l.set(g, /* @__PURE__ */ new Map());
  for (const g of t)
    for (let w = 0; w + 1 < g.length; w++) {
      const $ = g[w], b = g[w + 1], x = i.get($), k = i.get(b);
      if (x === k) continue;
      const z = x.kind === "block" || k.kind === "block" ? T.blockGap : Tt($, b), S = l.get(x)?.get(k) ?? -1 / 0;
      z > S && (l.get(x)?.set(k, z), c.get(k)?.set(x, z));
    }
  const u = new Map(o.map((g) => [g, c.get(g)?.size ?? 0])), h = o.filter((g) => u.get(g) === 0), d = [];
  for (; h.length > 0; ) {
    const g = h.shift();
    d.push(g);
    for (const w of l.get(g)?.keys() ?? []) {
      const $ = (u.get(w) ?? 0) - 1;
      u.set(w, $), $ === 0 && h.push(w);
    }
  }
  if (d.length < o.length) {
    const g = new Set(d);
    for (const w of o) g.has(w) || d.push(w);
  }
  for (const g of d) {
    let w = 0;
    for (const [$, b] of c.get(g) ?? []) w = Math.max(w, $.top + a($) + b);
    g.top = w;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [g, w] of i) f.set(g, w.kind === "block" ? g.offset + g.anchor : g.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const g of o) {
    const w = [], $ = g.kind === "el" ? [g.el] : g.block.members;
    for (const b of $)
      for (const x of [...n.get(b) ?? [], ...s.get(b) ?? []]) {
        const k = i.get(x);
        !k || k === g || w.push({ own: f.get(b) ?? 0, other: k, otherRel: f.get(x) ?? 0, w: r.get(b)?.get(x) ?? 1 });
      }
    p.set(g, w);
  }
  const m = /* @__PURE__ */ new Map();
  for (const g of o) m.set(g, { preds: [...c.get(g) ?? []], succs: [...l.get(g) ?? []] });
  const y = d.slice().reverse();
  for (let g = 0; g < 60; g++) {
    const w = g % 2 === 0 ? d : y;
    let $ = 0;
    for (const b of w) {
      const x = p.get(b) ?? [];
      if (x.length === 0) continue;
      let k = 0, z = 0;
      for (const V of x)
        k += V.w * (V.other.top + V.otherRel - V.own), z += V.w;
      const S = k / z;
      let R = -1 / 0, Z = 1 / 0;
      const W = m.get(b);
      for (const [V, B] of W?.preds ?? []) R = Math.max(R, V.top + a(V) + B);
      for (const [V, B] of W?.succs ?? []) Z = Math.min(Z, V.top - a(b) - B);
      R > Z && (Z = R);
      const te = Math.min(Math.max(S, R), Z);
      $ = Math.max($, Math.abs(te - b.top)), b.top = te;
    }
    if ($ < 0.05 && g > 4) break;
  }
  for (const g of o)
    g.kind === "el" ? g.el.pos = g.top : g.block.top = g.top;
}
function cm(t, e, n, s, r) {
  const o = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? s.get(l.group) : void 0;
    return h ? h.top + h.size + T.blockGap : r(l) + l.c + Tt(l, u);
  }, i = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? s.get(l.group) : void 0;
    return h ? h.top - T.blockGap : r(l) - Tt(u, l);
  }, a = (l, u) => {
    const h = e[n(l.layer)] ?? [], d = h.indexOf(l), f = h[d - 1], p = h[d + 1], m = r(l) + u;
    if (f && o(f, l) > m + 0.01 || p && m + l.c > i(p, l) + 0.01) return !1;
    const y = l.group !== null ? s.get(l.group) : void 0;
    if (y) {
      const g = l.offset + u;
      if (g < T.groupPad - 0.01 || g + l.c > y.size - T.groupPad + 0.01) return !1;
      l.offset = g;
    } else l.pos += u;
    return !0;
  }, c = (l) => l.kind === "node" ? r(l) + (l.node?.attach?.centre(l.c) ?? l.c / 2) : r(l) + l.anchor;
  for (let l = 0; l < 3; l++)
    for (const u of t)
      for (let h = 1; h + 1 < u.elements.length; h++) {
        const d = u.elements[h];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = r(d) + d.anchor, p = [c(u.elements[h - 1]) - f, c(u.elements[h + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < T.straightReach).sort((m, y) => Math.abs(m) - Math.abs(y));
        for (const m of p) if (a(d, m)) break;
      }
}
function lm(t, e) {
  const n = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), r = (o, i, a, c, l) => {
    let u = s.get(o);
    u || (u = /* @__PURE__ */ new Map(), s.set(o, u)), u.set(i, [...u.get(i) ?? [], { key: a, other: c, corridor: l }]);
  };
  for (const o of t) {
    const i = o.elements[0], a = o.elements[o.elements.length - 1], c = o.elements[1], l = o.elements[o.elements.length - 2];
    i.kind === "node" && r(i, "far", `out:${o.id}`, e(c) + c.anchor, o.edge.corridor), a.kind === "node" && r(a, "near", `in:${o.id}`, e(l) + l.anchor, o.edge.corridor);
  }
  for (const [o, i] of s)
    for (const [a, c] of i) {
      c.sort((z, S) => z.other - S.other || z.key.localeCompare(S.key));
      const l = e(o), [u, h] = ba(o.node, a), d = o.node?.span?.(a, o.c), f = l + (d ? d[0] : u), p = l + (d ? d[1] : o.c - h), m = Math.min(Math.max(f, l + (o.node?.attach?.centre(o.c) ?? o.c / 2)), Math.max(f, p)), y = c.length;
      if (y === 1) {
        const z = c[0];
        n.set(z.key, m);
        continue;
      }
      const g = [];
      for (let z = 0; z + 1 < y; z++) g.push(Math.max(T.portSpread, ya(c[z].corridor, c[z + 1].corridor)));
      const w = g.reduce((z, S) => z + S, 0), $ = w > 0 ? Math.min(1, Math.max(0, p - f) / w) : 0, b = w * $;
      let x = m - b / 2;
      x < f && (x = f), x + b > p && (x = Math.max(f, p - b));
      let k = x;
      c.forEach((z, S) => {
        n.set(z.key, k), k += (g[S] ?? 0) * $;
      });
    }
  return n;
}
function Mo(t, e) {
  return [t, { m: t.m + (e.m - t.m) / 3, c: t.c + (e.c - t.c) / 3 }, { m: t.m + 2 * (e.m - t.m) / 3, c: t.c + 2 * (e.c - t.c) / 3 }, e];
}
const In = 0.5523;
function Dn(t) {
  const e = [];
  if (t.length < 2) return e;
  let n = t[0];
  for (let s = 1; s < t.length; s++) {
    const r = t[s], o = t[s + 1];
    if (!o) {
      Math.hypot(r.m - n.m, r.c - n.c) > 0.01 && e.push(Mo(n, r));
      break;
    }
    const i = t[s - 1], a = Math.hypot(r.m - i.m, r.c - i.c), c = Math.hypot(o.m - r.m, o.c - r.c), l = Math.min(T.corner, a / 2, c / 2), u = { m: (r.m - i.m) / (a || 1), c: (r.c - i.c) / (a || 1) }, h = { m: (o.m - r.m) / (c || 1), c: (o.c - r.c) / (c || 1) }, d = { m: r.m - u.m * l, c: r.c - u.c * l }, f = { m: r.m + h.m * l, c: r.c + h.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(Mo(n, d)), l > 0.01 && e.push([d, { m: d.m + u.m * l * In, c: d.c + u.c * l * In }, { m: f.m - h.m * l * In, c: f.c - h.c * l * In }, f]), n = f;
  }
  return e;
}
function Ws(t, e) {
  return Math.max(0, t.bands.findIndex(([n, s]) => e >= n && e <= s));
}
function um(t) {
  const e = t.extent.m0 + t.extent.m1, n = (o) => ({ m: e - o.m, c: o.c }), s = (o) => ({ ...o, m: e - o.m - o.mw }), r = /* @__PURE__ */ new Map();
  for (const [o, i] of t.chains)
    r.set(o, {
      cubics: i.cubics.map((a) => a.map(n)),
      first: n(i.first),
      last: n(i.last),
      label: i.label ? s(i.label) : null,
      labelAside: i.labelAside ? s(i.labelAside) : null,
      mid: n(i.mid)
    });
  return {
    nodes: new Map([...t.nodes].map(([o, i]) => [o, s(i)])),
    groups: new Map([...t.groups].map(([o, i]) => [o, s(i)])),
    chains: r,
    extent: t.extent
  };
}
function Bs(t, e, n) {
  const s = t.direction === "right", r = new Set(t.nodes.map((M) => M.id)), i = t.edges.filter((M) => r.has(M.from) && r.has(M.to) && M.from !== M.to).map((M) => {
    const F = e.reversed.has(M.id), q = F ? M.to : M.from, H = F ? M.from : M.to;
    return { edge: M, u: q, v: H, reversed: F, bu: Ws(n, e.rank.get(q) ?? 0), bv: Ws(n, e.rank.get(H) ?? 0) };
  }), a = i.filter((M) => M.bu !== M.bv), c = (M) => M.bv === M.bu + 1, l = [];
  n.bands.forEach(([M, F], q) => {
    const H = a.some((I) => I.bv === q) ? 1 : 0, v = { right: s, flip: n.bands.length > 1 && q % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, O = /* @__PURE__ */ new Set();
    for (const I of t.nodes) {
      const C = e.rank.get(I.id) ?? 0;
      C < M || C > F || (O.add(I.id), v.nodes.push({ node: I, layer: 2 * (C - M + H) }));
    }
    const A = new Set(t.nodes.filter((I) => O.has(I.id) && I.group !== null).map((I) => I.group));
    v.groups = t.groups.filter((I) => A.has(I.id) || q === 0 && !t.nodes.some((C) => C.group === I.id));
    const P = 2 * (F - M + H + 1), L = (I) => 2 * ((e.rank.get(I) ?? 0) - M + H);
    for (const I of i)
      if (I.bu === q && I.bv === q) v.edges.push({ edge: I.edge, from: `n:${I.u}`, to: `n:${I.v}`, labelled: !0 });
      else if (I.bu === q) {
        const C = `x:${I.edge.id}`, X = c(I);
        v.anchors.push({ key: C, layer: X ? L(I.u) + 2 : P, corridor: I.edge.corridor, ...X ? { pin: "last" } : {} }), v.edges.push({ edge: I.edge, from: `n:${I.u}`, to: C, labelled: !0 });
      } else if (I.bv === q) {
        const C = `e:${I.edge.id}`, X = c(I);
        v.anchors.push({ key: C, layer: X ? L(I.v) - 2 : 0, corridor: I.edge.corridor, ...X ? { pin: "first" } : {} }), v.edges.push({ edge: I.edge, from: C, to: `n:${I.v}`, labelled: !1 });
      }
    l.push(Xp(v));
  });
  const u = n.bands.length > 1;
  for (let M = 1; M < l.length; M += 2) u && (l[M] = um(l[M]));
  const h = (M) => M % 2 === 0 ? "high" : "low", d = (M) => M % 2 === 0 ? "low" : "high", f = (M) => h(M.bu) === d(M.bv) && !c(M), p = Math.min(T.gutterLaneMax, Math.max(T.laneGap, ...a.map((M) => T.corridorShare * M.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const M of a) {
    if (f(M)) continue;
    const F = M.bv - 1;
    m.set(F, [...m.get(F) ?? [], M]);
  }
  const y = Math.max(0, ...l.map((M) => M.extent.m1 - M.extent.m0)), g = [];
  let w = 0;
  l.forEach((M, F) => {
    const q = F % 2 === 1 && u ? y - M.extent.m1 : -M.extent.m0;
    g.push({ dm: q, dc: w - M.extent.c0 });
    const H = m.get(F)?.length ?? 0;
    w += M.extent.c1 - M.extent.c0 + 2 * T.gutterPad + Math.max(0, H - 1) * p;
  });
  const $ = (M, F) => ({ m: F.m + (g[M]?.dm ?? 0), c: F.c + (g[M]?.dc ?? 0) }), b = (M, F) => ({ ...F, m: F.m + (g[M]?.dm ?? 0), c: F.c + (g[M]?.dc ?? 0) }), x = (M) => {
    const F = l[M.bu]?.chains.get(M.edge.id);
    return F ? $(M.bu, F.last) : { m: 0, c: 0 };
  }, k = (M) => {
    const F = l[M.bv]?.chains.get(M.edge.id);
    return F ? $(M.bv, F.first) : { m: 0, c: 0 };
  }, z = /* @__PURE__ */ new Map();
  for (const M of ["high", "low"]) {
    const F = a.filter((H) => !c(H) && (h(H.bu) === M || d(H.bv) === M)), q = (H) => f(H) ? Math.abs(k(H).c - x(H).c) : 1 / 0;
    F.sort((H, v) => q(H) - q(v) || x(H).c - x(v).c || H.edge.id.localeCompare(v.edge.id)), F.forEach((H, v) => z.set(`${M}|${H.edge.id}`, M === "high" ? y + T.lanePad + v * T.laneGap : -20 - v * T.laneGap));
  }
  const S = /* @__PURE__ */ new Map();
  for (const [M, F] of m) {
    const q = (A) => c(A) ? Math.abs(k(A).m - x(A).m) : 1e9 + x(A).c, H = F.slice().sort((A, P) => q(P) - q(A) || A.edge.id.localeCompare(P.edge.id)), v = l[M], O = (g[M]?.dc ?? 0) + (v?.extent.c1 ?? 0) + T.gutterPad;
    H.forEach((A, P) => S.set(A, O + (H.length - 1 - P) * p));
  }
  const R = (M) => s ? { x: M.m, y: M.c } : { x: M.c, y: M.m }, Z = (M) => s ? { x: M.m, y: M.c, width: M.mw, height: M.cw } : { x: M.c, y: M.m, width: M.cw, height: M.mw }, W = /* @__PURE__ */ new Map(), te = /* @__PURE__ */ new Map(), V = /* @__PURE__ */ new Map(), B = /* @__PURE__ */ new Map();
  l.forEach((M, F) => {
    for (const [q, H] of M.nodes) {
      const v = b(F, H);
      W.set(q, Z(v));
      const O = e.rank.get(q) ?? 0, A = B.get(O);
      B.set(O, A ? { m0: Math.min(A.m0, v.m), m1: Math.max(A.m1, v.m + v.mw), c0: Math.min(A.c0, v.c), c1: Math.max(A.c1, v.c + v.cw) } : { m0: v.m, m1: v.m + v.mw, c0: v.c, c1: v.c + v.cw });
    }
    for (const [q, H] of M.groups) {
      const v = Z(b(F, H));
      te.has(q) || te.set(q, v), V.set(q, [...V.get(q) ?? [], v]);
    }
  });
  const ne = (M, F) => F.map((q) => $(M, q)), de = /* @__PURE__ */ new Map();
  for (const M of i) {
    const F = l[M.bu]?.chains.get(M.edge.id);
    if (!F) continue;
    let q = F.cubics.map((C) => ne(M.bu, C)), H = $(M.bu, F.mid);
    const v = F.label ? b(M.bu, F.label) : null, O = F.labelAside ? b(M.bu, F.labelAside) : null;
    if (M.bu !== M.bv) {
      const C = l[M.bv]?.chains.get(M.edge.id);
      if (!C) continue;
      const X = $(M.bu, F.last), Q = $(M.bv, C.first), fe = z.get(`${h(M.bu)}|${M.edge.id}`) ?? y;
      if (c(M)) {
        const we = S.get(M) ?? (X.c + Q.c) / 2;
        q.push(...Dn(Ln([X, { m: X.m, c: we }, { m: Q.m, c: we }, Q]))), F.label || (H = { m: (X.m + Q.m) / 2, c: we });
      } else if (f(M))
        q.push(...Dn(Ln([X, { m: fe, c: X.c }, { m: fe, c: Q.c }, Q]))), F.label || (H = { m: fe, c: (X.c + Q.c) / 2 });
      else {
        const we = z.get(`${d(M.bv)}|${M.edge.id}`) ?? 0, Ce = S.get(M) ?? X.c;
        q.push(...Dn(Ln([X, { m: fe, c: X.c }, { m: fe, c: Ce }, { m: we, c: Ce }, { m: we, c: Q.c }, Q]))), F.label || (H = { m: fe, c: (X.c + Ce) / 2 });
      }
      q.push(...C.cubics.map((we) => ne(M.bv, we)));
    }
    if (M.reversed && (q = q.slice().reverse().map((C) => [C[3], C[2], C[1], C[0]])), q.length === 0) continue;
    const A = q.map((C) => C.map(R)), P = A[A.length - 1];
    let L = { x: P[3].x - P[2].x, y: P[3].y - P[2].y };
    Math.hypot(L.x, L.y) < 0.01 && (L = { x: P[3].x - P[0].x, y: P[3].y - P[0].y });
    const I = Math.hypot(L.x, L.y) || 1;
    de.set(M.edge.id, {
      id: M.edge.id,
      segments: A,
      mid: R(H),
      axis: s ? "horizontal" : "vertical",
      label: v ? Z(v) : null,
      labelAside: O ? Z(O) : null,
      start: A[0][0],
      end: P[3],
      endDirection: { x: L.x / I, y: L.y / I }
    });
  }
  let re = 1 / 0, se = 1 / 0, J = -1 / 0, ie = -1 / 0;
  const ye = (M) => {
    re = Math.min(re, M.x), se = Math.min(se, M.y), J = Math.max(J, M.x + M.width), ie = Math.max(ie, M.y + M.height);
  };
  for (const M of W.values()) ye(M);
  for (const M of V.values()) for (const F of M) ye(F);
  for (const M of de.values()) {
    M.label && ye(M.label), M.labelAside && ye(M.labelAside);
    for (const F of M.segments) for (const q of F) ye({ x: q.x, y: q.y, width: 0, height: 0 });
  }
  re === 1 / 0 && (re = 0, se = 0, J = 0, ie = 0);
  const ce = T.margin - re, et = T.margin - se, ee = (M) => ({ x: M.x + ce, y: M.y + et, width: M.width, height: M.height }), he = (M) => ({ x: M.x + ce, y: M.y + et });
  for (const [M, F] of W) W.set(M, ee(F));
  for (const [M, F] of te) te.set(M, ee(F));
  for (const [M, F] of V) V.set(M, F.map(ee));
  for (const [M, F] of de)
    de.set(M, {
      ...F,
      segments: F.segments.map((q) => q.map(he)),
      mid: he(F.mid),
      label: F.label ? ee(F.label) : null,
      labelAside: F.labelAside ? ee(F.labelAside) : null,
      start: he(F.start),
      end: he(F.end)
    });
  return {
    layout: { direction: t.direction, width: J - re + 2 * T.margin, height: ie - se + 2 * T.margin, nodes: W, groups: te, groupParts: V, edges: de, bands: n.bands.length },
    rankExtent: B
  };
}
function Hs(t, e, n) {
  const s = je.height - 2 * je.pad, r = je.height * n - 2 * je.pad;
  return Math.min(je.maxScale, r / Math.max(1, t), s / Math.max(1, e));
}
function hm(t, e) {
  const n = t.maxRank, s = new Set(t.breaks), r = /* @__PURE__ */ new Set();
  for (let a = 0; a < n; a++) r.add(Math.round(e(0, a)));
  const o = /* @__PURE__ */ new Set(), i = [];
  for (const a of [...r].sort((c, l) => c - l)) {
    const c = [];
    let l = 0;
    for (; l <= n; ) {
      let h = l;
      for (; h + 1 <= n && e(l, h + 1) <= a + 0.5; ) h++;
      if (h < n) {
        for (let d = h; d > l; d--)
          if (s.has(d + 1) && e(l, d) >= T.foldUnitShare * a) {
            h = d;
            break;
          }
      }
      c.push([l, h]), l = h + 1;
    }
    if (c.length < 2 || c.length > T.foldMax) continue;
    const u = c.map((h) => h.join("-")).join(",");
    o.has(u) || (o.add(u), i.push({ bands: c }));
  }
  return i;
}
function dm(t, e, n, s) {
  const r = n.direction === "right", o = n.aspect ?? 1, i = (b, x) => {
    let k = 1 / 0, z = -1 / 0, S = 1 / 0, R = -1 / 0;
    for (let Z = b; Z <= x; Z++) {
      const W = t.rankExtent.get(Z);
      W && (k = Math.min(k, W.m0), z = Math.max(z, W.m1), S = Math.min(S, W.c0), R = Math.max(R, W.c1));
    }
    return k === 1 / 0 ? { main: 0, cross: 0 } : { main: z - k, cross: R - S };
  }, a = t.layout, c = r ? a.width : a.height, l = r ? a.height : a.width, u = i(0, e.maxRank), h = Math.max(0, c - u.main), d = Math.max(0, l - u.cross), f = (b, x) => r ? Hs(b, x, o) : Hs(x, b, o), p = new Set(n.nodes.map((b) => b.id)), m = new Map(n.nodes.map((b) => [b.id, b.group])), y = n.edges.filter((b) => p.has(b.from) && p.has(b.to) && b.from !== b.to), g = f(c, l), w = [], $ = (b, x) => {
    if (!x) return !0;
    const k = T.foldTie;
    return b.zoom > x.zoom * k ? !0 : x.zoom > b.zoom * k ? !1 : b.wraps !== x.wraps ? b.wraps < x.wraps : b.inner !== x.inner ? b.inner < x.inner : b.plan.bands.length < x.plan.bands.length;
  };
  for (const b of hm(e, (x, k) => i(x, k).main)) {
    let x = 0, k = 0;
    for (const [W, te] of b.bands) {
      const V = i(W, te);
      x = Math.max(x, V.main), k += V.cross + d * T.bandSlack;
    }
    const z = b.bands.length;
    k += d * (1 - T.bandSlack) + (z - 1) * (2 * T.gutterPad + T.laneGap), x += h + 2 * T.lanePad + 2 * T.laneGap;
    const S = (W) => Ws(b, e.rank.get(W) ?? 0);
    let R = 0, Z = 0;
    for (const W of y) {
      if (S(W.from) === S(W.to)) continue;
      R++;
      const te = m.get(W.from) ?? null;
      te !== null && te === (m.get(W.to) ?? null) && Z++;
    }
    w.push({ plan: b, zoom: f(x, k), wraps: R, inner: Z });
  }
  return w.sort((b, x) => $(b, x) ? -1 : $(x, b) ? 1 : 0), w.filter((b) => b.zoom > g * T.foldEstimateSlack).slice(0, T.foldTry).map((b) => ({ plan: b.plan, zoom: b.zoom }));
}
function fm(t) {
  const e = [];
  for (const n of t.edges.values()) {
    const s = [];
    n.segments.forEach((r, o) => {
      o === 0 && s.push({ x: r[0].x, y: r[0].y }), s.push({ x: r[3].x, y: r[3].y });
    }), e.push(s);
  }
  return e;
}
function pm(t, e, n, s) {
  const r = (e.x - t.x) * (s.y - n.y) - (e.y - t.y) * (s.x - n.x);
  if (Math.abs(r) < 1e-9) return !1;
  const o = ((n.x - t.x) * (s.y - n.y) - (n.y - t.y) * (s.x - n.x)) / r, i = ((n.x - t.x) * (e.y - t.y) - (n.y - t.y) * (e.x - t.x)) / r;
  return o > 1e-6 && o < 1 - 1e-6 && i > 1e-6 && i < 1 - 1e-6;
}
function mm(t) {
  const e = fm(t);
  let n = 0, s = 0;
  const r = (t.width + t.height) / 2, o = e.map((l) => {
    let u = 0, h = 1 / 0, d = 1 / 0, f = -1 / 0, p = -1 / 0;
    return l.forEach((m, y) => {
      y > 0 && (u += Math.hypot(m.x - l[y - 1].x, m.y - l[y - 1].y)), h = Math.min(h, m.x), d = Math.min(d, m.y), f = Math.max(f, m.x), p = Math.max(p, m.y);
    }), n += u, u > r && s++, { x0: h, y0: d, x1: f, y1: p };
  });
  let i = 0;
  for (let l = 0; l < e.length; l++)
    for (let u = l + 1; u < e.length; u++) {
      const h = o[l], d = o[u];
      if (h.x1 < d.x0 || d.x1 < h.x0 || h.y1 < d.y0 || d.y1 < h.y0) continue;
      const f = e[l], p = e[u];
      for (let m = 1; m < f.length; m++) {
        const y = f[m - 1], g = f[m], w = Math.min(y.x, g.x), $ = Math.max(y.x, g.x), b = Math.min(y.y, g.y), x = Math.max(y.y, g.y);
        for (let k = 1; k < p.length; k++) {
          const z = p[k - 1], S = p[k];
          Math.max(z.x, S.x) < w || Math.min(z.x, S.x) > $ || Math.max(z.y, S.y) < b || Math.min(z.y, S.y) > x || pm(y, g, z, S) && i++;
        }
      }
    }
  const a = [...t.groupParts.values()].filter((l) => l.length > 1).length;
  let c = 0;
  for (const l of t.groupParts.values())
    for (const u of l) {
      let h = 0;
      for (const d of t.nodes.values()) {
        const f = Math.min(u.x + u.width, d.x + d.width) - Math.max(u.x, d.x), p = Math.min(u.y + u.height, d.y + d.height) - Math.max(u.y, d.y);
        f > 0 && p > 0 && (h += f * p);
      }
      c += Math.max(0, u.width * u.height - T.frameFill * h);
    }
  return { length: n / T.lineUnit, long: s, crossings: i, split: a, emptyFrame: c / (T.lineUnit * T.lineUnit) };
}
function gm(t) {
  return t.length + T.scoreLong * t.long + T.scoreCrossing * t.crossings + T.scoreSplit * t.split + T.scoreEmptyFrame * t.emptyFrame;
}
function vm(t) {
  const e = t.aspect ?? 1.7777777777777777, n = t.readable ?? T.readableDefault, s = (c) => Hs(c.width, c.height, e), r = t.nodes.length > T.foldTryNodes, o = t.groups.length === 0 ? ["global"] : r ? ["units"] : ["global", "units"], i = [], a = (c, l, u) => {
    const h = mm(c);
    i.push({ layout: c, mode: l, bands: u, zoom: s(c), quality: h, score: gm(h) });
  };
  for (const c of o) {
    const l = va(t, c), u = Bs(t, l, { bands: [[0, l.maxRank]] });
    if (a(u.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const h = s(u.layout), d = dm(u, l, t), f = t.nodes.length <= T.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      h >= n && p.zoom < h / T.textMuchSmaller || a(Bs(t, l, p.plan).layout, c, p.plan.bands);
  }
  return i;
}
function bm(t, e) {
  const n = t.filter((s) => s.zoom >= e);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), r = n.filter((a) => a.zoom >= s * T.textMuchSmaller), o = Math.min(...r.map((a) => a.score));
    return r.filter((a) => a.score <= o * T.scoreTie + T.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return t.slice().sort((s, r) => Math.abs(s.zoom - r.zoom) <= Math.max(s.zoom, r.zoom) * (1 - 1 / T.foldTieClose) ? s.score - r.score : r.zoom - s.zoom)[0];
}
function ym(t) {
  if (t.aspect === void 0) {
    const s = va(t);
    return Bs(t, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const e = t.readable ?? T.readableDefault, n = vm(t);
  return (bm(n, e) ?? n[0]).layout;
}
function wm(t) {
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
const le = {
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
}, vt = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function Qn(t, e, n) {
  const s = t.get(e), r = /* @__PURE__ */ new Set(), o = s?.[n];
  typeof o == "string" && r.add(o);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && r.add(a);
  }
  return [...r];
}
function xm(t, e) {
  const n = Qn(t, e, "sublabel");
  return n.length > 0 && n.every(Fp) ? D.sublabelMono : D.sublabel;
}
function wa(t, e, n) {
  return t * D.label.line + (e > 0 ? le.subGap + e * n.line : 0);
}
function km(t, e, n) {
  const r = t.get(e)?.kind ?? "generic", o = wm(r), i = xm(t, e), a = Qn(t, e, "label"), c = Qn(t, e, "sublabel");
  let l = 0, u = 1, h = 0;
  for (const z of a) {
    const S = $t(z, D.label, le.maxText, n);
    u = Math.max(u, S.length), l = Math.max(l, Gs(S, D.label, n));
  }
  for (const z of c) {
    const S = $t(z, i, le.maxText, n);
    h = Math.max(h, S.length), l = Math.max(l, Gs(S, i, n));
  }
  l = Math.ceil(l);
  const d = wa(u, h, i), f = o !== "person", p = f ? le.glyph + le.glyphGap : 0;
  let m = le.padX, y = le.padX, g = le.padY, w = le.padY;
  o === "cylinder" ? (g = le.capRy * 2 + 7, w = 9) : o === "pipe" ? (m = le.pipeRx * 2 + 6, y = le.pipeRx + 12) : o === "cloud" ? (m = 22, y = 22, g = 15, w = 15) : o === "page" ? y = le.padX + 4 : o === "person" && (g = 8 + le.figure + 6, w = 6, m = 8, y = 8);
  let $ = m + p + l + y, b = g + d + w;
  o === "person" ? $ = Math.max($, 76) : $ = Math.max($, le.minWidth), o !== "person" && (b = Math.max(b, le.minHeight + (o === "cylinder" ? 8 : 0))), $ = Math.ceil($ / 2) * 2, b = Math.ceil(b / 2) * 2;
  const x = p + l, k = o === "person" ? ($ - l) / 2 : m + ($ - m - y - x) / 2;
  return {
    id: e,
    shape: o,
    kind: r,
    width: $,
    height: b,
    glyph: f,
    textX: o === "person" ? $ / 2 : k + p,
    textTop: g,
    textBottom: b - w,
    textWidth: l,
    centred: o === "person",
    subStyle: i
  };
}
function $m(t, e, n) {
  const s = Qn(t, e, "label"), r = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), o = t.scene.steps.some((l) => {
    const u = l.set?.[e]?.status;
    return typeof u == "string" && u !== "idle";
  });
  if (s.length === 0) return null;
  let i = 0, a = 1;
  for (const l of s) {
    const u = $t(l, D.edgeLabel, vt.maxText, n);
    a = Math.max(a, u.length), i = Math.max(i, Gs(u, D.edgeLabel, n));
  }
  const c = r ? vt.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * D.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: o ? vt.statusRoom : 0 };
}
const Se = {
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
}, st = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, Pe = {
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
}, Ae = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, Lt = 11, So = 3, An = 6, xs = { mark: 24, badgeGap: 16, end: 8 }, _o = 13, Ie = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, xa = Math.min(D.label.size, D.edgeLabel.size, D.groupLabel.size, D.packet.size, D.frameTitle.size, D.stubName.size), Mm = je.minText / xa, zo = 1.25, Vs = 16 / 9;
function Oo(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / Vs) / Math.log(zo));
  return Vs * zo ** Math.max(-8, Math.min(8, e));
}
const fn = D.stubName;
function wr(t, e, n) {
  const s = e === "error" ? Ie.errorRoom : 0;
  return t === null ? (e === "event" ? Ie.eventDot : Ie.dotWidth) + s : Math.ceil(n.width(t, D.packet)) + Ie.pad + s;
}
function Sm(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const s of t.scene.steps)
    for (const r of s.send ?? []) {
      const o = wr(r.label ?? null, r.tone, e);
      for (let i = 0; i + 1 < r.path.length; i++)
        for (const a of t.edgesJoining(r.path[i] ?? "", r.path[i + 1] ?? "")) {
          const c = t.level(t.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, u = (c ? o : Ie.height) + 2 * Ie.clear + Ie.travel;
          n.set(a, { across: Math.max(l.across, Ie.height / 2 + Ie.clear), along: Math.max(l.along, o / 2 + Ie.clear), run: Math.max(l.run, u) });
        }
    }
  return n;
}
function jn(t, e, n) {
  const s = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function _m(t, e) {
  const n = e - 2 * Ae.side, s = Math.max(2, Math.round(n / Ae.bumpWidth)), r = n / s;
  if (t < Ae.side || t > e - Ae.side) return Ae.base;
  const o = Math.min(s - 1, Math.floor((t - Ae.side) / r)), i = Ae.side + (o + 0.5) * r, a = r * Ae.bumpRadius, c = Ae.base + Math.sqrt(Math.max(0, a * a - (r / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function Eo(t, e) {
  const n = e - Ae.base, s = n * Ae.lobe, r = (e + Ae.base) / 2, o = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), i = t - r;
  return Math.abs(i) >= s ? Ae.side : Math.max(0, Ae.side + o - Math.sqrt(s * s - i * i));
}
function zm(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (s, r) => jn(s - r / 2, r / 2, le.capRy), far: (s, r) => jn(s - r / 2, r / 2, le.capRy), centre: (s) => s / 2 };
    case "pipe":
      return e ? { near: (s, r) => jn(s - r / 2, r / 2, le.pipeRx), far: (s, r) => jn(s - r / 2, r / 2, le.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => Pe.headCy - Pe.headR - 1, far: () => 2, centre: (r) => r / 2 };
      const s = (r) => r < Pe.shoulderTop ? n / 2 - Pe.headR - 1 : r <= Pe.shoulderBottom ? n / 2 - Pe.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Pe.shoulderTop + Pe.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (s, r) => Math.max(0, Eo(s, r) - 1), far: (s, r) => Math.max(0, Eo(s, r) - 1), centre: (s) => (s + Ae.base) / 2 } : { near: (s) => Math.max(0, _m(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function Om(t, e) {
  const n = t.width;
  return e ? () => [Pe.figureTop + Pe.portInset, Pe.shoulderBottom - Pe.portInset] : (s, r) => s === "near" ? [r / 2 - Pe.shoulderHalf + Pe.portInset, r / 2 + Pe.shoulderHalf - Pe.portInset] : [Math.max(0, (n - t.textWidth) / 2), Math.min(n, (n + t.textWidth) / 2)];
}
function ka(t, e, n) {
  let s = 0;
  const r = /* @__PURE__ */ new Set();
  for (const o of t.scene.steps) {
    const i = o.set?.[e]?.badge;
    typeof i == "string" && r.add(i);
  }
  for (const o of r) s = Math.max(s, ls(o, n));
  return s;
}
function Em(t, e, n, s) {
  const r = ka(t, e.id, s), o = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: Lt, nearEnd: Lt, farStart: r > 0 ? _o : An, farEnd: o ? Lt : An } : { nearStart: Lt + So, nearEnd: r > 0 ? Math.max(_o, r - dn.overhang + So) : An, farStart: Lt, farEnd: o ? Lt : An };
}
function Tm(t, e, n) {
  const s = t.get(e), r = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let o = 0, i = s?.change !== null && s?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && r.add(l.label), typeof l?.badge == "string" && (o = Math.max(o, ls(l.badge, n))), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of r) a = Math.max(a, n.width(c, D.groupLabel));
  return Math.ceil(a + (i ? xs.mark : 0) + (o > 0 ? o + xs.badgeGap : 0) + xs.end);
}
function $a(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const r of t.scene.steps) {
    const o = r.set?.[e]?.label;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function Pm(t, e, n, s) {
  let r = 0;
  for (const o of $a(t, e)) r = Math.max(r, n.width(o, s));
  return Math.ceil(r);
}
const es = " › ";
function Im(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((s, r) => s[1] - r[1]), n[0][0];
}
function Am(t, e, n) {
  const s = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const a of t.objects.values())
    if (a.type === "node" && s.set(a.id, km(t, a.id, e)), a.type === "edge") {
      const c = $m(t, a.id, e);
      c && r.set(a.id, c);
    }
  const o = Sm(t, e), i = /* @__PURE__ */ new Map();
  for (const [a, c] of t.levels) {
    const l = c.direction === "right", u = {
      direction: c.direction,
      aspect: n,
      readable: Mm,
      nodes: c.nodes.map((h) => {
        const d = s.get(h), f = t.get(h)?.group ?? null, p = { id: h, width: d?.width ?? le.minWidth, height: d?.height ?? le.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!d) return p;
        const m = zm(d, l), y = d.shape === "person" ? Om(d, l) : void 0;
        return { ...p, reserve: Em(t, d, l, e), ...m ? { attach: m } : {}, ...y ? { span: y } : {} };
      }),
      edges: c.edges.map((h) => t.get(h)).filter((h) => h !== void 0 && h.ends !== null).map((h) => {
        const d = r.get(h.id), f = o.get(h.id);
        return {
          id: h.id,
          from: h.ends?.[0] ?? "",
          to: h.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: vt.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? l ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: c.groups.map((h) => ({ id: h, labelWidth: Tm(t, h, e) }))
    };
    i.set(a, u);
  }
  return { nodes: s, edgeLabels: r, inputs: i };
}
function Ma(t, e, n) {
  const { nodes: s, edgeLabels: r, inputs: o } = Am(t, e, n), i = /* @__PURE__ */ new Map();
  for (const [m, y] of o) i.set(m, ym(y));
  const a = i.get(Ot(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (m, y, g, w, $) => {
    c.set(m, { key: m, owner: y, layout: g, x: w, y: $ });
    for (const [b, x] of g.nodes) l.set(b, { x: x.x + w, y: x.y + $, width: x.width, height: x.height });
    for (const [b, x] of g.groupParts) {
      const k = x.map((z) => ({ x: z.x + w, y: z.y + $, width: z.width, height: z.height }));
      d.set(b, k), l.set(b, hn(k));
    }
  };
  f(Ot(null), null, a, 0, 0);
  const p = (m) => {
    const y = c.get(Ot(m)), g = t.level(m);
    if (!(!y || !g))
      for (const w of g.nodes) {
        const $ = i.get(Ot(w)), b = y.layout.nodes.get(w), x = s.get(w);
        if (!$ || !b || !x) continue;
        const k = { x: b.x + y.x, y: b.y + y.y, width: b.width, height: b.height }, S = t.ancestors(w).map((ee) => t.get(ee)?.label ?? ee).join(es), R = Math.max(1, ...$a(t, w).map((ee) => $t(ee, D.label, x.textWidth, e).length)), Z = Se.title + (R - 1) * D.frameTitle.line, W = D.frameTitle.size / D.label.size, te = (S ? e.width(S + es, D.frameTitle) : 0) + x.textWidth * W, V = Se.padX + Se.statusGap + Se.textGap + te + Se.markGap + Se.markRoom + ka(t, w, e) + Se.badgeInset + Se.endRoom, B = [];
        for (const ee of g.edges) {
          const he = t.get(ee), M = y.layout.edges.get(ee);
          if (!he?.ends || !M || he.ends[0] !== w && he.ends[1] !== w) continue;
          const F = he.ends[1] === w, q = F ? he.ends[0] : he.ends[1], H = F ? M.end : M.start, v = y.layout.nodes.get(q), O = Im(H, b), A = O === "left" || O === "right" ? (v ? v.y + v.height / 2 : H.y) * 1e3 + H.y : (v ? v.x + v.width / 2 : H.x) * 1e3 + H.x;
          B.push({ edge: ee, other: q, side: O, incoming: F, order: A, label: r.get(ee), nameWidth: Pm(t, q, e, fn) });
        }
        const ne = /* @__PURE__ */ new Map();
        for (const ee of B) ne.set(ee.side, [...ne.get(ee.side) ?? [], ee]);
        for (const ee of ne.values()) ee.sort((he, M) => he.order - M.order || he.edge.localeCompare(M.edge));
        const de = (ee, he) => he === "left" || he === "right" ? Math.max(st.pitchSide, (ee.label?.height ?? 0) + vt.labelGap + fn.line + st.pitchPad) : Math.max(ee.nameWidth, 2 * ((ee.label?.width ?? 0) + vt.labelGap)) + st.pitchEnd, re = (ee) => (ne.get(ee) ?? []).reduce((he, M) => he + de(M, ee), 0) + 2 * st.margin, se = Math.max($.width, V, Se.minWidth, re("top"), re("bottom")), J = Z + Math.max($.height, re("left"), re("right")), ie = { x: k.x + k.width / 2 - se / 2, y: k.y + k.height / 2 - J / 2, width: se, height: J }, ye = ie.x + (se - $.width) / 2, ce = ie.y + Z + (J - Z - $.height) / 2, et = [ie];
        for (const [ee, he] of ne) {
          const M = ee === "left" || ee === "right", F = he.reduce((H, v) => H + de(v, ee), 0);
          let q = M ? ie.y + Z + (J - Z) / 2 - F / 2 : ie.x + se / 2 - F / 2;
          for (const H of he) {
            const v = de(H, ee), O = q + v / 2;
            q += v;
            const A = H.label?.width ?? 0, P = H.label?.height ?? 0, L = Math.max(st.length, M ? A + st.labelRoom : P + st.labelRoom), I = ee === "right" || ee === "bottom" ? 1 : -1, C = M ? { x: ee === "right" ? ie.x + se : ie.x, y: O } : { x: O, y: ee === "bottom" ? ie.y + J : ie.y }, X = M ? { x: C.x + I * L, y: O } : { x: O, y: C.y + I * L }, Q = H.incoming ? X : C, fe = H.incoming ? C : X, we = { x: (Q.x + fe.x) / 2, y: (Q.y + fe.y) / 2 }, Ce = fe.x - Q.x, tt = fe.y - Q.y, ze = Math.hypot(Ce, tt) || 1;
            let oe = null, Te = null;
            H.label && (M ? (oe = { x: we.x - A / 2, y: we.y - vt.labelGap - P, width: A, height: P }, Te = { ...oe, y: oe.y - H.label.statusRoom }) : (oe = { x: we.x + vt.labelGap, y: we.y - P / 2, width: A, height: P }, Te = { ...oe, x: oe.x + H.label.statusRoom }));
            const _t = {
              segments: [[Q, { x: Q.x + Ce / 3, y: Q.y + tt / 3 }, { x: Q.x + 2 * Ce / 3, y: Q.y + 2 * tt / 3 }, fe]],
              mid: we,
              axis: M ? "horizontal" : "vertical",
              label: oe,
              labelAside: Te,
              start: Q,
              end: fe,
              endDirection: { x: Ce / ze, y: tt / ze }
            }, dt = fn.line;
            let nt, Ze;
            if (M) {
              const Nt = X.x + I * st.nameGap;
              nt = { x: Nt, y: O - dt / 2, anchor: ee === "right" ? "start" : "end" }, Ze = { x: ee === "right" ? Nt : Nt - H.nameWidth, y: O - dt / 2, width: H.nameWidth, height: dt };
            } else {
              const Nt = ee === "bottom" ? X.y + st.nameGap : X.y - st.nameGap - dt;
              nt = { x: O, y: Nt, anchor: "middle" }, Ze = { x: O - H.nameWidth / 2, y: Nt, width: H.nameWidth, height: dt };
            }
            const en = hn([
              { x: Math.min(Q.x, fe.x), y: Math.min(Q.y, fe.y), width: Math.abs(Ce), height: Math.abs(tt) },
              Ze,
              ...Te ? [Te] : [],
              ...oe ? [oe] : []
            ]);
            et.push(en);
            const Ja = { edge: H.edge, owner: w, other: H.other, side: ee, route: _t, name: nt, nameRect: Ze, bounds: en };
            let xn = h.get(H.edge);
            xn || (xn = /* @__PURE__ */ new Map(), h.set(H.edge, xn)), xn.set(w, Ja);
          }
        }
        u.set(w, { id: w, rect: ie, title: Z, prefix: S, bounds: hn(et) }), f(Ot(w), w, $, ye, ce), p(w);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: s, edgeLabels: r, rects: l, frames: u, parts: d, stubs: h, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const jm = {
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
}, Rm = {
  sync: "sync (solid line)",
  async: "async (dashed line)",
  data: "data (dotted line)"
}, ks = { node: 9, group: 12 }, Cm = 10;
function Js(t, e, n, s = 0) {
  const r = n.objects.get(e)?.label ?? null;
  if (r !== null) return r;
  const o = t.get(e)?.ends;
  return o && s < 2 ? `${Js(t, o[0], n, s + 1)} → ${Js(t, o[1], n, s + 1)}` : e;
}
function Nm(t) {
  return [...t.levels.values()].map((s, r) => ({ level: s, i: r })).sort((s, r) => s.level.depth - r.level.depth || s.i - r.i).map(({ level: s }) => [...s.groups, ...s.nodes, ...s.edges]);
}
function xr(t, e) {
  const n = t.get(e), s = n?.node ?? n?.edge ?? n?.groupDef, r = {};
  return s?.note !== void 0 && (r.note = s.note), s?.ref !== void 0 && (r.ref = s.ref), s?.data !== void 0 && (r.data = s.data), r;
}
function Zm(t, e, n, s) {
  const r = t.get(e);
  if (!r || r.kind === null) return;
  const o = [];
  for (const c of t.index.linesAt(e)) {
    const l = t.get(c)?.ends;
    if (!l || !n.drawn.has(c)) continue;
    const u = l[0] === e ? l[1] : l[0];
    n.drawn.has(u) && o.push({ role: l[0] === e ? "sends-to" : "receives-from", id: u, label: n.label(u), via: c, viaLabel: s.objects.get(c)?.label ?? null });
  }
  const i = [];
  r.group !== null && n.drawn.has(r.group) && (o.push({ role: "inside", id: r.group, label: n.label(r.group) }), i.push(`inside group ${N(n.label(r.group))}`)), r.level !== null && n.drawn.has(r.level) && (o.push({ role: "inside", id: r.level, label: n.label(r.level) }), i.push(`inside ${N(n.label(r.level))}`));
  const a = [];
  if (r.hasInside) {
    const c = t.level(e)?.nodes ?? [], l = n.openPath.includes(e);
    if (l)
      for (const u of c) n.drawn.has(u) && o.push({ role: "contains", id: u, label: n.label(u) });
    a.push(l ? `It is open: the picture shows the ${Zs(c.length, "node")} inside it.` : `It holds a smaller flow of ${Zs(c.length, "node")}, drawn when it is opened.`);
  }
  return {
    type: "node",
    noun: jm[r.kind],
    kind: r.kind,
    ...xr(t, e),
    where: i,
    told: ["inside"],
    packets: s.moment.packets.filter((c) => c.path.includes(e)).map((c) => ({ label: c.label, tone: c.tone })),
    relations: o,
    sentences: a
  };
}
function Lm(t, e, n, s) {
  const r = t.get(e);
  if (!r?.ends) return;
  const [o, i] = r.ends, a = r.style ?? "sync", c = [];
  n.drawn.has(o) && c.push({ role: "from", id: o, label: n.label(o) }), n.drawn.has(i) && c.push({ role: "to", id: i, label: n.label(i) });
  const l = [`from ${N(n.label(o))} to ${N(n.label(i))}`, Rm[a]];
  r.level !== null && n.drawn.has(r.level) && l.push(`inside ${N(n.label(r.level))}`);
  const u = Re(s.lasting), h = [];
  return u !== null && At(t, e, s.lasting) && h.push(`It is drawn as a short stub at the frame of ${N(n.label(u))}, because its other end is outside that frame.`), {
    type: "edge",
    noun: "Edge",
    ...xr(t, e),
    extra: { style: a, from: o, to: i },
    where: l,
    told: ["from", "to"],
    packets: s.moment.packets.filter((d) => d.hops.some((f) => f.edge === e)).map((d) => ({ label: d.label, tone: d.tone })),
    relations: c,
    sentences: h
  };
}
function Dm(t, e, n) {
  const s = t.get(e);
  if (!s) return;
  const r = (t.level(s.level)?.nodes ?? []).filter((i) => t.get(i)?.group === e && n.drawn.has(i)), o = [];
  return s.level !== null && n.drawn.has(s.level) && o.push(`inside ${N(n.label(s.level))}`), {
    type: "group",
    noun: "Group",
    ...xr(t, e),
    where: o,
    relations: r.map((i) => ({ role: "contains", id: i, label: n.label(i) }))
  };
}
function To(t, e) {
  const n = Object.create(t);
  return n.state = (s) => e.get(s) ?? t.state(s), n;
}
class Fm {
  constructor(e) {
    this.engine = e;
  }
  engine;
  cache = /* @__PURE__ */ new Map();
  lasting(e) {
    const n = ra(this.engine.model, e);
    return { open: e, openPath: n, openNodes: new Set(n) };
  }
  viewed(e, n) {
    const s = this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, e)));
    if (Re(s.lasting) === n) return s;
    const r = `${String(s.index)}|${n ?? ""}`;
    let o = this.cache.get(r);
    return o || (o = Zp(this.engine.model.index, this.engine.machine.hooks, s, this.lasting(n)), this.cache.set(r, o)), o;
  }
  frame(e, n, s, r, o) {
    const i = this.engine.model, a = this.engine.machine, c = this.viewed(e, o.to), l = e < 0 ? Ds(i, To(a, /* @__PURE__ */ new Map([[-1, c]])), -1, 0, r, !1) : aa(i, To(a, /* @__PURE__ */ new Map([[e - 1, this.viewed(e - 1, o.to)], [e, c]])), e, n, s, r), u = r === "reduced" ? 1 : ke(o.p), h = o.from !== o.to && u < 1, d = h ? this.viewed(e, o.from) : c, f = h ? 1 - ke(2 * u) : 0, p = h ? ke(2 * u - 1) : 1;
    if (h) {
      for (const [y, g] of l.objects) {
        const w = d.drawn.has(y), $ = c.drawn.has(y);
        w !== $ && l.objects.set(y, { ...g, visible: $ ? p * g.visible : f, entering: $ ? "appear" : "disappear" });
      }
      for (const y of l.open.keys()) {
        const g = d.lasting.openNodes.has(y), w = c.lasting.openNodes.has(y);
        g !== w && l.open.set(y, w ? It(ke(2 * u)) : 1 - It(ke(2 * u - 1)));
      }
      l.forms = br(i, d.lasting, c.lasting, f, p);
    }
    const m = (y) => {
      const g = Re(d.lasting) === y, w = Re(c.lasting) === y;
      return g === w ? w ? 1 : 0 : w ? p : f;
    };
    return l.packets = l.packets.flatMap((y) => {
      const g = m(y.level);
      return g > 0 ? [{ ...y, opacity: y.opacity * g }] : [];
    }), l.common = {
      ...l.common,
      callouts: l.common.callouts.flatMap((y) => {
        const g = d.drawn.has(y.at), w = c.drawn.has(y.at), $ = g === w ? w ? 1 : 0 : w ? p : f;
        return $ > 0 ? [{ ...y, opacity: y.opacity * $ }] : [];
      })
    }, l.viewState = c, l;
  }
}
function Um(t) {
  const e = t.model, n = new Fm(t), s = Nm(e);
  return {
    state: (r) => t.state(r),
    order: (r) => s.flatMap((o) => o.filter((i) => r.has(i))),
    label: (r, o) => Js(e, r, o),
    facts: (r, o) => {
      const i = o.state;
      switch (e.get(r)?.type) {
        case "node":
          return Zm(e, r, o, i);
        case "edge":
          return Lm(e, r, o, i);
        case "group":
          return Dm(e, r, o);
        default:
          return;
      }
    },
    drill: {
      openable: (r) => e.get(r)?.hasInside === !0,
      holders: (r) => e.ancestors(r),
      open: (r) => Re(t.state(r).lasting),
      drawn: (r, o) => n.viewed(r, o).drawn,
      frame: (r, o, i, a, c) => n.frame(r, o, i, a, c)
    }
  };
}
function Sa(t, e) {
  return e.frame?.viewState ?? t.state(Math.max(-1, Math.min(t.stepCount - 1, e.step)));
}
function Gm(t, e, n) {
  return n <= 0 ? t : n >= 1 ? e : { x: Me(t.x, e.x, n), y: Me(t.y, e.y, n), width: Me(t.width, e.width, n), height: Me(t.height, e.height, n) };
}
function Po(t, e, n, s) {
  const r = e.label && e.labelAside ? n === "idle" ? e.label : e.labelAside : null;
  return { id: t, form: "line", points: la(e.segments, Cm), areas: [...r ? [r] : [], ...s] };
}
function Wm(t, e, n) {
  const s = t.model, r = Sa(t, n), o = r.lasting, i = Re(o), a = r.drawn, c = [];
  for (const [l, u] of s.levels) {
    const h = e.levels.get(l);
    for (const p of u.groups) {
      if (!a.has(p)) continue;
      const m = e.rects.get(p);
      for (const y of e.parts.get(p) ?? (m ? [m] : [])) c.push({ id: p, form: "body", rect: y, radius: ks.group });
    }
    const d = [];
    for (const p of u.edges) {
      if (!a.has(p)) continue;
      const m = r.objects.get(p)?.status ?? "idle";
      if (i !== null && At(s, p, o)) {
        const g = e.stubs.get(p)?.get(i);
        g && d.push(Po(p, g.route, m, [g.nameRect]));
        continue;
      }
      const y = h?.layout.edges.get(p);
      y && h && c.push(Po(p, ma(y, h.x, h.y), m, []));
    }
    const f = [];
    for (const p of u.nodes) {
      if (!a.has(p)) continue;
      const m = e.rects.get(p);
      if (!m) continue;
      const y = e.frames.get(p);
      if (!y) {
        c.push({ id: p, form: "body", rect: m, radius: ks.node });
        continue;
      }
      const g = ke(n.frame?.open.get(p) ?? (p === i ? 1 : 0));
      f.push({ id: p, form: "body", rect: Gm(m, y.rect, g), radius: Me(ks.node, Se.radius, g) });
    }
    c.push(...f, ...d);
  }
  return c;
}
function Bm(t, e, n) {
  const s = Re(Sa(t, n).lasting);
  if (s === null) return null;
  const r = e.frames.get(s);
  return !r || (n.frame?.open.get(s) ?? 1) < 1 ? null : { x: r.rect.x, y: r.rect.y + r.title / 2 };
}
const Ve = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, _a = 9, Io = 12, za = 9, Ao = { probe: 6 }, bt = { node: 6, label: 3, glyph: za }, jo = { node: 10, edge: 6 };
function Hm(t, e, n) {
  const s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const r = le.capRy;
      return {
        body: `M0 ${_(r)}A${_(e / 2)} ${_(r)} 0 0 1 ${_(e)} ${_(r)}V${_(n - r)}A${_(e / 2)} ${_(r)} 0 0 1 0 ${_(n - r)}Z`,
        detail: `M0 ${_(r)}A${_(e / 2)} ${_(r)} 0 0 0 ${_(e)} ${_(r)}`,
        status: { x: 2, y: r + 1 },
        mark: { x: 2, y: n - r - 1 },
        badge: { x: e, y: r },
        badgeAlign: "end",
        open: { x: e - 2, y: n - r - 1 },
        ring: s
      };
    }
    case "pipe": {
      const r = le.pipeRx;
      return {
        body: `M${_(r)} 0H${_(e - r)}A${_(r)} ${_(n / 2)} 0 0 1 ${_(e - r)} ${_(n)}H${_(r)}A${_(r)} ${_(n / 2)} 0 0 1 ${_(r)} 0Z`,
        detail: `M${_(e - r)} 0A${_(r)} ${_(n / 2)} 0 0 0 ${_(e - r)} ${_(n)}`,
        status: { x: r * 0.7, y: 3 },
        mark: { x: r * 0.7, y: n - 3 },
        badge: { x: e - r * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: e - r * 0.4, y: n - 3 },
        ring: s
      };
    }
    case "person": {
      const r = Pe, o = e / 2, i = `M${_(o + r.headR)} ${r.headCy}A${r.headR} ${r.headR} 0 1 1 ${_(o - r.headR)} ${r.headCy}A${r.headR} ${r.headR} 0 1 1 ${_(o + r.headR)} ${r.headCy}Z`, a = _(o - r.shoulderHalf), c = _(o + r.shoulderHalf), l = `M${a} ${r.shoulderBottom}V${r.curveY}C${a} ${r.curveCtrlY} ${_(o - r.curveCtrlX)} ${r.shoulderTop} ${_(o)} ${r.shoulderTop}C${_(o + r.curveCtrlX)} ${r.shoulderTop} ${c} ${r.curveCtrlY} ${c} ${r.curveY}V${r.shoulderBottom}Z`;
      return {
        body: `${i}${l}`,
        detail: null,
        status: { x: o + r.statusDx, y: r.statusY },
        mark: { x: o + r.statusDx, y: r.markY },
        badge: { x: o + r.badgeDx, y: r.statusY },
        badgeAlign: "start",
        open: { x: o + r.openDx, y: r.markY },
        ring: { x: o - r.shoulderHalf, y: r.figureTop, width: 2 * r.shoulderHalf, height: r.shoulderBottom - r.figureTop }
      };
    }
    case "cloud": {
      const r = Ae, o = (n - r.base) * r.lobe, i = e - 2 * r.side, a = Math.max(2, Math.round(i / r.bumpWidth)), c = i / a;
      let l = `M${_(r.side)} ${_(n)}H${_(e - r.side)}A${_(o)} ${_(o)} 0 0 0 ${_(e - r.side)} ${_(r.base)}`;
      for (let u = 0; u < a; u++) {
        const h = e - r.side - (u + 1) * c;
        l += `A${_(c * r.bumpRadius)} ${_(c * r.bumpRadius)} 0 0 0 ${_(h)} ${_(r.base)}`;
      }
      return l += `A${_(o)} ${_(o)} 0 0 0 ${_(r.side)} ${_(n)}Z`, {
        body: l,
        detail: null,
        status: { x: r.side + 8, y: r.base - 3 },
        mark: { x: r.side + 8, y: n },
        badge: { x: e - r.side + 4, y: r.base - 2 },
        badgeAlign: "end",
        open: { x: e - r.side + 2, y: n },
        ring: s
      };
    }
    case "page": {
      const r = le.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${_(e - r)}L${_(e)} ${_(r)}V${_(n - 4)}A4 4 0 0 1 ${_(e - 4)} ${_(n)}H4A4 4 0 0 1 0 ${_(n - 4)}Z`,
        detail: `M${_(e - r)} 0V${_(r)}H${_(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - r, y: 0 },
        badgeAlign: "end",
        open: { x: e, y: n },
        ring: s
      };
    }
    default:
      return { body: Xt(0, 0, e, n, _a), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: s };
  }
}
function Vm(t, e) {
  const n = t.ring, s = n.x + n.width / 2, r = n.y + n.height / 2, o = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${_(s)} ${_(r)}) scale(${_(o)} ${_(i)}) translate(${_(-s)} ${_(-r)})` };
}
class Jm {
  constructor(e, n, s, r, o, i, a, c) {
    this.id = s, this.rect = r, this.box = o, this.env = i, this.frame = a, this.paths = Hm(o, r.width, r.height), this.dx = (r.width - o.width) / 2, this.dy = o.shape === "person" ? 0 : (r.height - o.height) / 2, this.local = a ? { x: a.rect.x - r.x, y: a.rect.y - r.y, width: a.rect.width, height: a.rect.height } : null, this.root = j(e, "g", { class: `rv-node rv-kind-${o.kind}`, "data-id": s, transform: Be(r.x, r.y) }, n);
    const l = j(e, "g", {}, this.root);
    this.rings = new fa(e, l), this.fill = j(e, "path", { class: "rv-body", d: this.paths.body }, this.root), a && (this.openFill = j(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = j(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = j(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let h = 0; h < 2; h++)
      this.outlines.push({
        closed: j(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? j(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = j(e, "line", { class: "rv-frame-rule" }, this.root)), o.glyph && (this.kind = Gp(e, o.kind), this.root.appendChild(this.kind)), this.labelGroup = j(e, "g", {}, this.root), this.labels = [0, 1].map(() => new ot(e, this.labelGroup, "rv-label", D.label, i.measure)), a && (this.prefix = new ot(e, this.root, "rv-frame-prefix", D.frameTitle, i.measure)), this.subGroup = j(e, "g", {}, this.root);
    const u = o.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new ot(e, this.subGroup, u, o.subStyle, i.measure)), a && (this.open = Wp(e), this.root.appendChild(this.open), U(this.open, "transform", Be(this.paths.open.x, this.paths.open.y))), this.mark = new Wt(e, this.root, vn, (h, d) => ({ element: Xn(h, d), dots: [] })), a && (this.openMark = new Wt(e, this.root, vn, (h, d) => ({ element: Xn(h, d), dots: [] }))), this.status = new Wt(e, this.root, is, (h, d) => d === "idle" ? null : da(h, d)), this.badge = new pa(e, this.root, i);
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
  openMark = null;
  badge;
  open = null;
  paths;
  local;
  dx;
  dy;
  lineCache = /* @__PURE__ */ new Map();
  lines(e, n) {
    if (e === null) return 0;
    const s = `${n ? "s" : "l"}:${e}`;
    let r = this.lineCache.get(s);
    return r === void 0 && (r = $t(e, n ? this.box.subStyle : D.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, r)), r;
  }
  textTop(e, n) {
    const s = wa(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Me(0, n.x, e), y: Me(0, n.y, e), width: Me(this.rect.width, n.width, e), height: Me(this.rect.height, n.height, e) };
  }
  draw(e, n, s, r) {
    const o = e.visible * yr(e);
    if (Y(this.root, o), o <= 0) return;
    const i = this.local ? ke(n) : 0, a = this.box, c = jt(e.status, "off"), l = jt(e.status, "error"), u = jt(e.mark, "removed"), h = this.morphRect(i), d = Xt(h.x, h.y, h.width, h.height, Me(_a, Se.radius, i));
    if (this.openFill) {
      U(this.openFill, "d", d);
      for (const J of this.outlines) J.open && U(J.open, "d", d);
    }
    const f = i > 0 ? 1 : 0;
    Y(this.fill, (1 - c) * (1 - f)), this.openFill && Y(this.openFill, f), U(this.hatch, "d", i > 0.5 ? d : this.paths.body), Y(this.hatch, l), this.detail && Y(this.detail, 1 - i), Rt(e.mark).forEach(([J, ie], ye) => {
      const ce = this.outlines[ye];
      if (ce) {
        if (ce.mark !== J) {
          ce.mark = J;
          const et = `rv-outline${J ? ` rv-m-${J}` : ""}`;
          U(ce.closed, "class", et), ce.open && U(ce.open, "class", et);
        }
        Y(ce.closed, ie * (ce.open ? 1 - f : 1)), ce.open && Y(ce.open, ie * f);
      }
    });
    const p = a.centred ? "middle" : "start";
    Rt(e.label).forEach(([J, ie], ye) => {
      const ce = this.labels[ye];
      ce && (ce.set(J, { x: 0, y: 0, anchor: p, width: a.textWidth, line: D.label.line }), ce.opacity(ie), ce.strike(u), ce.fill(c > 0 ? `color-mix(in srgb, var(--rv-text-3) ${_(c * 100)}%, var(--rv-text))` : null));
    });
    const m = this.textTop(e.label.to, e.sublabel.to), y = a.textX + this.dx;
    let g = y, w = m, $ = 1;
    const b = D.frameTitle.size / D.label.size, x = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * b, k = this.local, z = k ? k.y + Se.title / 2 : 0, S = k ? k.x + Se.padX + Se.statusGap + Se.textGap : 0, R = r ? `${r}${es}` : "", Z = R ? this.env.measure.width(R, D.frameTitle) : 0;
    if (k && this.frame) {
      const J = Math.max(1, this.lines(e.label.to, !1)), ie = S + Z + (a.centred ? x / 2 : 0), ye = k.y + (this.frame.title - J * D.label.line * b) / 2;
      g = Me(y, ie, i), w = Me(m, ye, i), $ = Me(1, b, i);
    }
    U(this.labelGroup, "transform", Be(g, w, $)), this.kind && (U(this.kind, "transform", Be(y - le.glyph - le.glyphGap, m + D.label.line / 2 - le.glyph / 2)), Y(this.kind, 1 - i));
    const W = m + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * D.label.line + le.subGap);
    Rt(e.sublabel).forEach(([J, ie], ye) => {
      const ce = this.subs[ye];
      ce && (ce.set(J, { x: y, y: W, anchor: p, width: a.textWidth, line: a.subStyle.line }), ce.opacity(ie * (1 - i)));
    });
    const te = ke(2 * i - 1);
    if (this.prefix && k && (this.prefix.set(R || null, { x: h.x + (S - k.x), y: h.y + (Se.title - D.frameTitle.line) / 2, anchor: "start", width: 1e5, line: D.frameTitle.line }), this.prefix.opacity(te)), this.rule && this.frame) {
      const J = h.y + this.frame.title;
      U(this.rule, "x1", h.x), U(this.rule, "x2", h.x + h.width), U(this.rule, "y1", J), U(this.rule, "y2", J), Y(this.rule, te);
    }
    const V = this.paths;
    this.open && Y(this.open, 1 - i);
    const B = k ? { x: k.x + Se.padX + za - 1, y: z } : V.status;
    this.status.draw(e.status, { x: Me(V.status.x, B.x, i), y: Me(V.status.y, B.y, i), scale: 1 }, s);
    const ne = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * $, de = a.centred ? g + ne / 2 : g + ne, re = ke(2 * i - 1);
    i > 0 && this.openMark ? (this.mark.draw(e.mark, { x: V.mark.x, y: V.mark.y, scale: 1 }, 0), Y(this.mark.group, ke(1 - 2 * i)), this.openMark.draw(e.mark, { x: de + Se.markGap, y: w + D.label.line * $ / 2, scale: 1 }, 0), Y(this.openMark.group, re)) : (this.mark.draw(e.mark, { x: V.mark.x, y: V.mark.y, scale: 1 }, 0), Y(this.mark.group, 1), this.openMark && Y(this.openMark.group, 0));
    const se = k ? { x: k.x + k.width - Se.badgeInset, y: z } : V.badge;
    this.badge.draw(e.badge, { x: Me(V.badge.x, se.x, i), y: Me(V.badge.y, se.y, i), scale: 1, align: i > 0.5 ? "end" : V.badgeAlign }), this.rings.draw(e.pulses, (J) => i > 0 ? { d: Xt(h.x - J, h.y - J, h.width + 2 * J, h.height + 2 * J, Se.radius + J) } : Vm(V, J));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = ls(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - bt.glyph, y: this.rect.y + n.y - bt.glyph, width: 2 * bt.glyph, height: 2 * bt.glyph });
    return e;
  }
}
class Km {
  constructor(e, n, s, r, o) {
    this.id = s, this.rects = r, this.root = j(e, "g", { class: "rv-group", "data-id": s }, n), this.parts = r.map((i) => {
      const a = new fa(e, j(e, "g", {}, this.root)), c = { x: i.x, y: i.y, width: i.width, height: i.height, rx: Io };
      j(e, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: j(e, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), u = [0, 1].map(() => new ot(e, this.root, "rv-group-label", D.groupLabel, o.measure));
      return { rect: i, outlines: l, labels: u, rings: a };
    }), this.mark = new Wt(e, this.root, vn, (i, a) => ({ element: Xn(i, a), dots: [] })), this.badge = new pa(e, this.root, o);
  }
  id;
  rects;
  root;
  parts;
  badge;
  mark;
  titleWidth = 0;
  get rect() {
    return this.rects[0] ?? { x: 0, y: 0, width: 0, height: 0 };
  }
  titleRects() {
    return this.rects.map((e) => ({ x: e.x, y: e.y, width: Math.min(e.width, Ve.padX * 2 + this.titleWidth + 2 * Ve.markGap), height: Ve.height }));
  }
  titleRect() {
    return this.titleRects()[0] ?? this.rect;
  }
  outlines() {
    return this.rects.map((e) => [
      { x: e.x, y: e.y },
      { x: e.x + e.width, y: e.y },
      { x: e.x + e.width, y: e.y + e.height },
      { x: e.x, y: e.y + e.height },
      { x: e.x, y: e.y }
    ]);
  }
  draw(e) {
    const n = e.visible * yr(e);
    if (Y(this.root, n), n <= 0) return;
    const s = jt(e.mark, "removed");
    for (const i of this.parts) {
      Rt(e.mark).forEach(([c, l], u) => {
        const h = i.outlines[u];
        h && (h.mark !== c && (h.mark = c, U(h.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), Y(h.el, l));
      }), Rt(e.label).forEach(([c, l], u) => {
        const h = i.labels[u];
        h && (h.set(c, { x: i.rect.x + Ve.padX, y: i.rect.y + Ve.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * Ve.padX), line: D.groupLabel.line }), h.opacity(l), h.strike(s), u === 1 && (this.titleWidth = Math.max(0, ...h.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(e.pulses, (c) => ({ d: Xt(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, Io + c) }));
    }
    const r = this.rect, o = r.y + Ve.top + D.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: r.x + Ve.padX + this.titleWidth + Ve.markGap, y: o, scale: Ve.markScale }, 0), this.badge.draw(e.badge, { x: r.x + r.width - Ve.badgeInset, y: o, scale: 1, align: "end" });
  }
}
class qm {
  constructor(e, n, s, r, o, i) {
    this.stub = s, this.line = new ga(e, n, s.edge, s.route, r, o, i, "rv-edge rv-stub"), this.name = new ot(e, this.line.extra, "rv-stub-name", fn, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, s) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: fn.line });
  }
}
class Ym {
  constructor(e, n, s) {
    this.env = s, this.root = j(e, "g", { class: "rv-packet" }, n), this.halo = j(e, "path", { class: "rv-packet-halo" }, this.root), this.shape = j(e, "path", { class: "rv-packet-shape" }, this.root), this.cross = j(e, "path", { class: "rv-packet-cross" }, this.root), this.text = j(e, "text", { "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, this.root);
  }
  env;
  root;
  halo;
  shape;
  text;
  cross;
  tone = "";
  label = void 0;
  width = 0;
  setup(e, n) {
    if (this.tone === e && this.label === n) return;
    this.tone = e, this.label = n, U(this.root, "class", `rv-packet rv-packet-${e}`);
    const s = e === "error" ? Ie.errorRoom : 0, r = Ie.height, o = wr(n, e, this.env.measure);
    this.width = o;
    const i = o / 2, a = Ie.dotWidth / 2;
    let c;
    if (e === "event") {
      const l = n === null ? i : 7;
      c = n === null ? `M0 ${-i}L${i} 0 0 ${i}${-i} 0Z` : `M${-i} 0L${-i + l} ${-r / 2}H${i - l}L${i} 0L${i - l} ${r / 2}H${-i + l}Z`;
    } else {
      const l = n === null ? Math.min(i, a) : r / 2;
      c = Xt(-i, -(n === null ? a : r / 2), o, n === null ? 2 * a : r, l);
    }
    if (U(this.shape, "d", c), U(this.halo, "d", c), U(this.text, "x", s / 2), this.text.textContent = n ?? "", e === "error") {
      const l = -i + 9;
      U(this.cross, "d", `M${_(l - 2.6)} -2.6L${_(l + 2.6)} 2.6M${_(l + 2.6)} -2.6L${_(l - 2.6)} 2.6`), Y(this.cross, 1);
    } else Y(this.cross, 0);
  }
}
class Xm {
  constructor(e, n, s) {
    this.owner = s, this.root = j(e, "g", { class: "rv-level" }, n), this.groups = j(e, "g", {}, this.root), this.edges = j(e, "g", {}, this.root), this.nodes = j(e, "g", {}, this.root), this.frames = j(e, "g", {}, this.root), this.stubs = j(e, "g", {}, this.root), this.packets = j(e, "g", {}, this.root);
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
class Qm {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = Oo(n.aspect), this.layout = Ma(e.model, n.measure, this.aspect), this.element = j(s, "g", { class: "rv-scene rv-flow" });
    const r = j(s, "defs", {}, this.element), o = `${n.idPrefix}-hatch`;
    this.pattern = j(s, "pattern", { id: o, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, r), j(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = j(s, "g", { class: "rv-world" }, this.element), this.content = j(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${o})`);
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
  obstacleCache = /* @__PURE__ */ new Map();
  zoom = NaN;
  buildLevel(e, n) {
    const s = this.model.level(e);
    if (!s) return;
    const r = this.env.document, o = new Xm(r, this.content, e);
    this.levels.set(e, o);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of s.groups) {
      const l = this.layout.rects.get(c), u = this.layout.parts.get(c) ?? (l ? [l] : []);
      u.length > 0 && this.groups.set(c, new Km(r, o.groups, c, u, this.env));
    }
    for (const c of s.edges) {
      const l = i?.layout.edges.get(c), u = this.model.get(c);
      if (!l || !u || !i) continue;
      const h = u.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new ga(r, o.edges, c, ma(l, i.x, i.y), h, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, y] of f) p.set(m, new qm(r, o.stubs, y, h, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of s.nodes) {
      const l = this.layout.rects.get(c), u = this.layout.nodes.get(c);
      if (!l || !u) continue;
      const h = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new Jm(r, h ? o.frames : o.nodes, c, l, u, this.env, h, n)), h && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return Oo(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  frameBounds(e) {
    return this.layout.frames.get(e)?.bounds ?? this.layout.rects.get(e) ?? this.layout.top;
  }
  rectOf(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const r = Re(n.lasting);
    if (s.type === "node") {
      if (e === r) return this.frameBounds(e);
      const a = this.layout.rects.get(e);
      return a ? zt(a, jo.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(e);
    if (r !== null && At(this.model, e, n.lasting)) return this.stubs.get(e)?.get(r)?.stub.bounds;
    const o = this.edges.get(e);
    if (!o) return;
    const i = o.labelRect(n.objects.get(e)?.status);
    return zt(hn([...o.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), jo.edge);
  }
  bounds(e, n) {
    const s = n.frame?.viewState ?? this.state(n.step);
    if (e.kind === "all") {
      const i = Re(s.lasting);
      return { rect: i !== null ? this.frameBounds(i) : this.layout.top, scale: 1 };
    }
    if (e.kind === "open") return { rect: this.frameBounds(e.id), scale: 1 };
    const r = [], o = new Set(e.ids);
    for (const i of e.ids) {
      const a = this.rectOf(i, s);
      a && r.push(a);
    }
    for (const i of this.edges.keys()) {
      const a = this.model.get(i)?.ends;
      if (o.has(i) || !a || !o.has(a[0]) || !o.has(a[1]) || !s.drawn.has(i)) continue;
      const c = this.rectOf(i, s);
      c && r.push(c);
    }
    return r.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: hn(r), scale: 1 };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const r = n.frame?.viewState ?? this.state(n.step), o = Re(r.lasting);
    if (s.type === "edge") {
      if (o !== null && At(this.model, e, r.lasting)) {
        const u = this.stubs.get(e)?.get(o);
        if (!u) return;
        const h = u.line.labelRect(r.objects.get(e)?.status), d = u.stub.route.mid;
        return h ?? { x: d.x - 5, y: d.y - 5, width: 10, height: 10 };
      }
      const i = this.edges.get(e);
      if (!i) return;
      const a = i.geometry.mid, c = i.labelRect(r.objects.get(e)?.status), l = this.layout.edgeLabels.get(e)?.markRoom ?? 0;
      return c ? { ...c, x: c.x + l, width: Math.max(1, c.width - l) } : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
    }
    if (s.type === "group") return this.groups.get(e)?.titleRect() ?? this.layout.rects.get(e);
    if (e === o) {
      const i = this.layout.frames.get(e);
      if (i) return { x: i.rect.x, y: i.rect.y, width: i.rect.width, height: i.title };
    }
    return this.layout.rects.get(e);
  }
  obstacles(e) {
    const n = this.obstacleCache.get(e);
    if (n) return n;
    const s = this.state(e), r = Re(s.lasting), o = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!s.drawn.has(c)) continue;
      const u = s.objects.get(c);
      if (c === r && l.frame) {
        o.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      o.push(zt(l.rect, bt.node));
      const h = l.badgeRect(u?.badge ?? null);
      h && o.push(zt(h, 2)), o.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      s.drawn.has(c) && o.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!s.drawn.has(c)) continue;
      const u = s.objects.get(c)?.status;
      if (r !== null && At(this.model, c, s.lasting)) {
        const d = this.stubs.get(c)?.get(r);
        if (!d) continue;
        const f = d.line.labelRect(u);
        f && o.push(zt(f, bt.label)), o.push(zt(d.stub.nameRect, bt.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const h = l.labelRect(u);
      h && o.push(zt(h, bt.label)), i.push(l.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of s.moment.packets) {
      const l = wr(c.label, c.tone, this.env.measure), u = this.trackFor(e, `packet:${String(c.index)}`, c.hops, l);
      if (u)
        for (const h of u.hops) {
          const d = Math.max(8, l / 2);
          for (let f = h.lo; f <= h.hi + 0.01; f += d) {
            const p = h.line.at(h.line.length > 0 ? f / h.line.length : 0).point;
            o.push({ x: p.x - l / 2, y: p.y - Ie.height / 2, width: l, height: Ie.height });
          }
        }
    }
    const a = { rects: o, lines: i };
    return this.obstacleCache.set(e, a), a;
  }
  trackFor(e, n, s, r) {
    const o = `${String(e)}|${n}|${String(r)}`;
    if (this.tracks.has(o)) return this.tracks.get(o) ?? null;
    const i = [];
    let a = 0;
    const c = Ie.height;
    for (const u of s) {
      const h = u.edge === null ? void 0 : this.edges.get(u.edge);
      if (!h)
        return this.tracks.set(o, null), null;
      const d = u.forward ? h.geometry.samples : [...h.geometry.samples].reverse(), f = new ca(d), p = f.length, m = ($, b) => {
        const x = f.at($ / Math.max(1, p)).point, k = f.at(b / Math.max(1, p)).point, z = Math.hypot(k.x - x.x, k.y - x.y) || 1;
        return { x: (k.x - x.x) / z, y: (k.y - x.y) / z };
      }, y = ($) => Math.abs($.x) * (r / 2) + Math.abs($.y) * (c / 2) + Ie.clear;
      let g = y(m(0, Math.min(p, Ao.probe))), w = p - y(m(p, Math.max(0, p - Ao.probe)));
      w < g && (g = p / 2, w = p / 2), i.push({ line: f, lo: g, hi: w, start: a }), a += w - g;
    }
    const l = { hops: i, total: a, width: r };
    return this.tracks.set(o, l), l;
  }
  placePacket(e, n) {
    const s = e.hops[e.hops.length - 1];
    if (!s) return null;
    const r = (c, l) => c.line.at(c.line.length > 0 ? l / c.line.length : 0).point;
    if (n.still) return { point: r(s, s.hi), opacity: n.opacity };
    const o = n.fraction * e.total;
    let i = e.hops[0];
    for (const c of e.hops) o >= c.start - 1e-3 && (i = c);
    const a = Math.min(i.hi, i.lo + Math.max(0, o - i.start));
    return { point: r(i, a), opacity: n.opacity };
  }
  prefixOf(e, n) {
    return this.model.ancestors(e).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(es);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, U(this.pattern, "patternTransform", `scale(${_(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [r, o] of this.groups) {
      const i = e.objects.get(r);
      i && o.draw(i);
    }
    for (const [r, o] of this.edges) {
      const i = e.objects.get(r);
      if (!i) continue;
      const a = e.forms.get(r);
      o.draw(i, e.highlight.get(r) ?? 0, a ? a.line : 1);
      const c = this.stubs.get(r);
      if (c)
        for (const [l, u] of c) {
          const h = u.stub.other;
          u.draw(i, a?.stubs.get(l) ?? 0, e.objects.get(h)?.label.to ?? this.model.get(h)?.label ?? h);
        }
    }
    for (const [r, o] of this.nodes) {
      const i = e.objects.get(r);
      i && o.draw(i, e.open.get(r) ?? 0, e.busyPhase, o.frame ? this.prefixOf(r, e) : "");
    }
    for (const [r, o] of this.levels)
      r !== null && U(o.root, "visibility", (e.open.get(r) ?? 0) > 0 ? null : "hidden");
    const s = /* @__PURE__ */ new Set();
    for (const r of e.packets) {
      const o = this.levels.get(r.level);
      if (!o) continue;
      let i = o.packetViews.get(r.key);
      i || (i = new Ym(this.env.document, o.packets, this.env), o.packetViews.set(r.key, i)), i.setup(r.tone, r.label);
      const a = this.trackFor(e.step, r.key, r.hops, i.width), c = a ? this.placePacket(a, r) : null;
      c && (U(i.root, "transform", Be(c.point.x, c.point.y)), Y(i.root, c.opacity), s.add(i));
    }
    for (const r of this.levels.values()) for (const o of r.packetViews.values()) s.has(o) || Y(o.root, 0);
  }
  shapes(e) {
    return Wm(this.engine, this.layout, e);
  }
  back(e) {
    return Bm(this.engine, this.layout, e);
  }
  destroy() {
    this.element.remove();
  }
}
class eg {
  constructor(e) {
    this.scene = e, this.model = new vr(e), this.machine = new sa(this.model.index, e.steps, oa(this.model)), this.selection = Um(this);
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
  state(e) {
    return this.machine.state(e);
  }
  seeds(e) {
    return this.machine.seeds(e);
  }
  frame(e, n, s, r) {
    return e < 0 ? Ds(this.model, this.machine, -1, 0, r, !1) : aa(this.model, this.machine, e, n, s, r);
  }
  leaving(e, n, s) {
    return Ds(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Qm(this, e);
  }
}
const ue = {
  titleX: 22,
  titleY: 18,
  titleMax: 560,
  titleGap: 14,
  titleShare: 0.62,
  titleMin: 160,
  noteMax: 236,
  notePadX: 11,
  notePadY: 8,
  noteGap: 16
};
function Oa(t) {
  return Math.max(ue.titleMin, Math.min(ue.titleMax, t * ue.titleShare - ue.titleX));
}
function tg(t, e, n) {
  return $t(t, D.title, Oa(e), n).length * D.title.line;
}
function Ea(t, e, n) {
  let s = 0;
  for (const r of t) s = Math.max(s, tg(r, e, n));
  return s > 0 ? Math.max(0, ue.titleY + s + ue.titleGap - je.pad / 2) : 0;
}
const rn = /* @__PURE__ */ new Map(), ng = 64;
function sg(t) {
  const e = JSON.stringify(t), n = rn.get(e);
  if (n) return n;
  const s = rg(t);
  if (rn.size >= ng) {
    const r = rn.keys().next().value;
    r !== void 0 && rn.delete(r);
  }
  return rn.set(e, s), s;
}
function Ro(t, e, n) {
  const s = je.minText / xa;
  return {
    width: (t * s + 2 * je.pad) / je.width * rt.width,
    height: (e * s + 2 * je.pad + n) / je.height * rt.height
  };
}
function rg(t) {
  const e = new vr(t), n = Ma(e, Us, Vs), s = Ea(t.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), je.width, Us), r = (d) => Math.max(d.width / rt.width, d.height / rt.height);
  let o = Ro(n.top.width, n.top.height, s), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of t.steps) if (typeof d.open == "string") for (const f of [...e.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = Ro(f.bounds.width, f.bounds.height, s);
    r(p) > r(o) && (o = p, i = `the inside of "${d}"`);
  }
  const c = [...e.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${We(c)})` : "", h = [...e.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: o.width,
    height: o.height,
    narrower: `Make ${i} narrower: shorten the longest labels${l}, leave out nodes and edges the story does not need${h}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${i} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function yn(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function og(t) {
  return yn({ ...t, id: t.id ?? rp(t.from, t.to), style: t.style ?? "sync" });
}
function ig(t) {
  return yn({ ...t });
}
function ag(t) {
  const { inside: e, ...n } = t, s = yn({ ...n });
  return e && (s.inside = Ta(e)), s;
}
function Ta(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(ag),
    edges: (t.edges ?? []).map(og),
    groups: (t.groups ?? []).map(ig)
  };
}
function cg(t) {
  const { send: e, ...n } = t, s = yn({ ...n });
  return e && (s.send = e.map((r) => yn({ ...r, tone: r.tone ?? "request" }))), s;
}
function lg(t) {
  const e = Ta(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(cg)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const ug = [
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
], hg = ["sync", "async", "data"], Pa = ["right", "down"], dg = ["request", "response", "event", "data", "error"], Ia = Qe({
  id: Yt.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: Je,
  to: Je,
  label: as.optional(),
  style: ht(hg).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: os().optional(),
  ...pr
}), Aa = Qe({
  id: Yt,
  label: as,
  hidden: os().optional(),
  ...pr
}), ja = Qe({
  id: Yt,
  kind: ht(ug),
  label: as,
  sublabel: qi.optional(),
  group: Yt.optional().describe("Id of a group on the same level"),
  hidden: os().optional(),
  get inside() {
    return fg.optional();
  },
  ...pr
}), fg = Qe({
  direction: ht(Pa).optional(),
  get nodes() {
    return Oe(ja).min(1).max(G.nodesPerLevel.hard);
  },
  edges: Oe(Ia).max(G.edgesPerLevel.hard).optional(),
  groups: Oe(Aa).max(G.groupsPerLevel.hard).optional()
}), pg = Qe({
  path: Oe(Je).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Xe().min(1).max(G.packetLabel.hard).optional(),
  tone: ht(dg).optional(),
  with: qt("previous").optional().describe("Start together with the packet before it")
}), mg = {
  direction: ht(Pa).optional(),
  nodes: Oe(ja).min(1).max(G.nodesPerLevel.hard),
  edges: Oe(Ia).max(G.edgesPerLevel.hard).optional(),
  groups: Oe(Aa).max(G.groupsPerLevel.hard).optional()
}, gg = {
  send: Oe(pg).max(G.packetsPerStep.hard).optional(),
  open: Xe().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, vg = Zf("flow", mg, gg), bg = 3, yg = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${bg * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${D.packet.size}px; font-weight: ${D.packet.weight}; }
`, wg = ep({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: vg,
  css: yg,
  normalise: lg,
  check: (t, e, n) => {
    Np(t, e, n);
  },
  size: (t) => sg(t),
  engine: (t) => new eg(t)
}), xg = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: wg
}, Symbol.toStringTag, { value: "Module" })), wn = new Map(Object.values(xg).map((t) => [t.name, t])), Ra = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"], Dt = "http://www.w3.org/2000/svg";
class kg {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = Qs();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(e) {
    const n = this.scene.steps[e];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: me.short } }] : [];
  }
  base(e) {
    const n = { kind: "all" };
    return { common: { titles: e, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: Ke(this.scene.title, this.scene.title, 1) };
  }
  frame(e, n, s, r) {
    if (e < 0) return this.base([]);
    const o = [], i = e > 0 ? this.scene.steps[e - 1]?.title : void 0, a = mn(n, r);
    i !== void 0 && a > 0 && o.push({ key: `title:${String(e - 1)}`, step: e - 1, text: i, opacity: a });
    const c = this.scene.steps[e]?.title, l = lt(s.byId.get("title"), n);
    return c !== void 0 && l > 0 && o.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(o);
  }
  leaving(e, n, s) {
    const r = this.scene.steps[e]?.title, o = mn(n, s);
    return this.base(r !== void 0 && o > 0 ? [{ key: `title:${String(e)}`, step: e, text: r, opacity: o }] : []);
  }
  createView(e) {
    return new $g(this.scene, e);
  }
}
const Ft = { x: 0, y: 0, width: 420, height: 160 };
class $g {
  element;
  world;
  content;
  constructor(e, n) {
    const s = n.document;
    this.element = s.createElementNS(Dt, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(Dt, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(Dt, "g"), this.world.appendChild(this.content);
    const r = s.createElementNS(Dt, "rect");
    r.setAttribute("x", "0"), r.setAttribute("y", "0"), r.setAttribute("width", String(Ft.width)), r.setAttribute("height", String(Ft.height)), r.setAttribute("rx", "14"), r.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(r);
    const o = s.createElementNS(Dt, "text");
    o.setAttribute("x", String(Ft.width / 2)), o.setAttribute("y", "70"), o.setAttribute("class", "rv-placeholder-title"), o.textContent = e.title, this.content.appendChild(o);
    const i = s.createElementNS(Dt, "text");
    i.setAttribute("x", String(Ft.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...Ft }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...Ft }], lines: [] };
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
const Mg = { drawn: wn, named: Ra };
function Ca(t) {
  return Yf(t, Mg);
}
function Sg(t) {
  const e = wn.get(t.template);
  return e ? e.engine(t) : new kg(t);
}
function kr(t) {
  return new Xf(t, Sg);
}
function Na(t) {
  const e = Ca(t);
  if (!e.ok) throw new Xs(e.issues, e.warnings);
  return kr(e.value);
}
function yv(t) {
  const e = Na(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const _g = `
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
  font-family: ${Fs};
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
.rv-root[data-theme="light"] {
  --rv-bg: color-mix(in srgb, var(--rv-paper) 91%, var(--rv-middle));
  --rv-surface: var(--rv-paper);
  --rv-frame-fill: color-mix(in srgb, var(--rv-paper) 82%, var(--rv-middle));
  --rv-open-fill: color-mix(in srgb, var(--rv-paper) 94%, var(--rv-middle));
  --rv-line: var(--rv-ink);
  --rv-edge: color-mix(in srgb, var(--rv-ink) 74%, var(--rv-middle));
  --rv-mid: color-mix(in srgb, var(--rv-middle) 86%, var(--rv-ink));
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
.rv-root svg.rv-svg { position: absolute; inset: 0; display: block; width: 100%; height: 100%; overflow: visible; transform-origin: 0 0; }
.rv-root text { font-family: ${Fs}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${ua}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${D.frameTitle.size}px; font-weight: ${D.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${D.stubName.size}px; font-weight: ${D.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${D.label.size}px; font-weight: ${D.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${D.sublabel.size}px; font-weight: ${D.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${D.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${D.groupLabel.size}px; font-weight: ${D.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${D.edgeLabel.size}px; font-weight: ${D.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${D.badge.size}px; font-weight: ${D.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${D.title.size}px; font-weight: ${D.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${D.callout.size}px; font-weight: ${D.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function zg(t) {
  return _g.replace(/PREFIX/g, t);
}
const Za = {
  maxScale: je.maxScale,
  pad: je.pad
};
function La(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function pn(t, e) {
  const n = t.rect, s = Math.max(1, e.width - 2 * e.pad), r = Math.max(1, e.height - e.top - 2 * e.pad), o = s / Math.max(1, n.width), i = r / Math.max(1, n.height), a = Za.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(o, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function Da(t, e, n, s) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const r = La(s), o = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: o };
  const a = r.x + e.zoom * (t.cx - e.cx) / (1 - i), c = r.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - r.x) / t.zoom + t.cx, u = (c - r.y) / t.zoom + t.cy;
  return { cx: l - (a - r.x) / o, cy: u - (c - r.y) / o, zoom: o };
}
function Gt(t, e) {
  const n = La(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function Et(t, e, n, s) {
  const r = Gt(t, e);
  return { x: r.x + n * r.scale, y: r.y + s * r.scale };
}
const xe = {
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
  narrowCost: 2e3,
  bigShare: 0.25
};
class Og {
  constructor(e, n, s) {
    this.doc = e, this.measure = s, this.root = j(e, "g", { class: "rv-hud" }, n), this.noteLayer = j(e, "g", {}, this.root), this.titleLayer = j(e, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(e, n) {
    const s = /* @__PURE__ */ new Set(), r = Oa(n);
    for (const o of e) {
      s.add(o.key);
      let i = this.titles.get(o.key);
      if (!i) {
        const a = j(this.doc, "g", {}, this.titleLayer), c = j(this.doc, "rect", { class: "rv-title-rule", x: ue.titleX, y: ue.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new ot(this.doc, a, "rv-title-text", D.title, this.measure) }, this.titles.set(o.key, i);
      }
      i.text.set(o.text, { x: ue.titleX + 13, y: ue.titleY, anchor: "start", width: r, line: D.title.line }), U(i.rule, "height", Math.max(1, i.text.lineCount()) * D.title.line - 4), Y(i.root, o.opacity);
    }
    for (const [o, i] of this.titles)
      s.has(o) || (i.root.remove(), this.titles.delete(o));
  }
  noteSize(e, n = ue.noteMax) {
    const s = $t(e, D.callout, n, this.measure);
    let r = 0;
    for (const o of s) r = Math.max(r, this.measure.width(o, D.callout));
    return { width: Math.ceil(r) + 2 * ue.notePadX, height: s.length * D.callout.line + 2 * ue.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(e, n, s, r, o, i = []) {
    const a = xe.bigShare * o.width * o.height, c = i.filter((u) => u.width * u.height <= a);
    let l = null;
    return [ue.noteMax, ...xe.narrower.filter((u) => u < ue.noteMax)].forEach((u, h) => {
      if (l && l.score < xe.cover) return;
      const d = this.placeWrapped(e, u, n, s, r, o, c), f = d.score + h * xe.narrowCost;
      (!l || f < l.score) && (l = { score: f, placement: d.placement });
    }), l?.placement ?? { dx: 0, dy: 0, ...this.noteSize(e), wrap: ue.noteMax };
  }
  placeWrapped(e, n, s, r, o, i, a) {
    const c = this.noteSize(e, n), l = c.width, u = c.height, h = s.x + s.width / 2, d = s.y + s.height / 2, f = (k) => Math.max(i.x, Math.min(i.x + i.width - l, k)), p = (k) => Math.max(i.y, Math.min(i.y + i.height - u, k)), m = [];
    for (const k of xe.rings) {
      const z = ue.noteGap + k;
      for (const S of xe.angles) {
        const R = Math.cos(S * Math.PI / 180), Z = -Math.sin(S * Math.PI / 180), W = Math.min(
          Math.abs(R) > 1e-6 ? (s.width / 2 + z + l / 2) / Math.abs(R) : 1 / 0,
          Math.abs(Z) > 1e-6 ? (s.height / 2 + z + u / 2) / Math.abs(Z) : 1 / 0
        );
        m.push([f(h + R * W - l / 2), p(d + Z * W - u / 2)]);
      }
    }
    const y = Math.min(xe.grid, Math.max(xe.gridMin, Math.round(Math.min(i.width, i.height) / xe.gridCells)));
    for (let k = i.y; k <= i.y + i.height - u; k += y)
      for (let z = i.x; z <= i.x + i.width - l; z += y) m.push([z, k]);
    const g = (k) => Zt(k, s) >= 0.5 * Math.min(k.width * k.height, s.width * s.height), w = r.rects.filter((k) => !g(k)), $ = [];
    for (const k of r.lines)
      for (let z = 0; z + 1 < k.length; z++) {
        const S = k[z], R = k[z + 1];
        $.push([S.x, S.y, R.x, R.y]);
      }
    let b = m[0] ?? [h, d], x = 1 / 0;
    return m.forEach(([k, z], S) => {
      const R = { x: k, y: z, width: l, height: u }, Z = Math.max(k, Math.min(h, k + l)), W = Math.max(z, Math.min(d, z + u)), te = Math.max(s.x, Math.min(Z, s.x + s.width)), V = Math.max(s.y, Math.min(W, s.y + s.height));
      let B = S * xe.order + Math.hypot(Z - te, W - V) * xe.length;
      Zt(R, s) > 0 && (B += xe.forbid);
      for (const re of a) (Zt(R, re) > 0 || Zt(re, s) === 0 && nn(Z, W, te, V, re)) && (B += xe.forbid);
      for (const re of o) {
        if (B >= x) return;
        Zt(R, re.bubble) > 0 && (B += xe.forbid), nn(Z, W, te, V, re.bubble) && (B += xe.forbid);
        const [se, J, ie, ye] = re.leader;
        nn(se, J, ie, ye, R) && (B += xe.forbid);
      }
      let ne = 0, de = 0;
      for (const re of w) {
        if (B >= x) return;
        const se = Zt(R, re);
        se > 0 && (ne += se, de++), nn(Z, W, te, V, re) && (B += xe.leaderText);
      }
      ne > 0 && (B += xe.cover + de * xe.object + ne * xe.area);
      for (const [re, se, J, ie] of $) {
        if (B >= x) return;
        nn(re, se, J, ie, R) && (B += xe.line);
      }
      B < x && (x = B, b = [k, z]);
    }), { score: x, placement: { dx: b[0] - h, dy: b[1] - d, width: l, height: u, wrap: n } };
  }
  leader(e, n) {
    const s = e.x + e.width / 2, r = e.y + e.height / 2, o = s + n.dx, i = r + n.dy, a = Math.max(o, Math.min(s, o + n.width)), c = Math.max(i, Math.min(r, i + n.height)), l = Math.max(e.x, Math.min(a, e.x + e.width)), u = Math.max(e.y, Math.min(c, e.y + e.height));
    return [a, c, l, u];
  }
  drawNote(e, n, s) {
    let r = this.notes.get(e.key);
    if (!r) {
      const f = j(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [w, $] of this.notes) Co(w, e.key) > 0 && (p === null || Co(w, this.keyOf(p)) < 0) && (p = $.root);
      this.noteLayer.insertBefore(f, p);
      const m = j(this.doc, "line", { class: "rv-note-leader" }, f), y = j(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), g = j(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      r = { root: f, box: g, leader: m, dot: y, text: new ot(this.doc, f, "rv-note-text", D.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, r);
    }
    const o = n.x + n.width / 2, i = n.y + n.height / 2, a = o + s.dx, c = i + s.dy;
    U(r.box, "x", a), U(r.box, "y", c), U(r.box, "width", s.width), U(r.box, "height", s.height), r.text.set(e.text, { x: a + ue.notePadX, y: c + ue.notePadY, anchor: "start", width: s.wrap + 1, line: D.callout.line });
    const l = Math.max(a, Math.min(o, a + s.width)), u = Math.max(c, Math.min(i, c + s.height)), h = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(u, n.y + n.height));
    return U(r.leader, "x1", l), U(r.leader, "y1", u), U(r.leader, "x2", h), U(r.leader, "y2", d), U(r.dot, "cx", h), U(r.dot, "cy", d), Y(r.root, e.opacity), { x: a, y: c, width: s.width, height: s.height };
  }
  keyOf(e) {
    for (const [n, s] of this.notes) if (s.root === e) return n;
    return "";
  }
  retainNotes(e) {
    for (const [n, s] of this.notes)
      e.has(n) || (s.root.remove(), this.notes.delete(n));
  }
  clear() {
    this.drawTitles([], 0), this.retainNotes(/* @__PURE__ */ new Set());
  }
}
function Co(t, e) {
  const n = t.split(":").map((r) => /^\d+$/.test(r) ? Number(r) : r), s = e.split(":").map((r) => /^\d+$/.test(r) ? Number(r) : r);
  for (let r = 0; r < Math.max(n.length, s.length); r++) {
    const o = n[r], i = s[r];
    if (o !== i)
      return o === void 0 ? -1 : i === void 0 ? 1 : typeof o == "number" && typeof i == "number" ? o - i : String(o) < String(i) ? -1 : 1;
  }
  return 0;
}
const Ee = {
  select: 4,
  focus: 8,
  point: 14,
  pointWidth: 6,
  bracket: 10,
  inset: { select: 2, focus: 5, point: 1 },
  lineBracket: 7,
  pointerGap: 5,
  back: { radius: 11, gap: 6 },
  tip: { gap: 10 },
  hit: { line: 6, body: 2, back: 13 }
}, Eg = `
.rv-root .rv-sign path { fill: none; }
.rv-root .rv-sign-select { stroke: var(--rv-accent-line); stroke-width: 1.8; }
.rv-root .rv-sign-bracket { stroke: var(--rv-accent-line); stroke-width: 3; stroke-linecap: square; stroke-linejoin: miter; }
.rv-root .rv-sign-hover { stroke: var(--rv-mid); stroke-width: 1.6; }
.rv-root .rv-sign-focus { stroke: var(--rv-ring); stroke-width: 2.2; stroke-dasharray: 0.01 4.6; stroke-linecap: round; }
.rv-root .rv-sign-point { stroke: var(--rv-accent-line); stroke-opacity: 0.38; stroke-width: ${String(Ee.pointWidth)}; }
.rv-root .rv-sign-line { stroke-linecap: butt; stroke-linejoin: round; }
.rv-root .rv-sign-line.rv-sign-select { stroke-opacity: 0.45; stroke-width: 8; }
.rv-root .rv-sign-line.rv-sign-hover { stroke-opacity: 0.5; stroke-width: 8; }
.rv-root .rv-sign-line.rv-sign-focus { stroke-opacity: 0.2; stroke-width: 16; stroke-dasharray: none; }
.rv-root .rv-sign-line.rv-sign-point { stroke-opacity: 0.22; stroke-width: 26; }
.rv-root .rv-sign-ends { stroke: var(--rv-accent-line); stroke-width: 2.2; stroke-linecap: round; }
.rv-root .rv-sign-pointer { fill: var(--rv-accent-line) !important; stroke: var(--rv-bg); stroke-width: 1.4; stroke-linejoin: round; }
.rv-root .rv-back-box { fill: var(--rv-surface); stroke: var(--rv-line); stroke-width: 1.2; }
.rv-root .rv-back.rv-hot .rv-back-box { stroke: var(--rv-accent-line); stroke-width: 1.8; }
.rv-root .rv-back-glyph { fill: none; stroke: var(--rv-text); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-marquee { fill: var(--rv-halo); stroke: var(--rv-accent-line); stroke-width: 1.2; stroke-dasharray: 4 3; }
.rv-root .rv-tip-box { fill: var(--rv-surface); stroke: var(--rv-line); stroke-width: 1; }
.rv-root .rv-tip-title { fill: var(--rv-text); font-size: ${String(D.callout.size)}px; font-weight: 600; }
.rv-root .rv-tip-text { fill: var(--rv-text-2); font-size: ${String(D.callout.size)}px; font-weight: ${String(D.callout.weight)}; }
.rv-root .rv-point-box { fill: var(--rv-accent-fill); }
.rv-root .rv-point-text { fill: var(--rv-on-accent); font-size: ${String(D.callout.size)}px; font-weight: ${String(D.callout.weight)}; }
.rv-root .rv-point-leader { stroke: var(--rv-accent-fill); stroke-width: 1.4; }
`, Tg = "M0 0L0 15.5L4 11.8L7.1 18.4L9.8 17.2L6.8 10.7L12 10.6Z";
function Bt(t, e) {
  const n = e({ x: t.x, y: t.y }), s = e({ x: t.x + t.width, y: t.y + t.height });
  return { x: Math.min(n.x, s.x), y: Math.min(n.y, s.y), width: Math.abs(s.x - n.x), height: Math.abs(s.y - n.y) };
}
function No(t, e) {
  if (t.form !== "line") return Bt(t.rect, e);
  let n = 1 / 0, s = 1 / 0, r = -1 / 0, o = -1 / 0;
  const i = (a) => {
    n = Math.min(n, a.x), s = Math.min(s, a.y), r = Math.max(r, a.x), o = Math.max(o, a.y);
  };
  for (const a of t.points) i(e(a));
  for (const a of t.areas) {
    const c = Bt(a, e);
    i(c), i({ x: c.x + c.width, y: c.y + c.height });
  }
  return { x: n, y: s, width: Math.max(0, r - n), height: Math.max(0, o - s) };
}
function Zo(t, e) {
  return { x: t.x - e, y: t.y - e, width: Math.max(0, t.width + 2 * e), height: Math.max(0, t.height + 2 * e) };
}
function Pg(t) {
  return t.map((e, n) => `${n === 0 ? "M" : "L"}${_(e.x)} ${_(e.y)}`).join("");
}
function Ig(t, e) {
  const n = Math.min(e, t.width / 3, t.height / 3), s = t.x, r = t.y, o = t.x + t.width, i = t.y + t.height;
  return [
    `M${_(s)} ${_(r + n)}V${_(r)}H${_(s + n)}`,
    `M${_(o - n)} ${_(r)}H${_(o)}V${_(r + n)}`,
    `M${_(o)} ${_(i - n)}V${_(i)}H${_(o - n)}`,
    `M${_(s + n)} ${_(i)}H${_(s)}V${_(i - n)}`
  ].join("");
}
function Lo(t, e, n) {
  const s = e.x - t.x, r = e.y - t.y, o = Math.hypot(s, r) || 1, i = -r / o, a = s / o;
  return `M${_(t.x + i * n)} ${_(t.y + a * n)}L${_(t.x - i * n)} ${_(t.y - a * n)}`;
}
function Ag(t) {
  let e = 0;
  for (let s = 1; s < t.length; s++) e += Math.hypot(t[s].x - t[s - 1].x, t[s].y - t[s - 1].y);
  let n = 0;
  for (let s = 1; s < t.length; s++) {
    const r = t[s - 1], o = t[s], i = Math.hypot(o.x - r.x, o.y - r.y);
    if (n + i >= e / 2 && i > 0) {
      const a = (e / 2 - n) / i;
      return { at: { x: r.x + (o.x - r.x) * a, y: r.y + (o.y - r.y) * a }, normal: { x: -(o.y - r.y) / i, y: (o.x - r.x) / i } };
    }
    n += i;
  }
  return { at: t[0] ?? { x: 0, y: 0 }, normal: { x: 0, y: -1 } };
}
class Do {
  constructor(e, n) {
    this.doc = e, this.root = j(e, "g", { class: "rv-signs" }, n), this.backRoot = j(e, "g", { class: "rv-back" }, this.root), j(this.doc, "circle", { class: "rv-back-box", r: Ee.back.radius }, this.backRoot), j(this.doc, "path", { class: "rv-back-glyph", d: "M2 -5L-3 0L2 5" }, this.backRoot), Y(this.backRoot, 0);
  }
  doc;
  root;
  views = [];
  backRoot;
  view(e) {
    let n = this.views[e];
    if (!n) {
      const s = j(this.doc, "g", { class: "rv-sign" }, this.root);
      n = {
        root: s,
        point: j(this.doc, "path", {}, s),
        focus: j(this.doc, "path", {}, s),
        hover: j(this.doc, "path", {}, s),
        select: j(this.doc, "path", {}, s),
        bracket: j(this.doc, "path", {}, s),
        pointer: j(this.doc, "path", { class: "rv-sign-pointer", d: Tg }, s)
      }, this.views[e] = n, this.root.insertBefore(n.root, this.backRoot);
    }
    return n;
  }
  draw(e, n) {
    let s = 0;
    for (const r of e)
      r.opacity <= 0 || !(r.selected || r.hovered || r.focused || r.pointed) || r.shapes.forEach((o, i) => {
        const a = this.view(s++);
        Y(a.root, r.opacity), this.drawShape(a, o, r, n, i === 0);
      });
    for (let r = s; r < this.views.length; r++) {
      const o = this.views[r];
      o && Y(o.root, 0);
    }
  }
  drawShape(e, n, s, r, o) {
    const i = (g, w, $, b) => {
      Y(g, w ? 1 : 0), w && (U(g, "class", $), U(g, "d", b));
    }, a = s.hovered && !s.selected;
    if (n.form === "line") {
      const g = n.points.map(r), w = Pg(g);
      i(e.point, s.pointed, "rv-sign-line rv-sign-point", w), i(e.focus, s.focused, "rv-sign-line rv-sign-focus", w), i(e.hover, a, "rv-sign-line rv-sign-hover", w), i(e.select, s.selected, "rv-sign-line rv-sign-select", w);
      const $ = g[0], b = g[g.length - 1], x = $ && b && g.length > 1 ? `${Lo($, g[1], Ee.lineBracket)}${Lo(b, g[g.length - 2], Ee.lineBracket)}` : "";
      i(e.bracket, s.selected && x !== "", "rv-sign-ends", x);
      const k = Ag(g), z = { x: k.at.x + k.normal.x * 4, y: k.at.y + k.normal.y * 4 }, S = Math.atan2(k.normal.y, k.normal.x) * 180 / Math.PI - 45;
      this.pointer(e, s.pointed && o, z, S);
      return;
    }
    const c = n.form === "inset", l = Bt(n.rect, r), u = l.width / Math.max(1e-6, n.rect.width), h = n.form === "body" ? n.radius * u : 2, d = (g) => {
      const w = Zo(l, g);
      return Xt(w.x, w.y, w.width, w.height, Math.max(0, h + g));
    }, f = c ? Ee.inset : { select: Ee.select, focus: Ee.focus, point: Ee.point }, p = c ? -1 : 1;
    i(e.point, s.pointed, "rv-sign-point", d(p * f.point)), i(e.focus, s.focused, "rv-sign-focus", d(p * f.focus)), i(e.hover, a, "rv-sign-hover", d(p * f.select)), i(e.select, s.selected, "rv-sign-select", d(p * f.select)), i(e.bracket, s.selected, "rv-sign-bracket", Ig(Zo(l, p * f.select), Ee.bracket));
    const m = c ? Ee.pointerGap : Ee.point + Ee.pointWidth / 2 + 1, y = { x: l.x - m * 0.72, y: l.y - m * 0.72 };
    this.pointer(e, s.pointed && o, y, 180);
  }
  pointer(e, n, s, r) {
    Y(e.pointer, n ? 1 : 0), n && U(e.pointer, "transform", `${Be(s.x, s.y)} rotate(${_(r)})`);
  }
  drawBack(e, n) {
    Y(this.backRoot, e ? 1 : 0), e && (U(this.backRoot, "transform", Be(e.x, e.y)), U(this.backRoot, "class", n ? "rv-back rv-hot" : "rv-back"));
  }
  static backCentre(e) {
    return { x: e.x - Ee.back.radius - Ee.back.gap, y: e.y };
  }
}
class jg {
  rect;
  constructor(e, n) {
    this.rect = j(e, "rect", { class: "rv-marquee" }, n), Y(this.rect, 0);
  }
  draw(e) {
    Y(this.rect, e ? 1 : 0), e && (U(this.rect, "x", e.x), U(this.rect, "y", e.y), U(this.rect, "width", e.width), U(this.rect, "height", e.height));
  }
}
class Fo {
  root;
  leader;
  box;
  title;
  body;
  key = "";
  size = { width: 0, height: 0 };
  constructor(e, n, s, r) {
    this.root = j(e, "g", { class: r === "note" ? "rv-tip" : "rv-point-tip" }, n), this.leader = j(e, "line", { class: "rv-point-leader" }, this.root), this.box = j(e, "rect", { class: r === "note" ? "rv-tip-box" : "rv-point-box", rx: 8 }, this.root), this.title = r === "note" ? new ot(e, this.root, "rv-tip-title", { ...D.callout, weight: 600 }, s) : null, this.body = new ot(e, this.root, r === "note" ? "rv-tip-text" : "rv-point-text", D.callout, s), Y(this.root, 0);
  }
  layout(e, n) {
    return { x: e + ue.notePadX, y: n + ue.notePadY, anchor: "start", width: ue.noteMax + 1, line: D.callout.line };
  }
  measureText(e, n) {
    const s = `${e ?? ""}\0${n}`;
    if (s === this.key) return this.size;
    this.title?.set(e, this.layout(0, 0)), this.body.set(n, this.layout(0, 0));
    const r = [...this.title?.lineWidths() ?? [], ...this.body.lineWidths()], o = (this.title?.lineCount() ?? 0) + this.body.lineCount();
    return this.key = s, this.size = { width: Math.ceil(Math.max(0, ...r)) + 2 * ue.notePadX, height: o * D.callout.line + 2 * ue.notePadY }, this.size;
  }
  place(e, n, s) {
    const r = Ee.tip.gap, i = e.y - r - n.height >= s.y ? e.y - r - n.height : Math.min(s.y + s.height - n.height, e.y + e.height + r);
    return { x: Math.max(s.x, Math.min(s.x + s.width - n.width, e.x + e.width / 2 - n.width / 2)), y: Math.max(s.y, i) };
  }
  draw(e, n, s, r = null) {
    if (Y(this.root, n !== null && s ? 1 : 0), n === null || !s) return;
    const o = this.measureText(e, n);
    U(this.box, "x", s.x), U(this.box, "y", s.y), U(this.box, "width", o.width), U(this.box, "height", o.height), Y(this.leader, r ? 1 : 0), r && (U(this.leader, "x1", r[0]), U(this.leader, "y1", r[1]), U(this.leader, "x2", r[2]), U(this.leader, "y2", r[3]));
    const i = this.title?.lineCount() ?? 0;
    this.title?.set(e, this.layout(s.x, s.y)), this.body.set(n, { ...this.layout(s.x, s.y), y: s.y + ue.notePadY + i * D.callout.line });
  }
}
const pt = {
  double: 400,
  near: 6,
  drag: 4,
  wheelGap: 300,
  wheelRate: 15e-4,
  pinchRate: 0.01,
  lineHeight: 16
};
class Rg {
  constructor(e, n, s) {
    this.root = e, this.viewer = n, this.now = s, e.tabIndex = 0, e.style.touchAction = "none", e.style.outline = "none", this.listen(e, "pointerdown", (r) => this.down(r)), this.listen(e, "pointermove", (r) => this.moveTo(r)), this.listen(e, "pointerup", (r) => this.up(r)), this.listen(e, "pointercancel", (r) => this.cancel(r)), this.listen(e, "pointerleave", (r) => {
      r.pointerType !== "touch" && !this.press && this.viewer.hoverAt(null);
    }), this.listen(e, "wheel", (r) => this.wheel(r), { passive: !1 }), this.listen(e, "keydown", (r) => this.key(r)), this.listen(e, "focus", (r) => this.focused(r)), this.listen(e, "blur", () => this.viewer.blur()), this.listen(e, "dblclick", (r) => r.preventDefault());
  }
  root;
  viewer;
  now;
  cleanups = [];
  pointers = /* @__PURE__ */ new Map();
  press = null;
  pinch = null;
  pending = null;
  lastWheel = -1 / 0;
  mouseDown = !1;
  listen(e, n, s, r) {
    e.addEventListener(n, s, r), this.cleanups.push(() => e.removeEventListener(n, s, r));
  }
  local(e) {
    const n = this.root.getBoundingClientRect();
    return { x: e.clientX - n.left, y: e.clientY - n.top };
  }
  down(e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const n = this.local(e);
    this.pointers.set(e.pointerId, n);
    try {
      this.root.setPointerCapture(e.pointerId);
    } catch {
      this.mouseDown = !0;
    }
    if (this.mouseDown = !0, this.root.ownerDocument.activeElement !== this.root && this.root.focus({ preventScroll: !0 }), this.pointers.size === 2) {
      this.press = null, this.viewer.showMarquee(null), this.pinch = this.pinchOf(), this.viewer.finish(this.viewer.begin(), "zoom");
      return;
    }
    this.pointers.size > 2 || (this.press = { pointer: e.pointerId, x0: n.x, y0: n.y, x: n.x, y: n.y, shift: e.shiftKey, mode: "press", before: this.viewer.begin() });
  }
  pinchOf() {
    const [e, n] = [...this.pointers.values()];
    return !e || !n ? null : { distance: Math.max(1, Math.hypot(n.x - e.x, n.y - e.y)), x: (e.x + n.x) / 2, y: (e.y + n.y) / 2 };
  }
  moveTo(e) {
    const n = this.local(e);
    if (this.pointers.has(e.pointerId) && this.pointers.set(e.pointerId, n), this.pinch) {
      const r = this.pinchOf();
      if (!r) return;
      this.viewer.panBy(r.x - this.pinch.x, r.y - this.pinch.y), this.viewer.zoomAt(r.x, r.y, r.distance / this.pinch.distance), this.pinch = r, e.preventDefault();
      return;
    }
    const s = this.press;
    if (!s || s.pointer !== e.pointerId) {
      if (e.pointerType !== "touch" && !this.mouseDown) {
        const r = this.viewer.hit(n.x, n.y);
        this.viewer.hoverAt(r), this.root.style.cursor = r ? "pointer" : "";
      }
      return;
    }
    s.mode === "press" && Math.hypot(n.x - s.x0, n.y - s.y0) > pt.drag && (s.mode = s.shift ? "rect" : "pan", this.viewer.hoverAt(null), s.mode === "pan" && (this.flush(), this.root.style.cursor = "grabbing", this.viewer.finish(s.before, "pan"))), s.mode === "pan" && this.viewer.panBy(n.x - s.x, n.y - s.y), s.mode === "rect" && this.viewer.showMarquee(this.marquee(s, n)), s.x = n.x, s.y = n.y, e.preventDefault();
  }
  marquee(e, n) {
    return { x: Math.min(e.x0, n.x), y: Math.min(e.y0, n.y), width: Math.abs(n.x - e.x0), height: Math.abs(n.y - e.y0) };
  }
  release(e) {
    this.pointers.delete(e.pointerId);
    try {
      this.root.releasePointerCapture(e.pointerId);
    } catch {
      this.mouseDown = this.pointers.size > 0;
    }
    this.mouseDown = this.pointers.size > 0, this.pointers.size < 2 && (this.pinch = null);
  }
  up(e) {
    const n = this.press, s = this.local(e);
    if (this.release(e), !n || n.pointer !== e.pointerId || (this.press = null, this.root.style.cursor = "", n.mode === "pan")) return;
    if (n.mode === "rect") {
      this.viewer.showMarquee(null), this.flush(), this.viewer.addAll(this.viewer.enclosed(this.marquee(n, s))), this.viewer.finish(n.before, "select");
      return;
    }
    const r = this.viewer.hit(s.x, s.y);
    this.click(r?.kind === "back" ? "back" : r?.kind === "object" ? r.id : null, n.shift, s.x, s.y);
  }
  cancel(e) {
    this.release(e), this.press?.pointer === e.pointerId && (this.press = null, this.viewer.showMarquee(null));
  }
  flush() {
    const e = this.pending;
    e && (this.pending = null, e.id === null && this.viewer.clear(), this.viewer.finish(e.before, "select"));
  }
  tick() {
    this.pending && this.now() - this.pending.time > pt.double && this.flush();
  }
  busy() {
    return this.pending !== null;
  }
  click(e, n, s, r) {
    const o = this.now(), i = this.pending;
    if (i && o - i.time <= pt.double && e !== "back" && i.id === e && (s === null || i.x === null || i.y === null || r === null || Math.hypot(s - i.x, r - i.y) <= pt.near)) {
      this.pending = null, e === null ? this.viewer.goBack() : this.viewer.openInView(e), this.viewer.finish(i.before, "open");
      return;
    }
    this.flush();
    const a = this.viewer.begin();
    if (e === "back") {
      this.viewer.goBack(), this.viewer.finish(a, "open");
      return;
    }
    if (e !== null) {
      this.viewer.clickObject(e, n), this.viewer.isOpenable(e) ? this.pending = { time: o, id: e, x: s, y: r, before: a } : this.viewer.finish(a, "select");
      return;
    }
    if (n) {
      this.viewer.finish(a, "select");
      return;
    }
    if (this.viewer.canGoBack()) {
      this.pending = { time: o, id: null, x: s, y: r, before: a };
      return;
    }
    this.viewer.clear(), this.viewer.finish(a, "select");
  }
  wheel(e) {
    e.preventDefault();
    const n = this.local(e), s = e.deltaMode === 1 ? pt.lineHeight : e.deltaMode === 2 ? 400 : 1, r = e.deltaY * s;
    if (r === 0) return;
    const o = this.now();
    o - this.lastWheel > pt.wheelGap && (this.flush(), this.viewer.finish(this.viewer.begin(), "zoom")), this.lastWheel = o, this.viewer.zoomAt(n.x, n.y, Math.exp(-r * (e.ctrlKey ? pt.pinchRate : pt.wheelRate)));
  }
  key(e) {
    if (!(e.altKey || e.ctrlKey || e.metaKey))
      switch (e.key) {
        case "Tab":
          this.viewer.tab(e.shiftKey) && e.preventDefault();
          return;
        case "Enter":
        case " ": {
          const n = this.viewer.focused();
          if (n === null || (e.preventDefault(), e.repeat)) return;
          this.click(n, e.shiftKey, null, null);
          return;
        }
        case "Escape": {
          this.flush(), this.press = null, this.viewer.showMarquee(null);
          const n = this.viewer.begin();
          this.viewer.clear(), this.viewer.finish(n, "select"), e.preventDefault();
          return;
        }
        case "Backspace": {
          if (!this.viewer.canGoBack()) return;
          e.preventDefault(), this.flush();
          const n = this.viewer.begin();
          this.viewer.goBack(), this.viewer.finish(n, "open");
          return;
        }
        default:
          return;
      }
  }
  focused(e) {
    let n = !1;
    try {
      n = this.root.matches(":focus-visible");
    } catch {
      n = !1;
    }
    if (!n || this.mouseDown) return;
    const s = e.relatedTarget, r = s instanceof Node && (this.root.compareDocumentPosition(s) & 4) !== 0;
    this.viewer.focusEdge(r);
  }
  destroy() {
    for (const e of this.cleanups.splice(0)) e();
    this.root.removeAttribute("tabindex");
  }
}
function Cg(t, e) {
  return e === null ? [] : [...t.drill?.holders(e) ?? [], e];
}
function Ks(t, e, n, s) {
  const r = e.drill, o = s !== void 0 && r ? s : r?.open(n.step) ?? null, i = s !== void 0 && r ? r.drawn(n.step, s) : e.state(n.step).drawn;
  return { scene: t, source: e, ...n, drawn: i, openPath: Cg(e, o), picture: e.picture?.() ?? t.template };
}
function Fa(t, e) {
  const n = t.items.find((s) => s.id === e);
  return n ? { id: e, label: n.label, type: n.type, text: t.text, payload: t } : null;
}
function Uo(t, e) {
  if (!t.drawn.has(e)) return null;
  const n = Ba(t, [e]);
  return n ? Fa(n, e) : null;
}
function Ua(t, e, n) {
  const s = t.drill;
  if (!s) return;
  const r = s.holders(n), o = r[r.length - 1] ?? null;
  return s.drawn(e, o).has(n) ? o : void 0;
}
function Ng(t, e, n, s) {
  const r = Ks(t, e, n);
  if (r.drawn.has(s)) return Uo(r, s);
  const o = Ua(e, n.step, s);
  return o === void 0 ? null : Uo(Ks(t, e, n, o), s);
}
function Zg(t, e) {
  for (let n = e; n >= 0; n--) {
    const s = t.steps[n]?.part;
    if (s !== void 0) return s;
  }
  return null;
}
function Ga(t, e) {
  const n = new Set(t), s = e.filter((r) => n.has(r));
  for (const r of n) s.includes(r) || s.push(r);
  return s;
}
function Lg(t, e, n) {
  if (e.length === 0) return null;
  const s = new Set(t), r = e.filter((o) => !s.has(o));
  return Ga(r.length > 0 ? r : e, n)[0] ?? null;
}
function Dg(t, e) {
  if (t.length !== e.length) return !1;
  const n = new Set(t);
  return e.every((s) => n.has(s));
}
function Wa(t, e) {
  const n = t.source;
  return { step: t.step, state: n.state(t.step, e), drawn: t.drawn, openPath: t.openPath, label: (s) => n.label(s, n.state(t.step, s)) };
}
function Fg(t, e) {
  const n = Wa(t, e), s = t.source.facts(e, n), r = n.state.objects.get(e);
  if (!s || !r) return;
  const o = { id: e, type: s.type };
  s.kind !== void 0 && (o.kind = s.kind), o.label = n.label(e), r.sublabel !== null && (o.sublabel = r.sublabel), s.note !== void 0 && (o.note = s.note), s.ref && s.ref.length > 0 && (o.ref = s.ref.map((i) => ({ ...i }))), s.data && Object.keys(s.data).length > 0 && (o.data = { ...s.data });
  for (const [i, a] of Object.entries(s.extra ?? {})) o[i] = a;
  return o.state = {
    status: r.status,
    badge: r.badge,
    mark: r.mark,
    emphasis: n.state.emphasis.get(e) ?? "normal",
    packets: (s.packets ?? []).map((i) => ({ ...i })),
    callouts: n.state.callouts.filter((i) => i.at === e).map((i) => i.text)
  }, o.relations = s.relations.map((i) => ({ ...i })), { item: o, facts: s };
}
function Ba(t, e) {
  if (e.length === 0) return null;
  const n = Ga(e, t.source.order(t.drawn)).flatMap((o) => {
    const i = Fg(t, o);
    return i ? [i] : [];
  });
  if (n.length === 0) return null;
  const s = t.step >= 0 ? t.scene.steps[t.step] : void 0, r = {
    sceneId: t.scene.id ?? null,
    sceneTitle: t.scene.title,
    template: t.scene.template,
    index: t.index,
    step: t.step,
    stepCount: t.scene.steps.length,
    part: t.step >= 0 ? Zg(t.scene, t.step) : null,
    stepTitle: s?.title ?? null,
    say: s?.say ?? null,
    openPath: [...t.openPath],
    items: n.map((o) => o.item),
    text: ""
  };
  return r.text = qg(r, n.map((o) => o.facts), t), r;
}
const Ug = {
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
  "cell-of": "Cell of"
};
function Gg(t) {
  const e = Ug[t];
  if (e) return e;
  const n = t.replace(/-/g, " ");
  return `${n[0]?.toUpperCase() ?? ""}${n.slice(1)}`;
}
function Rn(t) {
  return /[.!?…]["”')]?$/.test(t) ? t : `${t}.`;
}
function Wg(t) {
  return t === null ? "null" : typeof t == "number" ? Ff(t) : String(t);
}
function Bg(t) {
  const e = t.line !== void 0 ? `${t.file}:${String(t.line)}` : t.file;
  return t.symbol !== void 0 ? `${e} (${t.symbol})` : e;
}
function Hg(t) {
  return t.label !== null ? `packet ${N(t.label)} (${t.tone})` : `packet (${t.tone})`;
}
function Vg(t, e) {
  const n = [`${e.noun} ${N(t.label)} (id ${t.id})`];
  return t.sublabel !== void 0 && n.push(N(t.sublabel)), n.push(...e.where ?? []), n.join(", ");
}
function Jg(t) {
  const e = [], n = t.state;
  return n.status !== "idle" && e.push(`Status: ${n.status}.`), n.badge !== null && e.push(`Badge: ${N(n.badge)}.`), n.mark !== null && e.push(`Marked as ${n.mark}.`), n.emphasis === "focused" && e.push("In focus."), n.emphasis === "dimmed" && e.push("Dimmed, out of focus."), e;
}
function Kg(t, e, n) {
  const s = [[`${String(n)}. ${Rn(Vg(t, e))}`, ...Jg(t)].join(" ")], r = (a) => s.push(`   ${a}`);
  t.note !== void 0 && r(`Note: ${Rn(t.note)}`), t.ref && r(`Code: ${t.ref.map(Bg).join("; ")}.`), t.data && r(`Facts: ${Object.entries(t.data).map(([a, c]) => `${a} = ${Wg(c)}`).join("; ")}.`);
  for (const a of e.sentences ?? []) r(Rn(a));
  const o = new Set(e.told ?? []), i = /* @__PURE__ */ new Map();
  for (const a of t.relations) {
    if (o.has(a.role)) continue;
    const c = a.viaLabel ? `${a.label} (${a.viaLabel})` : a.label;
    i.set(a.role, [...i.get(a.role) ?? [], c]);
  }
  for (const [a, c] of i) r(`${Gg(a)}: ${c.join(", ")}.`);
  t.state.packets.length > 0 && r(`Moving here now: ${t.state.packets.map(Hg).join(", ")}.`);
  for (const a of t.state.callouts) r(`Callout: ${N(a)}.`);
  for (const a of e.after ?? []) r(Rn(a));
  return s;
}
function qg(t, e, n) {
  const s = (i) => n.source.label(i, n.source.state(n.step, i)), r = [`in the picture ${N(t.sceneTitle)} (${n.picture})`];
  n.sceneCount > 1 && r.push(`scene ${String(n.sceneNumber)} of ${String(n.sceneCount)}`), t.step < 0 ? r.push("before the first step") : (r.push(`at step ${String(t.step + 1)} of ${String(t.stepCount)}`), t.part !== null && r.push(`chapter ${N(t.part)}`));
  const o = [`The viewer selected ${Zs(t.items.length, "object")} ${r.join(", ")}.`];
  return t.openPath.length > 0 && o.push(`The picture is opened to show what is inside ${t.openPath.map((i) => N(s(i))).join(" › ")}.`), t.stepTitle !== null && o.push(`Title at this step: ${N(t.stepTitle)}.`), t.items.forEach((i, a) => {
    const c = e[a];
    c && o.push(...Kg(i, c, a + 1));
  }), t.say !== null && o.push(`Narration at this step: ${N(t.say)}`), o.join(`
`);
}
function Yg(t) {
  return t === null ? "null" : JSON.stringify(t);
}
const Go = 400, Wo = 400, Xg = 0.5, Bo = 80;
function Qg(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function ev(t, e, n, s) {
  const r = Gt(t, e);
  return { x: (n - r.x) / r.scale, y: (s - r.y) / r.scale };
}
function tv(t, e) {
  let n = 1 / 0;
  for (let s = 1; s < e.length; s++) {
    const r = e[s - 1], o = e[s], i = o.x - r.x, a = o.y - r.y, c = i * i + a * a, l = c > 0 ? Math.max(0, Math.min(1, ((t.x - r.x) * i + (t.y - r.y) * a) / c)) : 0;
    n = Math.min(n, Math.hypot(t.x - (r.x + i * l), t.y - (r.y + a * l)));
  }
  return n;
}
function Ho(t, e) {
  return t.x >= e.x && t.x <= e.x + e.width && t.y >= e.y && t.y <= e.y + e.height;
}
function nv(t, e) {
  return e.x >= t.x && e.y >= t.y && e.x + e.width <= t.x + t.width && e.y + e.height <= t.y + t.height;
}
class sv {
  constructor(e, n, s, r, o, i, a, c, l, u) {
    this.program = e, this.step = n, this.now = s, this.motion = r, this.hooks = o, this.interactive = i, this.doc = a, this.signParent = c, this.marquee = new jg(a, l), this.noteTip = new Fo(a, l, u, "note"), this.pointTip = new Fo(a, l, u, "point");
  }
  program;
  step;
  now;
  motion;
  hooks;
  interactive;
  doc;
  signParent;
  selection = [];
  emitted = "null";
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
  onSelect = null;
  where() {
    const e = this.step();
    return { entry: this.program.sceneOf(e), local: e >= 0 ? this.program.at(e).step : -1 };
  }
  source() {
    return this.where().entry.engine.selection;
  }
  scope(e = this.open) {
    const { entry: n, local: s } = this.where(), r = n.engine.selection;
    return r ? Ks(n.scene, r, { index: this.step(), step: s, sceneNumber: n.index + 1, sceneCount: this.program.scenes.length }, e) : null;
  }
  drawnIds() {
    return this.scope()?.drawn ?? /* @__PURE__ */ new Set();
  }
  tabOrder() {
    const e = this.scope();
    return e ? e.source.order(e.drawn) : [];
  }
  effectiveOpen() {
    const e = this.source()?.drill;
    return e ? this.open !== void 0 ? this.open : e.open(this.where().local) : null;
  }
  payload() {
    const e = this.scope();
    return e ? Ba(e, this.selection) : null;
  }
  selected() {
    return this.selection;
  }
  sync() {
    const e = this.payload(), n = Yg(e);
    n !== this.emitted && (this.emitted = n, this.hooks.emitSelect(e));
  }
  prune() {
    this.last && (this.last.shapes = null);
    const e = this.drawnIds();
    this.selection = this.selection.filter((n) => e.has(n)), this.hover && !e.has(this.hover.id) && (this.hover = null), this.focus !== null && !e.has(this.focus) && (this.focus = null);
  }
  known(e) {
    if (typeof e != "string") return !1;
    const n = this.scope();
    return n !== null && n.source.state(n.step, e).objects.has(e);
  }
  resolve(e, n) {
    const s = { applied: [], skipped: [] };
    for (const r of e)
      this.known(r) ? n.has(r) ? s.applied.includes(r) || s.applied.push(r) : s.skipped.push({ id: r, reason: "hidden" }) : s.skipped.push({ id: String(r), reason: "unknown" });
    return s;
  }
  discard() {
    this.pointing = null, this.pointOpened = null, this.open = void 0, this.openMove = null, this.move = null, this.marqueeRect = null;
  }
  afterStep(e) {
    e && (this.selection = [], this.hover = null, this.focus = null), this.prune(), this.sync();
  }
  returnToStep() {
    const e = this.now();
    this.pointing = null, this.pointOpened = null, this.open !== void 0 && (this.openMove = { from: this.effectiveOpen(), start: e }, this.open = void 0, this.prune(), this.sync()), this.move && this.moveCamera({ kind: "step" }), this.hooks.invalidate();
  }
  setOpen(e, n) {
    const s = this.effectiveOpen();
    this.open = e, s !== e && (this.openMove = { from: s, start: this.now() }), this.prune(), this.sync(), this.moveCamera(n);
  }
  moveCamera(e) {
    const n = this.last?.camera ?? null;
    if (!n) {
      this.move = e.kind === "step" ? null : { from: { cx: 0, cy: 0, zoom: 1 }, to: e, start: this.now(), duration: 0 }, this.hooks.invalidate();
      return;
    }
    this.move = { from: n, to: e, start: this.now(), duration: this.motion() === "reduced" ? 0 : Go }, this.hooks.invalidate();
  }
  steering() {
    return this.move !== null;
  }
  opening() {
    if (!this.source()?.drill || this.open === void 0 && !this.openMove) return null;
    const e = this.effectiveOpen();
    let n = 1, s = e;
    return this.openMove && (n = this.motion() === "reduced" ? 1 : Math.min(1, (this.now() - this.openMove.start) / Go), s = this.openMove.from, n >= 1 && (this.openMove = null)), { from: s, to: e, p: n };
  }
  frame(e, n, s, r, o) {
    const i = this.opening(), a = e.engine.selection?.drill;
    return i && a ? a.frame(n, s, r, o, i) : e.engine.frame(n, s, r, o);
  }
  camera(e, n, s, r) {
    const o = this.move;
    if (!o) return e;
    const i = o.to.kind === "view" ? o.to.view : o.to.kind === "region" ? pn(n.bounds(o.to.region, s), r) : e, a = o.duration > 0 ? Math.min(1, (this.now() - o.start) / o.duration) : 1;
    return a >= 1 ? (o.to.kind === "step" ? this.move = null : (o.from = i, o.duration = 0), i) : Da(o.from, i, It(a), r);
  }
  busy() {
    const e = this.now();
    return this.openMove || this.move && this.move.duration > 0 ? !0 : this.hover !== null && e - this.hover.since < Wo + 20;
  }
  shapes() {
    const e = this.last;
    if (!e) return [];
    if (!e.shapes) {
      const n = this.drawnIds();
      e.shapes = (e.view.shapes?.(e.at) ?? []).filter((s) => n.has(s.id));
    }
    return e.shapes;
  }
  toScreen() {
    const e = this.last;
    return e ? (n) => Et(e.camera, e.viewport, n.x, n.y) : null;
  }
  spotOf(e) {
    const n = this.toScreen();
    if (!n) return null;
    const s = (r) => {
      const o = this.hit(r.x, r.y);
      return o?.kind === "object" && o.id === e;
    };
    for (const r of this.shapes()) {
      if (r.id !== e) continue;
      if (r.form === "line") {
        const a = r.points.map(n), c = a[Math.floor(a.length / 2)];
        if (c && s(c)) return c;
        continue;
      }
      const o = Bt(r.rect, n), i = { x: o.x + o.width / 2, y: o.y + o.height / 2 };
      if (s(i)) return i;
      for (let a = o.y + 2; a < o.y + o.height; a += 4) for (let c = o.x + 2; c < o.x + o.width; c += 4) if (s({ x: c, y: a })) return { x: c, y: a };
    }
    return null;
  }
  backSpot() {
    return this.backCentre();
  }
  backCentre() {
    const e = this.last, n = this.toScreen();
    if (!this.interactive || !e || !n || !e.view.back) return null;
    const s = e.view.back(e.at);
    return s ? Do.backCentre(n(s)) : null;
  }
  hit(e, n) {
    const s = this.backCentre();
    if (s && Math.hypot(e - s.x, n - s.y) <= Ee.hit.back) return { kind: "back" };
    const r = this.toScreen();
    if (!r) return null;
    const o = { x: e, y: n }, i = this.shapes();
    for (let a = i.length - 1; a >= 0; a--) {
      const c = i[a];
      if (c.form === "line") {
        if (tv(o, c.points.map(r)) <= Ee.hit.line || c.areas.some((h) => Ho(o, Bt(h, r)))) return { kind: "object", id: c.id };
        continue;
      }
      const l = Bt(c.rect, r), u = c.form === "body" ? Ee.hit.body : 0;
      if (Ho(o, { x: l.x - u, y: l.y - u, width: l.width + 2 * u, height: l.height + 2 * u })) return { kind: "object", id: c.id };
    }
    return null;
  }
  enclosed(e) {
    const n = this.toScreen();
    if (!n) return [];
    const s = /* @__PURE__ */ new Map();
    for (const i of this.shapes()) s.set(i.id, (s.get(i.id) ?? !0) && nv(e, No(i, n)));
    const r = [...s].filter(([, i]) => i).map(([i]) => i);
    return this.tabOrder().filter((i) => r.includes(i));
  }
  isOpenable(e) {
    return this.source()?.drill?.openable(e) ? !(this.scope()?.openPath ?? []).includes(e) : !1;
  }
  canGoBack() {
    return this.effectiveOpen() !== null;
  }
  begin() {
    return [...this.selection];
  }
  finish(e, n) {
    this.hooks.emitInteract(n);
    const s = this.selection;
    if (Dg(e, s) || s.length === 0 || !this.onSelect) return;
    const r = this.payload(), o = Lg(e, s, this.tabOrder()), i = r && o !== null ? Fa(r, o) : null;
    if (i)
      try {
        this.onSelect(i);
      } catch (a) {
        this.hooks.emitError(a instanceof Error ? a : new Error(String(a)));
      }
  }
  clickObject(e, n) {
    n ? this.selection.includes(e) ? this.selection = this.selection.filter((s) => s !== e) : this.selection = [...this.selection, e] : this.selection = [e], this.sync(), this.hooks.invalidate();
  }
  addAll(e) {
    this.selection = [...this.selection, ...e.filter((n) => !this.selection.includes(n))], this.sync(), this.hooks.invalidate();
  }
  clear() {
    this.selection = [], this.sync(), this.hooks.invalidate();
  }
  openInView(e) {
    this.pointOpened = null, this.setOpen(e, { kind: "region", region: { kind: "open", id: e } });
  }
  goBack() {
    const e = this.effectiveOpen(), n = this.source()?.drill;
    if (e === null || !n) return !1;
    const s = n.holders(e), r = s[s.length - 1] ?? null;
    return this.pointOpened = null, this.setOpen(r, r !== null ? { kind: "region", region: { kind: "open", id: r } } : { kind: "step" }), !0;
  }
  hoverAt(e) {
    const n = e?.kind === "object" ? e.id : null, s = e?.kind === "back";
    s !== this.backHot && (this.backHot = s, this.hooks.invalidate()), (this.hover?.id ?? null) !== n && (this.hover = n === null ? null : { id: n, since: this.now() }, this.hooks.invalidate());
  }
  tab(e) {
    const n = this.tabOrder(), s = this.focus === null ? -1 : n.indexOf(this.focus), r = e ? s < 0 ? n.length - 1 : s - 1 : s + 1;
    return this.hooks.invalidate(), r < 0 || r >= n.length ? (this.focus = null, !1) : (this.focus = n[r] ?? null, this.focusShown = !0, !0);
  }
  focusEdge(e) {
    const n = this.tabOrder();
    this.focus = (e ? n[n.length - 1] : n[0]) ?? null, this.focusShown = !0, this.hooks.invalidate();
  }
  focused() {
    return this.focus;
  }
  blur() {
    this.focus = null, this.focusShown = !1, this.hooks.invalidate();
  }
  showMarquee(e) {
    this.marqueeRect = e, this.hooks.invalidate();
  }
  current() {
    return this.last?.camera ?? null;
  }
  limits() {
    const e = this.last;
    if (!e) return null;
    const n = e.view.bounds({ kind: "all" }, e.at);
    return { min: pn(n, e.viewport).zoom * Xg, max: je.maxScale / Math.max(1e-6, n.scale), rect: n.rect, viewport: e.viewport };
  }
  place(e) {
    if (!Number.isFinite(e.cx) || !Number.isFinite(e.cy) || !Number.isFinite(e.zoom) || e.zoom <= 0) return;
    const n = this.limits();
    let s = e;
    if (n) {
      const r = Math.max(n.min, Math.min(n.max, e.zoom)), o = n.rect, i = Math.max(0, n.viewport.width / 2 - Bo) / r, a = Math.max(0, (n.viewport.height - n.viewport.top) / 2 - Bo) / r, c = (l, u, h) => Math.max(u, Math.min(h, l));
      s = { zoom: r, cx: c(e.cx, o.x - i, o.x + o.width + i), cy: c(e.cy, o.y - a, o.y + o.height + a) };
    }
    this.move = { from: s, to: { kind: "view", view: s }, start: this.now(), duration: 0 }, this.hooks.invalidate();
  }
  panBy(e, n) {
    const s = this.current();
    s && this.place({ cx: s.cx - e / s.zoom, cy: s.cy - n / s.zoom, zoom: s.zoom });
  }
  zoomAt(e, n, s) {
    const r = this.current(), o = this.last;
    if (!r || !o) return;
    const i = this.limits(), a = i ? Math.max(i.min, Math.min(i.max, r.zoom * s)) : r.zoom * s, c = ev(r, o.viewport, e, n), l = Qg(o.viewport);
    this.place({ cx: c.x - (e - l.x) / a, cy: c.y - (n - l.y) / a, zoom: a });
  }
  select(e) {
    const n = this.resolve(e, this.drawnIds());
    return this.selection = n.applied, this.sync(), this.hooks.invalidate(), n;
  }
  point(e, n) {
    const s = this.source()?.drill;
    let r = this.drawnIds();
    if (s) {
      const i = this.where().local, a = this.scope()?.openPath ?? [];
      for (const c of e) {
        if (!this.known(c) || r.has(c)) continue;
        const l = Ua(this.source(), i, c);
        if (l == null || !a.every((h) => s.holders(c).includes(h))) continue;
        this.pointOpened || (this.pointOpened = { before: this.open });
        const u = this.pointOpened;
        this.setOpen(l, { kind: "step" }), this.pointOpened = u, r = this.drawnIds();
        break;
      }
    }
    const o = this.resolve(e, r);
    return this.pointPlace = null, this.pointing = o.applied.length > 0 ? { ids: o.applied, text: typeof n.text == "string" && n.text !== "" ? n.text : null } : null, n.zoom === !0 && o.applied.length > 0 && this.moveCamera({ kind: "region", region: { kind: "ids", ids: o.applied } }), this.hooks.invalidate(), o;
  }
  clearPoint() {
    if (!this.pointing && !this.pointOpened) return;
    this.pointing = null;
    const e = this.pointOpened;
    if (this.pointOpened = null, e) {
      const n = this.effectiveOpen();
      this.open = e.before, n !== this.effectiveOpen() && (this.openMove = { from: n, start: this.now() }), this.prune(), this.sync();
    }
    this.moveCamera({ kind: "step" });
  }
  fit(e) {
    if (e === void 0)
      return this.move && this.moveCamera({ kind: "step" }), { applied: [], skipped: [] };
    const n = this.resolve(e, this.drawnIds());
    return n.applied.length > 0 && this.moveCamera({ kind: "region", region: { kind: "ids", ids: n.applied } }), n;
  }
  noteOf(e) {
    const n = this.scope();
    if (!n) return null;
    const s = Wa(n, e), r = n.source.facts(e, s);
    return r?.note !== void 0 ? { title: s.label(e), text: r.note } : null;
  }
  draw(e, n, s, r, o) {
    this.last = { view: e, at: n, camera: s, viewport: r, shapes: null }, this.signsView !== e && (this.signs?.root.remove(), this.signs = new Do(this.doc, this.signParent), this.signsView = e);
    const i = (B) => Et(s, r, B.x, B.y), a = /* @__PURE__ */ new Set([...this.selection, ...this.pointing?.ids ?? []]);
    this.hover && a.add(this.hover.id);
    const c = this.focusShown ? this.focus : null;
    c !== null && a.add(c);
    const l = /* @__PURE__ */ new Map();
    if (a.size > 0)
      for (const B of this.shapes()) a.has(B.id) && l.set(B.id, [...l.get(B.id) ?? [], B]);
    const u = n.frame?.objects, h = [...l].map(([B, ne]) => ({
      shapes: ne,
      selected: this.selection.includes(B),
      hovered: this.hover?.id === B,
      focused: c === B,
      pointed: this.pointing?.ids.includes(B) === !0,
      opacity: u?.get(B)?.visible ?? 1
    }));
    this.signs?.draw(h, i), this.signs?.drawBack(this.backCentre(), this.backHot), this.marquee.draw(this.marqueeRect);
    const d = { x: 8, y: 8, width: r.width - 16, height: r.height - 16 }, f = (B) => {
      const ne = l.get(B);
      if (!ne || ne.length === 0) return null;
      const de = ne.map((J) => No(J, i)), re = Math.min(...de.map((J) => J.x)), se = Math.min(...de.map((J) => J.y));
      return { x: re, y: se, width: Math.max(...de.map((J) => J.x + J.width)) - re, height: Math.max(...de.map((J) => J.y + J.height)) - se };
    }, p = this.hover, m = p && this.now() - p.since >= Wo ? this.noteOf(p.id) : null, y = p && m ? f(p.id) : null;
    this.noteTip.draw(m?.title ?? null, y ? m?.text ?? null : null, y && m ? this.noteTip.place(y, this.noteTip.measureText(m.title, m.text), d) : null);
    const g = this.pointing?.ids[0], w = this.pointing?.text ?? null, $ = g !== void 0 && w !== null ? f(g) : null;
    if (!$ || w === null || g === void 0) {
      this.pointPlace = null, this.pointTip.draw(null, null, null);
      return;
    }
    const b = [g, w, r.width, r.height, n.step, Math.round(s.cx), Math.round(s.cy), Math.round(s.zoom * 200)].join("|");
    (!this.pointPlace || this.pointPlace.key !== b && o) && (this.pointPlace = { key: b, place: this.hooks.placeNote(w, $, e, n.step, s, r) });
    const x = this.pointPlace.place, k = $.x + $.width / 2, z = $.y + $.height / 2, S = k + x.dx, R = z + x.dy, Z = Math.max(S, Math.min(k, S + x.width)), W = Math.max(R, Math.min(z, R + x.height)), te = Math.max($.x, Math.min(Z, $.x + $.width)), V = Math.max($.y, Math.min(W, $.y + $.height));
    this.pointTip.draw(null, w, { x: S, y: R }, [Z, W, te, V]);
  }
  destroy() {
    this.signs?.root.remove(), this.signs = null, this.onSelect = null;
  }
}
function Ha(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: qp(t),
    observeSize: (n, s) => {
      const r = () => {
        const i = n.getBoundingClientRect();
        s(i.width, i.height);
      }, o = e?.ResizeObserver;
      if (o) {
        const i = new o((a) => {
          const c = a[a.length - 1];
          c && s(c.contentRect.width, c.contentRect.height);
        });
        return i.observe(n), r(), () => i.disconnect();
      }
      return r(), e?.addEventListener("resize", r), () => e?.removeEventListener("resize", r);
    },
    media: (n) => {
      const s = e?.matchMedia?.(n);
      return s ? {
        matches: () => s.matches,
        subscribe: (r) => (s.addEventListener("change", r), () => s.removeEventListener("change", r))
      } : null;
    }
  };
}
const rv = ["light", "dark", "auto"], ov = ["full", "reduced", "auto"], Vo = ["step", "error", "select", "interact"], Jo = Yo([]);
let iv = 0;
const av = 16 / 9;
class us {
  constructor(e, n, s, r, o) {
    this.host = e, this.program = o ?? Na(s);
    const i = r.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = Ko(r.theme ?? "auto"), this.motionSetting = qo(r.motion ?? "auto"), this.current = i, this.ready = new Promise((d) => {
      this.resolveReady = d;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++iv)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [zg(this.prefix), Eg, ...[...wn.values()].map((d) => d.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(ha, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = j(a, "g", { class: "rv-stage" }, this.svg), this.hud = new Og(a, this.svg, e.measure);
    const l = j(a, "g", { class: "rv-viewer" });
    this.hud.root.insertBefore(l, this.hud.root.firstChild);
    const u = j(a, "g", { class: "rv-viewer-hud" }, this.hud.root), h = r.interactive ?? !0;
    this.viewer = new sv(
      this.program,
      () => this.current,
      () => e.now(),
      () => this.motion,
      {
        placeNote: (d, f, p, m, y, g) => this.placeNote(d, f, p, m, y, g),
        emitSelect: (d) => this.emit("select", d),
        emitInteract: (d) => this.emit("interact", { kind: d }),
        emitError: (d) => this.emit("error", d),
        invalidate: () => this.invalidate()
      },
      h,
      a,
      l,
      u,
      e.measure
    ), this.input = h ? new Rg(this.root, this.viewer, () => e.now()) : null, this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
    for (const d of this.program.scenes) this.createView(d);
    n.appendChild(this.root), this.enterStep(i, !1), this.cleanups.push(e.observeSize(n, (d, f) => this.resize(d, f)));
  }
  host;
  ready;
  resolveReady = null;
  program;
  root;
  svg;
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
  timeline = Jo;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : av;
  }
  createView(e) {
    const n = this.root.ownerDocument, s = this.views.get(e.index), r = e.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(e.index)}`, aspect: this.aspect() });
    U(r.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(r.element), s.view.destroy()) : this.stage.appendChild(r.element), this.views.set(e.index, { view: r, scene: e, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : Jo, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
  }
  refreshRetiming() {
    const e = this.retimings.get(this.current) ?? /* @__PURE__ */ new Map();
    e.size === this.activeRetiming.size && [...e].every(([s, r]) => this.activeRetiming.get(s) === r) || this.current < 0 || (this.activeRetiming = new Map(e), this.timeline = this.program.timeline(this.current, this.activeRetiming, this.motion));
  }
  emit(e, n) {
    const s = this.listeners.get(e);
    if (!s || s.size === 0) {
      e === "error" && console.error(n);
      return;
    }
    for (const r of [...s])
      try {
        r(n);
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
    if (this.guard(), this.checkStep(e), e === this.current)
      return this.viewer.returnToStep(), Promise.resolve({ completed: !0 });
    const s = e >= 0 && (n.animate ?? e === this.current + 1), r = this.sceneChanges(e);
    this.settle(!1), this.viewer.discard(), this.enterStep(e, s), this.running = !0;
    const o = new Promise((i) => {
      this.pending = { resolve: i, kind: s ? "run" : "draw" };
    });
    return this.hasSize() || this.settle(!0), this.invalidate(), this.emitStep(e), this.viewer.afterStep(r), o;
  }
  sceneChanges(e) {
    return this.program.sceneOf(e).index !== this.program.sceneOf(this.current).index;
  }
  next() {
    return this.guard(), this.current + 1 >= this.program.length ? Promise.resolve({ completed: !0 }) : this.setStep(this.current + 1);
  }
  prev() {
    return this.guard(), this.current <= -1 ? Promise.resolve({ completed: !0 }) : this.setStep(this.current - 1, { animate: !1 });
  }
  seek(e, n) {
    if (this.guard(), this.checkStep(e), typeof n != "number" || !Number.isFinite(n) || n < 0) throw new RangeError(`The time must be a finite number of at least 0; got ${String(n)}.`);
    const s = e !== this.current, r = s && this.sceneChanges(e);
    this.runWithin = null, this.settle(!1), s && this.viewer.discard(), s ? this.enterStep(e, !0) : this.refreshRetiming(), this.t = e >= 0 ? n : 0, this.running = !1, this.lastTime = null, s && this.emitStep(e), s && this.viewer.afterStep(r), this.drawNow();
  }
  pause() {
    this.guard(), this.running = !1, this.lastTime = null, this.layerTransform && this.drawNow();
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
    const s = new Set(this.program.timeline(e).actions.map((o) => o.id));
    for (const [o, i] of Object.entries(n)) {
      if (!s.has(o)) throw new RangeError(`Step ${String(e)} has no action ${JSON.stringify(o)}.`);
      if (i !== null && (typeof i != "number" || !Number.isFinite(i) || i < 0)) throw new RangeError(`The start of ${JSON.stringify(o)} must be a finite number of at least 0, or null; got ${String(i)}.`);
    }
    const r = new Map(this.retimings.get(e) ?? []);
    for (const [o, i] of Object.entries(n))
      i === null ? r.delete(o) : r.set(o, i);
    r.size === 0 ? this.retimings.delete(e) : this.retimings.set(e, r), this.stepsCache = null;
  }
  setTheme(e) {
    this.guard(), this.themeSetting = Ko(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = qo(e), this.applyMotion();
  }
  select(e) {
    return this.guard(), this.viewer.select($s(e));
  }
  clearSelection() {
    this.guard(), this.viewer.select([]);
  }
  getSelection() {
    return this.guard(), this.viewer.payload();
  }
  point(e, n = {}) {
    if (this.guard(), typeof n != "object" || n === null) throw new TypeError("The options of point must be an object: { text?: string, zoom?: boolean }.");
    return this.viewer.point($s(e), n);
  }
  clearPoint() {
    this.guard(), this.viewer.clearPoint();
  }
  fit(e) {
    return this.guard(), this.viewer.fit(e === void 0 ? void 0 : $s(e));
  }
  setSelectHandler(e) {
    this.viewer.onSelect = e;
  }
  on(e, n) {
    if (this.guard(), !Vo.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${Vo.join(", ")}.`);
    if (typeof n != "function") throw new TypeError("The handler must be a function.");
    let s = this.listeners.get(e);
    return s || (s = /* @__PURE__ */ new Set(), this.listeners.set(e, s)), s.add(n), () => {
      s.delete(n);
    };
  }
  destroy() {
    if (!this.destroyed) {
      this.destroyed = !0, this.frameHandle && this.host.cancelFrame(this.frameHandle), this.frameHandle = 0;
      for (const e of this.cleanups.splice(0)) e();
      this.input?.destroy(), this.viewer.destroy();
      for (const e of this.views.values()) e.view.destroy();
      this.views.clear(), this.root.remove(), this.settle(!1), this.listeners.clear(), this.resolveReady?.(), this.resolveReady = null;
    }
  }
  hasSize() {
    return this.width > 0 && this.height > 0;
  }
  resize(e, n) {
    if (this.destroyed) return;
    const s = this.hasSize(), r = Math.max(0, e), o = Math.max(0, n);
    if (!(s && r === this.width && o === this.height)) {
      if (this.width = r, this.height = o, this.svg.setAttribute("viewBox", `0 0 ${String(Math.max(1, this.width))} ${String(Math.max(1, this.height))}`), this.placements.clear(), this.titleInsets.clear(), s && !this.hasSize() && this.settle(!0), this.hasSize())
        for (const i of [...this.views.values()]) i.view.fits(this.aspect()) || this.createView(i.scene);
      !s && this.hasSize() && this.running && this.t < this.timeline.runEnd && (this.t = this.timeline.runEnd), this.invalidate();
    }
  }
  invalidate() {
    this.destroyed || this.frameHandle || !this.hasSize() || (this.frameHandle = this.host.requestFrame((e) => this.tick(e)));
  }
  tick(e) {
    if (this.frameHandle = 0, this.destroyed) return;
    this.running && this.lastTime !== null && this.advance(Math.max(0, e - this.lastTime)), this.lastTime = this.running ? e : null, this.input?.tick();
    const n = this.drawNow(), s = this.pending;
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), (this.running && (this.t < Math.max(this.timeline.runEnd, nc(this.motion)) || n) || this.viewer.busy() || this.input?.busy() === !0) && this.invalidate();
  }
  advance(e) {
    let n = e;
    const s = this.timeline.runEnd;
    if (this.runWithin !== null && this.t < s) {
      const r = Math.max(this.rate, s / this.runWithin), o = (s - this.t) / r;
      if (n <= o) {
        this.t += n * r;
        return;
      }
      this.t = s, n -= o;
    }
    this.t += n * this.rate;
  }
  clock() {
    return this.t;
  }
  goTo(e, n, s) {
    const r = this.current;
    this.setStep(e, { animate: n }), this.current === e && e !== r && s !== null && (this.runWithin = s);
  }
  viewport(e) {
    let n = this.titleInsets.get(e.index);
    return n === void 0 && (n = Ea(e.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(e.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: Za.pad };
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
    const e = this.current, n = this.program.sceneOf(e), s = this.views.get(n.index);
    if (!s) return !1;
    const r = e >= 0 ? this.program.at(e).step : -1, o = this.viewer.frame(n, r, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(s.view, o, r, i), c = { step: r, frame: o }, l = this.viewer.camera(a.view, s.view, c, i), u = this.viewer.steering(), h = u ? 1 : o.common.camera.fade, d = this.timeline.byId.get("scene"), f = e > 0 && d !== void 0 && this.t < d.start + d.duration, p = f ? lt(d, this.t) : 1, m = [...o.common.titles], y = [], g = f ? this.program.sceneOf(e - 1) : null;
    for (const [x, k] of this.views)
      x !== n.index && x !== g?.index && U(k.view.element, "visibility", "hidden");
    if (g && g.index !== n.index) {
      const x = this.views.get(g.index);
      if (x) {
        const k = this.program.at(e - 1).step, z = g.engine.leaving(k, this.t, this.motion), S = this.viewport(g), R = pn(x.view.bounds(z.common.camera.to, { step: k, frame: z }), S);
        this.place(x, R, 1, S), U(x.view.element, "visibility", null), Y(x.view.element, 1 - p), x.view.draw(z, { zoom: R.zoom, fromZoom: R.zoom, toZoom: R.zoom, p: 1 }), m.push(...z.common.titles.map((Z) => ({ ...Z, opacity: Z.opacity * (1 - p) })));
        for (const Z of z.common.callouts) y.push({ frame: { ...Z, opacity: Z.opacity * (1 - p) }, placed: x, at: { step: k, frame: z }, camera: R, target: R, viewport: S });
      }
    }
    const w = o.common.camera.p, $ = !u && this.running && !f && o.common.camera.fade >= 1 && w > 0 && w < 1, b = u ? l : $ ? a.from : a.view;
    this.place(s, b, h, i), this.composite($ ? { from: a.from, view: a.view, viewport: i } : null), U(s.view.element, "visibility", null), Y(s.view.element, p), s.view.draw(o, u ? { zoom: l.zoom, fromZoom: l.zoom, toZoom: l.zoom, p: 1 } : { zoom: b.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p: w }), this.crossFade(s, a.from, h, i), this.hud.drawTitles(m, this.width);
    for (const x of o.common.callouts) {
      const k = x.step === r ? a.to : a.from;
      y.push({ frame: x, placed: s, at: c, camera: l, target: k, viewport: i });
    }
    return this.drawNotes(y), this.viewer.draw(s.view, c, l, i, u ? !this.viewer.busy() : w >= 1), o.loops === !0;
  }
  cameraFor(e, n, s, r) {
    const o = n.common.camera, i = pn(e.bounds(o.from, { step: s - 1, frame: n }), r), a = pn(e.bounds(o.to, { step: s, frame: n }), r);
    return { view: Da(i, a, o.p, r), from: i, to: a };
  }
  place(e, n, s, r) {
    const o = Gt(n, r);
    U(e.view.world, "transform", Be(o.x, o.y, o.scale)), Y(e.view.world, Math.min(1, Math.max(0, s))), s >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
  }
  // While the camera moves in playback, the scene stays drawn at the camera the move starts from and the
  // svg is moved as a whole by a CSS transform on its own compositing layer, so the browser only composites
  // the move instead of painting the picture again in every frame. The HUD inside the svg gets the inverse
  // transform, so titles and callouts stay where they are on screen. When the move ends, or the visual is
  // paused or sought, the scene is drawn at the real camera and the layer is dropped, so the picture is
  // rasterised sharp again.
  composite(e) {
    let n = "", s = null;
    if (e) {
      const r = Gt(e.from, e.viewport), o = Gt(e.view, e.viewport), i = o.scale / r.scale, a = o.x - i * r.x, c = o.y - i * r.y;
      n = `translate(${_(a)}px, ${_(c)}px) scale(${String(Math.round(i * 1e6) / 1e6)})`, s = Be(-a / i, -c / i, 1 / i);
    }
    U(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(e, n, s, r) {
    if (s >= 1) return;
    const o = e.view.content.cloneNode(!0), i = Gt(n, r), a = j(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: Be(i.x, i.y, i.scale) });
    Y(a, 1 - s), a.appendChild(o), e.snapshot ? e.snapshot.replaceWith(a) : e.view.element.insertBefore(a, e.view.world), e.snapshot = a;
  }
  placementsFor(e, n, s, r) {
    const o = `${String(e.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(o);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(o, a);
    const c = n >= 0 ? e.scene.scene.steps[n] : void 0, l = c?.callout ?? [];
    if (l.length === 0) return a;
    const u = e.view, h = { step: n, frame: null }, d = (w) => {
      const $ = Et(s, r, w.x, w.y);
      return { x: $.x, y: $.y, width: w.width * s.zoom, height: w.height * s.zoom };
    }, f = u.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((w) => w.map(($) => Et(s, r, $.x, $.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, ue.titleMax + 40), height: ue.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, y = [], g = (c?.focus ?? []).flatMap((w) => {
      const $ = u.anchor(w, h);
      return $ ? [d($)] : [];
    });
    return l.forEach((w, $) => {
      const b = u.anchor(w.at, h);
      if (!b) return;
      const x = d(b), k = this.hud.place(w.text, x, p, y, m, g);
      y.push({ bubble: { x: x.x + x.width / 2 + k.dx, y: x.y + x.height / 2 + k.dy, width: k.width, height: k.height }, leader: this.hud.leader(x, k) }), a.set(`callout:${String(n)}:${String($)}`, k);
    }), a;
  }
  screenObstacles(e, n, s, r, o) {
    const i = e.obstacles(n), a = {
      rects: i.rects.map((c) => {
        const l = Et(s, r, c.x, c.y);
        return { x: l.x, y: l.y, width: c.width * s.zoom, height: c.height * s.zoom };
      }),
      lines: i.lines.map((c) => c.map((l) => Et(s, r, l.x, l.y)))
    };
    return (this.titleInsets.get(o) ?? 0) > 0 && a.rects.push({ x: 0, y: 0, width: Math.min(this.width, ue.titleMax + 40), height: ue.titleY + 44 }), a;
  }
  placeNote(e, n, s, r, o, i) {
    const a = this.program.sceneOf(this.current).index, c = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 };
    return this.hud.place(e, n, this.screenObstacles(s, r, o, i, a), [], c);
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const s of e) {
      const r = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), o = s.placed.view.anchor(s.frame.at, s.at);
      if (!r || !o) continue;
      const i = Et(s.camera, s.viewport, o.x, o.y);
      this.hud.drawNote(s.frame, { x: i.x, y: i.y, width: o.width * s.camera.zoom, height: o.height * s.camera.zoom }, r), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function $s(t) {
  if (!Array.isArray(t)) throw new TypeError("Give the ids as an array of strings.");
  return t;
}
function Ko(t) {
  if (!rv.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function qo(t) {
  if (!ov.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function cv(t, e) {
  if (!(t instanceof us)) throw new TypeError("onSelect needs a visual made by this library.");
  t.setSelectHandler(e);
}
function lv(t, e, n, s) {
  if (!(t instanceof us)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, s);
}
function uv(t, e, n, s = {}) {
  return new us(t, e, n, s, kr(n));
}
function hv(t, e, n, s = {}) {
  return new us(t, e, n, s);
}
function wv(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return hv(Ha(t.ownerDocument), t, e, n);
}
const dv = 900;
function Ms(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function Ss() {
  return [...wn.keys()];
}
function fv(t) {
  const e = [];
  if (!Ms(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${We(Ss())}.` });
  else if (!wn.has(n)) {
    const s = Ra.includes(n), r = s ? void 0 : kt(n, Ss());
    e.push({
      path: "template",
      message: s ? `The template ${N(n)} is not drawn by this build of the library.` : `Unknown template ${N(n)}.`,
      hint: `${r ? `${r} ` : ""}This build draws: ${We(Ss())}.`
    });
  }
  if (!Ms(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in t.data && e.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(t))
    gv.has(s) || e.push({ path: qs([s]), message: `A visual has no field ${N(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${N(s)} into "data" if it belongs to the scene, or remove it.` });
  return Ms(t.data) && "scenes" in t.data && e.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), e;
}
function pv(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const mv = /* @__PURE__ */ new Set(["template", "steps"]), gv = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function vv(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", s = e?.[2] ?? "";
  return mv.has(n) ? t : n === "" ? `data${t}` : `data.${n}${s}`;
}
function _s(t) {
  return t.map((e) => ({ ...e, path: vv(e.path) }));
}
function Va(t) {
  const e = fv(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = Ca(pv(t));
  return n.ok ? { ok: !0, value: n.value, warnings: _s(n.warnings) } : { ok: !1, issues: _s(n.issues), warnings: _s(n.warnings) };
}
function bv(t, e, n, s) {
  const r = Va(n);
  if (!r.ok) throw new Xs(r.issues, r.warnings);
  const o = s.theme, i = uv(t, e, r.value, { theme: o, step: -1 }), a = s.onSelect;
  typeof a == "function" && cv(i, (l) => a(l));
  const c = s.fullLength === !0 ? null : dv;
  return {
    viz: i,
    goTo(l, u) {
      lv(i, l, u.animate, c);
    },
    destroy() {
      i.destroy();
    }
  };
}
function xv(t, e, n) {
  const s = Va(t);
  if (!s.ok) throw new Xs(s.issues, s.warnings);
  const r = kr(s.value), o = n ?? r.length - 1;
  if (typeof o != "number" || !Number.isInteger(o) || o < -1 || o >= r.length)
    throw new RangeError(`Step must be an integer from -1 to ${String(r.length - 1)}; got ${String(o)}.`);
  if (typeof e != "string") return null;
  const i = r.sceneOf(o), a = i.engine.selection;
  if (!a) return null;
  const c = o >= 0 ? r.at(o).step : -1;
  return Ng(i.scene, a, { index: o, step: c, sceneNumber: i.index + 1, sceneCount: r.scenes.length }, e);
}
function kv(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return bv(Ha(t.ownerDocument), t, e, n);
}
export {
  Xs as VizValidationError,
  wv as createViz,
  xv as describeElement,
  yv as listSteps,
  kv as mount,
  Ca as validateScene,
  Va as validateVisual
};
