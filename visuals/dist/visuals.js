const Fc = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function Dn(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : Fc.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class Oo {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], s = []) {
    this.prefix = e, this.errors = n, this.warnings = s;
  }
  error(e, n, s) {
    this.errors.push(ar([...this.prefix, ...e], n, s));
  }
  warn(e, n, s) {
    this.warnings.push(ar([...this.prefix, ...e], n, s));
  }
  child(e) {
    return new Oo([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function ar(t, e, n) {
  const s = { path: Dn(t), message: e };
  return n !== void 0 && (s.hint = n), s;
}
class Vi extends Error {
  issues;
  warnings;
  constructor(e, n = []) {
    const s = e[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", r = e.length > 1 ? ` (and ${e.length - 1} more)` : "";
    super(`Invalid visual. ${o}${r}`), this.name = "VizValidationError", this.issues = e, this.warnings = n;
  }
}
function Gc(t, e) {
  if (t.kind !== e.kind) return !1;
  if (t.kind === "open" && e.kind === "open") return t.id === e.id;
  if (t.kind === "ids" && e.kind === "ids") {
    const n = new Set(t.ids), s = new Set(e.ids);
    if (n.size !== s.size) return !1;
    for (const o of n) if (!s.has(o)) return !1;
    return !0;
  }
  return !0;
}
function Ce(t) {
  return t > 0 ? t >= 1 ? 1 : t : 0;
}
function Ve(t, e, n) {
  return t + (e - t) * n;
}
function ht(t, e, n) {
  return { from: t, to: e, p: t === e ? 1 : n };
}
const Wc = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], Uc = ["insert", "update", "delete", "addColumn", "removeColumn"], ve = {
  lead: 800,
  main: 800,
  short: 300,
  message: 500,
  packetPerEdge: 1200,
  wait: 300,
  pause: 1500,
  reduced: 200,
  leave: 300,
  loop: 1200
};
function To(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of Wc) e.set(s, n++);
  for (const s of t) e.has(s) || e.set(s, n++);
  for (const s of Uc) e.set(s, n);
  return n++, e.set("scene", n), e;
}
const Hc = To();
function Ji(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), s = e.motion ?? "full", o = e.kinds ?? Hc, r = t.some((v) => v.timing.at === "lead") ? ve.lead : 0, i = t.some((v) => v.kind === "appear") ? r + ve.main : r, a = /* @__PURE__ */ new Map();
  let c = i, l = i, h = i, u = !0;
  for (const v of t) {
    const w = v.timing;
    switch (w.at) {
      case "lead":
        a.set(v.id, { seed: v, start: 0, duration: ve.lead });
        break;
      case "t0":
        a.set(v.id, { seed: v, start: r, duration: w.duration });
        break;
      case "t1":
        a.set(v.id, { seed: v, start: i, duration: w.duration });
        break;
      case "mover":
        a.set(v.id, { seed: v, start: i, duration: w.segments.reduce(($, E) => $ + E.duration, 0) });
        break;
      case "message":
        a.set(v.id, { seed: v, start: c, duration: w.duration }), c += w.duration;
        break;
      case "packet":
        !u && !w.withPrevious && (l = h), u = !1, a.set(v.id, { seed: v, start: l, duration: w.duration }), h = Math.max(h, l + w.duration);
        break;
    }
  }
  for (const [v, w] of n) {
    const $ = a.get(v);
    $ && ($.start = w);
  }
  const d = /* @__PURE__ */ new Map(), f = (v, w) => {
    v !== null && d.set(v, Math.min(d.get(v) ?? 1 / 0, w));
  };
  for (const v of a.values()) {
    const w = v.seed.timing;
    if ((w.at === "packet" || w.at === "message") && f(w.arrives ?? null, v.start + v.duration), w.at === "mover") {
      let $ = v.start;
      for (const E of w.segments) {
        $ += E.duration;
        for (const _ of E.arrives) f(_, $);
      }
      f(w.self, v.start + v.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const v of a.values()) {
    const w = v.seed.waitFor;
    if (w === void 0) continue;
    const $ = d.get(w);
    $ !== void 0 && (p.add(v.seed.id), v.duration = ve.wait, n.has(v.seed.id) || (v.start = $));
  }
  if (s === "reduced")
    for (const v of a.values())
      !n.has(v.seed.id) && (v.seed.timing.at === "message" || p.has(v.seed.id)) && (v.start = r), v.duration = ve.reduced;
  const m = (v) => o.get(v.kind) ?? 1e3, y = [...a.values()].sort((v, w) => v.start - w.start || m(v.seed) - m(w.seed) || v.seed.stepOrder - w.seed.stepOrder || v.seed.sceneOrder - w.seed.sceneOrder || Bc(v.seed.id, w.seed.id)).map((v) => ({ id: v.seed.id, kind: v.seed.kind, targets: [...v.seed.targets], start: v.start, duration: v.duration }));
  let b = 0, k = 1 / 0, S = -1 / 0;
  for (const v of y)
    b = Math.max(b, v.start + v.duration), a.get(v.id)?.seed.timing.at === "packet" && (k = Math.min(k, v.start), S = Math.max(S, v.start + v.duration));
  return {
    motion: s,
    actions: y,
    byId: new Map(y.map((v) => [v.id, v])),
    runEnd: b,
    t0: r,
    t1: i,
    waiting: p,
    packetSpan: k === 1 / 0 ? null : { p0: k, p1: S }
  };
}
function Bc(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function Ke(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : Ce((e - t.start) / t.duration) : 1;
}
function Vc(t, e, n) {
  const s = t.runEnd, o = e.start + e.duration;
  if (n < s || t.packetSpan === null)
    return n >= e.start && n < o ? (n - e.start) / e.duration : null;
  const { p0: r, p1: i } = t.packetSpan, a = s + ve.pause;
  if (n < a) return null;
  const c = i - r + ve.pause, l = Math.floor((n - a) / c), h = n - (a + l * c), u = e.start - r;
  return h >= u && h < u + e.duration ? (h - u) / e.duration : null;
}
function Jc(t) {
  return t === "reduced" ? ve.reduced : ve.leave;
}
function jn(t, e) {
  return 1 - Ce(t / (e === "reduced" ? ve.reduced : ve.leave));
}
const V = {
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
}, Ue = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function oo(t) {
  const e = Object.values(t).filter((s) => typeof s == "number");
  return Object.entries(t).filter(([s, o]) => e.indexOf(+s) === -1).map(([s, o]) => o);
}
function cr(t, e = "|") {
  return t.map((n) => ea(n)).join(e);
}
function ro(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class qc {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function Po(t) {
  return new qc(t);
}
function Yc(t) {
  return t == null;
}
function Ao(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function Kc(t, e) {
  const n = t / e, s = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < o ? 0 : n - s;
}
function Wt(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function qi(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function Ot(t) {
  return qi(t._zod.def) ?? t._zod.def.shape;
}
function Yi(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const s = n();
      return Wt(this, e, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function Ki(t, e, n) {
  e in t ? Wt(t, e, n) : t[e] = n;
}
function Qt(t, e, n, s) {
  const o = Ot(e);
  for (const r of n) {
    const i = Object.getOwnPropertyDescriptor(o, r);
    i.enumerable && (i.get ? Yi(t, r, () => {
      const a = e._zod.def.shape[r];
      return s ? s(a, r) : a;
    }) : Ki(t, r, s ? s(i.value, r) : i.value));
  }
}
function Xc(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.enumerable && (s.get ? Yi(t, n, () => e[n]) : Ki(t, n, s.value));
  }
}
function ot(...t) {
  const e = {};
  for (const n of t) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(e, s);
  }
  return Object.defineProperties({}, e);
}
function Qc(t) {
  return JSON.stringify(t);
}
function el(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const Xi = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function ms(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const tl = /* @__PURE__ */ Po(() => {
  if (pt.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function fn(t) {
  if (ms(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(ms(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function Qi(t) {
  return fn(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const nl = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function pn(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function Ut(t, e, n) {
  const s = new t._zod.constr(e ?? t._zod.def);
  return (!e || n?.parent) && (s._zod.parent = t), s;
}
function ee(t) {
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
function ea(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function sl(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const ta = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, ol = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function rl(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const r = {};
  return Qt(r, t, Is(t, e)), Ut(t, ot(n, { shape: r, checks: [] }));
}
function Is(t, e) {
  const n = Ot(t), s = [];
  for (const o of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    e[o] && s.push(o);
  }
  return s;
}
function il(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const r = new Set(Is(t, e)), i = {};
  return Qt(i, t, Reflect.ownKeys(Ot(t)).filter((a) => !r.has(a))), Ut(t, ot(n, { shape: i, checks: [] }));
}
function al(t, e) {
  if (!fn(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const o = Ot(t);
    for (const r of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(o, r) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return Ut(t, ot(t._zod.def, { shape: na(t, e) }));
}
function na(t, e) {
  const n = {};
  return Qt(n, t, Reflect.ownKeys(Ot(t))), Xc(n, e), n;
}
function cl(t, e) {
  if (!fn(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return Ut(t, ot(t._zod.def, { shape: na(t, e) }));
}
function ll(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  Qt(n, t, Reflect.ownKeys(Ot(t))), Qt(n, e, Reflect.ownKeys(Ot(e)));
  const s = ot(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return Ut(t, s);
}
function lr(t, e, n, s = "partial") {
  const r = e._zod.def.checks;
  if (r && r.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(Is(e, n)) : void 0, c = {};
  return Qt(c, e, Reflect.ownKeys(Ot(e)), t && ((l, h) => a && !a.has(h) ? l : new t({ type: "optional", innerType: l }))), Ut(e, ot(e._zod.def, { shape: c, checks: [] }));
}
function hl(t, e, n) {
  const s = n ? new Set(Is(e, n)) : void 0, o = {};
  return Qt(o, e, Reflect.ownKeys(Ot(e)), (r, i) => (
    // overwrite with non-optional
    s && !s.has(i) ? r : new t({ type: "nonoptional", innerType: r })
  )), Ut(e, ot(e._zod.def, { shape: o }));
}
function _t(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function ul(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function ln(t, e) {
  return e.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(t), n;
  });
}
function kn(t) {
  return typeof t == "string" ? t : t?.message;
}
function hr(t) {
  const e = [];
  for (const n of t ?? []) {
    const s = n._zod.def;
    if (!/_(length|size)$|_equals$/.test(s.check))
      break;
    const o = s.maximum ?? s.length ?? s.size;
    o >= 0 && e.push([o, n]);
  }
  return e;
}
function io(t, e, n) {
  var s;
  for (let o = e; o < t.length; o++)
    (s = t[o]).schema ?? (s.schema = n);
}
function Nt(t, e, n) {
  var s;
  const o = t.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = t).schema ?? (s.schema = t.inst) : t.schema = t.inst);
  const r = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : kn(t.inst?._zod.def?.error?.(t)) ?? kn(r?.(t)) ?? kn(e?.error?.(t)) ?? kn(n.customError?.(t)) ?? kn(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const dl = /[\uD800-\uDBFF]/;
function Ro(t) {
  const e = t.length;
  if (!dl.test(t))
    return e;
  let n = e;
  for (let s = 0; s < e - 1; s++)
    (t.charCodeAt(s) & 64512) === 55296 && (t.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function Io(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function fl(t) {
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
function Ln(...t) {
  const [e, n, s] = t;
  return typeof e == "string" ? {
    message: e,
    code: "custom",
    input: n,
    inst: s
  } : { ...e };
}
function pl(t, e) {
  for (const n in e) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.get ? Object.defineProperty(t, n, { ...s, enumerable: !1 }) : ml(t, n, s.value);
  }
}
function Zt(t, e, n, s = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function sa(t, e, n) {
  return Zt(t, e, n, !1);
}
function oa(t, e) {
  for (const n in t) {
    const s = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return Zt(this, n, s(this));
      },
      set(o) {
        Zt(this, n, o);
      }
    });
  }
  return e;
}
function ml(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : Zt(this, e, n.bind(this));
    },
    set(s) {
      Zt(this, e, s);
    }
  });
}
function gl(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let Ds, Rt = !1;
const bl = {
  configurable: !0,
  get() {
    Rt = !0;
  }
};
function me(t, e, n) {
  const s = Object.getPrototypeOf(t._zod);
  if (e in s && Ds !== t._zod) {
    Ds = void 0;
    return;
  }
  Ds = t._zod, Object.defineProperty(s, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, bl);
      const o = Rt;
      Rt = !1;
      try {
        const r = n(this);
        return Rt ? delete this[e] : Object.defineProperty(this, e, { configurable: !0, writable: !0, value: r }), Rt = Rt || o, r;
      } catch (r) {
        throw delete this[e], Rt = Rt || o, r;
      }
    },
    set(o) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, value: o });
    }
  });
}
function yl(t, e, n, s) {
  const o = gl(t, e);
  o && Object.defineProperty(o, e, {
    configurable: !0,
    get() {
      const r = { configurable: !0, writable: !0, enumerable: s, value: void 0 };
      return Object.defineProperty(this, e, r), r.value = n(this), Object.defineProperty(this, e, r), r.value;
    },
    set(r) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, enumerable: s, value: r });
    }
  });
}
const vl = "~constantCatch";
function wl(t) {
  const e = () => t;
  return e[vl] = !0, e;
}
var ur;
const Fs = { value: void 0, enumerable: !1 };
let dr = "captureStackTrace" in Error ? Error : null;
function xl(t) {
  const e = dr;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return dr = null, new t();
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
function P(t, e, n, s) {
  const o = {};
  function r(d) {
    this.def = d, this.constr = u, this.traits = /* @__PURE__ */ new Set();
  }
  r.prototype = o;
  const i = n, a = i && /* @__PURE__ */ new WeakSet();
  function c(d, f) {
    if (d._zod) {
      if (d._zod.traits.has(t))
        return;
    } else {
      Fs.value = new r(f);
      try {
        Object.defineProperty(d, "_zod", Fs);
      } finally {
        Fs.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, f), a) {
      const m = Object.getPrototypeOf(d), y = d._zod.constr.prototype;
      let b = m;
      for (; b && b !== y; )
        b = Object.getPrototypeOf(b);
      const k = b ?? m;
      a.has(k) || (a.add(k), pl(k, i));
    }
    const p = u.prototype;
    for (const m in p)
      Object.prototype.hasOwnProperty.call(p, m) && (m in d || (d[m] = p[m].bind(d)));
  }
  const l = s?.Parent ?? Object;
  class h extends l {
  }
  Object.defineProperty(h, "name", { value: t });
  function u(d) {
    const f = s?.Parent ? xl(h) : this;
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
  return Object.defineProperty(u, "init", { value: c }), Object.defineProperty(u, Symbol.hasInstance, {
    value: (d) => s?.Parent && d instanceof s.Parent ? !0 : d?._zod?.traits?.has(t)
  }), Object.defineProperty(u, "name", { value: t }), u;
}
class Yt extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class ra extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(ur = globalThis).__zod_globalConfig ?? (ur.__zod_globalConfig = {});
const pt = globalThis.__zod_globalConfig;
function kt(t) {
  return t && Object.assign(pt, t), pt;
}
function kl() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, ro, 2)), t.message;
}
function $l(t) {
  this._zod.message = t;
}
const Ml = {
  get: kl,
  set: $l,
  enumerable: !0,
  configurable: !0
}, Gs = { value: void 0, enumerable: !1 }, fr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Sl = (t, e) => {
  t.name = "$ZodError", Gs.value = e, Object.defineProperty(t, "issues", Gs), Gs.value = void 0, Object.defineProperty(t, "message", Ml);
  const n = Object.getPrototypeOf(t);
  fr.has(n) || (fr.add(n), Object.defineProperty(n, "toString", {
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
}, _l = P("$ZodError", Sl);
function El(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function zl(t, e = (n) => n.message) {
  const n = {}, s = [];
  for (const o of t.issues)
    o.path.length > 0 ? El(n, o.path[0], () => []).push(e(o)) : s.push(e(o));
  return { formErrors: s, fieldErrors: n };
}
function Ol(t, e = (n) => n.message) {
  const n = { _errors: [] }, s = (o, r = []) => {
    for (const i of o.issues)
      if (i.code === "invalid_union" && i.errors.length)
        i.errors.map((a) => s({ issues: a }, [...r, ...i.path]));
      else if (i.code === "invalid_key")
        s({ issues: i.issues }, [...r, ...i.path]);
      else if (i.code === "invalid_element")
        s({ issues: i.issues }, [...r, ...i.path]);
      else {
        const a = [...r, ...i.path];
        if (a.length === 0)
          n._errors.push(e(i));
        else {
          let c = n, l = 0;
          for (; l < a.length; ) {
            const h = a[l], u = l === a.length - 1;
            if (h === "_errors") {
              u && c._errors.push(e(i)), l++;
              continue;
            }
            Object.prototype.hasOwnProperty.call(c, h) || Object.defineProperty(c, h, {
              value: { _errors: [] },
              enumerable: !0,
              writable: !0,
              configurable: !0
            });
            const d = c[h];
            u && d._errors.push(e(i)), c = d, l++;
          }
        }
      }
  };
  return s(t), n;
}
function Cs(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const Co = (t) => {
  const e = (n, s, o, r) => {
    const i = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise)
      throw new Yt();
    if (a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => Nt(l, i, kt())));
      throw Xi(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, jo = (t) => {
  const e = async (n, s, o, r) => {
    const i = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => Nt(l, i, kt())));
      throw Xi(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, Lo = (t) => (e, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, r = e._zod.run({ value: n, issues: [] }, o);
  if (r instanceof Promise)
    throw new Yt();
  return r.issues.length ? ia(t, r.issues, o) : { success: !0, data: r.value };
};
function ia(t, e, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new t(e.map((o) => Nt(o, n, kt()))), e = void 0, n = void 0), s;
    },
    set error(o) {
      s = o, e = void 0, n = void 0;
    }
  };
}
const No = (t) => async (e, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let r = e._zod.run({ value: n, issues: [] }, o);
  return r instanceof Promise && (r = await r), r.issues.length ? ia(t, r.issues, o) : { success: !0, data: r.value };
}, Tl = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), Pl = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Al = ((t, e, n) => {
  const s = t._zod.bag.validator;
  if (s !== void 0) {
    if (s(e) !== Tl)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return Rl(t, e, n);
});
function Rl(t, e, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = t._zod.bag.fallbackRun;
  let r;
  if (o ? (s[Pl] = !0, r = o({ value: e, issues: [] }, s)) : r = t._zod.run({ value: e, issues: [] }, s), r instanceof Promise)
    throw new Yt();
  return r.issues.length === 0;
}
const Il = async (t, e, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = t._zod.run({ value: e, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, Cl = (t) => {
  const e = Co(t), n = (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return e(s, o, a, Cs(n, i));
  };
  return n;
}, jl = (t) => {
  const e = Co(t), n = (s, o, r, i) => e(s, o, r, Cs(n, i));
  return n;
}, Ll = (t) => {
  const e = jo(t), n = async (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return await e(s, o, a, Cs(n, i));
  };
  return n;
}, Nl = (t) => {
  const e = jo(t), n = async (s, o, r, i) => await e(s, o, r, Cs(n, i));
  return n;
}, Zl = (t) => (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Lo(t)(e, n, o);
}, Dl = (t) => (e, n, s) => Lo(t)(e, n, s), Fl = (t) => async (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return No(t)(e, n, o);
}, Gl = (t) => async (e, n, s) => No(t)(e, n, s), Wl = /^[cC][0-9a-z]{6,}$/, Ul = /^[0-9a-z]+$/, Hl = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, Bl = /^[0-9a-vA-V]{20}$/, Vl = /^[A-Za-z0-9]{27}$/, Jl = /^[a-zA-Z0-9_-]{21}$/;
function ql(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const Yl = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, Kl = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, pr = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, Xl = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, Ql = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function eh() {
  return new RegExp(Ql, "u");
}
const th = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, nh = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, sh = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, oh = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, rh = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, ih = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, ah = /^https?$/, ch = /^\+[1-9]\d{6,14}$/, aa = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function lh(t) {
  return new RegExp(`^${t}$`);
}
const hh = /* @__PURE__ */ lh(aa);
function ao(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function uh(t) {
  return new RegExp(`^${ao(t)}$`);
}
function dh(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${ao({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, s = t.local ? `${n}|${ao({ precision: t.precision })}` : n;
  return new RegExp(`^${aa}T(?:${s})$`);
}
const fh = /^[\s\S]{0,}$/, ph = /^-?\d+$/, Zo = /^-?\d+(?:\.\d+)?$/, mh = /^(?:true|false)$/i, gh = /^[^A-Z]*$/, bh = /^[^a-z]*$/, nt = /* @__PURE__ */ P("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), Do = (t) => {
  const e = t.value;
  return !Yc(e) && e.length !== void 0;
}, gs = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, ca = /* @__PURE__ */ P("$ZodCheckLessThan", (t, e) => {
  nt.init(t, e);
  const n = gs[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value <= e.value : s.value < e.value) || s.issues.push({
      origin: gs[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), la = /* @__PURE__ */ P("$ZodCheckGreaterThan", (t, e) => {
  nt.init(t, e);
  const n = gs[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value >= e.value : s.value > e.value) || s.issues.push({
      origin: gs[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), yh = /* @__PURE__ */ P("$ZodCheckMultipleOf", (t, e) => {
  nt.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : Kc(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), vh = /* @__PURE__ */ P("$ZodCheckNumberFormat", (t, e) => {
  nt.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), s = n ? "int" : "number", [o, r] = ta[e.format];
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
    a < o && i.issues.push({
      origin: "number",
      input: a,
      code: "too_small",
      minimum: o,
      inclusive: !0,
      inst: t,
      continue: !e.abort
    }), a > r && i.issues.push({
      origin: "number",
      input: a,
      code: "too_big",
      maximum: r,
      inclusive: !0,
      inst: t,
      continue: !e.abort
    });
  };
}), wh = /* @__PURE__ */ P("$ZodCheckMaxLength", (t, e) => {
  var n;
  nt.init(t, e), (n = t._zod.def).when ?? (n.when = Do), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r > e.maximum ? Ro(o) : r) <= e.maximum)
      return;
    const a = Io(o);
    s.issues.push({
      origin: a,
      code: "too_big",
      maximum: e.maximum,
      inclusive: !0,
      input: o,
      inst: t,
      continue: !e.abort
    });
  };
}), xh = /* @__PURE__ */ P("$ZodCheckMinLength", (t, e) => {
  var n;
  nt.init(t, e), (n = t._zod.def).when ?? (n.when = Do), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r >= e.minimum && r < e.minimum * 2 ? Ro(o) : r) >= e.minimum)
      return;
    const a = Io(o);
    s.issues.push({
      origin: a,
      code: "too_small",
      minimum: e.minimum,
      inclusive: !0,
      input: o,
      inst: t,
      continue: !e.abort
    });
  };
}), kh = /* @__PURE__ */ P("$ZodCheckLengthEquals", (t, e) => {
  var n;
  nt.init(t, e), (n = t._zod.def).when ?? (n.when = Do), t._zod.check = (s) => {
    const o = s.value, r = o.length, i = typeof o == "string" && r >= e.length && r <= e.length * 2 ? Ro(o) : r;
    if (i === e.length)
      return;
    const a = Io(o), c = i > e.length;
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
}), js = /* @__PURE__ */ P("$ZodCheckStringFormat", (t, e) => {
  var n, s;
  nt.init(t, e), e.pattern ? (n = t._zod).check ?? (n.check = (o) => {
    e.pattern.lastIndex = 0, !e.pattern.test(o.value) && o.issues.push({
      origin: "string",
      code: "invalid_format",
      format: e.format,
      input: o.value,
      ...e.pattern ? { pattern: e.pattern.toString() } : {},
      inst: t,
      continue: !e.abort
    });
  }) : (s = t._zod).check ?? (s.check = () => {
  });
}), $h = /* @__PURE__ */ P("$ZodCheckRegex", (t, e) => {
  js.init(t, e), t._zod.check = (n) => {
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
}), Mh = /* @__PURE__ */ P("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = gh), js.init(t, e);
}), Sh = /* @__PURE__ */ P("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = bh), js.init(t, e);
}), _h = /* @__PURE__ */ P("$ZodCheckIncludes", (t, e) => {
  nt.init(t, e);
  const n = pn(e.includes), s = new RegExp(typeof e.position == "number" ? `^.{${e.position},}${n}` : n);
  e.pattern = s, t._zod.check = (o) => {
    o.value.includes(e.includes, e.position) || o.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: e.includes,
      input: o.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Eh = /* @__PURE__ */ P("$ZodCheckStartsWith", (t, e) => {
  nt.init(t, e);
  const n = new RegExp(`^${pn(e.prefix)}.*`);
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
}), zh = /* @__PURE__ */ P("$ZodCheckEndsWith", (t, e) => {
  nt.init(t, e);
  const n = new RegExp(`.*${pn(e.suffix)}$`);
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
}), Oh = /* @__PURE__ */ P("$ZodCheckOverwrite", (t, e) => {
  nt.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class Th {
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
`).filter((i) => i), o = Math.min(...s.map((i) => i.length - i.trimStart().length)), r = s.map((i) => i.slice(o)).map((i) => " ".repeat(this.indent * 2) + i);
    for (const i of r)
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
const Ph = {
  major: 4,
  minor: 6,
  patch: 7
}, Me = /* @__PURE__ */ P("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = Ph;
  const s = t._zod.def.checks, o = t._zod.traits.has("$ZodCheck") ? [t, ...s ?? []] : s?.length ? [...s] : [];
  for (const r of o)
    for (const i of r._zod.onattach)
      i(t);
  if (o.length === 0)
    (n = t._zod).deferred ?? (n.deferred = []), t._zod.deferred?.push(() => {
      t._zod.run = t._zod.parse;
    });
  else {
    const r = (a, c, l) => {
      if (a.memo)
        return a;
      let h = _t(a), u;
      for (const d of c) {
        if (d._zod.def.when) {
          if (ul(a) || !d._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new Yt();
        if (u || p instanceof Promise)
          u = (u ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (io(a.issues, f, t), h || (h = _t(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          io(a.issues, f, t), h || (h = _t(a, f));
        }
      }
      return u ? u.then(() => a) : a;
    }, i = (a, c, l) => {
      if (_t(a))
        return a.aborted = !0, a;
      const h = r(c, o, l);
      if (h instanceof Promise) {
        if (l.async === !1)
          throw new Yt();
        return h.then((u) => t._zod.parse(u, l));
      }
      return t._zod.parse(h, l);
    };
    t._zod.run = (a, c) => {
      if (c.skipChecks)
        return t._zod.parse(a, c);
      if (c.direction === "backward") {
        const h = t._zod.parse({ value: a.value, issues: [] }, { ...c, skipChecks: !0 });
        return h instanceof Promise ? h.then((u) => i(u, a, c)) : i(h, a, c);
      }
      const l = t._zod.parse(a, c);
      if (l instanceof Promise) {
        if (c.async === !1)
          throw new Yt();
        return l.then((h) => r(h, o, c));
      }
      return r(l, o, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return sa(this, "~standard", ua(this));
  },
  set "~standard"(t) {
    Zt(this, "~standard", t);
  }
}), ha = (t, e) => t.issues.length ? { issues: t.issues.map((n) => Nt(n, e, kt())) } : { value: t.value };
async function Ah(t, e) {
  const n = { async: !0 };
  return ha(await t._zod.run({ value: e, issues: [] }, n), n);
}
function ua(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const s = t._zod.run({ value: e, issues: [] }, n);
        if (!(s instanceof Promise))
          return ha(s, n);
      } catch {
      }
      return Ah(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const Fo = /* @__PURE__ */ P("$ZodString", (t, e) => {
  Me.init(t, e), t._zod.pattern = e.pattern ?? fh, t._zod.parse = (n, s) => {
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
}), ke = /* @__PURE__ */ P("$ZodStringFormat", (t, e) => {
  js.init(t, e), Fo.init(t, e);
}), Rh = /* @__PURE__ */ P("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = Kl), ke.init(t, e);
}), Ih = /* @__PURE__ */ P("$ZodUUID", (t, e) => {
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
    e.pattern ?? (e.pattern = pr(s));
  } else
    e.pattern ?? (e.pattern = pr());
  ke.init(t, e);
}), Ch = /* @__PURE__ */ P("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = Xl), ke.init(t, e);
}), da = 1, bs = 2;
function fa(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function jh(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? fa(t) || bs : Lh(t, e);
}
function Lh(t, e) {
  if (!e.normalize && e.protocol?.source === ah.source && !/^https?:\/\//i.test(t))
    return da;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? bs;
    }
    return new URL(t);
  } catch {
    return bs;
  }
}
const Nh = /[\t\n\r]/g;
function mr(t) {
  return t.replace(Nh, "");
}
function Zh(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function Dh(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const Fh = /* @__PURE__ */ P("$ZodURL", (t, e) => {
  ke.init(t, e), t._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = jh(s, e);
      if (o === da) {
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
      if (o === bs) {
        n.issues.push({
          code: "invalid_format",
          format: "url",
          input: n.value,
          inst: t,
          continue: !e.abort
        });
        return;
      }
      if (o === !0) {
        n.value = mr(s);
        return;
      }
      e.hostname && !Zh(o, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !Dh(o, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? o.href : mr(s);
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
}), Gh = /* @__PURE__ */ P("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = eh()), ke.init(t, e);
}), Wh = /* @__PURE__ */ P("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? Jl : ql(e.length)), ke.init(t, e);
}), Uh = /* @__PURE__ */ P("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = Wl), ke.init(t, e);
}), Hh = /* @__PURE__ */ P("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = Ul), ke.init(t, e);
}), Bh = /* @__PURE__ */ P("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = Hl), ke.init(t, e);
}), Vh = /* @__PURE__ */ P("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = Bl), ke.init(t, e);
}), Jh = /* @__PURE__ */ P("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = Vl), ke.init(t, e);
}), qh = /* @__PURE__ */ P("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = dh(e)), ke.init(t, e);
}), Yh = /* @__PURE__ */ P("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = hh), ke.init(t, e);
}), Kh = /* @__PURE__ */ P("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = uh(e)), ke.init(t, e);
}), Xh = /* @__PURE__ */ P("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = Yl), ke.init(t, e);
}), Qh = /* @__PURE__ */ P("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = th), ke.init(t, e);
}), eu = /^[0-9a-fA-F:.]+$/;
function pa(t) {
  return eu.test(t) ? fa(`http://[${t}]`) : !1;
}
const tu = /* @__PURE__ */ P("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = nh), ke.init(t, e), t._zod.check = (n) => {
    pa(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), nu = /* @__PURE__ */ P("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = sh), ke.init(t, e);
});
function su(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, s] = e;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : pa(n);
}
const ou = /* @__PURE__ */ P("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = oh), ke.init(t, e), t._zod.check = (n) => {
    su(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function ma(t) {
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
const ga = /^[0-9a-zA-Z+/]*={0,2}$/, ru = /* @__PURE__ */ P("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = ga), ke.init(t, e), t._zod.check = (n) => {
    ma(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Go = /^[A-Za-z0-9_-]*$/;
function iu(t) {
  if (!Go.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return ma(n);
}
const au = /* @__PURE__ */ P("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = Go), ke.init(t, e), t._zod.check = (n) => {
    iu(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), cu = /* @__PURE__ */ P("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = ch), ke.init(t, e);
});
function lu(t, e = null) {
  try {
    const n = t.split(".");
    if (n.length !== 3)
      return !1;
    const [s] = n;
    if (!s)
      return !1;
    const o = JSON.parse(atob(s));
    return !("typ" in o && o?.typ !== "JWT" || !o.alg || e && (!("alg" in o) || o.alg !== e));
  } catch {
    return !1;
  }
}
const hu = /* @__PURE__ */ P("$ZodJWT", (t, e) => {
  ke.init(t, e), t._zod.check = (n) => {
    lu(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), ba = /* @__PURE__ */ P("$ZodNumber", (t, e) => {
  Me.init(t, e), t._zod.pattern = Zo, t._zod.parse = (n, s) => {
    if (e.coerce)
      try {
        n.value = Number(n.value);
      } catch {
      }
    const o = n.value;
    if (typeof o == "number" && !Number.isNaN(o) && Number.isFinite(o))
      return n;
    const r = typeof o == "number" ? Number.isNaN(o) ? "NaN" : Number.isFinite(o) ? void 0 : String(o) : void 0;
    return n.issues.push({
      expected: "number",
      code: "invalid_type",
      input: o,
      inst: t,
      ...r ? { received: r } : {}
    }), n;
  };
}), uu = /* @__PURE__ */ P("$ZodNumberFormat", (t, e) => {
  vh.init(t, e), ba.init(t, e);
}), du = /* @__PURE__ */ P("$ZodBoolean", (t, e) => {
  Me.init(t, e), t._zod.pattern = mh, t._zod.parse = (n, s) => {
    if (e.coerce)
      try {
        n.value = !!n.value;
      } catch {
      }
    const o = n.value;
    return typeof o == "boolean" || n.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input: o,
      inst: t
    }), n;
  };
}), fu = /* @__PURE__ */ P("$ZodUnknown", (t, e) => {
  Me.init(t, e), t._zod.parse = (n) => n;
}), pu = /* @__PURE__ */ P("$ZodNever", (t, e) => {
  Me.init(t, e), t._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function mu(t, e) {
  const n = hr(t._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((r) => r[0])), o = t._zod.parse;
  t._zod.parse = (r, i) => {
    const a = e(r.value);
    if (a > s && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of hr(t._zod.def.checks))
        if (a > c && l._zod.def.when(r)) {
          const h = r.issues.length;
          return l._zod.check(r), r.issues[h].continue = !1, io(r.issues, h, t), r;
        }
    }
    return o(r, i);
  };
}
const gu = (t) => Array.isArray(t) ? t.length : -1;
function gr(t, e, n) {
  t.issues.length && e.issues.push(...ln(n, t.issues)), e.value[n] = t.value;
}
const bu = /* @__PURE__ */ P("$ZodArray", (t, e) => {
  Me.init(t, e);
  const n = pt.memoizer;
  n?.attach(t), t._zod.parse = (s, o) => {
    const r = s.value;
    if (!Array.isArray(r))
      return s.issues.push({
        expected: "array",
        code: "invalid_type",
        input: r,
        inst: t
      }), s;
    s.value = n ? n.alloc(t, s, Array(r.length), o) : Array(r.length);
    const i = [], a = o?.abortEarly;
    for (let c = 0; c < r.length; c++) {
      const l = r[c], h = e.element._zod.run({
        value: l,
        issues: []
      }, o);
      if (h instanceof Promise)
        i.push(h.then((u) => gr(u, s, c)));
      else if (gr(h, s, c), a && h.issues.length !== 0 && _t(h))
        break;
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  }, mu(t, gu);
});
function ys(t, e, n, s, o, r) {
  const i = n in s, a = r === "optional";
  if (!(!i && a && o === "optional")) {
    if (t.issues.length) {
      if (o !== void 0 && a && !i)
        return;
      e.issues.push(...ln(n, t.issues));
    }
    if (!i && o === void 0) {
      t.issues.length || e.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: void 0,
        path: [n]
      });
      return;
    }
    t.value === void 0 ? (i || o === "defaulted" && !a) && (e.value[n] = void 0) : e.value[n] = t.value;
  }
}
const yu = [];
function ya(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), s = n.length ? n : yu, o = s.length ? [...e, ...s] : e;
  for (const i of o)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const r = sl(t.shape);
  return {
    ...t,
    allKeys: o,
    symbolKeys: s,
    // string-only: handleCatchall matches it against `for...in`, which never yields a symbol
    keySet: new Set(e),
    numKeys: e.length,
    optionalKeys: new Set(r)
  };
}
function va(t, e, n, s, o, r, i) {
  const a = [], c = o.keySet, l = o.catchall._zod, h = l.def.type, u = l.optin, d = l.optout;
  let f = 0;
  for (const p in e) {
    if (i && n.issues.length !== f) {
      if (_t(n, f))
        break;
      f = n.issues.length;
    }
    if (c.has(p))
      continue;
    if (p === "__proto__") {
      h === "never" && a.push(p);
      continue;
    }
    if (h === "never") {
      a.push(p);
      continue;
    }
    const m = l.run({ value: e[p], issues: [] }, s);
    m instanceof Promise ? t.push(m.then((y) => ys(y, n, p, e, u, d))) : ys(m, n, p, e, u, d);
  }
  return a.length && n.issues.push({
    code: "unrecognized_keys",
    keys: a,
    input: e,
    inst: r,
    // Describes the shape of the input, not the validity of the parsed value, so it never aborts. The parse still fails; the schema's own checks just get to run first, and an enclosing intersection can reconcile the key against a sibling operand.
    continue: !0
  }), t.length ? Promise.all(t).then(() => n) : n;
}
const vu = /* @__PURE__ */ P("$ZodObject", (t, e) => {
  Me.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), s = n?.get ? n.get.raw : e.shape ?? {};
  if (s) {
    const l = () => {
      const h = { ...s };
      return Object.defineProperty(e, "shape", { value: h }), l.raw = h, h;
    };
    l.raw = s, Object.defineProperty(e, "shape", { get: l });
  }
  const o = Po(() => ya(e));
  me(t, "propValues", (l) => {
    const h = l.def.shape, u = {};
    for (const d in h) {
      const f = h[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(u, d) || Wt(u, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          u[d].add(p);
        f.optin !== void 0 && u[d].add(void 0);
      }
    }
    return u;
  });
  const r = ms, i = e.catchall;
  let a;
  const c = pt.memoizer;
  c?.attach(t), t._zod.parse = (l, h) => {
    a ?? (a = o.value);
    const u = l.value;
    if (!r(u))
      return l.issues.push({
        expected: "object",
        code: "invalid_type",
        input: u,
        inst: t
      }), l;
    l.value = c ? c.alloc(t, l, {}, h) : {};
    const d = [], f = a.shape, p = h?.abortEarly;
    let m = l.issues.length;
    for (const y of a.allKeys) {
      if (p && l.issues.length !== m) {
        if (_t(l, m))
          break;
        m = l.issues.length;
      }
      if (y === "__proto__")
        continue;
      const b = f[y], k = b._zod.optin, S = b._zod.optout, v = b._zod.run({ value: u[y], issues: [] }, h);
      v instanceof Promise ? d.push(v.then((w) => ys(w, l, y, u, k, S))) : ys(v, l, y, u, k, S);
    }
    return i ? va(d, u, l, h, o.value, t, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), wu = /* @__PURE__ */ P("$ZodObjectJIT", (t, e) => {
  vu.init(t, e);
  const n = t._zod.parse, s = Po(() => ya(e)), o = pt.memoizer, r = (f) => {
    const p = s.value, m = p.symbolKeys, y = new Th(["payload", "ctx"], { shape: f, inst: t, memo: o, syms: m }), b = (w) => `shape[${w}]._zod.run({ value: input[${w}], issues: [] }, ctx)`, k = (w, $) => `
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
    y.write("const input = payload.value;");
    const S = /* @__PURE__ */ Object.create(null);
    let v = 0;
    for (const w of p.allKeys)
      S[w] = `key_${v++}`;
    y.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const w of p.allKeys) {
      if (w === "__proto__")
        continue;
      const $ = S[w], E = typeof w == "symbol" ? `syms[${m.indexOf(w)}]` : Qc(w), _ = `${E} in input`, R = f[w], z = R?._zod?.optin, C = z !== void 0, Q = R?._zod?.optout === "optional";
      if (y.write(`const ${$} = ${b(E)};`), C && Q) {
        const H = z === "optional" ? `${$}_present` : `${$}.value !== undefined || ${$}_present`;
        y.write(`
        const ${$}_present = ${_};
        if (!${$}.issues.length || ${$}_present) {
          if (${$}.issues.length) {${k($, E)}
          }

          if (${H}) {
            newResult[${E}] = ${$}.value;
          }
        }

      `);
      } else C ? (y.write(`
        if (${$}.issues.length) {${k($, E)}
        }
      `), z === "defaulted" ? y.write(`newResult[${E}] = ${$}.value;`) : y.write(`
        if (${$}.value !== undefined || ${_}) {
          newResult[${E}] = ${$}.value;
        }
      `)) : y.write(`
        const ${$}_present = ${_};
        if (${$}.issues.length) {${k($, E)}
        }
        if (!${$}_present && !${$}.issues.length) {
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

        if (${$}_present) {
          newResult[${E}] = ${$}.value;
        }

      `);
    }
    return y.write("payload.value = newResult;"), y.write("return payload;"), y.compile();
  };
  let i;
  const a = ms, c = !pt.jitless, h = c && tl.value, u = e.catchall;
  let d;
  t._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const m = f.value;
    return a(m) ? c && h && p?.async === !1 && p.jitless !== !0 ? (i || (i = r(e.shape)), f = i(f, p), u ? va([], m, f, p, d, t, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: t
    }), f);
  };
});
function br(t, e, n, s) {
  for (const r of t)
    if (r.issues.length === 0)
      return e.value = r.value, e;
  const o = t.filter((r) => !_t(r));
  return o.length === 1 ? (e.value = o[0].value, o[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((r) => r.issues.map((i) => Nt(i, s, kt())))
  }), e);
}
const xu = /* @__PURE__ */ P("$ZodUnion", (t, e) => {
  Me.init(t, e), me(t, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), me(t, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), me(t, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), me(t, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((r) => r._zod.pattern);
      return new RegExp(`^(${o.map((r) => Ao(r.source)).join("|")})$`);
    }
  });
  const n = e.options.length === 1 ? e.options[0]._zod.run : null;
  t._zod.parse = (s, o) => {
    if (n)
      return n(s, o);
    let r = !1;
    const i = [];
    for (const a of e.options) {
      const c = a._zod.run({
        value: s.value,
        issues: []
      }, o);
      if (c instanceof Promise)
        i.push(c), r = !0;
      else {
        if (c.issues.length === 0)
          return c;
        i.push(c);
      }
    }
    return r ? Promise.all(i).then((a) => br(a, s, t, o)) : br(i, s, t, o);
  };
}), ku = /* @__PURE__ */ P("$ZodIntersection", (t, e) => {
  Me.init(t, e), t._zod.parse = (n, s) => {
    const o = n.value, r = e.left._zod.run({ value: o, issues: [] }, s), i = e.right._zod.run({ value: o, issues: [] }, s);
    return r instanceof Promise || i instanceof Promise ? Promise.all([r, i]).then(([c, l]) => yr(n, c, l)) : yr(n, r, i);
  };
});
function co(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (fn(t) && fn(e)) {
    const n = Object.keys(e), s = Object.keys(t).filter((r) => n.indexOf(r) !== -1), o = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const r of s) {
      if (r === "__proto__")
        continue;
      const i = co(t[r], e[r]);
      if (!i.valid)
        return {
          valid: !1,
          mergeErrorPath: [r, ...i.mergeErrorPath]
        };
      o[r] = i.data;
    }
    return { valid: !0, data: o };
  }
  if (Array.isArray(t) && Array.isArray(e)) {
    if (t.length !== e.length)
      return { valid: !1, mergeErrorPath: [] };
    const n = [];
    for (let s = 0; s < t.length; s++) {
      const o = t[s], r = e[s], i = co(o, r);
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
function yr(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  let o;
  const r = /* @__PURE__ */ new Map(), i = (l, h) => {
    let u;
    if (l.code === "unrecognized_keys" && !l.path?.length)
      o ?? (o = l), u = l.keys;
    else if (l.code === "invalid_key" && l.origin === "record" && l.path?.length === 1) {
      const d = String(l.path[0]);
      r.has(d) || r.set(d, l), u = [d];
    } else
      return !1;
    for (const d of u)
      s.has(d) || s.set(d, {}), s.get(d)[h] = !0;
    return !0;
  };
  for (const l of e.issues)
    i(l, "l") || t.issues.push(l);
  for (const l of n.issues)
    i(l, "r") || t.issues.push(l);
  const a = [...s].filter(([, l]) => l.l && l.r).map(([l]) => l);
  if (a.length) {
    const l = o ? a.filter((h) => o.keys.includes(h)) : [];
    l.length && t.issues.push({ ...o, keys: l });
    for (const h of a)
      !l.includes(h) && r.has(h) && t.issues.push(r.get(h));
  }
  const c = co(e.value, n.value);
  if (!c.valid) {
    if (_t(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const $u = /* @__PURE__ */ P("$ZodRecord", (t, e) => {
  Me.init(t, e);
  const n = pt.memoizer;
  n?.attach(t), t._zod.parse = (s, o) => {
    const r = s.value;
    if (!fn(r))
      return s.issues.push({
        expected: "record",
        code: "invalid_type",
        input: r,
        inst: t
      }), s;
    const i = [], a = e.keyType._zod.values;
    if (a && !e.partial) {
      s.value = n ? n.alloc(t, s, {}, o) : {};
      const c = /* @__PURE__ */ new Set();
      for (const h of a)
        if (typeof h == "string" || typeof h == "number" || typeof h == "symbol") {
          if (c.add(typeof h == "number" ? h.toString() : h), h === "__proto__")
            continue;
          const u = e.keyType._zod.run({ value: h, issues: [] }, o);
          if (u instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          if (u.issues.length) {
            s.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: u.issues.map((p) => Nt(p, o, kt())),
              input: h,
              path: [h],
              inst: t
            });
            continue;
          }
          const d = u.value;
          if (d === "__proto__")
            continue;
          const f = e.valueType._zod.run({ value: r[h], issues: [] }, o);
          f instanceof Promise ? i.push(f.then((p) => {
            p.issues.length && s.issues.push(...ln(h, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(...ln(h, f.issues)), s.value[d] = f.value);
        }
      let l;
      for (const h in r)
        if (!c.has(h))
          if (e.mode === "loose") {
            if (h === "__proto__")
              continue;
            s.value[h] = r[h];
          } else
            l = l ?? [], l.push(h);
      l && l.length > 0 && s.issues.push({
        code: "unrecognized_keys",
        input: r,
        inst: t,
        keys: l,
        continue: !0
      });
    } else {
      s.value = n ? n.alloc(t, s, {}, o) : {};
      let c;
      for (const l of Reflect.ownKeys(r)) {
        if (l === "__proto__" || !Object.prototype.propertyIsEnumerable.call(r, l))
          continue;
        let h = e.keyType._zod.run({ value: l, issues: [] }, o);
        if (h instanceof Promise)
          throw new Error("Async schemas not supported in object keys currently");
        if (typeof l == "string" && Zo.test(l) && h.issues.length) {
          const p = e.keyType._zod.run({ value: Number(l), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          e.mode === "loose" ? s.value[l] = r[l] : a ? (c = c ?? [], c.push(l)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => Nt(p, o, kt())),
            input: l,
            path: [l],
            inst: t
          });
          continue;
        }
        const d = h.value;
        if (d === "__proto__")
          continue;
        const f = e.valueType._zod.run({ value: r[l], issues: [] }, o);
        f instanceof Promise ? i.push(f.then((p) => {
          p.issues.length && s.issues.push(...ln(l, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(...ln(l, f.issues)), s.value[d] = f.value);
      }
      c && c.length > 0 && s.issues.push({
        code: "unrecognized_keys",
        input: r,
        inst: t,
        keys: c,
        continue: !0
      });
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  };
}), Mu = /* @__PURE__ */ P("$ZodEnum", (t, e) => {
  Me.init(t, e);
  const n = oo(e.entries), s = new Set(n);
  t._zod.values = s, me(t, "pattern", (o) => {
    const r = oo(o.def.entries).filter((i) => nl.has(typeof i));
    return new RegExp(r.length ? `^(${r.map((i) => pn(i.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (o, r) => {
    const i = o.value;
    return s.has(i) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: i,
      inst: t
    }), o;
  };
}), Su = /* @__PURE__ */ P("$ZodLiteral", (t, e) => {
  Me.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, me(t, "pattern", (s) => {
    const o = s.def.values;
    return new RegExp(o.length ? `^(${o.map((r) => typeof r == "string" ? pn(r) : r ? pn(r.toString()) : String(r)).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (s, o) => {
    const r = s.value;
    return n.has(r) || s.issues.push({
      code: "invalid_value",
      values: e.values,
      input: r,
      inst: t
    }), s;
  };
}), _u = /* @__PURE__ */ P("$ZodTransform", (t, e) => {
  Me.init(t, e), t._zod.optin = "optional", pt.memoizer?.guard(t), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new ra(t.constructor.name);
    const o = e.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((i) => (n.value = i, n));
    if (o instanceof Promise)
      throw new Yt();
    return n.value = o, n;
  };
});
function vr(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const wa = /* @__PURE__ */ P("$ZodOptional", (t, e) => {
  Me.init(t, e), me(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", me(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), me(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Ao(s.source)})?$`) : void 0;
  }), t._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((r) => vr(n, r)) : vr(n, o);
    }
    return e.innerType._zod.run(n, s);
  };
}), Eu = /* @__PURE__ */ P("$ZodExactOptional", (t, e) => {
  wa.init(t, e), me(t, "values", (n) => n.def.innerType._zod.values), me(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, s) => e.innerType._zod.run(n, s);
}), zu = /* @__PURE__ */ P("$ZodNullable", (t, e) => {
  Me.init(t, e), me(t, "optin", (n) => n.def.innerType._zod.optin), me(t, "optout", (n) => n.def.innerType._zod.optout), me(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Ao(s.source)}|null)$`) : void 0;
  }), me(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, s) => n.value === null ? n : e.innerType._zod.run(n, s);
}), Ou = /* @__PURE__ */ P("$ZodDefault", (t, e) => {
  Me.init(t, e), t._zod.optin = "defaulted", me(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => wr(r, e)) : wr(o, e);
  };
});
function wr(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const Tu = /* @__PURE__ */ P("$ZodPrefault", (t, e) => {
  Me.init(t, e), t._zod.optin = "defaulted", me(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, s));
}), Pu = /* @__PURE__ */ P("$ZodNonOptional", (t, e) => {
  Me.init(t, e), me(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), t._zod.parse = (n, s) => {
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => xr(r, t)) : xr(o, t);
  };
});
function xr(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function kr(t, e, n, s) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((o) => Nt(o, s, kt()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const Au = /* @__PURE__ */ P("$ZodCatch", (t, e) => {
  Me.init(t, e), me(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), me(t, "optout", (n) => n.def.innerType._zod.optout), me(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((r) => kr(n, r, e, s)) : kr(n, o, e, s);
  };
}), Ru = /* @__PURE__ */ P("$ZodPipe", (t, e) => {
  Me.init(t, e), me(t, "values", (n) => n.def.in._zod.values), me(t, "optin", (n) => n.def.in._zod.optin), me(t, "optout", (n) => n.def.out._zod.optout), me(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const r = e.out._zod.run(n, s);
      return r instanceof Promise ? r.then((i) => Vn(i, e.in, s)) : Vn(r, e.in, s);
    }
    const o = e.in._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => Vn(r, e.out, s)) : Vn(o, e.out, s);
  };
});
function Vn(t, e, n) {
  return t.issues.some((s) => s.code !== "unrecognized_keys") ? (t.aborted = !0, t) : e._zod.run({ value: t.value, issues: t.issues }, n);
}
const Iu = /* @__PURE__ */ P("$ZodReadonly", (t, e) => {
  Me.init(t, e), me(t, "propValues", (n) => n.def.innerType._zod.propValues), me(t, "values", (n) => n.def.innerType._zod.values), me(t, "optin", (n) => n.def.innerType?._zod?.optin), me(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then($r) : $r(o);
  };
});
function $r(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const Cu = /* @__PURE__ */ P("$ZodCustom", (t, e) => {
  nt.init(t, e), Me.init(t, e), t._zod.parse = (n, s) => n, t._zod.check = (n) => {
    const s = n.value, o = e.fn(s);
    if (o instanceof Promise)
      return o.then((r) => Mr(r, n, s, t));
    Mr(o, n, s, t);
  };
});
function Mr(t, e, n, s) {
  if (!t) {
    const o = {
      code: "custom",
      input: n,
      inst: s,
      // incorporates params.error into issue reporting
      path: [...s._zod.def.path ?? []],
      // incorporates params.error into issue reporting
      continue: !s._zod.def.abort
      // params: inst._zod.def.params,
    };
    s._zod.def.params && (o.params = s._zod.def.params), e.issues.push(Ln(o));
  }
}
class ju extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const lo = "~memo", Sr = [];
function xa(t) {
  return t !== null && typeof t == "object";
}
function Ws(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const ka = /* @__PURE__ */ new WeakMap(), zn = 0, as = 1, An = 2;
function cs(t, e, n) {
  const s = ka.get(t);
  if (s !== void 0)
    return s ? An : zn;
  if (e.has(t))
    return An;
  e.add(t);
  let o = zn;
  const r = (h) => {
    if (o !== An && h?._zod) {
      const u = cs(h, e);
      u > o && (o = u);
    }
  }, i = (h, u) => {
    let d = zn;
    for (const f of Reflect.ownKeys(h)) {
      const p = Object.getOwnPropertyDescriptor(h, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? as : p.value?._zod ? cs(p.value, e) : zn;
      m > d && (d = m);
    }
    return d;
  }, a = (h) => {
    h > o && (o = h);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const h = qi(c);
      a(h ? i(h) : as), r(c.catchall);
      break;
    }
    case "array":
      r(c.element);
      break;
    case "tuple":
      for (const h of c.items)
        r(h);
      r(c.rest);
      break;
    case "record":
    case "map":
      r(c.keyType), r(c.valueType);
      break;
    case "set":
      r(c.valueType);
      break;
    case "union":
      for (const h of c.options)
        r(h);
      break;
    case "intersection":
      r(c.left), r(c.right);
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
      r(c.innerType);
      break;
    case "pipe":
      r(c.in), r(c.out);
      break;
    case "function":
      r(c.input), r(c.output);
      break;
    // `$ZodLazy` caches its inner on the def, so a resolved edge is followed exactly
    case "lazy": {
      const h = c._cachedInner ?? void 0;
      a(h ? cs(h, e) : as);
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
      for (const h in c) {
        const u = Object.getOwnPropertyDescriptor(c, h);
        if (!u || u.get)
          continue;
        const d = u.value;
        if (!(!d || typeof d != "object")) {
          if (d._zod)
            r(d);
          else if (Array.isArray(d))
            for (const f of d)
              r(f);
        }
      }
  }
  return e.delete(t), Lu(t, o);
}
function Lu(t, e) {
  return e !== as && ka.set(t, e === An), e;
}
function Nu(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let Jn;
const qn = [], Zu = {
  alloc(t, e, n) {
    const s = Jn;
    if (!s)
      return n;
    Jn = void 0;
    const o = { value: n, issues: null };
    return s.set(e.value, o), qn.push(o), n;
  },
  guard(t) {
    var e;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const n = t._zod.parse, s = (o, r) => {
        if (r.direction !== "backward" && Fu(r, o.value))
          throw new ju();
        return n(o, r);
      };
      t._zod.parse = s, t._zod.run === n && (t._zod.run = s);
    });
  },
  attach(t) {
    var e;
    let n, s = !1, o, r;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const i = t._zod.parse, a = (c, l) => {
        if (n === void 0) {
          const b = cs(t, /* @__PURE__ */ new Set());
          if (b === zn)
            return t._zod.parse = i, t._zod.run === a && (t._zod.run = i), i(c, l);
          b === An || s ? n = !0 : s = !0;
        }
        const h = c.value;
        if (!xa(h))
          return i(c, l);
        let u = l[lo];
        u || (u = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[lo] = u);
        let d;
        o === l ? d = r : (d = Nu(u, t), o = l, r = d);
        const f = d.get(h);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...Ws(f.issues)) : (c.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), c;
        Jn = d;
        const p = qn.length, m = i(c, l);
        Jn = void 0;
        const y = qn.length > p ? qn.pop() : void 0;
        return m instanceof Promise ? m.then((b) => (y && (y.issues = b.issues.length ? Ws(b.issues) : Sr), b)) : (y && (y.issues = m.issues.length ? Ws(m.issues) : Sr), m);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function Du() {
  return Zu;
}
function Fu(t, e) {
  const n = t[lo]?.backEdges;
  return n !== void 0 && xa(e) && n.has(e);
}
const Gu = () => {
  const t = {
    string: { unit: "characters", verb: "to have" },
    file: { unit: "bytes", verb: "to have" },
    array: { unit: "items", verb: "to have" },
    set: { unit: "items", verb: "to have" },
    map: { unit: "entries", verb: "to have" }
  };
  function e(r) {
    return t[r] ?? null;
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
  function o(r, i) {
    return r === "number" && typeof i == "number" && !Number.isFinite(i) ? String(i) : s[r] ?? r;
  }
  return (r) => {
    switch (r.code) {
      case "invalid_type": {
        const i = o(r.expected), a = fl(r.input), c = o(a, r.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return r.values.length === 1 ? `Invalid input: expected ${ea(r.values[0])}` : `Invalid option: expected one of ${cr(r.values, "|")}`;
      case "too_big": {
        const i = r.exact ? "exactly " : r.inclusive ? "<=" : "<", a = e(r.origin);
        return a ? `Too big: expected ${r.origin ?? "value"} to have ${i}${r.maximum.toString()} ${a.unit ?? "elements"}` : `Too big: expected ${r.origin ?? "value"} to be ${i}${r.maximum.toString()}`;
      }
      case "too_small": {
        const i = r.exact ? "exactly " : r.inclusive ? ">=" : ">", a = e(r.origin);
        return a ? `Too small: expected ${r.origin} to have ${i}${r.minimum.toString()} ${a.unit}` : `Too small: expected ${r.origin} to be ${i}${r.minimum.toString()}`;
      }
      case "invalid_format": {
        const i = r;
        return i.format === "starts_with" ? `Invalid string: must start with "${i.prefix}"` : i.format === "ends_with" ? `Invalid string: must end with "${i.suffix}"` : i.format === "includes" ? `Invalid string: must include "${i.includes}"` : i.format === "regex" ? `Invalid string: must match pattern ${i.pattern}` : `Invalid ${n[i.format] ?? r.format}`;
      }
      case "not_multiple_of":
        return `Invalid number: must be a multiple of ${r.divisor}`;
      case "unrecognized_keys":
        return `Unrecognized key${r.keys.length > 1 ? "s" : ""}: ${cr(r.keys, ", ")}`;
      case "invalid_key":
        return `Invalid key in ${r.origin}`;
      case "invalid_union":
        return r.options && Array.isArray(r.options) && r.options.length > 0 ? `Invalid discriminator value. Expected ${r.options.map((a) => `'${a}'`).join(" | ")}` : r.inclusive === !1 ? "Invalid input: more than one option matched" : "Invalid input";
      case "invalid_element":
        return `Invalid value in ${r.origin}`;
      default:
        return "Invalid input";
    }
  };
};
function Wu() {
  return {
    localeError: Gu()
  };
}
var _r;
class Uu {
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
      const o = { ...s, ...this._map.get(e) };
      return Object.keys(o).length ? o : void 0;
    }
    return this._map.get(e);
  }
  has(e) {
    return this._map.has(e);
  }
}
function Hu() {
  return new Uu();
}
(_r = globalThis).__zod_globalRegistry ?? (_r.__zod_globalRegistry = Hu());
const On = globalThis.__zod_globalRegistry;
function $a(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function Bu(t, e) {
  return new t($a({ type: "string", ...ee(e) }));
}
// @__NO_SIDE_EFFECTS__
function Vu(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ju(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function qu(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Yu(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ku(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Xu(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Qu(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ed(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function td(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function nd(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function sd(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function od(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function rd(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function id(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ad(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function cd(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ld(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function hd(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ud(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function dd(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function fd(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function pd(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function md(t, e) {
  return new t({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function gd(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function bd(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function yd(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function vd(t, e) {
  return new t($a({ type: "number", checks: [], ...ee(e) }));
}
// @__NO_SIDE_EFFECTS__
function wd(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function xd(t, e) {
  return new t({
    type: "boolean",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function kd(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function $d(t, e) {
  return new t({
    type: "never",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Er(t, e) {
  return new ca({
    check: "less_than",
    ...ee(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Us(t, e) {
  return new ca({
    check: "less_than",
    ...ee(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function zr(t, e) {
  return new la({
    check: "greater_than",
    ...ee(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Hs(t, e) {
  return new la({
    check: "greater_than",
    ...ee(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Or(t, e) {
  return new yh({
    check: "multiple_of",
    ...ee(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ma(t, e) {
  return new wh({
    check: "max_length",
    ...ee(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function vs(t, e) {
  return new xh({
    check: "min_length",
    ...ee(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Sa(t, e) {
  return new kh({
    check: "length_equals",
    ...ee(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function Md(t, e) {
  return new $h({
    check: "string_format",
    format: "regex",
    ...ee(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function Sd(t) {
  return new Mh({
    check: "string_format",
    format: "lowercase",
    ...ee(t)
  });
}
// @__NO_SIDE_EFFECTS__
function _d(t) {
  return new Sh({
    check: "string_format",
    format: "uppercase",
    ...ee(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ed(t, e) {
  return new _h({
    check: "string_format",
    format: "includes",
    ...ee(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function zd(t, e) {
  return new Eh({
    check: "string_format",
    format: "starts_with",
    ...ee(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Od(t, e) {
  return new zh({
    check: "string_format",
    format: "ends_with",
    ...ee(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function vn(t) {
  return new Oh({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function Td(t) {
  return /* @__PURE__ */ vn((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function Pd() {
  return /* @__PURE__ */ vn((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function Ad() {
  return /* @__PURE__ */ vn((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Rd() {
  return /* @__PURE__ */ vn((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Id() {
  return /* @__PURE__ */ vn((t) => el(t));
}
// @__NO_SIDE_EFFECTS__
function Cd(t, e, n) {
  return new t({
    type: "array",
    element: e,
    // get element() {
    //   return element;
    // },
    ...ee(n)
  });
}
// @__NO_SIDE_EFFECTS__
function jd(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...ee(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Ld(t, e) {
  const n = /* @__PURE__ */ Nd((s) => (s.addIssue = (o) => {
    if (typeof o == "string")
      s.issues.push(Ln(o, s.value, n._zod.def));
    else {
      const r = o;
      r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = s.value), r.inst ?? (r.inst = n), r.continue ?? (r.continue = !n._zod.def.abort), s.issues.push(Ln(r));
    }
  }, t(s.value, s)), e);
  return n;
}
// @__NO_SIDE_EFFECTS__
function Nd(t, e) {
  const n = new nt({
    check: "custom",
    ...ee(e)
  });
  return n._zod.check = t, n;
}
function Rn(t, ...e) {
  for (const n of e)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && Wt(t, s, n[s]);
  return t;
}
function _a(t) {
  let e = t?.target ?? "draft-2020-12";
  return e === "draft-4" && (e = "draft-04"), e === "draft-7" && (e = "draft-07"), {
    processors: t.processors ?? {},
    metadataRegistry: t?.metadata ?? On,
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
function Dt(t, e, n, s, o) {
  const r = typeof e.unrepresentable == "function" ? e.unrepresentable({ zodSchema: t, path: s.path, message: o }) : e.unrepresentable;
  if (r === "any")
    return !1;
  if (r === void 0 || r === "throw")
    throw new Error(o);
  return Object.assign(n, r), !0;
}
function Ae(t, e, n = { path: [], schemaPath: [] }) {
  var s;
  const o = t._zod.def, r = e.seen.get(t);
  if (r)
    return r.count++, n.schemaPath.includes(t) && (r.cycle = n.path), r.schema;
  const i = { schema: {}, count: 1, cycle: void 0, path: n.path };
  e.seen.set(t, i), e.sharedDefsExtractedFor = void 0, e.sharedEmitDoneFor = void 0;
  const a = t._zod.toJSONSchema?.();
  if (a)
    i.schema = a;
  else {
    const h = {
      ...n,
      schemaPath: [...n.schemaPath, t],
      path: n.path
    };
    if (t._zod.processJSONSchema)
      t._zod.processJSONSchema(e, i.schema, h);
    else {
      const d = i.schema, f = e.processors[o.type];
      if (!f)
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${o.type}`);
      f(t, e, d, h);
    }
    const u = t._zod.parent;
    u && (i.ref || (i.ref = u), Ae(u, e, h), e.seen.get(u).isParent = !0);
  }
  const c = e.metadataRegistry.get(t);
  return c && Rn(i.schema, c), e.io === "input" && Be(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((s = i.schema).default ?? (s.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function Tr(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function Ea(t, e) {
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
  const o = (i) => {
    const a = t.target === "draft-2020-12" ? "$defs" : "definitions";
    if (t.external) {
      const u = t.external.registry.get(i[0])?.id, d = t.external.uri ?? ((p) => p);
      if (u)
        return { ref: d(u) };
      const f = i[1].defId ?? i[1].schema.id ?? `schema${t.counter++}`;
      return i[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${Tr(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const h = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: h, ref: l + Tr(h) };
  }, r = (i) => {
    if (i[1].schema.$ref)
      return;
    const a = i[1], { ref: c, defId: l } = o(i);
    a.def = { ...a.schema }, l && (a.defId = l);
    const h = a.schema;
    for (const u in h)
      delete h[u];
    h.$ref = c;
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
      r(i);
      continue;
    }
    if (t.external) {
      const l = t.external.registry.get(i[0])?.id;
      if (e !== i[0] && l) {
        r(i);
        continue;
      }
    }
    if (t.metadataRegistry.get(i[0])?.id) {
      r(i);
      continue;
    }
    if (a.cycle) {
      r(i);
      continue;
    }
    a.count > 1 && t.reused === "ref" && r(i);
  }
  t.external && (t.sharedDefsExtractedFor = t.external);
}
function za(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const s of e) {
    if (!s || typeof s != "object")
      return;
    za(s);
    const o = Object.keys(s);
    if (o.length !== 1 || o[0] !== "type")
      return;
    const r = s.type;
    for (const i of Array.isArray(r) ? r : [r]) {
      if (typeof i != "string")
        return;
      n.includes(i) || n.push(i);
    }
  }
  delete t.anyOf, t.type = n.length === 1 ? n[0] : n;
}
const Oa = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Pr = ["oneOf", "anyOf"];
function Ar(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function ho(t) {
  const e = [];
  for (const r of t) {
    if (typeof r != "object" || r.type !== "object")
      return null;
    for (const i in r)
      if (!Oa.has(i))
        return null;
    e.push(r);
  }
  const n = {}, s = /* @__PURE__ */ new Set();
  for (const r of e) {
    for (const i in r.properties) {
      if (Object.prototype.hasOwnProperty.call(n, i))
        continue;
      const a = [];
      for (const l of e) {
        const h = l.properties?.[i] ?? Ar(l);
        h != null && (a.some((u) => JSON.stringify(u) === JSON.stringify(h)) || a.push(h));
      }
      const c = a.length === 1 ? a[0] : ho(a) ?? { allOf: a };
      Wt(n, i, c);
    }
    for (const i of r.required ?? [])
      s.add(i);
  }
  const o = { type: "object", properties: n };
  if (s.size && (o.required = [...s]), e.every((r) => r.additionalProperties === !1))
    o.additionalProperties = !1;
  else {
    const r = [];
    for (const i of e) {
      const a = Ar(i);
      a && !r.some((c) => JSON.stringify(c) === JSON.stringify(a)) && r.push(a);
    }
    r.length === 1 ? o.additionalProperties = r[0] : r.length > 1 && (o.additionalProperties = { allOf: r });
  }
  return o;
}
function Zd(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const o of Oa)
    if (o in t)
      return;
  const n = e.filter((o) => Pr.some((r) => Array.isArray(o[r])));
  let s = null;
  if (!n.length)
    s = ho(e);
  else {
    const o = n[0], r = Pr.find((c) => Array.isArray(o[c]));
    if (Object.keys(o).length !== 1)
      return;
    const i = e.filter((c) => c !== o), a = o[r].map((c) => ho([...i, c]));
    if (a.some((c) => !c))
      return;
    s = { [r]: a };
  }
  s && (delete t.allOf, Rn(t, s));
}
function Ta(t, e) {
  const n = t.seen.get(e);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const s = (a) => {
    const c = t.seen.get(a);
    if (c.ref === null)
      return;
    const l = c.def ?? c.schema, h = { ...l }, u = c.ref;
    if (c.ref = null, u) {
      s(u);
      const f = t.seen.get(u), p = f.schema;
      if (p.$ref && (t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(p)) : Rn(l, p), Rn(l, h), a._zod.parent === u)
        for (const y in l)
          y === "$ref" || y === "allOf" || y in h || delete l[y];
      if (p.$ref && f.def)
        for (const y in l)
          y === "$ref" || y === "allOf" || y in f.def && JSON.stringify(l[y]) === JSON.stringify(f.def[y]) && delete l[y];
    }
    const d = a._zod.parent;
    if (d && d !== u) {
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
        za(a[1].def ?? a[1].schema);
    for (const a of t.deferred)
      a();
    if (t.intersections.length) {
      const a = /* @__PURE__ */ new Map();
      for (const c of t.seen.values())
        for (const l of [c.schema, c.def]) {
          const h = l?.allOf;
          if (!Array.isArray(h))
            continue;
          const u = a.get(h);
          u ? u.push(l) : a.set(h, [l]);
        }
      for (const c of t.intersections)
        for (const l of a.get(c) ?? [])
          Zd(l);
    }
  }
  const o = {};
  if (t.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : t.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : t.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : t.target, t.external?.uri) {
    const a = t.external.registry.get(e)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    o.$id = t.external.uri(a);
  }
  Rn(o, n.defId ? n.schema : n.def ?? n.schema);
  const r = t.metadataRegistry.get(e)?.id;
  r !== void 0 && o.id === r && delete o.id;
  const i = t.external?.defs ?? {};
  if (!t.external || t.sharedEmitDoneFor !== t.external)
    for (const a of t.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, Wt(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? o.$defs = i : o.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: ws(e, "input", t.processors),
          output: ws(e, "output", t.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function Be(t, e) {
  const n = e ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(t))
    return !1;
  n.seen.add(t);
  const s = t._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return Be(s.element, n);
  if (s.type === "set")
    return Be(s.valueType, n);
  if (s.type === "lazy")
    return Be(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return Be(s.innerType, n);
  if (s.type === "intersection")
    return Be(s.left, n) || Be(s.right, n);
  if (s.type === "record" || s.type === "map")
    return Be(s.keyType, n) || Be(s.valueType, n);
  if (s.type === "pipe")
    return t._zod.traits.has("$ZodCodec") ? !0 : Be(s.in, n) || Be(s.out, n);
  if (s.type === "object") {
    for (const o in s.shape)
      if (Be(s.shape[o], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const o of s.options)
      if (Be(o, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const o of s.items)
      if (Be(o, n))
        return !0;
    return !!(s.rest && Be(s.rest, n));
  }
  return !1;
}
const Dd = (t, e = {}) => (n) => {
  const s = _a({ ...n, processors: e });
  return Ae(t, s), Ea(s, t), Ta(s, t);
}, ws = (t, e, n = {}) => (s) => {
  const { libraryOptions: o, target: r } = s ?? {}, i = _a({ ...o ?? {}, target: r, io: e, processors: n });
  return Ae(t, i), Ea(i, t), Ta(i, t);
}, mn = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, gn = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, Rr = (t, e) => {
  mn(t, "minimum", e), gn(t, "maximum", e);
}, Pa = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, Aa = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, Ra = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, Ia = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, Ir = (t, e) => mn(t, "minimum", e.minimum), Cr = (t, e) => gn(t, "maximum", e.maximum), jr = (t) => (e, n) => {
  Ia(e, n.format);
  const [s, o] = t[n.format];
  mn(e, "minimum", s), gn(e, "maximum", o);
}, Fd = {
  greater_than: (t, e) => mn(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => gn(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => Pa(t, e.value),
  number_format: jr(ta),
  bigint_format: jr(ol),
  min_length: Ir,
  max_length: Cr,
  length_equals: (t, e) => Rr(t, e.length),
  min_size: Ir,
  max_size: Cr,
  size_equals: (t, e) => Rr(t, e.size),
  string_format: (t, e) => {
    Ia(t, e.format), e.pattern && Aa(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => Ra(t, e.mime)
};
function ut(t) {
  const e = {}, n = t._zod.def, s = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const r of s)
    Fd[r._zod.def.check]?.(e, r._zod.def);
  const o = t._zod.bag;
  o.minimum !== void 0 && mn(e, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && mn(e, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && gn(e, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && gn(e, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && Pa(e, o.multipleOf), o.format !== void 0 && (e.format ?? (e.format = o.format), o.format.includes("int") && (e.isInt = !0)), o.mime && Ra(e, o.mime);
  for (const r of o.patterns ?? [])
    Aa(e, r);
  return e;
}
const Gd = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, Wd = /* @__PURE__ */ new Map([
  [ga, rh],
  [Go, ih]
]), Ca = (t) => Wd.get(t) ?? t, Ud = (t, e, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: r, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: h } = ut(t);
  if (typeof r == "number" && (o.minLength = r), typeof i == "number" && (o.maxLength = i), a && (o.format = Gd[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), l && (o.contentEncoding = l), c && c.size > 0) {
    const u = [...c].map(Ca);
    u.length === 1 ? o.pattern = u[0].source : u.length > 1 && (o.allOf = [
      ...u.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, Hd = (t, e, n, s) => {
  const o = n, { minimum: r, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: h } = ut(t);
  o.type = h ? "integer" : "number";
  const u = typeof l == "number" && l >= (r ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), f = e.target === "draft-04" || e.target === "openapi-3.0";
  if (u ? f ? (o.minimum = l, o.exclusiveMinimum = !0) : o.exclusiveMinimum = l : typeof r == "number" && (o.minimum = r), d ? f ? (o.maximum = c, o.exclusiveMaximum = !0) : o.exclusiveMaximum = c : typeof i == "number" && (o.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const b of a)
      Number.isFinite(b) && b !== 0 ? p.add(Math.abs(b)) : Dt(t, e, o, s, `A multipleOf divisor of ${b} cannot be represented in JSON Schema`);
    const [m, ...y] = p;
    m !== void 0 && (o.multipleOf = m), y.length && (o.allOf = [...o.allOf ?? [], ...y.map((b) => ({ multipleOf: b }))]);
  }
}, Bd = (t, e, n, s) => {
  n.type = "boolean";
}, Vd = (t, e, n, s) => {
  n.not = {};
}, Jd = (t, e, n, s) => {
}, qd = (t, e, n, s) => {
  const o = t._zod.def, r = oo(o.entries);
  if (r.length === 0) {
    n.not = {};
    return;
  }
  r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), n.enum = r;
}, Yd = (t, e, n, s) => {
  const o = t._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const r = [];
  for (const i of o.values)
    if (i === void 0) {
      if (Dt(t, e, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (Dt(t, e, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      r.push(Number(i));
    } else
      r.push(i);
  if (r.length !== 0) if (r.length === 1) {
    const i = r[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), r.every((i) => typeof i == "boolean") && (n.type = "boolean"), r.every((i) => i === null) && (n.type = "null"), n.enum = r;
}, Kd = (t, e, n, s) => {
  Dt(t, e, n, s, "Custom types cannot be represented in JSON Schema");
}, Xd = (t, e, n, s) => {
  Dt(t, e, n, s, "Transforms cannot be represented in JSON Schema");
}, Qd = (t, e, n, s) => {
  const o = n, r = t._zod.def, { minimum: i, maximum: a } = ut(t);
  typeof i == "number" && (o.minItems = i), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = Ae(r.element, e, {
    ...s,
    path: [...s.path, "items"]
  });
};
function xs(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? xs(e.out) : e.type === "catch" ? xs(e.innerType) : t._zod.optin;
}
const ef = (t, e, n, s) => {
  const o = n, r = t._zod.def, i = r.shape;
  if (Object.getOwnPropertySymbols(i).length && Dt(t, e, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const l in i)
    Wt(o.properties, l, Ae(i[l], e, {
      ...s,
      path: [...s.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const h = r.shape[l];
    (e.io === "input" ? xs(h) === void 0 : h._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (o.required = c), r.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : r.catchall ? r.catchall && (o.additionalProperties = Ae(r.catchall, e, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : e.io === "output" && (o.additionalProperties = !1);
}, tf = (t, e, n, s) => {
  const o = t._zod.def, r = o.inclusive === !1, i = o.options.map((a, c) => Ae(a, e, {
    ...s,
    path: [...s.path, r ? "oneOf" : "anyOf", c]
  }));
  r ? n.oneOf = i : n.anyOf = i;
}, nf = (t, e, n, s) => {
  const o = t._zod.def, r = Ae(o.left, e, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), i = Ae(o.right, e, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(r) ? r.allOf : [r],
    ...a(i) ? i.allOf : [i]
  ];
  n.allOf = c, e.intersections.push(c);
};
function uo(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const p = t.get(e)?.def;
    if (!p)
      return e;
    const m = uo(t, p, n);
    return m === p ? e : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = e[p];
    if (!Array.isArray(m))
      continue;
    const y = m.map((b) => uo(t, b, n));
    y.some((b, k) => b !== m[k]) && (e = { ...e, [p]: y });
  }
  const s = Array.isArray(e.type) ? e.type : [e.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), r = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!o && !r?.some((p) => typeof p == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: h, format: u, id: d, ...f } = e;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", r || (f.pattern = (s.includes("number") ? Zo : ph).source)), f;
}
const fo = /* @__PURE__ */ new WeakMap();
function sf(t) {
  const e = /* @__PURE__ */ new Map();
  for (const s of t.seen.values())
    s.def && !e.has(s.schema) && e.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of fo.get(t) ?? []) {
    const o = t.seen.get(s), r = (o?.def ?? o?.schema)?.propertyNames;
    if (!r || r === !0 || n.has(r))
      continue;
    const i = uo(e, r, /* @__PURE__ */ new Set());
    i !== r && n.set(r, i);
  }
  if (n.size)
    for (const s of t.seen.values())
      for (const o of [s.schema, s.def]) {
        const r = o && n.get(o.propertyNames);
        r && (o.propertyNames = r);
      }
}
const of = (t, e, n, s) => {
  const o = n, r = t._zod.def;
  o.type = "object";
  const i = r.keyType, a = ut(i).patterns;
  if (r.mode === "loose" && a && a.size > 0) {
    const h = Ae(r.valueType, e, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const u of a)
      Wt(o.patternProperties, Ca(u).source, h);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      o.propertyNames = Ae(r.keyType, e, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let h = fo.get(e);
      h || (h = [], fo.set(e, h), e.deferred.push(() => sf(e))), h.push(t);
    }
    o.additionalProperties = Ae(r.valueType, e, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && xs(r.valueType) !== void 0;
  if (c && !r.partial && !l) {
    const h = [...c].filter((u) => typeof u == "string" || typeof u == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, rf = (t, e, n, s) => {
  const o = t._zod.def, r = Ae(o.innerType, e, s), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = o.innerType, n.nullable = !0) : n.anyOf = [r, { type: "null" }];
}, af = (t, e, n, s) => {
  const o = t._zod.def;
  Ae(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, Wo = /* @__PURE__ */ Symbol();
function ja(t, e, n, s, o) {
  let r = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (r = !0, null));
  return r ? (Dt(e, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), Wo) : JSON.parse(i);
}
const cf = (t, e, n, s) => {
  const o = t._zod.def;
  Ae(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  const i = ja(o.defaultValue, t, e, n, s);
  i !== Wo && (n.default = i);
}, lf = (t, e, n, s) => {
  const o = t._zod.def;
  Ae(o.innerType, e, s);
  const r = e.seen.get(t);
  if (r.ref = o.innerType, e.io !== "input")
    return;
  const i = ja(o.defaultValue, t, e, n, s);
  i !== Wo && (n._prefault = i);
}, hf = (t, e, n, s) => {
  const o = t._zod.def;
  Ae(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  let i;
  try {
    i = o.catchValue(void 0);
  } catch {
    Dt(t, e, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, uf = (t, e, n, s) => {
  const o = t._zod.def, r = o.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? r ? o.out : o.in : o.out;
  Ae(i, e, s);
  const a = e.seen.get(t);
  a.ref = i;
}, df = (t, e, n, s) => {
  const o = t._zod.def;
  Ae(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType, n.readOnly = !0;
}, La = (t, e, n, s) => {
  const o = t._zod.def;
  Ae(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, Lr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function Yn(t, e, n) {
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
const ff = (t, e) => {
  _l.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  Lr.has(n) || (Lr.add(n), Yn(n, "format", (s) => (o) => Ol(s, o)), Yn(n, "flatten", (s) => (o) => zl(s, o)), Yn(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, ro, 2);
  }), Yn(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, ro, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, ct = /* @__PURE__ */ P("ZodError", ff, void 0, {
  Parent: Error
}), pf = /* @__PURE__ */ Co(ct), mf = /* @__PURE__ */ jo(ct), gf = /* @__PURE__ */ Lo(ct), bf = /* @__PURE__ */ No(ct), yf = /* @__PURE__ */ Cl(ct), vf = /* @__PURE__ */ jl(ct), wf = /* @__PURE__ */ Ll(ct), xf = /* @__PURE__ */ Nl(ct), kf = /* @__PURE__ */ Zl(ct), $f = /* @__PURE__ */ Dl(ct), Mf = /* @__PURE__ */ Fl(ct), Sf = /* @__PURE__ */ Gl(ct);
function _f() {
  pt.localeError || kt(Wu());
}
function Ls() {
  pt.memoizer || kt({ memoizer: Du() });
}
const Se = /* @__PURE__ */ P("ZodType", (t, e) => (_f(), Me.init(t, e), t.def = e, t.type = e.type, t), {
  check(...t) {
    const e = this.def;
    return this.clone(ot(e, {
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
    return Ut(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(wp(t, e));
  },
  superRefine(t, e) {
    return this.check(xp(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ vn(t));
  },
  optional() {
    return Fr(this);
  },
  exactOptional() {
    return ap(this);
  },
  nullable() {
    return Gr(this);
  },
  nullish() {
    return Fr(Gr(this));
  },
  nonoptional(t) {
    return fp(this, t);
  },
  array() {
    return $e(this);
  },
  or(t) {
    return Uo([this, t]);
  },
  and(t) {
    return sp(this, t);
  },
  transform(t) {
    return Wr(this, ip(t));
  },
  default(t) {
    return hp(this, t);
  },
  prefault(t) {
    return dp(this, t);
  },
  catch(t) {
    return mp(this, t);
  },
  pipe(t) {
    return Wr(this, t);
  },
  readonly() {
    return yp(this);
  },
  describe(t) {
    const e = this.clone();
    return On.add(e, { description: t }), e;
  },
  meta(...t) {
    if (t.length === 0)
      return On.get(this);
    const e = this.clone();
    return On.add(e, t[0]), e;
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
    return sa(this, "~standard", {
      ...ua(this),
      jsonSchema: {
        input: ws(this, "input"),
        output: ws(this, "output")
      }
    });
  },
  set "~standard"(t) {
    Zt(this, "~standard", t);
  },
  parse: function t(e, n) {
    return pf(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await mf(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return gf(this, t, e);
  },
  async safeParseAsync(t, e) {
    return bf(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    Zt(this, "spa", t);
  },
  validate(t, e) {
    return Al(this, t, e);
  },
  validateAsync(t, e) {
    return Il(this, t, e);
  },
  encode: function t(e, n) {
    return yf(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return vf(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await wf(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await xf(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return kf(this, t, e);
  },
  safeDecode(t, e) {
    return $f(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return Mf(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return Sf(this, t, e);
  },
  toJSONSchema(t) {
    return Dd(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return On.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), Na = /* @__PURE__ */ P(
  "_ZodString",
  (t, e) => {
    Fo.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => Ud(t, n, s);
  },
  /* @__PURE__ */ oa({
    format: (t) => ut(t).format ?? null,
    minLength: (t) => ut(t).minimum ?? null,
    maxLength: (t) => ut(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ Md(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ Ed(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ zd(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ Od(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ vs(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ Ma(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ Sa(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ vs(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ Sd(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ _d(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ Pd());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ Td(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Ad());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ Rd());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Id());
    }
  })
), Ef = /* @__PURE__ */ P("ZodString", (t, e) => {
  Fo.init(t, e), Na.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ Vu(Af, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ Qu(If, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ pd(qf, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ ed(Cf, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ Ju(Rf, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ qu(Kn, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ Yu(Kn, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ Ku(Kn, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ Xu(Kn, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ td(jf, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ nd(Lf, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ sd(Nf, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ od(Zf, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ ud(Bf, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ dd(Vf, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ rd(Df, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ id(Ff, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ ad(Gf, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ cd(Wf, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ ld(Uf, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ hd(Hf, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ fd(Jf, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ md(zf, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ gd(Of, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ bd(Tf, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ yd(Pf, t));
  }
});
function tt(t) {
  return /* @__PURE__ */ Bu(Ef, t);
}
const _e = /* @__PURE__ */ P("ZodStringFormat", (t, e) => {
  ke.init(t, e), Na.init(t, e);
}), zf = /* @__PURE__ */ P("ZodISODateTime", (t, e) => {
  qh.init(t, e), _e.init(t, e);
}), Of = /* @__PURE__ */ P("ZodISODate", (t, e) => {
  Yh.init(t, e), _e.init(t, e);
}), Tf = /* @__PURE__ */ P("ZodISOTime", (t, e) => {
  Kh.init(t, e), _e.init(t, e);
}), Pf = /* @__PURE__ */ P("ZodISODuration", (t, e) => {
  Xh.init(t, e), _e.init(t, e);
}), Af = /* @__PURE__ */ P("ZodEmail", (t, e) => {
  Ch.init(t, e), _e.init(t, e);
}), Rf = /* @__PURE__ */ P("ZodGUID", (t, e) => {
  Rh.init(t, e), _e.init(t, e);
}), Kn = /* @__PURE__ */ P("ZodUUID", (t, e) => {
  Ih.init(t, e), _e.init(t, e);
}), If = /* @__PURE__ */ P("ZodURL", (t, e) => {
  Fh.init(t, e), _e.init(t, e);
}), Cf = /* @__PURE__ */ P("ZodEmoji", (t, e) => {
  Gh.init(t, e), _e.init(t, e);
}), jf = /* @__PURE__ */ P("ZodNanoID", (t, e) => {
  Wh.init(t, e), _e.init(t, e);
}), Lf = /* @__PURE__ */ P("ZodCUID", (t, e) => {
  Uh.init(t, e), _e.init(t, e);
}), Nf = /* @__PURE__ */ P("ZodCUID2", (t, e) => {
  Hh.init(t, e), _e.init(t, e);
}), Zf = /* @__PURE__ */ P("ZodULID", (t, e) => {
  Bh.init(t, e), _e.init(t, e);
}), Df = /* @__PURE__ */ P("ZodXID", (t, e) => {
  Vh.init(t, e), _e.init(t, e);
}), Ff = /* @__PURE__ */ P("ZodKSUID", (t, e) => {
  Jh.init(t, e), _e.init(t, e);
}), Gf = /* @__PURE__ */ P("ZodIPv4", (t, e) => {
  Qh.init(t, e), _e.init(t, e);
}), Wf = /* @__PURE__ */ P("ZodIPv6", (t, e) => {
  tu.init(t, e), _e.init(t, e);
}), Uf = /* @__PURE__ */ P("ZodCIDRv4", (t, e) => {
  nu.init(t, e), _e.init(t, e);
}), Hf = /* @__PURE__ */ P("ZodCIDRv6", (t, e) => {
  ou.init(t, e), _e.init(t, e);
}), Bf = /* @__PURE__ */ P("ZodBase64", (t, e) => {
  ru.init(t, e), _e.init(t, e);
}), Vf = /* @__PURE__ */ P("ZodBase64URL", (t, e) => {
  au.init(t, e), _e.init(t, e);
}), Jf = /* @__PURE__ */ P("ZodE164", (t, e) => {
  cu.init(t, e), _e.init(t, e);
}), qf = /* @__PURE__ */ P("ZodJWT", (t, e) => {
  hu.init(t, e), _e.init(t, e);
}), Za = /* @__PURE__ */ P(
  "ZodNumber",
  (t, e) => {
    ba.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => Hd(t, n, s, o), t.isFinite = !0;
  },
  /* @__PURE__ */ oa({
    minValue: (t) => {
      const { minimum: e, exclusiveMinimum: n } = ut(t);
      return Math.max(e ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (t) => {
      const { maximum: e, exclusiveMaximum: n } = ut(t);
      return Math.min(e ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (t) => {
      const { isInt: e, multipleOf: n } = ut(t);
      return !!e || !!n?.some(Number.isSafeInteger);
    },
    format: (t) => ut(t).format ?? null
  }, {
    gt(t, e) {
      return this.check(/* @__PURE__ */ zr(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ Hs(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ Hs(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ Er(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ Us(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ Us(t, e));
    },
    int(t) {
      return this.check(Nr(t));
    },
    safe(t) {
      return this.check(Nr(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ zr(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ Hs(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ Er(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ Us(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ Or(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ Or(t, e));
    },
    finite() {
      return this;
    }
  })
);
function Da(t) {
  return /* @__PURE__ */ vd(Za, t);
}
const Yf = /* @__PURE__ */ P("ZodNumberFormat", (t, e) => {
  uu.init(t, e), Za.init(t, e);
});
function Nr(t) {
  return /* @__PURE__ */ wd(Yf, t);
}
const Kf = /* @__PURE__ */ P("ZodBoolean", (t, e) => {
  du.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => Bd(t, n, s);
});
function Fn(t) {
  return /* @__PURE__ */ xd(Kf, t);
}
const Xf = /* @__PURE__ */ P("ZodUnknown", (t, e) => {
  fu.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => Jd();
});
function ks() {
  return /* @__PURE__ */ kd(Xf);
}
const Qf = /* @__PURE__ */ P("ZodNever", (t, e) => {
  pu.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => Vd(t, n, s);
});
function Fa(t) {
  return /* @__PURE__ */ $d(Qf, t);
}
const ep = /* @__PURE__ */ P("ZodArray", (t, e) => {
  Ls(), bu.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => Qd(t, n, s, o), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ vs(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ vs(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ Ma(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ Sa(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function $e(t, e) {
  return /* @__PURE__ */ Cd(ep, t, e);
}
const Ga = /* @__PURE__ */ P("ZodObject", (t, e) => {
  Ls(), wu.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => ef(t, n, s, o), yl(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return gt(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(ot(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(ot(this._zod.def, { catchall: ks() }));
  },
  loose() {
    return this.clone(ot(this._zod.def, { catchall: ks() }));
  },
  strict() {
    return this.clone(ot(this._zod.def, { catchall: Fa() }));
  },
  strip() {
    return this.clone(ot(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return al(this, t);
  },
  safeExtend(t) {
    return cl(this, t);
  },
  merge(t) {
    return ll(this, t);
  },
  pick(t) {
    return rl(this, t);
  },
  omit(t) {
    return il(this, t);
  },
  partial(...t) {
    return lr(Wa, this, t[0]);
  },
  exactPartial(...t) {
    return lr(Ua, this, t[0], "exactPartial");
  },
  required(...t) {
    return hl(Ha, this, t[0]);
  }
});
function Je(t, e) {
  return new Ga({
    type: "object",
    shape: t,
    catchall: Fa(),
    ...ee(e)
  });
}
function Zr(t, e) {
  return new Ga({
    type: "object",
    shape: t,
    catchall: ks(),
    ...ee(e)
  });
}
const tp = /* @__PURE__ */ P("ZodUnion", (t, e) => {
  xu.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => tf(t, n, s, o), t.options = e.options;
});
function Uo(t, e) {
  return new tp({
    type: "union",
    options: t,
    ...ee(e)
  });
}
const np = /* @__PURE__ */ P("ZodIntersection", (t, e) => {
  ku.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => nf(t, n, s, o);
});
function sp(t, e) {
  return new np({
    type: "intersection",
    left: t,
    right: e
  });
}
const Dr = /* @__PURE__ */ P("ZodRecord", (t, e) => {
  Ls(), $u.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => of(t, n, s, o), t.keyType = e.keyType, t.valueType = e.valueType;
});
function po(t, e, n) {
  return !e || !e._zod ? new Dr({
    type: "record",
    keyType: tt(),
    valueType: t,
    ...ee(e)
  }) : new Dr({
    type: "record",
    keyType: t,
    valueType: e,
    ...ee(n)
  });
}
const mo = /* @__PURE__ */ P("ZodEnum", (t, e) => {
  Mu.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (s, o, r) => qd(t, s, o), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (s, o) => {
    const r = {};
    for (const i of s)
      if (n.has(i))
        r[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new mo({
      ...e,
      checks: [],
      ...ee(o),
      entries: r
    });
  }, t.exclude = (s, o) => {
    const r = { ...e.entries };
    for (const i of s)
      if (n.has(i))
        delete r[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new mo({
      ...e,
      checks: [],
      ...ee(o),
      entries: r
    });
  };
});
function gt(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((s) => [s, s])) : t;
  return new mo({
    type: "enum",
    entries: n,
    ...ee(e)
  });
}
const op = /* @__PURE__ */ P("ZodLiteral", (t, e) => {
  Su.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => Yd(t, n, s, o), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function bn(t, e) {
  return new op({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...ee(e)
  });
}
const rp = /* @__PURE__ */ P("ZodTransform", (t, e) => {
  Ls(), _u.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => Xd(t, n, s, o), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new ra(t.constructor.name);
    n.addIssue = (r) => {
      if (typeof r == "string")
        n.issues.push(Ln(r, n.value, e));
      else {
        const i = r;
        i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = t), n.issues.push(Ln(i));
      }
    };
    const o = e.transform(n.value, n);
    return o instanceof Promise ? o.then((r) => (n.value = r, n)) : (n.value = o, n);
  };
});
function ip(t) {
  return new rp({
    type: "transform",
    transform: t
  });
}
const Wa = /* @__PURE__ */ P("ZodOptional", (t, e) => {
  wa.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => La(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Fr(t) {
  return new Wa({
    type: "optional",
    innerType: t
  });
}
const Ua = /* @__PURE__ */ P("ZodExactOptional", (t, e) => {
  Eu.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => La(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function ap(t) {
  return new Ua({
    type: "optional",
    innerType: t
  });
}
const cp = /* @__PURE__ */ P("ZodNullable", (t, e) => {
  zu.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => rf(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Gr(t) {
  return new cp({
    type: "nullable",
    innerType: t
  });
}
const lp = /* @__PURE__ */ P("ZodDefault", (t, e) => {
  Ou.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => cf(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function hp(t, e) {
  return new lp({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Qi(e);
    }
  });
}
const up = /* @__PURE__ */ P("ZodPrefault", (t, e) => {
  Tu.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => lf(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function dp(t, e) {
  return new up({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Qi(e);
    }
  });
}
const Ha = /* @__PURE__ */ P("ZodNonOptional", (t, e) => {
  Pu.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => af(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function fp(t, e) {
  return new Ha({
    type: "nonoptional",
    innerType: t,
    ...ee(e)
  });
}
const pp = /* @__PURE__ */ P("ZodCatch", (t, e) => {
  Au.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => hf(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function mp(t, e) {
  return new pp({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : wl(e)
  });
}
const gp = /* @__PURE__ */ P("ZodPipe", (t, e) => {
  Ru.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => uf(t, n, s, o), t.in = e.in, t.out = e.out;
});
function Wr(t, e) {
  return new gp({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const bp = /* @__PURE__ */ P("ZodReadonly", (t, e) => {
  Iu.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => df(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function yp(t) {
  return new bp({
    type: "readonly",
    innerType: t
  });
}
const vp = /* @__PURE__ */ P("ZodCustom", (t, e) => {
  Cu.init(t, e), Se.init(t, e), t._zod.processJSONSchema = (n, s, o) => Kd(t, n, s, o);
});
function wp(t, e = {}) {
  return /* @__PURE__ */ jd(vp, t, e);
}
function xp(t, e) {
  return /* @__PURE__ */ Ld(t, e);
}
const kp = /^[a-z][a-z0-9-]*$/, Ht = ["idle", "active", "busy", "ok", "error", "off"], Ho = ["idle", "active", "error", "off"], Ft = ["added", "changed", "removed"], $p = ["added", "changed", "removed", "none"], mt = tt().regex(kp).describe("Lowercase letters, digits and hyphens, starting with a letter"), st = tt().min(1).describe("Id of an object in this scene"), rt = (t) => tt().min(1).max(t), Mp = Je({
  file: tt().min(1).describe("Path relative to the repository root"),
  line: Da().int().min(1).optional(),
  symbol: tt().min(1).optional()
}), Sp = po(tt().min(V.dataKey.min).max(V.dataKey.max), Uo([tt().max(V.valueText.hard), Da(), Fn()])).meta({ maxProperties: V.dataEntries.hard }), _p = gt(Ft), nn = {
  note: rt(V.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: $e(Mp).max(V.refEntries.hard).optional(),
  data: Sp.optional(),
  change: _p.optional().describe("What the work did to this object")
}, Bt = rt(V.label.hard), Bo = rt(V.sublabel.hard), Ep = Je({
  status: gt(Ht).nullable().optional(),
  badge: rt(V.badge.hard).nullable().optional(),
  label: Bt.nullable().optional(),
  sublabel: Bo.nullable().optional()
}), zp = Je({
  at: st,
  text: rt(V.calloutText.hard)
}), Op = {
  say: rt(V.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: rt(V.part.hard).optional().describe("Starts a chapter with this title"),
  title: rt(V.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: $e(st).optional(),
  hide: $e(st).optional(),
  set: po(st, Ep).optional(),
  mark: po(st, gt($p)).optional(),
  camera: Uo([bn("all"), $e(st).min(1)]).optional(),
  focus: $e(st).min(1).optional(),
  pulse: $e(st).optional(),
  callout: $e(zp).max(V.calloutsPerStep.hard).optional()
}, Vo = rt(V.sceneTitle.hard), Ba = rt(V.summary.hard);
function Jo(t, e, n) {
  const s = Je({ ...Op, ...n });
  return Je({
    version: bn(1).optional(),
    id: mt.optional(),
    template: bn(t),
    title: Vo,
    summary: Ba.optional(),
    ...e,
    steps: $e(s).min(V.stepsHard.min).max(V.stepsHard.max)
  });
}
const Ur = Je({
  version: bn(1),
  title: Vo,
  scenes: $e(ks()).min(V.scenesHard.min).max(V.scenesHard.max)
}), Hr = Zr({
  version: bn(1).optional(),
  id: mt.optional(),
  template: tt(),
  title: Vo,
  summary: Ba.optional(),
  steps: $e(
    Zr({
      say: rt(V.say.hard).optional(),
      part: rt(V.part.hard).optional(),
      title: rt(V.stepTitle.hard).optional()
    })
  ).min(V.stepsHard.min).max(V.stepsHard.max)
});
function en(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function $s(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function Z(t) {
  return JSON.stringify(t);
}
function we(t) {
  return t.map(Z).join(", ");
}
function Tp(t, e) {
  if (t === e) return 0;
  const n = t.length + 1, s = e.length + 1;
  let o = new Array(s), r = new Array(s);
  for (let i = 0; i < s; i++) o[i] = i;
  for (let i = 1; i < n; i++) {
    r[0] = i;
    for (let a = 1; a < s; a++) {
      const c = t[i - 1] === e[a - 1] ? 0 : 1;
      r[a] = Math.min((o[a] ?? 0) + 1, (r[a - 1] ?? 0) + 1, (o[a - 1] ?? 0) + c);
    }
    [o, r] = [r, o];
  }
  return o[s - 1] ?? 0;
}
function Pp(t, e) {
  let n, s = 1 / 0;
  const o = t.toLowerCase();
  for (const i of e) {
    const a = Tp(o, i.toLowerCase());
    a < s && (s = a, n = i);
  }
  if (n === void 0) return;
  const r = Math.max(2, Math.ceil(t.length / 3));
  if (s <= r || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function at(t, e) {
  const n = Pp(t, e);
  return n === void 0 ? void 0 : `Did you mean ${Z(n)}?`;
}
function Bs(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${Z(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function Nn(t) {
  return typeof t != "object" || t === null ? void 0 : t._zod?.def;
}
function Tn(t) {
  let e = t;
  for (let n = 0; n < 20; n++) {
    const s = Nn(e);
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
function Br(t, e) {
  const n = Nn(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const s of n.options) {
    const o = Tn(s), r = Nn(o);
    if (r?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || r?.type === "array" && Array.isArray(e)) return o;
  }
  return t;
}
function Ap(t, e, n) {
  let s = Tn(t), o = n;
  for (const r of e) {
    s = Tn(Br(s, o));
    const i = Nn(s);
    if (!i) return;
    if (i.type === "object" && i.shape && typeof r == "string")
      s = i.shape[r];
    else if (i.type === "array" && typeof r == "number")
      s = i.element;
    else if (i.type === "record")
      s = i.valueType;
    else
      return;
    o = Va(o, [r]), s = Tn(s);
  }
  return Tn(Br(s, o));
}
function Rp(t, e, n) {
  const s = Nn(Ap(t, e, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function Va(t, e) {
  let n = t;
  for (const s of e) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function go(t) {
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
function Ip(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function Vr(t) {
  const e = [];
  for (const s of t) {
    const o = s[0];
    o && (o.code === "invalid_type" ? e.push(go(o.expected)) : o.code === "invalid_value" && e.push(o.values.map((r) => JSON.stringify(r)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function Cp(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${Z(e === "" ? "node-1" : e)}.`;
}
const jp = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function Ns(t, e, n, s, o = []) {
  for (const r of t) {
    const i = [...o, ...r.path];
    Lp(r, i, e, n, s);
  }
}
function Lp(t, e, n, s, o) {
  const r = Va(s, e), i = Ip(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = Rp(n, e, s);
      for (const c of t.keys) {
        const h = at(c, a) ?? (a.length > 0 ? `Allowed fields here: ${we(a)}.` : void 0);
        o.error([...e, c], `Unknown field ${Z(c)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      r === void 0 ? o.error(e, `Missing required field ${Z(i)}.`, `Add ${Z(i)} as ${go(t.expected)}.`) : o.error(e, `Expected ${go(t.expected)}, got ${Bs(r)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((h) => JSON.stringify(h));
      if (r === void 0) {
        o.error(e, `Missing required field ${Z(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof r == "string" ? at(r, t.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(e, `${$s(Bs(r))} is not allowed for ${Z(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? o.error(e, `${Z(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? o.error(e, `${Z(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, jp[i]) : o.error(e, `${Z(i)} must be at least ${String(t.minimum)}.`);
      return;
    }
    case "too_big": {
      if (t.origin === "string") {
        const a = typeof r == "string" ? r.length : 0;
        o.error(e, `${Z(i)} is ${String(a)} characters long; the limit is ${String(t.maximum)}.`, "Shorten the text.");
      } else if (t.origin === "array" || t.origin === "set") {
        const a = Array.isArray(r) ? r.length : 0;
        o.error(e, `${Z(i)} has ${String(a)} entries; the limit is ${String(t.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        o.error(e, `${Z(i)} must be at most ${String(t.maximum)}.`);
      return;
    }
    case "invalid_format": {
      t.format === "regex" && typeof r == "string" ? o.error(e, `${Z(r)} is not a valid id.`, Cp(r)) : o.error(e, `${Z(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && r !== void 0 && typeof r == "object") {
        Ns(a, n, s, o, e);
        return;
      }
      r === void 0 ? o.error(e, `Missing required field ${Z(i)}.`, `Use ${Vr(t.errors)}.`) : o.error(e, `${$s(Bs(r))} is not allowed for ${Z(i)}.`, `Use ${Vr(t.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(e[e.length - 1]);
      e[e.length - 2] === "data" ? o.error(e, `The key ${Z(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : o.error(e, a === "" ? "An empty key names no object." : `The key ${Z(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      o.error(e, t.message);
  }
}
function Np(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Jr(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Xn(t) {
  return [.../* @__PURE__ */ new Set([...t.drawn.keys(), ...t.named])];
}
function Ja(t, e, n, s) {
  if (typeof t != "object" || t === null || Array.isArray(t)) {
    e.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = t, r = o.template;
  if (r === void 0) {
    e.error(["template"], 'Missing required field "template".', `Use one of: ${we(Xn(s))}.`);
    return;
  }
  if (typeof r != "string") {
    e.error(["template"], '"template" must be text.', `Use one of: ${we(Xn(s))}.`);
    return;
  }
  !n && o.version === void 0 && e.error(["version"], 'Missing required field "version".', 'Add "version": 1.');
  const i = s.drawn.get(r);
  if (i) {
    const c = e.errors.length, l = i.validate(t, { sink: e, inDeck: n });
    return l && e.errors.length === c ? l : void 0;
  }
  if (s.named.includes(r)) {
    e.warn(
      ["template"],
      `The template ${Z(r)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${we([...s.drawn.keys()])}.`
    );
    const c = Hr.safeParse(t);
    if (!c.success) {
      Ns(c.error.issues, Hr, t, e);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = at(r, Xn(s));
  e.error(["template"], `Unknown template ${Z(r)}.`, `${a ? `${a} ` : ""}Templates: ${we(Xn(s))}.`);
}
function Zp(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function Dp(t, e, n) {
  const s = Ur.safeParse(t);
  if (!s.success && (Ns(s.error.issues, Ur, t, e), !Array.isArray(t.scenes)))
    return;
  const o = Array.isArray(t.scenes) ? t.scenes : [];
  o.length > V.scenesRecommended && e.warn(["scenes"], `The deck has ${String(o.length)} scenes; up to ${String(V.scenesRecommended)} reads best.`);
  const r = /* @__PURE__ */ new Map(), i = [];
  if (o.forEach((a, c) => {
    const l = e.child(["scenes", c]);
    if (typeof a == "object" && a !== null && !Array.isArray(a)) {
      const u = a.id;
      if (u === void 0)
        l.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof u == "string") {
        const d = r.get(u);
        d !== void 0 ? l.error(["id"], `The scene id ${Z(u)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : r.set(u, c);
      }
    }
    const h = Ja(a, l, !0, n);
    h && i.push(Zp(h));
  }), !(e.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: i };
}
function Fp(t, e) {
  const n = new Oo();
  let s;
  try {
    Np(t) ? s = Dp(t, n, e) : s = Ja(t, n, !1, e);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class Gp {
  constructor(e, n) {
    this.value = e, this.isDeck = Jr(e);
    const s = Jr(e) ? e.scenes : [e];
    this.title = e.title;
    let o = 0;
    s.forEach((r, i) => {
      const a = n(r), c = { index: i, scene: r, engine: a, first: o };
      this.scenes.push(c);
      for (let l = 0; l < a.stepCount; l++) this.flat.push({ index: o + l, scene: c, step: l });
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
    const o = { motion: s, kinds: this.at(e).scene.engine.kinds };
    return n && (o.retiming = n), Ji(this.seeds(e), o);
  }
  stepInfo(e, n) {
    const s = this.at(e), o = s.scene.scene.steps;
    let r = null;
    for (let c = s.step; c >= 0; c--) {
      const l = o[c]?.part;
      if (l !== void 0) {
        r = l;
        break;
      }
    }
    const i = o[s.step], a = this.timeline(e, n);
    return {
      index: e,
      sceneId: s.scene.scene.id ?? null,
      sceneTitle: s.scene.scene.title,
      step: s.step,
      part: r,
      chapterStart: i?.part !== void 0,
      title: i?.title ?? null,
      say: i?.say ?? null,
      actions: a.actions,
      minMs: a.runEnd
    };
  }
}
function Wp(t, e) {
  const n = t.width > Ue.width, s = t.height > Ue.height;
  if (!n && !s) return;
  const o = Math.ceil(t.width), r = Math.ceil(t.height), i = [n ? `${String(o)} label sizes wide (the budget is ${String(Ue.width)})` : "", s ? `${String(r)} label sizes high (the budget is ${String(Ue.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", s ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(Ue.text)} px in a picture of ${Ue.picture}.`, a);
}
function qo(t) {
  return {
    name: t.name,
    summary: t.summary,
    example: t.example,
    schema: t.schema,
    css: t.css ?? "",
    validate(e, n) {
      const s = t.schema.safeParse(e);
      if (!s.success) {
        Ns(s.error.issues, t.schema, e, n.sink);
        return;
      }
      const o = t.normalise(s.data), r = n.sink.errors.length;
      if (t.check(s.data, o, n), n.sink.errors.length > r) return;
      const i = t.size?.(o) ?? null;
      return i && Wp(i, n.sink), o;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function je(t, e, n, s, o) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && t.warn(e, `${o} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function Kt(t, e, n) {
  if (je(t, [...e, "label"], n.label, V.label, "The label"), je(t, [...e, "sublabel"], n.sublabel, V.sublabel, "The sublabel"), je(t, [...e, "note"], n.note, V.note, "The note"), n.ref && n.ref.length > V.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(V.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > V.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(V.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > V.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(s.length)} entries; up to ${String(V.dataEntries.recommended)} reads best.`);
    for (const [o, r] of s) {
      const i = String(r);
      i.length > V.valueText.hard ? t.error([...e, "data", o], `The value of ${Z(o)} is ${String(i.length)} characters long as text; the limit is ${String(V.valueText.hard)}.`, "Shorten the value.") : i.length > V.valueText.recommended && t.warn([...e, "data", o], `The value of ${Z(o)} is ${String(i.length)} characters long; up to ${String(V.valueText.recommended)} reads best.`);
    }
  }
}
function Up(t, e, n) {
  je(t, [...e, "say"], n.say, V.say, '"say"'), je(t, [...e, "part"], n.part, V.part, '"part"'), je(t, [...e, "title"], n.title, V.stepTitle, "The title");
  for (const [o, r] of Object.entries(n.set ?? {}))
    je(t, [...e, "set", o, "badge"], r.badge, V.badge, "The badge"), je(t, [...e, "set", o, "label"], r.label, V.label, "The label"), je(t, [...e, "set", o, "sublabel"], r.sublabel, V.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > V.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(s.length)} callouts in one step; up to ${String(V.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, r) => je(t, [...e, "callout", r, "text"], o.text, V.calloutText, "The callout text"));
}
function Yo(t, e, n) {
  const s = n ? V.stepsInDeckRecommended : V.stepsRecommended;
  (e < s.min || e > s.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function Hp(t) {
  const e = [];
  let n = t[0], s = n;
  const o = () => {
    n === void 0 || s === void 0 || e.push(n === s ? `steps[${String(n)}]` : `steps[${String(n)}] to steps[${String(s)}]`);
  };
  for (let r = 1; r < t.length; r++) {
    const i = t[r];
    i === void 0 || s === void 0 || (i === s + 1 || (o(), n = i), s = i);
  }
  return o(), e.length <= 1 ? e[0] ?? "" : `${e.slice(0, -1).join(", ")} and ${e[e.length - 1] ?? ""}`;
}
function Ct(t, e, n, s, o, r = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? t.error(e, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, r) : n > s.recommended && t.warn(e, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`);
}
function Bp(t, e) {
  return `${t}->${e}`;
}
function Vp(t, e, n, s = "edge", o = "edges") {
  const r = /* @__PURE__ */ new Map();
  n.forEach((i, a) => {
    const c = `${i.from}\0${i.to}`;
    r.set(c, [...r.get(c) ?? [], a]);
  });
  for (const i of r.values())
    if (!(i.length < 2))
      for (const a of i) {
        const c = n[a];
        !c || c.id !== void 0 || t.error(
          [...e, o, a, "id"],
          `Several ${s}s go from ${Z(c.from)} to ${Z(c.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${Z(`${c.from}-${c.to}-${String(i.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function Jp(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function qp(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, s] of t) e.set(n, { ...s });
  return e;
}
function Yp(t, e, n) {
  for (const s of e ?? []) {
    const o = t.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = t.get(s);
    o && (o.hidden = !0);
  }
}
function Kp(t, e) {
  if (e)
    for (const [n, s] of Object.entries(e)) {
      const o = t.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function qr(t, e) {
  const n = [], s = /* @__PURE__ */ new Set([t]), o = [...e.containers(t)];
  for (; o.length > 0; ) {
    const r = o.shift();
    s.has(r) || (s.add(r), n.push(r), o.push(...e.containers(r)));
  }
  return n;
}
function Xp(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) s.set(c, "normal");
    return s;
  }
  const o = new Set(t), r = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (o.has(c) || qr(c, e).some((l) => o.has(l))) && r.add(c);
  const i = new Set(r);
  for (const c of o) {
    const l = e.ends(c);
    l && (i.add(l[0]), i.add(l[1]));
  }
  for (const c of e.ids()) {
    const l = e.ends(c);
    l && r.has(l[0]) && r.has(l[1]) && i.add(c);
  }
  const a = /* @__PURE__ */ new Set();
  for (const c of i)
    if (n.has(c))
      for (const l of qr(c, e)) a.add(l);
  for (const c of e.ids()) s.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return s;
}
const Qp = ["status", "badge", "label", "sublabel"];
class Yr {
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
function Kr(t, e, n, s = (o) => t.containers(o)) {
  const o = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Set(), i = (c) => {
    const l = o.get(c);
    if (l !== void 0) return l;
    const h = t.get(c), u = e.get(c);
    if (!h || !u || r.has(c)) return !1;
    r.add(c);
    let d = !u.hidden;
    d && n && (d = n(c));
    for (const f of s(c)) {
      if (!d) break;
      t.get(f) && (d = i(f));
    }
    return d && h.ends && (d = i(h.ends[0]) && i(h.ends[1])), r.delete(c), o.set(c, d), d;
  }, a = /* @__PURE__ */ new Set();
  for (const c of t.ids()) i(c) && a.add(c);
  return a;
}
function em(t, e, n) {
  const s = e.containers;
  if (!s) return new Yr(t, (r) => t.containers(r), !1);
  const o = /* @__PURE__ */ new Map();
  return new Yr(
    t,
    (r) => {
      let i = o.get(r);
      return i || (i = s(r, n) ?? t.containers(r), o.set(r, i)), i;
    },
    !0
  );
}
function tm(t, e, n) {
  const s = n.region?.(t, e) ?? null;
  return s || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function Xr(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function nm(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function sm(t, e, n) {
  const s = t, o = (d, f, p, m, y, b, k) => {
    const S = n.gate ? (C) => n.gate(C, m) : null, v = em(s, n, m), w = (C) => v.containers(C), $ = Kr(t, f, S, w), E = S ? Kr(t, f, null, w) : $, _ = n.drawn, R = _ ? new Set([...$].filter((C) => _(C, m, $))) : $, z = b?.focus ? [...b.focus] : null;
    return {
      index: d,
      objects: f,
      visible: $,
      placed: E,
      drawn: R,
      graph: v,
      set: p,
      camera: y,
      region: tm(y, m, n),
      focus: z,
      emphasis: Xp(z, v, $),
      title: b?.title ?? null,
      pulse: [...new Set(b?.pulse ?? [])],
      callouts: (b?.callout ?? []).map((C) => ({ at: C.at, text: C.text })),
      lasting: m,
      moment: n.moment(b, { index: d, lasting: m, visible: $, drawn: R, objects: f, previous: k })
    };
  }, r = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) r.set(d.id, Jp(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, f] of r) i.set(d, Xr(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", h = r;
  const u = [o(-1, r, a, c, l, null, null)];
  return e.forEach((d, f) => {
    h = qp(h);
    for (const [m, y] of h) {
      const b = i.get(m);
      b && nm(y, b);
    }
    const p = c;
    c = n.lasting(p, d, h, f), i = /* @__PURE__ */ new Map();
    for (const [m, y] of h) i.set(m, Xr(y));
    if (Yp(h, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, y]) => [m, { ...y }]));
      for (const [m, y] of Object.entries(d.set)) {
        if (!t.get(m)) continue;
        let k = a.get(m) ?? {};
        for (const S of Qp) {
          const v = y[S];
          v !== void 0 && (v === null ? k = Object.fromEntries(Object.entries(k).filter(([w]) => w !== S)) : k[S] = v);
        }
        Object.keys(k).length > 0 ? a.set(m, k) : a.delete(m);
      }
    }
    for (const [m, y] of h) {
      const b = a.get(m);
      b && (b.status !== void 0 && (y.status = b.status), b.badge !== void 0 && (y.badge = b.badge), b.label !== void 0 && (y.label = b.label), b.sublabel !== void 0 && (y.sublabel = b.sublabel));
    }
    Kp(h, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), u.push(o(f, h, a, c, l, d, u[u.length - 1] ?? null));
  }), u;
}
function Qn(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * n * t + 3 * s * n * n * e + n * n * n;
}
function om(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * t + 6 * s * n * (e - t) + 3 * n * n * (1 - e);
}
function rm(t, e, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let r = o;
    for (let i = 0; i < 8; i++) {
      const a = Qn(t, n, r) - o;
      if (Math.abs(a) < 1e-7) break;
      const c = om(t, n, r);
      if (Math.abs(c) < 1e-6) break;
      r -= a / c;
    }
    if (!(r >= 0 && r <= 1) || Math.abs(Qn(t, n, r) - o) > 1e-5) {
      let i = 0, a = 1;
      r = o;
      for (let c = 0; c < 40; c++) {
        const l = Qn(t, n, r);
        if (Math.abs(l - o) < 1e-7) break;
        l < o ? i = r : a = r, r = (i + a) / 2;
      }
    }
    return Qn(e, s, r);
  };
}
const Xt = rm(0.42, 0, 0.58, 1);
function im(t, e) {
  return t.length === e.length && t.every((n, s) => n === e[s]);
}
function qa(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const o = t.prev.graph.containers(e), r = t.cur.graph.containers(e);
  if (!im(o, r)) return { kind: "template" };
  for (const i of r)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return qa(t, i, n + 1);
  return { kind: "own", id: e };
}
function Ko(t, e, n = 0) {
  if (t.prev.visible.has(e) === t.cur.visible.has(e)) return { kind: "template" };
  const s = t.drawn;
  if (s && (!s(e, t.prev.lasting, t.prev.visible) || !s(e, t.cur.lasting, t.cur.visible))) return { kind: "template" };
  const o = t.index.get(e)?.ends;
  if (o && n < 8) {
    for (const r of o)
      if (t.prev.visible.has(r) !== t.cur.visible.has(r) && !(!t.prev.drawn.has(r) && !t.cur.drawn.has(r)) && Ko(t, r, n + 1).kind === "template")
        return { kind: "template" };
  }
  return qa(t, e, 0);
}
function am(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Vs(t) {
  return [...new Set(t ?? [])];
}
function cm(t, e) {
  for (const [n, s] of e.emphasis)
    if (s === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function lm(t, e) {
  const { index: n, prev: s, cur: o } = t, r = [], i = (l) => n.order(l), a = { at: "t0", duration: ve.main }, c = { at: "t0", duration: ve.short };
  for (const l of n.objects.values()) {
    if (s.drawn.has(l.id) === o.drawn.has(l.id)) continue;
    const h = Ko(t, l.id);
    if (h.kind !== "own" || h.id !== l.id) continue;
    const u = o.drawn.has(l.id), d = u ? "appear" : "disappear";
    r.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: am(u ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, h) => r.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: h, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, h) => r.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: h, sceneOrder: i(l), timing: a, waitFor: l })), cm(s, o) && r.push({ id: "focus", kind: "focus", targets: Vs(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Vs(e.pulse).forEach((l, h) => r.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: h, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, h) => r.push({ id: `callout:${String(h)}`, kind: "callout", targets: [l.at], stepOrder: h, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && r.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !Gc(s.region, o.region)) {
    const l = o.region, h = l.kind === "ids" ? Vs(l.ids) : l.kind === "open" ? [l.id] : [];
    r.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return r;
}
function ls(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function hm(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: Ce((e - t) / ve.reduced), still: !0 };
  const s = e - t, o = s % ve.loop / ve.loop, r = s < ve.loop ? Ce(s / ve.short) : 1;
  return { phase: o, opacity: r, still: !1 };
}
function um(t) {
  const { index: e, prev: n, cur: s, timeline: o, motion: r } = t, i = Math.max(0, t.t), a = (u) => Ke(o.byId.get(u), i), c = jn(i, r), l = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const u of e.objects.values()) {
    const d = u.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), y = s.drawn.has(d);
    let b = y ? 1 : 0, k = null;
    if (m !== y) {
      k = y ? "appear" : "disappear";
      const E = Ko(t, d), _ = E.kind === "template" ? t.carried(d, y) : a(`${y ? "appear" : "disappear"}:${E.id}`);
      b = y ? _ : 1 - _;
    }
    const S = (E, _) => {
      const R = o.byId.get(E === "mark" ? `mark:${d}` : `set:${d}`), z = E === "mark" || n.set.get(d)?.[E] !== s.set.get(d)?.[E];
      if (R && (z || !_)) return Ke(R, i);
      if (!_) return 1;
      const C = t.carries?.(d, E);
      return C ? Ke(o.byId.get(C), i) : R ? Ke(R, i) : 1;
    }, v = [];
    n.pulse.includes(d) && c > 0 && v.push({ phase: 0.35, opacity: c, still: !0 });
    const w = o.byId.get(`pulse:${d}`);
    if (w) {
      const E = hm(w.start, i, r);
      E && v.push(E);
    }
    const $ = !m && y ? ls(s, d) : Ve(ls(n, d), ls(s, d), l);
    h.set(d, {
      id: d,
      visible: b,
      entering: b > 0 && b < 1 ? k : null,
      dim: $,
      status: ht(f.status, p.status, S("status", f.status !== p.status)),
      badge: ht(f.badge, p.badge, S("badge", f.badge !== p.badge)),
      label: ht(f.label, p.label, S("label", f.label !== p.label)),
      sublabel: ht(f.sublabel, p.sublabel, S("sublabel", f.sublabel !== p.sublabel)),
      mark: ht(f.mark, p.mark, S("mark", f.mark !== p.mark)),
      pulses: v
    });
  }
  return h;
}
function dm(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of t.index.objects.values()) {
    const r = e.objects.get(o.id);
    r && s.set(o.id, {
      id: o.id,
      visible: e.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: ls(e, o.id),
      status: ht(r.status, r.status, 1),
      badge: ht(r.badge, r.badge, 1),
      label: ht(r.label, r.label, 1),
      sublabel: ht(r.sublabel, r.sublabel, 1),
      mark: ht(r.mark, r.mark, 1),
      pulses: e.pulse.includes(o.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function fm(t, e, n, s, o) {
  const r = (d) => Ke(n.byId.get(d), s), i = jn(s, o), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = r("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, f) => c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: Ke(p, s) });
  });
  const l = n.byId.get("camera"), h = Ke(l, s), u = o === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? h : 1 } : { from: t.region, to: e.region, p: l ? Xt(h) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: u, sceneFade: 1 };
}
function pm(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, s) => ({ key: `callout:${String(t.index)}:${String(s)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Xo(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % ve.loop / ve.loop;
}
function mm(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === Ht.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const gm = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class bm {
  constructor(e, n, s, o = {}) {
    this.index = e, this.states = n, this.sink = s, this.hooks = o;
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
    const s = this.index.get(e), o = n.objects.get(e);
    if (!s || !o) return "it does not exist";
    if (o.hidden) return "it is hidden";
    if (n.visible.has(e) && !n.drawn.has(e)) return this.hooks.drawnReason?.(e, n) ?? "it is not drawn at this step";
    const r = this.hooks.gateReason?.(e, n);
    if (r !== void 0) return r;
    for (const i of n.graph.containers(e)) {
      const a = this.index.get(i);
      if (a && !n.visible.has(i)) return `its ${a.type} ${Z(i)} is ${n.objects.get(i)?.hidden ? "hidden" : "not visible"}`;
    }
    if (s.ends) {
      const i = s.ends.find((a) => !n.visible.has(a));
      if (i !== void 0) return `its end ${Z(i)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(e) {
    const n = this.drawnSteps(e);
    if (n.length > 0) return `It is visible at ${Hp(n)}.`;
    const s = this.states.every((r) => r.objects.get(e)?.hidden !== !1), o = this.hooks.gateHint?.(e);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${$s(o)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = gm.exec(e);
    if (!n) return;
    const [, s, o] = n;
    if (!this.index.get(s) || !this.index.get(o)) return;
    const r = this.index.linesAt(s).filter((h) => {
      const u = this.index.ends(h);
      return u !== void 0 && (u[0] === s && u[1] === o || u[0] === o && u[1] === s);
    }), i = [...this.index.types.values()].filter((h) => h.line), a = (h) => (h === void 0 ? i[0]?.noun : this.index.typeOf(h)?.noun) ?? "line";
    if (r.length === 0) return `No ${a(void 0)} joins ${Z(s)} and ${Z(o)}.`;
    const c = r.map((h) => {
      const u = this.index.ends(h);
      return `${Z(h)} (from ${Z(u?.[0] ?? "")} to ${Z(u?.[1] ?? "")})`;
    }), l = a(r[0]);
    return `${r.length === 1 ? `The ${l}` : `The ${l}s`} between ${Z(s)} and ${Z(o)}: ${c.join(", ")}. Use ${r.length === 1 ? "its" : "one of their"} id${r.length === 1 ? "" : "s"}.`;
  }
  exists(e, n, s, o) {
    const r = this.index.get(n);
    if (!r) {
      this.sink.error(e, `No object with id ${Z(n)}.`, this.lineHint(n) ?? at(n, o ?? this.index.ids()));
      return;
    }
    const i = this.hooks.nameable?.(n, s);
    if (i !== void 0) {
      const a = typeof i == "string" ? i : i.message, c = typeof i == "string" ? void 0 : i.hint;
      this.sink.error(e, a, c ?? `Remove ${Z(n)} from ${Z(s)}.`);
      return;
    }
    return r;
  }
  visible(e, n, s, o) {
    const r = this.exists(e, n, o);
    if (r) {
      if (!s.drawn.has(n)) {
        this.sink.error(e, `${Z(n)} is not visible at this step, so ${o === "callout" ? "a callout" : Z(o)} cannot name it: ${this.reason(n, s)}.`, this.visibilityHint(n));
        return;
      }
      return r;
    }
  }
  blockedBy(e, n) {
    for (const s of n.graph.containers(e.id)) {
      const o = this.index.get(s);
      if (o && !n.placed.has(s)) return `its ${o.type} ${Z(s)} is hidden`;
    }
    for (const s of e.ends ?? [])
      if (this.index.get(s) && !n.placed.has(s)) return `its end ${Z(s)} is hidden`;
  }
  checkCommon(e, n) {
    const s = this.states[e], o = this.states[e + 1];
    if (!s || !o) return;
    const r = ["steps", e];
    Up(this.sink, r, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, h) => {
        const u = [...r, c, h], d = this.exists(u, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(u, `${Z(l)} is ${en(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (c === "show") {
          s.objects.get(l)?.hidden === !1 && this.sink.warn(u, `${Z(l)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, o);
          p && this.sink.error(u, `${Z(l)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else i.has(l) && this.sink.error(u, `${Z(l)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [c, l] of Object.entries(n.set ?? {})) {
      const h = [...r, "set", c], u = this.exists(h, c, "set"), d = u ? this.index.types.get(u.type) : void 0;
      if (!u || !d) continue;
      const f = $s(en(u.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...h, m], `${f} has no ${Z(m)} to set.`, `${f} accepts: ${mm(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${Z(p)}.`, `${f} accepts the statuses ${we(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...r, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...r, "camera", l], c, o, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...r, "focus", l], c, o, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...r, "pulse", l], c, o, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...r, "callout", l, "at"], c.at, o, "callout"));
  }
}
class wn {
  constructor(e, n, s) {
    this.index = e, this.steps = n, this.hooks = s, this.states = sm(e, n, s), this.kinds = To(s.kinds ?? []);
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
    return [...lm(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(e, n, s, o, r) {
    const i = this.context(e), a = this.hooks.carries;
    return um({ ...i, timeline: s, t: n, motion: o, carried: r, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, s, o) {
    return fm(this.state(e - 1), this.state(e), s, n, o);
  }
  settled(e, n, s, o = !0) {
    const r = o ? jn(n, s) : 0, i = this.state(e);
    return { objects: dm({ index: this.index }, i, r), common: pm(i, r) };
  }
  refs(e) {
    return new bm(this.index, this.states, e, this.hooks);
  }
}
class Qo {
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
const ym = [
  { name: "node", line: !1, hideable: !0, patch: { status: Ht, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: Ho, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], vm = "";
function Jt(t) {
  return t ?? vm;
}
class er {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Js(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new Qo(ym);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(e, n, s, o) {
    const r = { owner: n, direction: e.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(Jt(n), r);
    const i = n === null ? [] : [n], a = { level: n, levelDepth: s, group: null, kind: null, style: null, hasInside: !1, sublabel: null, ends: null };
    e.nodes.forEach((c, l) => {
      const h = [...o, "nodes", l];
      this.index.add({
        ...a,
        id: c.id,
        type: "node",
        order: this.order++,
        path: h,
        containers: c.group !== void 0 ? [c.group, ...i] : [...i],
        group: c.group ?? null,
        kind: c.kind,
        hasInside: c.inside !== void 0,
        label: c.label,
        sublabel: c.sublabel ?? null,
        hidden: c.hidden ?? !1,
        change: c.change ?? null,
        node: c
      }), r.nodes.includes(c.id) || r.nodes.push(c.id), c.inside && this.addLevel(c.inside, c.id, s + 1, [...h, "inside"]);
    }), e.edges.forEach((c, l) => {
      this.index.add({
        ...a,
        id: c.id,
        type: "edge",
        order: this.order++,
        path: [...o, "edges", l],
        containers: [...i],
        ends: [c.from, c.to],
        style: c.style,
        label: c.label ?? null,
        hidden: c.hidden ?? !1,
        change: c.change ?? null,
        edge: c
      }), r.edges.includes(c.id) || r.edges.push(c.id);
    }), e.groups.forEach((c, l) => {
      this.index.add({
        ...a,
        id: c.id,
        type: "group",
        order: this.order++,
        path: [...o, "groups", l],
        containers: [...i],
        label: c.label,
        hidden: c.hidden ?? !1,
        change: c.change ?? null,
        groupDef: c
      }), r.groups.includes(c.id) || r.groups.push(c.id);
    });
  }
  get objects() {
    return this.index.objects;
  }
  get(e) {
    return this.index.get(e);
  }
  level(e) {
    return this.levels.get(Jt(e));
  }
  ancestors(e) {
    const n = [];
    let s = this.index.get(e)?.level ?? null, o = 0;
    for (; s !== null && o++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(e, n) {
    return [...this.edgesByPair.get(Js(e, n)) ?? [], ...this.edgesByPair.get(Js(n, e)) ?? []].sort((s, o) => this.index.order(s) - this.index.order(o));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function Js(t, e) {
  return `${t}\0${e}`;
}
function Et(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function In(t, e, n) {
  const s = Et(n);
  if (s === null) return !1;
  const o = t.get(e);
  return o?.type === "edge" && o.level === (t.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function wm(t, e, n) {
  const s = Et(n);
  return s === null || e === s || t.get(e)?.level === s ? !0 : In(t, e, n);
}
function xm(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function km(t, e, n) {
  const s = [];
  for (let o = 0; o + 1 < e.length; o++) {
    const r = e[o] ?? "", i = e[o + 1] ?? "", a = t.edgesJoining(r, i).filter((h) => n.has(h)), l = a.find((h) => t.get(h)?.ends?.[0] === r) ?? a[0] ?? null;
    s.push({ from: r, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === r });
  }
  return s;
}
function Qr(t, e) {
  const n = xm(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function Ya(t) {
  return {
    initial: () => Qr(t, null),
    lasting: (e, n) => n.open === void 0 ? e : Qr(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: km(t, s.path, n.drawn),
        label: s.label ?? null,
        tone: s.tone,
        withPrevious: s.with === "previous" && o > 0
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
      if (s !== null && n.visible.has(s) && !n.lasting.openNodes.has(s)) return `it is inside ${Z(s)}, which is not open`;
    },
    gateHint: (e) => {
      const n = t.ancestors(e), s = n[n.length - 1];
      return s === void 0 ? void 0 : `open ${Z(s)} with "open"`;
    },
    drawn: (e, n) => wm(t, e, n),
    drawnReason: (e, n) => {
      const s = n.lasting.openPath[n.lasting.openPath.length - 1];
      return s === void 0 ? void 0 : `while ${Z(s)} is open, only its inside and its own edges are drawn`;
    },
    seeds: (e) => {
      const { prev: n, cur: s } = e, o = [];
      if (n.lasting.open !== s.lasting.open) {
        const r = n.lasting.openPath.filter((a) => !s.lasting.openNodes.has(a)).reverse(), i = s.lasting.openPath.filter((a) => !n.lasting.openNodes.has(a));
        o.push({ id: "open", kind: "open", targets: [...r, ...i], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
      }
      for (const r of s.moment.packets)
        o.push({
          id: `packet:${String(r.index)}`,
          kind: "packet",
          targets: [...new Set(r.path)],
          stepOrder: r.index,
          sceneOrder: 0,
          timing: { at: "packet", duration: ve.packetPerEdge * Math.max(1, r.path.length - 1), withPrevious: r.withPrevious, arrives: r.path[r.path.length - 1] ?? null }
        });
      return o;
    }
  };
}
function St(t) {
  return t === null ? "at the top level" : `inside ${Z(t)}`;
}
function $m(t) {
  const e = [], n = (s, o, r, i) => {
    e.push({ level: s, owner: o, depth: r, path: i }), s.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, r + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function Ka(t, e, n) {
  Vp(n, e, t.edges ?? []), t.nodes.forEach((s, o) => {
    s.inside && Ka(s.inside, [...e, "nodes", o, "inside"], n);
  });
}
function Mm(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${Z(o.id)} is already used at ${Dn(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of $m(e)) {
    const r = o.level.nodes.map((a) => a.id), i = o.level.groups.map((a) => a.id);
    o.depth > V.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(V.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > V.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), Ct(n, [...o.path, "nodes"], o.level.nodes.length, V.nodesPerLevel, "nodes on one level"), Ct(n, [...o.path, "edges"], o.level.edges.length, V.edgesPerLevel, "edges on one level"), Ct(n, [...o.path, "groups"], o.level.groups.length, V.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, c) => {
      const l = [...o.path, "nodes", c];
      if (Kt(n, l, a), a.group !== void 0) {
        const h = t.get(a.group);
        !h || h.type !== "group" ? n.error([...l, "group"], `No group with id ${Z(a.group)} ${St(o.owner)}.`, at(a.group, i) ?? (i.length > 0 ? `Groups here: ${we(i)}.` : `Add the group to "groups" ${St(o.owner)}.`)) : h.level !== o.owner && n.error([...l, "group"], `The group ${Z(a.group)} is ${St(h.level)}, but this node is ${St(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, c) => {
      const l = [...o.path, "edges", c];
      Kt(n, l, a);
      for (const h of ["from", "to"]) {
        const u = a[h], d = t.get(u);
        d ? d.type !== "node" ? n.error([...l, h], `${Z(u)} is ${en(d.type)}, not a node.`, "Edges join nodes.") : d.level !== o.owner && n.error([...l, h], `The node ${Z(u)} is ${St(d.level)}, but this edge is ${St(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, h], `No node with id ${Z(u)}.`, at(u, r) ?? `Nodes ${St(o.owner)}: ${we(r)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, c) => Kt(n, [...o.path, "groups", c], a));
  }
  const s = t.nodeCount();
  Ct(n, ["nodes"], s, V.nodesPerScene, "nodes in the scene, all levels together");
}
class Sm {
  constructor(e, n) {
    this.model = e, this.refs = n;
  }
  model;
  refs;
  check(e) {
    const n = this.model.scene.steps[e], s = this.refs.states[e + 1];
    if (!n || !s) return;
    const o = ["steps", e];
    if (this.refs.checkCommon(e, n), n.open !== void 0 && n.open !== null) {
      const i = [...this.model.objects.values()].filter((c) => c.hasInside).map((c) => c.id), a = this.refs.exists([...o, "open"], n.open, "open", i);
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${Z(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${we(i)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...o, "open"], `${Z(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const r = n.send ?? [];
    r.length > V.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(r.length)} packets in one step; up to ${String(V.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), r.forEach((i, a) => this.checkPacket([...o, "send", a], i, a, s));
  }
  checkPacket(e, n, s, o) {
    const r = this.refs.sink;
    je(r, [...e, "label"], n.label, V.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && r.error([...e, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((h, u) => {
      const d = [...e, "path", u], f = this.model.get(h);
      if (!f) {
        r.error(d, `No node with id ${Z(h)}.`, at(h, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        r.error(d, `${Z(h)} is ${en(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        r.error(d, `${Z(h)} is ${St(f.level)}, but the packet starts ${St(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
        return;
      }
      if (u > 0 && n.path[u - 1] === h) {
        r.error(d, `The path visits ${Z(h)} twice in a row.`, "Remove the repeated id."), l = !1;
        return;
      }
      o.drawn.has(h) || (r.error(d, `${Z(h)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(h, o)}.`, this.refs.visibilityHint(h)), l = !1);
    }), !!l)
      for (let h = 0; h + 1 < n.path.length; h++) {
        const u = n.path[h] ?? "", d = n.path[h + 1] ?? "", f = this.model.edgesJoining(u, d);
        f.some((p) => o.drawn.has(p)) || (f.length > 0 ? r.error([...e, "path", h + 1], `The edge between ${Z(u)} and ${Z(d)} is not visible at this step.`, `Show ${Z(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : r.error([...e, "path", h + 1], `No edge joins ${Z(u)} and ${Z(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function _m(t, e, n) {
  const s = n.sink;
  Ka(t, [], s);
  const o = new er(e);
  Mm(o, e, s), je(s, ["title"], e.title, V.sceneTitle, "The title"), je(s, ["summary"], e.summary, V.summary, "The summary"), Yo(s, e.steps.length, n.inDeck);
  const r = new wn(o.index, e.steps, Ya(o)), i = new Sm(o, r.refs(s));
  return e.steps.forEach((a, c) => i.check(c)), { model: o, states: r.states };
}
function ei(t, e, n) {
  return In(t, e, n) ? Et(n) : null;
}
function Xa(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  if (Et(e) === null && Et(n) === null) return r;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = ei(t, i.id, e), c = ei(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (u, d) => {
      u === null ? l.line += d : l.stubs.set(u, (l.stubs.get(u) ?? 0) + d);
    };
    a === c ? h(c, 1) : (h(a, s), h(c, o)), r.set(i.id, l);
  }
  return r;
}
function Em(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = o.byId.get("open"), h = l ? Ke(l, i) : 1, u = e.objectFrames(n, i, o, r, (S, v) => r === "reduced" ? h : Ce(v ? 2 * h - 1 : 2 * h)), d = /* @__PURE__ */ new Map();
  for (const S of t.objects.values()) {
    if (!S.hasInside) continue;
    const v = a.lasting.openNodes.has(S.id), w = c.lasting.openNodes.has(S.id);
    let $ = w ? 1 : 0;
    l && v !== w && (r === "reduced" ? $ = w ? h : 1 - h : $ = w ? Xt(Ce(2 * h)) : 1 - Xt(Ce(2 * h - 1))), d.set(S.id, $);
  }
  const f = l ? r === "reduced" ? 1 - h : 1 - Ce(2 * h) : 0, p = l ? r === "reduced" ? h : Ce(2 * h - 1) : 1, m = Xa(t, a.lasting, c.lasting, f, p), y = /* @__PURE__ */ new Map(), b = [];
  for (const S of c.moment.packets) {
    const v = o.byId.get(`packet:${String(S.index)}`);
    if (!v) continue;
    const w = t.get(S.path[0] ?? "")?.level ?? null, $ = { key: `packet:${String(S.index)}`, level: w, hops: S.hops, label: S.label, tone: S.tone };
    if (r === "reduced") {
      if (i < v.start) continue;
      const _ = Ce((i - v.start) / ve.reduced);
      b.push({ ...$, fraction: 1, opacity: _, still: !0 });
      for (const R of S.hops) R.edge !== null && y.set(R.edge, Math.max(y.get(R.edge) ?? 0, _));
      continue;
    }
    const E = Vc(o, v, i);
    E !== null && b.push({ ...$, fraction: Xt(E), opacity: 1, still: !1 });
  }
  let k = r === "full" && (b.length > 0 || o.packetSpan !== null || c.pulse.length > 0);
  if (r === "full" && !k) {
    for (const [S, v] of c.objects)
      if (v.status === "busy" && c.drawn.has(S)) {
        k = !0;
        break;
      }
  }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: k,
    step: n,
    t: i,
    motion: r,
    objects: u,
    open: d,
    forms: m,
    highlight: y,
    packets: b,
    busyPhase: Xo(i, r)
  };
}
function ti(t, e, n, s, o, r) {
  const i = e.state(n), a = e.settled(n, s, o, r), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: c, forms: Xa(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], busyPhase: 0 };
}
function zm(t, e) {
  const n = 1 - e, s = n * n * n, o = 3 * n * n * e, r = 3 * n * e * e, i = e * e * e;
  return { x: s * t[0].x + o * t[1].x + r * t[2].x + i * t[3].x, y: s * t[0].y + o * t[1].y + r * t[2].y + i * t[3].y };
}
class tr {
  points;
  lengths;
  length;
  constructor(e) {
    this.points = e.length > 0 ? e : [{ x: 0, y: 0 }], this.lengths = [0];
    let n = 0;
    for (let s = 1; s < this.points.length; s++) {
      const o = this.points[s - 1], r = this.points[s];
      n += Math.hypot(r.x - o.x, r.y - o.y), this.lengths.push(n);
    }
    this.length = n;
  }
  at(e) {
    const n = Math.max(0, Math.min(1, e)) * this.length;
    let s = 0, o = this.lengths.length - 1;
    for (; s < o - 1; ) {
      const u = s + o >> 1;
      (this.lengths[u] ?? 0) <= n ? s = u : o = u;
    }
    const r = this.points[s], i = this.points[o] ?? r, a = this.lengths[s] ?? 0, l = (this.lengths[o] ?? a) - a, h = l > 0 ? (n - a) / l : 0;
    return { point: { x: r.x + (i.x - r.x) * h, y: r.y + (i.y - r.y) * h }, angle: Math.atan2(i.y - r.y, i.x - r.x) };
  }
}
function Om(t, e = 16) {
  const n = [];
  return t.forEach((s, o) => {
    for (let r = o === 0 ? 0 : 1; r <= e; r++) n.push(zm(s, r / e));
  }), n;
}
function dt(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const r of t)
    e = Math.min(e, r.x), n = Math.min(n, r.y), s = Math.max(s, r.x + r.width), o = Math.max(o, r.y + r.height);
  return { x: e, y: n, width: s - e, height: o - n };
}
function Le(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function on(t, e) {
  const n = Math.min(t.x + t.width, e.x + e.width) - Math.max(t.x, e.x), s = Math.min(t.y + t.height, e.y + e.height) - Math.max(t.y, e.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function es(t, e, n) {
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
const At = [0, 1];
function $n(t, e, n, s, o) {
  const r = o.x + o.width, i = o.y + o.height;
  if (t < o.x && n < o.x || t > r && n > r || e < o.y && s < o.y || e > i && s > i) return !1;
  const a = n - t, c = s - e;
  return At[0] = 0, At[1] = 1, !es(-a, t - o.x, At) || !es(a, r - t, At) || !es(-c, e - o.y, At) || !es(c, i - e, At) ? !1 : At[1] - At[0] > 0.02;
}
const bo = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Qa = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', A = {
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
function Tm(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? Qa : bo}`;
}
function ec(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const tc = "http://www.w3.org/2000/svg", ni = /* @__PURE__ */ new WeakMap();
function x(t) {
  return (Math.round(t * 100) / 100).toString();
}
function U(t, e, n) {
  let s = ni.get(t);
  s || (s = /* @__PURE__ */ new Map(), ni.set(t, s));
  const o = n === null ? null : typeof n == "number" ? x(n) : n, r = s.get(e);
  if (o === null) {
    if (r === void 0) return;
    s.delete(e), t.removeAttribute(e);
    return;
  }
  r !== o && (s.set(e, o), t.setAttribute(e, o));
}
function te(t, e) {
  const n = e >= 0.999 ? 1 : e <= 1e-3 ? 0 : e;
  U(t, "opacity", n === 1 ? null : n), U(t, "visibility", n === 0 ? "hidden" : null);
}
function Pm(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function O(t, e, n = {}, s) {
  const o = t.createElementNS(tc, e);
  for (const [r, i] of Object.entries(n)) U(o, r, i);
  return s && s.appendChild(o), o;
}
function Xe(t, e, n = 1) {
  const s = `translate(${x(t)} ${x(e)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
const Am = 0.35, un = { height: 19, pad: 16, overhang: 8 };
function $t(t, e) {
  return Math.ceil(e.width(t, A.badge)) + un.pad;
}
function Qe(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function Gt(t) {
  return 1 - (1 - Am) * t.dim;
}
function Mt(t, e, n, s, o) {
  const r = Math.min(o, n / 2, s / 2);
  return `M${x(t + r)} ${x(e)}H${x(t + n - r)}A${x(r)} ${x(r)} 0 0 1 ${x(t + n)} ${x(e + r)}V${x(e + s - r)}A${x(r)} ${x(r)} 0 0 1 ${x(t + n - r)} ${x(e + s)}H${x(t + r)}A${x(r)} ${x(r)} 0 0 1 ${x(t)} ${x(e + s - r)}V${x(e + r)}A${x(r)} ${x(r)} 0 0 1 ${x(t + r)} ${x(e)}Z`;
}
function et(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const Mn = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class Gn {
  constructor(e, n, s = "rv-ring") {
    this.doc = e, this.parent = n, this.cls = s;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(e, n) {
    for (; this.paths.length < e.length; ) this.paths.push(O(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, o) => {
      const r = e[o];
      if (!r) {
        te(s, 0);
        return;
      }
      const i = r.still ? Mn.still : Mn.start + Mn.grow * r.phase, a = n(i);
      U(s, "d", a.d), U(s, "transform", a.transform ?? null), te(s, (r.still ? Mn.alphaStill : Mn.alpha * (1 - r.phase)) * r.opacity);
    });
  }
}
class ft {
  constructor(e, n, s, o) {
    this.doc = e, this.order = s, this.build = o, this.group = O(e, "g", {}, n);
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
      const o = this.order.indexOf(e);
      let r = null, i = 1 / 0;
      for (const [a, c] of this.cache) {
        const l = this.order.indexOf(a);
        l > o && l < i && (r = c.element, i = l);
      }
      this.group.insertBefore(n.element, r), this.cache.set(e, n);
    }
    return n;
  }
  draw(e, n, s) {
    U(this.group, "transform", `${Xe(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${x(n.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    e.from !== null && e.p < 1 && o.set(e.from, (o.get(e.from) ?? 0) + (1 - e.p)), e.to !== null && e.p > 0 && o.set(e.to, (o.get(e.to) ?? 0) + e.p);
    for (const [r, i] of this.cache) o.has(r) || te(i.element, 0);
    for (const [r, i] of o) {
      const a = this.get(r);
      a && (te(a.element, i), a.dots.forEach((c, l) => {
        const h = Math.sin(2 * Math.PI * (s - l * 0.16));
        U(c, "cy", s === 0 ? 0 : -1.6 * Math.max(0, h)), te(c, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
      }));
    }
  }
}
class Wn {
  constructor(e, n, s) {
    this.env = s, this.group = O(e, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const r = O(e, "g", {}, this.group), i = O(e, "rect", { class: "rv-badge-box", height: un.height, y: -19 / 2, rx: un.height / 2 }, r), a = O(e, "text", { class: "rv-badge-text", "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, r);
      this.pills.push({ root: r, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(e, n) {
    U(this.group, "transform", Xe(n.x, n.y, n.scale)), [
      [e.from, e.from === e.to ? 0 : 1 - e.p],
      [e.to, e.from === e.to ? 1 : e.p]
    ].forEach(([o, r], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (o === null || r <= 0) {
        te(a.root, 0);
        return;
      }
      a.value !== o && (a.value = o, a.text.textContent = o, a.width = $t(o, this.env.measure));
      const c = n.align === "end" ? un.overhang - a.width : -8;
      U(a.box, "x", c), U(a.box, "width", a.width), U(a.text, "x", c + a.width / 2), te(a.root, r);
    });
  }
}
function Te(t, e, n, s) {
  const o = { d: n };
  return s && (o.class = s), O(t, "path", o, e);
}
function nc(t, e) {
  const n = O(t, "g", { class: "rv-kind" });
  switch (e) {
    case "service":
      Te(t, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), O(t, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      Te(t, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), Te(t, n, "M4.6 6.6H10");
      break;
    case "worker":
      Te(t, n, "M13 8A5 5 0 1 1 11.4 4.4"), Te(t, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      Te(t, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      O(t, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), Te(t, n, "M1.8 5.8H14.2");
      break;
    case "database":
      Te(t, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), Te(t, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      Te(t, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      O(t, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), Te(t, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      O(t, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), O(t, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), O(t, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      Te(t, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      O(t, "circle", { cx: 8, cy: 8, r: 6.2 }, n), Te(t, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      O(t, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function Zs(t, e) {
  const n = O(t, "g", { class: `rv-status rv-status-${e}` }), s = [];
  switch (e) {
    case "active":
      O(t, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      O(t, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let o = 0; o < 3; o++) s.push(O(t, "circle", { cx: -6 + o * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      O(t, "circle", { r: 8, class: "rv-chip" }, n), Te(t, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      O(t, "circle", { r: 8, class: "rv-chip-strong" }, n), Te(t, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      O(t, "circle", { r: 8, class: "rv-chip" }, n), Te(t, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function tn(t, e) {
  const n = O(t, "g", { class: `rv-markglyph rv-markglyph-${e}` });
  switch (e) {
    case "added":
      O(t, "circle", { r: 7.5, class: "rv-chip-accent" }, n), Te(t, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      O(t, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), Te(t, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      O(t, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), Te(t, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function Rm(t) {
  const e = O(t, "g", { class: "rv-open-sign" });
  O(t, "circle", { r: 8, class: "rv-chip" }, e);
  for (const [n, s] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    O(t, "rect", { x: n, y: s, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, e);
  return e;
}
function Im(t) {
  const e = O(t, "g", { class: "rv-chevron" });
  return O(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), Te(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const Cm = new Set("iljtf.,;:'|!()[]{} "), jm = new Set("mwMW@%");
function Lm(t) {
  return t === " " || Cm.has(t) ? 0.3 : jm.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const Ms = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const s of t) n += Lm(s);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function Nm(t) {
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
  if (!e) return Ms;
  const n = e, s = /* @__PURE__ */ new Map();
  return {
    width(o, r) {
      const i = Tm(r), a = `${i}\0${o}`, c = s.get(a);
      if (c !== void 0) return c;
      n.font = i;
      const l = n.measureText(o).width;
      return s.set(a, l), l;
    }
  };
}
function Ge(t, e, n, s) {
  const o = t.split(/\s+/).filter((a) => a.length > 0);
  if (o.length === 0) return [""];
  const r = [];
  let i = "";
  for (const a of o) {
    const c = i === "" ? a : `${i} ${a}`;
    if (i === "" || s.width(c, e) <= n) {
      i = c;
      continue;
    }
    r.push(i), i = a;
  }
  return i !== "" && r.push(i), r;
}
function Tt(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, n.width(o, e));
  return s;
}
class it {
  constructor(e, n, s, o, r) {
    this.doc = e, this.font = o, this.measure = r, this.group = O(e, "g", {}, n), this.text = O(e, "text", { class: s, "dominant-baseline": "central" }, this.group);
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
      for (this.current = e, this.lines = e === null ? [] : Ge(e, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(O(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, o) => Pm(s, this.lines[o] ?? ""));
    }
    U(this.text, "text-anchor", n.anchor), this.spans.forEach((s, o) => {
      U(s, "x", n.x), U(s, "y", n.y + o * n.line + n.line / 2);
    }), this.layout = n;
  }
  layout = null;
  strike(e, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(O(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((o, r) => {
        const i = this.widths[r] ?? 0;
        if (r >= this.lines.length || e <= 0) {
          te(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - i / 2 : s.x - i, c = s.y + r * s.line + s.line / 2 + 0.5;
        U(o, "x1", a - 1), U(o, "x2", a + i + 1), U(o, "y1", c), U(o, "y2", c), te(o, e);
      });
    }
  }
  opacity(e) {
    te(this.group, e);
  }
  fill(e) {
    U(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const be = { length: 8, half: 4.6, back: 1 }, It = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function Zm(t, e, n) {
  const s = (r) => ({ x: r.x + e, y: r.y + n }), o = (r) => r ? { ...r, x: r.x + e, y: r.y + n } : null;
  return {
    segments: t.segments.map((r) => r.map(s)),
    mid: s(t.mid),
    axis: t.axis,
    label: o(t.label),
    labelAside: o(t.labelAside),
    end: s(t.end),
    endDirection: t.endDirection,
    start: s(t.start)
  };
}
function Dm(t) {
  const e = t.segments.map((m) => [...m]), n = e[e.length - 1], s = t.endDirection;
  n && (n[3] = { x: n[3].x - s.x * be.length, y: n[3].y - s.y * be.length }, n[2] = { x: n[2].x - s.x * be.length * 0.5, y: n[2].y - s.y * be.length * 0.5 });
  let o = "";
  e.forEach((m, y) => {
    y === 0 && (o += `M${x(m[0].x)} ${x(m[0].y)}`), o += `C${x(m[1].x)} ${x(m[1].y)} ${x(m[2].x)} ${x(m[2].y)} ${x(m[3].x)} ${x(m[3].y)}`;
  });
  const r = t.end, i = { x: r.x - s.x * (be.length + be.back), y: r.y - s.y * (be.length + be.back) }, a = { x: -s.y, y: s.x }, c = `M${x(r.x)} ${x(r.y)}L${x(i.x + a.x * be.half)} ${x(i.y + a.y * be.half)}L${x(i.x - a.x * be.half)} ${x(i.y - a.y * be.half)}Z`, l = Om(t.segments, It.samples);
  let h = 0, u = 1 / 0;
  l.forEach((m, y) => {
    const b = Math.hypot(m.x - t.mid.x, m.y - t.mid.y);
    b < u && (u = b, h = y);
  });
  const d = l[Math.max(0, h - 1)] ?? t.mid, f = l[Math.min(l.length - 1, h + 1)] ?? t.mid, p = new tr(l);
  return { samples: l, line: o, arrow: c, mid: t.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class nr {
  constructor(e, n, s, o, r, i, a, c = "rv-edge") {
    this.doc = e, this.id = s, this.route = o, this.style = r, this.labelBox = i, this.geometry = Dm(o), this.root = O(e, "g", { class: c, "data-id": s }, n), this.highlight = O(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = O(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: O(e, "path", { class: `rv-edge-line rv-s-${r}`, d: this.geometry.line }, this.root),
        arrow: O(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new it(e, this.root, "rv-edge-label", A.edgeLabel, a.measure)), this.extra = O(e, "g", {}, this.root), this.mark = new ft(e, this.root, Ft, (l, h) => ({ element: tn(l, h), dots: [] })), this.status = new ft(e, this.root, Ho, (l, h) => h === "active" ? { element: Im(l), dots: [] } : h === "error" || h === "off" ? Zs(l, h) : null);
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
      x: Ve(n.label.x, n.labelAside.x, s),
      y: Ve(n.label.y, n.labelAside.y, s),
      width: n.label.width,
      height: n.label.height
    };
  }
  draw(e, n, s = 1) {
    const o = e.visible * Gt(e) * s;
    if (te(this.root, o), o <= 0) return;
    te(this.highlight, n);
    const r = Qe(e.status, "active");
    et(e.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, U(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), U(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), U(m.line, "style", r > 0 ? `stroke-width: ${x((this.style === "data" ? It.dataWidth : It.width) + It.activeExtra * r)}px` : null), te(m.line, f), te(m.arrow, f));
    });
    const i = Qe(e.mark, "removed"), a = this.labelRect(1 - Qe(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    et(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const y = this.route.axis === "horizontal", b = this.labelBox?.textWidth ?? a.width, k = y ? a.x + c + (a.width - c - b) / 2 : a.x + c;
      m.set(d, { x: k, y: a.y, anchor: "start", width: b + 1, line: A.edgeLabel.line }), m.opacity(f), m.strike(i);
    });
    const l = a ? { x: a.x + It.markInset, y: a.y + A.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? It.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(e.status, { x: h.x, y: h.y, scale: It.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(O(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const u = It.halo;
    this.rings.forEach((d, f) => {
      const p = e.pulses[f];
      if (!p) {
        te(d, 0);
        return;
      }
      U(d, "style", `stroke-width: ${x(p.still ? u.still : u.start + u.grow * p.phase)}px`), te(d, (p.still ? u.alphaStill : u.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const le = {
  width: 1280,
  height: 720,
  pad: 36,
  maxScale: 1.35,
  minText: 11
}, I = {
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
function si(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const f of t) n.set(f, []);
  for (const f of e) n.get(f.from)?.push(f);
  const s = /* @__PURE__ */ new Set(), o = /* @__PURE__ */ new Map();
  for (const f of t) {
    if (o.get(f)) continue;
    const p = [{ id: f, next: 0 }];
    for (o.set(f, 1); p.length > 0; ) {
      const m = p[p.length - 1], y = n.get(m.id) ?? [];
      if (m.next >= y.length) {
        o.set(m.id, 2), p.pop();
        continue;
      }
      const b = y[m.next++], k = o.get(b.to) ?? 0;
      k === 1 ? s.add(b.id) : k === 0 && (o.set(b.to, 1), p.push({ id: b.to, next: 0 }));
    }
  }
  const r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const f of t)
    r.set(f, []), i.set(f, []);
  for (const f of e) {
    const [p, m] = s.has(f.id) ? [f.to, f.from] : [f.from, f.to];
    r.get(p)?.push(m), i.get(m)?.push(p);
  }
  const a = new Map(t.map((f) => [f, i.get(f)?.length ?? 0])), c = t.filter((f) => a.get(f) === 0), l = [];
  for (; c.length > 0; ) {
    const f = c.shift();
    l.push(f);
    for (const p of r.get(f) ?? []) {
      const m = (a.get(p) ?? 0) - 1;
      a.set(p, m), m === 0 && c.push(p);
    }
  }
  const h = new Set(l);
  for (const f of t) h.has(f) || l.push(f);
  const u = /* @__PURE__ */ new Map();
  for (const f of l) {
    let p = 0;
    for (const m of i.get(f) ?? []) p = Math.max(p, (u.get(m) ?? 0) + 1);
    u.set(f, p);
  }
  for (let f = 0; f < I.balancePasses; f++) {
    const p = f % 2 === 0 ? l.slice().reverse() : l;
    for (const m of p) {
      const y = i.get(m) ?? [], b = r.get(m) ?? [];
      if (y.length === 0 && b.length === 0) continue;
      const k = y.length > 0 ? Math.max(...y.map(($) => u.get($) ?? 0)) + 1 : -1 / 0, S = b.length > 0 ? Math.min(...b.map(($) => u.get($) ?? 0)) - 1 : 1 / 0;
      if (k > S) continue;
      const v = [...y.map(($) => (u.get($) ?? 0) + 1), ...b.map(($) => (u.get($) ?? 0) - 1)].sort(($, E) => $ - E), w = v[Math.floor((v.length - 1) / 2)] ?? 0;
      u.set(m, Math.min(S, Math.max(k, w)));
    }
  }
  const d = Math.min(0, ...u.values());
  for (const [f, p] of u) u.set(f, p - d);
  return { rank: u, reversed: s };
}
function sc(t, e = "units") {
  const n = t.nodes.map((_) => _.id), s = new Set(n), o = new Set(t.groups.map((_) => _.id)), r = /* @__PURE__ */ new Map();
  for (const _ of t.nodes) r.set(_.id, e === "units" && _.group !== null && o.has(_.group) ? `g:${_.group}` : `n:${_.id}`);
  const i = t.edges.filter((_) => s.has(_.from) && s.has(_.to) && _.from !== _.to), a = [], c = /* @__PURE__ */ new Set();
  for (const _ of t.nodes) {
    const R = r.get(_.id);
    c.has(R) || (c.add(R), a.push(R));
  }
  const l = [];
  for (const _ of i) {
    const R = r.get(_.from), z = r.get(_.to);
    R !== z && l.push({ id: _.id, from: R, to: z });
  }
  const h = si(a, l), u = /* @__PURE__ */ new Set();
  for (const _ of l)
    u.add(_.from), u.add(_.to);
  const d = a.filter((_) => !u.has(_));
  if (d.length > 1) {
    const _ = Math.max(0, ...[...h.rank].filter(([z]) => u.has(z)).map(([, z]) => z)) + 1, R = u.size > 0 ? _ : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((z, C) => h.rank.set(z, C % Math.max(1, R)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const _ of a) {
    const R = t.nodes.filter((q) => r.get(q.id) === _).map((q) => q.id), z = new Set(R), C = i.filter((q) => z.has(q.from) && z.has(q.to)).map((q) => ({ id: q.id, from: q.from, to: q.to })), Q = si(R, C);
    let H = 0;
    for (const q of R) {
      const he = Q.rank.get(q) ?? 0;
      p.set(q, he), H = Math.max(H, he);
    }
    f.set(_, H + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const _ of a) {
    const R = h.rank.get(_) ?? 0;
    m.set(R, Math.max(m.get(R) ?? 1, f.get(_) ?? 1));
  }
  const y = /* @__PURE__ */ new Map(), b = [];
  let k = 0;
  for (const _ of [...m.keys()].sort((R, z) => R - z))
    y.set(_, k), k > 0 && b.push(k), k += m.get(_) ?? 1;
  const S = /* @__PURE__ */ new Map();
  for (const _ of n) {
    const R = r.get(_);
    S.set(_, (y.get(h.rank.get(R) ?? 0) ?? 0) + (p.get(_) ?? 0));
  }
  const v = /* @__PURE__ */ new Set();
  for (const _ of i) (S.get(_.from) ?? 0) > (S.get(_.to) ?? 0) && v.add(_.id);
  const w = Math.max(0, k - 1);
  if (e === "units") return { rank: S, reversed: v, breaks: b, maxRank: w };
  const $ = /* @__PURE__ */ new Map();
  for (const _ of t.nodes) {
    if (_.group === null || !o.has(_.group)) continue;
    const R = S.get(_.id) ?? 0, z = $.get(_.group);
    $.set(_.group, z ? [Math.min(z[0], R), Math.max(z[1], R)] : [R, R]);
  }
  const E = [];
  for (let _ = 1; _ <= w; _++) [...$.values()].some(([R, z]) => R < _ && _ <= z) || E.push(_);
  return { rank: S, reversed: v, breaks: E, maxRank: w };
}
function qt(t, e) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(t) && n(e) ? I.nodeGap : n(t) || n(e) ? (I.nodeGap + I.dummyGap) / 2 : I.dummyGap;
}
function Fm(t) {
  const e = t.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(t.groups.map((g) => g.id));
  for (const { node: g, layer: T } of t.nodes) {
    const N = e ? g.height : g.width, j = { key: `n:${g.id}`, kind: "node", layer: T, c: N, m: e ? g.width : g.height, anchor: N / 2, group: g.group !== null && o.has(g.group) ? g.group : null, node: g, pos: 0, offset: 0 };
    n.push(j), s.set(j.key, j);
  }
  for (const g of t.anchors) {
    const T = Math.max(I.thin, I.corridorShare * g.corridor), N = { key: g.key, kind: "anchor", layer: g.layer, c: T, m: 0, anchor: T / 2, group: null, pos: 0, offset: 0, ...g.pin ? { pin: g.pin } : {} };
    n.push(N), s.set(N.key, N);
  }
  const r = /* @__PURE__ */ new Map();
  for (const g of n) {
    if (g.group === null) continue;
    const T = r.get(g.group);
    r.set(g.group, T ? { first: Math.min(T.first, g.layer), last: Math.max(T.last, g.layer) } : { first: g.layer, last: g.layer });
  }
  const i = Math.min(0, ...n.map((g) => g.layer));
  for (const g of t.groups)
    r.has(g.id) || (n.push({ key: `h:${g.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: g.id, pos: 0, offset: 0 }), r.set(g.id, { first: i, last: i }));
  const a = [];
  for (const g of t.edges) {
    const T = s.get(g.from), N = s.get(g.to);
    if (!T || !N || T.layer >= N.layer) continue;
    const j = g.edge, F = T.group, L = N.group, D = T.layer, se = N.layer, ce = (D + se) / 2;
    let ye = D + 1;
    for (let ue = D + 1; ue < se; ue += 2) Math.abs(ue - ce) < Math.abs(ye - ce) && (ye = ue);
    const Ee = [T];
    let He = null, bt = null;
    const Re = Math.max(I.lineHalf, I.corridorShare * 0.5 * j.corridor);
    for (let ue = D + 1; ue < se; ue++) {
      let Ze = null;
      const Vt = F !== null ? r.get(F) : void 0, Pt = L !== null ? r.get(L) : void 0;
      if (F !== null && F === L) Ze = F;
      else {
        const qe = Vt !== void 0 && ue <= Vt.last, xn = Pt !== void 0 && ue >= Pt.first;
        qe && xn ? Ze = ue - D <= se - ue ? F : L : qe ? Ze = F : xn && (Ze = L);
      }
      let yt;
      if (ue === ye && g.labelled && j.label) {
        const qe = j.labelGap + j.statusRoom;
        yt = e ? { key: `l:${j.id}`, kind: "label", layer: ue, c: j.label.height + qe + Re, m: j.label.width + 2 * I.labelPadMain, anchor: j.label.height + qe, group: Ze, pos: 0, offset: 0 } : { key: `l:${j.id}`, kind: "label", layer: ue, c: Re + qe + j.label.width, m: j.label.height + 2 * I.labelPadMain, anchor: Re, group: Ze, pos: 0, offset: 0 }, He = yt;
      } else {
        const qe = Math.max(I.thin, I.corridorShare * j.corridor);
        yt = { key: `d:${j.id}:${String(ue)}`, kind: "dummy", layer: ue, c: qe, m: 0, anchor: qe / 2, group: Ze, pos: 0, offset: 0 };
      }
      ue === ye && (bt = yt), n.push(yt), Ee.push(yt);
    }
    Ee.push(N), a.push({ id: j.id, edge: j, elements: Ee, labelEl: He, midEl: bt ?? T });
  }
  const c = new Map(t.groups.map((g) => [g.id, g.labelWidth])), l = t.flip === !0 && !e, h = e || l ? 0 : I.groupHeader, u = l ? I.groupHeader : 0;
  if (!e)
    for (const [g, T] of r) {
      const N = l ? a.some((F) => F.elements.some((L, D) => D + 1 < F.elements.length && L.layer === T.last && L.group === g && F.elements[D + 1].group !== g)) : a.some((F) => F.elements.some((L, D) => D > 0 && L.layer === T.first && L.group === g && F.elements[D - 1].group !== g)), j = l ? T.last : T.first;
      N && n.push({ key: `t:${g}`, kind: "title", layer: j, c: c.get(g) ?? 0, m: 0, anchor: 0, group: g, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((g) => g.layer)), f = Math.max(...n.map((g) => g.layer));
  for (const [g, T] of r)
    for (let N = T.first; N <= T.last; N++)
      n.some((j) => j.layer === N && j.group === g) || n.push({ key: `h:${g}:${String(N)}`, kind: "hold", layer: N, c: 0, m: 0, anchor: 0, group: g, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const g of n) p[g.layer - d]?.push(g);
  const m = (g) => g - d, y = /* @__PURE__ */ new Map(), b = /* @__PURE__ */ new Map(), k = /* @__PURE__ */ new Map(), S = (g, T, N) => {
    let j = k.get(g);
    j || (j = /* @__PURE__ */ new Map(), k.set(g, j)), j.set(T, N);
  };
  for (const g of a)
    for (let T = 0; T + 1 < g.elements.length; T++) {
      const N = g.elements[T], j = g.elements[T + 1];
      b.set(N, [...b.get(N) ?? [], j]), y.set(j, [...y.get(j) ?? [], N]);
      const F = N.kind !== "node" && j.kind !== "node" ? 8 : N.kind !== "node" || j.kind !== "node" ? 2 : 1;
      S(N, j, F), S(j, N, F);
    }
  const v = t.nodes.map(({ node: g }) => s.get(`n:${g.id}`)).filter((g) => g !== void 0);
  Hm(p, y, b, v, a);
  const w = /* @__PURE__ */ new Map();
  for (const [g, T] of r) w.set(g, { group: g, first: T.first, last: T.last, members: n.filter((N) => N.group === g), size: 0, top: 0 });
  Vm(p, a, w, m), Jm(a);
  for (const g of w.values()) qm(g, p, m, y, b, k, e, c.get(g.group) ?? 0);
  Ym(p, w, y, b, k);
  const $ = (g) => {
    if (g.group !== null) {
      const T = w.get(g.group);
      if (T) return T.top + g.offset;
    }
    return g.pos;
  };
  Km(a, p, m, w, $);
  const E = Xm(a, $), _ = /* @__PURE__ */ new Map();
  for (const g of a) {
    const T = g.elements[0], N = g.elements[g.elements.length - 1], j = [{ layer: T.layer, m: 0, c: E.get(`out:${g.id}`) ?? $(T) + T.anchor, el: T, side: "start" }];
    for (let F = 1; F + 1 < g.elements.length; F++) {
      const L = g.elements[F], D = $(L) + L.anchor;
      L.kind === "label" ? j.push({ layer: L.layer, m: 0, c: D, el: L, side: "start" }, { layer: L.layer, m: 0, c: D, el: L, side: "end" }) : j.push({ layer: L.layer, m: 0, c: D, el: L, side: "through" });
    }
    j.push({ layer: N.layer, m: 0, c: E.get(`in:${g.id}`) ?? $(N) + N.anchor, el: N, side: "end" });
    for (let F = 1; F < j.length; F++) {
      const L = j[F], D = j[F - 1];
      (L.el.kind === "dummy" && Math.abs(L.c - D.c) < I.snap || Math.abs(L.c - D.c) < 0.5) && (L.c = D.c);
    }
    for (let F = j.length - 2; F > 0; F--) {
      const L = j[F], D = j[F + 1];
      L.el.kind === "dummy" && Math.abs(L.c - D.c) < I.snap && (L.c = D.c);
    }
    for (let F = 1; F < j.length; F++) {
      const L = j[F], D = j[F - 1];
      L.el.kind === "node" && Math.abs(L.c - D.c) < 2 && (L.c = D.c);
    }
    _.set(g.id, j);
  }
  const R = [];
  for (const [g, T] of _)
    for (let N = 0; N + 1 < T.length; N++) {
      const j = T[N], F = T[N + 1];
      j.layer === F.layer || Math.abs(j.c - F.c) < 0.5 || R.push({ chain: g, index: N, layer: j.layer, a: j, b: F, lo: 0, hi: 0, lane: 0 });
    }
  const z = /* @__PURE__ */ new Map();
  for (const g of R) z.set(g.layer, [...z.get(g.layer) ?? [], g]);
  const C = /* @__PURE__ */ new Map(), Q = (g, T) => g.el.kind === "node" ? T === "start" ? I.startClear : I.endClear : g.el.kind === "label" ? I.corner : 0;
  for (const [g, T] of z) {
    const N = Gm(T.map((F) => [Math.min(F.a.c, F.b.c) - I.laneGap / 2, Math.max(F.a.c, F.b.c) + I.laneGap / 2]));
    let j = Math.max(...T.map((F) => Q(F.a, "start") + Q(F.b, "end"))) + 2 * I.corner + (N - 1) * I.laneGap;
    for (const F of w.values())
      F.last === g && (j += I.groupPad + I.bendClear + u), F.first === g + 1 && (j += I.groupPad + I.bendClear + h);
    C.set(m(g + 1), j);
  }
  const H = p.map((g) => Math.max(0, ...g.map((T) => T.m))), q = /* @__PURE__ */ new Map(), he = /* @__PURE__ */ new Map();
  for (const g of w.values())
    q.set(g.group, I.groupPad + h), he.set(g.group, I.groupPad + u);
  const fe = [...w.values()].map((g) => ({ ...g, first: m(g.first), last: m(g.last) })), ne = [];
  for (const g of a) {
    const T = g.elements[0], N = g.elements[g.elements.length - 1], j = g.edge.run ?? 0;
    j > 0 && T.kind === "node" && N.kind === "node" && ne.push({ a: m(T.layer), b: m(N.layer), half: (T.m + N.m) / 2, run: j });
  }
  let oe = ii(p, H, fe, q, he, e, C, ne);
  if (e) {
    let g = !1;
    for (const T of fe) {
      const N = ri(T, oe, H, he) - oi(T, oe, H, q), j = (c.get(T.group) ?? 0) + 2 * I.groupPad;
      if (N < j) {
        const F = (j - N) / 2;
        q.set(T.group, (q.get(T.group) ?? 0) + F), he.set(T.group, (he.get(T.group) ?? 0) + F), g = !0;
      }
    }
    g && (oe = ii(p, H, fe, q, he, e, C, ne));
  }
  const Y = (g) => oe[m(g.layer)] ?? 0, re = /* @__PURE__ */ new Map();
  for (const g of v) re.set(g.node?.id ?? g.key, { m: Y(g) - g.m / 2, c: $(g), mw: g.m, cw: g.c });
  const W = /* @__PURE__ */ new Map();
  for (const g of fe) {
    const T = oi(g, oe, H, q), N = ri(g, oe, H, he);
    let j = 1 / 0, F = -1 / 0;
    for (const ce of g.members) {
      if (ce.kind === "hold" || ce.kind === "title") continue;
      const ye = oe[m(ce.layer)] ?? 0;
      j = Math.min(j, ye - ce.m / 2), F = Math.max(F, ye + ce.m / 2);
    }
    let L = j === 1 / 0 ? T : j - I.groupPad - h, D = F === -1 / 0 ? N : F + I.groupPad + u;
    const se = e ? (c.get(g.group) ?? 0) + 2 * I.groupPad : 0;
    if (D - L < se) {
      const ce = (se - (D - L)) / 2;
      L = Math.max(T, L - ce), D = Math.min(N, Math.max(D + ce, L + se));
    }
    W.set(g.group, { m: L, c: g.top, mw: D - L, cw: g.size });
  }
  for (const g of _.values())
    for (const T of g) {
      const N = T.el, j = Y(N), F = N.node?.attach, L = T.c - $(N);
      N.kind === "node" ? T.m = T.side === "start" ? j + N.m / 2 - (F?.far(L, N.c) ?? 0) : j - N.m / 2 + (F?.near(L, N.c) ?? 0) : N.kind === "label" ? T.m = T.side === "start" ? j - N.m / 2 : j + N.m / 2 : T.m = j;
    }
  const B = /* @__PURE__ */ new Map();
  for (const g of a) for (const T of g.elements) T.kind !== "node" && B.set(T, g.id);
  const xe = [...W.values()];
  for (const g of R) {
    const T = Math.min(g.a.c, g.b.c) - I.bendClear, N = Math.max(g.a.c, g.b.c) + I.bendClear, j = (D, se) => se > T && D < N;
    let F = g.a.m, L = g.b.m;
    g.a.el.kind === "node" ? F = Y(g.a.el) + g.a.el.m / 2 + I.startClear : g.a.el.kind === "label" && (F = g.a.m + I.corner), g.b.el.kind === "node" ? L = Y(g.b.el) - g.b.el.m / 2 - I.endClear : g.b.el.kind === "label" && (L = g.b.m - I.corner);
    for (const D of p[m(g.a.layer)] ?? [])
      D === g.a.el || D.kind !== "node" && D.kind !== "label" || B.get(D) === g.chain || j($(D), $(D) + D.c) && (F = Math.max(F, Y(D) + D.m / 2 + I.bendClear));
    for (const D of p[m(g.b.layer)] ?? [])
      D === g.b.el || D.kind !== "node" && D.kind !== "label" || B.get(D) === g.chain || j($(D), $(D) + D.c) && (L = Math.min(L, Y(D) - D.m / 2 - I.bendClear));
    for (const D of xe) {
      if (!j(D.c, D.c + D.cw)) continue;
      const se = D.m, ce = D.m + D.mw;
      se > g.a.m && se < g.b.m && (L = Math.min(L, se - I.bendClear)), ce > g.a.m && ce < g.b.m && (F = Math.max(F, ce + I.bendClear));
    }
    if (L - F < 2) {
      const D = (oe[m(g.a.layer)] ?? 0) + (H[m(g.a.layer)] ?? 0) / 2, se = (oe[m(g.b.layer)] ?? 0) - (H[m(g.b.layer)] ?? 0) / 2, ce = Math.min(g.b.m - 1, Math.max(g.a.m + 1, (D + se) / 2));
      F = ce - 1, L = ce + 1;
    }
    g.lo = F, g.hi = L;
  }
  for (const g of z.values()) Wm(g);
  const K = /* @__PURE__ */ new Map();
  for (const g of a) {
    const T = _.get(g.id) ?? [], N = /* @__PURE__ */ new Map();
    for (const Re of R) Re.chain === g.id && N.set(Re.index, Re.lane);
    const j = [];
    T.forEach((Re, ue) => {
      j.push({ m: Re.m, c: Re.c });
      const Ze = N.get(ue), Vt = T[ue + 1];
      Ze !== void 0 && Vt && j.push({ m: Ze, c: Re.c }, { m: Ze, c: Vt.c });
    });
    const F = us(hs(j));
    let L = null, D = null;
    const se = g.edge.label;
    if (se && g.labelEl) {
      const Re = Y(g.labelEl), ue = $(g.labelEl) + g.labelEl.anchor;
      e ? (L = { m: Re - se.width / 2, c: ue - g.edge.labelGap - se.height, mw: se.width, cw: se.height }, D = { ...L, c: L.c - g.edge.statusRoom }) : (L = { m: Re - se.height / 2, c: ue + g.edge.labelGap, mw: se.height, cw: se.width }, D = { ...L, c: L.c + g.edge.statusRoom });
    }
    const ce = T[0], ye = T[T.length - 1], Ee = g.midEl, He = T.find((Re) => Re.el === Ee), bt = Ee === g.elements[0] || !He ? { m: ce.m, c: ce.c } : { m: Y(Ee), c: He.c };
    K.set(g.id, { cubics: F, first: { m: ce.m, c: ce.c }, last: { m: ye.m, c: ye.c }, label: L, labelAside: D, mid: bt });
  }
  let ie = 1 / 0, M = -1 / 0, G = 1 / 0, X = -1 / 0;
  const J = (g) => {
    ie = Math.min(ie, g.m), M = Math.max(M, g.m + g.mw), G = Math.min(G, g.c), X = Math.max(X, g.c + g.cw);
  };
  for (const g of re.values()) J(g);
  for (const g of W.values()) J(g);
  for (const g of K.values()) {
    for (const T of g.cubics) for (const N of T) J({ m: N.m, c: N.c, mw: 0, cw: 0 });
    g.label && J(g.label), g.labelAside && J(g.labelAside);
  }
  for (const g of p) for (const T of g) T.kind === "anchor" && J({ m: Y(T), c: $(T), mw: 0, cw: T.c });
  return ie === 1 / 0 && (ie = 0, M = 0, G = 0, X = 0), { nodes: re, groups: W, chains: K, extent: { m0: ie, m1: M, c0: G, c1: X } };
}
function Gm(t) {
  const e = [];
  for (const [o, r] of t) e.push([o, 1], [r, -1]);
  e.sort((o, r) => o[0] - r[0] || o[1] - r[1]);
  let n = 0, s = 0;
  for (const [, o] of e)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function Wm(t) {
  const e = (r) => [Math.min(r.a.c, r.b.c), Math.max(r.a.c, r.b.c)], n = t.slice().sort((r, i) => e(r)[0] - e(i)[0]), s = [];
  let o = -1 / 0;
  for (const r of n) {
    const [i, a] = e(r), c = s[s.length - 1];
    c && i < o + I.laneGap ? (c.push(r), o = Math.max(o, a)) : (s.push([r]), o = a);
  }
  for (const r of s) {
    const i = (f) => (f.a.c + f.b.c) / 2, a = r.filter((f) => f.b.c < f.a.c).sort((f, p) => i(f) - i(p)), c = r.filter((f) => f.b.c > f.a.c).sort((f, p) => i(p) - i(f)), l = [...a, ...c], h = Math.max(...l.map((f) => f.lo)), u = Math.min(...l.map((f) => f.hi)), d = l.length;
    if (d === 1 || u - h >= 0) {
      const f = Math.max(0, u - h), p = d > 1 ? Math.min(I.laneGap * 1.5, f / (d - 1)) : 0, m = (h + u) / 2;
      l.forEach((y, b) => {
        y.lane = d === 1 ? (y.lo + y.hi) / 2 : m + (b - (d - 1) / 2) * p;
      });
    } else
      for (const f of l) f.lane = (f.lo + f.hi) / 2;
  }
}
function hs(t) {
  const e = [];
  for (const n of t) {
    const s = e[e.length - 1];
    s && Math.abs(s.m - n.m) < 0.01 && Math.abs(s.c - n.c) < 0.01 || e.push(n);
  }
  for (let n = e.length - 2; n > 0; n--) {
    const s = e[n - 1], o = e[n], r = e[n + 1], i = Math.hypot(r.m - s.m, r.c - s.c) || 1, a = Math.abs((o.m - s.m) * (r.c - s.c) - (o.c - s.c) * (r.m - s.m)) / i, c = (o.m - s.m) * (r.m - o.m) + (o.c - s.c) * (r.c - o.c);
    a < 0.05 && c >= 0 && e.splice(n, 1);
  }
  return e;
}
function oi(t, e, n, s) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (s.get(t.group) ?? 0);
}
function ri(t, e, n, s) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (s.get(t.group) ?? 0);
}
function ii(t, e, n, s, o, r, i, a = []) {
  const c = [], l = r ? I.minRankGapRight : I.minRankGapDown;
  let h = 0;
  for (let u = 0; u < t.length; u++) {
    if (u === 0) {
      c.push(0);
      continue;
    }
    let d = I.layerGap;
    const f = t[u]?.some((p) => p.kind === "node") ? u - 1 : u;
    d = Math.max(d, (l - (e[f] ?? 0)) / 2, i.get(u) ?? 0);
    for (const p of n)
      p.first === u && (d = Math.max(d, (s.get(p.group) ?? 0) + I.frameClear)), p.last === u - 1 && (d = Math.max(d, (o.get(p.group) ?? 0) + I.frameClear));
    h += (e[u - 1] ?? 0) / 2 + d + (e[u] ?? 0) / 2;
    for (const p of a) p.b === u && p.a < u && (h = Math.max(h, (c[p.a] ?? 0) + p.half + p.run));
    c.push(h);
  }
  return c;
}
function Um(t, e, n) {
  const s = t[n], o = t[n + 1];
  if (!s || !o || s.length === 0 || o.length === 0) return 0;
  const r = new Map(o.map((h, u) => [h, u])), i = [];
  for (const h of s) {
    const u = [];
    for (const d of e.get(h) ?? []) {
      const f = r.get(d);
      f !== void 0 && u.push(f);
    }
    u.sort((d, f) => d - f), i.push(...u);
  }
  const a = new Array(o.length + 1).fill(0);
  let c = 0, l = 0;
  for (const h of i) {
    let u = 0;
    for (let d = h + 1; d > 0; d -= d & -d) u += a[d] ?? 0;
    c += l - u;
    for (let d = h + 1; d <= o.length; d += d & -d) a[d] = (a[d] ?? 0) + 1;
    l++;
  }
  return c;
}
function ai(t, e) {
  let n = 0;
  for (let s = 0; s + 1 < t.length; s++) n += Um(t, e, s);
  return n;
}
function ts(t, e) {
  let n = 0;
  for (const s of t) for (const o of e) s > o && n++;
  return n;
}
function Hm(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  let i = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const y = m.pop();
      if (r.has(y)) continue;
      r.set(y, i++);
      const b = n.get(y) ?? [];
      for (let k = b.length - 1; k >= 0; k--) m.push(b[k]);
    }
  };
  for (const p of t) for (const m of p) m.kind === "anchor" && (e.get(m)?.length ?? 0) === 0 && a(m);
  for (const p of s) (e.get(p)?.length ?? 0) === 0 && a(p);
  for (const p of s) a(p);
  for (const p of o) for (const m of p.elements) r.has(m) || r.set(m, i++);
  for (const p of t) for (const m of p) r.has(m) || r.set(m, i++);
  const c = /* @__PURE__ */ new Map(), l = (p) => {
    const m = /* @__PURE__ */ new Map();
    for (const y of t)
      for (const b of y) {
        if (b.group === null) continue;
        const k = m.get(b.group) ?? { sum: 0, n: 0 };
        k.sum += p(b), k.n += 1, m.set(b.group, k);
      }
    for (const [y, b] of m) c.set(y, b.sum / b.n);
  }, h = (p) => r.get(p) ?? 0;
  l(h);
  for (let p = 0; p < t.length; p++) t[p] = ci(t[p] ?? [], h, c);
  let u = t.map((p) => p.slice()), d = ai(t, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, y = /* @__PURE__ */ new Map();
    for (const v of t) v.forEach((w, $) => y.set(w, v.length > 1 ? $ / (v.length - 1) : 0.5));
    const b = m ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const v of b) {
      const w = t[v] ?? [], $ = (_) => {
        const z = ((m ? e.get(_) : n.get(_)) ?? []).map((C) => y.get(C)).filter((C) => C !== void 0);
        return z.length === 0 ? y.get(_) ?? 0 : z.reduce((C, Q) => C + Q, 0) / z.length;
      }, E = new Map(w.map((_) => [_, $(_)]));
      t[v] = ci(w, (_) => E.get(_) ?? 0, c), t[v]?.forEach((_, R, z) => y.set(_, z.length > 1 ? R / (z.length - 1) : 0.5));
    }
    const k = /* @__PURE__ */ new Map();
    for (const v of t) v.forEach((w, $) => k.set(w, v.length > 1 ? $ / (v.length - 1) : 0.5));
    l((v) => k.get(v) ?? 0), Bm(t, e, n);
    const S = ai(t, n);
    S < d ? (d = S, u = t.map((v) => v.slice()), f = 0) : f++;
  }
  for (let p = 0; p < t.length; p++) t[p] = u[p] ?? [];
}
function Bm(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const r of t) r.forEach((i, a) => s.set(i, a));
  const o = (r, i) => (i.get(r) ?? []).map((a) => s.get(a) ?? 0);
  for (let r = 0; r < 6; r++) {
    let i = !1;
    for (let a = 0; a < t.length; a++) {
      const c = t[a];
      if (c)
        for (let l = 0; l + 1 < c.length; l++) {
          const h = c[l], u = c[l + 1];
          if (h.group !== u.group || h.kind === "title" || u.kind === "title" || h.pin || u.pin) continue;
          const d = o(h, e), f = o(u, e), p = o(h, n), m = o(u, n), y = ts(d, f) + ts(p, m);
          ts(f, d) + ts(m, p) < y && (c[l] = u, c[l + 1] = h, s.set(h, l + 1), s.set(u, l), i = !0);
        }
    }
    if (!i) break;
  }
}
function ci(t, e, n) {
  const s = (u) => u.pin === "first" ? -1e9 : u.pin === "last" ? 1e9 : e(u), o = [], r = /* @__PURE__ */ new Map();
  for (const u of t) {
    if (u.group === null) {
      o.push({ key: s(u), els: [u], group: null });
      continue;
    }
    let d = r.get(u.group);
    d || (d = { key: 0, els: [], group: u.group }, r.set(u.group, d), o.push(d)), d.els.push(u);
  }
  const i = (u) => u.kind === "title" ? -1 / 0 : s(u);
  for (const u of r.values()) {
    u.els.sort((f, p) => i(f) - i(p));
    const d = u.els.filter((f) => f.kind !== "title");
    u.key = d.length > 0 ? d.reduce((f, p) => f + s(p), 0) / d.length : 0;
  }
  const a = o.map((u, d) => ({ entry: u, index: d }));
  a.sort((u, d) => u.entry.key - d.entry.key || u.index - d.index);
  const c = a.map((u) => u.entry), l = c.map((u, d) => u.group !== null ? d : -1).filter((u) => u >= 0), h = c.filter((u) => u.group !== null).sort((u, d) => (n.get(u.group ?? "") ?? 0) - (n.get(d.group ?? "") ?? 0) || (u.group ?? "").localeCompare(d.group ?? ""));
  return l.forEach((u, d) => {
    c[u] = h[d];
  }), c.flatMap((u) => u.els);
}
function Vm(t, e, n, s) {
  for (const o of n.values())
    for (const r of e) {
      const i = r.elements.filter((l) => l.group !== o.group && l.layer >= o.first && l.layer <= o.last && l.kind !== "node");
      if (i.length < 2) continue;
      const a = (l) => {
        const h = t[s(l.layer)] ?? [], u = h.indexOf(l), d = h.findIndex((f) => f.group === o.group);
        return d < 0 || u < 0 ? null : u < d ? "before" : "after";
      }, c = a(i[0]);
      if (c !== null)
        for (const l of i.slice(1)) {
          const h = a(l);
          if (h === c || h === null) continue;
          const u = t[s(l.layer)] ?? [];
          if (u.splice(u.indexOf(l), 1), c === "before") u.splice(u.findIndex((d) => d.group === o.group), 0, l);
          else {
            let d = -1;
            u.forEach((f, p) => {
              f.group === o.group && (d = p);
            }), u.splice(d + 1, 0, l);
          }
        }
    }
}
function oc(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(I.portEdge, n.nearStart), Math.max(I.portEdge, n.nearEnd)] : [Math.max(I.portEdge, n.farStart), Math.max(I.portEdge, n.farEnd)] : [I.portEdge, I.portEdge];
}
function rc(t, e) {
  return Math.max(I.portGap, Math.min(I.portCorridorMax, t + e));
}
function Jm(t) {
  const e = /* @__PURE__ */ new Map(), n = (s, o, r) => {
    const i = e.get(s) ?? { near: [], far: [] };
    i[o].push(r), e.set(s, i);
  };
  for (const s of t) {
    const o = s.elements[0], r = s.elements[s.elements.length - 1];
    o.kind === "node" && n(o, "far", s.edge.corridor), r.kind === "node" && n(r, "near", s.edge.corridor);
  }
  for (const [s, o] of e) {
    let r = s.c;
    for (const i of ["near", "far"]) {
      const a = o[i], c = a.length;
      if (c < 1 || s.node?.span) continue;
      const [l, h] = oc(s.node, i), u = Math.max(0, ...a);
      r = Math.max(r, l + h + (c - 1) * rc(u, u) + (c > 1 ? 0 : 2 * I.portEdge));
    }
    r > s.c + 0.01 && (s.c = Math.ceil(r / 2) * 2, s.anchor = s.c / 2);
  }
}
function qm(t, e, n, s, o, r, i, a) {
  const c = new Set(t.members), l = [];
  for (let k = t.first; k <= t.last; k++) l.push((e[n(k)] ?? []).filter((S) => c.has(S)));
  for (const k of l) {
    let S = 0;
    k.forEach((v, w) => {
      w > 0 && (S += qt(k[w - 1], v)), v.offset = S, S += v.c;
    });
  }
  for (let k = 0; k < 30; k++) {
    const S = k % 2 === 0 ? l : l.slice().reverse();
    for (const v of S)
      v.forEach((w, $) => {
        if (w.kind === "title") return;
        const E = [...s.get(w) ?? [], ...o.get(w) ?? []].filter((H) => c.has(H));
        let _ = w.offset;
        if (E.length > 0) {
          let H = 0, q = 0;
          for (const he of E) {
            const fe = r.get(w)?.get(he) ?? 1;
            H += fe * (he.offset + he.anchor), q += fe;
          }
          _ = H / q - w.anchor;
        }
        const R = v[$ - 1], z = v[$ + 1], C = R ? R.offset + R.c + qt(R, w) : -1 / 0, Q = z ? z.offset - w.c - qt(w, z) : 1 / 0;
        w.offset = Math.min(Math.max(_, C), Math.max(C, Q));
      });
  }
  const h = l.find((k) => k.some((S) => S.kind === "title")), u = h?.find((k) => k.kind === "title");
  if (h && u) {
    const k = t.members.filter((w) => w.kind !== "hold" && w.kind !== "title");
    u.offset = k.length > 0 ? Math.min(...k.map((w) => w.offset)) : 0;
    let S = u.offset + u.c, v = u;
    for (const w of h)
      w === u || w.kind === "hold" || (w.offset = Math.max(w.offset, S + qt(v, w)), S = w.offset + w.c, v = w);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const k of t.members)
    k.kind !== "hold" && (d = Math.min(d, k.offset), f = Math.max(f, k.offset + k.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = I.groupPad + (i ? I.groupHeader : 0);
  let m = f - d;
  const y = i ? I.groupHeader : a;
  let b = 0;
  m < y && (b = (y - m) / 2, m = y);
  for (const k of t.members) k.offset = k.kind === "hold" ? p + b : k.offset - d + p + b;
  t.size = p + m + I.groupPad;
}
function Ym(t, e, n, s, o) {
  const r = [], i = /* @__PURE__ */ new Map();
  for (const b of e.values()) {
    const k = { kind: "block", block: b, top: 0 };
    r.push(k);
    for (const S of b.members) i.set(S, k);
  }
  for (const b of t)
    for (const k of b) {
      if (i.has(k)) continue;
      const S = { kind: "el", el: k, top: 0 };
      r.push(S), i.set(k, S);
    }
  const a = (b) => b.kind === "el" ? b.el.c : b.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const b of r)
    c.set(b, /* @__PURE__ */ new Map()), l.set(b, /* @__PURE__ */ new Map());
  for (const b of t)
    for (let k = 0; k + 1 < b.length; k++) {
      const S = b[k], v = b[k + 1], w = i.get(S), $ = i.get(v);
      if (w === $) continue;
      const E = w.kind === "block" || $.kind === "block" ? I.blockGap : qt(S, v), _ = l.get(w)?.get($) ?? -1 / 0;
      E > _ && (l.get(w)?.set($, E), c.get($)?.set(w, E));
    }
  const h = new Map(r.map((b) => [b, c.get(b)?.size ?? 0])), u = r.filter((b) => h.get(b) === 0), d = [];
  for (; u.length > 0; ) {
    const b = u.shift();
    d.push(b);
    for (const k of l.get(b)?.keys() ?? []) {
      const S = (h.get(k) ?? 0) - 1;
      h.set(k, S), S === 0 && u.push(k);
    }
  }
  if (d.length < r.length) {
    const b = new Set(d);
    for (const k of r) b.has(k) || d.push(k);
  }
  for (const b of d) {
    let k = 0;
    for (const [S, v] of c.get(b) ?? []) k = Math.max(k, S.top + a(S) + v);
    b.top = k;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [b, k] of i) f.set(b, k.kind === "block" ? b.offset + b.anchor : b.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const b of r) {
    const k = [], S = b.kind === "el" ? [b.el] : b.block.members;
    for (const v of S)
      for (const w of [...n.get(v) ?? [], ...s.get(v) ?? []]) {
        const $ = i.get(w);
        !$ || $ === b || k.push({ own: f.get(v) ?? 0, other: $, otherRel: f.get(w) ?? 0, w: o.get(v)?.get(w) ?? 1 });
      }
    p.set(b, k);
  }
  const m = /* @__PURE__ */ new Map();
  for (const b of r) m.set(b, { preds: [...c.get(b) ?? []], succs: [...l.get(b) ?? []] });
  const y = d.slice().reverse();
  for (let b = 0; b < 60; b++) {
    const k = b % 2 === 0 ? d : y;
    let S = 0;
    for (const v of k) {
      const w = p.get(v) ?? [];
      if (w.length === 0) continue;
      let $ = 0, E = 0;
      for (const H of w)
        $ += H.w * (H.other.top + H.otherRel - H.own), E += H.w;
      const _ = $ / E;
      let R = -1 / 0, z = 1 / 0;
      const C = m.get(v);
      for (const [H, q] of C?.preds ?? []) R = Math.max(R, H.top + a(H) + q);
      for (const [H, q] of C?.succs ?? []) z = Math.min(z, H.top - a(v) - q);
      R > z && (z = R);
      const Q = Math.min(Math.max(_, R), z);
      S = Math.max(S, Math.abs(Q - v.top)), v.top = Q;
    }
    if (S < 0.05 && b > 4) break;
  }
  for (const b of r)
    b.kind === "el" ? b.el.pos = b.top : b.block.top = b.top;
}
function Km(t, e, n, s, o) {
  const r = (l, h) => {
    const u = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return u ? u.top + u.size + I.blockGap : o(l) + l.c + qt(l, h);
  }, i = (l, h) => {
    const u = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return u ? u.top - I.blockGap : o(l) - qt(h, l);
  }, a = (l, h) => {
    const u = e[n(l.layer)] ?? [], d = u.indexOf(l), f = u[d - 1], p = u[d + 1], m = o(l) + h;
    if (f && r(f, l) > m + 0.01 || p && m + l.c > i(p, l) + 0.01) return !1;
    const y = l.group !== null ? s.get(l.group) : void 0;
    if (y) {
      const b = l.offset + h;
      if (b < I.groupPad - 0.01 || b + l.c > y.size - I.groupPad + 0.01) return !1;
      l.offset = b;
    } else l.pos += h;
    return !0;
  }, c = (l) => l.kind === "node" ? o(l) + (l.node?.attach?.centre(l.c) ?? l.c / 2) : o(l) + l.anchor;
  for (let l = 0; l < 3; l++)
    for (const h of t)
      for (let u = 1; u + 1 < h.elements.length; u++) {
        const d = h.elements[u];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = o(d) + d.anchor, p = [c(h.elements[u - 1]) - f, c(h.elements[u + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < I.straightReach).sort((m, y) => Math.abs(m) - Math.abs(y));
        for (const m of p) if (a(d, m)) break;
      }
}
function Xm(t, e) {
  const n = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), o = (r, i, a, c, l) => {
    let h = s.get(r);
    h || (h = /* @__PURE__ */ new Map(), s.set(r, h)), h.set(i, [...h.get(i) ?? [], { key: a, other: c, corridor: l }]);
  };
  for (const r of t) {
    const i = r.elements[0], a = r.elements[r.elements.length - 1], c = r.elements[1], l = r.elements[r.elements.length - 2];
    i.kind === "node" && o(i, "far", `out:${r.id}`, e(c) + c.anchor, r.edge.corridor), a.kind === "node" && o(a, "near", `in:${r.id}`, e(l) + l.anchor, r.edge.corridor);
  }
  for (const [r, i] of s)
    for (const [a, c] of i) {
      c.sort((E, _) => E.other - _.other || E.key.localeCompare(_.key));
      const l = e(r), [h, u] = oc(r.node, a), d = r.node?.span?.(a, r.c), f = l + (d ? d[0] : h), p = l + (d ? d[1] : r.c - u), m = Math.min(Math.max(f, l + (r.node?.attach?.centre(r.c) ?? r.c / 2)), Math.max(f, p)), y = c.length;
      if (y === 1) {
        const E = c[0];
        n.set(E.key, m);
        continue;
      }
      const b = [];
      for (let E = 0; E + 1 < y; E++) b.push(Math.max(I.portSpread, rc(c[E].corridor, c[E + 1].corridor)));
      const k = b.reduce((E, _) => E + _, 0), S = k > 0 ? Math.min(1, Math.max(0, p - f) / k) : 0, v = k * S;
      let w = m - v / 2;
      w < f && (w = f), w + v > p && (w = Math.max(f, p - v));
      let $ = w;
      c.forEach((E, _) => {
        n.set(E.key, $), $ += (b[_] ?? 0) * S;
      });
    }
  return n;
}
function li(t, e) {
  return [t, { m: t.m + (e.m - t.m) / 3, c: t.c + (e.c - t.c) / 3 }, { m: t.m + 2 * (e.m - t.m) / 3, c: t.c + 2 * (e.c - t.c) / 3 }, e];
}
const ns = 0.5523;
function us(t) {
  const e = [];
  if (t.length < 2) return e;
  let n = t[0];
  for (let s = 1; s < t.length; s++) {
    const o = t[s], r = t[s + 1];
    if (!r) {
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && e.push(li(n, o));
      break;
    }
    const i = t[s - 1], a = Math.hypot(o.m - i.m, o.c - i.c), c = Math.hypot(r.m - o.m, r.c - o.c), l = Math.min(I.corner, a / 2, c / 2), h = { m: (o.m - i.m) / (a || 1), c: (o.c - i.c) / (a || 1) }, u = { m: (r.m - o.m) / (c || 1), c: (r.c - o.c) / (c || 1) }, d = { m: o.m - h.m * l, c: o.c - h.c * l }, f = { m: o.m + u.m * l, c: o.c + u.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(li(n, d)), l > 0.01 && e.push([d, { m: d.m + h.m * l * ns, c: d.c + h.c * l * ns }, { m: f.m - u.m * l * ns, c: f.c - u.c * l * ns }, f]), n = f;
  }
  return e;
}
function yo(t, e) {
  return Math.max(0, t.bands.findIndex(([n, s]) => e >= n && e <= s));
}
function Qm(t) {
  const e = t.extent.m0 + t.extent.m1, n = (r) => ({ m: e - r.m, c: r.c }), s = (r) => ({ ...r, m: e - r.m - r.mw }), o = /* @__PURE__ */ new Map();
  for (const [r, i] of t.chains)
    o.set(r, {
      cubics: i.cubics.map((a) => a.map(n)),
      first: n(i.first),
      last: n(i.last),
      label: i.label ? s(i.label) : null,
      labelAside: i.labelAside ? s(i.labelAside) : null,
      mid: n(i.mid)
    });
  return {
    nodes: new Map([...t.nodes].map(([r, i]) => [r, s(i)])),
    groups: new Map([...t.groups].map(([r, i]) => [r, s(i)])),
    chains: o,
    extent: t.extent
  };
}
function vo(t, e, n) {
  const s = t.direction === "right", o = new Set(t.nodes.map((M) => M.id)), i = t.edges.filter((M) => o.has(M.from) && o.has(M.to) && M.from !== M.to).map((M) => {
    const G = e.reversed.has(M.id), X = G ? M.to : M.from, J = G ? M.from : M.to;
    return { edge: M, u: X, v: J, reversed: G, bu: yo(n, e.rank.get(X) ?? 0), bv: yo(n, e.rank.get(J) ?? 0) };
  }), a = i.filter((M) => M.bu !== M.bv), c = (M) => M.bv === M.bu + 1, l = [];
  n.bands.forEach(([M, G], X) => {
    const J = a.some((L) => L.bv === X) ? 1 : 0, g = { right: s, flip: n.bands.length > 1 && X % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, T = /* @__PURE__ */ new Set();
    for (const L of t.nodes) {
      const D = e.rank.get(L.id) ?? 0;
      D < M || D > G || (T.add(L.id), g.nodes.push({ node: L, layer: 2 * (D - M + J) }));
    }
    const N = new Set(t.nodes.filter((L) => T.has(L.id) && L.group !== null).map((L) => L.group));
    g.groups = t.groups.filter((L) => N.has(L.id) || X === 0 && !t.nodes.some((D) => D.group === L.id));
    const j = 2 * (G - M + J + 1), F = (L) => 2 * ((e.rank.get(L) ?? 0) - M + J);
    for (const L of i)
      if (L.bu === X && L.bv === X) g.edges.push({ edge: L.edge, from: `n:${L.u}`, to: `n:${L.v}`, labelled: !0 });
      else if (L.bu === X) {
        const D = `x:${L.edge.id}`, se = c(L);
        g.anchors.push({ key: D, layer: se ? F(L.u) + 2 : j, corridor: L.edge.corridor, ...se ? { pin: "last" } : {} }), g.edges.push({ edge: L.edge, from: `n:${L.u}`, to: D, labelled: !0 });
      } else if (L.bv === X) {
        const D = `e:${L.edge.id}`, se = c(L);
        g.anchors.push({ key: D, layer: se ? F(L.v) - 2 : 0, corridor: L.edge.corridor, ...se ? { pin: "first" } : {} }), g.edges.push({ edge: L.edge, from: D, to: `n:${L.v}`, labelled: !1 });
      }
    l.push(Fm(g));
  });
  const h = n.bands.length > 1;
  for (let M = 1; M < l.length; M += 2) h && (l[M] = Qm(l[M]));
  const u = (M) => M % 2 === 0 ? "high" : "low", d = (M) => M % 2 === 0 ? "low" : "high", f = (M) => u(M.bu) === d(M.bv) && !c(M), p = Math.min(I.gutterLaneMax, Math.max(I.laneGap, ...a.map((M) => I.corridorShare * M.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const M of a) {
    if (f(M)) continue;
    const G = M.bv - 1;
    m.set(G, [...m.get(G) ?? [], M]);
  }
  const y = Math.max(0, ...l.map((M) => M.extent.m1 - M.extent.m0)), b = [];
  let k = 0;
  l.forEach((M, G) => {
    const X = G % 2 === 1 && h ? y - M.extent.m1 : -M.extent.m0;
    b.push({ dm: X, dc: k - M.extent.c0 });
    const J = m.get(G)?.length ?? 0;
    k += M.extent.c1 - M.extent.c0 + 2 * I.gutterPad + Math.max(0, J - 1) * p;
  });
  const S = (M, G) => ({ m: G.m + (b[M]?.dm ?? 0), c: G.c + (b[M]?.dc ?? 0) }), v = (M, G) => ({ ...G, m: G.m + (b[M]?.dm ?? 0), c: G.c + (b[M]?.dc ?? 0) }), w = (M) => {
    const G = l[M.bu]?.chains.get(M.edge.id);
    return G ? S(M.bu, G.last) : { m: 0, c: 0 };
  }, $ = (M) => {
    const G = l[M.bv]?.chains.get(M.edge.id);
    return G ? S(M.bv, G.first) : { m: 0, c: 0 };
  }, E = /* @__PURE__ */ new Map();
  for (const M of ["high", "low"]) {
    const G = a.filter((J) => !c(J) && (u(J.bu) === M || d(J.bv) === M)), X = (J) => f(J) ? Math.abs($(J).c - w(J).c) : 1 / 0;
    G.sort((J, g) => X(J) - X(g) || w(J).c - w(g).c || J.edge.id.localeCompare(g.edge.id)), G.forEach((J, g) => E.set(`${M}|${J.edge.id}`, M === "high" ? y + I.lanePad + g * I.laneGap : -20 - g * I.laneGap));
  }
  const _ = /* @__PURE__ */ new Map();
  for (const [M, G] of m) {
    const X = (N) => c(N) ? Math.abs($(N).m - w(N).m) : 1e9 + w(N).c, J = G.slice().sort((N, j) => X(j) - X(N) || N.edge.id.localeCompare(j.edge.id)), g = l[M], T = (b[M]?.dc ?? 0) + (g?.extent.c1 ?? 0) + I.gutterPad;
    J.forEach((N, j) => _.set(N, T + (J.length - 1 - j) * p));
  }
  const R = (M) => s ? { x: M.m, y: M.c } : { x: M.c, y: M.m }, z = (M) => s ? { x: M.m, y: M.c, width: M.mw, height: M.cw } : { x: M.c, y: M.m, width: M.cw, height: M.mw }, C = /* @__PURE__ */ new Map(), Q = /* @__PURE__ */ new Map(), H = /* @__PURE__ */ new Map(), q = /* @__PURE__ */ new Map();
  l.forEach((M, G) => {
    for (const [X, J] of M.nodes) {
      const g = v(G, J);
      C.set(X, z(g));
      const T = e.rank.get(X) ?? 0, N = q.get(T);
      q.set(T, N ? { m0: Math.min(N.m0, g.m), m1: Math.max(N.m1, g.m + g.mw), c0: Math.min(N.c0, g.c), c1: Math.max(N.c1, g.c + g.cw) } : { m0: g.m, m1: g.m + g.mw, c0: g.c, c1: g.c + g.cw });
    }
    for (const [X, J] of M.groups) {
      const g = z(v(G, J));
      Q.has(X) || Q.set(X, g), H.set(X, [...H.get(X) ?? [], g]);
    }
  });
  const he = (M, G) => G.map((X) => S(M, X)), fe = /* @__PURE__ */ new Map();
  for (const M of i) {
    const G = l[M.bu]?.chains.get(M.edge.id);
    if (!G) continue;
    let X = G.cubics.map((D) => he(M.bu, D)), J = S(M.bu, G.mid);
    const g = G.label ? v(M.bu, G.label) : null, T = G.labelAside ? v(M.bu, G.labelAside) : null;
    if (M.bu !== M.bv) {
      const D = l[M.bv]?.chains.get(M.edge.id);
      if (!D) continue;
      const se = S(M.bu, G.last), ce = S(M.bv, D.first), ye = E.get(`${u(M.bu)}|${M.edge.id}`) ?? y;
      if (c(M)) {
        const Ee = _.get(M) ?? (se.c + ce.c) / 2;
        X.push(...us(hs([se, { m: se.m, c: Ee }, { m: ce.m, c: Ee }, ce]))), G.label || (J = { m: (se.m + ce.m) / 2, c: Ee });
      } else if (f(M))
        X.push(...us(hs([se, { m: ye, c: se.c }, { m: ye, c: ce.c }, ce]))), G.label || (J = { m: ye, c: (se.c + ce.c) / 2 });
      else {
        const Ee = E.get(`${d(M.bv)}|${M.edge.id}`) ?? 0, He = _.get(M) ?? se.c;
        X.push(...us(hs([se, { m: ye, c: se.c }, { m: ye, c: He }, { m: Ee, c: He }, { m: Ee, c: ce.c }, ce]))), G.label || (J = { m: ye, c: (se.c + He) / 2 });
      }
      X.push(...D.cubics.map((Ee) => he(M.bv, Ee)));
    }
    if (M.reversed && (X = X.slice().reverse().map((D) => [D[3], D[2], D[1], D[0]])), X.length === 0) continue;
    const N = X.map((D) => D.map(R)), j = N[N.length - 1];
    let F = { x: j[3].x - j[2].x, y: j[3].y - j[2].y };
    Math.hypot(F.x, F.y) < 0.01 && (F = { x: j[3].x - j[0].x, y: j[3].y - j[0].y });
    const L = Math.hypot(F.x, F.y) || 1;
    fe.set(M.edge.id, {
      id: M.edge.id,
      segments: N,
      mid: R(J),
      axis: s ? "horizontal" : "vertical",
      label: g ? z(g) : null,
      labelAside: T ? z(T) : null,
      start: N[0][0],
      end: j[3],
      endDirection: { x: F.x / L, y: F.y / L }
    });
  }
  let ne = 1 / 0, oe = 1 / 0, Y = -1 / 0, re = -1 / 0;
  const W = (M) => {
    ne = Math.min(ne, M.x), oe = Math.min(oe, M.y), Y = Math.max(Y, M.x + M.width), re = Math.max(re, M.y + M.height);
  };
  for (const M of C.values()) W(M);
  for (const M of H.values()) for (const G of M) W(G);
  for (const M of fe.values()) {
    M.label && W(M.label), M.labelAside && W(M.labelAside);
    for (const G of M.segments) for (const X of G) W({ x: X.x, y: X.y, width: 0, height: 0 });
  }
  ne === 1 / 0 && (ne = 0, oe = 0, Y = 0, re = 0);
  const B = I.margin - ne, xe = I.margin - oe, K = (M) => ({ x: M.x + B, y: M.y + xe, width: M.width, height: M.height }), ie = (M) => ({ x: M.x + B, y: M.y + xe });
  for (const [M, G] of C) C.set(M, K(G));
  for (const [M, G] of Q) Q.set(M, K(G));
  for (const [M, G] of H) H.set(M, G.map(K));
  for (const [M, G] of fe)
    fe.set(M, {
      ...G,
      segments: G.segments.map((X) => X.map(ie)),
      mid: ie(G.mid),
      label: G.label ? K(G.label) : null,
      labelAside: G.labelAside ? K(G.labelAside) : null,
      start: ie(G.start),
      end: ie(G.end)
    });
  return {
    layout: { direction: t.direction, width: Y - ne + 2 * I.margin, height: re - oe + 2 * I.margin, nodes: C, groups: Q, groupParts: H, edges: fe, bands: n.bands.length },
    rankExtent: q
  };
}
function wo(t, e, n) {
  const s = le.height - 2 * le.pad, o = le.height * n - 2 * le.pad;
  return Math.min(le.maxScale, o / Math.max(1, t), s / Math.max(1, e));
}
function eg(t, e) {
  const n = t.maxRank, s = new Set(t.breaks), o = /* @__PURE__ */ new Set();
  for (let a = 0; a < n; a++) o.add(Math.round(e(0, a)));
  const r = /* @__PURE__ */ new Set(), i = [];
  for (const a of [...o].sort((c, l) => c - l)) {
    const c = [];
    let l = 0;
    for (; l <= n; ) {
      let u = l;
      for (; u + 1 <= n && e(l, u + 1) <= a + 0.5; ) u++;
      if (u < n) {
        for (let d = u; d > l; d--)
          if (s.has(d + 1) && e(l, d) >= I.foldUnitShare * a) {
            u = d;
            break;
          }
      }
      c.push([l, u]), l = u + 1;
    }
    if (c.length < 2 || c.length > I.foldMax) continue;
    const h = c.map((u) => u.join("-")).join(",");
    r.has(h) || (r.add(h), i.push({ bands: c }));
  }
  return i;
}
function tg(t, e, n, s) {
  const o = n.direction === "right", r = n.aspect ?? 1, i = (v, w) => {
    let $ = 1 / 0, E = -1 / 0, _ = 1 / 0, R = -1 / 0;
    for (let z = v; z <= w; z++) {
      const C = t.rankExtent.get(z);
      C && ($ = Math.min($, C.m0), E = Math.max(E, C.m1), _ = Math.min(_, C.c0), R = Math.max(R, C.c1));
    }
    return $ === 1 / 0 ? { main: 0, cross: 0 } : { main: E - $, cross: R - _ };
  }, a = t.layout, c = o ? a.width : a.height, l = o ? a.height : a.width, h = i(0, e.maxRank), u = Math.max(0, c - h.main), d = Math.max(0, l - h.cross), f = (v, w) => o ? wo(v, w, r) : wo(w, v, r), p = new Set(n.nodes.map((v) => v.id)), m = new Map(n.nodes.map((v) => [v.id, v.group])), y = n.edges.filter((v) => p.has(v.from) && p.has(v.to) && v.from !== v.to), b = f(c, l), k = [], S = (v, w) => {
    if (!w) return !0;
    const $ = I.foldTie;
    return v.zoom > w.zoom * $ ? !0 : w.zoom > v.zoom * $ ? !1 : v.wraps !== w.wraps ? v.wraps < w.wraps : v.inner !== w.inner ? v.inner < w.inner : v.plan.bands.length < w.plan.bands.length;
  };
  for (const v of eg(e, (w, $) => i(w, $).main)) {
    let w = 0, $ = 0;
    for (const [C, Q] of v.bands) {
      const H = i(C, Q);
      w = Math.max(w, H.main), $ += H.cross + d * I.bandSlack;
    }
    const E = v.bands.length;
    $ += d * (1 - I.bandSlack) + (E - 1) * (2 * I.gutterPad + I.laneGap), w += u + 2 * I.lanePad + 2 * I.laneGap;
    const _ = (C) => yo(v, e.rank.get(C) ?? 0);
    let R = 0, z = 0;
    for (const C of y) {
      if (_(C.from) === _(C.to)) continue;
      R++;
      const Q = m.get(C.from) ?? null;
      Q !== null && Q === (m.get(C.to) ?? null) && z++;
    }
    k.push({ plan: v, zoom: f(w, $), wraps: R, inner: z });
  }
  return k.sort((v, w) => S(v, w) ? -1 : S(w, v) ? 1 : 0), k.filter((v) => v.zoom > b * I.foldEstimateSlack).slice(0, I.foldTry).map((v) => ({ plan: v.plan, zoom: v.zoom }));
}
function ng(t) {
  const e = [];
  for (const n of t.edges.values()) {
    const s = [];
    n.segments.forEach((o, r) => {
      r === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), e.push(s);
  }
  return e;
}
function sg(t, e, n, s) {
  const o = (e.x - t.x) * (s.y - n.y) - (e.y - t.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const r = ((n.x - t.x) * (s.y - n.y) - (n.y - t.y) * (s.x - n.x)) / o, i = ((n.x - t.x) * (e.y - t.y) - (n.y - t.y) * (e.x - t.x)) / o;
  return r > 1e-6 && r < 1 - 1e-6 && i > 1e-6 && i < 1 - 1e-6;
}
function og(t) {
  const e = ng(t);
  let n = 0, s = 0;
  const o = (t.width + t.height) / 2, r = e.map((l) => {
    let h = 0, u = 1 / 0, d = 1 / 0, f = -1 / 0, p = -1 / 0;
    return l.forEach((m, y) => {
      y > 0 && (h += Math.hypot(m.x - l[y - 1].x, m.y - l[y - 1].y)), u = Math.min(u, m.x), d = Math.min(d, m.y), f = Math.max(f, m.x), p = Math.max(p, m.y);
    }), n += h, h > o && s++, { x0: u, y0: d, x1: f, y1: p };
  });
  let i = 0;
  for (let l = 0; l < e.length; l++)
    for (let h = l + 1; h < e.length; h++) {
      const u = r[l], d = r[h];
      if (u.x1 < d.x0 || d.x1 < u.x0 || u.y1 < d.y0 || d.y1 < u.y0) continue;
      const f = e[l], p = e[h];
      for (let m = 1; m < f.length; m++) {
        const y = f[m - 1], b = f[m], k = Math.min(y.x, b.x), S = Math.max(y.x, b.x), v = Math.min(y.y, b.y), w = Math.max(y.y, b.y);
        for (let $ = 1; $ < p.length; $++) {
          const E = p[$ - 1], _ = p[$];
          Math.max(E.x, _.x) < k || Math.min(E.x, _.x) > S || Math.max(E.y, _.y) < v || Math.min(E.y, _.y) > w || sg(y, b, E, _) && i++;
        }
      }
    }
  const a = [...t.groupParts.values()].filter((l) => l.length > 1).length;
  let c = 0;
  for (const l of t.groupParts.values())
    for (const h of l) {
      let u = 0;
      for (const d of t.nodes.values()) {
        const f = Math.min(h.x + h.width, d.x + d.width) - Math.max(h.x, d.x), p = Math.min(h.y + h.height, d.y + d.height) - Math.max(h.y, d.y);
        f > 0 && p > 0 && (u += f * p);
      }
      c += Math.max(0, h.width * h.height - I.frameFill * u);
    }
  return { length: n / I.lineUnit, long: s, crossings: i, split: a, emptyFrame: c / (I.lineUnit * I.lineUnit) };
}
function rg(t) {
  return t.length + I.scoreLong * t.long + I.scoreCrossing * t.crossings + I.scoreSplit * t.split + I.scoreEmptyFrame * t.emptyFrame;
}
function ig(t) {
  const e = t.aspect ?? 1.7777777777777777, n = t.readable ?? I.readableDefault, s = (c) => wo(c.width, c.height, e), o = t.nodes.length > I.foldTryNodes, r = t.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], i = [], a = (c, l, h) => {
    const u = og(c);
    i.push({ layout: c, mode: l, bands: h, zoom: s(c), quality: u, score: rg(u) });
  };
  for (const c of r) {
    const l = sc(t, c), h = vo(t, l, { bands: [[0, l.maxRank]] });
    if (a(h.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const u = s(h.layout), d = tg(h, l, t), f = t.nodes.length <= I.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      u >= n && p.zoom < u / I.textMuchSmaller || a(vo(t, l, p.plan).layout, c, p.plan.bands);
  }
  return i;
}
function ag(t, e) {
  const n = t.filter((s) => s.zoom >= e);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * I.textMuchSmaller), r = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= r * I.scoreTie + I.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return t.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / I.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function cg(t) {
  if (t.aspect === void 0) {
    const s = sc(t);
    return vo(t, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const e = t.readable ?? I.readableDefault, n = ig(t);
  return (ag(n, e) ?? n[0]).layout;
}
function lg(t) {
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
const ge = {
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
}, jt = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function Ss(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set(), r = s?.[n];
  typeof r == "string" && o.add(r);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function hg(t, e) {
  const n = Ss(t, e, "sublabel");
  return n.length > 0 && n.every(ec) ? A.sublabelMono : A.sublabel;
}
function ic(t, e, n) {
  return t * A.label.line + (e > 0 ? ge.subGap + e * n.line : 0);
}
function ug(t, e, n) {
  const o = t.get(e)?.kind ?? "generic", r = lg(o), i = hg(t, e), a = Ss(t, e, "label"), c = Ss(t, e, "sublabel");
  let l = 0, h = 1, u = 0;
  for (const E of a) {
    const _ = Ge(E, A.label, ge.maxText, n);
    h = Math.max(h, _.length), l = Math.max(l, Tt(_, A.label, n));
  }
  for (const E of c) {
    const _ = Ge(E, i, ge.maxText, n);
    u = Math.max(u, _.length), l = Math.max(l, Tt(_, i, n));
  }
  l = Math.ceil(l);
  const d = ic(h, u, i), f = r !== "person", p = f ? ge.glyph + ge.glyphGap : 0;
  let m = ge.padX, y = ge.padX, b = ge.padY, k = ge.padY;
  r === "cylinder" ? (b = ge.capRy * 2 + 7, k = 9) : r === "pipe" ? (m = ge.pipeRx * 2 + 6, y = ge.pipeRx + 12) : r === "cloud" ? (m = 22, y = 22, b = 15, k = 15) : r === "page" ? y = ge.padX + 4 : r === "person" && (b = 8 + ge.figure + 6, k = 6, m = 8, y = 8);
  let S = m + p + l + y, v = b + d + k;
  r === "person" ? S = Math.max(S, 76) : S = Math.max(S, ge.minWidth), r !== "person" && (v = Math.max(v, ge.minHeight + (r === "cylinder" ? 8 : 0))), S = Math.ceil(S / 2) * 2, v = Math.ceil(v / 2) * 2;
  const w = p + l, $ = r === "person" ? (S - l) / 2 : m + (S - m - y - w) / 2;
  return {
    id: e,
    shape: r,
    kind: o,
    width: S,
    height: v,
    glyph: f,
    textX: r === "person" ? S / 2 : $ + p,
    textTop: b,
    textBottom: v - k,
    textWidth: l,
    centred: r === "person",
    subStyle: i
  };
}
function dg(t, e, n) {
  const s = Ss(t, e, "label"), o = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), r = t.scene.steps.some((l) => {
    const h = l.set?.[e]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (s.length === 0) return null;
  let i = 0, a = 1;
  for (const l of s) {
    const h = Ge(l, A.edgeLabel, jt.maxText, n);
    a = Math.max(a, h.length), i = Math.max(i, Tt(h, A.edgeLabel, n));
  }
  const c = o ? jt.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * A.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: r ? jt.statusRoom : 0 };
}
const Ie = {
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
}, vt = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, De = {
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
}, We = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, rn = 11, hi = 3, ss = 6, qs = { mark: 24, badgeGap: 16, end: 8 }, ui = 13, Fe = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, ac = Math.min(A.label.size, A.edgeLabel.size, A.groupLabel.size, A.packet.size, A.frameTitle.size, A.stubName.size), fg = le.minText / ac, di = 1.25, xo = 16 / 9;
function fi(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / xo) / Math.log(di));
  return xo * di ** Math.max(-8, Math.min(8, e));
}
const Cn = A.stubName;
function sr(t, e, n) {
  const s = e === "error" ? Fe.errorRoom : 0;
  return t === null ? (e === "event" ? Fe.eventDot : Fe.dotWidth) + s : Math.ceil(n.width(t, A.packet)) + Fe.pad + s;
}
function pg(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const s of t.scene.steps)
    for (const o of s.send ?? []) {
      const r = sr(o.label ?? null, o.tone, e);
      for (let i = 0; i + 1 < o.path.length; i++)
        for (const a of t.edgesJoining(o.path[i] ?? "", o.path[i + 1] ?? "")) {
          const c = t.level(t.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, h = (c ? r : Fe.height) + 2 * Fe.clear + Fe.travel;
          n.set(a, { across: Math.max(l.across, Fe.height / 2 + Fe.clear), along: Math.max(l.along, r / 2 + Fe.clear), run: Math.max(l.run, h) });
        }
    }
  return n;
}
function os(t, e, n) {
  const s = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function mg(t, e) {
  const n = e - 2 * We.side, s = Math.max(2, Math.round(n / We.bumpWidth)), o = n / s;
  if (t < We.side || t > e - We.side) return We.base;
  const r = Math.min(s - 1, Math.floor((t - We.side) / o)), i = We.side + (r + 0.5) * o, a = o * We.bumpRadius, c = We.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function pi(t, e) {
  const n = e - We.base, s = n * We.lobe, o = (e + We.base) / 2, r = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), i = t - o;
  return Math.abs(i) >= s ? We.side : Math.max(0, We.side + r - Math.sqrt(s * s - i * i));
}
function gg(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (s, o) => os(s - o / 2, o / 2, ge.capRy), far: (s, o) => os(s - o / 2, o / 2, ge.capRy), centre: (s) => s / 2 };
    case "pipe":
      return e ? { near: (s, o) => os(s - o / 2, o / 2, ge.pipeRx), far: (s, o) => os(s - o / 2, o / 2, ge.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => De.headCy - De.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < De.shoulderTop ? n / 2 - De.headR - 1 : o <= De.shoulderBottom ? n / 2 - De.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (De.shoulderTop + De.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (s, o) => Math.max(0, pi(s, o) - 1), far: (s, o) => Math.max(0, pi(s, o) - 1), centre: (s) => (s + We.base) / 2 } : { near: (s) => Math.max(0, mg(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function bg(t, e) {
  const n = t.width;
  return e ? () => [De.figureTop + De.portInset, De.shoulderBottom - De.portInset] : (s, o) => s === "near" ? [o / 2 - De.shoulderHalf + De.portInset, o / 2 + De.shoulderHalf - De.portInset] : [Math.max(0, (n - t.textWidth) / 2), Math.min(n, (n + t.textWidth) / 2)];
}
function cc(t, e, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const r of t.scene.steps) {
    const i = r.set?.[e]?.badge;
    typeof i == "string" && o.add(i);
  }
  for (const r of o) s = Math.max(s, $t(r, n));
  return s;
}
function yg(t, e, n, s) {
  const o = cc(t, e.id, s), r = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: rn, nearEnd: rn, farStart: o > 0 ? ui : ss, farEnd: r ? rn : ss } : { nearStart: rn + hi, nearEnd: o > 0 ? Math.max(ui, o - un.overhang + hi) : ss, farStart: rn, farEnd: r ? rn : ss };
}
function vg(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let r = 0, i = s?.change !== null && s?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && o.add(l.label), typeof l?.badge == "string" && (r = Math.max(r, $t(l.badge, n))), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of o) a = Math.max(a, n.width(c, A.groupLabel));
  return Math.ceil(a + (i ? qs.mark : 0) + (r > 0 ? r + qs.badgeGap : 0) + qs.end);
}
function lc(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function wg(t, e, n, s) {
  let o = 0;
  for (const r of lc(t, e)) o = Math.max(o, n.width(r, s));
  return Math.ceil(o);
}
const _s = " › ";
function xg(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function kg(t, e, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  for (const a of t.objects.values())
    if (a.type === "node" && s.set(a.id, ug(t, a.id, e)), a.type === "edge") {
      const c = dg(t, a.id, e);
      c && o.set(a.id, c);
    }
  const r = pg(t, e), i = /* @__PURE__ */ new Map();
  for (const [a, c] of t.levels) {
    const l = c.direction === "right", h = {
      direction: c.direction,
      aspect: n,
      readable: fg,
      nodes: c.nodes.map((u) => {
        const d = s.get(u), f = t.get(u)?.group ?? null, p = { id: u, width: d?.width ?? ge.minWidth, height: d?.height ?? ge.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!d) return p;
        const m = gg(d, l), y = d.shape === "person" ? bg(d, l) : void 0;
        return { ...p, reserve: yg(t, d, l, e), ...m ? { attach: m } : {}, ...y ? { span: y } : {} };
      }),
      edges: c.edges.map((u) => t.get(u)).filter((u) => u !== void 0 && u.ends !== null).map((u) => {
        const d = o.get(u.id), f = r.get(u.id);
        return {
          id: u.id,
          from: u.ends?.[0] ?? "",
          to: u.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: jt.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? l ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: c.groups.map((u) => ({ id: u, labelWidth: vg(t, u, e) }))
    };
    i.set(a, h);
  }
  return { nodes: s, edgeLabels: o, inputs: i };
}
function hc(t, e, n) {
  const { nodes: s, edgeLabels: o, inputs: r } = kg(t, e, n), i = /* @__PURE__ */ new Map();
  for (const [m, y] of r) i.set(m, cg(y));
  const a = i.get(Jt(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (m, y, b, k, S) => {
    c.set(m, { key: m, owner: y, layout: b, x: k, y: S });
    for (const [v, w] of b.nodes) l.set(v, { x: w.x + k, y: w.y + S, width: w.width, height: w.height });
    for (const [v, w] of b.groupParts) {
      const $ = w.map((E) => ({ x: E.x + k, y: E.y + S, width: E.width, height: E.height }));
      d.set(v, $), l.set(v, dt($));
    }
  };
  f(Jt(null), null, a, 0, 0);
  const p = (m) => {
    const y = c.get(Jt(m)), b = t.level(m);
    if (!(!y || !b))
      for (const k of b.nodes) {
        const S = i.get(Jt(k)), v = y.layout.nodes.get(k), w = s.get(k);
        if (!S || !v || !w) continue;
        const $ = { x: v.x + y.x, y: v.y + y.y, width: v.width, height: v.height }, _ = t.ancestors(k).map((K) => t.get(K)?.label ?? K).join(_s), R = Math.max(1, ...lc(t, k).map((K) => Ge(K, A.label, w.textWidth, e).length)), z = Ie.title + (R - 1) * A.frameTitle.line, C = A.frameTitle.size / A.label.size, Q = (_ ? e.width(_ + _s, A.frameTitle) : 0) + w.textWidth * C, H = Ie.padX + Ie.statusGap + Ie.textGap + Q + Ie.markGap + Ie.markRoom + cc(t, k, e) + Ie.badgeInset + Ie.endRoom, q = [];
        for (const K of b.edges) {
          const ie = t.get(K), M = y.layout.edges.get(K);
          if (!ie?.ends || !M || ie.ends[0] !== k && ie.ends[1] !== k) continue;
          const G = ie.ends[1] === k, X = G ? ie.ends[0] : ie.ends[1], J = G ? M.end : M.start, g = y.layout.nodes.get(X), T = xg(J, v), N = T === "left" || T === "right" ? (g ? g.y + g.height / 2 : J.y) * 1e3 + J.y : (g ? g.x + g.width / 2 : J.x) * 1e3 + J.x;
          q.push({ edge: K, other: X, side: T, incoming: G, order: N, label: o.get(K), nameWidth: wg(t, X, e, Cn) });
        }
        const he = /* @__PURE__ */ new Map();
        for (const K of q) he.set(K.side, [...he.get(K.side) ?? [], K]);
        for (const K of he.values()) K.sort((ie, M) => ie.order - M.order || ie.edge.localeCompare(M.edge));
        const fe = (K, ie) => ie === "left" || ie === "right" ? Math.max(vt.pitchSide, (K.label?.height ?? 0) + jt.labelGap + Cn.line + vt.pitchPad) : Math.max(K.nameWidth, 2 * ((K.label?.width ?? 0) + jt.labelGap)) + vt.pitchEnd, ne = (K) => (he.get(K) ?? []).reduce((ie, M) => ie + fe(M, K), 0) + 2 * vt.margin, oe = Math.max(S.width, H, Ie.minWidth, ne("top"), ne("bottom")), Y = z + Math.max(S.height, ne("left"), ne("right")), re = { x: $.x + $.width / 2 - oe / 2, y: $.y + $.height / 2 - Y / 2, width: oe, height: Y }, W = re.x + (oe - S.width) / 2, B = re.y + z + (Y - z - S.height) / 2, xe = [re];
        for (const [K, ie] of he) {
          const M = K === "left" || K === "right", G = ie.reduce((J, g) => J + fe(g, K), 0);
          let X = M ? re.y + z + (Y - z) / 2 - G / 2 : re.x + oe / 2 - G / 2;
          for (const J of ie) {
            const g = fe(J, K), T = X + g / 2;
            X += g;
            const N = J.label?.width ?? 0, j = J.label?.height ?? 0, F = Math.max(vt.length, M ? N + vt.labelRoom : j + vt.labelRoom), L = K === "right" || K === "bottom" ? 1 : -1, D = M ? { x: K === "right" ? re.x + oe : re.x, y: T } : { x: T, y: K === "bottom" ? re.y + Y : re.y }, se = M ? { x: D.x + L * F, y: T } : { x: T, y: D.y + L * F }, ce = J.incoming ? se : D, ye = J.incoming ? D : se, Ee = { x: (ce.x + ye.x) / 2, y: (ce.y + ye.y) / 2 }, He = ye.x - ce.x, bt = ye.y - ce.y, Re = Math.hypot(He, bt) || 1;
            let ue = null, Ze = null;
            J.label && (M ? (ue = { x: Ee.x - N / 2, y: Ee.y - jt.labelGap - j, width: N, height: j }, Ze = { ...ue, y: ue.y - J.label.statusRoom }) : (ue = { x: Ee.x + jt.labelGap, y: Ee.y - j / 2, width: N, height: j }, Ze = { ...ue, x: ue.x + J.label.statusRoom }));
            const Vt = {
              segments: [[ce, { x: ce.x + He / 3, y: ce.y + bt / 3 }, { x: ce.x + 2 * He / 3, y: ce.y + 2 * bt / 3 }, ye]],
              mid: Ee,
              axis: M ? "horizontal" : "vertical",
              label: ue,
              labelAside: Ze,
              start: ce,
              end: ye,
              endDirection: { x: He / Re, y: bt / Re }
            }, Pt = Cn.line;
            let yt, qe;
            if (M) {
              const sn = se.x + L * vt.nameGap;
              yt = { x: sn, y: T - Pt / 2, anchor: K === "right" ? "start" : "end" }, qe = { x: K === "right" ? sn : sn - J.nameWidth, y: T - Pt / 2, width: J.nameWidth, height: Pt };
            } else {
              const sn = K === "bottom" ? se.y + vt.nameGap : se.y - vt.nameGap - Pt;
              yt = { x: T, y: sn, anchor: "middle" }, qe = { x: T - J.nameWidth / 2, y: sn, width: J.nameWidth, height: Pt };
            }
            const xn = dt([
              { x: Math.min(ce.x, ye.x), y: Math.min(ce.y, ye.y), width: Math.abs(He), height: Math.abs(bt) },
              qe,
              ...Ze ? [Ze] : [],
              ...ue ? [ue] : []
            ]);
            xe.push(xn);
            const Dc = { edge: J.edge, owner: k, other: J.other, side: K, route: Vt, name: yt, nameRect: qe, bounds: xn };
            let Bn = u.get(J.edge);
            Bn || (Bn = /* @__PURE__ */ new Map(), u.set(J.edge, Bn)), Bn.set(k, Dc);
          }
        }
        h.set(k, { id: k, rect: re, title: z, prefix: _, bounds: dt(xe) }), f(Jt(k), k, S, W, B), p(k);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: s, edgeLabels: o, rects: l, frames: h, parts: d, stubs: u, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const lt = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, uc = 9, mi = 12, dc = 9, gi = { probe: 6 }, Lt = { node: 6, label: 3, glyph: dc }, bi = { node: 10, edge: 6 };
function $g(t, e, n) {
  const s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const o = ge.capRy;
      return {
        body: `M0 ${x(o)}A${x(e / 2)} ${x(o)} 0 0 1 ${x(e)} ${x(o)}V${x(n - o)}A${x(e / 2)} ${x(o)} 0 0 1 0 ${x(n - o)}Z`,
        detail: `M0 ${x(o)}A${x(e / 2)} ${x(o)} 0 0 0 ${x(e)} ${x(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: n - o - 1 },
        badge: { x: e, y: o },
        badgeAlign: "end",
        open: { x: e - 2, y: n - o - 1 },
        ring: s
      };
    }
    case "pipe": {
      const o = ge.pipeRx;
      return {
        body: `M${x(o)} 0H${x(e - o)}A${x(o)} ${x(n / 2)} 0 0 1 ${x(e - o)} ${x(n)}H${x(o)}A${x(o)} ${x(n / 2)} 0 0 1 ${x(o)} 0Z`,
        detail: `M${x(e - o)} 0A${x(o)} ${x(n / 2)} 0 0 0 ${x(e - o)} ${x(n)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: n - 3 },
        badge: { x: e - o * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: e - o * 0.4, y: n - 3 },
        ring: s
      };
    }
    case "person": {
      const o = De, r = e / 2, i = `M${x(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${x(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${x(r + o.headR)} ${o.headCy}Z`, a = x(r - o.shoulderHalf), c = x(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${x(r - o.curveCtrlX)} ${o.shoulderTop} ${x(r)} ${o.shoulderTop}C${x(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
      return {
        body: `${i}${l}`,
        detail: null,
        status: { x: r + o.statusDx, y: o.statusY },
        mark: { x: r + o.statusDx, y: o.markY },
        badge: { x: r + o.badgeDx, y: o.statusY },
        badgeAlign: "start",
        open: { x: r + o.openDx, y: o.markY },
        ring: { x: r - o.shoulderHalf, y: o.figureTop, width: 2 * o.shoulderHalf, height: o.shoulderBottom - o.figureTop }
      };
    }
    case "cloud": {
      const o = We, r = (n - o.base) * o.lobe, i = e - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), c = i / a;
      let l = `M${x(o.side)} ${x(n)}H${x(e - o.side)}A${x(r)} ${x(r)} 0 0 0 ${x(e - o.side)} ${x(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = e - o.side - (h + 1) * c;
        l += `A${x(c * o.bumpRadius)} ${x(c * o.bumpRadius)} 0 0 0 ${x(u)} ${x(o.base)}`;
      }
      return l += `A${x(r)} ${x(r)} 0 0 0 ${x(o.side)} ${x(n)}Z`, {
        body: l,
        detail: null,
        status: { x: o.side + 8, y: o.base - 3 },
        mark: { x: o.side + 8, y: n },
        badge: { x: e - o.side + 4, y: o.base - 2 },
        badgeAlign: "end",
        open: { x: e - o.side + 2, y: n },
        ring: s
      };
    }
    case "page": {
      const o = ge.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${x(e - o)}L${x(e)} ${x(o)}V${x(n - 4)}A4 4 0 0 1 ${x(e - 4)} ${x(n)}H4A4 4 0 0 1 0 ${x(n - 4)}Z`,
        detail: `M${x(e - o)} 0V${x(o)}H${x(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - o, y: 0 },
        badgeAlign: "end",
        open: { x: e, y: n },
        ring: s
      };
    }
    default:
      return { body: Mt(0, 0, e, n, uc), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: s };
  }
}
function Mg(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${x(s)} ${x(o)}) scale(${x(r)} ${x(i)}) translate(${x(-s)} ${x(-o)})` };
}
class Sg {
  constructor(e, n, s, o, r, i, a, c) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.frame = a, this.paths = $g(r, o.width, o.height), this.dx = (o.width - r.width) / 2, this.dy = r.shape === "person" ? 0 : (o.height - r.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = O(e, "g", { class: `rv-node rv-kind-${r.kind}`, "data-id": s, transform: Xe(o.x, o.y) }, n);
    const l = O(e, "g", {}, this.root);
    this.rings = new Gn(e, l), this.fill = O(e, "path", { class: "rv-body", d: this.paths.body }, this.root), a && (this.openFill = O(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = O(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = O(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let u = 0; u < 2; u++)
      this.outlines.push({
        closed: O(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? O(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = O(e, "line", { class: "rv-frame-rule" }, this.root)), r.glyph && (this.kind = nc(e, r.kind), this.root.appendChild(this.kind)), this.labelGroup = O(e, "g", {}, this.root), this.labels = [0, 1].map(() => new it(e, this.labelGroup, "rv-label", A.label, i.measure)), a && (this.prefix = new it(e, this.root, "rv-frame-prefix", A.frameTitle, i.measure)), this.subGroup = O(e, "g", {}, this.root);
    const h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new it(e, this.subGroup, h, r.subStyle, i.measure)), a && (this.open = Rm(e), this.root.appendChild(this.open), U(this.open, "transform", Xe(this.paths.open.x, this.paths.open.y))), this.mark = new ft(e, this.root, Ft, (u, d) => ({ element: tn(u, d), dots: [] })), a && (this.openMark = new ft(e, this.root, Ft, (u, d) => ({ element: tn(u, d), dots: [] }))), this.status = new ft(e, this.root, Ht, (u, d) => d === "idle" ? null : Zs(u, d)), this.badge = new Wn(e, this.root, i);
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
    let o = this.lineCache.get(s);
    return o === void 0 && (o = Ge(e, n ? this.box.subStyle : A.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(e, n) {
    const s = ic(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Ve(0, n.x, e), y: Ve(0, n.y, e), width: Ve(this.rect.width, n.width, e), height: Ve(this.rect.height, n.height, e) };
  }
  draw(e, n, s, o) {
    const r = e.visible * Gt(e);
    if (te(this.root, r), r <= 0) return;
    const i = this.local ? Ce(n) : 0, a = this.box, c = Qe(e.status, "off"), l = Qe(e.status, "error"), h = Qe(e.mark, "removed"), u = this.morphRect(i), d = Mt(u.x, u.y, u.width, u.height, Ve(uc, Ie.radius, i));
    if (this.openFill) {
      U(this.openFill, "d", d);
      for (const Y of this.outlines) Y.open && U(Y.open, "d", d);
    }
    const f = i > 0 ? 1 : 0;
    te(this.fill, (1 - c) * (1 - f)), this.openFill && te(this.openFill, f), U(this.hatch, "d", i > 0.5 ? d : this.paths.body), te(this.hatch, l), this.detail && te(this.detail, 1 - i), et(e.mark).forEach(([Y, re], W) => {
      const B = this.outlines[W];
      if (B) {
        if (B.mark !== Y) {
          B.mark = Y;
          const xe = `rv-outline${Y ? ` rv-m-${Y}` : ""}`;
          U(B.closed, "class", xe), B.open && U(B.open, "class", xe);
        }
        te(B.closed, re * (B.open ? 1 - f : 1)), B.open && te(B.open, re * f);
      }
    });
    const p = a.centred ? "middle" : "start";
    et(e.label).forEach(([Y, re], W) => {
      const B = this.labels[W];
      B && (B.set(Y, { x: 0, y: 0, anchor: p, width: a.textWidth, line: A.label.line }), B.opacity(re), B.strike(h), B.fill(c > 0 ? `color-mix(in srgb, var(--rv-text-3) ${x(c * 100)}%, var(--rv-text))` : null));
    });
    const m = this.textTop(e.label.to, e.sublabel.to), y = a.textX + this.dx;
    let b = y, k = m, S = 1;
    const v = A.frameTitle.size / A.label.size, w = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * v, $ = this.local, E = $ ? $.y + Ie.title / 2 : 0, _ = $ ? $.x + Ie.padX + Ie.statusGap + Ie.textGap : 0, R = o ? `${o}${_s}` : "", z = R ? this.env.measure.width(R, A.frameTitle) : 0;
    if ($ && this.frame) {
      const Y = Math.max(1, this.lines(e.label.to, !1)), re = _ + z + (a.centred ? w / 2 : 0), W = $.y + (this.frame.title - Y * A.label.line * v) / 2;
      b = Ve(y, re, i), k = Ve(m, W, i), S = Ve(1, v, i);
    }
    U(this.labelGroup, "transform", Xe(b, k, S)), this.kind && (U(this.kind, "transform", Xe(y - ge.glyph - ge.glyphGap, m + A.label.line / 2 - ge.glyph / 2)), te(this.kind, 1 - i));
    const C = m + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * A.label.line + ge.subGap);
    et(e.sublabel).forEach(([Y, re], W) => {
      const B = this.subs[W];
      B && (B.set(Y, { x: y, y: C, anchor: p, width: a.textWidth, line: a.subStyle.line }), B.opacity(re * (1 - i)));
    });
    const Q = Ce(2 * i - 1);
    if (this.prefix && $ && (this.prefix.set(R || null, { x: u.x + (_ - $.x), y: u.y + (Ie.title - A.frameTitle.line) / 2, anchor: "start", width: 1e5, line: A.frameTitle.line }), this.prefix.opacity(Q)), this.rule && this.frame) {
      const Y = u.y + this.frame.title;
      U(this.rule, "x1", u.x), U(this.rule, "x2", u.x + u.width), U(this.rule, "y1", Y), U(this.rule, "y2", Y), te(this.rule, Q);
    }
    const H = this.paths;
    this.open && te(this.open, 1 - i);
    const q = $ ? { x: $.x + Ie.padX + dc - 1, y: E } : H.status;
    this.status.draw(e.status, { x: Ve(H.status.x, q.x, i), y: Ve(H.status.y, q.y, i), scale: 1 }, s);
    const he = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * S, fe = a.centred ? b + he / 2 : b + he, ne = Ce(2 * i - 1);
    i > 0 && this.openMark ? (this.mark.draw(e.mark, { x: H.mark.x, y: H.mark.y, scale: 1 }, 0), te(this.mark.group, Ce(1 - 2 * i)), this.openMark.draw(e.mark, { x: fe + Ie.markGap, y: k + A.label.line * S / 2, scale: 1 }, 0), te(this.openMark.group, ne)) : (this.mark.draw(e.mark, { x: H.mark.x, y: H.mark.y, scale: 1 }, 0), te(this.mark.group, 1), this.openMark && te(this.openMark.group, 0));
    const oe = $ ? { x: $.x + $.width - Ie.badgeInset, y: E } : H.badge;
    this.badge.draw(e.badge, { x: Ve(H.badge.x, oe.x, i), y: Ve(H.badge.y, oe.y, i), scale: 1, align: i > 0.5 ? "end" : H.badgeAlign }), this.rings.draw(e.pulses, (Y) => i > 0 ? { d: Mt(u.x - Y, u.y - Y, u.width + 2 * Y, u.height + 2 * Y, Ie.radius + Y) } : Mg(H, Y));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = $t(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - Lt.glyph, y: this.rect.y + n.y - Lt.glyph, width: 2 * Lt.glyph, height: 2 * Lt.glyph });
    return e;
  }
}
class _g {
  constructor(e, n, s, o, r) {
    this.id = s, this.rects = o, this.root = O(e, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((i) => {
      const a = new Gn(e, O(e, "g", {}, this.root)), c = { x: i.x, y: i.y, width: i.width, height: i.height, rx: mi };
      O(e, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: O(e, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new it(e, this.root, "rv-group-label", A.groupLabel, r.measure));
      return { rect: i, outlines: l, labels: h, rings: a };
    }), this.mark = new ft(e, this.root, Ft, (i, a) => ({ element: tn(i, a), dots: [] })), this.badge = new Wn(e, this.root, r);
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
    return this.rects.map((e) => ({ x: e.x, y: e.y, width: Math.min(e.width, lt.padX * 2 + this.titleWidth + 2 * lt.markGap), height: lt.height }));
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
    const n = e.visible * Gt(e);
    if (te(this.root, n), n <= 0) return;
    const s = Qe(e.mark, "removed");
    for (const i of this.parts) {
      et(e.mark).forEach(([c, l], h) => {
        const u = i.outlines[h];
        u && (u.mark !== c && (u.mark = c, U(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), te(u.el, l));
      }), et(e.label).forEach(([c, l], h) => {
        const u = i.labels[h];
        u && (u.set(c, { x: i.rect.x + lt.padX, y: i.rect.y + lt.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * lt.padX), line: A.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(e.pulses, (c) => ({ d: Mt(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, mi + c) }));
    }
    const o = this.rect, r = o.y + lt.top + A.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + lt.padX + this.titleWidth + lt.markGap, y: r, scale: lt.markScale }, 0), this.badge.draw(e.badge, { x: o.x + o.width - lt.badgeInset, y: r, scale: 1, align: "end" });
  }
}
class Eg {
  constructor(e, n, s, o, r, i) {
    this.stub = s, this.line = new nr(e, n, s.edge, s.route, o, r, i, "rv-edge rv-stub"), this.name = new it(e, this.line.extra, "rv-stub-name", Cn, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, s) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: Cn.line });
  }
}
class zg {
  constructor(e, n, s) {
    this.env = s, this.root = O(e, "g", { class: "rv-packet" }, n), this.halo = O(e, "path", { class: "rv-packet-halo" }, this.root), this.shape = O(e, "path", { class: "rv-packet-shape" }, this.root), this.cross = O(e, "path", { class: "rv-packet-cross" }, this.root), this.text = O(e, "text", { "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, this.root);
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
    const s = e === "error" ? Fe.errorRoom : 0, o = Fe.height, r = sr(n, e, this.env.measure);
    this.width = r;
    const i = r / 2, a = Fe.dotWidth / 2;
    let c;
    if (e === "event") {
      const l = n === null ? i : 7;
      c = n === null ? `M0 ${-i}L${i} 0 0 ${i}${-i} 0Z` : `M${-i} 0L${-i + l} ${-o / 2}H${i - l}L${i} 0L${i - l} ${o / 2}H${-i + l}Z`;
    } else {
      const l = n === null ? Math.min(i, a) : o / 2;
      c = Mt(-i, -(n === null ? a : o / 2), r, n === null ? 2 * a : o, l);
    }
    if (U(this.shape, "d", c), U(this.halo, "d", c), U(this.text, "x", s / 2), this.text.textContent = n ?? "", e === "error") {
      const l = -i + 9;
      U(this.cross, "d", `M${x(l - 2.6)} -2.6L${x(l + 2.6)} 2.6M${x(l + 2.6)} -2.6L${x(l - 2.6)} 2.6`), te(this.cross, 1);
    } else te(this.cross, 0);
  }
}
class Og {
  constructor(e, n, s) {
    this.owner = s, this.root = O(e, "g", { class: "rv-level" }, n), this.groups = O(e, "g", {}, this.root), this.edges = O(e, "g", {}, this.root), this.nodes = O(e, "g", {}, this.root), this.frames = O(e, "g", {}, this.root), this.stubs = O(e, "g", {}, this.root), this.packets = O(e, "g", {}, this.root);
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
class Tg {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = fi(n.aspect), this.layout = hc(e.model, n.measure, this.aspect), this.element = O(s, "g", { class: "rv-scene rv-flow" });
    const o = O(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = O(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), O(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = O(s, "g", { class: "rv-world" }, this.element), this.content = O(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${r})`);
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
    const o = this.env.document, r = new Og(o, this.content, e);
    this.levels.set(e, r);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of s.groups) {
      const l = this.layout.rects.get(c), h = this.layout.parts.get(c) ?? (l ? [l] : []);
      h.length > 0 && this.groups.set(c, new _g(o, r.groups, c, h, this.env));
    }
    for (const c of s.edges) {
      const l = i?.layout.edges.get(c), h = this.model.get(c);
      if (!l || !h || !i) continue;
      const u = h.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new nr(o, r.edges, c, Zm(l, i.x, i.y), u, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, y] of f) p.set(m, new Eg(o, r.stubs, y, u, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of s.nodes) {
      const l = this.layout.rects.get(c), h = this.layout.nodes.get(c);
      if (!l || !h) continue;
      const u = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new Sg(o, u ? r.frames : r.nodes, c, l, h, this.env, u, n)), u && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return fi(e) === this.aspect;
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
    const o = Et(n.lasting);
    if (s.type === "node") {
      if (e === o) return this.frameBounds(e);
      const a = this.layout.rects.get(e);
      return a ? Le(a, bi.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(e);
    if (o !== null && In(this.model, e, n.lasting)) return this.stubs.get(e)?.get(o)?.stub.bounds;
    const r = this.edges.get(e);
    if (!r) return;
    const i = r.labelRect(n.objects.get(e)?.status);
    return Le(dt([...r.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), bi.edge);
  }
  bounds(e, n) {
    const s = this.state(n.step);
    if (e.kind === "all") {
      const i = Et(s.lasting);
      return { rect: i !== null ? this.frameBounds(i) : this.layout.top, scale: 1 };
    }
    if (e.kind === "open") return { rect: this.frameBounds(e.id), scale: 1 };
    const o = [], r = new Set(e.ids);
    for (const i of e.ids) {
      const a = this.rectOf(i, s);
      a && o.push(a);
    }
    for (const i of this.edges.keys()) {
      const a = this.model.get(i)?.ends;
      if (r.has(i) || !a || !r.has(a[0]) || !r.has(a[1]) || !s.drawn.has(i)) continue;
      const c = this.rectOf(i, s);
      c && o.push(c);
    }
    return o.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: dt(o), scale: 1 };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const o = this.state(n.step), r = Et(o.lasting);
    if (s.type === "edge") {
      if (r !== null && In(this.model, e, o.lasting)) {
        const h = this.stubs.get(e)?.get(r);
        if (!h) return;
        const u = h.line.labelRect(o.objects.get(e)?.status), d = h.stub.route.mid;
        return u ?? { x: d.x - 5, y: d.y - 5, width: 10, height: 10 };
      }
      const i = this.edges.get(e);
      if (!i) return;
      const a = i.geometry.mid, c = i.labelRect(o.objects.get(e)?.status), l = this.layout.edgeLabels.get(e)?.markRoom ?? 0;
      return c ? { ...c, x: c.x + l, width: Math.max(1, c.width - l) } : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
    }
    if (s.type === "group") return this.groups.get(e)?.titleRect() ?? this.layout.rects.get(e);
    if (e === r) {
      const i = this.layout.frames.get(e);
      if (i) return { x: i.rect.x, y: i.rect.y, width: i.rect.width, height: i.title };
    }
    return this.layout.rects.get(e);
  }
  obstacles(e) {
    const n = this.obstacleCache.get(e);
    if (n) return n;
    const s = this.state(e), o = Et(s.lasting), r = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c);
      if (c === o && l.frame) {
        r.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      r.push(Le(l.rect, Lt.node));
      const u = l.badgeRect(h?.badge ?? null);
      u && r.push(Le(u, 2)), r.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      s.drawn.has(c) && r.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c)?.status;
      if (o !== null && In(this.model, c, s.lasting)) {
        const d = this.stubs.get(c)?.get(o);
        if (!d) continue;
        const f = d.line.labelRect(h);
        f && r.push(Le(f, Lt.label)), r.push(Le(d.stub.nameRect, Lt.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const u = l.labelRect(h);
      u && r.push(Le(u, Lt.label)), i.push(l.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of s.moment.packets) {
      const l = sr(c.label, c.tone, this.env.measure), h = this.trackFor(e, `packet:${String(c.index)}`, c.hops, l);
      if (h)
        for (const u of h.hops) {
          const d = Math.max(8, l / 2);
          for (let f = u.lo; f <= u.hi + 0.01; f += d) {
            const p = u.line.at(u.line.length > 0 ? f / u.line.length : 0).point;
            r.push({ x: p.x - l / 2, y: p.y - Fe.height / 2, width: l, height: Fe.height });
          }
        }
    }
    const a = { rects: r, lines: i };
    return this.obstacleCache.set(e, a), a;
  }
  trackFor(e, n, s, o) {
    const r = `${String(e)}|${n}|${String(o)}`;
    if (this.tracks.has(r)) return this.tracks.get(r) ?? null;
    const i = [];
    let a = 0;
    const c = Fe.height;
    for (const h of s) {
      const u = h.edge === null ? void 0 : this.edges.get(h.edge);
      if (!u)
        return this.tracks.set(r, null), null;
      const d = h.forward ? u.geometry.samples : [...u.geometry.samples].reverse(), f = new tr(d), p = f.length, m = (S, v) => {
        const w = f.at(S / Math.max(1, p)).point, $ = f.at(v / Math.max(1, p)).point, E = Math.hypot($.x - w.x, $.y - w.y) || 1;
        return { x: ($.x - w.x) / E, y: ($.y - w.y) / E };
      }, y = (S) => Math.abs(S.x) * (o / 2) + Math.abs(S.y) * (c / 2) + Fe.clear;
      let b = y(m(0, Math.min(p, gi.probe))), k = p - y(m(p, Math.max(0, p - gi.probe)));
      k < b && (b = p / 2, k = p / 2), i.push({ line: f, lo: b, hi: k, start: a }), a += k - b;
    }
    const l = { hops: i, total: a, width: o };
    return this.tracks.set(r, l), l;
  }
  placePacket(e, n) {
    const s = e.hops[e.hops.length - 1];
    if (!s) return null;
    const o = (c, l) => c.line.at(c.line.length > 0 ? l / c.line.length : 0).point;
    if (n.still) return { point: o(s, s.hi), opacity: n.opacity };
    const r = n.fraction * e.total;
    let i = e.hops[0];
    for (const c of e.hops) r >= c.start - 1e-3 && (i = c);
    const a = Math.min(i.hi, i.lo + Math.max(0, r - i.start));
    return { point: o(i, a), opacity: n.opacity };
  }
  prefixOf(e, n) {
    return this.model.ancestors(e).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(_s);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, U(this.pattern, "patternTransform", `scale(${x(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [o, r] of this.groups) {
      const i = e.objects.get(o);
      i && r.draw(i);
    }
    for (const [o, r] of this.edges) {
      const i = e.objects.get(o);
      if (!i) continue;
      const a = e.forms.get(o);
      r.draw(i, e.highlight.get(o) ?? 0, a ? a.line : 1);
      const c = this.stubs.get(o);
      if (c)
        for (const [l, h] of c) {
          const u = h.stub.other;
          h.draw(i, a?.stubs.get(l) ?? 0, e.objects.get(u)?.label.to ?? this.model.get(u)?.label ?? u);
        }
    }
    for (const [o, r] of this.nodes) {
      const i = e.objects.get(o);
      i && r.draw(i, e.open.get(o) ?? 0, e.busyPhase, r.frame ? this.prefixOf(o, e) : "");
    }
    for (const [o, r] of this.levels)
      o !== null && U(r.root, "visibility", (e.open.get(o) ?? 0) > 0 ? null : "hidden");
    const s = /* @__PURE__ */ new Set();
    for (const o of e.packets) {
      const r = this.levels.get(o.level);
      if (!r) continue;
      let i = r.packetViews.get(o.key);
      i || (i = new zg(this.env.document, r.packets, this.env), r.packetViews.set(o.key, i)), i.setup(o.tone, o.label);
      const a = this.trackFor(e.step, o.key, o.hops, i.width), c = a ? this.placePacket(a, o) : null;
      c && (U(i.root, "transform", Xe(c.point.x, c.point.y)), te(i.root, c.opacity), s.add(i));
    }
    for (const o of this.levels.values()) for (const r of o.packetViews.values()) s.has(r) || te(r.root, 0);
  }
  destroy() {
    this.element.remove();
  }
}
class Pg {
  constructor(e) {
    this.scene = e, this.model = new er(e), this.machine = new wn(this.model.index, e.steps, Ya(this.model));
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
  frame(e, n, s, o) {
    return e < 0 ? ti(this.model, this.machine, -1, 0, o, !1) : Em(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return ti(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Tg(this, e);
  }
}
const Oe = {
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
function fc(t) {
  return Math.max(Oe.titleMin, Math.min(Oe.titleMax, t * Oe.titleShare - Oe.titleX));
}
function Ag(t, e, n) {
  return Ge(t, A.title, fc(e), n).length * A.title.line;
}
function Un(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, Ag(o, e, n));
  return s > 0 ? Math.max(0, Oe.titleY + s + Oe.titleGap - le.pad / 2) : 0;
}
const Sn = /* @__PURE__ */ new Map(), Rg = 64;
function Ig(t) {
  const e = JSON.stringify(t), n = Sn.get(e);
  if (n) return n;
  const s = Cg(t);
  if (Sn.size >= Rg) {
    const o = Sn.keys().next().value;
    o !== void 0 && Sn.delete(o);
  }
  return Sn.set(e, s), s;
}
function yi(t, e, n) {
  const s = le.minText / ac;
  return {
    width: (t * s + 2 * le.pad) / le.width * Ue.width,
    height: (e * s + 2 * le.pad + n) / le.height * Ue.height
  };
}
function Cg(t) {
  const e = new er(t), n = hc(e, Ms, xo), s = Un(t.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), le.width, Ms), o = (d) => Math.max(d.width / Ue.width, d.height / Ue.height);
  let r = yi(n.top.width, n.top.height, s), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of t.steps) if (typeof d.open == "string") for (const f of [...e.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = yi(f.bounds.width, f.bounds.height, s);
    o(p) > o(r) && (r = p, i = `the inside of "${d}"`);
  }
  const c = [...e.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${we(c)})` : "", u = [...e.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: r.width,
    height: r.height,
    narrower: `Make ${i} narrower: shorten the longest labels${l}, leave out nodes and edges the story does not need${u}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${i} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function Zn(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function jg(t) {
  return Zn({ ...t, id: t.id ?? Bp(t.from, t.to), style: t.style ?? "sync" });
}
function Lg(t) {
  return Zn({ ...t });
}
function Ng(t) {
  const { inside: e, ...n } = t, s = Zn({ ...n });
  return e && (s.inside = pc(e)), s;
}
function pc(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(Ng),
    edges: (t.edges ?? []).map(jg),
    groups: (t.groups ?? []).map(Lg)
  };
}
function Zg(t) {
  const { send: e, ...n } = t, s = Zn({ ...n });
  return e && (s.send = e.map((o) => Zn({ ...o, tone: o.tone ?? "request" }))), s;
}
function Dg(t) {
  const e = pc(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(Zg)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const mc = [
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
], Fg = ["sync", "async", "data"], gc = ["right", "down"], Gg = ["request", "response", "event", "data", "error"], bc = Je({
  id: mt.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: st,
  to: st,
  label: Bt.optional(),
  style: gt(Fg).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: Fn().optional(),
  ...nn
}), yc = Je({
  id: mt,
  label: Bt,
  hidden: Fn().optional(),
  ...nn
}), vc = Je({
  id: mt,
  kind: gt(mc),
  label: Bt,
  sublabel: Bo.optional(),
  group: mt.optional().describe("Id of a group on the same level"),
  hidden: Fn().optional(),
  get inside() {
    return Wg.optional();
  },
  ...nn
}), Wg = Je({
  direction: gt(gc).optional(),
  get nodes() {
    return $e(vc).min(1).max(V.nodesPerLevel.hard);
  },
  edges: $e(bc).max(V.edgesPerLevel.hard).optional(),
  groups: $e(yc).max(V.groupsPerLevel.hard).optional()
}), Ug = Je({
  path: $e(st).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: tt().min(1).max(V.packetLabel.hard).optional(),
  tone: gt(Gg).optional(),
  with: bn("previous").optional().describe("Start together with the packet before it")
}), Hg = {
  direction: gt(gc).optional(),
  nodes: $e(vc).min(1).max(V.nodesPerLevel.hard),
  edges: $e(bc).max(V.edgesPerLevel.hard).optional(),
  groups: $e(yc).max(V.groupsPerLevel.hard).optional()
}, Bg = {
  send: $e(Ug).max(V.packetsPerStep.hard).optional(),
  open: tt().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, Vg = Jo("flow", Hg, Bg), Jg = 3, qg = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${Jg * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${A.packet.size}px; font-weight: ${A.packet.weight}; }
`, Yg = qo({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: Vg,
  css: qg,
  normalise: Dg,
  check: (t, e, n) => {
    _m(t, e, n);
  },
  size: (t) => Ig(t),
  engine: (t) => new Pg(t)
}), Kg = [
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
], Xg = [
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
], Qg = 0.63;
function vi(t) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const [s, o] of t) {
    for (const r of o) e.set(r, s);
    n = Math.max(n, s);
  }
  return { widths: e, widest: n };
}
const wi = { regular: vi(Kg), bold: vi(Xg) }, xi = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * Qg;
    const { widths: n, widest: s } = e.weight >= 600 ? wi.bold : wi.regular;
    let o = 0;
    for (const r of t) o += n.get(r) ?? s;
    return o * e.size;
  }
}, pe = {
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
}, wc = {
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
}, ko = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function eb(t) {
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
const xc = {
  normal: { minWidth: pe.minWidth, maxText: pe.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 }
}, tb = 9;
function nb(t, e) {
  const n = tb + pe.badgeGap;
  switch (t) {
    case "cylinder":
      return e - 8 + 2 + n;
    case "pipe":
      return e - 4.4 + pe.pipeRx * 0.7 + n;
    case "person":
      return 2 * (e + wc.badgeDx - 16);
    case "cloud":
      return e + ko.side - 8 + ko.side + 8 + n;
    case "page":
      return e + pe.fold - 8 + n;
    default:
      return e - 8 + n;
  }
}
function sb(t, e, n, s = xc.normal, o = []) {
  const r = eb(t);
  let i = 0, a = 1;
  for (const S of e) {
    let v = Ge(S, A.label, s.maxText, n);
    for (let w = 1; v.length > pe.maxLines && w <= pe.widen; w++) v = Ge(S, A.label, s.maxText * (1 + w / pe.widen), n);
    a = Math.max(a, v.length), i = Math.max(i, Tt(v, A.label, n));
  }
  i = Math.ceil(i);
  const c = a * A.label.line, l = r !== "person", h = l ? pe.glyph + pe.glyphGap : 0;
  let u = pe.padX, d = pe.padX, f = pe.padY, p = pe.padY;
  r === "cylinder" ? (f = pe.capRy * 2 + 7, p = 9) : r === "pipe" ? (u = pe.pipeRx * 2 + 6, d = pe.pipeRx + 12) : r === "cloud" ? (u = 22, d = 22, f = 15, p = 15) : r === "page" ? d = pe.padX + 4 : r === "person" && (f = 8 + pe.figure + 6, p = 6, u = 8, d = 8);
  const m = Math.max(0, ...o.map((S) => $t(S, n)));
  m > 0 && (r === "box" || r === "page") && (f = Math.max(f, pe.badgeClear)), m > 0 && r === "pipe" && (f = Math.max(f, pe.pipeBadgeClear));
  let y = u + h + i + d, b = f + c + p;
  r === "person" ? y = Math.max(y, pe.personWidth) : y = Math.max(y, s.minWidth), m > 0 && (y = Math.max(y, Math.ceil(nb(r, m)))), r !== "person" && (b = Math.max(b, pe.minHeight + (r === "cylinder" ? 8 : 0))), y = Math.ceil(y / 2) * 2, b = Math.ceil(b / 2) * 2;
  const k = r === "person" ? (y - i) / 2 : u + (y - u - d - h - i) / 2;
  return {
    shape: r,
    kind: t,
    width: y,
    height: b,
    glyph: l,
    textX: r === "person" ? y / 2 : k + h,
    textTop: f,
    textBottom: b - p,
    textWidth: i,
    centred: r === "person"
  };
}
function ob(t) {
  const e = t.width, n = t.height, s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const o = pe.capRy;
      return {
        body: `M0 ${x(o)}A${x(e / 2)} ${x(o)} 0 0 1 ${x(e)} ${x(o)}V${x(n - o)}A${x(e / 2)} ${x(o)} 0 0 1 0 ${x(n - o)}Z`,
        detail: `M0 ${x(o)}A${x(e / 2)} ${x(o)} 0 0 0 ${x(e)} ${x(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: n - o - 1 },
        badge: { x: e, y: o },
        badgeAlign: "end",
        ring: s
      };
    }
    case "pipe": {
      const o = pe.pipeRx;
      return {
        body: `M${x(o)} 0H${x(e - o)}A${x(o)} ${x(n / 2)} 0 0 1 ${x(e - o)} ${x(n)}H${x(o)}A${x(o)} ${x(n / 2)} 0 0 1 ${x(o)} 0Z`,
        detail: `M${x(e - o)} 0A${x(o)} ${x(n / 2)} 0 0 0 ${x(e - o)} ${x(n)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: n - 3 },
        badge: { x: e - o * 0.4, y: 2 },
        badgeAlign: "end",
        ring: s
      };
    }
    case "person": {
      const o = wc, r = e / 2, i = `M${x(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${x(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${x(r + o.headR)} ${o.headCy}Z`, a = x(r - o.shoulderHalf), c = x(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${x(r - o.curveCtrlX)} ${o.shoulderTop} ${x(r)} ${o.shoulderTop}C${x(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
      return {
        body: `${i}${l}`,
        detail: null,
        status: { x: r + o.statusDx, y: o.statusY },
        mark: { x: r + o.statusDx, y: o.markY },
        badge: { x: r + o.badgeDx, y: o.statusY },
        badgeAlign: "start",
        ring: { x: r - o.shoulderHalf, y: o.figureTop, width: 2 * o.shoulderHalf, height: o.shoulderBottom - o.figureTop }
      };
    }
    case "cloud": {
      const o = ko, r = (n - o.base) * o.lobe, i = e - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), c = i / a;
      let l = `M${x(o.side)} ${x(n)}H${x(e - o.side)}A${x(r)} ${x(r)} 0 0 0 ${x(e - o.side)} ${x(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = e - o.side - (h + 1) * c;
        l += `A${x(c * o.bumpRadius)} ${x(c * o.bumpRadius)} 0 0 0 ${x(u)} ${x(o.base)}`;
      }
      return l += `A${x(r)} ${x(r)} 0 0 0 ${x(o.side)} ${x(n)}Z`, {
        body: l,
        detail: null,
        status: { x: o.side + 8, y: o.base - 3 },
        mark: { x: o.side + 8, y: n },
        badge: { x: e - o.side, y: 0 },
        badgeAlign: "end",
        ring: s
      };
    }
    case "page": {
      const o = pe.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${x(e - o)}L${x(e)} ${x(o)}V${x(n - 4)}A4 4 0 0 1 ${x(e - 4)} ${x(n)}H4A4 4 0 0 1 0 ${x(n - 4)}Z`,
        detail: `M${x(e - o)} 0V${x(o)}H${x(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - o, y: 0 },
        badgeAlign: "end",
        ring: s
      };
    }
    default:
      return { body: Mt(0, 0, e, n, pe.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const ds = { gap: 32, compactGap: 20, narrowGap: 12, badgeClear: 20 }, Pe = {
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
}, rb = [60, 80, 110, 150, 200, 260], rs = 10, ib = Math.min(A.label.size, A.edgeLabel.size), Es = le.minText / ib, ki = 1.25, $o = 16 / 9, ab = 0.95, cb = 0.99;
function $i(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / $o) / Math.log(ki));
  return $o * ki ** Math.max(-8, Math.min(8, e));
}
function kc(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function lb(t, e) {
  return t.get(e)?.change !== null || t.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
}
function hb(t, e) {
  return t.scene.steps.some((n) => {
    const s = n.set?.[e]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function ub(t, e, n, s) {
  let o = 0, r = 1;
  for (const c of kc(t, e)) {
    const l = Ge(c, A.edgeLabel, n, s);
    r = Math.max(r, l.length), o = Math.max(o, Tt(l, A.edgeLabel, s));
  }
  const i = lb(t, e) ? Pe.markRoom : 0, a = Math.ceil(o);
  return { width: a + i + 2, height: r * A.edgeLabel.line, textWidth: a, markRoom: i, statusRoom: hb(t, e) ? Pe.statusRoom : 0 };
}
function is(t, e) {
  return [t, { x: t.x + (e.x - t.x) / 3, y: t.y + (e.y - t.y) / 3 }, { x: t.x + 2 * (e.x - t.x) / 3, y: t.y + 2 * (e.y - t.y) / 3 }, e];
}
function Mi(t, e, n) {
  return [t, { x: t.x + (e.x - t.x) * 0.5523, y: t.y + (e.y - t.y) * 0.5523 }, { x: n.x + (e.x - n.x) * 0.5523, y: n.y + (e.y - n.y) * 0.5523 }, n];
}
function Si(t, e) {
  return Pe.loopWidth + Pe.loopLabelGap + t.statusRoom + t.width + e;
}
function db(t, e) {
  return t ? Math.max(Pe.loopHeight, e.height) : e.statusRoom + e.height + Pe.labelGap;
}
const fb = [
  { name: "narrow", gap: ds.narrowGap, pad: Pe.narrowPad },
  { name: "compact", gap: ds.compactGap, pad: Pe.pad },
  { name: "normal", gap: ds.gap, pad: Pe.pad }
];
function _i(t, e) {
  const n = /* @__PURE__ */ new Set();
  for (const s of t.scene.steps) {
    const o = s.set?.[e]?.badge;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function pb(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map(), i = (c, l) => {
    s[c] = Math.max(s[c] ?? 0, l);
  }, a = [];
  for (const c of t.scene.messages) {
    const l = n.get(c.from), h = n.get(c.to), u = e.get(c.id);
    if (l === void 0 || h === void 0 || !u || l === h || r.has(c.id)) continue;
    const d = u.width + 2 * o;
    if (Math.abs(h - l) === 1) {
      const f = Math.min(l, h);
      r.set(c.id, f), i(f, d);
    } else a.push({ id: c.id, from: l, to: h, width: d });
  }
  for (const c of a) {
    const l = Math.min(c.from, c.to), h = Math.max(c.from, c.to), u = Array.from({ length: h - l }, (f, p) => c.from < c.to ? l + p : h - 1 - p);
    let d = u[0] ?? l;
    for (const f of u) (s[f] ?? 0) > (s[d] ?? 0) && (d = f);
    r.set(c.id, d), i(d, c.width);
  }
  return r;
}
function mb(t, e, n, s, o) {
  const r = t.scene, i = xc[s.name], a = s.pad, c = r.participants.map((z) => sb(z.kind, kc(t, z.id), e, i, _i(t, z.id))), l = new Map(r.messages.map((z) => [z.id, ub(t, z.id, n, e)])), h = /* @__PURE__ */ new Map();
  r.participants.forEach((z, C) => {
    h.has(z.id) || h.set(z.id, C);
  });
  const u = c.length, d = r.participants.map((z) => _i(t, z.id).length > 0), f = Array.from({ length: Math.max(0, u - 1) }, (z, C) => ((c[C]?.width ?? 0) + (c[C + 1]?.width ?? 0)) / 2 + Math.max(s.gap, d[C] ? ds.badgeClear : 0)), p = new Array(u).fill(0);
  for (const z of r.messages) {
    const C = h.get(z.from), Q = l.get(z.id);
    if (C === void 0 || !Q || z.from !== z.to) continue;
    const H = Si(Q, a);
    C + 1 < u && (f[C] = Math.max(f[C] ?? 0, H)), p[C] = Math.max(p[C] ?? 0, H);
  }
  const m = pb(t, l, h, f, a), y = [];
  for (let z = 0; z < u; z++) y.push(z === 0 ? (c[0]?.width ?? 0) / 2 : (y[z - 1] ?? 0) + (f[z - 1] ?? 0));
  const b = Math.max(0, ...c.map((z) => z.height)), k = /* @__PURE__ */ new Map();
  r.participants.forEach((z, C) => {
    const Q = c[C];
    if (!Q || k.has(z.id)) return;
    const H = y[C] ?? 0, q = { x: H - Q.width / 2, y: b - Q.height, width: Q.width, height: Q.height };
    k.set(z.id, { box: Q, rect: q, x: H, lifeline: { top: b, bottom: b } });
  });
  let S = b + Pe.firstGap;
  const v = /* @__PURE__ */ new Map();
  let w = b;
  for (const z of r.messages) {
    const C = l.get(z.id), Q = h.get(z.from), H = h.get(z.to);
    if (!C || Q === void 0 || H === void 0 || v.has(z.id)) continue;
    const q = y[Q] ?? 0, he = y[H] ?? 0, fe = db(Q === H, C);
    if (Q === H) {
      const ne = S + (fe - Pe.loopHeight) / 2, oe = ne + Pe.loopHeight, Y = q + Pe.loopWidth, re = Pe.corner, W = [
        is({ x: q, y: ne }, { x: Y - re, y: ne }),
        Mi({ x: Y - re, y: ne }, { x: Y, y: ne }, { x: Y, y: ne + re }),
        is({ x: Y, y: ne + re }, { x: Y, y: oe - re }),
        Mi({ x: Y, y: oe - re }, { x: Y, y: oe }, { x: Y - re, y: oe }),
        is({ x: Y - re, y: oe }, { x: q, y: oe })
      ], B = { x: Y + Pe.loopLabelGap, y: ne + Pe.loopHeight / 2 - C.height / 2, width: C.width, height: C.height };
      v.set(z.id, {
        id: z.id,
        self: !0,
        from: q,
        to: q,
        gap: Q + 1 < u ? Q : null,
        y: ne,
        route: {
          segments: W,
          mid: { x: Y, y: (ne + oe) / 2 },
          axis: "vertical",
          label: B,
          labelAside: { ...B, x: B.x + C.statusRoom },
          end: { x: q, y: oe },
          endDirection: { x: -1, y: 0 },
          start: { x: q, y: ne }
        },
        label: C,
        band: { x: q, y: Math.min(ne, B.y), width: Si(C, a), height: Math.max(oe, B.y + B.height) - Math.min(ne, B.y) }
      }), w = Math.max(oe, B.y + B.height);
    } else {
      const ne = S + fe, oe = m.get(z.id) ?? Math.min(Q, H), Y = { x: ((y[oe] ?? q) + (y[oe + 1] ?? he)) / 2, y: ne }, re = { x: Y.x - C.width / 2, y: ne - Pe.labelGap - C.height, width: C.width, height: C.height };
      v.set(z.id, {
        id: z.id,
        self: !1,
        from: q,
        to: he,
        gap: oe,
        y: ne,
        route: {
          segments: [is({ x: q, y: ne }, { x: he, y: ne })],
          mid: Y,
          axis: "horizontal",
          label: re,
          labelAside: { ...re, y: re.y - C.statusRoom },
          end: { x: he, y: ne },
          endDirection: { x: Math.sign(he - q), y: 0 },
          start: { x: q, y: ne }
        },
        label: C,
        band: { x: Math.min(q, he), y: S, width: Math.abs(he - q), height: fe }
      }), w = ne;
    }
    S += fe + Pe.rowGap;
  }
  const $ = v.size > 0 ? w + Pe.lastGap : b + Pe.emptyLifeline;
  for (const z of k.values()) z.lifeline = { top: z.rect.y + z.rect.height, bottom: $ };
  let E = 1 / 0, _ = -1 / 0;
  for (const z of k.values())
    E = Math.min(E, z.rect.x), _ = Math.max(_, z.rect.x + z.rect.width);
  p.forEach((z, C) => {
    z > 0 && (_ = Math.max(_, (y[C] ?? 0) + z));
  }), Number.isFinite(E) || (E = 0, _ = 0);
  const R = { x: E - rs, y: -rs, width: _ - E + 2 * rs, height: $ + rs };
  return { width: R.width, height: R.height, layout: { aspect: o, wrap: n, style: s.name, heads: k, messages: v, top: R } };
}
function gb(t, e, n) {
  const s = n >= le.width / le.height, o = s ? le.width : le.height * n, r = s ? le.width / n : le.height;
  return Math.min(le.maxScale, (o - 2 * le.pad) / Math.max(1, t), (r - 2 * le.pad) / Math.max(1, e));
}
function $c(t, e, n) {
  const s = fb.flatMap((c) => rb.map((l) => mb(t, e, l, c, n))), o = s.map((c) => gb(c.width, c.height, n)), r = Math.max(...o), i = r >= Es ? Math.max(Es, r * ab) : r * cb;
  let a = s[0];
  return s.forEach((c, l) => {
    (o[l] ?? 0) >= i && (a = c);
  }), a.layout;
}
const bb = [
  { name: "participant", line: !1, hideable: !0, patch: { status: Ht, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: Ho, badge: !1, label: !0, sublabel: !1 } }
];
class or {
  constructor(e) {
    this.scene = e;
    let n = 0;
    e.participants.forEach((s, o) => {
      this.columns.has(s.id) || this.columns.set(s.id, o), this.index.add({
        id: s.id,
        type: "participant",
        order: n++,
        path: ["participants", o],
        containers: [],
        ends: null,
        label: s.label,
        sublabel: null,
        hidden: s.hidden ?? !1,
        change: s.change ?? null,
        kind: s.kind,
        style: null,
        row: -1,
        column: o,
        participant: s
      });
    }), e.messages.forEach((s, o) => {
      this.rows.has(s.id) || this.rows.set(s.id, o), this.index.add({
        id: s.id,
        type: "message",
        order: n++,
        path: ["messages", o],
        containers: [],
        ends: [s.from, s.to],
        label: s.label,
        sublabel: null,
        hidden: !1,
        change: s.change ?? null,
        kind: null,
        style: s.style,
        row: o,
        column: -1,
        message: s
      });
    }), this.index.seal();
    for (const s of this.index.objects.values()) (s.type === "participant" ? this.participants : this.messages).push(s.id);
  }
  scene;
  index = new Qo(bb);
  participants = [];
  messages = [];
  rows = /* @__PURE__ */ new Map();
  columns = /* @__PURE__ */ new Map();
  get objects() {
    return this.index.objects;
  }
  get(e) {
    return this.index.get(e);
  }
  isMessage(e) {
    return this.index.get(e)?.type === "message";
  }
  rowOf(e) {
    return this.rows.get(e) ?? -1;
  }
  columnOf(e) {
    return this.columns.get(e) ?? -1;
  }
  reach(e) {
    if (e === "start") return 0;
    if (e === "end") return this.scene.messages.length;
    const n = this.rows.get(e);
    return n === void 0 ? 0 : n + 1;
  }
}
const _n = /* @__PURE__ */ new Map(), yb = 64;
function vb(t, e, n) {
  return {
    width: (t * Es + 2 * le.pad) / le.width * Ue.width,
    height: (e * Es + 2 * le.pad + n) / le.height * Ue.height
  };
}
function wb(t) {
  const e = [...t].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${we(e)})` : "";
}
function xb(t) {
  const e = new or(t), n = $c(e, xi, $o), s = Un(t.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), le.width, xi), o = vb(n.top.width, n.top.height, s), r = wb(t.messages.map((a) => a.label)), i = t.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${r} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(i)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(t.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function kb(t) {
  const e = JSON.stringify(t), n = _n.get(e);
  if (n) return n;
  const s = xb(t);
  if (_n.size >= yb) {
    const o = _n.keys().next().value;
    o !== void 0 && _n.delete(o);
  }
  return _n.set(e, s), s;
}
const $b = mc, Mb = ["sync", "async", "reply"], Mo = ["start", "end"], zs = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, Sb = Je({
  id: mt,
  kind: gt($b),
  label: Bt,
  hidden: Fn().optional(),
  ...nn
}), _b = Je({
  id: mt,
  from: st.describe("Id of the participant that sends the message"),
  to: st.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: Bt,
  style: gt(Mb).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...nn
}), Eb = {
  participants: $e(Sb).min(1).max(zs.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: $e(_b).max(zs.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, zb = {
  at: tt().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, Ob = Jo("sequence", Eb, zb);
function Ei(t, e) {
  return { at: e, reached: t.reach(e) };
}
function Tb(t, e, n) {
  return t.messages.filter((s) => {
    const o = t.rowOf(s);
    return o >= e.reached && o < n.reached;
  });
}
function Pb(t, e) {
  const n = t.get(e);
  if (!n?.ends || !t.isMessage(e)) return;
  const s = new Map(t.participants.map((h) => [h, t.get(h)?.hidden ?? !1]));
  let o = 0, r = !1;
  const i = /* @__PURE__ */ new Set();
  for (const h of t.scene.steps) {
    h.at !== void 0 && (o = t.reach(h.at));
    for (const u of h.show ?? []) s.has(u) && s.set(u, !1);
    for (const u of h.hide ?? []) s.has(u) && s.set(u, !0);
    if (!(t.rowOf(e) >= o)) {
      r = !0;
      for (const u of new Set(n.ends)) s.get(u) && i.add(u);
    }
  }
  const a = i.size > 0 ? `show the ${i.size === 1 ? "participant" : "participants"} ${we([...i])} with "show"` : "";
  if (r) return a || void 0;
  const c = `move the cursor to it with "at": ${Z(e)}`, l = [...new Set(n.ends)].filter((h) => t.get(h)?.hidden === !0);
  return l.length > 0 ? `${c} and show ${we(l)} with "show"` : c;
}
function Mc(t) {
  return {
    initial: () => Ei(t, "start"),
    lasting: (e, n) => n.at === void 0 ? e : Ei(t, n.at),
    moment: () => null,
    gate: (e, n) => !t.isMessage(e) || t.rowOf(e) < n.reached,
    gateReason: (e, n) => {
      if (!(!t.isMessage(e) || t.rowOf(e) < n.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${Z(n.lasting.at)})`;
    },
    gateHint: (e) => Pb(t, e),
    nameable: (e, n) => {
      if (!(n !== "show" && n !== "hide" || !t.isMessage(e)))
        return {
          message: `${Z(e)} is a message, which ${Z(n)} does not take.`,
          hint: n === "show" ? `Messages are drawn by the cursor: use "at": ${Z(e)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (e, n) => {
      const { prev: s, cur: o } = e;
      return Tb(t, s.lasting, o.lasting).filter((r) => o.drawn.has(r)).map((r) => ({
        id: `message:${r}`,
        kind: "message",
        targets: [r],
        stepOrder: n.at === r ? 0 : 1 / 0,
        sceneOrder: t.index.order(r),
        timing: { at: "message", duration: ve.message, arrives: r }
      }));
    }
  };
}
const zi = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function Ab(t, e) {
  if (typeof t != "object" || t === null || Array.isArray(t)) return t;
  const n = t.messages;
  if (!Array.isArray(n)) return t;
  let s = !1;
  const o = n.map((r, i) => {
    if (typeof r != "object" || r === null || Array.isArray(r) || !Object.prototype.hasOwnProperty.call(r, "hidden")) return r;
    s = !0, e.error(["messages", i, "hidden"], zi.message, zi.hint);
    const { hidden: a, ...c } = r;
    return c;
  });
  return s ? { ...t, messages: o } : t;
}
function Rb(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${Z(o.id)} is already used at ${Dn(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  Ct(n, ["participants"], e.participants.length, zs.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), Ct(n, ["messages"], e.messages.length, zs.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences."), e.participants.length === 1 && n.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  const s = e.participants.map((o) => o.id);
  e.participants.forEach((o, r) => Kt(n, ["participants", r], o)), e.messages.forEach((o, r) => {
    const i = ["messages", r];
    Kt(n, i, o), Mo.includes(o.id) && n.error([...i, "id"], `A message cannot have the id ${Z(o.id)}: "at": ${Z(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${Z(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const c = o[a], l = t.get(c);
      l ? l.type !== "participant" && n.error([...i, a], `${Z(c)} is ${en(l.type)}, not a participant.`, `"from" and "to" name participants: ${we(s)}.`) : n.error([...i, a], `No participant with id ${Z(c)}.`, at(c, s) ?? `Participants: ${we(s)}.`);
    }
  });
}
class Ib {
  constructor(e, n) {
    this.model = e, this.refs = n;
  }
  model;
  refs;
  check(e) {
    const n = this.model.scene.steps[e];
    n && (this.refs.checkCommon(e, n), n.at !== void 0 && this.checkCursor(["steps", e, "at"], n.at));
  }
  checkCursor(e, n) {
    if (Mo.includes(n)) return;
    const s = this.refs.sink, o = this.model.messages, r = this.model.get(n), i = o.length > 0 ? `"at" takes "start", "end" or a message id: ${we(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!r) {
      const a = at(n, [...Mo, ...o]);
      s.error(e, `No message with id ${Z(n)}.`, a ? `${a} ${i}` : i);
      return;
    }
    if (r.type !== "message") {
      const a = o.filter((c) => this.model.get(c)?.ends?.includes(n));
      s.error(e, `${Z(n)} is ${en(r.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${Z(n)}: ${we(a)}. Use one of them, "start" or "end".` : i);
    }
  }
}
function Cb(t, e) {
  const n = e.sink, s = new or(t);
  Rb(s, t, n), je(n, ["title"], t.title, V.sceneTitle, "The title"), je(n, ["summary"], t.summary, V.summary, "The summary"), Yo(n, t.steps.length, e.inDeck);
  const o = new wn(s.index, t.steps, Mc(s)), r = new Ib(s, o.refs(n));
  return t.steps.forEach((i, a) => r.check(a)), { model: s, states: o.states };
}
function jb(t, e, n) {
  if (n !== "full") return !1;
  const s = t.state(e);
  if (s.pulse.length > 0) return !0;
  for (const [o, r] of s.objects) if (r.status === "busy" && s.drawn.has(o)) return !0;
  return !1;
}
function Lb(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.objectFrames(n, i, o, r, (l, h) => h ? Ke(o.byId.get(`message:${l}`), i) : 1), c = /* @__PURE__ */ new Map();
  if (r === "full")
    for (const l of t.messages) {
      const h = o.byId.get(`message:${l}`), u = a.get(l);
      !h || !u || u.entering !== "appear" || (c.set(l, Xt(Ke(h, i))), a.set(l, { ...u, visible: 1 }));
    }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: jb(e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: a,
    drawing: c,
    busyPhase: Xo(i, r)
  };
}
function Oi(t, e, n, s, o) {
  const r = t.settled(e, n, s, o);
  return { common: r.common, step: e, t: 0, motion: s, objects: r.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const Nb = 9, hn = { head: 6, label: 3, glyph: Nb }, Ti = { head: 10, message: 6 }, wt = { side: 22, above: 34, below: 26 };
function Zb(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${x(s)} ${x(o)}) scale(${x(r)} ${x(i)}) translate(${x(-s)} ${x(-o)})` };
}
function Db(t, e) {
  const n = { x: t.x - e.x * (be.length + be.back), y: t.y - e.y * (be.length + be.back) }, s = { x: t.x - e.x * (be.length + 1), y: t.y - e.y * (be.length + 1) }, o = { x: -e.y, y: e.x }, r = { x: n.x + o.x * be.half, y: n.y + o.y * be.half }, i = { x: n.x - o.x * be.half, y: n.y - o.y * be.half };
  return `M${x(r.x)} ${x(r.y)}L${x(t.x)} ${x(t.y)}L${x(i.x)} ${x(i.y)}M${x(s.x)} ${x(s.y)}L${x(t.x)} ${x(t.y)}`;
}
class Fb {
  constructor(e, n, s, o, r, i, a) {
    this.id = o, this.placed = r, this.env = i;
    const { box: c, rect: l } = r;
    this.paths = ob(c), this.lifeline = O(e, "line", { class: "rv-lifeline", "data-id": o, x1: r.x, x2: r.x, y1: r.lifeline.top, y2: r.lifeline.bottom }, s), this.root = O(e, "g", { class: `rv-node rv-participant rv-kind-${c.kind}`, "data-id": o, transform: Xe(l.x, l.y) }, n), this.rings = new Gn(e, O(e, "g", {}, this.root)), this.fill = O(e, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = O(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && O(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: O(e, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    c.glyph && (this.kind = nc(e, c.kind), this.root.appendChild(this.kind));
    const h = O(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new it(e, h, "rv-label", A.label, i.measure)), this.mark = new ft(e, this.root, Ft, (u, d) => ({ element: tn(u, d), dots: [] })), this.status = new ft(e, this.root, Ht, (u, d) => d === "idle" ? null : Zs(u, d)), this.badge = new Wn(e, this.root, i);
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
  lines(e) {
    if (e === null) return 0;
    let n = this.lineCache.get(e);
    return n === void 0 && (n = Ge(e, A.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(e, n)), n;
  }
  draw(e, n) {
    const s = e.visible * Gt(e);
    if (te(this.root, s), te(this.lifeline, s), s <= 0) return;
    const o = this.placed.box, r = Qe(e.status, "off"), i = Qe(e.status, "error"), a = Qe(e.mark, "removed");
    te(this.fill, 1 - r), te(this.hatch, i), et(e.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, U(m.el, "class", `rv-outline${d ? ` rv-m-${d}` : ""}`)), te(m.el, f));
    });
    const c = Math.max(1, this.lines(e.label.to)) * A.label.line, l = o.textTop + (o.textBottom - o.textTop - c) / 2, h = o.centred ? "middle" : "start";
    et(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: o.textX, y: l, anchor: h, width: o.textWidth, line: A.label.line }), m.opacity(f), m.strike(a), m.fill(r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${x(r * 100)}%, var(--rv-text))` : null));
    }), this.kind && U(this.kind, "transform", Xe(o.textX - pe.glyph - pe.glyphGap, l + A.label.line / 2 - pe.glyph / 2));
    const u = this.paths;
    this.status.draw(e.status, { x: u.status.x, y: u.status.y, scale: 1 }, n), this.mark.draw(e.mark, { x: u.mark.x, y: u.mark.y, scale: 1 }, 0), this.badge.draw(e.badge, { x: u.badge.x, y: u.badge.y, scale: 1, align: u.badgeAlign }), this.rings.draw(e.pulses, (d) => Zb(u, d));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = $t(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((e) => ({ x: this.rect.x + e.x - hn.glyph, y: this.rect.y + e.y - hn.glyph, width: 2 * hn.glyph, height: 2 * hn.glyph }));
  }
  lifelinePoints() {
    const { x: e, lifeline: n } = this.placed;
    return [
      { x: e, y: n.top },
      { x: e, y: n.bottom }
    ];
  }
}
class Gb {
  constructor(e, n, s, o, r, i) {
    if (this.placed = s, this.line = new nr(e, n.messages, s.id, s.route, o, s.label, r, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const c = Db(s.route.end, s.route.endDirection);
      for (const l of this.line.root.querySelectorAll(".rv-arrow")) U(l, "d", c);
    }
    const a = O(e, "clipPath", { id: i }, n.defs);
    this.clip = O(e, "rect", {}, a), this.clipRef = `url(#${i})`;
  }
  placed;
  line;
  clip;
  clipRef;
  clipped = !1;
  labelRect(e) {
    return this.line.labelRect(e);
  }
  setClip(e) {
    const n = e !== void 0 && e < 1;
    if (n) {
      const s = this.placed;
      if (s.self) {
        const o = s.band;
        U(this.clip, "x", o.x - wt.side), U(this.clip, "width", o.width + 2 * wt.side), U(this.clip, "y", o.y - wt.side), U(this.clip, "height", Math.max(0, wt.side + e * (o.height + wt.side)));
      } else {
        const o = s.to >= s.from, r = s.from + e * (s.to - s.from), i = o ? s.from - wt.side : r, a = o ? r : s.from + wt.side;
        U(this.clip, "x", i), U(this.clip, "width", Math.max(0, a - i)), U(this.clip, "y", s.band.y - wt.above), U(this.clip, "height", s.band.height + wt.above + wt.below);
      }
    }
    n !== this.clipped && (this.clipped = n, U(this.line.root, "clip-path", n ? this.clipRef : null));
  }
  draw(e, n) {
    this.setClip(n), this.line.draw(e, 0);
  }
}
class Wb {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = $i(n.aspect), this.layout = $c(e.model, n.measure, this.aspect), this.element = O(s, "g", { class: "rv-scene rv-sequence" });
    const o = O(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = O(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), O(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = O(s, "g", { class: "rv-world" }, this.element), this.content = O(s, "g", { class: "rv-content" }, this.world);
    const i = O(s, "g", { class: "rv-lifelines" }, this.content), a = O(s, "g", { class: "rv-messages" }, this.content), c = O(s, "g", { class: "rv-participants" }, this.content);
    for (const l of this.model.participants) {
      const h = this.layout.heads.get(l);
      h && this.heads.set(l, new Fb(s, c, i, l, h, n, `url(#${r})`));
    }
    this.model.messages.forEach((l, h) => {
      const u = this.layout.messages.get(l), d = this.model.get(l);
      !u || !d || this.messages.set(l, new Gb(s, { messages: a, defs: o }, u, d.style ?? "sync", n, `${n.idPrefix}-msg-${String(h)}`));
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
  fits(e) {
    return $i(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  messageRect(e) {
    const n = this.messages.get(e);
    if (!n) return;
    const s = [n.labelRect(0), n.labelRect(1)].filter((o) => o !== null);
    return Le(dt([...n.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...s]), Ti.message);
  }
  rectOf(e) {
    const n = this.model.get(e);
    if (n) {
      if (n.type === "participant") {
        const s = this.heads.get(e);
        return s ? Le(s.rect, Ti.head) : void 0;
      }
      return this.messageRect(e);
    }
  }
  bounds(e) {
    if (e.kind !== "ids") return { rect: this.layout.top, scale: 1 };
    const n = new Set(e.ids), s = [];
    for (const r of e.ids) {
      const i = this.rectOf(r);
      i && s.push(i);
    }
    const o = e.ids.filter((r) => this.model.get(r)?.type === "participant");
    if (new Set(o).size >= 2)
      for (const r of this.messages.keys()) {
        const i = this.model.get(r)?.ends;
        if (n.has(r) || !i || i[0] === i[1] || !n.has(i[0]) || !n.has(i[1])) continue;
        const a = this.messageRect(r);
        a && s.push(a);
      }
    return s.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: dt(s), scale: 1 };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    if (s.type === "participant") return this.heads.get(e)?.rect;
    const o = this.messages.get(e);
    if (!o) return;
    const r = this.state(n.step), i = o.labelRect(r.objects.get(e)?.status), a = o.line.geometry.mid, c = o.placed.label.markRoom;
    return i ? { ...i, x: i.x + c, width: Math.max(1, i.width - c) } : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
  }
  obstacles(e) {
    const n = this.obstacleCache.get(e);
    if (n) return n;
    const s = this.state(e), o = [], r = [];
    for (const [a, c] of this.heads) {
      if (!s.drawn.has(a)) continue;
      o.push(Le(c.rect, hn.head));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Le(l, 2)), o.push(...c.cornerRects()), r.push(c.lifelinePoints());
    }
    for (const [a, c] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const l = c.labelRect(s.objects.get(a)?.status);
      l && o.push(Le(l, hn.label)), r.push(c.line.geometry.samples.filter((h, u, d) => u % 4 === 0 || u === d.length - 1));
    }
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(e, i), i;
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, U(this.pattern, "patternTransform", `scale(${x(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [s, o] of this.heads) {
      const r = e.objects.get(s);
      r && o.draw(r, e.busyPhase);
    }
    for (const [s, o] of this.messages) {
      const r = e.objects.get(s);
      r && o.draw(r, e.drawing.get(s));
    }
  }
  destroy() {
    this.element.remove();
  }
}
class Ub {
  constructor(e) {
    this.scene = e, this.model = new or(e), this.machine = new wn(this.model.index, e.steps, Mc(this.model));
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
    const n = this.machine.seeds(e), s = new Set(n.filter((o) => o.kind === "message").flatMap((o) => o.targets));
    return n.map((o) => {
      const r = o.targets[0];
      return o.kind === "callout" && r !== void 0 && s.has(r) ? { ...o, waitFor: r } : o;
    });
  }
  frame(e, n, s, o) {
    return e < 0 ? Oi(this.machine, -1, 0, o, !1) : Lb(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Oi(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Wb(this, e);
  }
}
function Ys(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Hb(t) {
  const e = {
    version: 1,
    template: "sequence",
    title: t.title,
    participants: t.participants.map((n) => Ys({ ...n })),
    messages: t.messages.map((n) => Ys({ ...n, style: n.style ?? "sync" })),
    steps: t.steps.map((n) => Ys({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), e;
}
const Bb = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, Pi = qo({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: Ob,
  css: Bb,
  normalise: Hb,
  check: (t, e, n) => {
    Cb(e, n);
  },
  size: (t) => kb(t),
  engine: (t) => new Ub(t)
}), Vb = {
  ...Pi,
  validate(t, e) {
    const n = e.sink.errors.length, s = Ab(t, e.sink), o = Pi.validate(s, e);
    return e.sink.errors.length > n ? void 0 : o;
  }
}, Ne = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 }, Ye = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, de = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, ae = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, So = { turn: 20, radius: 8 }, Ai = { keep: 0.8, tie: 1.02 }, Jb = Math.min(A.label.size, A.groupLabel.size, A.packet.size), _o = le.minText / Jb, Eo = 16 / 9, Ri = 1.25;
function Ii(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / Eo) / Math.log(Ri));
  return Eo * Ri ** Math.max(-8, Math.min(8, e));
}
function qb(t, e, n, s = 0) {
  const o = le.height - 2 * le.pad - s, r = le.height * n - 2 * le.pad;
  return Math.min(le.maxScale, r / Math.max(1, t), o / Math.max(1, e));
}
function Yb(t, e) {
  const n = t.variants(e, "sublabel");
  return n.length > 0 && n.every(ec) ? A.sublabelMono : A.sublabel;
}
function Sc(t, e, n) {
  return t * A.label.line + (e > 0 ? Ne.subGap + e * n.line : 0);
}
function Kb(t, e, n) {
  const s = Yb(t, e);
  let o = 0, r = 1, i = 0;
  for (const l of t.variants(e, "label")) {
    const h = Ge(l, A.label, Ne.maxText, n);
    r = Math.max(r, h.length), o = Math.max(o, Tt(h, A.label, n));
  }
  for (const l of t.variants(e, "sublabel")) {
    const h = Ge(l, s, Ne.maxText, n);
    i = Math.max(i, h.length), o = Math.max(o, Tt(h, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Ne.minWidth, 2 * Ne.padX + o) / 2) * 2, c = Math.ceil(Math.max(Ne.minHeight, 2 * Ne.padY + Sc(r, i, s)) / 2) * 2;
  return { id: e, width: a, height: c, textWidth: o, subStyle: s };
}
function Xb(t, e) {
  if (t === void 0) return { width: de.dotWidth, height: de.dotHeight, lines: [] };
  const n = Ge(t, A.packet, de.maxText, e);
  return { width: Math.ceil(Tt(n, A.packet, e)) + 2 * de.padX, height: n.length * A.packet.line + 2 * de.padY, lines: n };
}
function Qb(t, e) {
  const n = /* @__PURE__ */ new Map();
  let s = Ne.minHeight;
  for (const l of t.stages) {
    const h = Kb(t, l, e);
    n.set(l, h), s = Math.max(s, h.height);
  }
  for (const l of n.values()) l.height = s;
  const o = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const l of t.lanes) {
    let h = 0, u = 1;
    for (const d of t.variants(l, "label")) {
      const f = Ge(d, A.groupLabel, ae.maxText, e);
      u = Math.max(u, f.length), h = Math.max(h, Tt(f, A.groupLabel, e));
    }
    o.set(l, { width: Math.ceil(h), lines: u, height: Math.max(ae.title, u * A.groupLabel.line + 2 * ae.titleTop), marked: t.marked(l) }), r.set(l, Math.max(0, ...t.variants(l, "badge").map((d) => $t(d, e))));
  }
  const i = t.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let l = 1; l < i.length; l++) {
    const h = i[l - 1] ?? -1, u = i[l] ?? -1;
    for (let d = h + 1; d <= u; d++) a.add(d);
  }
  const c = /* @__PURE__ */ new Map();
  for (const l of t.stages) c.set(l, Math.max(0, ...t.variants(l, "badge").map((h) => $t(h, e))));
  return { model: t, measure: e, boxes: n, stageHeight: s, token: Xb(t.scene.item, e), titles: o, badges: r, stageBadges: c, hasEnd: i.includes(t.count), traversed: a };
}
function _c(t, e) {
  const n = t.boxes.get(e)?.width ?? 0, s = t.stageBadges.get(e) ?? 0;
  return Math.max(n, s > 0 ? s - un.overhang + Ne.glyph + Ne.badgeClear : 0);
}
function Ec(t) {
  return Math.max(t.token.width - Ye.gap + 2 * de.spill, Ne.minWidth);
}
function zc(t, e) {
  return t.y + t.height + de.gap + e.height / 2;
}
function zo(t) {
  return t.stageHeight + de.gap + t.token.height + de.below;
}
function Os(t) {
  return Math.max(0, ...t.badges.values());
}
function Ts(t) {
  let e = 0;
  for (const n of t.titles.values()) e = Math.max(e, ae.labelPad + n.width + (n.marked ? ae.markRoom : 0));
  return e;
}
function Oc(t) {
  return t.hasLanes ? t.lanes.filter((e) => t.stagesOf(e).length === 0) : [];
}
function Tc(t, e) {
  return t.stages.map((n, s) => {
    const o = Math.floor(s / e), r = s % e, i = o % 2 === 0 ? 1 : -1;
    return { id: n, block: o, column: i > 0 ? r : e - 1 - r, dir: i };
  });
}
function ey(t, e) {
  const n = Math.ceil(t.count / e), s = Tc(t, e), o = [], r = [], i = Oc(t);
  let a = [];
  for (let c = 0; c < n; c++) {
    const l = s.filter((f) => f.block === c);
    let h = t.hasLanes ? t.lanes.filter((f) => l.some((p) => t.laneOf(p.id) === f) || c === 0 && i.includes(f)) : [null];
    const u = l[0], d = c > 0 ? t.laneOf(t.stages[c * e - 1] ?? "") : null;
    if (t.hasLanes && u && d !== null) {
      const f = a.length - 1 - a.indexOf(d), p = t.laneOf(u.id), m = [...h].reverse();
      f + m.indexOf(p) < f + h.indexOf(p) && (h = m);
    }
    h.forEach((f, p) => {
      const m = r.length, y = l.filter((b) => f === null || t.laneOf(b.id) === f);
      for (const b of y) o.push({ id: b.id, row: m, column: b.column, dir: b.dir });
      r.push({ lane: f, rows: y.length > 0 || f === null ? [m] : [], gap: f === null ? Ye.rowGap : p === 0 && c > 0 ? ae.blockGap : ae.gap });
    }), a = h;
  }
  return o.sort((c, l) => t.position(c.id) - t.position(l.id)), { cells: o, parts: r };
}
function ty(t, e, n) {
  const s = Tc(t, e), o = /* @__PURE__ */ new Map(), r = s.map((l, h) => {
    const u = t.laneOf(l.id) ?? "", d = o.get(u) ?? [], f = [l.column], p = l.column + l.dir;
    n && h === s.length - 1 && p >= 0 && p < e && f.push(p);
    let m = d.findIndex((y) => f.every((b) => !y.has(b)));
    m < 0 && (d.push(/* @__PURE__ */ new Set()), m = d.length - 1);
    for (const y of f) d[m]?.add(y);
    return o.set(u, d), { ...l, lane: u, sub: m };
  }), i = [], a = /* @__PURE__ */ new Map();
  let c = 0;
  for (const l of t.lanes) {
    const h = [];
    (o.get(l) ?? []).forEach((u, d) => {
      a.set(`${l}\0${String(d)}`, c), h.push(c++);
    }), i.push({ lane: l, rows: h, gap: ae.gap });
  }
  return { cells: r.map((l) => ({ id: l.id, row: a.get(`${l.lane}\0${String(l.sub)}`) ?? 0, column: l.column, dir: l.dir })), parts: i };
}
function ny(t, e) {
  const n = [], s = [];
  let o = 0, r = 0, i = 1;
  t.stages.forEach((a, c) => {
    const l = t.laneOf(a), h = c > 0 ? t.stages[c - 1] : void 0, u = h === void 0 || t.laneOf(h) !== l;
    if (h !== void 0) {
      const f = r + i;
      f >= 0 && f < e ? (r = f, u && o++) : (o++, i = -i);
    }
    u && s.push({ lane: l, rows: [], gap: ae.gap });
    const d = s[s.length - 1];
    d.rows.includes(o) || d.rows.push(o), n.push({ id: a, row: o, column: r, dir: i });
  });
  for (const a of Oc(t)) s.push({ lane: a, rows: [], gap: ae.gap });
  return { cells: n, parts: s };
}
function sy(t, e, n) {
  const { model: s, token: o } = t, r = s.hasLanes, { cells: i, parts: a } = n === "runs" ? ny(s, e) : n === "whole" ? ty(s, e, t.hasEnd) : ey(s, e), c = new Array(e).fill(Ec(t));
  for (const W of i) c[W.column] = Math.max(c[W.column] ?? 0, _c(t, W.id));
  const l = o.width + de.slot, h = -12;
  if (r && e >= 2) {
    const W = h + Ts(t) + ae.clear - (l + Ye.gap / 2);
    W > (c[0] ?? 0) && (c[0] = Math.ceil(W));
  }
  const u = [];
  let d = l;
  for (let W = 0; W < e; W++)
    u.push(d), d += (c[W] ?? 0) + Ye.gap;
  const f = d - Ye.gap, p = i[i.length - 1], m = (W) => (u[W] ?? 0) + (c[W] ?? 0);
  let y = f;
  t.hasEnd && p && p.dir > 0 && p.column === e - 1 && (y = f + de.slot + o.width);
  let b = y + ae.padX;
  if (r) {
    const W = e >= 2 ? (u[e - 1] ?? 0) - Ye.gap / 2 : (u[0] ?? 0) + (c[0] ?? 0) / 2;
    b = Math.max(b, W + ae.clear + ae.badgeEnd + Os(t)), b = Math.max(b, h + Ts(t) + ae.clear + ae.badgeEnd + Os(t));
  }
  const k = /* @__PURE__ */ new Map(), S = /* @__PURE__ */ new Map();
  let v = 0;
  a.forEach((W, B) => {
    if (B > 0 && (v += W.gap), W.lane === null) {
      for (const M of W.rows)
        k.set(M, v + Ye.top), v += Ye.top + zo(t);
      return;
    }
    const xe = t.titles.get(W.lane)?.height ?? ae.title;
    let K = v + xe;
    for (const M of W.rows)
      k.set(M, K + ae.top), K += ae.top + zo(t);
    W.rows.length === 0 && (K += ae.top + t.stageHeight / 2);
    const ie = K + ae.bottom;
    S.set(W.lane, [...S.get(W.lane) ?? [], { rect: { x: h, y: v, width: b - h, height: ie - v }, title: xe }]), v = ie;
  });
  const w = /* @__PURE__ */ new Map();
  for (const W of i) w.set(W.id, { x: u[W.column] ?? 0, y: k.get(W.row) ?? 0, width: c[W.column] ?? 0, height: t.stageHeight });
  const $ = (W) => w.get(W) ?? { x: 0, y: 0, width: 0, height: 0 }, E = (W) => {
    const B = $(W);
    return { x: B.x + B.width / 2, y: zc(B, o) };
  }, _ = i[0], R = [{ x: (u[0] ?? 0) - de.slot - o.width / 2, y: _ ? E(_.id).y : 0 }];
  for (const W of s.stages) R.push(E(W));
  if (p) {
    const W = $(p.id);
    R.push({ x: p.dir > 0 ? W.x + W.width + de.slot + o.width / 2 : W.x - de.slot - o.width / 2, y: E(p.id).y });
  }
  const z = [], C = [], Q = r ? h : u[0] ?? 0, H = r ? b : f, q = [...w.values()], he = (W, B, xe) => {
    const K = { x: W - o.width / 2 - de.halo, y: Math.min(B, xe) - o.height / 2 - de.halo, width: o.width + 2 * de.halo, height: Math.abs(xe - B) + o.height + 2 * de.halo };
    return !q.some((ie) => K.x < ie.x + ie.width && ie.x < K.x + K.width && K.y < ie.y + ie.height && ie.y < K.y + K.height);
  }, fe = m(e - 1) + de.swing + o.width / 2, ne = (u[0] ?? 0) - de.swing - o.width / 2, oe = (W, B) => {
    const K = B.y > W.y ? [[W, { x: W.x, y: B.y }, B], [W, { x: B.x, y: W.y }, B]] : [[W, { x: B.x, y: W.y }, B], [W, { x: W.x, y: B.y }, B]];
    for (const M of K) {
      const G = M[1];
      if (he(G.x, W.y, B.y)) return M;
    }
    const ie = Math.abs(fe - (W.x + B.x) / 2) < Math.abs(ne - (W.x + B.x) / 2) ? fe : ne;
    return [W, { x: ie, y: W.y }, { x: ie, y: B.y }, B];
  };
  let Y = 0;
  z.push([R[0], R[1]]);
  for (let W = 1; W < i.length; W++) {
    const B = i[W - 1], xe = i[W];
    if (!B || !xe) continue;
    const K = E(B.id), ie = E(xe.id), M = $(B.id), G = $(xe.id), X = M.y + M.height / 2, J = G.y + G.height / 2;
    if (B.column !== xe.column) {
      z.push(K.y === ie.y ? [K, ie] : oe(K, ie));
      const L = B.dir > 0 ? M.x + M.width : M.x, D = B.dir > 0 ? G.x : G.x + G.width, se = (L + D) / 2;
      C.push({ from: B.id, to: xe.id, points: X === J ? [{ x: L, y: X }, { x: D, y: J }] : [{ x: L, y: X }, { x: se, y: X }, { x: se, y: J }, { x: D, y: J }] });
      continue;
    }
    Y++;
    const g = B.dir, T = g > 0 ? m(B.column) + de.swing + o.width / 2 : (u[B.column] ?? 0) - de.swing - o.width / 2;
    z.push([K, { x: T, y: K.y }, { x: T, y: ie.y }, ie]);
    const N = g > 0 ? M.x + M.width : M.x, j = g > 0 ? G.x + G.width : G.x, F = g > 0 ? H + So.turn : Q - So.turn;
    C.push({ from: B.id, to: xe.id, points: [{ x: N, y: X }, { x: F, y: X }, { x: F, y: J }, { x: j, y: J }] });
  }
  p && z.push([E(p.id), R[R.length - 1]]);
  const re = new Set(i.map((W) => W.row)).size;
  return { stages: w, lanes: S, connectors: C, places: R, legs: z, columns: e, rows: re, turns: Y, mode: n };
}
function oy(t) {
  const { model: e, token: n } = t, s = e.hasLanes, o = n.width + de.slot;
  let r = Math.max(Ec(t), ...e.stages.map((E) => _c(t, E)));
  const i = -12;
  if (s) {
    const E = 2 * (i + Ts(t) + ae.clear - o);
    E > r && (r = Math.ceil(E / 2) * 2);
  }
  const a = o, c = a + r / 2, l = a + r;
  let h = l + ae.padX;
  s && (h = Math.max(h, c + ae.clear + ae.badgeEnd + Os(t)), h = Math.max(h, i + Ts(t) + ae.clear + ae.badgeEnd + Os(t)), t.hasEnd && (h = Math.max(h, l + de.slot + n.width + ae.padX)));
  const u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (E, _) => (u.set(E, { x: a, y: _, width: r, height: t.stageHeight }), _ + zo(t));
  if (s) {
    const E = [];
    for (const _ of e.stages) {
      const R = e.laneOf(_) ?? "", z = E[E.length - 1];
      z && z.lane === R ? z.ids.push(_) : E.push({ lane: R, ids: [_] });
    }
    for (const _ of e.lanes) e.stagesOf(_).length === 0 && E.push({ lane: _, ids: [] });
    for (const _ of E) {
      const R = t.titles.get(_.lane)?.height ?? ae.title;
      let z = f + R;
      for (const Q of _.ids) z = p(Q, z + ae.top);
      _.ids.length === 0 && (z += ae.top + t.stageHeight / 2);
      const C = z + ae.bottom;
      d.set(_.lane, [...d.get(_.lane) ?? [], { rect: { x: i, y: f, width: h - i, height: C - f }, title: R }]), f = C + ae.gap;
    }
  } else
    for (const E of e.stages) f = p(E, f + Ye.top) + Ye.columnGap;
  const m = (E) => {
    const _ = u.get(E) ?? { y: 0, height: 0 };
    return { x: c, y: zc(_, n) };
  }, y = e.stages, b = m(y[0] ?? ""), k = m(y[y.length - 1] ?? ""), S = [{ x: a - de.slot - n.width / 2, y: b.y }, ...y.map(m), { x: l + de.slot + n.width / 2, y: k.y }], v = [[S[0], b]], w = [], $ = a - de.swing - n.width / 2;
  for (let E = 1; E < y.length; E++) {
    const _ = y[E - 1] ?? "", R = y[E] ?? "", z = m(_), C = m(R);
    v.push([z, { x: $, y: z.y }, { x: $, y: C.y }, C]);
    const Q = u.get(_) ?? { y: 0, height: 0 }, H = u.get(R) ?? { y: 0 };
    w.push({ from: _, to: R, points: [{ x: c, y: Q.y + Q.height }, { x: c, y: H.y }] });
  }
  return v.push([k, S[S.length - 1]]), { stages: u, lanes: d, connectors: w, places: S, legs: v, columns: 1, rows: y.length, turns: 0, mode: "column" };
}
function Ci(t, e) {
  return { x: t.x - e.width / 2 - de.halo, y: t.y - e.height / 2 - de.halo, width: e.width + 2 * de.halo, height: e.height + 2 * de.halo };
}
function ry(t, e, n) {
  const { token: s } = t, o = [];
  for (const p of e.stages.values()) o.push({ x: p.x - Ne.overhang, y: p.y - Ne.overhang, width: p.width + 2 * Ne.overhang, height: p.height + 2 * Ne.overhang });
  for (const p of e.lanes.values()) for (const m of p) o.push(m.rect);
  for (const p of e.connectors) for (const m of p.points) o.push({ x: m.x - 2, y: m.y - 2, width: 4, height: 4 });
  const r = /* @__PURE__ */ new Set([0, ...e.places.map((p, m) => m).filter((p) => p > 0 && p <= t.model.count)]);
  t.hasEnd && r.add(t.model.count + 1);
  for (const p of r) {
    const m = e.places[p];
    m && o.push(Ci(m, s));
  }
  e.legs.forEach((p, m) => {
    if (t.traversed.has(m))
      for (const y of p) o.push(Ci(y, s));
  });
  const i = dt(o), a = Ye.margin - i.x, c = Ye.margin - i.y, l = (p) => ({ x: p.x + a, y: p.y + c }), h = (p) => ({ x: p.x + a, y: p.y + c, width: p.width, height: p.height }), u = /* @__PURE__ */ new Map();
  for (const [p, m] of e.stages) u.set(p, h(m));
  const d = /* @__PURE__ */ new Map();
  for (const [p, m] of e.lanes) d.set(p, m.map((y) => ({ rect: h(y.rect), title: y.title })));
  const f = /* @__PURE__ */ new Map();
  for (const [p, m] of t.titles) f.set(p, { width: m.width, lines: m.lines });
  return {
    aspect: n,
    mode: e.mode,
    columns: e.columns,
    rows: e.rows,
    turns: e.turns,
    split: [...e.lanes.values()].reduce((p, m) => p + Math.max(0, m.length - 1), 0),
    boxes: t.boxes,
    stages: u,
    lanes: d,
    laneTitles: f,
    connectors: e.connectors.map((p) => ({ from: p.from, to: p.to, points: p.points.map(l) })),
    token: s,
    places: e.places.map(l),
    legs: e.legs.map((p) => p.map(l)),
    bounds: { x: 0, y: 0, width: i.width + 2 * Ye.margin, height: i.height + 2 * Ye.margin }
  };
}
function iy(t, e, n) {
  return e <= 1 || n === "column" ? oy(t) : sy(t, e, n);
}
function ay(t) {
  const e = [];
  for (let n = 1; n <= t; n++) {
    const s = Math.ceil(t / n);
    e.includes(s) || e.push(s);
  }
  return e;
}
function ji(t, e) {
  return t.turns - e.turns || e.zoom - t.zoom || e.columns - t.columns;
}
function cy(t) {
  const e = (r) => r.reduce((i, a) => a.zoom > i.zoom ? a : i), n = t.filter((r) => r.zoom >= _o);
  if (n.length > 0) {
    const r = Math.min(...n.map((c) => c.split)), i = n.filter((c) => c.split === r), a = e(i).zoom * Ai.keep;
    return [...i.filter((c) => c.zoom >= a)].sort(ji)[0];
  }
  const s = e(t);
  return [...t.filter((r) => r.zoom >= s.zoom / Ai.tie)].sort((r, i) => r.split - i.split || ji(r, i))[0] ?? s;
}
function ly(t, e, n) {
  const s = Qb(t, e), o = Un(t.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), le.height * n, e), r = [], i = (a, c) => {
    const l = ry(s, iy(s, a, c), n);
    r.push({ layout: l, zoom: qb(l.bounds.width, l.bounds.height, n, o), split: l.split, turns: l.turns, columns: l.columns });
  };
  for (const a of ay(t.count))
    a <= 1 || (i(a, "blocks"), t.hasLanes && (i(a, "runs"), i(a, "whole")));
  return i(1, "column"), r;
}
function Pc(t, e, n) {
  return cy(ly(t, e, n)).layout;
}
function hy(t, e) {
  const n = t.places.length - 2, s = Math.max(-1, Math.min(n, e)), o = Math.floor(s);
  return s - o < 1e-9 ? fs(t, o) : new tr(t.legs[o + 1] ?? []).at(s - o).point;
}
function fs(t, e) {
  return t.places[Math.max(0, Math.min(t.places.length - 1, e + 1))] ?? { x: 0, y: 0 };
}
const uy = [
  { name: "stage", line: !1, hideable: !1, patch: { status: Ht, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], zt = "start", yn = "end";
class rr {
  constructor(e) {
    this.scene = e, this.hasLanes = e.lanes !== void 0 && e.lanes.length > 0;
    let n = 0;
    const s = new Set((e.lanes ?? []).map((o) => o.id));
    (e.lanes ?? []).forEach((o, r) => {
      const i = !this.index.get(o.id);
      this.index.add({ id: o.id, type: "lane", order: n++, path: ["lanes", r], containers: [], ends: null, label: o.label, sublabel: null, hidden: !1, change: o.change ?? null, position: this.lanes.length, lane: null }), i && this.lanes.push(o.id);
    }), e.stages.forEach((o, r) => {
      const i = !this.index.get(o.id), a = o.lane !== void 0 && s.has(o.lane) ? o.lane : null;
      this.index.add({ id: o.id, type: "stage", order: n++, path: ["stages", r], containers: a === null ? [] : [a], ends: null, label: o.label, sublabel: o.sublabel ?? null, hidden: !1, change: o.change ?? null, position: this.stages.length, lane: a }), i && (this.positions.set(o.id, this.stages.length), this.stages.push(o.id));
    }), this.index.seal();
  }
  scene;
  index = new Qo(uy);
  stages = [];
  lanes = [];
  hasLanes;
  positions = /* @__PURE__ */ new Map();
  get count() {
    return this.stages.length;
  }
  get(e) {
    return this.index.get(e);
  }
  isStage(e) {
    return this.positions.has(e);
  }
  isPlace(e) {
    return e === zt || e === yn || this.positions.has(e);
  }
  position(e) {
    return e === zt ? -1 : e === yn ? this.stages.length : this.positions.get(e) ?? -1;
  }
  laneOf(e) {
    return this.index.get(e)?.lane ?? null;
  }
  stagesOf(e) {
    return this.stages.filter((n) => this.laneOf(n) === e);
  }
  variants(e, n) {
    const s = this.index.get(e), o = /* @__PURE__ */ new Set(), r = n === "badge" ? null : s?.[n];
    typeof r == "string" && o.add(r);
    for (const i of this.scene.steps) {
      const a = i.set?.[e]?.[n];
      typeof a == "string" && o.add(a);
    }
    return [...o];
  }
  marked(e) {
    return this.index.get(e)?.change !== null || this.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
  }
  cursorPositions() {
    const e = [-1];
    let n = zt;
    for (const s of this.scene.steps)
      s.at !== void 0 && this.isPlace(s.at) && (n = s.at), e.push(this.position(n));
    return e;
  }
}
const Ac = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 };
function dy(t) {
  const e = 1 + (t - 1) * Ac.regularShare;
  return {
    width(n, s) {
      const o = Ms.width(n, s);
      return s.family === "mono" ? o : o * (s.weight >= 600 ? t : e);
    }
  };
}
const fy = Ac.bold.map(dy), En = /* @__PURE__ */ new Map(), py = 64, Ks = { label: 16, sublabel: 18 };
function my(t, e, n) {
  return {
    width: (t * _o + 2 * le.pad) / le.width * Ue.width,
    height: (e * _o + 2 * le.pad + n) / le.height * Ue.height
  };
}
function Li(t) {
  const e = t.stages.flatMap((n) => [...t.variants(n, "label"), ...t.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${we(e)})` : "";
}
function gy(t) {
  const e = new rr(t), n = t.steps.flatMap((i) => i.title !== void 0 ? [i.title] : []), s = (i) => Math.max(i.width / Ue.width, i.height / Ue.height);
  let o = { width: 0, height: 0 };
  for (const i of fy) {
    const a = Pc(e, i, Eo), c = my(a.bounds.width, a.bounds.height, Un(n, le.width, i));
    s(c) > s(o) && (o = c);
  }
  const r = 'Steps whose "camera" names only a few stages still show those readable.';
  return e.hasLanes ? {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(Ks.label)} characters so that each stage stays one column wide${Li(e)}. ${r}`,
    lower: `Make the pipeline lower: keep labels to about ${String(Ks.label)} characters and sublabels to about ${String(Ks.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${r}`
  } : {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${Li(e)} and the item, or merge routine stages into one. ${r}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${r}`
  };
}
function by(t) {
  const e = JSON.stringify(t), n = En.get(e);
  if (n) return n;
  const s = gy(t);
  if (En.size >= py) {
    const o = En.keys().next().value;
    o !== void 0 && En.delete(o);
  }
  return En.set(e, s), s;
}
const dn = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, Ps = "token";
function yy(t, e, n) {
  return t >= n || e < t ? "ok" : e === t ? "active" : "idle";
}
function Rc(t) {
  return {
    initial: () => ({ at: zt, position: -1 }),
    lasting: (e, n, s) => {
      const o = n.at !== void 0 && t.isPlace(n.at) ? n.at : e.at, r = t.position(o);
      return t.stages.forEach((i, a) => {
        const c = s.get(i);
        c && (c.status = yy(r, a, t.count));
      }), o === e.at ? e : { at: o, position: r };
    },
    moment: () => null,
    nameable: (e, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = t.get(e)?.type ?? "stage";
      return {
        message: `${Z(e)} is ${en(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${Z(e)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (e) => {
      const { prev: n, cur: s } = e;
      if (n.lasting.at === s.lasting.at) return [];
      const o = s.lasting.at, r = o !== zt && o !== yn && t.isStage(o) ? [o] : [];
      return [{ id: Ps, kind: "token", targets: r, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: ve.main, arrives: r }], self: null } }];
    },
    carries: (e, n, s) => n === "status" && t.isStage(e) && s.prev.lasting.at !== s.cur.lasting.at ? Ps : void 0
  };
}
function vy(t, e, n) {
  for (const i of t.index.duplicates)
    n.error([...i.path, "id"], `The id ${Z(i.id)} is already used at ${Dn(i.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  Ct(n, ["stages"], e.stages.length, dn.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = e.lanes;
  s !== void 0 && Ct(n, ["lanes"], s.length, dn.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), je(n, ["item"], e.item, dn.item, "The item");
  const o = (s ?? []).map((i) => i.id), r = e.stages.map((i) => i.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((i, a) => Kt(n, ["lanes", a], i)), e.stages.forEach((i, a) => {
    const c = ["stages", a];
    if (Kt(n, c, i), (i.id === zt || i.id === yn) && n.error([...c, "id"], `A stage may not have the id ${Z(i.id)}: "at": ${Z(i.id)} names the place ${i.id === zt ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${Z(`${i.id}-${i.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((l) => l !== i.id && l.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`), i.lane === void 0) {
      s !== void 0 && s.length > 0 && n.error([...c, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${we(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (s === void 0) {
      n.error([...c, "lane"], `No lane with id ${Z(i.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${Z(i.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(i.lane)) {
      if (r.includes(i.lane)) {
        n.error([...c, "lane"], `${Z(i.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${we(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      s.length > 0 && n.error([...c, "lane"], `No lane with id ${Z(i.lane)}.`, at(i.lane, o) ?? `Lanes: ${we(o)}.`);
    }
  });
}
function wy(t, e, n) {
  const s = [zt, yn, ...t.stages];
  e.steps.forEach((o, r) => {
    const i = o.at;
    if (i === void 0 || t.isPlace(i)) return;
    const a = ["steps", r, "at"], c = t.get(i), l = `"at" takes "start", "end" or the id of a stage: ${we(t.stages.filter((h) => h !== zt && h !== yn))}.`;
    if (i === "") {
      n.error(a, '"at" is empty.', l);
      return;
    }
    if (c?.type === "lane") {
      n.error(a, `${Z(i)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${we(t.stagesOf(i))}. ${l}`);
      return;
    }
    n.error(a, `No stage with id ${Z(i)}.`, at(i, s) ?? l);
  });
}
function xy(t, e, n) {
  const s = n.sink, o = new rr(e);
  vy(o, e, s), je(s, ["title"], e.title, V.sceneTitle, "The title"), je(s, ["summary"], e.summary, V.summary, "The summary"), Yo(s, e.steps.length, n.inDeck), wy(o, e, s);
  const i = new wn(o.index, e.steps, Rc(o)).refs(s);
  e.steps.forEach((a, c) => i.checkCommon(c, a));
}
function ps(t) {
  return { from: t, to: t, travel: !1, fraction: 1, position: t, out: 0, in: 1 };
}
function ky(t, e, n, s, o) {
  const r = n.byId.get(Ps);
  if (!r || t === e) return ps(e);
  const i = Ke(r, s);
  if (o === "reduced") return { from: t, to: e, travel: !1, fraction: i, position: e, out: 1 - i, in: i };
  if (e < t) return { from: t, to: e, travel: !1, fraction: i, position: e, out: 1 - Ce(2 * i), in: Ce(2 * i - 1) };
  if (i >= 1) return ps(e);
  if (i <= 0) return ps(t);
  const a = Xt(i);
  return { from: t, to: e, travel: !0, fraction: a, position: t + (e - t) * a, out: 0, in: 1 };
}
function $y(t, e, n, s) {
  if (s !== "full") return !1;
  const o = e.state(n);
  return o.pulse.length > 0 ? !0 : t.stages.some((r) => o.objects.get(r)?.status === "busy");
}
function My(t, e, n) {
  return t === e ? Ce(n - e) : t > e ? Ce(n - (t - 1)) : null;
}
function Sy(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = e.objectFrames(n, i, o, r, () => 1), h = a.lasting.position, u = c.lasting.position, d = o.byId.get(Ps);
  if (d && r === "full" && u > h) {
    const f = h + (u - h) * Xt(Ke(d, i));
    t.stages.forEach((p, m) => {
      const y = l.get(p);
      if (!y || y.status.from === y.status.to || m > u || a.set.get(p)?.status !== c.set.get(p)?.status) return;
      const b = My(m, h, f);
      b !== null && l.set(p, { ...y, status: { ...y.status, p: b } });
    });
  }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: $y(t, e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: l,
    token: ky(h, u, o, i, r),
    busyPhase: Xo(i, r)
  };
}
function Ni(t, e, n, s, o) {
  const r = t.state(e), i = t.settled(e, n, s, o);
  return { common: i.common, step: e, t: 0, motion: s, objects: i.objects, token: ps(r.lasting.position), busyPhase: 0 };
}
const _y = 9, xt = { stage: 6, glyph: _y, label: 3 }, Zi = { stage: 10, lane: 4 }, As = 9;
class Ey {
  constructor(e, n, s, o, r, i, a) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.body = Mt(0, 0, o.width, o.height, Ne.radius), this.root = O(e, "g", { class: "rv-pipe-stage", "data-id": s, transform: Xe(o.x, o.y) }, n), this.rings = new Gn(e, O(e, "g", {}, this.root)), this.fill = O(e, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = O(e, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: O(e, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const c = O(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new it(e, c, "rv-label", A.label, i.measure));
    const l = O(e, "g", {}, this.root), h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new it(e, l, h, r.subStyle, i.measure)), this.mark = new ft(e, this.root, Ft, (u, d) => ({ element: tn(u, d), dots: [] })), this.status = new ft(e, this.root, Ht, (u, d) => d === "idle" ? null : Zs(u, d)), this.badge = new Wn(e, this.root, i);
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
  lines(e, n) {
    if (e === null) return 0;
    const s = `${n ? "s" : "l"}:${e}`;
    let o = this.lineCache.get(s);
    return o === void 0 && (o = Ge(e, n ? this.box.subStyle : A.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  draw(e, n) {
    const s = e.visible * Gt(e);
    if (te(this.root, s), s <= 0) return;
    const o = this.rect.width, r = this.rect.height, i = Qe(e.status, "off"), a = Qe(e.mark, "removed");
    te(this.fill, 1 - i), te(this.hatch, Qe(e.status, "error")), et(e.mark).forEach(([f, p], m) => {
      const y = this.outlines[m];
      y && (y.mark !== f && (y.mark = f, U(y.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), te(y.el, p));
    });
    const c = Sc(Math.max(1, this.lines(e.label.to, !1)), this.lines(e.sublabel.to, !0), this.box.subStyle), l = (r - c) / 2, h = o / 2, u = i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${x(i * 100)}%, var(--rv-text))` : null;
    et(e.label).forEach(([f, p], m) => {
      const y = this.labels[m];
      y && (y.set(f, { x: h, y: l, anchor: "middle", width: this.box.textWidth, line: A.label.line }), y.opacity(p), y.strike(a), y.fill(u));
    });
    const d = l + Math.max(1, this.lines(e.label.to, !1)) * A.label.line + Ne.subGap;
    et(e.sublabel).forEach(([f, p], m) => {
      const y = this.subs[m];
      y && (y.set(f, { x: h, y: d, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), y.opacity(p));
    }), this.status.draw(e.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(e.mark, { x: 0, y: r, scale: 1 }, 0), this.badge.draw(e.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(e.pulses, (f) => ({ d: Mt(-f, -f, o + 2 * f, r + 2 * f, Ne.radius + f) }));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = $t(e, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - As - 1, width: n, height: 2 * As + 2 };
  }
  cornerRects() {
    const e = this.rect;
    return [
      { x: e.x - xt.glyph, y: e.y - xt.glyph, width: 2 * xt.glyph, height: 2 * xt.glyph },
      { x: e.x - xt.glyph, y: e.y + e.height - xt.glyph, width: 2 * xt.glyph, height: 2 * xt.glyph }
    ];
  }
}
class zy {
  constructor(e, n, s, o, r, i) {
    this.id = s, this.list = o, this.titleWidth = r, this.root = O(e, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const c = new Gn(e, O(e, "g", {}, this.root)), l = a.rect, h = { x: l.x, y: l.y, width: l.width, height: l.height, rx: ae.radius };
      O(e, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const u = [0, 1].map(() => ({ el: O(e, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), d = [0, 1].map(() => new it(e, this.root, "rv-group-label", A.groupLabel, i.measure));
      return { part: a, outlines: u, labels: d, rings: c };
    }), this.mark = new ft(e, this.root, Ft, (a, c) => ({ element: tn(a, c), dots: [] })), this.badge = new Wn(e, this.root, i);
  }
  id;
  list;
  root;
  parts;
  badge;
  mark;
  titleWidth;
  get first() {
    return this.list[0] ?? { rect: { x: 0, y: 0, width: 0, height: 0 }, title: ae.title };
  }
  titleRects() {
    return this.list.map((e) => ({ x: e.rect.x, y: e.rect.y, width: Math.min(e.rect.width, ae.labelPad + this.titleWidth + ae.markRoom), height: e.title }));
  }
  draw(e) {
    const n = e.visible * Gt(e);
    if (te(this.root, n), n <= 0) return;
    const s = Qe(e.mark, "removed");
    for (const i of this.parts) {
      const a = i.part.rect;
      et(e.mark).forEach(([c, l], h) => {
        const u = i.outlines[h];
        u && (u.mark !== c && (u.mark = c, U(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), te(u.el, l));
      }), et(e.label).forEach(([c, l], h) => {
        const u = i.labels[h];
        u && (u.set(c, { x: a.x + ae.labelPad, y: a.y + ae.titleTop, anchor: "start", width: ae.maxText, line: A.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      }), i.rings.draw(e.pulses, (c) => ({ d: Mt(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, ae.radius + c) }));
    }
    const o = this.first.rect, r = o.y + ae.titleTop + A.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + ae.labelPad + this.titleWidth + ae.markGap, y: r, scale: 0.9 }, 0), this.badge.draw(e.badge, { x: o.x + o.width - ae.badgeInset, y: r, scale: 1, align: "end" });
  }
  badgeRect(e, n) {
    if (e === null) return null;
    const s = $t(e, { width: (i, a) => n.width(i, a) }), o = this.first.rect, r = o.y + ae.titleTop + A.groupLabel.line / 2;
    return { x: o.x + o.width - ae.badgeEnd - s, y: r - As - 1, width: s, height: 2 * As + 2 };
  }
}
function Oy(t, e) {
  const n = t[0];
  if (!n) return "";
  let s = `M${x(n.x)} ${x(n.y)}`;
  for (let r = 1; r < t.length - 1; r++) {
    const i = t[r - 1], a = t[r], c = t[r + 1], l = Math.hypot(a.x - i.x, a.y - i.y), h = Math.hypot(c.x - a.x, c.y - a.y), u = Math.min(e, l / 2, h / 2), d = { x: a.x - (a.x - i.x) / (l || 1) * u, y: a.y - (a.y - i.y) / (l || 1) * u }, f = { x: a.x + (c.x - a.x) / (h || 1) * u, y: a.y + (c.y - a.y) / (h || 1) * u };
    s += `L${x(d.x)} ${x(d.y)}Q${x(a.x)} ${x(a.y)} ${x(f.x)} ${x(f.y)}`;
  }
  const o = t[t.length - 1];
  return s += `L${x(o.x)} ${x(o.y)}`, s;
}
class Ty {
  constructor(e, n, s) {
    this.connector = s, this.root = O(e, "g", { class: "rv-connector" }, n);
    const o = s.points, r = o[o.length - 1], i = o[o.length - 2] ?? r, a = Math.hypot(r.x - i.x, r.y - i.y) || 1, c = (r.x - i.x) / a, l = (r.y - i.y) / a, h = { x: r.x - c * be.back, y: r.y - l * be.back }, u = { x: h.x - c * be.length, y: h.y - l * be.length }, d = [...o.slice(0, -1), { x: u.x + c, y: u.y + l }];
    O(e, "path", { class: "rv-edge-line", d: Oy(d, So.radius) }, this.root);
    const f = -l * be.half, p = c * be.half;
    O(e, "path", { class: "rv-arrow", d: `M${x(h.x)} ${x(h.y)}L${x(u.x + f)} ${x(u.y + p)}L${x(u.x - f)} ${x(u.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(e, n) {
    const s = e ? Gt(e) : 1, o = n ? Gt(n) : 1;
    te(this.root, Math.min(s, o));
  }
}
class Di {
  root;
  constructor(e, n, s) {
    this.root = O(e, "g", { class: "rv-token" }, n);
    const o = s.width, r = s.height, i = Mt(-o / 2, -r / 2, o, r, Math.min(r / 2, 10.5));
    O(e, "path", { class: "rv-token-halo", d: i }, this.root), O(e, "path", { class: "rv-token-shape", d: i }, this.root), s.lines.forEach((a, c) => {
      const l = O(e, "text", { class: "rv-token-text", "dominant-baseline": "central", "text-anchor": "middle", x: 0, y: -r / 2 + de.padY + c * A.packet.line + A.packet.line / 2 + 0.5 }, this.root);
      l.textContent = a;
    }), te(this.root, 0);
  }
  place(e, n) {
    if (!e || n <= 0) {
      te(this.root, 0);
      return;
    }
    U(this.root, "transform", Xe(e.x, e.y)), te(this.root, n);
  }
}
class Py {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = Ii(n.aspect), this.layout = Pc(e.model, n.measure, this.aspect), this.element = O(s, "g", { class: "rv-scene rv-pipeline" });
    const o = O(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = O(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), O(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = O(s, "g", { class: "rv-world" }, this.element), this.content = O(s, "g", { class: "rv-content" }, this.world);
    const i = O(s, "g", {}, this.content), a = O(s, "g", {}, this.content), c = O(s, "g", {}, this.content), l = O(s, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const u = this.layout.lanes.get(h);
      u && u.length > 0 && this.lanes.set(h, new zy(s, i, h, u, this.layout.laneTitles.get(h)?.width ?? 0, n));
    }
    for (const h of this.layout.connectors) this.connectors.push(new Ty(s, a, h));
    for (const h of this.model.stages) {
      const u = this.layout.stages.get(h), d = this.layout.boxes.get(h);
      u && d && this.stages.set(h, new Ey(s, c, h, u, d, n, `url(#${r})`));
    }
    this.tokens = [new Di(s, l, this.layout.token), new Di(s, l, this.layout.token)];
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
  fits(e) {
    return Ii(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  tokenRect(e) {
    const n = fs(this.layout, e), s = this.layout.token;
    return { x: n.x - s.width / 2, y: n.y - s.height / 2, width: s.width, height: s.height };
  }
  rectOf(e) {
    const n = this.model.get(e);
    if (!n) return;
    if (n.type === "lane") {
      const o = this.layout.lanes.get(e);
      return o && o.length > 0 ? Le(dt(o.map((r) => r.rect)), Zi.lane) : void 0;
    }
    const s = this.layout.stages.get(e);
    return s ? Le(dt([s, this.tokenRect(n.position)]), Zi.stage) : void 0;
  }
  bounds(e, n) {
    if (e.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const s = [];
    for (const o of e.ids) {
      const r = this.rectOf(o);
      r && s.push(r);
    }
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: dt(s), scale: 1 };
  }
  anchor(e) {
    const n = this.model.get(e);
    if (n)
      return n.type === "lane" ? this.lanes.get(e)?.titleRects()[0] : this.layout.stages.get(e);
  }
  obstacles(e) {
    const n = this.obstacleCache.get(e);
    if (n) return n;
    const s = this.state(e), o = [], r = [];
    for (const [a, c] of this.stages) {
      o.push(Le(c.rect, xt.stage));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Le(l, 2)), o.push(...c.cornerRects());
    }
    for (const [a, c] of this.lanes) {
      o.push(...c.titleRects());
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      l && o.push(Le(l, 2));
    }
    for (const a of this.layout.connectors) r.push(a.points);
    o.push(Le(this.tokenRect(s.lasting.position), xt.label));
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(e, i), i;
  }
  drawToken(e) {
    const [n, s] = this.tokens;
    if (e.travel) {
      n.place(hy(this.layout, e.position), 1), s.place(null, 0);
      return;
    }
    n.place(e.out > 0 ? fs(this.layout, e.from) : null, e.out), s.place(fs(this.layout, e.to), e.in);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, U(this.pattern, "patternTransform", `scale(${x(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [s, o] of this.lanes) {
      const r = e.objects.get(s);
      r && o.draw(r);
    }
    for (const s of this.connectors) s.draw(e.objects.get(s.connector.from), e.objects.get(s.connector.to));
    for (const [s, o] of this.stages) {
      const r = e.objects.get(s);
      r && o.draw(r, e.busyPhase);
    }
    this.drawToken(e.token);
  }
  destroy() {
    this.element.remove();
  }
}
class Ay {
  constructor(e) {
    this.scene = e, this.model = new rr(e), this.machine = new wn(this.model.index, e.steps, Rc(this.model));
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
  frame(e, n, s, o) {
    return e < 0 ? Ni(this.machine, -1, 0, o, !1) : Sy(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Ni(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Py(this, e);
  }
}
function Xs(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Ry(t) {
  const e = {
    version: 1,
    template: "pipeline",
    title: t.title,
    stages: t.stages.map((n) => Xs({ ...n })),
    steps: t.steps.map((n) => Xs({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), t.item !== void 0 && (e.item = t.item), t.lanes !== void 0 && (e.lanes = t.lanes.map((n) => Xs({ ...n }))), e;
}
const Iy = Je({
  id: mt,
  label: Bt,
  ...nn
}), Cy = Je({
  id: mt,
  label: Bt,
  sublabel: Bo.optional(),
  lane: mt.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...nn
}), jy = {
  item: tt().min(1).max(dn.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: $e(Iy).max(dn.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: $e(Cy).min(1).max(dn.stages.hard).describe("The stages, in the order the item passes them")
}, Ly = {
  at: tt().optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, Ny = Jo("pipeline", jy, Ly), Zy = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(de.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(A.packet.size)}px; font-weight: ${String(A.packet.weight)}; }
`, Dy = qo({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: Ny,
  css: Zy,
  normalise: Ry,
  check: xy,
  size: (t) => by(t),
  engine: (t) => new Ay(t)
}), Fy = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: Yg,
  pipeline: Dy,
  sequence: Vb
}, Symbol.toStringTag, { value: "Module" })), Rs = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function Fi(t) {
  const e = Rs.indexOf(t);
  return e < 0 ? Rs.length : e;
}
const Hn = new Map(
  Object.values(Fy).sort((t, e) => Fi(t.name) - Fi(e.name) || (t.name < e.name ? -1 : t.name > e.name ? 1 : 0)).map((t) => [t.name, t])
), an = "http://www.w3.org/2000/svg";
class Gy {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = To();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(e) {
    const n = this.scene.steps[e];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: ve.short } }] : [];
  }
  base(e) {
    const n = { kind: "all" };
    return { common: { titles: e, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: ht(this.scene.title, this.scene.title, 1) };
  }
  frame(e, n, s, o) {
    if (e < 0) return this.base([]);
    const r = [], i = e > 0 ? this.scene.steps[e - 1]?.title : void 0, a = jn(n, o);
    i !== void 0 && a > 0 && r.push({ key: `title:${String(e - 1)}`, step: e - 1, text: i, opacity: a });
    const c = this.scene.steps[e]?.title, l = Ke(s.byId.get("title"), n);
    return c !== void 0 && l > 0 && r.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(r);
  }
  leaving(e, n, s) {
    const o = this.scene.steps[e]?.title, r = jn(n, s);
    return this.base(o !== void 0 && r > 0 ? [{ key: `title:${String(e)}`, step: e, text: o, opacity: r }] : []);
  }
  createView(e) {
    return new Wy(this.scene, e);
  }
}
const cn = { x: 0, y: 0, width: 420, height: 160 };
class Wy {
  element;
  world;
  content;
  constructor(e, n) {
    const s = n.document;
    this.element = s.createElementNS(an, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(an, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(an, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(an, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(cn.width)), o.setAttribute("height", String(cn.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const r = s.createElementNS(an, "text");
    r.setAttribute("x", String(cn.width / 2)), r.setAttribute("y", "70"), r.setAttribute("class", "rv-placeholder-title"), r.textContent = e.title, this.content.appendChild(r);
    const i = s.createElementNS(an, "text");
    i.setAttribute("x", String(cn.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...cn }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...cn }], lines: [] };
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
const Uy = { drawn: Hn, named: Rs };
function Ic(t) {
  return Fp(t, Uy);
}
function Hy(t) {
  const e = Hn.get(t.template);
  return e ? e.engine(t) : new Gy(t);
}
function Cc(t) {
  return new Gp(t, Hy);
}
function jc(t) {
  const e = Ic(t);
  if (!e.ok) throw new Vi(e.issues, e.warnings);
  return Cc(e.value);
}
function uv(t) {
  const e = jc(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const By = `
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
  font-family: ${bo};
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
.rv-root text { font-family: ${bo}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${Qa}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${A.frameTitle.size}px; font-weight: ${A.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${A.stubName.size}px; font-weight: ${A.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${A.label.size}px; font-weight: ${A.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${A.sublabel.size}px; font-weight: ${A.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${A.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${A.groupLabel.size}px; font-weight: ${A.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${A.edgeLabel.size}px; font-weight: ${A.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${A.badge.size}px; font-weight: ${A.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${A.title.size}px; font-weight: ${A.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${A.callout.size}px; font-weight: ${A.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function Vy(t) {
  return By.replace(/PREFIX/g, t);
}
const Lc = {
  maxScale: le.maxScale,
  pad: le.pad
};
function Nc(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function Qs(t, e) {
  const n = t.rect, s = Math.max(1, e.width - 2 * e.pad), o = Math.max(1, e.height - e.top - 2 * e.pad), r = s / Math.max(1, n.width), i = o / Math.max(1, n.height), a = Lc.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(r, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function Jy(t, e, n, s) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const o = Nc(s), r = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: r };
  const a = o.x + e.zoom * (t.cx - e.cx) / (1 - i), c = o.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - o.x) / t.zoom + t.cx, h = (c - o.y) / t.zoom + t.cy;
  return { cx: l - (a - o.x) / r, cy: h - (c - o.y) / r, zoom: r };
}
function Pn(t, e) {
  const n = Nc(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function eo(t, e, n, s) {
  const o = Pn(t, e);
  return { x: o.x + n * o.scale, y: o.y + s * o.scale };
}
const ze = {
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
class qy {
  constructor(e, n, s) {
    this.doc = e, this.measure = s, this.root = O(e, "g", { class: "rv-hud" }, n), this.noteLayer = O(e, "g", {}, this.root), this.titleLayer = O(e, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(e, n) {
    const s = /* @__PURE__ */ new Set(), o = fc(n);
    for (const r of e) {
      s.add(r.key);
      let i = this.titles.get(r.key);
      if (!i) {
        const a = O(this.doc, "g", {}, this.titleLayer), c = O(this.doc, "rect", { class: "rv-title-rule", x: Oe.titleX, y: Oe.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new it(this.doc, a, "rv-title-text", A.title, this.measure) }, this.titles.set(r.key, i);
      }
      i.text.set(r.text, { x: Oe.titleX + 13, y: Oe.titleY, anchor: "start", width: o, line: A.title.line }), U(i.rule, "height", Math.max(1, i.text.lineCount()) * A.title.line - 4), te(i.root, r.opacity);
    }
    for (const [r, i] of this.titles)
      s.has(r) || (i.root.remove(), this.titles.delete(r));
  }
  noteSize(e, n = Oe.noteMax) {
    const s = Ge(e, A.callout, n, this.measure);
    let o = 0;
    for (const r of s) o = Math.max(o, this.measure.width(r, A.callout));
    return { width: Math.ceil(o) + 2 * Oe.notePadX, height: s.length * A.callout.line + 2 * Oe.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(e, n, s, o, r, i = []) {
    const a = ze.bigShare * r.width * r.height, c = i.filter((h) => h.width * h.height <= a);
    let l = null;
    return [Oe.noteMax, ...ze.narrower.filter((h) => h < Oe.noteMax)].forEach((h, u) => {
      if (l && l.score < ze.cover) return;
      const d = this.placeWrapped(e, h, n, s, o, r, c), f = d.score + u * ze.narrowCost;
      (!l || f < l.score) && (l = { score: f, placement: d.placement });
    }), l?.placement ?? { dx: 0, dy: 0, ...this.noteSize(e), wrap: Oe.noteMax };
  }
  placeWrapped(e, n, s, o, r, i, a) {
    const c = this.noteSize(e, n), l = c.width, h = c.height, u = s.x + s.width / 2, d = s.y + s.height / 2, f = ($) => Math.max(i.x, Math.min(i.x + i.width - l, $)), p = ($) => Math.max(i.y, Math.min(i.y + i.height - h, $)), m = [];
    for (const $ of ze.rings) {
      const E = Oe.noteGap + $;
      for (const _ of ze.angles) {
        const R = Math.cos(_ * Math.PI / 180), z = -Math.sin(_ * Math.PI / 180), C = Math.min(
          Math.abs(R) > 1e-6 ? (s.width / 2 + E + l / 2) / Math.abs(R) : 1 / 0,
          Math.abs(z) > 1e-6 ? (s.height / 2 + E + h / 2) / Math.abs(z) : 1 / 0
        );
        m.push([f(u + R * C - l / 2), p(d + z * C - h / 2)]);
      }
    }
    const y = Math.min(ze.grid, Math.max(ze.gridMin, Math.round(Math.min(i.width, i.height) / ze.gridCells)));
    for (let $ = i.y; $ <= i.y + i.height - h; $ += y)
      for (let E = i.x; E <= i.x + i.width - l; E += y) m.push([E, $]);
    const b = ($) => on($, s) >= 0.5 * Math.min($.width * $.height, s.width * s.height), k = o.rects.filter(($) => !b($)), S = [];
    for (const $ of o.lines)
      for (let E = 0; E + 1 < $.length; E++) {
        const _ = $[E], R = $[E + 1];
        S.push([_.x, _.y, R.x, R.y]);
      }
    let v = m[0] ?? [u, d], w = 1 / 0;
    return m.forEach(([$, E], _) => {
      const R = { x: $, y: E, width: l, height: h }, z = Math.max($, Math.min(u, $ + l)), C = Math.max(E, Math.min(d, E + h)), Q = Math.max(s.x, Math.min(z, s.x + s.width)), H = Math.max(s.y, Math.min(C, s.y + s.height));
      let q = _ * ze.order + Math.hypot(z - Q, C - H) * ze.length;
      on(R, s) > 0 && (q += ze.forbid);
      for (const ne of a) (on(R, ne) > 0 || on(ne, s) === 0 && $n(z, C, Q, H, ne)) && (q += ze.forbid);
      for (const ne of r) {
        if (q >= w) return;
        on(R, ne.bubble) > 0 && (q += ze.forbid), $n(z, C, Q, H, ne.bubble) && (q += ze.forbid);
        const [oe, Y, re, W] = ne.leader;
        $n(oe, Y, re, W, R) && (q += ze.forbid);
      }
      let he = 0, fe = 0;
      for (const ne of k) {
        if (q >= w) return;
        const oe = on(R, ne);
        oe > 0 && (he += oe, fe++), $n(z, C, Q, H, ne) && (q += ze.leaderText);
      }
      he > 0 && (q += ze.cover + fe * ze.object + he * ze.area);
      for (const [ne, oe, Y, re] of S) {
        if (q >= w) return;
        $n(ne, oe, Y, re, R) && (q += ze.line);
      }
      q < w && (w = q, v = [$, E]);
    }), { score: w, placement: { dx: v[0] - u, dy: v[1] - d, width: l, height: h, wrap: n } };
  }
  leader(e, n) {
    const s = e.x + e.width / 2, o = e.y + e.height / 2, r = s + n.dx, i = o + n.dy, a = Math.max(r, Math.min(s, r + n.width)), c = Math.max(i, Math.min(o, i + n.height)), l = Math.max(e.x, Math.min(a, e.x + e.width)), h = Math.max(e.y, Math.min(c, e.y + e.height));
    return [a, c, l, h];
  }
  drawNote(e, n, s) {
    let o = this.notes.get(e.key);
    if (!o) {
      const f = O(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [k, S] of this.notes) Gi(k, e.key) > 0 && (p === null || Gi(k, this.keyOf(p)) < 0) && (p = S.root);
      this.noteLayer.insertBefore(f, p);
      const m = O(this.doc, "line", { class: "rv-note-leader" }, f), y = O(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), b = O(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: b, leader: m, dot: y, text: new it(this.doc, f, "rv-note-text", A.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, o);
    }
    const r = n.x + n.width / 2, i = n.y + n.height / 2, a = r + s.dx, c = i + s.dy;
    U(o.box, "x", a), U(o.box, "y", c), U(o.box, "width", s.width), U(o.box, "height", s.height), o.text.set(e.text, { x: a + Oe.notePadX, y: c + Oe.notePadY, anchor: "start", width: s.wrap + 1, line: A.callout.line });
    const l = Math.max(a, Math.min(r, a + s.width)), h = Math.max(c, Math.min(i, c + s.height)), u = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(h, n.y + n.height));
    return U(o.leader, "x1", l), U(o.leader, "y1", h), U(o.leader, "x2", u), U(o.leader, "y2", d), U(o.dot, "cx", u), U(o.dot, "cy", d), te(o.root, e.opacity), { x: a, y: c, width: s.width, height: s.height };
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
function Gi(t, e) {
  const n = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const r = n[o], i = s[o];
    if (r !== i)
      return r === void 0 ? -1 : i === void 0 ? 1 : typeof r == "number" && typeof i == "number" ? r - i : String(r) < String(i) ? -1 : 1;
  }
  return 0;
}
function Zc(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: Nm(t),
    observeSize: (n, s) => {
      const o = () => {
        const i = n.getBoundingClientRect();
        s(i.width, i.height);
      }, r = e?.ResizeObserver;
      if (r) {
        const i = new r((a) => {
          const c = a[a.length - 1];
          c && s(c.contentRect.width, c.contentRect.height);
        });
        return i.observe(n), o(), () => i.disconnect();
      }
      return o(), e?.addEventListener("resize", o), () => e?.removeEventListener("resize", o);
    },
    media: (n) => {
      const s = e?.matchMedia?.(n);
      return s ? {
        matches: () => s.matches,
        subscribe: (o) => (s.addEventListener("change", o), () => s.removeEventListener("change", o))
      } : null;
    }
  };
}
const Yy = ["light", "dark", "auto"], Ky = ["full", "reduced", "auto"], Wi = ["step", "error", "select", "interact"], Ui = Ji([]);
let Xy = 0;
const Qy = 16 / 9;
class ir {
  constructor(e, n, s, o, r) {
    this.host = e, this.program = r ?? jc(s);
    const i = o.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = Hi(o.theme ?? "auto"), this.motionSetting = Bi(o.motion ?? "auto"), this.current = i, this.ready = new Promise((l) => {
      this.resolveReady = l;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++Xy)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [Vy(this.prefix), ...[...Hn.values()].map((l) => l.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(tc, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = O(a, "g", { class: "rv-stage" }, this.svg), this.hud = new qy(a, this.svg, e.measure), this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
    for (const l of this.program.scenes) this.createView(l);
    n.appendChild(this.root), this.enterStep(i, !1), this.cleanups.push(e.observeSize(n, (l, h) => this.resize(l, h)));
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
  timeline = Ui;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : Qy;
  }
  createView(e) {
    const n = this.root.ownerDocument, s = this.views.get(e.index), o = e.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(e.index)}`, aspect: this.aspect() });
    U(o.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(o.element), s.view.destroy()) : this.stage.appendChild(o.element), this.views.set(e.index, { view: o, scene: e, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : Ui, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
  }
  refreshRetiming() {
    const e = this.retimings.get(this.current) ?? /* @__PURE__ */ new Map();
    e.size === this.activeRetiming.size && [...e].every(([s, o]) => this.activeRetiming.get(s) === o) || this.current < 0 || (this.activeRetiming = new Map(e), this.timeline = this.program.timeline(this.current, this.activeRetiming, this.motion));
  }
  emit(e, n) {
    const s = this.listeners.get(e);
    if (!s || s.size === 0) {
      e === "error" && console.error(n);
      return;
    }
    for (const o of [...s])
      try {
        o(n);
      } catch (r) {
        e !== "error" ? this.emit("error", r instanceof Error ? r : new Error(String(r))) : console.error(r);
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
    const s = e >= 0 && (n.animate ?? e === this.current + 1);
    this.settle(!1), this.enterStep(e, s), this.running = !0;
    const o = new Promise((r) => {
      this.pending = { resolve: r, kind: s ? "run" : "draw" };
    });
    return this.hasSize() || this.settle(!0), this.invalidate(), this.emitStep(e), o;
  }
  next() {
    return this.guard(), this.current + 1 >= this.program.length ? Promise.resolve({ completed: !0 }) : this.setStep(this.current + 1);
  }
  prev() {
    return this.guard(), this.current <= -1 ? Promise.resolve({ completed: !0 }) : this.setStep(this.current - 1, { animate: !1 });
  }
  seek(e, n) {
    if (this.guard(), this.checkStep(e), typeof n != "number" || !Number.isFinite(n) || n < 0) throw new RangeError(`The time must be a finite number of at least 0; got ${String(n)}.`);
    const s = e !== this.current;
    this.runWithin = null, this.settle(!1), s ? this.enterStep(e, !0) : this.refreshRetiming(), this.t = e >= 0 ? n : 0, this.running = !1, this.lastTime = null, s && this.emitStep(e), this.drawNow();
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
    const s = new Set(this.program.timeline(e).actions.map((r) => r.id));
    for (const [r, i] of Object.entries(n)) {
      if (!s.has(r)) throw new RangeError(`Step ${String(e)} has no action ${JSON.stringify(r)}.`);
      if (i !== null && (typeof i != "number" || !Number.isFinite(i) || i < 0)) throw new RangeError(`The start of ${JSON.stringify(r)} must be a finite number of at least 0, or null; got ${String(i)}.`);
    }
    const o = new Map(this.retimings.get(e) ?? []);
    for (const [r, i] of Object.entries(n))
      i === null ? o.delete(r) : o.set(r, i);
    o.size === 0 ? this.retimings.delete(e) : this.retimings.set(e, o), this.stepsCache = null;
  }
  setTheme(e) {
    this.guard(), this.themeSetting = Hi(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = Bi(e), this.applyMotion();
  }
  on(e, n) {
    if (this.guard(), !Wi.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${Wi.join(", ")}.`);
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
      for (const e of this.views.values()) e.view.destroy();
      this.views.clear(), this.root.remove(), this.settle(!1), this.listeners.clear(), this.resolveReady?.(), this.resolveReady = null;
    }
  }
  hasSize() {
    return this.width > 0 && this.height > 0;
  }
  resize(e, n) {
    if (this.destroyed) return;
    const s = this.hasSize(), o = Math.max(0, e), r = Math.max(0, n);
    if (!(s && o === this.width && r === this.height)) {
      if (this.width = o, this.height = r, this.svg.setAttribute("viewBox", `0 0 ${String(Math.max(1, this.width))} ${String(Math.max(1, this.height))}`), this.placements.clear(), this.titleInsets.clear(), s && !this.hasSize() && this.settle(!0), this.hasSize())
        for (const i of [...this.views.values()]) i.view.fits(this.aspect()) || this.createView(i.scene);
      !s && this.hasSize() && this.running && this.t < this.timeline.runEnd && (this.t = this.timeline.runEnd), this.invalidate();
    }
  }
  invalidate() {
    this.destroyed || this.frameHandle || !this.hasSize() || (this.frameHandle = this.host.requestFrame((e) => this.tick(e)));
  }
  tick(e) {
    if (this.frameHandle = 0, this.destroyed) return;
    this.running && this.lastTime !== null && this.advance(Math.max(0, e - this.lastTime)), this.lastTime = this.running ? e : null;
    const n = this.drawNow(), s = this.pending;
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), this.running && (this.t < Math.max(this.timeline.runEnd, Jc(this.motion)) || n) && this.invalidate();
  }
  advance(e) {
    let n = e;
    const s = this.timeline.runEnd;
    if (this.runWithin !== null && this.t < s) {
      const o = Math.max(this.rate, s / this.runWithin), r = (s - this.t) / o;
      if (n <= r) {
        this.t += n * o;
        return;
      }
      this.t = s, n -= r;
    }
    this.t += n * this.rate;
  }
  clock() {
    return this.t;
  }
  goTo(e, n, s) {
    const o = this.current;
    this.setStep(e, { animate: n }), this.current === e && e !== o && s !== null && (this.runWithin = s);
  }
  viewport(e) {
    let n = this.titleInsets.get(e.index);
    return n === void 0 && (n = Un(e.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(e.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: Lc.pad };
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
    const o = e >= 0 ? this.program.at(e).step : -1, r = n.engine.frame(o, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(s.view, r, o, i), c = this.timeline.byId.get("scene"), l = e > 0 && c !== void 0 && this.t < c.start + c.duration, h = l ? Ke(c, this.t) : 1, u = [...r.common.titles], d = [], f = l ? this.program.sceneOf(e - 1) : null;
    for (const [b, k] of this.views)
      b !== n.index && b !== f?.index && U(k.view.element, "visibility", "hidden");
    if (f && f.index !== n.index) {
      const b = this.views.get(f.index);
      if (b) {
        const k = this.program.at(e - 1).step, S = f.engine.leaving(k, this.t, this.motion), v = this.viewport(f), w = Qs(b.view.bounds(S.common.camera.to, { step: k, frame: S }), v);
        this.place(b, w, 1, v), U(b.view.element, "visibility", null), te(b.view.element, 1 - h), b.view.draw(S, { zoom: w.zoom, fromZoom: w.zoom, toZoom: w.zoom, p: 1 }), u.push(...S.common.titles.map(($) => ({ ...$, opacity: $.opacity * (1 - h) })));
        for (const $ of S.common.callouts) d.push({ frame: { ...$, opacity: $.opacity * (1 - h) }, placed: b, at: { step: k, frame: S }, camera: w, target: w, viewport: v });
      }
    }
    const p = r.common.camera.p, m = this.running && !l && r.common.camera.fade >= 1 && p > 0 && p < 1, y = m ? a.from : a.view;
    this.place(s, y, r.common.camera.fade, i), this.composite(m ? { from: a.from, view: a.view, viewport: i } : null), U(s.view.element, "visibility", null), te(s.view.element, h), s.view.draw(r, { zoom: y.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p }), this.crossFade(s, a.from, r.common.camera.fade, i), this.hud.drawTitles(u, this.width);
    for (const b of r.common.callouts) {
      const k = b.step === o ? a.to : a.from;
      d.push({ frame: b, placed: s, at: { step: o, frame: r }, camera: a.view, target: k, viewport: i });
    }
    return this.drawNotes(d), r.loops === !0;
  }
  cameraFor(e, n, s, o) {
    const r = n.common.camera, i = Qs(e.bounds(r.from, { step: s - 1, frame: n }), o), a = Qs(e.bounds(r.to, { step: s, frame: n }), o);
    return { view: Jy(i, a, r.p, o), from: i, to: a };
  }
  place(e, n, s, o) {
    const r = Pn(n, o);
    U(e.view.world, "transform", Xe(r.x, r.y, r.scale)), te(e.view.world, Math.min(1, Math.max(0, s))), s >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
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
      const o = Pn(e.from, e.viewport), r = Pn(e.view, e.viewport), i = r.scale / o.scale, a = r.x - i * o.x, c = r.y - i * o.y;
      n = `translate(${x(a)}px, ${x(c)}px) scale(${String(Math.round(i * 1e6) / 1e6)})`, s = Xe(-a / i, -c / i, 1 / i);
    }
    U(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(e, n, s, o) {
    if (s >= 1) return;
    const r = e.view.content.cloneNode(!0), i = Pn(n, o), a = O(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: Xe(i.x, i.y, i.scale) });
    te(a, 1 - s), a.appendChild(r), e.snapshot ? e.snapshot.replaceWith(a) : e.view.element.insertBefore(a, e.view.world), e.snapshot = a;
  }
  placementsFor(e, n, s, o) {
    const r = `${String(e.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(r);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(r, a);
    const c = n >= 0 ? e.scene.scene.steps[n] : void 0, l = c?.callout ?? [];
    if (l.length === 0) return a;
    const h = e.view, u = { step: n, frame: null }, d = (k) => {
      const S = eo(s, o, k.x, k.y);
      return { x: S.x, y: S.y, width: k.width * s.zoom, height: k.height * s.zoom };
    }, f = h.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((k) => k.map((S) => eo(s, o, S.x, S.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, Oe.titleMax + 40), height: Oe.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, y = [], b = (c?.focus ?? []).flatMap((k) => {
      const S = h.anchor(k, u);
      return S ? [d(S)] : [];
    });
    return l.forEach((k, S) => {
      const v = h.anchor(k.at, u);
      if (!v) return;
      const w = d(v), $ = this.hud.place(k.text, w, p, y, m, b);
      y.push({ bubble: { x: w.x + w.width / 2 + $.dx, y: w.y + w.height / 2 + $.dy, width: $.width, height: $.height }, leader: this.hud.leader(w, $) }), a.set(`callout:${String(n)}:${String(S)}`, $);
    }), a;
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const s of e) {
      const o = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), r = s.placed.view.anchor(s.frame.at, s.at);
      if (!o || !r) continue;
      const i = eo(s.camera, s.viewport, r.x, r.y);
      this.hud.drawNote(s.frame, { x: i.x, y: i.y, width: r.width * s.camera.zoom, height: r.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function Hi(t) {
  if (!Yy.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function Bi(t) {
  if (!Ky.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function ev(t, e, n, s) {
  if (!(t instanceof ir)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, s);
}
function tv(t, e, n, s = {}) {
  return new ir(t, e, n, s, Cc(n));
}
function nv(t, e, n, s = {}) {
  return new ir(t, e, n, s);
}
function dv(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return nv(Zc(t.ownerDocument), t, e, n);
}
const sv = 900;
function to(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function no() {
  return [...Hn.keys()];
}
function ov(t) {
  const e = [];
  if (!to(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${we(no())}.` });
  else if (!Hn.has(n)) {
    const s = Rs.includes(n), o = s ? void 0 : at(n, no());
    e.push({
      path: "template",
      message: s ? `The template ${Z(n)} is not drawn by this build of the library.` : `Unknown template ${Z(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${we(no())}.`
    });
  }
  if (!to(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in t.data && e.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(t))
    av.has(s) || e.push({ path: Dn([s]), message: `A visual has no field ${Z(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${Z(s)} into "data" if it belongs to the scene, or remove it.` });
  return to(t.data) && "scenes" in t.data && e.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), e;
}
function rv(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const iv = /* @__PURE__ */ new Set(["template", "steps"]), av = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function cv(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", s = e?.[2] ?? "";
  return iv.has(n) ? t : n === "" ? `data${t}` : `data.${n}${s}`;
}
function so(t) {
  return t.map((e) => ({ ...e, path: cv(e.path) }));
}
function lv(t) {
  const e = ov(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = Ic(rv(t));
  return n.ok ? { ok: !0, value: n.value, warnings: so(n.warnings) } : { ok: !1, issues: so(n.issues), warnings: so(n.warnings) };
}
function hv(t, e, n, s) {
  const o = lv(n);
  if (!o.ok) throw new Vi(o.issues, o.warnings);
  const r = s.theme, i = tv(t, e, o.value, { theme: r, step: -1 }), a = s.fullLength === !0 ? null : sv;
  return {
    viz: i,
    goTo(c, l) {
      ev(i, c, l.animate, a);
    },
    destroy() {
      i.destroy();
    }
  };
}
function fv(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return hv(Zc(t.ownerDocument), t, e, n);
}
export {
  Vi as VizValidationError,
  dv as createViz,
  uv as listSteps,
  fv as mount,
  Ic as validateScene,
  lv as validateVisual
};
