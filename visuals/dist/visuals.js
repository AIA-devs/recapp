const Oc = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function Dn(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : Oc.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class zo {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], s = []) {
    this.prefix = e, this.errors = n, this.warnings = s;
  }
  error(e, n, s) {
    this.errors.push(rr([...this.prefix, ...e], n, s));
  }
  warn(e, n, s) {
    this.warnings.push(rr([...this.prefix, ...e], n, s));
  }
  child(e) {
    return new zo([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function rr(t, e, n) {
  const s = { path: Dn(t), message: e };
  return n !== void 0 && (s.hint = n), s;
}
class Fi extends Error {
  issues;
  warnings;
  constructor(e, n = []) {
    const s = e[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", r = e.length > 1 ? ` (and ${e.length - 1} more)` : "";
    super(`Invalid visual. ${o}${r}`), this.name = "VizValidationError", this.issues = e, this.warnings = n;
  }
}
function Tc(t, e) {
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
function Ze(t) {
  return t > 0 ? t >= 1 ? 1 : t : 0;
}
function Be(t, e, n) {
  return t + (e - t) * n;
}
function ht(t, e, n) {
  return { from: t, to: e, p: t === e ? 1 : n };
}
const Pc = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], Ac = ["insert", "update", "delete", "addColumn", "removeColumn"], ve = {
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
function Eo(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of Pc) e.set(s, n++);
  for (const s of t) e.has(s) || e.set(s, n++);
  for (const s of Ac) e.set(s, n);
  return n++, e.set("scene", n), e;
}
const Rc = Eo();
function Gi(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), s = e.motion ?? "full", o = e.kinds ?? Rc, r = t.some((y) => y.timing.at === "lead") ? ve.lead : 0, i = t.some((y) => y.kind === "appear") ? r + ve.main : r, a = /* @__PURE__ */ new Map();
  let c = i, l = i, h = i, u = !0;
  for (const y of t) {
    const w = y.timing;
    switch (w.at) {
      case "lead":
        a.set(y.id, { seed: y, start: 0, duration: ve.lead });
        break;
      case "t0":
        a.set(y.id, { seed: y, start: r, duration: w.duration });
        break;
      case "t1":
        a.set(y.id, { seed: y, start: i, duration: w.duration });
        break;
      case "mover":
        a.set(y.id, { seed: y, start: i, duration: w.segments.reduce(($, E) => $ + E.duration, 0) });
        break;
      case "message":
        a.set(y.id, { seed: y, start: c, duration: w.duration }), c += w.duration;
        break;
      case "packet":
        !u && !w.withPrevious && (l = h), u = !1, a.set(y.id, { seed: y, start: l, duration: w.duration }), h = Math.max(h, l + w.duration);
        break;
    }
  }
  for (const [y, w] of n) {
    const $ = a.get(y);
    $ && ($.start = w);
  }
  const d = /* @__PURE__ */ new Map(), f = (y, w) => {
    y !== null && d.set(y, Math.min(d.get(y) ?? 1 / 0, w));
  };
  for (const y of a.values()) {
    const w = y.seed.timing;
    if (w.at === "packet" && f(w.arrives, y.start + y.duration), w.at === "mover") {
      let $ = y.start;
      for (const E of w.segments) {
        $ += E.duration;
        for (const S of E.arrives) f(S, $);
      }
      f(w.self, y.start + y.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const y of a.values()) {
    const w = y.seed.waitFor;
    if (w === void 0) continue;
    const $ = d.get(w);
    $ !== void 0 && (p.add(y.seed.id), y.duration = ve.wait, n.has(y.seed.id) || (y.start = $));
  }
  if (s === "reduced")
    for (const y of a.values())
      !n.has(y.seed.id) && (y.seed.timing.at === "message" || p.has(y.seed.id)) && (y.start = r), y.duration = ve.reduced;
  const m = (y) => o.get(y.kind) ?? 1e3, v = [...a.values()].sort((y, w) => y.start - w.start || m(y.seed) - m(w.seed) || y.seed.stepOrder - w.seed.stepOrder || y.seed.sceneOrder - w.seed.sceneOrder || Ic(y.seed.id, w.seed.id)).map((y) => ({ id: y.seed.id, kind: y.seed.kind, targets: [...y.seed.targets], start: y.start, duration: y.duration }));
  let b = 0, k = 1 / 0, M = -1 / 0;
  for (const y of v)
    b = Math.max(b, y.start + y.duration), a.get(y.id)?.seed.timing.at === "packet" && (k = Math.min(k, y.start), M = Math.max(M, y.start + y.duration));
  return {
    motion: s,
    actions: v,
    byId: new Map(v.map((y) => [y.id, y])),
    runEnd: b,
    t0: r,
    t1: i,
    waiting: p,
    packetSpan: k === 1 / 0 ? null : { p0: k, p1: M }
  };
}
function Ic(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function rt(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : Ze((e - t.start) / t.duration) : 1;
}
function Cc(t, e, n) {
  const s = t.runEnd, o = e.start + e.duration;
  if (n < s || t.packetSpan === null)
    return n >= e.start && n < o ? (n - e.start) / e.duration : null;
  const { p0: r, p1: i } = t.packetSpan, a = s + ve.pause;
  if (n < a) return null;
  const c = i - r + ve.pause, l = Math.floor((n - a) / c), h = n - (a + l * c), u = e.start - r;
  return h >= u && h < u + e.duration ? (h - u) / e.duration : null;
}
function jc(t) {
  return t === "reduced" ? ve.reduced : ve.leave;
}
function jn(t, e) {
  return 1 - Ze(t / (e === "reduced" ? ve.reduced : ve.leave));
}
const B = {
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
}, Ye = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function eo(t) {
  const e = Object.values(t).filter((s) => typeof s == "number");
  return Object.entries(t).filter(([s, o]) => e.indexOf(+s) === -1).map(([s, o]) => o);
}
function ir(t, e = "|") {
  return t.map((n) => Ji(n)).join(e);
}
function to(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class Lc {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function Oo(t) {
  return new Lc(t);
}
function Nc(t) {
  return t == null;
}
function To(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function Zc(t, e) {
  const n = t / e, s = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < o ? 0 : n - s;
}
function Ft(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function Wi(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function zt(t) {
  return Wi(t._zod.def) ?? t._zod.def.shape;
}
function Ui(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const s = n();
      return Ft(this, e, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function Hi(t, e, n) {
  e in t ? Ft(t, e, n) : t[e] = n;
}
function Yt(t, e, n, s) {
  const o = zt(e);
  for (const r of n) {
    const i = Object.getOwnPropertyDescriptor(o, r);
    i.enumerable && (i.get ? Ui(t, r, () => {
      const a = e._zod.def.shape[r];
      return s ? s(a, r) : a;
    }) : Hi(t, r, s ? s(i.value, r) : i.value));
  }
}
function Dc(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.enumerable && (s.get ? Ui(t, n, () => e[n]) : Hi(t, n, s.value));
  }
}
function st(...t) {
  const e = {};
  for (const n of t) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(e, s);
  }
  return Object.defineProperties({}, e);
}
function Fc(t) {
  return JSON.stringify(t);
}
function Gc(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const Bi = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function fs(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const Wc = /* @__PURE__ */ Oo(() => {
  if (pt.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function dn(t) {
  if (fs(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(fs(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function Vi(t) {
  return dn(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const Uc = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function fn(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function Gt(t, e, n) {
  const s = new t._zod.constr(e ?? t._zod.def);
  return (!e || n?.parent) && (s._zod.parent = t), s;
}
function Q(t) {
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
function Ji(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function Hc(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const qi = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, Bc = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function Vc(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const r = {};
  return Yt(r, t, Os(t, e)), Gt(t, st(n, { shape: r, checks: [] }));
}
function Os(t, e) {
  const n = zt(t), s = [];
  for (const o of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    e[o] && s.push(o);
  }
  return s;
}
function Jc(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const r = new Set(Os(t, e)), i = {};
  return Yt(i, t, Reflect.ownKeys(zt(t)).filter((a) => !r.has(a))), Gt(t, st(n, { shape: i, checks: [] }));
}
function qc(t, e) {
  if (!dn(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const o = zt(t);
    for (const r of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(o, r) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return Gt(t, st(t._zod.def, { shape: Ki(t, e) }));
}
function Ki(t, e) {
  const n = {};
  return Yt(n, t, Reflect.ownKeys(zt(t))), Dc(n, e), n;
}
function Kc(t, e) {
  if (!dn(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return Gt(t, st(t._zod.def, { shape: Ki(t, e) }));
}
function Yc(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  Yt(n, t, Reflect.ownKeys(zt(t))), Yt(n, e, Reflect.ownKeys(zt(e)));
  const s = st(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return Gt(t, s);
}
function ar(t, e, n, s = "partial") {
  const r = e._zod.def.checks;
  if (r && r.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(Os(e, n)) : void 0, c = {};
  return Yt(c, e, Reflect.ownKeys(zt(e)), t && ((l, h) => a && !a.has(h) ? l : new t({ type: "optional", innerType: l }))), Gt(e, st(e._zod.def, { shape: c, checks: [] }));
}
function Xc(t, e, n) {
  const s = n ? new Set(Os(e, n)) : void 0, o = {};
  return Yt(o, e, Reflect.ownKeys(zt(e)), (r, i) => (
    // overwrite with non-optional
    s && !s.has(i) ? r : new t({ type: "nonoptional", innerType: r })
  )), Gt(e, st(e._zod.def, { shape: o }));
}
function _t(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function Qc(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function cn(t, e) {
  return e.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(t), n;
  });
}
function wn(t) {
  return typeof t == "string" ? t : t?.message;
}
function cr(t) {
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
function no(t, e, n) {
  var s;
  for (let o = e; o < t.length; o++)
    (s = t[o]).schema ?? (s.schema = n);
}
function jt(t, e, n) {
  var s;
  const o = t.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = t).schema ?? (s.schema = t.inst) : t.schema = t.inst);
  const r = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : wn(t.inst?._zod.def?.error?.(t)) ?? wn(r?.(t)) ?? wn(e?.error?.(t)) ?? wn(n.customError?.(t)) ?? wn(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const el = /[\uD800-\uDBFF]/;
function Po(t) {
  const e = t.length;
  if (!el.test(t))
    return e;
  let n = e;
  for (let s = 0; s < e - 1; s++)
    (t.charCodeAt(s) & 64512) === 55296 && (t.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function Ao(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function tl(t) {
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
function nl(t, e) {
  for (const n in e) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.get ? Object.defineProperty(t, n, { ...s, enumerable: !1 }) : sl(t, n, s.value);
  }
}
function Lt(t, e, n, s = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function Yi(t, e, n) {
  return Lt(t, e, n, !1);
}
function Xi(t, e) {
  for (const n in t) {
    const s = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return Lt(this, n, s(this));
      },
      set(o) {
        Lt(this, n, o);
      }
    });
  }
  return e;
}
function sl(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : Lt(this, e, n.bind(this));
    },
    set(s) {
      Lt(this, e, s);
    }
  });
}
function ol(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let js, Pt = !1;
const rl = {
  configurable: !0,
  get() {
    Pt = !0;
  }
};
function fe(t, e, n) {
  const s = Object.getPrototypeOf(t._zod);
  if (e in s && js !== t._zod) {
    js = void 0;
    return;
  }
  js = t._zod, Object.defineProperty(s, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, rl);
      const o = Pt;
      Pt = !1;
      try {
        const r = n(this);
        return Pt ? delete this[e] : Object.defineProperty(this, e, { configurable: !0, writable: !0, value: r }), Pt = Pt || o, r;
      } catch (r) {
        throw delete this[e], Pt = Pt || o, r;
      }
    },
    set(o) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, value: o });
    }
  });
}
function il(t, e, n, s) {
  const o = ol(t, e);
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
const al = "~constantCatch";
function cl(t) {
  const e = () => t;
  return e[al] = !0, e;
}
var lr;
const Ls = { value: void 0, enumerable: !1 };
let hr = "captureStackTrace" in Error ? Error : null;
function ll(t) {
  const e = hr;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return hr = null, new t();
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
function A(t, e, n, s) {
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
      Ls.value = new r(f);
      try {
        Object.defineProperty(d, "_zod", Ls);
      } finally {
        Ls.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, f), a) {
      const m = Object.getPrototypeOf(d), v = d._zod.constr.prototype;
      let b = m;
      for (; b && b !== v; )
        b = Object.getPrototypeOf(b);
      const k = b ?? m;
      a.has(k) || (a.add(k), nl(k, i));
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
    const f = s?.Parent ? ll(h) : this;
    c(f, d);
    const p = f._zod.deferred;
    if (p) {
      for (const v of p)
        v();
      f._zod.deferred = void 0;
    }
    const m = globalThis.__zod_globalConfig?.postProcessor;
    return m && m(f), f;
  }
  return Object.defineProperty(u, "init", { value: c }), Object.defineProperty(u, Symbol.hasInstance, {
    value: (d) => s?.Parent && d instanceof s.Parent ? !0 : d?._zod?.traits?.has(t)
  }), Object.defineProperty(u, "name", { value: t }), u;
}
class qt extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class Qi extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(lr = globalThis).__zod_globalConfig ?? (lr.__zod_globalConfig = {});
const pt = globalThis.__zod_globalConfig;
function kt(t) {
  return t && Object.assign(pt, t), pt;
}
function hl() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, to, 2)), t.message;
}
function ul(t) {
  this._zod.message = t;
}
const dl = {
  get: hl,
  set: ul,
  enumerable: !0,
  configurable: !0
}, Ns = { value: void 0, enumerable: !1 }, ur = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), fl = (t, e) => {
  t.name = "$ZodError", Ns.value = e, Object.defineProperty(t, "issues", Ns), Ns.value = void 0, Object.defineProperty(t, "message", dl);
  const n = Object.getPrototypeOf(t);
  ur.has(n) || (ur.add(n), Object.defineProperty(n, "toString", {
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
}, pl = A("$ZodError", fl);
function ml(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function gl(t, e = (n) => n.message) {
  const n = {}, s = [];
  for (const o of t.issues)
    o.path.length > 0 ? ml(n, o.path[0], () => []).push(e(o)) : s.push(e(o));
  return { formErrors: s, fieldErrors: n };
}
function bl(t, e = (n) => n.message) {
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
function Ts(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const Ro = (t) => {
  const e = (n, s, o, r) => {
    const i = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise)
      throw new qt();
    if (a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => jt(l, i, kt())));
      throw Bi(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, Io = (t) => {
  const e = async (n, s, o, r) => {
    const i = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => jt(l, i, kt())));
      throw Bi(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, Co = (t) => (e, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, r = e._zod.run({ value: n, issues: [] }, o);
  if (r instanceof Promise)
    throw new qt();
  return r.issues.length ? ea(t, r.issues, o) : { success: !0, data: r.value };
};
function ea(t, e, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new t(e.map((o) => jt(o, n, kt()))), e = void 0, n = void 0), s;
    },
    set error(o) {
      s = o, e = void 0, n = void 0;
    }
  };
}
const jo = (t) => async (e, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let r = e._zod.run({ value: n, issues: [] }, o);
  return r instanceof Promise && (r = await r), r.issues.length ? ea(t, r.issues, o) : { success: !0, data: r.value };
}, yl = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), vl = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), wl = ((t, e, n) => {
  const s = t._zod.bag.validator;
  if (s !== void 0) {
    if (s(e) !== yl)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return xl(t, e, n);
});
function xl(t, e, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = t._zod.bag.fallbackRun;
  let r;
  if (o ? (s[vl] = !0, r = o({ value: e, issues: [] }, s)) : r = t._zod.run({ value: e, issues: [] }, s), r instanceof Promise)
    throw new qt();
  return r.issues.length === 0;
}
const kl = async (t, e, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = t._zod.run({ value: e, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, $l = (t) => {
  const e = Ro(t), n = (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return e(s, o, a, Ts(n, i));
  };
  return n;
}, Ml = (t) => {
  const e = Ro(t), n = (s, o, r, i) => e(s, o, r, Ts(n, i));
  return n;
}, _l = (t) => {
  const e = Io(t), n = async (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return await e(s, o, a, Ts(n, i));
  };
  return n;
}, Sl = (t) => {
  const e = Io(t), n = async (s, o, r, i) => await e(s, o, r, Ts(n, i));
  return n;
}, zl = (t) => (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Co(t)(e, n, o);
}, El = (t) => (e, n, s) => Co(t)(e, n, s), Ol = (t) => async (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return jo(t)(e, n, o);
}, Tl = (t) => async (e, n, s) => jo(t)(e, n, s), Pl = /^[cC][0-9a-z]{6,}$/, Al = /^[0-9a-z]+$/, Rl = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, Il = /^[0-9a-vA-V]{20}$/, Cl = /^[A-Za-z0-9]{27}$/, jl = /^[a-zA-Z0-9_-]{21}$/;
function Ll(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const Nl = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, Zl = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, dr = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, Dl = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, Fl = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function Gl() {
  return new RegExp(Fl, "u");
}
const Wl = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, Ul = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, Hl = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, Bl = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, Vl = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, Jl = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, ql = /^https?$/, Kl = /^\+[1-9]\d{6,14}$/, ta = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function Yl(t) {
  return new RegExp(`^${t}$`);
}
const Xl = /* @__PURE__ */ Yl(ta);
function so(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function Ql(t) {
  return new RegExp(`^${so(t)}$`);
}
function eh(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${so({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, s = t.local ? `${n}|${so({ precision: t.precision })}` : n;
  return new RegExp(`^${ta}T(?:${s})$`);
}
const th = /^[\s\S]{0,}$/, nh = /^-?\d+$/, Lo = /^-?\d+(?:\.\d+)?$/, sh = /^(?:true|false)$/i, oh = /^[^A-Z]*$/, rh = /^[^a-z]*$/, tt = /* @__PURE__ */ A("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), No = (t) => {
  const e = t.value;
  return !Nc(e) && e.length !== void 0;
}, ps = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, na = /* @__PURE__ */ A("$ZodCheckLessThan", (t, e) => {
  tt.init(t, e);
  const n = ps[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value <= e.value : s.value < e.value) || s.issues.push({
      origin: ps[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), sa = /* @__PURE__ */ A("$ZodCheckGreaterThan", (t, e) => {
  tt.init(t, e);
  const n = ps[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value >= e.value : s.value > e.value) || s.issues.push({
      origin: ps[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), ih = /* @__PURE__ */ A("$ZodCheckMultipleOf", (t, e) => {
  tt.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : Zc(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), ah = /* @__PURE__ */ A("$ZodCheckNumberFormat", (t, e) => {
  tt.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), s = n ? "int" : "number", [o, r] = qi[e.format];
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
}), ch = /* @__PURE__ */ A("$ZodCheckMaxLength", (t, e) => {
  var n;
  tt.init(t, e), (n = t._zod.def).when ?? (n.when = No), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r > e.maximum ? Po(o) : r) <= e.maximum)
      return;
    const a = Ao(o);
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
}), lh = /* @__PURE__ */ A("$ZodCheckMinLength", (t, e) => {
  var n;
  tt.init(t, e), (n = t._zod.def).when ?? (n.when = No), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r >= e.minimum && r < e.minimum * 2 ? Po(o) : r) >= e.minimum)
      return;
    const a = Ao(o);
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
}), hh = /* @__PURE__ */ A("$ZodCheckLengthEquals", (t, e) => {
  var n;
  tt.init(t, e), (n = t._zod.def).when ?? (n.when = No), t._zod.check = (s) => {
    const o = s.value, r = o.length, i = typeof o == "string" && r >= e.length && r <= e.length * 2 ? Po(o) : r;
    if (i === e.length)
      return;
    const a = Ao(o), c = i > e.length;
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
}), Ps = /* @__PURE__ */ A("$ZodCheckStringFormat", (t, e) => {
  var n, s;
  tt.init(t, e), e.pattern ? (n = t._zod).check ?? (n.check = (o) => {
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
}), uh = /* @__PURE__ */ A("$ZodCheckRegex", (t, e) => {
  Ps.init(t, e), t._zod.check = (n) => {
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
}), dh = /* @__PURE__ */ A("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = oh), Ps.init(t, e);
}), fh = /* @__PURE__ */ A("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = rh), Ps.init(t, e);
}), ph = /* @__PURE__ */ A("$ZodCheckIncludes", (t, e) => {
  tt.init(t, e);
  const n = fn(e.includes), s = new RegExp(typeof e.position == "number" ? `^.{${e.position},}${n}` : n);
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
}), mh = /* @__PURE__ */ A("$ZodCheckStartsWith", (t, e) => {
  tt.init(t, e);
  const n = new RegExp(`^${fn(e.prefix)}.*`);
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
}), gh = /* @__PURE__ */ A("$ZodCheckEndsWith", (t, e) => {
  tt.init(t, e);
  const n = new RegExp(`.*${fn(e.suffix)}$`);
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
}), bh = /* @__PURE__ */ A("$ZodCheckOverwrite", (t, e) => {
  tt.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class yh {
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
const vh = {
  major: 4,
  minor: 6,
  patch: 7
}, $e = /* @__PURE__ */ A("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = vh;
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
          if (Qc(a) || !d._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new qt();
        if (u || p instanceof Promise)
          u = (u ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (no(a.issues, f, t), h || (h = _t(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          no(a.issues, f, t), h || (h = _t(a, f));
        }
      }
      return u ? u.then(() => a) : a;
    }, i = (a, c, l) => {
      if (_t(a))
        return a.aborted = !0, a;
      const h = r(c, o, l);
      if (h instanceof Promise) {
        if (l.async === !1)
          throw new qt();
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
          throw new qt();
        return l.then((h) => r(h, o, c));
      }
      return r(l, o, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Yi(this, "~standard", ra(this));
  },
  set "~standard"(t) {
    Lt(this, "~standard", t);
  }
}), oa = (t, e) => t.issues.length ? { issues: t.issues.map((n) => jt(n, e, kt())) } : { value: t.value };
async function wh(t, e) {
  const n = { async: !0 };
  return oa(await t._zod.run({ value: e, issues: [] }, n), n);
}
function ra(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const s = t._zod.run({ value: e, issues: [] }, n);
        if (!(s instanceof Promise))
          return oa(s, n);
      } catch {
      }
      return wh(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const Zo = /* @__PURE__ */ A("$ZodString", (t, e) => {
  $e.init(t, e), t._zod.pattern = e.pattern ?? th, t._zod.parse = (n, s) => {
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
}), we = /* @__PURE__ */ A("$ZodStringFormat", (t, e) => {
  Ps.init(t, e), Zo.init(t, e);
}), xh = /* @__PURE__ */ A("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = Zl), we.init(t, e);
}), kh = /* @__PURE__ */ A("$ZodUUID", (t, e) => {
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
    e.pattern ?? (e.pattern = dr(s));
  } else
    e.pattern ?? (e.pattern = dr());
  we.init(t, e);
}), $h = /* @__PURE__ */ A("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = Dl), we.init(t, e);
}), ia = 1, ms = 2;
function aa(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function Mh(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? aa(t) || ms : _h(t, e);
}
function _h(t, e) {
  if (!e.normalize && e.protocol?.source === ql.source && !/^https?:\/\//i.test(t))
    return ia;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? ms;
    }
    return new URL(t);
  } catch {
    return ms;
  }
}
const Sh = /[\t\n\r]/g;
function fr(t) {
  return t.replace(Sh, "");
}
function zh(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function Eh(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const Oh = /* @__PURE__ */ A("$ZodURL", (t, e) => {
  we.init(t, e), t._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = Mh(s, e);
      if (o === ia) {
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
      if (o === ms) {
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
        n.value = fr(s);
        return;
      }
      e.hostname && !zh(o, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !Eh(o, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? o.href : fr(s);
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
}), Th = /* @__PURE__ */ A("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = Gl()), we.init(t, e);
}), Ph = /* @__PURE__ */ A("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? jl : Ll(e.length)), we.init(t, e);
}), Ah = /* @__PURE__ */ A("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = Pl), we.init(t, e);
}), Rh = /* @__PURE__ */ A("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = Al), we.init(t, e);
}), Ih = /* @__PURE__ */ A("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = Rl), we.init(t, e);
}), Ch = /* @__PURE__ */ A("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = Il), we.init(t, e);
}), jh = /* @__PURE__ */ A("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = Cl), we.init(t, e);
}), Lh = /* @__PURE__ */ A("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = eh(e)), we.init(t, e);
}), Nh = /* @__PURE__ */ A("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = Xl), we.init(t, e);
}), Zh = /* @__PURE__ */ A("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = Ql(e)), we.init(t, e);
}), Dh = /* @__PURE__ */ A("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = Nl), we.init(t, e);
}), Fh = /* @__PURE__ */ A("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = Wl), we.init(t, e);
}), Gh = /^[0-9a-fA-F:.]+$/;
function ca(t) {
  return Gh.test(t) ? aa(`http://[${t}]`) : !1;
}
const Wh = /* @__PURE__ */ A("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = Ul), we.init(t, e), t._zod.check = (n) => {
    ca(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Uh = /* @__PURE__ */ A("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = Hl), we.init(t, e);
});
function Hh(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, s] = e;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : ca(n);
}
const Bh = /* @__PURE__ */ A("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = Bl), we.init(t, e), t._zod.check = (n) => {
    Hh(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function la(t) {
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
const ha = /^[0-9a-zA-Z+/]*={0,2}$/, Vh = /* @__PURE__ */ A("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = ha), we.init(t, e), t._zod.check = (n) => {
    la(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Do = /^[A-Za-z0-9_-]*$/;
function Jh(t) {
  if (!Do.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return la(n);
}
const qh = /* @__PURE__ */ A("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = Do), we.init(t, e), t._zod.check = (n) => {
    Jh(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Kh = /* @__PURE__ */ A("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = Kl), we.init(t, e);
});
function Yh(t, e = null) {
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
const Xh = /* @__PURE__ */ A("$ZodJWT", (t, e) => {
  we.init(t, e), t._zod.check = (n) => {
    Yh(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), ua = /* @__PURE__ */ A("$ZodNumber", (t, e) => {
  $e.init(t, e), t._zod.pattern = Lo, t._zod.parse = (n, s) => {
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
}), Qh = /* @__PURE__ */ A("$ZodNumberFormat", (t, e) => {
  ah.init(t, e), ua.init(t, e);
}), eu = /* @__PURE__ */ A("$ZodBoolean", (t, e) => {
  $e.init(t, e), t._zod.pattern = sh, t._zod.parse = (n, s) => {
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
}), tu = /* @__PURE__ */ A("$ZodUnknown", (t, e) => {
  $e.init(t, e), t._zod.parse = (n) => n;
}), nu = /* @__PURE__ */ A("$ZodNever", (t, e) => {
  $e.init(t, e), t._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function su(t, e) {
  const n = cr(t._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((r) => r[0])), o = t._zod.parse;
  t._zod.parse = (r, i) => {
    const a = e(r.value);
    if (a > s && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of cr(t._zod.def.checks))
        if (a > c && l._zod.def.when(r)) {
          const h = r.issues.length;
          return l._zod.check(r), r.issues[h].continue = !1, no(r.issues, h, t), r;
        }
    }
    return o(r, i);
  };
}
const ou = (t) => Array.isArray(t) ? t.length : -1;
function pr(t, e, n) {
  t.issues.length && e.issues.push(...cn(n, t.issues)), e.value[n] = t.value;
}
const ru = /* @__PURE__ */ A("$ZodArray", (t, e) => {
  $e.init(t, e);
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
        i.push(h.then((u) => pr(u, s, c)));
      else if (pr(h, s, c), a && h.issues.length !== 0 && _t(h))
        break;
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  }, su(t, ou);
});
function gs(t, e, n, s, o, r) {
  const i = n in s, a = r === "optional";
  if (!(!i && a && o === "optional")) {
    if (t.issues.length) {
      if (o !== void 0 && a && !i)
        return;
      e.issues.push(...cn(n, t.issues));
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
const iu = [];
function da(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), s = n.length ? n : iu, o = s.length ? [...e, ...s] : e;
  for (const i of o)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const r = Hc(t.shape);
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
function fa(t, e, n, s, o, r, i) {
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
    m instanceof Promise ? t.push(m.then((v) => gs(v, n, p, e, u, d))) : gs(m, n, p, e, u, d);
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
const au = /* @__PURE__ */ A("$ZodObject", (t, e) => {
  $e.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), s = n?.get ? n.get.raw : e.shape ?? {};
  if (s) {
    const l = () => {
      const h = { ...s };
      return Object.defineProperty(e, "shape", { value: h }), l.raw = h, h;
    };
    l.raw = s, Object.defineProperty(e, "shape", { get: l });
  }
  const o = Oo(() => da(e));
  fe(t, "propValues", (l) => {
    const h = l.def.shape, u = {};
    for (const d in h) {
      const f = h[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(u, d) || Ft(u, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          u[d].add(p);
        f.optin !== void 0 && u[d].add(void 0);
      }
    }
    return u;
  });
  const r = fs, i = e.catchall;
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
    for (const v of a.allKeys) {
      if (p && l.issues.length !== m) {
        if (_t(l, m))
          break;
        m = l.issues.length;
      }
      if (v === "__proto__")
        continue;
      const b = f[v], k = b._zod.optin, M = b._zod.optout, y = b._zod.run({ value: u[v], issues: [] }, h);
      y instanceof Promise ? d.push(y.then((w) => gs(w, l, v, u, k, M))) : gs(y, l, v, u, k, M);
    }
    return i ? fa(d, u, l, h, o.value, t, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), cu = /* @__PURE__ */ A("$ZodObjectJIT", (t, e) => {
  au.init(t, e);
  const n = t._zod.parse, s = Oo(() => da(e)), o = pt.memoizer, r = (f) => {
    const p = s.value, m = p.symbolKeys, v = new yh(["payload", "ctx"], { shape: f, inst: t, memo: o, syms: m }), b = (w) => `shape[${w}]._zod.run({ value: input[${w}], issues: [] }, ctx)`, k = (w, $) => `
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
    v.write("const input = payload.value;");
    const M = /* @__PURE__ */ Object.create(null);
    let y = 0;
    for (const w of p.allKeys)
      M[w] = `key_${y++}`;
    v.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const w of p.allKeys) {
      if (w === "__proto__")
        continue;
      const $ = M[w], E = typeof w == "symbol" ? `syms[${m.indexOf(w)}]` : Fc(w), S = `${E} in input`, z = f[w], O = z?._zod?.optin, N = O !== void 0, ee = z?._zod?.optout === "optional";
      if (v.write(`const ${$} = ${b(E)};`), N && ee) {
        const W = O === "optional" ? `${$}_present` : `${$}.value !== undefined || ${$}_present`;
        v.write(`
        const ${$}_present = ${S};
        if (!${$}.issues.length || ${$}_present) {
          if (${$}.issues.length) {${k($, E)}
          }

          if (${W}) {
            newResult[${E}] = ${$}.value;
          }
        }

      `);
      } else N ? (v.write(`
        if (${$}.issues.length) {${k($, E)}
        }
      `), O === "defaulted" ? v.write(`newResult[${E}] = ${$}.value;`) : v.write(`
        if (${$}.value !== undefined || ${S}) {
          newResult[${E}] = ${$}.value;
        }
      `)) : v.write(`
        const ${$}_present = ${S};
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
    return v.write("payload.value = newResult;"), v.write("return payload;"), v.compile();
  };
  let i;
  const a = fs, c = !pt.jitless, h = c && Wc.value, u = e.catchall;
  let d;
  t._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const m = f.value;
    return a(m) ? c && h && p?.async === !1 && p.jitless !== !0 ? (i || (i = r(e.shape)), f = i(f, p), u ? fa([], m, f, p, d, t, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: t
    }), f);
  };
});
function mr(t, e, n, s) {
  for (const r of t)
    if (r.issues.length === 0)
      return e.value = r.value, e;
  const o = t.filter((r) => !_t(r));
  return o.length === 1 ? (e.value = o[0].value, o[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((r) => r.issues.map((i) => jt(i, s, kt())))
  }), e);
}
const lu = /* @__PURE__ */ A("$ZodUnion", (t, e) => {
  $e.init(t, e), fe(t, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), fe(t, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), fe(t, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), fe(t, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((r) => r._zod.pattern);
      return new RegExp(`^(${o.map((r) => To(r.source)).join("|")})$`);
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
    return r ? Promise.all(i).then((a) => mr(a, s, t, o)) : mr(i, s, t, o);
  };
}), hu = /* @__PURE__ */ A("$ZodIntersection", (t, e) => {
  $e.init(t, e), t._zod.parse = (n, s) => {
    const o = n.value, r = e.left._zod.run({ value: o, issues: [] }, s), i = e.right._zod.run({ value: o, issues: [] }, s);
    return r instanceof Promise || i instanceof Promise ? Promise.all([r, i]).then(([c, l]) => gr(n, c, l)) : gr(n, r, i);
  };
});
function oo(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (dn(t) && dn(e)) {
    const n = Object.keys(e), s = Object.keys(t).filter((r) => n.indexOf(r) !== -1), o = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const r of s) {
      if (r === "__proto__")
        continue;
      const i = oo(t[r], e[r]);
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
      const o = t[s], r = e[s], i = oo(o, r);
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
function gr(t, e, n) {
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
  const c = oo(e.value, n.value);
  if (!c.valid) {
    if (_t(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const uu = /* @__PURE__ */ A("$ZodRecord", (t, e) => {
  $e.init(t, e);
  const n = pt.memoizer;
  n?.attach(t), t._zod.parse = (s, o) => {
    const r = s.value;
    if (!dn(r))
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
              issues: u.issues.map((p) => jt(p, o, kt())),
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
            p.issues.length && s.issues.push(...cn(h, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(...cn(h, f.issues)), s.value[d] = f.value);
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
        if (typeof l == "string" && Lo.test(l) && h.issues.length) {
          const p = e.keyType._zod.run({ value: Number(l), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          e.mode === "loose" ? s.value[l] = r[l] : a ? (c = c ?? [], c.push(l)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => jt(p, o, kt())),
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
          p.issues.length && s.issues.push(...cn(l, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(...cn(l, f.issues)), s.value[d] = f.value);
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
}), du = /* @__PURE__ */ A("$ZodEnum", (t, e) => {
  $e.init(t, e);
  const n = eo(e.entries), s = new Set(n);
  t._zod.values = s, fe(t, "pattern", (o) => {
    const r = eo(o.def.entries).filter((i) => Uc.has(typeof i));
    return new RegExp(r.length ? `^(${r.map((i) => fn(i.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (o, r) => {
    const i = o.value;
    return s.has(i) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: i,
      inst: t
    }), o;
  };
}), fu = /* @__PURE__ */ A("$ZodLiteral", (t, e) => {
  $e.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, fe(t, "pattern", (s) => {
    const o = s.def.values;
    return new RegExp(o.length ? `^(${o.map((r) => typeof r == "string" ? fn(r) : r ? fn(r.toString()) : String(r)).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (s, o) => {
    const r = s.value;
    return n.has(r) || s.issues.push({
      code: "invalid_value",
      values: e.values,
      input: r,
      inst: t
    }), s;
  };
}), pu = /* @__PURE__ */ A("$ZodTransform", (t, e) => {
  $e.init(t, e), t._zod.optin = "optional", pt.memoizer?.guard(t), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Qi(t.constructor.name);
    const o = e.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((i) => (n.value = i, n));
    if (o instanceof Promise)
      throw new qt();
    return n.value = o, n;
  };
});
function br(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const pa = /* @__PURE__ */ A("$ZodOptional", (t, e) => {
  $e.init(t, e), fe(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", fe(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), fe(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${To(s.source)})?$`) : void 0;
  }), t._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((r) => br(n, r)) : br(n, o);
    }
    return e.innerType._zod.run(n, s);
  };
}), mu = /* @__PURE__ */ A("$ZodExactOptional", (t, e) => {
  pa.init(t, e), fe(t, "values", (n) => n.def.innerType._zod.values), fe(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, s) => e.innerType._zod.run(n, s);
}), gu = /* @__PURE__ */ A("$ZodNullable", (t, e) => {
  $e.init(t, e), fe(t, "optin", (n) => n.def.innerType._zod.optin), fe(t, "optout", (n) => n.def.innerType._zod.optout), fe(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${To(s.source)}|null)$`) : void 0;
  }), fe(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, s) => n.value === null ? n : e.innerType._zod.run(n, s);
}), bu = /* @__PURE__ */ A("$ZodDefault", (t, e) => {
  $e.init(t, e), t._zod.optin = "defaulted", fe(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => yr(r, e)) : yr(o, e);
  };
});
function yr(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const yu = /* @__PURE__ */ A("$ZodPrefault", (t, e) => {
  $e.init(t, e), t._zod.optin = "defaulted", fe(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, s));
}), vu = /* @__PURE__ */ A("$ZodNonOptional", (t, e) => {
  $e.init(t, e), fe(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), t._zod.parse = (n, s) => {
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => vr(r, t)) : vr(o, t);
  };
});
function vr(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function wr(t, e, n, s) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((o) => jt(o, s, kt()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const wu = /* @__PURE__ */ A("$ZodCatch", (t, e) => {
  $e.init(t, e), fe(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), fe(t, "optout", (n) => n.def.innerType._zod.optout), fe(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((r) => wr(n, r, e, s)) : wr(n, o, e, s);
  };
}), xu = /* @__PURE__ */ A("$ZodPipe", (t, e) => {
  $e.init(t, e), fe(t, "values", (n) => n.def.in._zod.values), fe(t, "optin", (n) => n.def.in._zod.optin), fe(t, "optout", (n) => n.def.out._zod.optout), fe(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const r = e.out._zod.run(n, s);
      return r instanceof Promise ? r.then((i) => Bn(i, e.in, s)) : Bn(r, e.in, s);
    }
    const o = e.in._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => Bn(r, e.out, s)) : Bn(o, e.out, s);
  };
});
function Bn(t, e, n) {
  return t.issues.some((s) => s.code !== "unrecognized_keys") ? (t.aborted = !0, t) : e._zod.run({ value: t.value, issues: t.issues }, n);
}
const ku = /* @__PURE__ */ A("$ZodReadonly", (t, e) => {
  $e.init(t, e), fe(t, "propValues", (n) => n.def.innerType._zod.propValues), fe(t, "values", (n) => n.def.innerType._zod.values), fe(t, "optin", (n) => n.def.innerType?._zod?.optin), fe(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then(xr) : xr(o);
  };
});
function xr(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const $u = /* @__PURE__ */ A("$ZodCustom", (t, e) => {
  tt.init(t, e), $e.init(t, e), t._zod.parse = (n, s) => n, t._zod.check = (n) => {
    const s = n.value, o = e.fn(s);
    if (o instanceof Promise)
      return o.then((r) => kr(r, n, s, t));
    kr(o, n, s, t);
  };
});
function kr(t, e, n, s) {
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
class Mu extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const ro = "~memo", $r = [];
function ma(t) {
  return t !== null && typeof t == "object";
}
function Zs(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const ga = /* @__PURE__ */ new WeakMap(), Sn = 0, as = 1, Tn = 2;
function cs(t, e, n) {
  const s = ga.get(t);
  if (s !== void 0)
    return s ? Tn : Sn;
  if (e.has(t))
    return Tn;
  e.add(t);
  let o = Sn;
  const r = (h) => {
    if (o !== Tn && h?._zod) {
      const u = cs(h, e);
      u > o && (o = u);
    }
  }, i = (h, u) => {
    let d = Sn;
    for (const f of Reflect.ownKeys(h)) {
      const p = Object.getOwnPropertyDescriptor(h, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? as : p.value?._zod ? cs(p.value, e) : Sn;
      m > d && (d = m);
    }
    return d;
  }, a = (h) => {
    h > o && (o = h);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const h = Wi(c);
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
  return e.delete(t), _u(t, o);
}
function _u(t, e) {
  return e !== as && ga.set(t, e === Tn), e;
}
function Su(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let Vn;
const Jn = [], zu = {
  alloc(t, e, n) {
    const s = Vn;
    if (!s)
      return n;
    Vn = void 0;
    const o = { value: n, issues: null };
    return s.set(e.value, o), Jn.push(o), n;
  },
  guard(t) {
    var e;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const n = t._zod.parse, s = (o, r) => {
        if (r.direction !== "backward" && Ou(r, o.value))
          throw new Mu();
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
          if (b === Sn)
            return t._zod.parse = i, t._zod.run === a && (t._zod.run = i), i(c, l);
          b === Tn || s ? n = !0 : s = !0;
        }
        const h = c.value;
        if (!ma(h))
          return i(c, l);
        let u = l[ro];
        u || (u = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[ro] = u);
        let d;
        o === l ? d = r : (d = Su(u, t), o = l, r = d);
        const f = d.get(h);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...Zs(f.issues)) : (c.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), c;
        Vn = d;
        const p = Jn.length, m = i(c, l);
        Vn = void 0;
        const v = Jn.length > p ? Jn.pop() : void 0;
        return m instanceof Promise ? m.then((b) => (v && (v.issues = b.issues.length ? Zs(b.issues) : $r), b)) : (v && (v.issues = m.issues.length ? Zs(m.issues) : $r), m);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function Eu() {
  return zu;
}
function Ou(t, e) {
  const n = t[ro]?.backEdges;
  return n !== void 0 && ma(e) && n.has(e);
}
const Tu = () => {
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
        const i = o(r.expected), a = tl(r.input), c = o(a, r.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return r.values.length === 1 ? `Invalid input: expected ${Ji(r.values[0])}` : `Invalid option: expected one of ${ir(r.values, "|")}`;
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
        return `Unrecognized key${r.keys.length > 1 ? "s" : ""}: ${ir(r.keys, ", ")}`;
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
function Pu() {
  return {
    localeError: Tu()
  };
}
var Mr;
class Au {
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
function Ru() {
  return new Au();
}
(Mr = globalThis).__zod_globalRegistry ?? (Mr.__zod_globalRegistry = Ru());
const zn = globalThis.__zod_globalRegistry;
function ba(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function Iu(t, e) {
  return new t(ba({ type: "string", ...Q(e) }));
}
// @__NO_SIDE_EFFECTS__
function Cu(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ju(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Lu(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Nu(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Zu(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Du(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Fu(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Gu(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Wu(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Uu(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Hu(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Bu(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Vu(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ju(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function qu(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ku(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Yu(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Xu(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Qu(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ed(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function td(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function nd(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function sd(t, e) {
  return new t({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function od(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function rd(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function id(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ad(t, e) {
  return new t(ba({ type: "number", checks: [], ...Q(e) }));
}
// @__NO_SIDE_EFFECTS__
function cd(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ld(t, e) {
  return new t({
    type: "boolean",
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function hd(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function ud(t, e) {
  return new t({
    type: "never",
    ...Q(e)
  });
}
// @__NO_SIDE_EFFECTS__
function _r(t, e) {
  return new na({
    check: "less_than",
    ...Q(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Ds(t, e) {
  return new na({
    check: "less_than",
    ...Q(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Sr(t, e) {
  return new sa({
    check: "greater_than",
    ...Q(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Fs(t, e) {
  return new sa({
    check: "greater_than",
    ...Q(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function zr(t, e) {
  return new ih({
    check: "multiple_of",
    ...Q(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function ya(t, e) {
  return new ch({
    check: "max_length",
    ...Q(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function bs(t, e) {
  return new lh({
    check: "min_length",
    ...Q(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function va(t, e) {
  return new hh({
    check: "length_equals",
    ...Q(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function dd(t, e) {
  return new uh({
    check: "string_format",
    format: "regex",
    ...Q(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function fd(t) {
  return new dh({
    check: "string_format",
    format: "lowercase",
    ...Q(t)
  });
}
// @__NO_SIDE_EFFECTS__
function pd(t) {
  return new fh({
    check: "string_format",
    format: "uppercase",
    ...Q(t)
  });
}
// @__NO_SIDE_EFFECTS__
function md(t, e) {
  return new ph({
    check: "string_format",
    format: "includes",
    ...Q(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function gd(t, e) {
  return new mh({
    check: "string_format",
    format: "starts_with",
    ...Q(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function bd(t, e) {
  return new gh({
    check: "string_format",
    format: "ends_with",
    ...Q(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function bn(t) {
  return new bh({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function yd(t) {
  return /* @__PURE__ */ bn((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function vd() {
  return /* @__PURE__ */ bn((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function wd() {
  return /* @__PURE__ */ bn((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function xd() {
  return /* @__PURE__ */ bn((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function kd() {
  return /* @__PURE__ */ bn((t) => Gc(t));
}
// @__NO_SIDE_EFFECTS__
function $d(t, e, n) {
  return new t({
    type: "array",
    element: e,
    // get element() {
    //   return element;
    // },
    ...Q(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Md(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...Q(n)
  });
}
// @__NO_SIDE_EFFECTS__
function _d(t, e) {
  const n = /* @__PURE__ */ Sd((s) => (s.addIssue = (o) => {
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
function Sd(t, e) {
  const n = new tt({
    check: "custom",
    ...Q(e)
  });
  return n._zod.check = t, n;
}
function Pn(t, ...e) {
  for (const n of e)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && Ft(t, s, n[s]);
  return t;
}
function wa(t) {
  let e = t?.target ?? "draft-2020-12";
  return e === "draft-4" && (e = "draft-04"), e === "draft-7" && (e = "draft-07"), {
    processors: t.processors ?? {},
    metadataRegistry: t?.metadata ?? zn,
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
function Nt(t, e, n, s, o) {
  const r = typeof e.unrepresentable == "function" ? e.unrepresentable({ zodSchema: t, path: s.path, message: o }) : e.unrepresentable;
  if (r === "any")
    return !1;
  if (r === void 0 || r === "throw")
    throw new Error(o);
  return Object.assign(n, r), !0;
}
function Te(t, e, n = { path: [], schemaPath: [] }) {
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
    u && (i.ref || (i.ref = u), Te(u, e, h), e.seen.get(u).isParent = !0);
  }
  const c = e.metadataRegistry.get(t);
  return c && Pn(i.schema, c), e.io === "input" && He(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((s = i.schema).default ?? (s.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function Er(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function xa(t, e) {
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
      return i[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${Er(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const h = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: h, ref: l + Er(h) };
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
function ka(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const s of e) {
    if (!s || typeof s != "object")
      return;
    ka(s);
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
const $a = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Or = ["oneOf", "anyOf"];
function Tr(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function io(t) {
  const e = [];
  for (const r of t) {
    if (typeof r != "object" || r.type !== "object")
      return null;
    for (const i in r)
      if (!$a.has(i))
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
        const h = l.properties?.[i] ?? Tr(l);
        h != null && (a.some((u) => JSON.stringify(u) === JSON.stringify(h)) || a.push(h));
      }
      const c = a.length === 1 ? a[0] : io(a) ?? { allOf: a };
      Ft(n, i, c);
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
      const a = Tr(i);
      a && !r.some((c) => JSON.stringify(c) === JSON.stringify(a)) && r.push(a);
    }
    r.length === 1 ? o.additionalProperties = r[0] : r.length > 1 && (o.additionalProperties = { allOf: r });
  }
  return o;
}
function zd(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const o of $a)
    if (o in t)
      return;
  const n = e.filter((o) => Or.some((r) => Array.isArray(o[r])));
  let s = null;
  if (!n.length)
    s = io(e);
  else {
    const o = n[0], r = Or.find((c) => Array.isArray(o[c]));
    if (Object.keys(o).length !== 1)
      return;
    const i = e.filter((c) => c !== o), a = o[r].map((c) => io([...i, c]));
    if (a.some((c) => !c))
      return;
    s = { [r]: a };
  }
  s && (delete t.allOf, Pn(t, s));
}
function Ma(t, e) {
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
      if (p.$ref && (t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(p)) : Pn(l, p), Pn(l, h), a._zod.parent === u)
        for (const v in l)
          v === "$ref" || v === "allOf" || v in h || delete l[v];
      if (p.$ref && f.def)
        for (const v in l)
          v === "$ref" || v === "allOf" || v in f.def && JSON.stringify(l[v]) === JSON.stringify(f.def[v]) && delete l[v];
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
        ka(a[1].def ?? a[1].schema);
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
          zd(l);
    }
  }
  const o = {};
  if (t.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : t.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : t.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : t.target, t.external?.uri) {
    const a = t.external.registry.get(e)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    o.$id = t.external.uri(a);
  }
  Pn(o, n.defId ? n.schema : n.def ?? n.schema);
  const r = t.metadataRegistry.get(e)?.id;
  r !== void 0 && o.id === r && delete o.id;
  const i = t.external?.defs ?? {};
  if (!t.external || t.sharedEmitDoneFor !== t.external)
    for (const a of t.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, Ft(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? o.$defs = i : o.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: ys(e, "input", t.processors),
          output: ys(e, "output", t.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function He(t, e) {
  const n = e ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(t))
    return !1;
  n.seen.add(t);
  const s = t._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return He(s.element, n);
  if (s.type === "set")
    return He(s.valueType, n);
  if (s.type === "lazy")
    return He(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return He(s.innerType, n);
  if (s.type === "intersection")
    return He(s.left, n) || He(s.right, n);
  if (s.type === "record" || s.type === "map")
    return He(s.keyType, n) || He(s.valueType, n);
  if (s.type === "pipe")
    return t._zod.traits.has("$ZodCodec") ? !0 : He(s.in, n) || He(s.out, n);
  if (s.type === "object") {
    for (const o in s.shape)
      if (He(s.shape[o], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const o of s.options)
      if (He(o, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const o of s.items)
      if (He(o, n))
        return !0;
    return !!(s.rest && He(s.rest, n));
  }
  return !1;
}
const Ed = (t, e = {}) => (n) => {
  const s = wa({ ...n, processors: e });
  return Te(t, s), xa(s, t), Ma(s, t);
}, ys = (t, e, n = {}) => (s) => {
  const { libraryOptions: o, target: r } = s ?? {}, i = wa({ ...o ?? {}, target: r, io: e, processors: n });
  return Te(t, i), xa(i, t), Ma(i, t);
}, pn = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, mn = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, Pr = (t, e) => {
  pn(t, "minimum", e), mn(t, "maximum", e);
}, _a = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, Sa = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, za = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, Ea = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, Ar = (t, e) => pn(t, "minimum", e.minimum), Rr = (t, e) => mn(t, "maximum", e.maximum), Ir = (t) => (e, n) => {
  Ea(e, n.format);
  const [s, o] = t[n.format];
  pn(e, "minimum", s), mn(e, "maximum", o);
}, Od = {
  greater_than: (t, e) => pn(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => mn(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => _a(t, e.value),
  number_format: Ir(qi),
  bigint_format: Ir(Bc),
  min_length: Ar,
  max_length: Rr,
  length_equals: (t, e) => Pr(t, e.length),
  min_size: Ar,
  max_size: Rr,
  size_equals: (t, e) => Pr(t, e.size),
  string_format: (t, e) => {
    Ea(t, e.format), e.pattern && Sa(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => za(t, e.mime)
};
function ut(t) {
  const e = {}, n = t._zod.def, s = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const r of s)
    Od[r._zod.def.check]?.(e, r._zod.def);
  const o = t._zod.bag;
  o.minimum !== void 0 && pn(e, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && pn(e, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && mn(e, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && mn(e, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && _a(e, o.multipleOf), o.format !== void 0 && (e.format ?? (e.format = o.format), o.format.includes("int") && (e.isInt = !0)), o.mime && za(e, o.mime);
  for (const r of o.patterns ?? [])
    Sa(e, r);
  return e;
}
const Td = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, Pd = /* @__PURE__ */ new Map([
  [ha, Vl],
  [Do, Jl]
]), Oa = (t) => Pd.get(t) ?? t, Ad = (t, e, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: r, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: h } = ut(t);
  if (typeof r == "number" && (o.minLength = r), typeof i == "number" && (o.maxLength = i), a && (o.format = Td[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), l && (o.contentEncoding = l), c && c.size > 0) {
    const u = [...c].map(Oa);
    u.length === 1 ? o.pattern = u[0].source : u.length > 1 && (o.allOf = [
      ...u.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, Rd = (t, e, n, s) => {
  const o = n, { minimum: r, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: h } = ut(t);
  o.type = h ? "integer" : "number";
  const u = typeof l == "number" && l >= (r ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), f = e.target === "draft-04" || e.target === "openapi-3.0";
  if (u ? f ? (o.minimum = l, o.exclusiveMinimum = !0) : o.exclusiveMinimum = l : typeof r == "number" && (o.minimum = r), d ? f ? (o.maximum = c, o.exclusiveMaximum = !0) : o.exclusiveMaximum = c : typeof i == "number" && (o.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const b of a)
      Number.isFinite(b) && b !== 0 ? p.add(Math.abs(b)) : Nt(t, e, o, s, `A multipleOf divisor of ${b} cannot be represented in JSON Schema`);
    const [m, ...v] = p;
    m !== void 0 && (o.multipleOf = m), v.length && (o.allOf = [...o.allOf ?? [], ...v.map((b) => ({ multipleOf: b }))]);
  }
}, Id = (t, e, n, s) => {
  n.type = "boolean";
}, Cd = (t, e, n, s) => {
  n.not = {};
}, jd = (t, e, n, s) => {
}, Ld = (t, e, n, s) => {
  const o = t._zod.def, r = eo(o.entries);
  if (r.length === 0) {
    n.not = {};
    return;
  }
  r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), n.enum = r;
}, Nd = (t, e, n, s) => {
  const o = t._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const r = [];
  for (const i of o.values)
    if (i === void 0) {
      if (Nt(t, e, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (Nt(t, e, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      r.push(Number(i));
    } else
      r.push(i);
  if (r.length !== 0) if (r.length === 1) {
    const i = r[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), r.every((i) => typeof i == "boolean") && (n.type = "boolean"), r.every((i) => i === null) && (n.type = "null"), n.enum = r;
}, Zd = (t, e, n, s) => {
  Nt(t, e, n, s, "Custom types cannot be represented in JSON Schema");
}, Dd = (t, e, n, s) => {
  Nt(t, e, n, s, "Transforms cannot be represented in JSON Schema");
}, Fd = (t, e, n, s) => {
  const o = n, r = t._zod.def, { minimum: i, maximum: a } = ut(t);
  typeof i == "number" && (o.minItems = i), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = Te(r.element, e, {
    ...s,
    path: [...s.path, "items"]
  });
};
function vs(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? vs(e.out) : e.type === "catch" ? vs(e.innerType) : t._zod.optin;
}
const Gd = (t, e, n, s) => {
  const o = n, r = t._zod.def, i = r.shape;
  if (Object.getOwnPropertySymbols(i).length && Nt(t, e, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const l in i)
    Ft(o.properties, l, Te(i[l], e, {
      ...s,
      path: [...s.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const h = r.shape[l];
    (e.io === "input" ? vs(h) === void 0 : h._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (o.required = c), r.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : r.catchall ? r.catchall && (o.additionalProperties = Te(r.catchall, e, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : e.io === "output" && (o.additionalProperties = !1);
}, Wd = (t, e, n, s) => {
  const o = t._zod.def, r = o.inclusive === !1, i = o.options.map((a, c) => Te(a, e, {
    ...s,
    path: [...s.path, r ? "oneOf" : "anyOf", c]
  }));
  r ? n.oneOf = i : n.anyOf = i;
}, Ud = (t, e, n, s) => {
  const o = t._zod.def, r = Te(o.left, e, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), i = Te(o.right, e, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(r) ? r.allOf : [r],
    ...a(i) ? i.allOf : [i]
  ];
  n.allOf = c, e.intersections.push(c);
};
function ao(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const p = t.get(e)?.def;
    if (!p)
      return e;
    const m = ao(t, p, n);
    return m === p ? e : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = e[p];
    if (!Array.isArray(m))
      continue;
    const v = m.map((b) => ao(t, b, n));
    v.some((b, k) => b !== m[k]) && (e = { ...e, [p]: v });
  }
  const s = Array.isArray(e.type) ? e.type : [e.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), r = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!o && !r?.some((p) => typeof p == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: h, format: u, id: d, ...f } = e;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", r || (f.pattern = (s.includes("number") ? Lo : nh).source)), f;
}
const co = /* @__PURE__ */ new WeakMap();
function Hd(t) {
  const e = /* @__PURE__ */ new Map();
  for (const s of t.seen.values())
    s.def && !e.has(s.schema) && e.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of co.get(t) ?? []) {
    const o = t.seen.get(s), r = (o?.def ?? o?.schema)?.propertyNames;
    if (!r || r === !0 || n.has(r))
      continue;
    const i = ao(e, r, /* @__PURE__ */ new Set());
    i !== r && n.set(r, i);
  }
  if (n.size)
    for (const s of t.seen.values())
      for (const o of [s.schema, s.def]) {
        const r = o && n.get(o.propertyNames);
        r && (o.propertyNames = r);
      }
}
const Bd = (t, e, n, s) => {
  const o = n, r = t._zod.def;
  o.type = "object";
  const i = r.keyType, a = ut(i).patterns;
  if (r.mode === "loose" && a && a.size > 0) {
    const h = Te(r.valueType, e, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const u of a)
      Ft(o.patternProperties, Oa(u).source, h);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      o.propertyNames = Te(r.keyType, e, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let h = co.get(e);
      h || (h = [], co.set(e, h), e.deferred.push(() => Hd(e))), h.push(t);
    }
    o.additionalProperties = Te(r.valueType, e, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && vs(r.valueType) !== void 0;
  if (c && !r.partial && !l) {
    const h = [...c].filter((u) => typeof u == "string" || typeof u == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, Vd = (t, e, n, s) => {
  const o = t._zod.def, r = Te(o.innerType, e, s), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = o.innerType, n.nullable = !0) : n.anyOf = [r, { type: "null" }];
}, Jd = (t, e, n, s) => {
  const o = t._zod.def;
  Te(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, Fo = /* @__PURE__ */ Symbol();
function Ta(t, e, n, s, o) {
  let r = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (r = !0, null));
  return r ? (Nt(e, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), Fo) : JSON.parse(i);
}
const qd = (t, e, n, s) => {
  const o = t._zod.def;
  Te(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  const i = Ta(o.defaultValue, t, e, n, s);
  i !== Fo && (n.default = i);
}, Kd = (t, e, n, s) => {
  const o = t._zod.def;
  Te(o.innerType, e, s);
  const r = e.seen.get(t);
  if (r.ref = o.innerType, e.io !== "input")
    return;
  const i = Ta(o.defaultValue, t, e, n, s);
  i !== Fo && (n._prefault = i);
}, Yd = (t, e, n, s) => {
  const o = t._zod.def;
  Te(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  let i;
  try {
    i = o.catchValue(void 0);
  } catch {
    Nt(t, e, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, Xd = (t, e, n, s) => {
  const o = t._zod.def, r = o.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? r ? o.out : o.in : o.out;
  Te(i, e, s);
  const a = e.seen.get(t);
  a.ref = i;
}, Qd = (t, e, n, s) => {
  const o = t._zod.def;
  Te(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType, n.readOnly = !0;
}, Pa = (t, e, n, s) => {
  const o = t._zod.def;
  Te(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, Cr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function qn(t, e, n) {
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
const ef = (t, e) => {
  pl.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  Cr.has(n) || (Cr.add(n), qn(n, "format", (s) => (o) => bl(s, o)), qn(n, "flatten", (s) => (o) => gl(s, o)), qn(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, to, 2);
  }), qn(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, to, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, ct = /* @__PURE__ */ A("ZodError", ef, void 0, {
  Parent: Error
}), tf = /* @__PURE__ */ Ro(ct), nf = /* @__PURE__ */ Io(ct), sf = /* @__PURE__ */ Co(ct), of = /* @__PURE__ */ jo(ct), rf = /* @__PURE__ */ $l(ct), af = /* @__PURE__ */ Ml(ct), cf = /* @__PURE__ */ _l(ct), lf = /* @__PURE__ */ Sl(ct), hf = /* @__PURE__ */ zl(ct), uf = /* @__PURE__ */ El(ct), df = /* @__PURE__ */ Ol(ct), ff = /* @__PURE__ */ Tl(ct);
function pf() {
  pt.localeError || kt(Pu());
}
function As() {
  pt.memoizer || kt({ memoizer: Eu() });
}
const Me = /* @__PURE__ */ A("ZodType", (t, e) => (pf(), $e.init(t, e), t.def = e, t.type = e.type, t), {
  check(...t) {
    const e = this.def;
    return this.clone(st(e, {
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
    return Gt(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(cp(t, e));
  },
  superRefine(t, e) {
    return this.check(lp(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ bn(t));
  },
  optional() {
    return Zr(this);
  },
  exactOptional() {
    return qf(this);
  },
  nullable() {
    return Dr(this);
  },
  nullish() {
    return Zr(Dr(this));
  },
  nonoptional(t) {
    return tp(this, t);
  },
  array() {
    return xe(this);
  },
  or(t) {
    return Go([this, t]);
  },
  and(t) {
    return Hf(this, t);
  },
  transform(t) {
    return Fr(this, Jf(t));
  },
  default(t) {
    return Xf(this, t);
  },
  prefault(t) {
    return ep(this, t);
  },
  catch(t) {
    return sp(this, t);
  },
  pipe(t) {
    return Fr(this, t);
  },
  readonly() {
    return ip(this);
  },
  describe(t) {
    const e = this.clone();
    return zn.add(e, { description: t }), e;
  },
  meta(...t) {
    if (t.length === 0)
      return zn.get(this);
    const e = this.clone();
    return zn.add(e, t[0]), e;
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
    return Yi(this, "~standard", {
      ...ra(this),
      jsonSchema: {
        input: ys(this, "input"),
        output: ys(this, "output")
      }
    });
  },
  set "~standard"(t) {
    Lt(this, "~standard", t);
  },
  parse: function t(e, n) {
    return tf(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await nf(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return sf(this, t, e);
  },
  async safeParseAsync(t, e) {
    return of(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    Lt(this, "spa", t);
  },
  validate(t, e) {
    return wl(this, t, e);
  },
  validateAsync(t, e) {
    return kl(this, t, e);
  },
  encode: function t(e, n) {
    return rf(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return af(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await cf(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await lf(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return hf(this, t, e);
  },
  safeDecode(t, e) {
    return uf(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return df(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return ff(this, t, e);
  },
  toJSONSchema(t) {
    return Ed(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return zn.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), Aa = /* @__PURE__ */ A(
  "_ZodString",
  (t, e) => {
    Zo.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Ad(t, n, s);
  },
  /* @__PURE__ */ Xi({
    format: (t) => ut(t).format ?? null,
    minLength: (t) => ut(t).minimum ?? null,
    maxLength: (t) => ut(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ dd(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ md(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ gd(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ bd(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ bs(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ ya(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ va(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ bs(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ fd(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ pd(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ vd());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ yd(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ wd());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ xd());
    },
    slugify() {
      return this.check(/* @__PURE__ */ kd());
    }
  })
), mf = /* @__PURE__ */ A("ZodString", (t, e) => {
  Zo.init(t, e), Aa.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ Cu(wf, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ Fu(kf, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ nd(Lf, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ Gu($f, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ ju(xf, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ Lu(Kn, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ Nu(Kn, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ Zu(Kn, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ Du(Kn, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ Wu(Mf, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ Uu(_f, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ Hu(Sf, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ Bu(zf, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ Qu(If, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ ed(Cf, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ Vu(Ef, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ Ju(Of, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ qu(Tf, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ Ku(Pf, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ Yu(Af, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ Xu(Rf, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ td(jf, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ sd(gf, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ od(bf, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ rd(yf, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ id(vf, t));
  }
});
function et(t) {
  return /* @__PURE__ */ Iu(mf, t);
}
const _e = /* @__PURE__ */ A("ZodStringFormat", (t, e) => {
  we.init(t, e), Aa.init(t, e);
}), gf = /* @__PURE__ */ A("ZodISODateTime", (t, e) => {
  Lh.init(t, e), _e.init(t, e);
}), bf = /* @__PURE__ */ A("ZodISODate", (t, e) => {
  Nh.init(t, e), _e.init(t, e);
}), yf = /* @__PURE__ */ A("ZodISOTime", (t, e) => {
  Zh.init(t, e), _e.init(t, e);
}), vf = /* @__PURE__ */ A("ZodISODuration", (t, e) => {
  Dh.init(t, e), _e.init(t, e);
}), wf = /* @__PURE__ */ A("ZodEmail", (t, e) => {
  $h.init(t, e), _e.init(t, e);
}), xf = /* @__PURE__ */ A("ZodGUID", (t, e) => {
  xh.init(t, e), _e.init(t, e);
}), Kn = /* @__PURE__ */ A("ZodUUID", (t, e) => {
  kh.init(t, e), _e.init(t, e);
}), kf = /* @__PURE__ */ A("ZodURL", (t, e) => {
  Oh.init(t, e), _e.init(t, e);
}), $f = /* @__PURE__ */ A("ZodEmoji", (t, e) => {
  Th.init(t, e), _e.init(t, e);
}), Mf = /* @__PURE__ */ A("ZodNanoID", (t, e) => {
  Ph.init(t, e), _e.init(t, e);
}), _f = /* @__PURE__ */ A("ZodCUID", (t, e) => {
  Ah.init(t, e), _e.init(t, e);
}), Sf = /* @__PURE__ */ A("ZodCUID2", (t, e) => {
  Rh.init(t, e), _e.init(t, e);
}), zf = /* @__PURE__ */ A("ZodULID", (t, e) => {
  Ih.init(t, e), _e.init(t, e);
}), Ef = /* @__PURE__ */ A("ZodXID", (t, e) => {
  Ch.init(t, e), _e.init(t, e);
}), Of = /* @__PURE__ */ A("ZodKSUID", (t, e) => {
  jh.init(t, e), _e.init(t, e);
}), Tf = /* @__PURE__ */ A("ZodIPv4", (t, e) => {
  Fh.init(t, e), _e.init(t, e);
}), Pf = /* @__PURE__ */ A("ZodIPv6", (t, e) => {
  Wh.init(t, e), _e.init(t, e);
}), Af = /* @__PURE__ */ A("ZodCIDRv4", (t, e) => {
  Uh.init(t, e), _e.init(t, e);
}), Rf = /* @__PURE__ */ A("ZodCIDRv6", (t, e) => {
  Bh.init(t, e), _e.init(t, e);
}), If = /* @__PURE__ */ A("ZodBase64", (t, e) => {
  Vh.init(t, e), _e.init(t, e);
}), Cf = /* @__PURE__ */ A("ZodBase64URL", (t, e) => {
  qh.init(t, e), _e.init(t, e);
}), jf = /* @__PURE__ */ A("ZodE164", (t, e) => {
  Kh.init(t, e), _e.init(t, e);
}), Lf = /* @__PURE__ */ A("ZodJWT", (t, e) => {
  Xh.init(t, e), _e.init(t, e);
}), Ra = /* @__PURE__ */ A(
  "ZodNumber",
  (t, e) => {
    ua.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Rd(t, n, s, o), t.isFinite = !0;
  },
  /* @__PURE__ */ Xi({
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
      return this.check(/* @__PURE__ */ Sr(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ Fs(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ Fs(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ _r(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ Ds(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ Ds(t, e));
    },
    int(t) {
      return this.check(jr(t));
    },
    safe(t) {
      return this.check(jr(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ Sr(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ Fs(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ _r(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ Ds(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ zr(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ zr(t, e));
    },
    finite() {
      return this;
    }
  })
);
function Ia(t) {
  return /* @__PURE__ */ ad(Ra, t);
}
const Nf = /* @__PURE__ */ A("ZodNumberFormat", (t, e) => {
  Qh.init(t, e), Ra.init(t, e);
});
function jr(t) {
  return /* @__PURE__ */ cd(Nf, t);
}
const Zf = /* @__PURE__ */ A("ZodBoolean", (t, e) => {
  eu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Id(t, n, s);
});
function Fn(t) {
  return /* @__PURE__ */ ld(Zf, t);
}
const Df = /* @__PURE__ */ A("ZodUnknown", (t, e) => {
  tu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => jd();
});
function ws() {
  return /* @__PURE__ */ hd(Df);
}
const Ff = /* @__PURE__ */ A("ZodNever", (t, e) => {
  nu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Cd(t, n, s);
});
function Ca(t) {
  return /* @__PURE__ */ ud(Ff, t);
}
const Gf = /* @__PURE__ */ A("ZodArray", (t, e) => {
  As(), ru.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Fd(t, n, s, o), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ bs(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ bs(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ ya(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ va(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function xe(t, e) {
  return /* @__PURE__ */ $d(Gf, t, e);
}
const ja = /* @__PURE__ */ A("ZodObject", (t, e) => {
  As(), cu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Gd(t, n, s, o), il(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return gt(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(st(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(st(this._zod.def, { catchall: ws() }));
  },
  loose() {
    return this.clone(st(this._zod.def, { catchall: ws() }));
  },
  strict() {
    return this.clone(st(this._zod.def, { catchall: Ca() }));
  },
  strip() {
    return this.clone(st(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return qc(this, t);
  },
  safeExtend(t) {
    return Kc(this, t);
  },
  merge(t) {
    return Yc(this, t);
  },
  pick(t) {
    return Vc(this, t);
  },
  omit(t) {
    return Jc(this, t);
  },
  partial(...t) {
    return ar(La, this, t[0]);
  },
  exactPartial(...t) {
    return ar(Na, this, t[0], "exactPartial");
  },
  required(...t) {
    return Xc(Za, this, t[0]);
  }
});
function qe(t, e) {
  return new ja({
    type: "object",
    shape: t,
    catchall: Ca(),
    ...Q(e)
  });
}
function Lr(t, e) {
  return new ja({
    type: "object",
    shape: t,
    catchall: ws(),
    ...Q(e)
  });
}
const Wf = /* @__PURE__ */ A("ZodUnion", (t, e) => {
  lu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Wd(t, n, s, o), t.options = e.options;
});
function Go(t, e) {
  return new Wf({
    type: "union",
    options: t,
    ...Q(e)
  });
}
const Uf = /* @__PURE__ */ A("ZodIntersection", (t, e) => {
  hu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Ud(t, n, s, o);
});
function Hf(t, e) {
  return new Uf({
    type: "intersection",
    left: t,
    right: e
  });
}
const Nr = /* @__PURE__ */ A("ZodRecord", (t, e) => {
  As(), uu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Bd(t, n, s, o), t.keyType = e.keyType, t.valueType = e.valueType;
});
function lo(t, e, n) {
  return !e || !e._zod ? new Nr({
    type: "record",
    keyType: et(),
    valueType: t,
    ...Q(e)
  }) : new Nr({
    type: "record",
    keyType: t,
    valueType: e,
    ...Q(n)
  });
}
const ho = /* @__PURE__ */ A("ZodEnum", (t, e) => {
  du.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (s, o, r) => Ld(t, s, o), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (s, o) => {
    const r = {};
    for (const i of s)
      if (n.has(i))
        r[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new ho({
      ...e,
      checks: [],
      ...Q(o),
      entries: r
    });
  }, t.exclude = (s, o) => {
    const r = { ...e.entries };
    for (const i of s)
      if (n.has(i))
        delete r[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new ho({
      ...e,
      checks: [],
      ...Q(o),
      entries: r
    });
  };
});
function gt(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((s) => [s, s])) : t;
  return new ho({
    type: "enum",
    entries: n,
    ...Q(e)
  });
}
const Bf = /* @__PURE__ */ A("ZodLiteral", (t, e) => {
  fu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Nd(t, n, s, o), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function gn(t, e) {
  return new Bf({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...Q(e)
  });
}
const Vf = /* @__PURE__ */ A("ZodTransform", (t, e) => {
  As(), pu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Dd(t, n, s, o), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Qi(t.constructor.name);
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
function Jf(t) {
  return new Vf({
    type: "transform",
    transform: t
  });
}
const La = /* @__PURE__ */ A("ZodOptional", (t, e) => {
  pa.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Pa(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Zr(t) {
  return new La({
    type: "optional",
    innerType: t
  });
}
const Na = /* @__PURE__ */ A("ZodExactOptional", (t, e) => {
  mu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Pa(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function qf(t) {
  return new Na({
    type: "optional",
    innerType: t
  });
}
const Kf = /* @__PURE__ */ A("ZodNullable", (t, e) => {
  gu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Vd(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Dr(t) {
  return new Kf({
    type: "nullable",
    innerType: t
  });
}
const Yf = /* @__PURE__ */ A("ZodDefault", (t, e) => {
  bu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => qd(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function Xf(t, e) {
  return new Yf({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Vi(e);
    }
  });
}
const Qf = /* @__PURE__ */ A("ZodPrefault", (t, e) => {
  yu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Kd(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function ep(t, e) {
  return new Qf({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Vi(e);
    }
  });
}
const Za = /* @__PURE__ */ A("ZodNonOptional", (t, e) => {
  vu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Jd(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function tp(t, e) {
  return new Za({
    type: "nonoptional",
    innerType: t,
    ...Q(e)
  });
}
const np = /* @__PURE__ */ A("ZodCatch", (t, e) => {
  wu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Yd(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function sp(t, e) {
  return new np({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : cl(e)
  });
}
const op = /* @__PURE__ */ A("ZodPipe", (t, e) => {
  xu.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Xd(t, n, s, o), t.in = e.in, t.out = e.out;
});
function Fr(t, e) {
  return new op({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const rp = /* @__PURE__ */ A("ZodReadonly", (t, e) => {
  ku.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Qd(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function ip(t) {
  return new rp({
    type: "readonly",
    innerType: t
  });
}
const ap = /* @__PURE__ */ A("ZodCustom", (t, e) => {
  $u.init(t, e), Me.init(t, e), t._zod.processJSONSchema = (n, s, o) => Zd(t, n, s, o);
});
function cp(t, e = {}) {
  return /* @__PURE__ */ Md(ap, t, e);
}
function lp(t, e) {
  return /* @__PURE__ */ _d(t, e);
}
const hp = /^[a-z][a-z0-9-]*$/, Wt = ["idle", "active", "busy", "ok", "error", "off"], Wo = ["idle", "active", "error", "off"], Zt = ["added", "changed", "removed"], up = ["added", "changed", "removed", "none"], mt = et().regex(hp).describe("Lowercase letters, digits and hyphens, starting with a letter"), nt = et().min(1).describe("Id of an object in this scene"), ot = (t) => et().min(1).max(t), dp = qe({
  file: et().min(1).describe("Path relative to the repository root"),
  line: Ia().int().min(1).optional(),
  symbol: et().min(1).optional()
}), fp = lo(et().min(B.dataKey.min).max(B.dataKey.max), Go([et().max(B.valueText.hard), Ia(), Fn()])).meta({ maxProperties: B.dataEntries.hard }), pp = gt(Zt), tn = {
  note: ot(B.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: xe(dp).max(B.refEntries.hard).optional(),
  data: fp.optional(),
  change: pp.optional().describe("What the work did to this object")
}, Ut = ot(B.label.hard), Uo = ot(B.sublabel.hard), mp = qe({
  status: gt(Wt).nullable().optional(),
  badge: ot(B.badge.hard).nullable().optional(),
  label: Ut.nullable().optional(),
  sublabel: Uo.nullable().optional()
}), gp = qe({
  at: nt,
  text: ot(B.calloutText.hard)
}), bp = {
  say: ot(B.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: ot(B.part.hard).optional().describe("Starts a chapter with this title"),
  title: ot(B.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: xe(nt).optional(),
  hide: xe(nt).optional(),
  set: lo(nt, mp).optional(),
  mark: lo(nt, gt(up)).optional(),
  camera: Go([gn("all"), xe(nt).min(1)]).optional(),
  focus: xe(nt).min(1).optional(),
  pulse: xe(nt).optional(),
  callout: xe(gp).max(B.calloutsPerStep.hard).optional()
}, Ho = ot(B.sceneTitle.hard), Da = ot(B.summary.hard);
function Bo(t, e, n) {
  const s = qe({ ...bp, ...n });
  return qe({
    version: gn(1).optional(),
    id: mt.optional(),
    template: gn(t),
    title: Ho,
    summary: Da.optional(),
    ...e,
    steps: xe(s).min(B.stepsHard.min).max(B.stepsHard.max)
  });
}
const Gr = qe({
  version: gn(1),
  title: Ho,
  scenes: xe(ws()).min(B.scenesHard.min).max(B.scenesHard.max)
}), Wr = Lr({
  version: gn(1).optional(),
  id: mt.optional(),
  template: et(),
  title: Ho,
  summary: Da.optional(),
  steps: xe(
    Lr({
      say: ot(B.say.hard).optional(),
      part: ot(B.part.hard).optional(),
      title: ot(B.stepTitle.hard).optional()
    })
  ).min(B.stepsHard.min).max(B.stepsHard.max)
});
function Xt(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function xs(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function Z(t) {
  return JSON.stringify(t);
}
function ke(t) {
  return t.map(Z).join(", ");
}
function yp(t, e) {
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
function vp(t, e) {
  let n, s = 1 / 0;
  const o = t.toLowerCase();
  for (const i of e) {
    const a = yp(o, i.toLowerCase());
    a < s && (s = a, n = i);
  }
  if (n === void 0) return;
  const r = Math.max(2, Math.ceil(t.length / 3));
  if (s <= r || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function at(t, e) {
  const n = vp(t, e);
  return n === void 0 ? void 0 : `Did you mean ${Z(n)}?`;
}
function Gs(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${Z(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function Nn(t) {
  return typeof t != "object" || t === null ? void 0 : t._zod?.def;
}
function En(t) {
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
function Ur(t, e) {
  const n = Nn(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const s of n.options) {
    const o = En(s), r = Nn(o);
    if (r?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || r?.type === "array" && Array.isArray(e)) return o;
  }
  return t;
}
function wp(t, e, n) {
  let s = En(t), o = n;
  for (const r of e) {
    s = En(Ur(s, o));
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
    o = Fa(o, [r]), s = En(s);
  }
  return En(Ur(s, o));
}
function xp(t, e, n) {
  const s = Nn(wp(t, e, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function Fa(t, e) {
  let n = t;
  for (const s of e) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function uo(t) {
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
function kp(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function Hr(t) {
  const e = [];
  for (const s of t) {
    const o = s[0];
    o && (o.code === "invalid_type" ? e.push(uo(o.expected)) : o.code === "invalid_value" && e.push(o.values.map((r) => JSON.stringify(r)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function $p(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${Z(e === "" ? "node-1" : e)}.`;
}
const Mp = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function Rs(t, e, n, s, o = []) {
  for (const r of t) {
    const i = [...o, ...r.path];
    _p(r, i, e, n, s);
  }
}
function _p(t, e, n, s, o) {
  const r = Fa(s, e), i = kp(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = xp(n, e, s);
      for (const c of t.keys) {
        const h = at(c, a) ?? (a.length > 0 ? `Allowed fields here: ${ke(a)}.` : void 0);
        o.error([...e, c], `Unknown field ${Z(c)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      r === void 0 ? o.error(e, `Missing required field ${Z(i)}.`, `Add ${Z(i)} as ${uo(t.expected)}.`) : o.error(e, `Expected ${uo(t.expected)}, got ${Gs(r)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((h) => JSON.stringify(h));
      if (r === void 0) {
        o.error(e, `Missing required field ${Z(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof r == "string" ? at(r, t.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(e, `${xs(Gs(r))} is not allowed for ${Z(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? o.error(e, `${Z(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? o.error(e, `${Z(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, Mp[i]) : o.error(e, `${Z(i)} must be at least ${String(t.minimum)}.`);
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
      t.format === "regex" && typeof r == "string" ? o.error(e, `${Z(r)} is not a valid id.`, $p(r)) : o.error(e, `${Z(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && r !== void 0 && typeof r == "object") {
        Rs(a, n, s, o, e);
        return;
      }
      r === void 0 ? o.error(e, `Missing required field ${Z(i)}.`, `Use ${Hr(t.errors)}.`) : o.error(e, `${xs(Gs(r))} is not allowed for ${Z(i)}.`, `Use ${Hr(t.errors)}.`);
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
function Sp(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Br(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Yn(t) {
  return [.../* @__PURE__ */ new Set([...t.drawn.keys(), ...t.named])];
}
function Ga(t, e, n, s) {
  if (typeof t != "object" || t === null || Array.isArray(t)) {
    e.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = t, r = o.template;
  if (r === void 0) {
    e.error(["template"], 'Missing required field "template".', `Use one of: ${ke(Yn(s))}.`);
    return;
  }
  if (typeof r != "string") {
    e.error(["template"], '"template" must be text.', `Use one of: ${ke(Yn(s))}.`);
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
      `This build draws: ${ke([...s.drawn.keys()])}.`
    );
    const c = Wr.safeParse(t);
    if (!c.success) {
      Rs(c.error.issues, Wr, t, e);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = at(r, Yn(s));
  e.error(["template"], `Unknown template ${Z(r)}.`, `${a ? `${a} ` : ""}Templates: ${ke(Yn(s))}.`);
}
function zp(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function Ep(t, e, n) {
  const s = Gr.safeParse(t);
  if (!s.success && (Rs(s.error.issues, Gr, t, e), !Array.isArray(t.scenes)))
    return;
  const o = Array.isArray(t.scenes) ? t.scenes : [];
  o.length > B.scenesRecommended && e.warn(["scenes"], `The deck has ${String(o.length)} scenes; up to ${String(B.scenesRecommended)} reads best.`);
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
    const h = Ga(a, l, !0, n);
    h && i.push(zp(h));
  }), !(e.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: i };
}
function Op(t, e) {
  const n = new zo();
  let s;
  try {
    Sp(t) ? s = Ep(t, n, e) : s = Ga(t, n, !1, e);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class Tp {
  constructor(e, n) {
    this.value = e, this.isDeck = Br(e);
    const s = Br(e) ? e.scenes : [e];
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
    return n && (o.retiming = n), Gi(this.seeds(e), o);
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
function Pp(t, e) {
  const n = t.width > Ye.width, s = t.height > Ye.height;
  if (!n && !s) return;
  const o = Math.ceil(t.width), r = Math.ceil(t.height), i = [n ? `${String(o)} label sizes wide (the budget is ${String(Ye.width)})` : "", s ? `${String(r)} label sizes high (the budget is ${String(Ye.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", s ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(Ye.text)} px in a picture of ${Ye.picture}.`, a);
}
function Vo(t) {
  return {
    name: t.name,
    summary: t.summary,
    example: t.example,
    schema: t.schema,
    css: t.css ?? "",
    validate(e, n) {
      const s = t.schema.safeParse(e);
      if (!s.success) {
        Rs(s.error.issues, t.schema, e, n.sink);
        return;
      }
      const o = t.normalise(s.data), r = n.sink.errors.length;
      if (t.check(s.data, o, n), n.sink.errors.length > r) return;
      const i = t.size?.(o) ?? null;
      return i && Pp(i, n.sink), o;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function Ie(t, e, n, s, o) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && t.warn(e, `${o} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function Kt(t, e, n) {
  if (Ie(t, [...e, "label"], n.label, B.label, "The label"), Ie(t, [...e, "sublabel"], n.sublabel, B.sublabel, "The sublabel"), Ie(t, [...e, "note"], n.note, B.note, "The note"), n.ref && n.ref.length > B.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(B.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > B.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(B.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > B.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(s.length)} entries; up to ${String(B.dataEntries.recommended)} reads best.`);
    for (const [o, r] of s) {
      const i = String(r);
      i.length > B.valueText.hard ? t.error([...e, "data", o], `The value of ${Z(o)} is ${String(i.length)} characters long as text; the limit is ${String(B.valueText.hard)}.`, "Shorten the value.") : i.length > B.valueText.recommended && t.warn([...e, "data", o], `The value of ${Z(o)} is ${String(i.length)} characters long; up to ${String(B.valueText.recommended)} reads best.`);
    }
  }
}
function Ap(t, e, n) {
  Ie(t, [...e, "say"], n.say, B.say, '"say"'), Ie(t, [...e, "part"], n.part, B.part, '"part"'), Ie(t, [...e, "title"], n.title, B.stepTitle, "The title");
  for (const [o, r] of Object.entries(n.set ?? {}))
    Ie(t, [...e, "set", o, "badge"], r.badge, B.badge, "The badge"), Ie(t, [...e, "set", o, "label"], r.label, B.label, "The label"), Ie(t, [...e, "set", o, "sublabel"], r.sublabel, B.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > B.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(s.length)} callouts in one step; up to ${String(B.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, r) => Ie(t, [...e, "callout", r, "text"], o.text, B.calloutText, "The callout text"));
}
function Jo(t, e, n) {
  const s = n ? B.stepsInDeckRecommended : B.stepsRecommended;
  (e < s.min || e > s.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function Rp(t) {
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
function Rt(t, e, n, s, o, r = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? t.error(e, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, r) : n > s.recommended && t.warn(e, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`);
}
function Ip(t, e) {
  return `${t}->${e}`;
}
function Cp(t, e, n, s = "edge", o = "edges") {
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
function jp(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function Lp(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, s] of t) e.set(n, { ...s });
  return e;
}
function Np(t, e, n) {
  for (const s of e ?? []) {
    const o = t.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = t.get(s);
    o && (o.hidden = !0);
  }
}
function Zp(t, e) {
  if (e)
    for (const [n, s] of Object.entries(e)) {
      const o = t.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function Vr(t, e) {
  const n = [], s = /* @__PURE__ */ new Set([t]), o = [...e.containers(t)];
  for (; o.length > 0; ) {
    const r = o.shift();
    s.has(r) || (s.add(r), n.push(r), o.push(...e.containers(r)));
  }
  return n;
}
function Dp(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) s.set(c, "normal");
    return s;
  }
  const o = new Set(t), r = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (o.has(c) || Vr(c, e).some((l) => o.has(l))) && r.add(c);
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
      for (const l of Vr(c, e)) a.add(l);
  for (const c of e.ids()) s.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return s;
}
const Fp = ["status", "badge", "label", "sublabel"];
class Jr {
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
function qr(t, e, n, s = (o) => t.containers(o)) {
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
function Gp(t, e, n) {
  const s = e.containers;
  if (!s) return new Jr(t, (r) => t.containers(r), !1);
  const o = /* @__PURE__ */ new Map();
  return new Jr(
    t,
    (r) => {
      let i = o.get(r);
      return i || (i = s(r, n) ?? t.containers(r), o.set(r, i)), i;
    },
    !0
  );
}
function Wp(t, e, n) {
  const s = n.region?.(t, e) ?? null;
  return s || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function Kr(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function Up(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function Hp(t, e, n) {
  const s = t, o = (d, f, p, m, v, b, k) => {
    const M = n.gate ? (N) => n.gate(N, m) : null, y = Gp(s, n, m), w = (N) => y.containers(N), $ = qr(t, f, M, w), E = M ? qr(t, f, null, w) : $, S = n.drawn, z = S ? new Set([...$].filter((N) => S(N, m, $))) : $, O = b?.focus ? [...b.focus] : null;
    return {
      index: d,
      objects: f,
      visible: $,
      placed: E,
      drawn: z,
      graph: y,
      set: p,
      camera: v,
      region: Wp(v, m, n),
      focus: O,
      emphasis: Dp(O, y, $),
      title: b?.title ?? null,
      pulse: [...new Set(b?.pulse ?? [])],
      callouts: (b?.callout ?? []).map((N) => ({ at: N.at, text: N.text })),
      lasting: m,
      moment: n.moment(b, { index: d, lasting: m, visible: $, drawn: z, objects: f, previous: k })
    };
  }, r = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) r.set(d.id, jp(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, f] of r) i.set(d, Kr(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", h = r;
  const u = [o(-1, r, a, c, l, null, null)];
  return e.forEach((d, f) => {
    h = Lp(h);
    for (const [m, v] of h) {
      const b = i.get(m);
      b && Up(v, b);
    }
    const p = c;
    c = n.lasting(p, d, h, f), i = /* @__PURE__ */ new Map();
    for (const [m, v] of h) i.set(m, Kr(v));
    if (Np(h, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, v]) => [m, { ...v }]));
      for (const [m, v] of Object.entries(d.set)) {
        if (!t.get(m)) continue;
        let k = a.get(m) ?? {};
        for (const M of Fp) {
          const y = v[M];
          y !== void 0 && (y === null ? k = Object.fromEntries(Object.entries(k).filter(([w]) => w !== M)) : k[M] = y);
        }
        Object.keys(k).length > 0 ? a.set(m, k) : a.delete(m);
      }
    }
    for (const [m, v] of h) {
      const b = a.get(m);
      b && (b.status !== void 0 && (v.status = b.status), b.badge !== void 0 && (v.badge = b.badge), b.label !== void 0 && (v.label = b.label), b.sublabel !== void 0 && (v.sublabel = b.sublabel));
    }
    Zp(h, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), u.push(o(f, h, a, c, l, d, u[u.length - 1] ?? null));
  }), u;
}
function Xn(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * n * t + 3 * s * n * n * e + n * n * n;
}
function Bp(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * t + 6 * s * n * (e - t) + 3 * n * n * (1 - e);
}
function Vp(t, e, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let r = o;
    for (let i = 0; i < 8; i++) {
      const a = Xn(t, n, r) - o;
      if (Math.abs(a) < 1e-7) break;
      const c = Bp(t, n, r);
      if (Math.abs(c) < 1e-6) break;
      r -= a / c;
    }
    if (!(r >= 0 && r <= 1) || Math.abs(Xn(t, n, r) - o) > 1e-5) {
      let i = 0, a = 1;
      r = o;
      for (let c = 0; c < 40; c++) {
        const l = Xn(t, n, r);
        if (Math.abs(l - o) < 1e-7) break;
        l < o ? i = r : a = r, r = (i + a) / 2;
      }
    }
    return Xn(e, s, r);
  };
}
const hn = Vp(0.42, 0, 0.58, 1);
function Jp(t, e) {
  return t.length === e.length && t.every((n, s) => n === e[s]);
}
function Wa(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const o = t.prev.graph.containers(e), r = t.cur.graph.containers(e);
  if (!Jp(o, r)) return { kind: "template" };
  for (const i of r)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return Wa(t, i, n + 1);
  return { kind: "own", id: e };
}
function qo(t, e, n = 0) {
  if (t.prev.visible.has(e) === t.cur.visible.has(e)) return { kind: "template" };
  const s = t.drawn;
  if (s && (!s(e, t.prev.lasting, t.prev.visible) || !s(e, t.cur.lasting, t.cur.visible))) return { kind: "template" };
  const o = t.index.get(e)?.ends;
  if (o && n < 8) {
    for (const r of o)
      if (t.prev.visible.has(r) !== t.cur.visible.has(r) && !(!t.prev.drawn.has(r) && !t.cur.drawn.has(r)) && qo(t, r, n + 1).kind === "template")
        return { kind: "template" };
  }
  return Wa(t, e, 0);
}
function qp(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Ws(t) {
  return [...new Set(t ?? [])];
}
function Kp(t, e) {
  for (const [n, s] of e.emphasis)
    if (s === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function Yp(t, e) {
  const { index: n, prev: s, cur: o } = t, r = [], i = (l) => n.order(l), a = { at: "t0", duration: ve.main }, c = { at: "t0", duration: ve.short };
  for (const l of n.objects.values()) {
    if (s.drawn.has(l.id) === o.drawn.has(l.id)) continue;
    const h = qo(t, l.id);
    if (h.kind !== "own" || h.id !== l.id) continue;
    const u = o.drawn.has(l.id), d = u ? "appear" : "disappear";
    r.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: qp(u ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, h) => r.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: h, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, h) => r.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: h, sceneOrder: i(l), timing: a, waitFor: l })), Kp(s, o) && r.push({ id: "focus", kind: "focus", targets: Ws(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Ws(e.pulse).forEach((l, h) => r.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: h, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, h) => r.push({ id: `callout:${String(h)}`, kind: "callout", targets: [l.at], stepOrder: h, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && r.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !Tc(s.region, o.region)) {
    const l = o.region, h = l.kind === "ids" ? Ws(l.ids) : l.kind === "open" ? [l.id] : [];
    r.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return r;
}
function ls(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function Xp(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: Ze((e - t) / ve.reduced), still: !0 };
  const s = e - t, o = s % ve.loop / ve.loop, r = s < ve.loop ? Ze(s / ve.short) : 1;
  return { phase: o, opacity: r, still: !1 };
}
function Qp(t) {
  const { index: e, prev: n, cur: s, timeline: o, motion: r } = t, i = Math.max(0, t.t), a = (u) => rt(o.byId.get(u), i), c = jn(i, r), l = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const u of e.objects.values()) {
    const d = u.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), v = s.drawn.has(d);
    let b = v ? 1 : 0, k = null;
    if (m !== v) {
      k = v ? "appear" : "disappear";
      const E = qo(t, d), S = E.kind === "template" ? t.carried(d, v) : a(`${v ? "appear" : "disappear"}:${E.id}`);
      b = v ? S : 1 - S;
    }
    const M = (E, S) => {
      const z = o.byId.get(E === "mark" ? `mark:${d}` : `set:${d}`);
      if (z) return rt(z, i);
      if (!S) return 1;
      const O = t.carries?.(d, E);
      return O ? rt(o.byId.get(O), i) : 1;
    }, y = [];
    n.pulse.includes(d) && c > 0 && y.push({ phase: 0.35, opacity: c, still: !0 });
    const w = o.byId.get(`pulse:${d}`);
    if (w) {
      const E = Xp(w.start, i, r);
      E && y.push(E);
    }
    const $ = !m && v ? ls(s, d) : Be(ls(n, d), ls(s, d), l);
    h.set(d, {
      id: d,
      visible: b,
      entering: b > 0 && b < 1 ? k : null,
      dim: $,
      status: ht(f.status, p.status, M("status", f.status !== p.status)),
      badge: ht(f.badge, p.badge, M("badge", f.badge !== p.badge)),
      label: ht(f.label, p.label, M("label", f.label !== p.label)),
      sublabel: ht(f.sublabel, p.sublabel, M("sublabel", f.sublabel !== p.sublabel)),
      mark: ht(f.mark, p.mark, M("mark", f.mark !== p.mark)),
      pulses: y
    });
  }
  return h;
}
function em(t, e, n) {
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
function tm(t, e, n, s, o) {
  const r = (d) => rt(n.byId.get(d), s), i = jn(s, o), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = r("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, f) => c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: rt(p, s) });
  });
  const l = n.byId.get("camera"), h = rt(l, s), u = o === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? h : 1 } : { from: t.region, to: e.region, p: l ? hn(h) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: u, sceneFade: 1 };
}
function nm(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, s) => ({ key: `callout:${String(t.index)}:${String(s)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Ko(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % ve.loop / ve.loop;
}
function sm(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === Wt.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const om = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class rm {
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
    if (n.length > 0) return `It is visible at ${Rp(n)}.`;
    const s = this.states.every((r) => r.objects.get(e)?.hidden !== !1), o = this.hooks.gateHint?.(e);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${xs(o)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = om.exec(e);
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
    Ap(this.sink, r, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, h) => {
        const u = [...r, c, h], d = this.exists(u, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(u, `${Z(l)} is ${Xt(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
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
      const f = xs(Xt(u.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...h, m], `${f} has no ${Z(m)} to set.`, `${f} accepts: ${sm(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${Z(p)}.`, `${f} accepts the statuses ${ke(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...r, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...r, "camera", l], c, o, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...r, "focus", l], c, o, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...r, "pulse", l], c, o, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...r, "callout", l, "at"], c.at, o, "callout"));
  }
}
class yn {
  constructor(e, n, s) {
    this.index = e, this.steps = n, this.hooks = s, this.states = Hp(e, n, s), this.kinds = Eo(s.kinds ?? []);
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
    return [...Yp(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(e, n, s, o, r) {
    const i = this.context(e), a = this.hooks.carries;
    return Qp({ ...i, timeline: s, t: n, motion: o, carried: r, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, s, o) {
    return tm(this.state(e - 1), this.state(e), s, n, o);
  }
  settled(e, n, s, o = !0) {
    const r = o ? jn(n, s) : 0, i = this.state(e);
    return { objects: em({ index: this.index }, i, r), common: nm(i, r) };
  }
  refs(e) {
    return new rm(this.index, this.states, e, this.hooks);
  }
}
class Yo {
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
const im = [
  { name: "node", line: !1, hideable: !0, patch: { status: Wt, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: Wo, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], am = "";
function Vt(t) {
  return t ?? am;
}
class Xo {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Us(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new Yo(im);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(e, n, s, o) {
    const r = { owner: n, direction: e.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(Vt(n), r);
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
    return this.levels.get(Vt(e));
  }
  ancestors(e) {
    const n = [];
    let s = this.index.get(e)?.level ?? null, o = 0;
    for (; s !== null && o++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(e, n) {
    return [...this.edgesByPair.get(Us(e, n)) ?? [], ...this.edgesByPair.get(Us(n, e)) ?? []].sort((s, o) => this.index.order(s) - this.index.order(o));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function Us(t, e) {
  return `${t}\0${e}`;
}
function St(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function An(t, e, n) {
  const s = St(n);
  if (s === null) return !1;
  const o = t.get(e);
  return o?.type === "edge" && o.level === (t.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function cm(t, e, n) {
  const s = St(n);
  return s === null || e === s || t.get(e)?.level === s ? !0 : An(t, e, n);
}
function lm(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function hm(t, e, n) {
  const s = [];
  for (let o = 0; o + 1 < e.length; o++) {
    const r = e[o] ?? "", i = e[o + 1] ?? "", a = t.edgesJoining(r, i).filter((h) => n.has(h)), l = a.find((h) => t.get(h)?.ends?.[0] === r) ?? a[0] ?? null;
    s.push({ from: r, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === r });
  }
  return s;
}
function Yr(t, e) {
  const n = lm(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function Ua(t) {
  return {
    initial: () => Yr(t, null),
    lasting: (e, n) => n.open === void 0 ? e : Yr(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: hm(t, s.path, n.drawn),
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
    drawn: (e, n) => cm(t, e, n),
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
function Mt(t) {
  return t === null ? "at the top level" : `inside ${Z(t)}`;
}
function um(t) {
  const e = [], n = (s, o, r, i) => {
    e.push({ level: s, owner: o, depth: r, path: i }), s.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, r + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function Ha(t, e, n) {
  Cp(n, e, t.edges ?? []), t.nodes.forEach((s, o) => {
    s.inside && Ha(s.inside, [...e, "nodes", o, "inside"], n);
  });
}
function dm(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${Z(o.id)} is already used at ${Dn(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of um(e)) {
    const r = o.level.nodes.map((a) => a.id), i = o.level.groups.map((a) => a.id);
    o.depth > B.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(B.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > B.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), Rt(n, [...o.path, "nodes"], o.level.nodes.length, B.nodesPerLevel, "nodes on one level"), Rt(n, [...o.path, "edges"], o.level.edges.length, B.edgesPerLevel, "edges on one level"), Rt(n, [...o.path, "groups"], o.level.groups.length, B.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, c) => {
      const l = [...o.path, "nodes", c];
      if (Kt(n, l, a), a.group !== void 0) {
        const h = t.get(a.group);
        !h || h.type !== "group" ? n.error([...l, "group"], `No group with id ${Z(a.group)} ${Mt(o.owner)}.`, at(a.group, i) ?? (i.length > 0 ? `Groups here: ${ke(i)}.` : `Add the group to "groups" ${Mt(o.owner)}.`)) : h.level !== o.owner && n.error([...l, "group"], `The group ${Z(a.group)} is ${Mt(h.level)}, but this node is ${Mt(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, c) => {
      const l = [...o.path, "edges", c];
      Kt(n, l, a);
      for (const h of ["from", "to"]) {
        const u = a[h], d = t.get(u);
        d ? d.type !== "node" ? n.error([...l, h], `${Z(u)} is ${Xt(d.type)}, not a node.`, "Edges join nodes.") : d.level !== o.owner && n.error([...l, h], `The node ${Z(u)} is ${Mt(d.level)}, but this edge is ${Mt(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, h], `No node with id ${Z(u)}.`, at(u, r) ?? `Nodes ${Mt(o.owner)}: ${ke(r)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, c) => Kt(n, [...o.path, "groups", c], a));
  }
  const s = t.nodeCount();
  Rt(n, ["nodes"], s, B.nodesPerScene, "nodes in the scene, all levels together");
}
class fm {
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
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${Z(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${ke(i)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...o, "open"], `${Z(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const r = n.send ?? [];
    r.length > B.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(r.length)} packets in one step; up to ${String(B.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), r.forEach((i, a) => this.checkPacket([...o, "send", a], i, a, s));
  }
  checkPacket(e, n, s, o) {
    const r = this.refs.sink;
    Ie(r, [...e, "label"], n.label, B.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && r.error([...e, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((h, u) => {
      const d = [...e, "path", u], f = this.model.get(h);
      if (!f) {
        r.error(d, `No node with id ${Z(h)}.`, at(h, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        r.error(d, `${Z(h)} is ${Xt(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        r.error(d, `${Z(h)} is ${Mt(f.level)}, but the packet starts ${Mt(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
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
function pm(t, e, n) {
  const s = n.sink;
  Ha(t, [], s);
  const o = new Xo(e);
  dm(o, e, s), Ie(s, ["title"], e.title, B.sceneTitle, "The title"), Ie(s, ["summary"], e.summary, B.summary, "The summary"), Jo(s, e.steps.length, n.inDeck);
  const r = new yn(o.index, e.steps, Ua(o)), i = new fm(o, r.refs(s));
  return e.steps.forEach((a, c) => i.check(c)), { model: o, states: r.states };
}
function Xr(t, e, n) {
  return An(t, e, n) ? St(n) : null;
}
function Ba(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  if (St(e) === null && St(n) === null) return r;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = Xr(t, i.id, e), c = Xr(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (u, d) => {
      u === null ? l.line += d : l.stubs.set(u, (l.stubs.get(u) ?? 0) + d);
    };
    a === c ? h(c, 1) : (h(a, s), h(c, o)), r.set(i.id, l);
  }
  return r;
}
function mm(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = o.byId.get("open"), h = l ? rt(l, i) : 1, u = e.objectFrames(n, i, o, r, (M, y) => r === "reduced" ? h : Ze(y ? 2 * h - 1 : 2 * h)), d = /* @__PURE__ */ new Map();
  for (const M of t.objects.values()) {
    if (!M.hasInside) continue;
    const y = a.lasting.openNodes.has(M.id), w = c.lasting.openNodes.has(M.id);
    let $ = w ? 1 : 0;
    l && y !== w && (r === "reduced" ? $ = w ? h : 1 - h : $ = w ? hn(Ze(2 * h)) : 1 - hn(Ze(2 * h - 1))), d.set(M.id, $);
  }
  const f = l ? r === "reduced" ? 1 - h : 1 - Ze(2 * h) : 0, p = l ? r === "reduced" ? h : Ze(2 * h - 1) : 1, m = Ba(t, a.lasting, c.lasting, f, p), v = /* @__PURE__ */ new Map(), b = [];
  for (const M of c.moment.packets) {
    const y = o.byId.get(`packet:${String(M.index)}`);
    if (!y) continue;
    const w = t.get(M.path[0] ?? "")?.level ?? null, $ = { key: `packet:${String(M.index)}`, level: w, hops: M.hops, label: M.label, tone: M.tone };
    if (r === "reduced") {
      if (i < y.start) continue;
      const S = Ze((i - y.start) / ve.reduced);
      b.push({ ...$, fraction: 1, opacity: S, still: !0 });
      for (const z of M.hops) z.edge !== null && v.set(z.edge, Math.max(v.get(z.edge) ?? 0, S));
      continue;
    }
    const E = Cc(o, y, i);
    E !== null && b.push({ ...$, fraction: hn(E), opacity: 1, still: !1 });
  }
  let k = r === "full" && (b.length > 0 || o.packetSpan !== null || c.pulse.length > 0);
  if (r === "full" && !k) {
    for (const [M, y] of c.objects)
      if (y.status === "busy" && c.drawn.has(M)) {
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
    highlight: v,
    packets: b,
    busyPhase: Ko(i, r)
  };
}
function Qr(t, e, n, s, o, r) {
  const i = e.state(n), a = e.settled(n, s, o, r), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: c, forms: Ba(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], busyPhase: 0 };
}
function gm(t, e) {
  const n = 1 - e, s = n * n * n, o = 3 * n * n * e, r = 3 * n * e * e, i = e * e * e;
  return { x: s * t[0].x + o * t[1].x + r * t[2].x + i * t[3].x, y: s * t[0].y + o * t[1].y + r * t[2].y + i * t[3].y };
}
class Qo {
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
function bm(t, e = 16) {
  const n = [];
  return t.forEach((s, o) => {
    for (let r = o === 0 ? 0 : 1; r <= e; r++) n.push(gm(s, r / e));
  }), n;
}
function dt(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const r of t)
    e = Math.min(e, r.x), n = Math.min(n, r.y), s = Math.max(s, r.x + r.width), o = Math.max(o, r.y + r.height);
  return { x: e, y: n, width: s - e, height: o - n };
}
function Ce(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function sn(t, e) {
  const n = Math.min(t.x + t.width, e.x + e.width) - Math.max(t.x, e.x), s = Math.min(t.y + t.height, e.y + e.height) - Math.max(t.y, e.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function Qn(t, e, n) {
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
const Tt = [0, 1];
function xn(t, e, n, s, o) {
  const r = o.x + o.width, i = o.y + o.height;
  if (t < o.x && n < o.x || t > r && n > r || e < o.y && s < o.y || e > i && s > i) return !1;
  const a = n - t, c = s - e;
  return Tt[0] = 0, Tt[1] = 1, !Qn(-a, t - o.x, Tt) || !Qn(a, r - t, Tt) || !Qn(-c, e - o.y, Tt) || !Qn(c, i - e, Tt) ? !1 : Tt[1] - Tt[0] > 0.02;
}
const fo = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Va = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', R = {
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
function ym(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? Va : fo}`;
}
function Ja(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const qa = "http://www.w3.org/2000/svg", ei = /* @__PURE__ */ new WeakMap();
function x(t) {
  return (Math.round(t * 100) / 100).toString();
}
function U(t, e, n) {
  let s = ei.get(t);
  s || (s = /* @__PURE__ */ new Map(), ei.set(t, s));
  const o = n === null ? null : typeof n == "number" ? x(n) : n, r = s.get(e);
  if (o === null) {
    if (r === void 0) return;
    s.delete(e), t.removeAttribute(e);
    return;
  }
  r !== o && (s.set(e, o), t.setAttribute(e, o));
}
function X(t, e) {
  const n = e >= 0.999 ? 1 : e <= 1e-3 ? 0 : e;
  U(t, "opacity", n === 1 ? null : n), U(t, "visibility", n === 0 ? "hidden" : null);
}
function vm(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function T(t, e, n = {}, s) {
  const o = t.createElementNS(qa, e);
  for (const [r, i] of Object.entries(n)) U(o, r, i);
  return s && s.appendChild(o), o;
}
function Xe(t, e, n = 1) {
  const s = `translate(${x(t)} ${x(e)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
const wm = 0.35, Rn = { height: 19, pad: 16, overhang: 8 };
function Ht(t, e) {
  return Math.ceil(e.width(t, R.badge)) + Rn.pad;
}
function Je(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function Dt(t) {
  return 1 - (1 - wm) * t.dim;
}
function $t(t, e, n, s, o) {
  const r = Math.min(o, n / 2, s / 2);
  return `M${x(t + r)} ${x(e)}H${x(t + n - r)}A${x(r)} ${x(r)} 0 0 1 ${x(t + n)} ${x(e + r)}V${x(e + s - r)}A${x(r)} ${x(r)} 0 0 1 ${x(t + n - r)} ${x(e + s)}H${x(t + r)}A${x(r)} ${x(r)} 0 0 1 ${x(t)} ${x(e + s - r)}V${x(e + r)}A${x(r)} ${x(r)} 0 0 1 ${x(t + r)} ${x(e)}Z`;
}
function Qe(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const kn = {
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
    for (; this.paths.length < e.length; ) this.paths.push(T(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, o) => {
      const r = e[o];
      if (!r) {
        X(s, 0);
        return;
      }
      const i = r.still ? kn.still : kn.start + kn.grow * r.phase, a = n(i);
      U(s, "d", a.d), U(s, "transform", a.transform ?? null), X(s, (r.still ? kn.alphaStill : kn.alpha * (1 - r.phase)) * r.opacity);
    });
  }
}
class ft {
  constructor(e, n, s, o) {
    this.doc = e, this.order = s, this.build = o, this.group = T(e, "g", {}, n);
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
    for (const [r, i] of this.cache) o.has(r) || X(i.element, 0);
    for (const [r, i] of o) {
      const a = this.get(r);
      a && (X(a.element, i), a.dots.forEach((c, l) => {
        const h = Math.sin(2 * Math.PI * (s - l * 0.16));
        U(c, "cy", s === 0 ? 0 : -1.6 * Math.max(0, h)), X(c, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
      }));
    }
  }
}
class Wn {
  constructor(e, n, s) {
    this.env = s, this.group = T(e, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const r = T(e, "g", {}, this.group), i = T(e, "rect", { class: "rv-badge-box", height: Rn.height, y: -19 / 2, rx: Rn.height / 2 }, r), a = T(e, "text", { class: "rv-badge-text", "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, r);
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
        X(a.root, 0);
        return;
      }
      a.value !== o && (a.value = o, a.text.textContent = o, a.width = Ht(o, this.env.measure));
      const c = n.align === "end" ? Rn.overhang - a.width : -8;
      U(a.box, "x", c), U(a.box, "width", a.width), U(a.text, "x", c + a.width / 2), X(a.root, r);
    });
  }
}
function Oe(t, e, n, s) {
  const o = { d: n };
  return s && (o.class = s), T(t, "path", o, e);
}
function Ka(t, e) {
  const n = T(t, "g", { class: "rv-kind" });
  switch (e) {
    case "service":
      Oe(t, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), T(t, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      Oe(t, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), Oe(t, n, "M4.6 6.6H10");
      break;
    case "worker":
      Oe(t, n, "M13 8A5 5 0 1 1 11.4 4.4"), Oe(t, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      Oe(t, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      T(t, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), Oe(t, n, "M1.8 5.8H14.2");
      break;
    case "database":
      Oe(t, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), Oe(t, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      Oe(t, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      T(t, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), Oe(t, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      T(t, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), T(t, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), T(t, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      Oe(t, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      T(t, "circle", { cx: 8, cy: 8, r: 6.2 }, n), Oe(t, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      T(t, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function Is(t, e) {
  const n = T(t, "g", { class: `rv-status rv-status-${e}` }), s = [];
  switch (e) {
    case "active":
      T(t, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      T(t, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let o = 0; o < 3; o++) s.push(T(t, "circle", { cx: -6 + o * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      T(t, "circle", { r: 8, class: "rv-chip" }, n), Oe(t, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      T(t, "circle", { r: 8, class: "rv-chip-strong" }, n), Oe(t, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      T(t, "circle", { r: 8, class: "rv-chip" }, n), Oe(t, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function Qt(t, e) {
  const n = T(t, "g", { class: `rv-markglyph rv-markglyph-${e}` });
  switch (e) {
    case "added":
      T(t, "circle", { r: 7.5, class: "rv-chip-accent" }, n), Oe(t, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      T(t, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), Oe(t, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      T(t, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), Oe(t, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function xm(t) {
  const e = T(t, "g", { class: "rv-open-sign" });
  T(t, "circle", { r: 8, class: "rv-chip" }, e);
  for (const [n, s] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    T(t, "rect", { x: n, y: s, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, e);
  return e;
}
function km(t) {
  const e = T(t, "g", { class: "rv-chevron" });
  return T(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), Oe(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const $m = new Set("iljtf.,;:'|!()[]{} "), Mm = new Set("mwMW@%");
function _m(t) {
  return t === " " || $m.has(t) ? 0.3 : Mm.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const en = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const s of t) n += _m(s);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function Sm(t) {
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
  if (!e) return en;
  const n = e, s = /* @__PURE__ */ new Map();
  return {
    width(o, r) {
      const i = ym(r), a = `${i}\0${o}`, c = s.get(a);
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
function Et(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, n.width(o, e));
  return s;
}
class it {
  constructor(e, n, s, o, r) {
    this.doc = e, this.font = o, this.measure = r, this.group = T(e, "g", {}, n), this.text = T(e, "text", { class: s, "dominant-baseline": "central" }, this.group);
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
      for (this.current = e, this.lines = e === null ? [] : Ge(e, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(T(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, o) => vm(s, this.lines[o] ?? ""));
    }
    U(this.text, "text-anchor", n.anchor), this.spans.forEach((s, o) => {
      U(s, "x", n.x), U(s, "y", n.y + o * n.line + n.line / 2);
    }), this.layout = n;
  }
  layout = null;
  strike(e, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(T(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((o, r) => {
        const i = this.widths[r] ?? 0;
        if (r >= this.lines.length || e <= 0) {
          X(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - i / 2 : s.x - i, c = s.y + r * s.line + s.line / 2 + 0.5;
        U(o, "x1", a - 1), U(o, "x2", a + i + 1), U(o, "y1", c), U(o, "y2", c), X(o, e);
      });
    }
  }
  opacity(e) {
    X(this.group, e);
  }
  fill(e) {
    U(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const me = { length: 8, half: 4.6, back: 1 }, At = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function zm(t, e, n) {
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
function Em(t) {
  const e = t.segments.map((m) => [...m]), n = e[e.length - 1], s = t.endDirection;
  n && (n[3] = { x: n[3].x - s.x * me.length, y: n[3].y - s.y * me.length }, n[2] = { x: n[2].x - s.x * me.length * 0.5, y: n[2].y - s.y * me.length * 0.5 });
  let o = "";
  e.forEach((m, v) => {
    v === 0 && (o += `M${x(m[0].x)} ${x(m[0].y)}`), o += `C${x(m[1].x)} ${x(m[1].y)} ${x(m[2].x)} ${x(m[2].y)} ${x(m[3].x)} ${x(m[3].y)}`;
  });
  const r = t.end, i = { x: r.x - s.x * (me.length + me.back), y: r.y - s.y * (me.length + me.back) }, a = { x: -s.y, y: s.x }, c = `M${x(r.x)} ${x(r.y)}L${x(i.x + a.x * me.half)} ${x(i.y + a.y * me.half)}L${x(i.x - a.x * me.half)} ${x(i.y - a.y * me.half)}Z`, l = bm(t.segments, At.samples);
  let h = 0, u = 1 / 0;
  l.forEach((m, v) => {
    const b = Math.hypot(m.x - t.mid.x, m.y - t.mid.y);
    b < u && (u = b, h = v);
  });
  const d = l[Math.max(0, h - 1)] ?? t.mid, f = l[Math.min(l.length - 1, h + 1)] ?? t.mid, p = new Qo(l);
  return { samples: l, line: o, arrow: c, mid: t.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class er {
  constructor(e, n, s, o, r, i, a, c = "rv-edge") {
    this.doc = e, this.id = s, this.route = o, this.style = r, this.labelBox = i, this.geometry = Em(o), this.root = T(e, "g", { class: c, "data-id": s }, n), this.highlight = T(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = T(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: T(e, "path", { class: `rv-edge-line rv-s-${r}`, d: this.geometry.line }, this.root),
        arrow: T(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new it(e, this.root, "rv-edge-label", R.edgeLabel, a.measure)), this.extra = T(e, "g", {}, this.root), this.mark = new ft(e, this.root, Zt, (l, h) => ({ element: Qt(l, h), dots: [] })), this.status = new ft(e, this.root, Wo, (l, h) => h === "active" ? { element: km(l), dots: [] } : h === "error" || h === "off" ? Is(l, h) : null);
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
      x: Be(n.label.x, n.labelAside.x, s),
      y: Be(n.label.y, n.labelAside.y, s),
      width: n.label.width,
      height: n.label.height
    };
  }
  draw(e, n, s = 1) {
    const o = e.visible * Dt(e) * s;
    if (X(this.root, o), o <= 0) return;
    X(this.highlight, n);
    const r = Je(e.status, "active");
    Qe(e.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, U(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), U(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), U(m.line, "style", r > 0 ? `stroke-width: ${x((this.style === "data" ? At.dataWidth : At.width) + At.activeExtra * r)}px` : null), X(m.line, f), X(m.arrow, f));
    });
    const i = Je(e.mark, "removed"), a = this.labelRect(1 - Je(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    Qe(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const v = this.route.axis === "horizontal", b = this.labelBox?.textWidth ?? a.width, k = v ? a.x + c + (a.width - c - b) / 2 : a.x + c;
      m.set(d, { x: k, y: a.y, anchor: "start", width: b + 1, line: R.edgeLabel.line }), m.opacity(f), m.strike(i);
    });
    const l = a ? { x: a.x + At.markInset, y: a.y + R.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? At.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(e.status, { x: h.x, y: h.y, scale: At.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(T(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const u = At.halo;
    this.rings.forEach((d, f) => {
      const p = e.pulses[f];
      if (!p) {
        X(d, 0);
        return;
      }
      U(d, "style", `stroke-width: ${x(p.still ? u.still : u.start + u.grow * p.phase)}px`), X(d, (p.still ? u.alphaStill : u.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const ce = {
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
function ti(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const f of t) n.set(f, []);
  for (const f of e) n.get(f.from)?.push(f);
  const s = /* @__PURE__ */ new Set(), o = /* @__PURE__ */ new Map();
  for (const f of t) {
    if (o.get(f)) continue;
    const p = [{ id: f, next: 0 }];
    for (o.set(f, 1); p.length > 0; ) {
      const m = p[p.length - 1], v = n.get(m.id) ?? [];
      if (m.next >= v.length) {
        o.set(m.id, 2), p.pop();
        continue;
      }
      const b = v[m.next++], k = o.get(b.to) ?? 0;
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
      const v = i.get(m) ?? [], b = r.get(m) ?? [];
      if (v.length === 0 && b.length === 0) continue;
      const k = v.length > 0 ? Math.max(...v.map(($) => u.get($) ?? 0)) + 1 : -1 / 0, M = b.length > 0 ? Math.min(...b.map(($) => u.get($) ?? 0)) - 1 : 1 / 0;
      if (k > M) continue;
      const y = [...v.map(($) => (u.get($) ?? 0) + 1), ...b.map(($) => (u.get($) ?? 0) - 1)].sort(($, E) => $ - E), w = y[Math.floor((y.length - 1) / 2)] ?? 0;
      u.set(m, Math.min(M, Math.max(k, w)));
    }
  }
  const d = Math.min(0, ...u.values());
  for (const [f, p] of u) u.set(f, p - d);
  return { rank: u, reversed: s };
}
function Ya(t, e = "units") {
  const n = t.nodes.map((S) => S.id), s = new Set(n), o = new Set(t.groups.map((S) => S.id)), r = /* @__PURE__ */ new Map();
  for (const S of t.nodes) r.set(S.id, e === "units" && S.group !== null && o.has(S.group) ? `g:${S.group}` : `n:${S.id}`);
  const i = t.edges.filter((S) => s.has(S.from) && s.has(S.to) && S.from !== S.to), a = [], c = /* @__PURE__ */ new Set();
  for (const S of t.nodes) {
    const z = r.get(S.id);
    c.has(z) || (c.add(z), a.push(z));
  }
  const l = [];
  for (const S of i) {
    const z = r.get(S.from), O = r.get(S.to);
    z !== O && l.push({ id: S.id, from: z, to: O });
  }
  const h = ti(a, l), u = /* @__PURE__ */ new Set();
  for (const S of l)
    u.add(S.from), u.add(S.to);
  const d = a.filter((S) => !u.has(S));
  if (d.length > 1) {
    const S = Math.max(0, ...[...h.rank].filter(([O]) => u.has(O)).map(([, O]) => O)) + 1, z = u.size > 0 ? S : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((O, N) => h.rank.set(O, N % Math.max(1, z)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const S of a) {
    const z = t.nodes.filter((q) => r.get(q.id) === S).map((q) => q.id), O = new Set(z), N = i.filter((q) => O.has(q.from) && O.has(q.to)).map((q) => ({ id: q.id, from: q.from, to: q.to })), ee = ti(z, N);
    let W = 0;
    for (const q of z) {
      const he = ee.rank.get(q) ?? 0;
      p.set(q, he), W = Math.max(W, he);
    }
    f.set(S, W + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const S of a) {
    const z = h.rank.get(S) ?? 0;
    m.set(z, Math.max(m.get(z) ?? 1, f.get(S) ?? 1));
  }
  const v = /* @__PURE__ */ new Map(), b = [];
  let k = 0;
  for (const S of [...m.keys()].sort((z, O) => z - O))
    v.set(S, k), k > 0 && b.push(k), k += m.get(S) ?? 1;
  const M = /* @__PURE__ */ new Map();
  for (const S of n) {
    const z = r.get(S);
    M.set(S, (v.get(h.rank.get(z) ?? 0) ?? 0) + (p.get(S) ?? 0));
  }
  const y = /* @__PURE__ */ new Set();
  for (const S of i) (M.get(S.from) ?? 0) > (M.get(S.to) ?? 0) && y.add(S.id);
  const w = Math.max(0, k - 1);
  if (e === "units") return { rank: M, reversed: y, breaks: b, maxRank: w };
  const $ = /* @__PURE__ */ new Map();
  for (const S of t.nodes) {
    if (S.group === null || !o.has(S.group)) continue;
    const z = M.get(S.id) ?? 0, O = $.get(S.group);
    $.set(S.group, O ? [Math.min(O[0], z), Math.max(O[1], z)] : [z, z]);
  }
  const E = [];
  for (let S = 1; S <= w; S++) [...$.values()].some(([z, O]) => z < S && S <= O) || E.push(S);
  return { rank: M, reversed: y, breaks: E, maxRank: w };
}
function Jt(t, e) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(t) && n(e) ? I.nodeGap : n(t) || n(e) ? (I.nodeGap + I.dummyGap) / 2 : I.dummyGap;
}
function Om(t) {
  const e = t.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(t.groups.map((g) => g.id));
  for (const { node: g, layer: P } of t.nodes) {
    const C = e ? g.height : g.width, j = { key: `n:${g.id}`, kind: "node", layer: P, c: C, m: e ? g.width : g.height, anchor: C / 2, group: g.group !== null && o.has(g.group) ? g.group : null, node: g, pos: 0, offset: 0 };
    n.push(j), s.set(j.key, j);
  }
  for (const g of t.anchors) {
    const P = Math.max(I.thin, I.corridorShare * g.corridor), C = { key: g.key, kind: "anchor", layer: g.layer, c: P, m: 0, anchor: P / 2, group: null, pos: 0, offset: 0, ...g.pin ? { pin: g.pin } : {} };
    n.push(C), s.set(C.key, C);
  }
  const r = /* @__PURE__ */ new Map();
  for (const g of n) {
    if (g.group === null) continue;
    const P = r.get(g.group);
    r.set(g.group, P ? { first: Math.min(P.first, g.layer), last: Math.max(P.last, g.layer) } : { first: g.layer, last: g.layer });
  }
  const i = Math.min(0, ...n.map((g) => g.layer));
  for (const g of t.groups)
    r.has(g.id) || (n.push({ key: `h:${g.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: g.id, pos: 0, offset: 0 }), r.set(g.id, { first: i, last: i }));
  const a = [];
  for (const g of t.edges) {
    const P = s.get(g.from), C = s.get(g.to);
    if (!P || !C || P.layer >= C.layer) continue;
    const j = g.edge, G = P.group, L = C.group, D = P.layer, se = C.layer, re = (D + se) / 2;
    let be = D + 1;
    for (let de = D + 1; de < se; de += 2) Math.abs(de - re) < Math.abs(be - re) && (be = de);
    const Se = [P];
    let Ue = null, bt = null;
    const Pe = Math.max(I.lineHalf, I.corridorShare * 0.5 * j.corridor);
    for (let de = D + 1; de < se; de++) {
      let Le = null;
      const Bt = G !== null ? r.get(G) : void 0, Ot = L !== null ? r.get(L) : void 0;
      if (G !== null && G === L) Le = G;
      else {
        const Ke = Bt !== void 0 && de <= Bt.last, vn = Ot !== void 0 && de >= Ot.first;
        Ke && vn ? Le = de - D <= se - de ? G : L : Ke ? Le = G : vn && (Le = L);
      }
      let yt;
      if (de === be && g.labelled && j.label) {
        const Ke = j.labelGap + j.statusRoom;
        yt = e ? { key: `l:${j.id}`, kind: "label", layer: de, c: j.label.height + Ke + Pe, m: j.label.width + 2 * I.labelPadMain, anchor: j.label.height + Ke, group: Le, pos: 0, offset: 0 } : { key: `l:${j.id}`, kind: "label", layer: de, c: Pe + Ke + j.label.width, m: j.label.height + 2 * I.labelPadMain, anchor: Pe, group: Le, pos: 0, offset: 0 }, Ue = yt;
      } else {
        const Ke = Math.max(I.thin, I.corridorShare * j.corridor);
        yt = { key: `d:${j.id}:${String(de)}`, kind: "dummy", layer: de, c: Ke, m: 0, anchor: Ke / 2, group: Le, pos: 0, offset: 0 };
      }
      de === be && (bt = yt), n.push(yt), Se.push(yt);
    }
    Se.push(C), a.push({ id: j.id, edge: j, elements: Se, labelEl: Ue, midEl: bt ?? P });
  }
  const c = new Map(t.groups.map((g) => [g.id, g.labelWidth])), l = t.flip === !0 && !e, h = e || l ? 0 : I.groupHeader, u = l ? I.groupHeader : 0;
  if (!e)
    for (const [g, P] of r) {
      const C = l ? a.some((G) => G.elements.some((L, D) => D + 1 < G.elements.length && L.layer === P.last && L.group === g && G.elements[D + 1].group !== g)) : a.some((G) => G.elements.some((L, D) => D > 0 && L.layer === P.first && L.group === g && G.elements[D - 1].group !== g)), j = l ? P.last : P.first;
      C && n.push({ key: `t:${g}`, kind: "title", layer: j, c: c.get(g) ?? 0, m: 0, anchor: 0, group: g, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((g) => g.layer)), f = Math.max(...n.map((g) => g.layer));
  for (const [g, P] of r)
    for (let C = P.first; C <= P.last; C++)
      n.some((j) => j.layer === C && j.group === g) || n.push({ key: `h:${g}:${String(C)}`, kind: "hold", layer: C, c: 0, m: 0, anchor: 0, group: g, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const g of n) p[g.layer - d]?.push(g);
  const m = (g) => g - d, v = /* @__PURE__ */ new Map(), b = /* @__PURE__ */ new Map(), k = /* @__PURE__ */ new Map(), M = (g, P, C) => {
    let j = k.get(g);
    j || (j = /* @__PURE__ */ new Map(), k.set(g, j)), j.set(P, C);
  };
  for (const g of a)
    for (let P = 0; P + 1 < g.elements.length; P++) {
      const C = g.elements[P], j = g.elements[P + 1];
      b.set(C, [...b.get(C) ?? [], j]), v.set(j, [...v.get(j) ?? [], C]);
      const G = C.kind !== "node" && j.kind !== "node" ? 8 : C.kind !== "node" || j.kind !== "node" ? 2 : 1;
      M(C, j, G), M(j, C, G);
    }
  const y = t.nodes.map(({ node: g }) => s.get(`n:${g.id}`)).filter((g) => g !== void 0);
  Rm(p, v, b, y, a);
  const w = /* @__PURE__ */ new Map();
  for (const [g, P] of r) w.set(g, { group: g, first: P.first, last: P.last, members: n.filter((C) => C.group === g), size: 0, top: 0 });
  Cm(p, a, w, m), jm(a);
  for (const g of w.values()) Lm(g, p, m, v, b, k, e, c.get(g.group) ?? 0);
  Nm(p, w, v, b, k);
  const $ = (g) => {
    if (g.group !== null) {
      const P = w.get(g.group);
      if (P) return P.top + g.offset;
    }
    return g.pos;
  };
  Zm(a, p, m, w, $);
  const E = Dm(a, $), S = /* @__PURE__ */ new Map();
  for (const g of a) {
    const P = g.elements[0], C = g.elements[g.elements.length - 1], j = [{ layer: P.layer, m: 0, c: E.get(`out:${g.id}`) ?? $(P) + P.anchor, el: P, side: "start" }];
    for (let G = 1; G + 1 < g.elements.length; G++) {
      const L = g.elements[G], D = $(L) + L.anchor;
      L.kind === "label" ? j.push({ layer: L.layer, m: 0, c: D, el: L, side: "start" }, { layer: L.layer, m: 0, c: D, el: L, side: "end" }) : j.push({ layer: L.layer, m: 0, c: D, el: L, side: "through" });
    }
    j.push({ layer: C.layer, m: 0, c: E.get(`in:${g.id}`) ?? $(C) + C.anchor, el: C, side: "end" });
    for (let G = 1; G < j.length; G++) {
      const L = j[G], D = j[G - 1];
      (L.el.kind === "dummy" && Math.abs(L.c - D.c) < I.snap || Math.abs(L.c - D.c) < 0.5) && (L.c = D.c);
    }
    for (let G = j.length - 2; G > 0; G--) {
      const L = j[G], D = j[G + 1];
      L.el.kind === "dummy" && Math.abs(L.c - D.c) < I.snap && (L.c = D.c);
    }
    for (let G = 1; G < j.length; G++) {
      const L = j[G], D = j[G - 1];
      L.el.kind === "node" && Math.abs(L.c - D.c) < 2 && (L.c = D.c);
    }
    S.set(g.id, j);
  }
  const z = [];
  for (const [g, P] of S)
    for (let C = 0; C + 1 < P.length; C++) {
      const j = P[C], G = P[C + 1];
      j.layer === G.layer || Math.abs(j.c - G.c) < 0.5 || z.push({ chain: g, index: C, layer: j.layer, a: j, b: G, lo: 0, hi: 0, lane: 0 });
    }
  const O = /* @__PURE__ */ new Map();
  for (const g of z) O.set(g.layer, [...O.get(g.layer) ?? [], g]);
  const N = /* @__PURE__ */ new Map(), ee = (g, P) => g.el.kind === "node" ? P === "start" ? I.startClear : I.endClear : g.el.kind === "label" ? I.corner : 0;
  for (const [g, P] of O) {
    const C = Tm(P.map((G) => [Math.min(G.a.c, G.b.c) - I.laneGap / 2, Math.max(G.a.c, G.b.c) + I.laneGap / 2]));
    let j = Math.max(...P.map((G) => ee(G.a, "start") + ee(G.b, "end"))) + 2 * I.corner + (C - 1) * I.laneGap;
    for (const G of w.values())
      G.last === g && (j += I.groupPad + I.bendClear + u), G.first === g + 1 && (j += I.groupPad + I.bendClear + h);
    N.set(m(g + 1), j);
  }
  const W = p.map((g) => Math.max(0, ...g.map((P) => P.m))), q = /* @__PURE__ */ new Map(), he = /* @__PURE__ */ new Map();
  for (const g of w.values())
    q.set(g.group, I.groupPad + h), he.set(g.group, I.groupPad + u);
  const F = [...w.values()].map((g) => ({ ...g, first: m(g.first), last: m(g.last) })), K = [];
  for (const g of a) {
    const P = g.elements[0], C = g.elements[g.elements.length - 1], j = g.edge.run ?? 0;
    j > 0 && P.kind === "node" && C.kind === "node" && K.push({ a: m(P.layer), b: m(C.layer), half: (P.m + C.m) / 2, run: j });
  }
  let Y = oi(p, W, F, q, he, e, N, K);
  if (e) {
    let g = !1;
    for (const P of F) {
      const C = si(P, Y, W, he) - ni(P, Y, W, q), j = (c.get(P.group) ?? 0) + 2 * I.groupPad;
      if (C < j) {
        const G = (j - C) / 2;
        q.set(P.group, (q.get(P.group) ?? 0) + G), he.set(P.group, (he.get(P.group) ?? 0) + G), g = !0;
      }
    }
    g && (Y = oi(p, W, F, q, he, e, N, K));
  }
  const V = (g) => Y[m(g.layer)] ?? 0, oe = /* @__PURE__ */ new Map();
  for (const g of y) oe.set(g.node?.id ?? g.key, { m: V(g) - g.m / 2, c: $(g), mw: g.m, cw: g.c });
  const ae = /* @__PURE__ */ new Map();
  for (const g of F) {
    const P = ni(g, Y, W, q), C = si(g, Y, W, he);
    let j = 1 / 0, G = -1 / 0;
    for (const re of g.members) {
      if (re.kind === "hold" || re.kind === "title") continue;
      const be = Y[m(re.layer)] ?? 0;
      j = Math.min(j, be - re.m / 2), G = Math.max(G, be + re.m / 2);
    }
    let L = j === 1 / 0 ? P : j - I.groupPad - h, D = G === -1 / 0 ? C : G + I.groupPad + u;
    const se = e ? (c.get(g.group) ?? 0) + 2 * I.groupPad : 0;
    if (D - L < se) {
      const re = (se - (D - L)) / 2;
      L = Math.max(P, L - re), D = Math.min(C, Math.max(D + re, L + se));
    }
    ae.set(g.group, { m: L, c: g.top, mw: D - L, cw: g.size });
  }
  for (const g of S.values())
    for (const P of g) {
      const C = P.el, j = V(C), G = C.node?.attach, L = P.c - $(C);
      C.kind === "node" ? P.m = P.side === "start" ? j + C.m / 2 - (G?.far(L, C.c) ?? 0) : j - C.m / 2 + (G?.near(L, C.c) ?? 0) : C.kind === "label" ? P.m = P.side === "start" ? j - C.m / 2 : j + C.m / 2 : P.m = j;
    }
  const le = /* @__PURE__ */ new Map();
  for (const g of a) for (const P of g.elements) P.kind !== "node" && le.set(P, g.id);
  const je = [...ae.values()];
  for (const g of z) {
    const P = Math.min(g.a.c, g.b.c) - I.bendClear, C = Math.max(g.a.c, g.b.c) + I.bendClear, j = (D, se) => se > P && D < C;
    let G = g.a.m, L = g.b.m;
    g.a.el.kind === "node" ? G = V(g.a.el) + g.a.el.m / 2 + I.startClear : g.a.el.kind === "label" && (G = g.a.m + I.corner), g.b.el.kind === "node" ? L = V(g.b.el) - g.b.el.m / 2 - I.endClear : g.b.el.kind === "label" && (L = g.b.m - I.corner);
    for (const D of p[m(g.a.layer)] ?? [])
      D === g.a.el || D.kind !== "node" && D.kind !== "label" || le.get(D) === g.chain || j($(D), $(D) + D.c) && (G = Math.max(G, V(D) + D.m / 2 + I.bendClear));
    for (const D of p[m(g.b.layer)] ?? [])
      D === g.b.el || D.kind !== "node" && D.kind !== "label" || le.get(D) === g.chain || j($(D), $(D) + D.c) && (L = Math.min(L, V(D) - D.m / 2 - I.bendClear));
    for (const D of je) {
      if (!j(D.c, D.c + D.cw)) continue;
      const se = D.m, re = D.m + D.mw;
      se > g.a.m && se < g.b.m && (L = Math.min(L, se - I.bendClear)), re > g.a.m && re < g.b.m && (G = Math.max(G, re + I.bendClear));
    }
    if (L - G < 2) {
      const D = (Y[m(g.a.layer)] ?? 0) + (W[m(g.a.layer)] ?? 0) / 2, se = (Y[m(g.b.layer)] ?? 0) - (W[m(g.b.layer)] ?? 0) / 2, re = Math.min(g.b.m - 1, Math.max(g.a.m + 1, (D + se) / 2));
      G = re - 1, L = re + 1;
    }
    g.lo = G, g.hi = L;
  }
  for (const g of O.values()) Pm(g);
  const ne = /* @__PURE__ */ new Map();
  for (const g of a) {
    const P = S.get(g.id) ?? [], C = /* @__PURE__ */ new Map();
    for (const Pe of z) Pe.chain === g.id && C.set(Pe.index, Pe.lane);
    const j = [];
    P.forEach((Pe, de) => {
      j.push({ m: Pe.m, c: Pe.c });
      const Le = C.get(de), Bt = P[de + 1];
      Le !== void 0 && Bt && j.push({ m: Le, c: Pe.c }, { m: Le, c: Bt.c });
    });
    const G = us(hs(j));
    let L = null, D = null;
    const se = g.edge.label;
    if (se && g.labelEl) {
      const Pe = V(g.labelEl), de = $(g.labelEl) + g.labelEl.anchor;
      e ? (L = { m: Pe - se.width / 2, c: de - g.edge.labelGap - se.height, mw: se.width, cw: se.height }, D = { ...L, c: L.c - g.edge.statusRoom }) : (L = { m: Pe - se.height / 2, c: de + g.edge.labelGap, mw: se.height, cw: se.width }, D = { ...L, c: L.c + g.edge.statusRoom });
    }
    const re = P[0], be = P[P.length - 1], Se = g.midEl, Ue = P.find((Pe) => Pe.el === Se), bt = Se === g.elements[0] || !Ue ? { m: re.m, c: re.c } : { m: V(Se), c: Ue.c };
    ne.set(g.id, { cubics: G, first: { m: re.m, c: re.c }, last: { m: be.m, c: be.c }, label: L, labelAside: D, mid: bt });
  }
  let ue = 1 / 0, _ = -1 / 0, H = 1 / 0, te = -1 / 0;
  const J = (g) => {
    ue = Math.min(ue, g.m), _ = Math.max(_, g.m + g.mw), H = Math.min(H, g.c), te = Math.max(te, g.c + g.cw);
  };
  for (const g of oe.values()) J(g);
  for (const g of ae.values()) J(g);
  for (const g of ne.values()) {
    for (const P of g.cubics) for (const C of P) J({ m: C.m, c: C.c, mw: 0, cw: 0 });
    g.label && J(g.label), g.labelAside && J(g.labelAside);
  }
  for (const g of p) for (const P of g) P.kind === "anchor" && J({ m: V(P), c: $(P), mw: 0, cw: P.c });
  return ue === 1 / 0 && (ue = 0, _ = 0, H = 0, te = 0), { nodes: oe, groups: ae, chains: ne, extent: { m0: ue, m1: _, c0: H, c1: te } };
}
function Tm(t) {
  const e = [];
  for (const [o, r] of t) e.push([o, 1], [r, -1]);
  e.sort((o, r) => o[0] - r[0] || o[1] - r[1]);
  let n = 0, s = 0;
  for (const [, o] of e)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function Pm(t) {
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
      l.forEach((v, b) => {
        v.lane = d === 1 ? (v.lo + v.hi) / 2 : m + (b - (d - 1) / 2) * p;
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
function ni(t, e, n, s) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (s.get(t.group) ?? 0);
}
function si(t, e, n, s) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (s.get(t.group) ?? 0);
}
function oi(t, e, n, s, o, r, i, a = []) {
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
function Am(t, e, n) {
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
function ri(t, e) {
  let n = 0;
  for (let s = 0; s + 1 < t.length; s++) n += Am(t, e, s);
  return n;
}
function es(t, e) {
  let n = 0;
  for (const s of t) for (const o of e) s > o && n++;
  return n;
}
function Rm(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  let i = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const v = m.pop();
      if (r.has(v)) continue;
      r.set(v, i++);
      const b = n.get(v) ?? [];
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
    for (const v of t)
      for (const b of v) {
        if (b.group === null) continue;
        const k = m.get(b.group) ?? { sum: 0, n: 0 };
        k.sum += p(b), k.n += 1, m.set(b.group, k);
      }
    for (const [v, b] of m) c.set(v, b.sum / b.n);
  }, h = (p) => r.get(p) ?? 0;
  l(h);
  for (let p = 0; p < t.length; p++) t[p] = ii(t[p] ?? [], h, c);
  let u = t.map((p) => p.slice()), d = ri(t, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, v = /* @__PURE__ */ new Map();
    for (const y of t) y.forEach((w, $) => v.set(w, y.length > 1 ? $ / (y.length - 1) : 0.5));
    const b = m ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const y of b) {
      const w = t[y] ?? [], $ = (S) => {
        const O = ((m ? e.get(S) : n.get(S)) ?? []).map((N) => v.get(N)).filter((N) => N !== void 0);
        return O.length === 0 ? v.get(S) ?? 0 : O.reduce((N, ee) => N + ee, 0) / O.length;
      }, E = new Map(w.map((S) => [S, $(S)]));
      t[y] = ii(w, (S) => E.get(S) ?? 0, c), t[y]?.forEach((S, z, O) => v.set(S, O.length > 1 ? z / (O.length - 1) : 0.5));
    }
    const k = /* @__PURE__ */ new Map();
    for (const y of t) y.forEach((w, $) => k.set(w, y.length > 1 ? $ / (y.length - 1) : 0.5));
    l((y) => k.get(y) ?? 0), Im(t, e, n);
    const M = ri(t, n);
    M < d ? (d = M, u = t.map((y) => y.slice()), f = 0) : f++;
  }
  for (let p = 0; p < t.length; p++) t[p] = u[p] ?? [];
}
function Im(t, e, n) {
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
          const d = o(h, e), f = o(u, e), p = o(h, n), m = o(u, n), v = es(d, f) + es(p, m);
          es(f, d) + es(m, p) < v && (c[l] = u, c[l + 1] = h, s.set(h, l + 1), s.set(u, l), i = !0);
        }
    }
    if (!i) break;
  }
}
function ii(t, e, n) {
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
function Cm(t, e, n, s) {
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
function Xa(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(I.portEdge, n.nearStart), Math.max(I.portEdge, n.nearEnd)] : [Math.max(I.portEdge, n.farStart), Math.max(I.portEdge, n.farEnd)] : [I.portEdge, I.portEdge];
}
function Qa(t, e) {
  return Math.max(I.portGap, Math.min(I.portCorridorMax, t + e));
}
function jm(t) {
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
      const [l, h] = Xa(s.node, i), u = Math.max(0, ...a);
      r = Math.max(r, l + h + (c - 1) * Qa(u, u) + (c > 1 ? 0 : 2 * I.portEdge));
    }
    r > s.c + 0.01 && (s.c = Math.ceil(r / 2) * 2, s.anchor = s.c / 2);
  }
}
function Lm(t, e, n, s, o, r, i, a) {
  const c = new Set(t.members), l = [];
  for (let k = t.first; k <= t.last; k++) l.push((e[n(k)] ?? []).filter((M) => c.has(M)));
  for (const k of l) {
    let M = 0;
    k.forEach((y, w) => {
      w > 0 && (M += Jt(k[w - 1], y)), y.offset = M, M += y.c;
    });
  }
  for (let k = 0; k < 30; k++) {
    const M = k % 2 === 0 ? l : l.slice().reverse();
    for (const y of M)
      y.forEach((w, $) => {
        if (w.kind === "title") return;
        const E = [...s.get(w) ?? [], ...o.get(w) ?? []].filter((W) => c.has(W));
        let S = w.offset;
        if (E.length > 0) {
          let W = 0, q = 0;
          for (const he of E) {
            const F = r.get(w)?.get(he) ?? 1;
            W += F * (he.offset + he.anchor), q += F;
          }
          S = W / q - w.anchor;
        }
        const z = y[$ - 1], O = y[$ + 1], N = z ? z.offset + z.c + Jt(z, w) : -1 / 0, ee = O ? O.offset - w.c - Jt(w, O) : 1 / 0;
        w.offset = Math.min(Math.max(S, N), Math.max(N, ee));
      });
  }
  const h = l.find((k) => k.some((M) => M.kind === "title")), u = h?.find((k) => k.kind === "title");
  if (h && u) {
    const k = t.members.filter((w) => w.kind !== "hold" && w.kind !== "title");
    u.offset = k.length > 0 ? Math.min(...k.map((w) => w.offset)) : 0;
    let M = u.offset + u.c, y = u;
    for (const w of h)
      w === u || w.kind === "hold" || (w.offset = Math.max(w.offset, M + Jt(y, w)), M = w.offset + w.c, y = w);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const k of t.members)
    k.kind !== "hold" && (d = Math.min(d, k.offset), f = Math.max(f, k.offset + k.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = I.groupPad + (i ? I.groupHeader : 0);
  let m = f - d;
  const v = i ? I.groupHeader : a;
  let b = 0;
  m < v && (b = (v - m) / 2, m = v);
  for (const k of t.members) k.offset = k.kind === "hold" ? p + b : k.offset - d + p + b;
  t.size = p + m + I.groupPad;
}
function Nm(t, e, n, s, o) {
  const r = [], i = /* @__PURE__ */ new Map();
  for (const b of e.values()) {
    const k = { kind: "block", block: b, top: 0 };
    r.push(k);
    for (const M of b.members) i.set(M, k);
  }
  for (const b of t)
    for (const k of b) {
      if (i.has(k)) continue;
      const M = { kind: "el", el: k, top: 0 };
      r.push(M), i.set(k, M);
    }
  const a = (b) => b.kind === "el" ? b.el.c : b.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const b of r)
    c.set(b, /* @__PURE__ */ new Map()), l.set(b, /* @__PURE__ */ new Map());
  for (const b of t)
    for (let k = 0; k + 1 < b.length; k++) {
      const M = b[k], y = b[k + 1], w = i.get(M), $ = i.get(y);
      if (w === $) continue;
      const E = w.kind === "block" || $.kind === "block" ? I.blockGap : Jt(M, y), S = l.get(w)?.get($) ?? -1 / 0;
      E > S && (l.get(w)?.set($, E), c.get($)?.set(w, E));
    }
  const h = new Map(r.map((b) => [b, c.get(b)?.size ?? 0])), u = r.filter((b) => h.get(b) === 0), d = [];
  for (; u.length > 0; ) {
    const b = u.shift();
    d.push(b);
    for (const k of l.get(b)?.keys() ?? []) {
      const M = (h.get(k) ?? 0) - 1;
      h.set(k, M), M === 0 && u.push(k);
    }
  }
  if (d.length < r.length) {
    const b = new Set(d);
    for (const k of r) b.has(k) || d.push(k);
  }
  for (const b of d) {
    let k = 0;
    for (const [M, y] of c.get(b) ?? []) k = Math.max(k, M.top + a(M) + y);
    b.top = k;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [b, k] of i) f.set(b, k.kind === "block" ? b.offset + b.anchor : b.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const b of r) {
    const k = [], M = b.kind === "el" ? [b.el] : b.block.members;
    for (const y of M)
      for (const w of [...n.get(y) ?? [], ...s.get(y) ?? []]) {
        const $ = i.get(w);
        !$ || $ === b || k.push({ own: f.get(y) ?? 0, other: $, otherRel: f.get(w) ?? 0, w: o.get(y)?.get(w) ?? 1 });
      }
    p.set(b, k);
  }
  const m = /* @__PURE__ */ new Map();
  for (const b of r) m.set(b, { preds: [...c.get(b) ?? []], succs: [...l.get(b) ?? []] });
  const v = d.slice().reverse();
  for (let b = 0; b < 60; b++) {
    const k = b % 2 === 0 ? d : v;
    let M = 0;
    for (const y of k) {
      const w = p.get(y) ?? [];
      if (w.length === 0) continue;
      let $ = 0, E = 0;
      for (const W of w)
        $ += W.w * (W.other.top + W.otherRel - W.own), E += W.w;
      const S = $ / E;
      let z = -1 / 0, O = 1 / 0;
      const N = m.get(y);
      for (const [W, q] of N?.preds ?? []) z = Math.max(z, W.top + a(W) + q);
      for (const [W, q] of N?.succs ?? []) O = Math.min(O, W.top - a(y) - q);
      z > O && (O = z);
      const ee = Math.min(Math.max(S, z), O);
      M = Math.max(M, Math.abs(ee - y.top)), y.top = ee;
    }
    if (M < 0.05 && b > 4) break;
  }
  for (const b of r)
    b.kind === "el" ? b.el.pos = b.top : b.block.top = b.top;
}
function Zm(t, e, n, s, o) {
  const r = (l, h) => {
    const u = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return u ? u.top + u.size + I.blockGap : o(l) + l.c + Jt(l, h);
  }, i = (l, h) => {
    const u = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return u ? u.top - I.blockGap : o(l) - Jt(h, l);
  }, a = (l, h) => {
    const u = e[n(l.layer)] ?? [], d = u.indexOf(l), f = u[d - 1], p = u[d + 1], m = o(l) + h;
    if (f && r(f, l) > m + 0.01 || p && m + l.c > i(p, l) + 0.01) return !1;
    const v = l.group !== null ? s.get(l.group) : void 0;
    if (v) {
      const b = l.offset + h;
      if (b < I.groupPad - 0.01 || b + l.c > v.size - I.groupPad + 0.01) return !1;
      l.offset = b;
    } else l.pos += h;
    return !0;
  }, c = (l) => l.kind === "node" ? o(l) + (l.node?.attach?.centre(l.c) ?? l.c / 2) : o(l) + l.anchor;
  for (let l = 0; l < 3; l++)
    for (const h of t)
      for (let u = 1; u + 1 < h.elements.length; u++) {
        const d = h.elements[u];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = o(d) + d.anchor, p = [c(h.elements[u - 1]) - f, c(h.elements[u + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < I.straightReach).sort((m, v) => Math.abs(m) - Math.abs(v));
        for (const m of p) if (a(d, m)) break;
      }
}
function Dm(t, e) {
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
      c.sort((E, S) => E.other - S.other || E.key.localeCompare(S.key));
      const l = e(r), [h, u] = Xa(r.node, a), d = r.node?.span?.(a, r.c), f = l + (d ? d[0] : h), p = l + (d ? d[1] : r.c - u), m = Math.min(Math.max(f, l + (r.node?.attach?.centre(r.c) ?? r.c / 2)), Math.max(f, p)), v = c.length;
      if (v === 1) {
        const E = c[0];
        n.set(E.key, m);
        continue;
      }
      const b = [];
      for (let E = 0; E + 1 < v; E++) b.push(Math.max(I.portSpread, Qa(c[E].corridor, c[E + 1].corridor)));
      const k = b.reduce((E, S) => E + S, 0), M = k > 0 ? Math.min(1, Math.max(0, p - f) / k) : 0, y = k * M;
      let w = m - y / 2;
      w < f && (w = f), w + y > p && (w = Math.max(f, p - y));
      let $ = w;
      c.forEach((E, S) => {
        n.set(E.key, $), $ += (b[S] ?? 0) * M;
      });
    }
  return n;
}
function ai(t, e) {
  return [t, { m: t.m + (e.m - t.m) / 3, c: t.c + (e.c - t.c) / 3 }, { m: t.m + 2 * (e.m - t.m) / 3, c: t.c + 2 * (e.c - t.c) / 3 }, e];
}
const ts = 0.5523;
function us(t) {
  const e = [];
  if (t.length < 2) return e;
  let n = t[0];
  for (let s = 1; s < t.length; s++) {
    const o = t[s], r = t[s + 1];
    if (!r) {
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && e.push(ai(n, o));
      break;
    }
    const i = t[s - 1], a = Math.hypot(o.m - i.m, o.c - i.c), c = Math.hypot(r.m - o.m, r.c - o.c), l = Math.min(I.corner, a / 2, c / 2), h = { m: (o.m - i.m) / (a || 1), c: (o.c - i.c) / (a || 1) }, u = { m: (r.m - o.m) / (c || 1), c: (r.c - o.c) / (c || 1) }, d = { m: o.m - h.m * l, c: o.c - h.c * l }, f = { m: o.m + u.m * l, c: o.c + u.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(ai(n, d)), l > 0.01 && e.push([d, { m: d.m + h.m * l * ts, c: d.c + h.c * l * ts }, { m: f.m - u.m * l * ts, c: f.c - u.c * l * ts }, f]), n = f;
  }
  return e;
}
function po(t, e) {
  return Math.max(0, t.bands.findIndex(([n, s]) => e >= n && e <= s));
}
function Fm(t) {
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
function mo(t, e, n) {
  const s = t.direction === "right", o = new Set(t.nodes.map((_) => _.id)), i = t.edges.filter((_) => o.has(_.from) && o.has(_.to) && _.from !== _.to).map((_) => {
    const H = e.reversed.has(_.id), te = H ? _.to : _.from, J = H ? _.from : _.to;
    return { edge: _, u: te, v: J, reversed: H, bu: po(n, e.rank.get(te) ?? 0), bv: po(n, e.rank.get(J) ?? 0) };
  }), a = i.filter((_) => _.bu !== _.bv), c = (_) => _.bv === _.bu + 1, l = [];
  n.bands.forEach(([_, H], te) => {
    const J = a.some((L) => L.bv === te) ? 1 : 0, g = { right: s, flip: n.bands.length > 1 && te % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, P = /* @__PURE__ */ new Set();
    for (const L of t.nodes) {
      const D = e.rank.get(L.id) ?? 0;
      D < _ || D > H || (P.add(L.id), g.nodes.push({ node: L, layer: 2 * (D - _ + J) }));
    }
    const C = new Set(t.nodes.filter((L) => P.has(L.id) && L.group !== null).map((L) => L.group));
    g.groups = t.groups.filter((L) => C.has(L.id) || te === 0 && !t.nodes.some((D) => D.group === L.id));
    const j = 2 * (H - _ + J + 1), G = (L) => 2 * ((e.rank.get(L) ?? 0) - _ + J);
    for (const L of i)
      if (L.bu === te && L.bv === te) g.edges.push({ edge: L.edge, from: `n:${L.u}`, to: `n:${L.v}`, labelled: !0 });
      else if (L.bu === te) {
        const D = `x:${L.edge.id}`, se = c(L);
        g.anchors.push({ key: D, layer: se ? G(L.u) + 2 : j, corridor: L.edge.corridor, ...se ? { pin: "last" } : {} }), g.edges.push({ edge: L.edge, from: `n:${L.u}`, to: D, labelled: !0 });
      } else if (L.bv === te) {
        const D = `e:${L.edge.id}`, se = c(L);
        g.anchors.push({ key: D, layer: se ? G(L.v) - 2 : 0, corridor: L.edge.corridor, ...se ? { pin: "first" } : {} }), g.edges.push({ edge: L.edge, from: D, to: `n:${L.v}`, labelled: !1 });
      }
    l.push(Om(g));
  });
  const h = n.bands.length > 1;
  for (let _ = 1; _ < l.length; _ += 2) h && (l[_] = Fm(l[_]));
  const u = (_) => _ % 2 === 0 ? "high" : "low", d = (_) => _ % 2 === 0 ? "low" : "high", f = (_) => u(_.bu) === d(_.bv) && !c(_), p = Math.min(I.gutterLaneMax, Math.max(I.laneGap, ...a.map((_) => I.corridorShare * _.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const _ of a) {
    if (f(_)) continue;
    const H = _.bv - 1;
    m.set(H, [...m.get(H) ?? [], _]);
  }
  const v = Math.max(0, ...l.map((_) => _.extent.m1 - _.extent.m0)), b = [];
  let k = 0;
  l.forEach((_, H) => {
    const te = H % 2 === 1 && h ? v - _.extent.m1 : -_.extent.m0;
    b.push({ dm: te, dc: k - _.extent.c0 });
    const J = m.get(H)?.length ?? 0;
    k += _.extent.c1 - _.extent.c0 + 2 * I.gutterPad + Math.max(0, J - 1) * p;
  });
  const M = (_, H) => ({ m: H.m + (b[_]?.dm ?? 0), c: H.c + (b[_]?.dc ?? 0) }), y = (_, H) => ({ ...H, m: H.m + (b[_]?.dm ?? 0), c: H.c + (b[_]?.dc ?? 0) }), w = (_) => {
    const H = l[_.bu]?.chains.get(_.edge.id);
    return H ? M(_.bu, H.last) : { m: 0, c: 0 };
  }, $ = (_) => {
    const H = l[_.bv]?.chains.get(_.edge.id);
    return H ? M(_.bv, H.first) : { m: 0, c: 0 };
  }, E = /* @__PURE__ */ new Map();
  for (const _ of ["high", "low"]) {
    const H = a.filter((J) => !c(J) && (u(J.bu) === _ || d(J.bv) === _)), te = (J) => f(J) ? Math.abs($(J).c - w(J).c) : 1 / 0;
    H.sort((J, g) => te(J) - te(g) || w(J).c - w(g).c || J.edge.id.localeCompare(g.edge.id)), H.forEach((J, g) => E.set(`${_}|${J.edge.id}`, _ === "high" ? v + I.lanePad + g * I.laneGap : -20 - g * I.laneGap));
  }
  const S = /* @__PURE__ */ new Map();
  for (const [_, H] of m) {
    const te = (C) => c(C) ? Math.abs($(C).m - w(C).m) : 1e9 + w(C).c, J = H.slice().sort((C, j) => te(j) - te(C) || C.edge.id.localeCompare(j.edge.id)), g = l[_], P = (b[_]?.dc ?? 0) + (g?.extent.c1 ?? 0) + I.gutterPad;
    J.forEach((C, j) => S.set(C, P + (J.length - 1 - j) * p));
  }
  const z = (_) => s ? { x: _.m, y: _.c } : { x: _.c, y: _.m }, O = (_) => s ? { x: _.m, y: _.c, width: _.mw, height: _.cw } : { x: _.c, y: _.m, width: _.cw, height: _.mw }, N = /* @__PURE__ */ new Map(), ee = /* @__PURE__ */ new Map(), W = /* @__PURE__ */ new Map(), q = /* @__PURE__ */ new Map();
  l.forEach((_, H) => {
    for (const [te, J] of _.nodes) {
      const g = y(H, J);
      N.set(te, O(g));
      const P = e.rank.get(te) ?? 0, C = q.get(P);
      q.set(P, C ? { m0: Math.min(C.m0, g.m), m1: Math.max(C.m1, g.m + g.mw), c0: Math.min(C.c0, g.c), c1: Math.max(C.c1, g.c + g.cw) } : { m0: g.m, m1: g.m + g.mw, c0: g.c, c1: g.c + g.cw });
    }
    for (const [te, J] of _.groups) {
      const g = O(y(H, J));
      ee.has(te) || ee.set(te, g), W.set(te, [...W.get(te) ?? [], g]);
    }
  });
  const he = (_, H) => H.map((te) => M(_, te)), F = /* @__PURE__ */ new Map();
  for (const _ of i) {
    const H = l[_.bu]?.chains.get(_.edge.id);
    if (!H) continue;
    let te = H.cubics.map((D) => he(_.bu, D)), J = M(_.bu, H.mid);
    const g = H.label ? y(_.bu, H.label) : null, P = H.labelAside ? y(_.bu, H.labelAside) : null;
    if (_.bu !== _.bv) {
      const D = l[_.bv]?.chains.get(_.edge.id);
      if (!D) continue;
      const se = M(_.bu, H.last), re = M(_.bv, D.first), be = E.get(`${u(_.bu)}|${_.edge.id}`) ?? v;
      if (c(_)) {
        const Se = S.get(_) ?? (se.c + re.c) / 2;
        te.push(...us(hs([se, { m: se.m, c: Se }, { m: re.m, c: Se }, re]))), H.label || (J = { m: (se.m + re.m) / 2, c: Se });
      } else if (f(_))
        te.push(...us(hs([se, { m: be, c: se.c }, { m: be, c: re.c }, re]))), H.label || (J = { m: be, c: (se.c + re.c) / 2 });
      else {
        const Se = E.get(`${d(_.bv)}|${_.edge.id}`) ?? 0, Ue = S.get(_) ?? se.c;
        te.push(...us(hs([se, { m: be, c: se.c }, { m: be, c: Ue }, { m: Se, c: Ue }, { m: Se, c: re.c }, re]))), H.label || (J = { m: be, c: (se.c + Ue) / 2 });
      }
      te.push(...D.cubics.map((Se) => he(_.bv, Se)));
    }
    if (_.reversed && (te = te.slice().reverse().map((D) => [D[3], D[2], D[1], D[0]])), te.length === 0) continue;
    const C = te.map((D) => D.map(z)), j = C[C.length - 1];
    let G = { x: j[3].x - j[2].x, y: j[3].y - j[2].y };
    Math.hypot(G.x, G.y) < 0.01 && (G = { x: j[3].x - j[0].x, y: j[3].y - j[0].y });
    const L = Math.hypot(G.x, G.y) || 1;
    F.set(_.edge.id, {
      id: _.edge.id,
      segments: C,
      mid: z(J),
      axis: s ? "horizontal" : "vertical",
      label: g ? O(g) : null,
      labelAside: P ? O(P) : null,
      start: C[0][0],
      end: j[3],
      endDirection: { x: G.x / L, y: G.y / L }
    });
  }
  let K = 1 / 0, Y = 1 / 0, V = -1 / 0, oe = -1 / 0;
  const ae = (_) => {
    K = Math.min(K, _.x), Y = Math.min(Y, _.y), V = Math.max(V, _.x + _.width), oe = Math.max(oe, _.y + _.height);
  };
  for (const _ of N.values()) ae(_);
  for (const _ of W.values()) for (const H of _) ae(H);
  for (const _ of F.values()) {
    _.label && ae(_.label), _.labelAside && ae(_.labelAside);
    for (const H of _.segments) for (const te of H) ae({ x: te.x, y: te.y, width: 0, height: 0 });
  }
  K === 1 / 0 && (K = 0, Y = 0, V = 0, oe = 0);
  const le = I.margin - K, je = I.margin - Y, ne = (_) => ({ x: _.x + le, y: _.y + je, width: _.width, height: _.height }), ue = (_) => ({ x: _.x + le, y: _.y + je });
  for (const [_, H] of N) N.set(_, ne(H));
  for (const [_, H] of ee) ee.set(_, ne(H));
  for (const [_, H] of W) W.set(_, H.map(ne));
  for (const [_, H] of F)
    F.set(_, {
      ...H,
      segments: H.segments.map((te) => te.map(ue)),
      mid: ue(H.mid),
      label: H.label ? ne(H.label) : null,
      labelAside: H.labelAside ? ne(H.labelAside) : null,
      start: ue(H.start),
      end: ue(H.end)
    });
  return {
    layout: { direction: t.direction, width: V - K + 2 * I.margin, height: oe - Y + 2 * I.margin, nodes: N, groups: ee, groupParts: W, edges: F, bands: n.bands.length },
    rankExtent: q
  };
}
function go(t, e, n) {
  const s = ce.height - 2 * ce.pad, o = ce.height * n - 2 * ce.pad;
  return Math.min(ce.maxScale, o / Math.max(1, t), s / Math.max(1, e));
}
function Gm(t, e) {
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
function Wm(t, e, n, s) {
  const o = n.direction === "right", r = n.aspect ?? 1, i = (y, w) => {
    let $ = 1 / 0, E = -1 / 0, S = 1 / 0, z = -1 / 0;
    for (let O = y; O <= w; O++) {
      const N = t.rankExtent.get(O);
      N && ($ = Math.min($, N.m0), E = Math.max(E, N.m1), S = Math.min(S, N.c0), z = Math.max(z, N.c1));
    }
    return $ === 1 / 0 ? { main: 0, cross: 0 } : { main: E - $, cross: z - S };
  }, a = t.layout, c = o ? a.width : a.height, l = o ? a.height : a.width, h = i(0, e.maxRank), u = Math.max(0, c - h.main), d = Math.max(0, l - h.cross), f = (y, w) => o ? go(y, w, r) : go(w, y, r), p = new Set(n.nodes.map((y) => y.id)), m = new Map(n.nodes.map((y) => [y.id, y.group])), v = n.edges.filter((y) => p.has(y.from) && p.has(y.to) && y.from !== y.to), b = f(c, l), k = [], M = (y, w) => {
    if (!w) return !0;
    const $ = I.foldTie;
    return y.zoom > w.zoom * $ ? !0 : w.zoom > y.zoom * $ ? !1 : y.wraps !== w.wraps ? y.wraps < w.wraps : y.inner !== w.inner ? y.inner < w.inner : y.plan.bands.length < w.plan.bands.length;
  };
  for (const y of Gm(e, (w, $) => i(w, $).main)) {
    let w = 0, $ = 0;
    for (const [N, ee] of y.bands) {
      const W = i(N, ee);
      w = Math.max(w, W.main), $ += W.cross + d * I.bandSlack;
    }
    const E = y.bands.length;
    $ += d * (1 - I.bandSlack) + (E - 1) * (2 * I.gutterPad + I.laneGap), w += u + 2 * I.lanePad + 2 * I.laneGap;
    const S = (N) => po(y, e.rank.get(N) ?? 0);
    let z = 0, O = 0;
    for (const N of v) {
      if (S(N.from) === S(N.to)) continue;
      z++;
      const ee = m.get(N.from) ?? null;
      ee !== null && ee === (m.get(N.to) ?? null) && O++;
    }
    k.push({ plan: y, zoom: f(w, $), wraps: z, inner: O });
  }
  return k.sort((y, w) => M(y, w) ? -1 : M(w, y) ? 1 : 0), k.filter((y) => y.zoom > b * I.foldEstimateSlack).slice(0, I.foldTry).map((y) => ({ plan: y.plan, zoom: y.zoom }));
}
function Um(t) {
  const e = [];
  for (const n of t.edges.values()) {
    const s = [];
    n.segments.forEach((o, r) => {
      r === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), e.push(s);
  }
  return e;
}
function Hm(t, e, n, s) {
  const o = (e.x - t.x) * (s.y - n.y) - (e.y - t.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const r = ((n.x - t.x) * (s.y - n.y) - (n.y - t.y) * (s.x - n.x)) / o, i = ((n.x - t.x) * (e.y - t.y) - (n.y - t.y) * (e.x - t.x)) / o;
  return r > 1e-6 && r < 1 - 1e-6 && i > 1e-6 && i < 1 - 1e-6;
}
function Bm(t) {
  const e = Um(t);
  let n = 0, s = 0;
  const o = (t.width + t.height) / 2, r = e.map((l) => {
    let h = 0, u = 1 / 0, d = 1 / 0, f = -1 / 0, p = -1 / 0;
    return l.forEach((m, v) => {
      v > 0 && (h += Math.hypot(m.x - l[v - 1].x, m.y - l[v - 1].y)), u = Math.min(u, m.x), d = Math.min(d, m.y), f = Math.max(f, m.x), p = Math.max(p, m.y);
    }), n += h, h > o && s++, { x0: u, y0: d, x1: f, y1: p };
  });
  let i = 0;
  for (let l = 0; l < e.length; l++)
    for (let h = l + 1; h < e.length; h++) {
      const u = r[l], d = r[h];
      if (u.x1 < d.x0 || d.x1 < u.x0 || u.y1 < d.y0 || d.y1 < u.y0) continue;
      const f = e[l], p = e[h];
      for (let m = 1; m < f.length; m++) {
        const v = f[m - 1], b = f[m], k = Math.min(v.x, b.x), M = Math.max(v.x, b.x), y = Math.min(v.y, b.y), w = Math.max(v.y, b.y);
        for (let $ = 1; $ < p.length; $++) {
          const E = p[$ - 1], S = p[$];
          Math.max(E.x, S.x) < k || Math.min(E.x, S.x) > M || Math.max(E.y, S.y) < y || Math.min(E.y, S.y) > w || Hm(v, b, E, S) && i++;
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
function Vm(t) {
  return t.length + I.scoreLong * t.long + I.scoreCrossing * t.crossings + I.scoreSplit * t.split + I.scoreEmptyFrame * t.emptyFrame;
}
function Jm(t) {
  const e = t.aspect ?? 1.7777777777777777, n = t.readable ?? I.readableDefault, s = (c) => go(c.width, c.height, e), o = t.nodes.length > I.foldTryNodes, r = t.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], i = [], a = (c, l, h) => {
    const u = Bm(c);
    i.push({ layout: c, mode: l, bands: h, zoom: s(c), quality: u, score: Vm(u) });
  };
  for (const c of r) {
    const l = Ya(t, c), h = mo(t, l, { bands: [[0, l.maxRank]] });
    if (a(h.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const u = s(h.layout), d = Wm(h, l, t), f = t.nodes.length <= I.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      u >= n && p.zoom < u / I.textMuchSmaller || a(mo(t, l, p.plan).layout, c, p.plan.bands);
  }
  return i;
}
function qm(t, e) {
  const n = t.filter((s) => s.zoom >= e);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * I.textMuchSmaller), r = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= r * I.scoreTie + I.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return t.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / I.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function Km(t) {
  if (t.aspect === void 0) {
    const s = Ya(t);
    return mo(t, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const e = t.readable ?? I.readableDefault, n = Jm(t);
  return (qm(n, e) ?? n[0]).layout;
}
function Ym(t) {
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
const pe = {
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
}, It = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function ks(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set(), r = s?.[n];
  typeof r == "string" && o.add(r);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function Xm(t, e) {
  const n = ks(t, e, "sublabel");
  return n.length > 0 && n.every(Ja) ? R.sublabelMono : R.sublabel;
}
function ec(t, e, n) {
  return t * R.label.line + (e > 0 ? pe.subGap + e * n.line : 0);
}
function Qm(t, e, n) {
  const o = t.get(e)?.kind ?? "generic", r = Ym(o), i = Xm(t, e), a = ks(t, e, "label"), c = ks(t, e, "sublabel");
  let l = 0, h = 1, u = 0;
  for (const E of a) {
    const S = Ge(E, R.label, pe.maxText, n);
    h = Math.max(h, S.length), l = Math.max(l, Et(S, R.label, n));
  }
  for (const E of c) {
    const S = Ge(E, i, pe.maxText, n);
    u = Math.max(u, S.length), l = Math.max(l, Et(S, i, n));
  }
  l = Math.ceil(l);
  const d = ec(h, u, i), f = r !== "person", p = f ? pe.glyph + pe.glyphGap : 0;
  let m = pe.padX, v = pe.padX, b = pe.padY, k = pe.padY;
  r === "cylinder" ? (b = pe.capRy * 2 + 7, k = 9) : r === "pipe" ? (m = pe.pipeRx * 2 + 6, v = pe.pipeRx + 12) : r === "cloud" ? (m = 22, v = 22, b = 15, k = 15) : r === "page" ? v = pe.padX + 4 : r === "person" && (b = 8 + pe.figure + 6, k = 6, m = 8, v = 8);
  let M = m + p + l + v, y = b + d + k;
  r === "person" ? M = Math.max(M, 76) : M = Math.max(M, pe.minWidth), r !== "person" && (y = Math.max(y, pe.minHeight + (r === "cylinder" ? 8 : 0))), M = Math.ceil(M / 2) * 2, y = Math.ceil(y / 2) * 2;
  const w = p + l, $ = r === "person" ? (M - l) / 2 : m + (M - m - v - w) / 2;
  return {
    id: e,
    shape: r,
    kind: o,
    width: M,
    height: y,
    glyph: f,
    textX: r === "person" ? M / 2 : $ + p,
    textTop: b,
    textBottom: y - k,
    textWidth: l,
    centred: r === "person",
    subStyle: i
  };
}
function eg(t, e, n) {
  const s = ks(t, e, "label"), o = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), r = t.scene.steps.some((l) => {
    const h = l.set?.[e]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (s.length === 0) return null;
  let i = 0, a = 1;
  for (const l of s) {
    const h = Ge(l, R.edgeLabel, It.maxText, n);
    a = Math.max(a, h.length), i = Math.max(i, Et(h, R.edgeLabel, n));
  }
  const c = o ? It.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * R.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: r ? It.statusRoom : 0 };
}
const Re = {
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
}, Ne = {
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
}, on = 11, ci = 3, ns = 6, Hs = { mark: 24, badgeGap: 16, end: 8 }, li = 13, De = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, tc = Math.min(R.label.size, R.edgeLabel.size, R.groupLabel.size, R.packet.size, R.frameTitle.size, R.stubName.size), tg = ce.minText / tc, hi = 1.25, bo = 16 / 9;
function ui(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / bo) / Math.log(hi));
  return bo * hi ** Math.max(-8, Math.min(8, e));
}
const In = R.stubName;
function tr(t, e, n) {
  const s = e === "error" ? De.errorRoom : 0;
  return t === null ? (e === "event" ? De.eventDot : De.dotWidth) + s : Math.ceil(n.width(t, R.packet)) + De.pad + s;
}
function ng(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const s of t.scene.steps)
    for (const o of s.send ?? []) {
      const r = tr(o.label ?? null, o.tone, e);
      for (let i = 0; i + 1 < o.path.length; i++)
        for (const a of t.edgesJoining(o.path[i] ?? "", o.path[i + 1] ?? "")) {
          const c = t.level(t.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, h = (c ? r : De.height) + 2 * De.clear + De.travel;
          n.set(a, { across: Math.max(l.across, De.height / 2 + De.clear), along: Math.max(l.along, r / 2 + De.clear), run: Math.max(l.run, h) });
        }
    }
  return n;
}
function ss(t, e, n) {
  const s = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function sg(t, e) {
  const n = e - 2 * We.side, s = Math.max(2, Math.round(n / We.bumpWidth)), o = n / s;
  if (t < We.side || t > e - We.side) return We.base;
  const r = Math.min(s - 1, Math.floor((t - We.side) / o)), i = We.side + (r + 0.5) * o, a = o * We.bumpRadius, c = We.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function di(t, e) {
  const n = e - We.base, s = n * We.lobe, o = (e + We.base) / 2, r = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), i = t - o;
  return Math.abs(i) >= s ? We.side : Math.max(0, We.side + r - Math.sqrt(s * s - i * i));
}
function og(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (s, o) => ss(s - o / 2, o / 2, pe.capRy), far: (s, o) => ss(s - o / 2, o / 2, pe.capRy), centre: (s) => s / 2 };
    case "pipe":
      return e ? { near: (s, o) => ss(s - o / 2, o / 2, pe.pipeRx), far: (s, o) => ss(s - o / 2, o / 2, pe.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => Ne.headCy - Ne.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < Ne.shoulderTop ? n / 2 - Ne.headR - 1 : o <= Ne.shoulderBottom ? n / 2 - Ne.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Ne.shoulderTop + Ne.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (s, o) => Math.max(0, di(s, o) - 1), far: (s, o) => Math.max(0, di(s, o) - 1), centre: (s) => (s + We.base) / 2 } : { near: (s) => Math.max(0, sg(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function rg(t, e) {
  const n = t.width;
  return e ? () => [Ne.figureTop + Ne.portInset, Ne.shoulderBottom - Ne.portInset] : (s, o) => s === "near" ? [o / 2 - Ne.shoulderHalf + Ne.portInset, o / 2 + Ne.shoulderHalf - Ne.portInset] : [Math.max(0, (n - t.textWidth) / 2), Math.min(n, (n + t.textWidth) / 2)];
}
function nc(t, e, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const r of t.scene.steps) {
    const i = r.set?.[e]?.badge;
    typeof i == "string" && o.add(i);
  }
  for (const r of o) s = Math.max(s, Ht(r, n));
  return s;
}
function ig(t, e, n, s) {
  const o = nc(t, e.id, s), r = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: on, nearEnd: on, farStart: o > 0 ? li : ns, farEnd: r ? on : ns } : { nearStart: on + ci, nearEnd: o > 0 ? Math.max(li, o - Rn.overhang + ci) : ns, farStart: on, farEnd: r ? on : ns };
}
function ag(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let r = 0, i = s?.change !== null && s?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && o.add(l.label), typeof l?.badge == "string" && (r = Math.max(r, Ht(l.badge, n))), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of o) a = Math.max(a, n.width(c, R.groupLabel));
  return Math.ceil(a + (i ? Hs.mark : 0) + (r > 0 ? r + Hs.badgeGap : 0) + Hs.end);
}
function sc(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function cg(t, e, n, s) {
  let o = 0;
  for (const r of sc(t, e)) o = Math.max(o, n.width(r, s));
  return Math.ceil(o);
}
const $s = " › ";
function lg(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function hg(t, e, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  for (const a of t.objects.values())
    if (a.type === "node" && s.set(a.id, Qm(t, a.id, e)), a.type === "edge") {
      const c = eg(t, a.id, e);
      c && o.set(a.id, c);
    }
  const r = ng(t, e), i = /* @__PURE__ */ new Map();
  for (const [a, c] of t.levels) {
    const l = c.direction === "right", h = {
      direction: c.direction,
      aspect: n,
      readable: tg,
      nodes: c.nodes.map((u) => {
        const d = s.get(u), f = t.get(u)?.group ?? null, p = { id: u, width: d?.width ?? pe.minWidth, height: d?.height ?? pe.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!d) return p;
        const m = og(d, l), v = d.shape === "person" ? rg(d, l) : void 0;
        return { ...p, reserve: ig(t, d, l, e), ...m ? { attach: m } : {}, ...v ? { span: v } : {} };
      }),
      edges: c.edges.map((u) => t.get(u)).filter((u) => u !== void 0 && u.ends !== null).map((u) => {
        const d = o.get(u.id), f = r.get(u.id);
        return {
          id: u.id,
          from: u.ends?.[0] ?? "",
          to: u.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: It.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? l ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: c.groups.map((u) => ({ id: u, labelWidth: ag(t, u, e) }))
    };
    i.set(a, h);
  }
  return { nodes: s, edgeLabels: o, inputs: i };
}
function oc(t, e, n) {
  const { nodes: s, edgeLabels: o, inputs: r } = hg(t, e, n), i = /* @__PURE__ */ new Map();
  for (const [m, v] of r) i.set(m, Km(v));
  const a = i.get(Vt(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (m, v, b, k, M) => {
    c.set(m, { key: m, owner: v, layout: b, x: k, y: M });
    for (const [y, w] of b.nodes) l.set(y, { x: w.x + k, y: w.y + M, width: w.width, height: w.height });
    for (const [y, w] of b.groupParts) {
      const $ = w.map((E) => ({ x: E.x + k, y: E.y + M, width: E.width, height: E.height }));
      d.set(y, $), l.set(y, dt($));
    }
  };
  f(Vt(null), null, a, 0, 0);
  const p = (m) => {
    const v = c.get(Vt(m)), b = t.level(m);
    if (!(!v || !b))
      for (const k of b.nodes) {
        const M = i.get(Vt(k)), y = v.layout.nodes.get(k), w = s.get(k);
        if (!M || !y || !w) continue;
        const $ = { x: y.x + v.x, y: y.y + v.y, width: y.width, height: y.height }, S = t.ancestors(k).map((ne) => t.get(ne)?.label ?? ne).join($s), z = Math.max(1, ...sc(t, k).map((ne) => Ge(ne, R.label, w.textWidth, e).length)), O = Re.title + (z - 1) * R.frameTitle.line, N = R.frameTitle.size / R.label.size, ee = (S ? e.width(S + $s, R.frameTitle) : 0) + w.textWidth * N, W = Re.padX + Re.statusGap + Re.textGap + ee + Re.markGap + Re.markRoom + nc(t, k, e) + Re.badgeInset + Re.endRoom, q = [];
        for (const ne of b.edges) {
          const ue = t.get(ne), _ = v.layout.edges.get(ne);
          if (!ue?.ends || !_ || ue.ends[0] !== k && ue.ends[1] !== k) continue;
          const H = ue.ends[1] === k, te = H ? ue.ends[0] : ue.ends[1], J = H ? _.end : _.start, g = v.layout.nodes.get(te), P = lg(J, y), C = P === "left" || P === "right" ? (g ? g.y + g.height / 2 : J.y) * 1e3 + J.y : (g ? g.x + g.width / 2 : J.x) * 1e3 + J.x;
          q.push({ edge: ne, other: te, side: P, incoming: H, order: C, label: o.get(ne), nameWidth: cg(t, te, e, In) });
        }
        const he = /* @__PURE__ */ new Map();
        for (const ne of q) he.set(ne.side, [...he.get(ne.side) ?? [], ne]);
        for (const ne of he.values()) ne.sort((ue, _) => ue.order - _.order || ue.edge.localeCompare(_.edge));
        const F = (ne, ue) => ue === "left" || ue === "right" ? Math.max(vt.pitchSide, (ne.label?.height ?? 0) + It.labelGap + In.line + vt.pitchPad) : Math.max(ne.nameWidth, 2 * ((ne.label?.width ?? 0) + It.labelGap)) + vt.pitchEnd, K = (ne) => (he.get(ne) ?? []).reduce((ue, _) => ue + F(_, ne), 0) + 2 * vt.margin, Y = Math.max(M.width, W, Re.minWidth, K("top"), K("bottom")), V = O + Math.max(M.height, K("left"), K("right")), oe = { x: $.x + $.width / 2 - Y / 2, y: $.y + $.height / 2 - V / 2, width: Y, height: V }, ae = oe.x + (Y - M.width) / 2, le = oe.y + O + (V - O - M.height) / 2, je = [oe];
        for (const [ne, ue] of he) {
          const _ = ne === "left" || ne === "right", H = ue.reduce((J, g) => J + F(g, ne), 0);
          let te = _ ? oe.y + O + (V - O) / 2 - H / 2 : oe.x + Y / 2 - H / 2;
          for (const J of ue) {
            const g = F(J, ne), P = te + g / 2;
            te += g;
            const C = J.label?.width ?? 0, j = J.label?.height ?? 0, G = Math.max(vt.length, _ ? C + vt.labelRoom : j + vt.labelRoom), L = ne === "right" || ne === "bottom" ? 1 : -1, D = _ ? { x: ne === "right" ? oe.x + Y : oe.x, y: P } : { x: P, y: ne === "bottom" ? oe.y + V : oe.y }, se = _ ? { x: D.x + L * G, y: P } : { x: P, y: D.y + L * G }, re = J.incoming ? se : D, be = J.incoming ? D : se, Se = { x: (re.x + be.x) / 2, y: (re.y + be.y) / 2 }, Ue = be.x - re.x, bt = be.y - re.y, Pe = Math.hypot(Ue, bt) || 1;
            let de = null, Le = null;
            J.label && (_ ? (de = { x: Se.x - C / 2, y: Se.y - It.labelGap - j, width: C, height: j }, Le = { ...de, y: de.y - J.label.statusRoom }) : (de = { x: Se.x + It.labelGap, y: Se.y - j / 2, width: C, height: j }, Le = { ...de, x: de.x + J.label.statusRoom }));
            const Bt = {
              segments: [[re, { x: re.x + Ue / 3, y: re.y + bt / 3 }, { x: re.x + 2 * Ue / 3, y: re.y + 2 * bt / 3 }, be]],
              mid: Se,
              axis: _ ? "horizontal" : "vertical",
              label: de,
              labelAside: Le,
              start: re,
              end: be,
              endDirection: { x: Ue / Pe, y: bt / Pe }
            }, Ot = In.line;
            let yt, Ke;
            if (_) {
              const nn = se.x + L * vt.nameGap;
              yt = { x: nn, y: P - Ot / 2, anchor: ne === "right" ? "start" : "end" }, Ke = { x: ne === "right" ? nn : nn - J.nameWidth, y: P - Ot / 2, width: J.nameWidth, height: Ot };
            } else {
              const nn = ne === "bottom" ? se.y + vt.nameGap : se.y - vt.nameGap - Ot;
              yt = { x: P, y: nn, anchor: "middle" }, Ke = { x: P - J.nameWidth / 2, y: nn, width: J.nameWidth, height: Ot };
            }
            const vn = dt([
              { x: Math.min(re.x, be.x), y: Math.min(re.y, be.y), width: Math.abs(Ue), height: Math.abs(bt) },
              Ke,
              ...Le ? [Le] : [],
              ...de ? [de] : []
            ]);
            je.push(vn);
            const Ec = { edge: J.edge, owner: k, other: J.other, side: ne, route: Bt, name: yt, nameRect: Ke, bounds: vn };
            let Hn = u.get(J.edge);
            Hn || (Hn = /* @__PURE__ */ new Map(), u.set(J.edge, Hn)), Hn.set(k, Ec);
          }
        }
        h.set(k, { id: k, rect: oe, title: O, prefix: S, bounds: dt(je) }), f(Vt(k), k, M, ae, le), p(k);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: s, edgeLabels: o, rects: l, frames: h, parts: d, stubs: u, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const lt = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, rc = 9, fi = 12, ic = 9, pi = { probe: 6 }, Ct = { node: 6, label: 3, glyph: ic }, mi = { node: 10, edge: 6 };
function ug(t, e, n) {
  const s = { x: 0, y: 0, width: e, height: n };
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
        open: { x: e - 2, y: n - o - 1 },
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
        open: { x: e - o * 0.4, y: n - 3 },
        ring: s
      };
    }
    case "person": {
      const o = Ne, r = e / 2, i = `M${x(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${x(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${x(r + o.headR)} ${o.headCy}Z`, a = x(r - o.shoulderHalf), c = x(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${x(r - o.curveCtrlX)} ${o.shoulderTop} ${x(r)} ${o.shoulderTop}C${x(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = pe.fold;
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
      return { body: $t(0, 0, e, n, rc), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: s };
  }
}
function dg(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${x(s)} ${x(o)}) scale(${x(r)} ${x(i)}) translate(${x(-s)} ${x(-o)})` };
}
class fg {
  constructor(e, n, s, o, r, i, a, c) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.frame = a, this.paths = ug(r, o.width, o.height), this.dx = (o.width - r.width) / 2, this.dy = r.shape === "person" ? 0 : (o.height - r.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = T(e, "g", { class: `rv-node rv-kind-${r.kind}`, "data-id": s, transform: Xe(o.x, o.y) }, n);
    const l = T(e, "g", {}, this.root);
    this.rings = new Gn(e, l), this.fill = T(e, "path", { class: "rv-body", d: this.paths.body }, this.root), a && (this.openFill = T(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = T(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = T(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let u = 0; u < 2; u++)
      this.outlines.push({
        closed: T(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? T(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = T(e, "line", { class: "rv-frame-rule" }, this.root)), r.glyph && (this.kind = Ka(e, r.kind), this.root.appendChild(this.kind)), this.labelGroup = T(e, "g", {}, this.root), this.labels = [0, 1].map(() => new it(e, this.labelGroup, "rv-label", R.label, i.measure)), a && (this.prefix = new it(e, this.root, "rv-frame-prefix", R.frameTitle, i.measure)), this.subGroup = T(e, "g", {}, this.root);
    const h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new it(e, this.subGroup, h, r.subStyle, i.measure)), a && (this.open = xm(e), this.root.appendChild(this.open), U(this.open, "transform", Xe(this.paths.open.x, this.paths.open.y))), this.mark = new ft(e, this.root, Zt, (u, d) => ({ element: Qt(u, d), dots: [] })), a && (this.openMark = new ft(e, this.root, Zt, (u, d) => ({ element: Qt(u, d), dots: [] }))), this.status = new ft(e, this.root, Wt, (u, d) => d === "idle" ? null : Is(u, d)), this.badge = new Wn(e, this.root, i);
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
    return o === void 0 && (o = Ge(e, n ? this.box.subStyle : R.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(e, n) {
    const s = ec(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Be(0, n.x, e), y: Be(0, n.y, e), width: Be(this.rect.width, n.width, e), height: Be(this.rect.height, n.height, e) };
  }
  draw(e, n, s, o) {
    const r = e.visible * Dt(e);
    if (X(this.root, r), r <= 0) return;
    const i = this.local ? Ze(n) : 0, a = this.box, c = Je(e.status, "off"), l = Je(e.status, "error"), h = Je(e.mark, "removed"), u = this.morphRect(i), d = $t(u.x, u.y, u.width, u.height, Be(rc, Re.radius, i));
    if (this.openFill) {
      U(this.openFill, "d", d);
      for (const V of this.outlines) V.open && U(V.open, "d", d);
    }
    const f = i > 0 ? 1 : 0;
    X(this.fill, (1 - c) * (1 - f)), this.openFill && X(this.openFill, f), U(this.hatch, "d", i > 0.5 ? d : this.paths.body), X(this.hatch, l), this.detail && X(this.detail, 1 - i), Qe(e.mark).forEach(([V, oe], ae) => {
      const le = this.outlines[ae];
      if (le) {
        if (le.mark !== V) {
          le.mark = V;
          const je = `rv-outline${V ? ` rv-m-${V}` : ""}`;
          U(le.closed, "class", je), le.open && U(le.open, "class", je);
        }
        X(le.closed, oe * (le.open ? 1 - f : 1)), le.open && X(le.open, oe * f);
      }
    });
    const p = a.centred ? "middle" : "start";
    Qe(e.label).forEach(([V, oe], ae) => {
      const le = this.labels[ae];
      le && (le.set(V, { x: 0, y: 0, anchor: p, width: a.textWidth, line: R.label.line }), le.opacity(oe), le.strike(h), le.fill(c > 0 ? `color-mix(in srgb, var(--rv-text-3) ${x(c * 100)}%, var(--rv-text))` : null));
    });
    const m = this.textTop(e.label.to, e.sublabel.to), v = a.textX + this.dx;
    let b = v, k = m, M = 1;
    const y = R.frameTitle.size / R.label.size, w = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * y, $ = this.local, E = $ ? $.y + Re.title / 2 : 0, S = $ ? $.x + Re.padX + Re.statusGap + Re.textGap : 0, z = o ? `${o}${$s}` : "", O = z ? this.env.measure.width(z, R.frameTitle) : 0;
    if ($ && this.frame) {
      const V = Math.max(1, this.lines(e.label.to, !1)), oe = S + O + (a.centred ? w / 2 : 0), ae = $.y + (this.frame.title - V * R.label.line * y) / 2;
      b = Be(v, oe, i), k = Be(m, ae, i), M = Be(1, y, i);
    }
    U(this.labelGroup, "transform", Xe(b, k, M)), this.kind && (U(this.kind, "transform", Xe(v - pe.glyph - pe.glyphGap, m + R.label.line / 2 - pe.glyph / 2)), X(this.kind, 1 - i));
    const N = m + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * R.label.line + pe.subGap);
    Qe(e.sublabel).forEach(([V, oe], ae) => {
      const le = this.subs[ae];
      le && (le.set(V, { x: v, y: N, anchor: p, width: a.textWidth, line: a.subStyle.line }), le.opacity(oe * (1 - i)));
    });
    const ee = Ze(2 * i - 1);
    if (this.prefix && $ && (this.prefix.set(z || null, { x: u.x + (S - $.x), y: u.y + (Re.title - R.frameTitle.line) / 2, anchor: "start", width: 1e5, line: R.frameTitle.line }), this.prefix.opacity(ee)), this.rule && this.frame) {
      const V = u.y + this.frame.title;
      U(this.rule, "x1", u.x), U(this.rule, "x2", u.x + u.width), U(this.rule, "y1", V), U(this.rule, "y2", V), X(this.rule, ee);
    }
    const W = this.paths;
    this.open && X(this.open, 1 - i);
    const q = $ ? { x: $.x + Re.padX + ic - 1, y: E } : W.status;
    this.status.draw(e.status, { x: Be(W.status.x, q.x, i), y: Be(W.status.y, q.y, i), scale: 1 }, s);
    const he = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * M, F = a.centred ? b + he / 2 : b + he, K = Ze(2 * i - 1);
    i > 0 && this.openMark ? (this.mark.draw(e.mark, { x: W.mark.x, y: W.mark.y, scale: 1 }, 0), X(this.mark.group, Ze(1 - 2 * i)), this.openMark.draw(e.mark, { x: F + Re.markGap, y: k + R.label.line * M / 2, scale: 1 }, 0), X(this.openMark.group, K)) : (this.mark.draw(e.mark, { x: W.mark.x, y: W.mark.y, scale: 1 }, 0), X(this.mark.group, 1), this.openMark && X(this.openMark.group, 0));
    const Y = $ ? { x: $.x + $.width - Re.badgeInset, y: E } : W.badge;
    this.badge.draw(e.badge, { x: Be(W.badge.x, Y.x, i), y: Be(W.badge.y, Y.y, i), scale: 1, align: i > 0.5 ? "end" : W.badgeAlign }), this.rings.draw(e.pulses, (V) => i > 0 ? { d: $t(u.x - V, u.y - V, u.width + 2 * V, u.height + 2 * V, Re.radius + V) } : dg(W, V));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = Ht(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - Ct.glyph, y: this.rect.y + n.y - Ct.glyph, width: 2 * Ct.glyph, height: 2 * Ct.glyph });
    return e;
  }
}
class pg {
  constructor(e, n, s, o, r) {
    this.id = s, this.rects = o, this.root = T(e, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((i) => {
      const a = new Gn(e, T(e, "g", {}, this.root)), c = { x: i.x, y: i.y, width: i.width, height: i.height, rx: fi };
      T(e, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: T(e, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new it(e, this.root, "rv-group-label", R.groupLabel, r.measure));
      return { rect: i, outlines: l, labels: h, rings: a };
    }), this.mark = new ft(e, this.root, Zt, (i, a) => ({ element: Qt(i, a), dots: [] })), this.badge = new Wn(e, this.root, r);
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
    const n = e.visible * Dt(e);
    if (X(this.root, n), n <= 0) return;
    const s = Je(e.mark, "removed");
    for (const i of this.parts) {
      Qe(e.mark).forEach(([c, l], h) => {
        const u = i.outlines[h];
        u && (u.mark !== c && (u.mark = c, U(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), X(u.el, l));
      }), Qe(e.label).forEach(([c, l], h) => {
        const u = i.labels[h];
        u && (u.set(c, { x: i.rect.x + lt.padX, y: i.rect.y + lt.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * lt.padX), line: R.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(e.pulses, (c) => ({ d: $t(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, fi + c) }));
    }
    const o = this.rect, r = o.y + lt.top + R.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + lt.padX + this.titleWidth + lt.markGap, y: r, scale: lt.markScale }, 0), this.badge.draw(e.badge, { x: o.x + o.width - lt.badgeInset, y: r, scale: 1, align: "end" });
  }
}
class mg {
  constructor(e, n, s, o, r, i) {
    this.stub = s, this.line = new er(e, n, s.edge, s.route, o, r, i, "rv-edge rv-stub"), this.name = new it(e, this.line.extra, "rv-stub-name", In, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, s) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: In.line });
  }
}
class gg {
  constructor(e, n, s) {
    this.env = s, this.root = T(e, "g", { class: "rv-packet" }, n), this.halo = T(e, "path", { class: "rv-packet-halo" }, this.root), this.shape = T(e, "path", { class: "rv-packet-shape" }, this.root), this.cross = T(e, "path", { class: "rv-packet-cross" }, this.root), this.text = T(e, "text", { "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, this.root);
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
    const s = e === "error" ? De.errorRoom : 0, o = De.height, r = tr(n, e, this.env.measure);
    this.width = r;
    const i = r / 2, a = De.dotWidth / 2;
    let c;
    if (e === "event") {
      const l = n === null ? i : 7;
      c = n === null ? `M0 ${-i}L${i} 0 0 ${i}${-i} 0Z` : `M${-i} 0L${-i + l} ${-o / 2}H${i - l}L${i} 0L${i - l} ${o / 2}H${-i + l}Z`;
    } else {
      const l = n === null ? Math.min(i, a) : o / 2;
      c = $t(-i, -(n === null ? a : o / 2), r, n === null ? 2 * a : o, l);
    }
    if (U(this.shape, "d", c), U(this.halo, "d", c), U(this.text, "x", s / 2), this.text.textContent = n ?? "", e === "error") {
      const l = -i + 9;
      U(this.cross, "d", `M${x(l - 2.6)} -2.6L${x(l + 2.6)} 2.6M${x(l + 2.6)} -2.6L${x(l - 2.6)} 2.6`), X(this.cross, 1);
    } else X(this.cross, 0);
  }
}
class bg {
  constructor(e, n, s) {
    this.owner = s, this.root = T(e, "g", { class: "rv-level" }, n), this.groups = T(e, "g", {}, this.root), this.edges = T(e, "g", {}, this.root), this.nodes = T(e, "g", {}, this.root), this.frames = T(e, "g", {}, this.root), this.stubs = T(e, "g", {}, this.root), this.packets = T(e, "g", {}, this.root);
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
class yg {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = ui(n.aspect), this.layout = oc(e.model, n.measure, this.aspect), this.element = T(s, "g", { class: "rv-scene rv-flow" });
    const o = T(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = T(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), T(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = T(s, "g", { class: "rv-world" }, this.element), this.content = T(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${r})`);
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
    const o = this.env.document, r = new bg(o, this.content, e);
    this.levels.set(e, r);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of s.groups) {
      const l = this.layout.rects.get(c), h = this.layout.parts.get(c) ?? (l ? [l] : []);
      h.length > 0 && this.groups.set(c, new pg(o, r.groups, c, h, this.env));
    }
    for (const c of s.edges) {
      const l = i?.layout.edges.get(c), h = this.model.get(c);
      if (!l || !h || !i) continue;
      const u = h.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new er(o, r.edges, c, zm(l, i.x, i.y), u, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, v] of f) p.set(m, new mg(o, r.stubs, v, u, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of s.nodes) {
      const l = this.layout.rects.get(c), h = this.layout.nodes.get(c);
      if (!l || !h) continue;
      const u = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new fg(o, u ? r.frames : r.nodes, c, l, h, this.env, u, n)), u && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return ui(e) === this.aspect;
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
    const o = St(n.lasting);
    if (s.type === "node") {
      if (e === o) return this.frameBounds(e);
      const a = this.layout.rects.get(e);
      return a ? Ce(a, mi.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(e);
    if (o !== null && An(this.model, e, n.lasting)) return this.stubs.get(e)?.get(o)?.stub.bounds;
    const r = this.edges.get(e);
    if (!r) return;
    const i = r.labelRect(n.objects.get(e)?.status);
    return Ce(dt([...r.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), mi.edge);
  }
  bounds(e, n) {
    const s = this.state(n.step);
    if (e.kind === "all") {
      const i = St(s.lasting);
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
    const o = this.state(n.step), r = St(o.lasting);
    if (s.type === "edge") {
      if (r !== null && An(this.model, e, o.lasting)) {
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
    const s = this.state(e), o = St(s.lasting), r = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c);
      if (c === o && l.frame) {
        r.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      r.push(Ce(l.rect, Ct.node));
      const u = l.badgeRect(h?.badge ?? null);
      u && r.push(Ce(u, 2)), r.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      s.drawn.has(c) && r.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c)?.status;
      if (o !== null && An(this.model, c, s.lasting)) {
        const d = this.stubs.get(c)?.get(o);
        if (!d) continue;
        const f = d.line.labelRect(h);
        f && r.push(Ce(f, Ct.label)), r.push(Ce(d.stub.nameRect, Ct.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const u = l.labelRect(h);
      u && r.push(Ce(u, Ct.label)), i.push(l.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of s.moment.packets) {
      const l = tr(c.label, c.tone, this.env.measure), h = this.trackFor(e, `packet:${String(c.index)}`, c.hops, l);
      if (h)
        for (const u of h.hops) {
          const d = Math.max(8, l / 2);
          for (let f = u.lo; f <= u.hi + 0.01; f += d) {
            const p = u.line.at(u.line.length > 0 ? f / u.line.length : 0).point;
            r.push({ x: p.x - l / 2, y: p.y - De.height / 2, width: l, height: De.height });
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
    const c = De.height;
    for (const h of s) {
      const u = h.edge === null ? void 0 : this.edges.get(h.edge);
      if (!u)
        return this.tracks.set(r, null), null;
      const d = h.forward ? u.geometry.samples : [...u.geometry.samples].reverse(), f = new Qo(d), p = f.length, m = (M, y) => {
        const w = f.at(M / Math.max(1, p)).point, $ = f.at(y / Math.max(1, p)).point, E = Math.hypot($.x - w.x, $.y - w.y) || 1;
        return { x: ($.x - w.x) / E, y: ($.y - w.y) / E };
      }, v = (M) => Math.abs(M.x) * (o / 2) + Math.abs(M.y) * (c / 2) + De.clear;
      let b = v(m(0, Math.min(p, pi.probe))), k = p - v(m(p, Math.max(0, p - pi.probe)));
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
    return this.model.ancestors(e).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join($s);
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
      i || (i = new gg(this.env.document, r.packets, this.env), r.packetViews.set(o.key, i)), i.setup(o.tone, o.label);
      const a = this.trackFor(e.step, o.key, o.hops, i.width), c = a ? this.placePacket(a, o) : null;
      c && (U(i.root, "transform", Xe(c.point.x, c.point.y)), X(i.root, c.opacity), s.add(i));
    }
    for (const o of this.levels.values()) for (const r of o.packetViews.values()) s.has(r) || X(r.root, 0);
  }
  destroy() {
    this.element.remove();
  }
}
class vg {
  constructor(e) {
    this.scene = e, this.model = new Xo(e), this.machine = new yn(this.model.index, e.steps, Ua(this.model));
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
    return e < 0 ? Qr(this.model, this.machine, -1, 0, o, !1) : mm(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Qr(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new yg(this, e);
  }
}
const Ee = {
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
function ac(t) {
  return Math.max(Ee.titleMin, Math.min(Ee.titleMax, t * Ee.titleShare - Ee.titleX));
}
function wg(t, e, n) {
  return Ge(t, R.title, ac(e), n).length * R.title.line;
}
function Cs(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, wg(o, e, n));
  return s > 0 ? Math.max(0, Ee.titleY + s + Ee.titleGap - ce.pad / 2) : 0;
}
const $n = /* @__PURE__ */ new Map(), xg = 64;
function kg(t) {
  const e = JSON.stringify(t), n = $n.get(e);
  if (n) return n;
  const s = $g(t);
  if ($n.size >= xg) {
    const o = $n.keys().next().value;
    o !== void 0 && $n.delete(o);
  }
  return $n.set(e, s), s;
}
function gi(t, e, n) {
  const s = ce.minText / tc;
  return {
    width: (t * s + 2 * ce.pad) / ce.width * Ye.width,
    height: (e * s + 2 * ce.pad + n) / ce.height * Ye.height
  };
}
function $g(t) {
  const e = new Xo(t), n = oc(e, en, bo), s = Cs(t.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), ce.width, en), o = (d) => Math.max(d.width / Ye.width, d.height / Ye.height);
  let r = gi(n.top.width, n.top.height, s), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of t.steps) if (typeof d.open == "string") for (const f of [...e.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = gi(f.bounds.width, f.bounds.height, s);
    o(p) > o(r) && (r = p, i = `the inside of "${d}"`);
  }
  const c = [...e.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${ke(c)})` : "", u = [...e.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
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
function Mg(t) {
  return Zn({ ...t, id: t.id ?? Ip(t.from, t.to), style: t.style ?? "sync" });
}
function _g(t) {
  return Zn({ ...t });
}
function Sg(t) {
  const { inside: e, ...n } = t, s = Zn({ ...n });
  return e && (s.inside = cc(e)), s;
}
function cc(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(Sg),
    edges: (t.edges ?? []).map(Mg),
    groups: (t.groups ?? []).map(_g)
  };
}
function zg(t) {
  const { send: e, ...n } = t, s = Zn({ ...n });
  return e && (s.send = e.map((o) => Zn({ ...o, tone: o.tone ?? "request" }))), s;
}
function Eg(t) {
  const e = cc(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(zg)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const lc = [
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
], Og = ["sync", "async", "data"], hc = ["right", "down"], Tg = ["request", "response", "event", "data", "error"], uc = qe({
  id: mt.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: nt,
  to: nt,
  label: Ut.optional(),
  style: gt(Og).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: Fn().optional(),
  ...tn
}), dc = qe({
  id: mt,
  label: Ut,
  hidden: Fn().optional(),
  ...tn
}), fc = qe({
  id: mt,
  kind: gt(lc),
  label: Ut,
  sublabel: Uo.optional(),
  group: mt.optional().describe("Id of a group on the same level"),
  hidden: Fn().optional(),
  get inside() {
    return Pg.optional();
  },
  ...tn
}), Pg = qe({
  direction: gt(hc).optional(),
  get nodes() {
    return xe(fc).min(1).max(B.nodesPerLevel.hard);
  },
  edges: xe(uc).max(B.edgesPerLevel.hard).optional(),
  groups: xe(dc).max(B.groupsPerLevel.hard).optional()
}), Ag = qe({
  path: xe(nt).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: et().min(1).max(B.packetLabel.hard).optional(),
  tone: gt(Tg).optional(),
  with: gn("previous").optional().describe("Start together with the packet before it")
}), Rg = {
  direction: gt(hc).optional(),
  nodes: xe(fc).min(1).max(B.nodesPerLevel.hard),
  edges: xe(uc).max(B.edgesPerLevel.hard).optional(),
  groups: xe(dc).max(B.groupsPerLevel.hard).optional()
}, Ig = {
  send: xe(Ag).max(B.packetsPerStep.hard).optional(),
  open: et().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, Cg = Bo("flow", Rg, Ig), jg = 3, Lg = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${jg * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${R.packet.size}px; font-weight: ${R.packet.weight}; }
`, Ng = Vo({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: Cg,
  css: Lg,
  normalise: Eg,
  check: (t, e, n) => {
    pm(t, e, n);
  },
  size: (t) => kg(t),
  engine: (t) => new vg(t)
}), ye = {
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
  widen: 4
}, Zg = {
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
}, Dg = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function Fg(t) {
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
const yo = {
  normal: { minWidth: ye.minWidth, maxText: ye.maxText },
  compact: { minWidth: 80, maxText: 96 }
};
function Gg(t, e, n, s = yo.normal) {
  const o = Fg(t);
  let r = 0, i = 1;
  for (const b of e) {
    let k = Ge(b, R.label, s.maxText, n);
    for (let M = 1; k.length > ye.maxLines && M <= ye.widen; M++) k = Ge(b, R.label, s.maxText * (1 + M / ye.widen), n);
    i = Math.max(i, k.length), r = Math.max(r, Et(k, R.label, n));
  }
  r = Math.ceil(r);
  const a = i * R.label.line, c = o !== "person", l = c ? ye.glyph + ye.glyphGap : 0;
  let h = ye.padX, u = ye.padX, d = ye.padY, f = ye.padY;
  o === "cylinder" ? (d = ye.capRy * 2 + 7, f = 9) : o === "pipe" ? (h = ye.pipeRx * 2 + 6, u = ye.pipeRx + 12) : o === "cloud" ? (h = 22, u = 22, d = 15, f = 15) : o === "page" ? u = ye.padX + 4 : o === "person" && (d = 8 + ye.figure + 6, f = 6, h = 8, u = 8);
  let p = h + l + r + u, m = d + a + f;
  o === "person" ? p = Math.max(p, ye.personWidth) : p = Math.max(p, s.minWidth), o !== "person" && (m = Math.max(m, ye.minHeight + (o === "cylinder" ? 8 : 0))), p = Math.ceil(p / 2) * 2, m = Math.ceil(m / 2) * 2;
  const v = o === "person" ? (p - r) / 2 : h + (p - h - u - l - r) / 2;
  return {
    shape: o,
    kind: t,
    width: p,
    height: m,
    glyph: c,
    textX: o === "person" ? p / 2 : v + l,
    textTop: d,
    textBottom: m - f,
    textWidth: r,
    centred: o === "person"
  };
}
function Wg(t) {
  const e = t.width, n = t.height, s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const o = ye.capRy;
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
      const o = ye.pipeRx;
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
      const o = Zg, r = e / 2, i = `M${x(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${x(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${x(r + o.headR)} ${o.headCy}Z`, a = x(r - o.shoulderHalf), c = x(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${x(r - o.curveCtrlX)} ${o.shoulderTop} ${x(r)} ${o.shoulderTop}C${x(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = Dg, r = (n - o.base) * o.lobe, i = e - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), c = i / a;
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
        ring: s
      };
    }
    case "page": {
      const o = ye.fold;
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
      return { body: $t(0, 0, e, n, ye.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const bi = { gap: 32, compactGap: 20 }, Ae = {
  labelGap: 5,
  statusRoom: 8,
  markRoom: 17,
  pad: 14,
  rowGap: 15,
  firstGap: 22,
  lastGap: 24,
  loopWidth: 32,
  loopHeight: 22,
  loopLabelGap: 9,
  corner: 6,
  emptyLifeline: 60
}, Ug = [80, 110, 150, 200, 260], os = 10, Hg = Math.min(R.label.size, R.edgeLabel.size), yi = ce.minText / Hg, vi = 1.25, vo = 16 / 9, Bg = 0.95;
function wi(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / vo) / Math.log(vi));
  return vo * vi ** Math.max(-8, Math.min(8, e));
}
function pc(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function Vg(t, e) {
  return t.get(e)?.change !== null || t.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
}
function Jg(t, e) {
  return t.scene.steps.some((n) => {
    const s = n.set?.[e]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function qg(t, e, n, s) {
  let o = 0, r = 1;
  for (const c of pc(t, e)) {
    const l = Ge(c, R.edgeLabel, n, s);
    r = Math.max(r, l.length), o = Math.max(o, Et(l, R.edgeLabel, s));
  }
  const i = Vg(t, e) ? Ae.markRoom : 0, a = Math.ceil(o);
  return { width: a + i + 2, height: r * R.edgeLabel.line, textWidth: a, markRoom: i, statusRoom: Jg(t, e) ? Ae.statusRoom : 0 };
}
function rs(t, e) {
  return [t, { x: t.x + (e.x - t.x) / 3, y: t.y + (e.y - t.y) / 3 }, { x: t.x + 2 * (e.x - t.x) / 3, y: t.y + 2 * (e.y - t.y) / 3 }, e];
}
function xi(t, e, n) {
  return [t, { x: t.x + (e.x - t.x) * 0.5523, y: t.y + (e.y - t.y) * 0.5523 }, { x: n.x + (e.x - n.x) * 0.5523, y: n.y + (e.y - n.y) * 0.5523 }, n];
}
function ki(t) {
  return Ae.loopWidth + Ae.loopLabelGap + t.statusRoom + t.width + Ae.pad;
}
function Kg(t, e) {
  return t ? Math.max(Ae.loopHeight, e.height) : e.statusRoom + e.height + Ae.labelGap;
}
function Yg(t, e, n, s, o) {
  const r = t.scene, i = s ? yo.compact : yo.normal, a = s ? bi.compactGap : bi.gap, c = r.participants.map((z) => Gg(z.kind, pc(t, z.id), e, i)), l = new Map(r.messages.map((z) => [z.id, qg(t, z.id, n, e)])), h = new Map(r.participants.map((z, O) => [z.id, O])), u = c.length, d = Array.from({ length: u }, () => new Array(u).fill(0)), f = (z, O, N) => {
    const ee = d[z];
    ee && N > (ee[O] ?? 0) && (ee[O] = N);
  };
  for (let z = 0; z + 1 < u; z++) f(z, z + 1, ((c[z]?.width ?? 0) + (c[z + 1]?.width ?? 0)) / 2 + a);
  const p = new Array(u).fill(0);
  for (const z of r.messages) {
    const O = h.get(z.from), N = h.get(z.to), ee = l.get(z.id);
    if (!(O === void 0 || N === void 0 || !ee)) {
      if (O === N) {
        const W = ki(ee);
        O + 1 < u && f(O, O + 1, W), p[O] = Math.max(p[O] ?? 0, W);
        continue;
      }
      f(Math.min(O, N), Math.max(O, N), ee.width + 2 * Ae.pad);
    }
  }
  const m = [];
  for (let z = 0; z < u; z++) {
    let O = (c[z]?.width ?? 0) / 2;
    for (let N = 0; N < z; N++) O = Math.max(O, (m[N] ?? 0) + (d[N]?.[z] ?? 0));
    m.push(O);
  }
  const v = Math.max(0, ...c.map((z) => z.height)), b = /* @__PURE__ */ new Map();
  r.participants.forEach((z, O) => {
    const N = c[O];
    if (!N || b.has(z.id)) return;
    const ee = m[O] ?? 0, W = { x: ee - N.width / 2, y: v - N.height, width: N.width, height: N.height };
    b.set(z.id, { box: N, rect: W, x: ee, lifeline: { top: v, bottom: v } });
  });
  let k = v + Ae.firstGap;
  const M = /* @__PURE__ */ new Map();
  let y = v;
  for (const z of r.messages) {
    const O = l.get(z.id), N = h.get(z.from), ee = h.get(z.to);
    if (!O || N === void 0 || ee === void 0 || M.has(z.id)) continue;
    const W = m[N] ?? 0, q = m[ee] ?? 0, he = Kg(N === ee, O);
    if (N === ee) {
      const F = k + (he - Ae.loopHeight) / 2, K = F + Ae.loopHeight, Y = W + Ae.loopWidth, V = Ae.corner, oe = [
        rs({ x: W, y: F }, { x: Y - V, y: F }),
        xi({ x: Y - V, y: F }, { x: Y, y: F }, { x: Y, y: F + V }),
        rs({ x: Y, y: F + V }, { x: Y, y: K - V }),
        xi({ x: Y, y: K - V }, { x: Y, y: K }, { x: Y - V, y: K }),
        rs({ x: Y - V, y: K }, { x: W, y: K })
      ], ae = { x: Y + Ae.loopLabelGap, y: F + Ae.loopHeight / 2 - O.height / 2, width: O.width, height: O.height };
      M.set(z.id, {
        id: z.id,
        self: !0,
        from: W,
        to: W,
        y: F,
        route: {
          segments: oe,
          mid: { x: Y, y: (F + K) / 2 },
          axis: "vertical",
          label: ae,
          labelAside: { ...ae, x: ae.x + O.statusRoom },
          end: { x: W, y: K },
          endDirection: { x: -1, y: 0 },
          start: { x: W, y: F }
        },
        label: O,
        band: { x: W, y: Math.min(F, ae.y), width: ki(O), height: Math.max(K, ae.y + ae.height) - Math.min(F, ae.y) }
      }), y = Math.max(K, ae.y + ae.height);
    } else {
      const F = k + he, K = { x: (W + q) / 2, y: F }, Y = { x: K.x - O.width / 2, y: F - Ae.labelGap - O.height, width: O.width, height: O.height };
      M.set(z.id, {
        id: z.id,
        self: !1,
        from: W,
        to: q,
        y: F,
        route: {
          segments: [rs({ x: W, y: F }, { x: q, y: F })],
          mid: K,
          axis: "horizontal",
          label: Y,
          labelAside: { ...Y, y: Y.y - O.statusRoom },
          end: { x: q, y: F },
          endDirection: { x: Math.sign(q - W), y: 0 },
          start: { x: W, y: F }
        },
        label: O,
        band: { x: Math.min(W, q), y: k, width: Math.abs(q - W), height: he }
      }), y = F;
    }
    k += he + Ae.rowGap;
  }
  const w = M.size > 0 ? y + Ae.lastGap : v + Ae.emptyLifeline;
  for (const z of b.values()) z.lifeline = { top: z.rect.y + z.rect.height, bottom: w };
  let $ = 1 / 0, E = -1 / 0;
  for (const z of b.values())
    $ = Math.min($, z.rect.x), E = Math.max(E, z.rect.x + z.rect.width);
  p.forEach((z, O) => {
    z > 0 && (E = Math.max(E, (m[O] ?? 0) + z));
  }), Number.isFinite($) || ($ = 0, E = 0);
  const S = { x: $ - os, y: -os, width: E - $ + 2 * os, height: w + os };
  return { wrap: n, width: S.width, height: S.height, layout: { aspect: o, wrap: n, compact: s, heads: b, messages: M, top: S } };
}
function Xg(t, e, n) {
  const s = n >= ce.width / ce.height, o = s ? ce.width : ce.height * n, r = s ? ce.width / n : ce.height;
  return Math.min(ce.maxScale, (o - 2 * ce.pad) / Math.max(1, t), (r - 2 * ce.pad) / Math.max(1, e));
}
function mc(t, e, n) {
  const s = [!0, !1].flatMap((a) => Ug.map((c) => Yg(t, e, c, a, n))), o = s.map((a) => Xg(a.width, a.height, n)), r = Math.max(...o);
  let i = s[0];
  return s.forEach((a, c) => {
    (o[c] ?? 0) >= r * Bg && (i = a);
  }), i.layout;
}
const Qg = [
  { name: "participant", line: !1, hideable: !0, patch: { status: Wt, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: Wo, badge: !1, label: !0, sublabel: !1 } }
];
class nr {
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
  index = new Yo(Qg);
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
const Mn = /* @__PURE__ */ new Map(), eb = 64;
function tb(t, e, n) {
  return {
    width: (t * yi + 2 * ce.pad) / ce.width * Ye.width,
    height: (e * yi + 2 * ce.pad + n) / ce.height * Ye.height
  };
}
function nb(t) {
  const e = [...t].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${ke(e)})` : "";
}
function sb(t) {
  const e = new nr(t), n = mc(e, en, vo), s = Cs(t.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ce.width, en), o = tb(n.top.width, n.top.height, s), r = nb(t.messages.map((a) => a.label)), i = t.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${r} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(i)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(t.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function ob(t) {
  const e = JSON.stringify(t), n = Mn.get(e);
  if (n) return n;
  const s = sb(t);
  if (Mn.size >= eb) {
    const o = Mn.keys().next().value;
    o !== void 0 && Mn.delete(o);
  }
  return Mn.set(e, s), s;
}
const rb = lc, ib = ["sync", "async", "reply"], wo = ["start", "end"], Ms = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, ab = qe({
  id: mt,
  kind: gt(rb),
  label: Ut,
  hidden: Fn().optional(),
  ...tn
}), cb = qe({
  id: mt,
  from: nt.describe("Id of the participant that sends the message"),
  to: nt.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: Ut,
  style: gt(ib).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...tn
}), lb = {
  participants: xe(ab).min(1).max(Ms.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: xe(cb).max(Ms.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, hb = {
  at: et().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, ub = Bo("sequence", lb, hb);
function $i(t, e) {
  return { at: e, reached: t.reach(e) };
}
function db(t, e, n) {
  return t.messages.filter((s) => {
    const o = t.rowOf(s);
    return o >= e.reached && o < n.reached;
  });
}
function gc(t) {
  return {
    initial: () => $i(t, "start"),
    lasting: (e, n) => n.at === void 0 ? e : $i(t, n.at),
    moment: () => null,
    gate: (e, n) => !t.isMessage(e) || t.rowOf(e) < n.reached,
    gateReason: (e, n) => {
      if (!(!t.isMessage(e) || t.rowOf(e) < n.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${Z(n.lasting.at)})`;
    },
    gateHint: (e) => t.isMessage(e) ? `move the cursor to it with "at": ${Z(e)}` : void 0,
    nameable: (e, n) => {
      if (!(n !== "show" && n !== "hide" || !t.isMessage(e)))
        return {
          message: `${Z(e)} is a message, which ${Z(n)} does not take.`,
          hint: n === "show" ? `Messages are drawn by the cursor: use "at": ${Z(e)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (e, n) => {
      const { prev: s, cur: o } = e;
      return db(t, s.lasting, o.lasting).filter((r) => o.drawn.has(r)).map((r) => ({
        id: `message:${r}`,
        kind: "message",
        targets: [r],
        stepOrder: n.at === r ? 0 : 1 / 0,
        sceneOrder: t.index.order(r),
        timing: { at: "message", duration: ve.message }
      }));
    }
  };
}
const Mi = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function fb(t, e) {
  if (typeof t != "object" || t === null || Array.isArray(t)) return t;
  const n = t.messages;
  if (!Array.isArray(n)) return t;
  let s = !1;
  const o = n.map((r, i) => {
    if (typeof r != "object" || r === null || Array.isArray(r) || !Object.prototype.hasOwnProperty.call(r, "hidden")) return r;
    s = !0, e.error(["messages", i, "hidden"], Mi.message, Mi.hint);
    const { hidden: a, ...c } = r;
    return c;
  });
  return s ? { ...t, messages: o } : t;
}
function pb(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${Z(o.id)} is already used at ${Dn(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  Rt(n, ["participants"], e.participants.length, Ms.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), Rt(n, ["messages"], e.messages.length, Ms.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences.");
  const s = e.participants.map((o) => o.id);
  e.participants.forEach((o, r) => Kt(n, ["participants", r], o)), e.messages.forEach((o, r) => {
    const i = ["messages", r];
    Kt(n, i, o), wo.includes(o.id) && n.error([...i, "id"], `A message cannot have the id ${Z(o.id)}: "at": ${Z(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${Z(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const c = o[a], l = t.get(c);
      l ? l.type !== "participant" && n.error([...i, a], `${Z(c)} is ${Xt(l.type)}, not a participant.`, `"from" and "to" name participants: ${ke(s)}.`) : n.error([...i, a], `No participant with id ${Z(c)}.`, at(c, s) ?? `Participants: ${ke(s)}.`);
    }
  });
}
class mb {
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
    if (wo.includes(n)) return;
    const s = this.refs.sink, o = this.model.messages, r = this.model.get(n), i = o.length > 0 ? `"at" takes "start", "end" or a message id: ${ke(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!r) {
      const a = at(n, [...wo, ...o]);
      s.error(e, `No message with id ${Z(n)}.`, a ? `${a} ${i}` : i);
      return;
    }
    if (r.type !== "message") {
      const a = o.filter((c) => this.model.get(c)?.ends?.includes(n));
      s.error(e, `${Z(n)} is ${Xt(r.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${Z(n)}: ${ke(a)}. Use one of them, "start" or "end".` : i);
    }
  }
}
function gb(t, e) {
  const n = e.sink, s = new nr(t);
  pb(s, t, n), Ie(n, ["title"], t.title, B.sceneTitle, "The title"), Ie(n, ["summary"], t.summary, B.summary, "The summary"), Jo(n, t.steps.length, e.inDeck);
  const o = new yn(s.index, t.steps, gc(s)), r = new mb(s, o.refs(n));
  return t.steps.forEach((i, a) => r.check(a)), { model: s, states: o.states };
}
function bb(t, e, n) {
  if (n !== "full") return !1;
  const s = t.state(e);
  if (s.pulse.length > 0) return !0;
  for (const [o, r] of s.objects) if (r.status === "busy" && s.drawn.has(o)) return !0;
  return !1;
}
function yb(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.objectFrames(n, i, o, r, (l, h) => h ? rt(o.byId.get(`message:${l}`), i) : 1), c = /* @__PURE__ */ new Map();
  if (r === "full")
    for (const l of t.messages) {
      const h = o.byId.get(`message:${l}`), u = a.get(l);
      !h || !u || u.entering !== "appear" || (c.set(l, hn(rt(h, i))), a.set(l, { ...u, visible: 1 }));
    }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: bb(e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: a,
    drawing: c,
    busyPhase: Ko(i, r)
  };
}
function _i(t, e, n, s, o) {
  const r = t.settled(e, n, s, o);
  return { common: r.common, step: e, t: 0, motion: s, objects: r.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const vb = 9, ln = { head: 6, label: 3, glyph: vb }, Si = { head: 10, message: 6 }, is = 3, wt = { side: 22, above: 34, below: 26 };
function wb(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${x(s)} ${x(o)}) scale(${x(r)} ${x(i)}) translate(${x(-s)} ${x(-o)})` };
}
function xb(t, e) {
  const n = { x: t.x - e.x * (me.length + me.back), y: t.y - e.y * (me.length + me.back) }, s = { x: t.x - e.x * (me.length + 1), y: t.y - e.y * (me.length + 1) }, o = { x: -e.y, y: e.x }, r = { x: n.x + o.x * me.half, y: n.y + o.y * me.half }, i = { x: n.x - o.x * me.half, y: n.y - o.y * me.half };
  return `M${x(r.x)} ${x(r.y)}L${x(t.x)} ${x(t.y)}L${x(i.x)} ${x(i.y)}M${x(s.x)} ${x(s.y)}L${x(t.x)} ${x(t.y)}`;
}
class kb {
  constructor(e, n, s, o, r, i, a) {
    this.id = o, this.placed = r, this.env = i;
    const { box: c, rect: l } = r;
    this.paths = Wg(c), this.lifeline = T(e, "line", { class: "rv-lifeline", "data-id": o, x1: r.x, x2: r.x, y1: r.lifeline.top, y2: r.lifeline.bottom }, s), this.root = T(e, "g", { class: `rv-node rv-participant rv-kind-${c.kind}`, "data-id": o, transform: Xe(l.x, l.y) }, n), this.rings = new Gn(e, T(e, "g", {}, this.root)), this.fill = T(e, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = T(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && T(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: T(e, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    c.glyph && (this.kind = Ka(e, c.kind), this.root.appendChild(this.kind));
    const h = T(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new it(e, h, "rv-label", R.label, i.measure)), this.mark = new ft(e, this.root, Zt, (u, d) => ({ element: Qt(u, d), dots: [] })), this.status = new ft(e, this.root, Wt, (u, d) => d === "idle" ? null : Is(u, d)), this.badge = new Wn(e, this.root, i);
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
    return n === void 0 && (n = Ge(e, R.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(e, n)), n;
  }
  draw(e, n) {
    const s = e.visible * Dt(e);
    if (X(this.root, s), X(this.lifeline, s), s <= 0) return;
    const o = this.placed.box, r = Je(e.status, "off"), i = Je(e.status, "error"), a = Je(e.mark, "removed");
    X(this.fill, 1 - r), X(this.hatch, i), Qe(e.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, U(m.el, "class", `rv-outline${d ? ` rv-m-${d}` : ""}`)), X(m.el, f));
    });
    const c = Math.max(1, this.lines(e.label.to)) * R.label.line, l = o.textTop + (o.textBottom - o.textTop - c) / 2, h = o.centred ? "middle" : "start";
    Qe(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: o.textX, y: l, anchor: h, width: o.textWidth, line: R.label.line }), m.opacity(f), m.strike(a), m.fill(r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${x(r * 100)}%, var(--rv-text))` : null));
    }), this.kind && U(this.kind, "transform", Xe(o.textX - ye.glyph - ye.glyphGap, l + R.label.line / 2 - ye.glyph / 2));
    const u = this.paths;
    this.status.draw(e.status, { x: u.status.x, y: u.status.y, scale: 1 }, n), this.mark.draw(e.mark, { x: u.mark.x, y: u.mark.y, scale: 1 }, 0), this.badge.draw(e.badge, { x: u.badge.x, y: u.badge.y, scale: 1, align: u.badgeAlign }), this.rings.draw(e.pulses, (d) => wb(u, d));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = Ht(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((e) => ({ x: this.rect.x + e.x - ln.glyph, y: this.rect.y + e.y - ln.glyph, width: 2 * ln.glyph, height: 2 * ln.glyph }));
  }
  lifelinePoints() {
    const { x: e, lifeline: n } = this.placed;
    return [
      { x: e, y: n.top },
      { x: e, y: n.bottom }
    ];
  }
}
class $b {
  constructor(e, n, s, o, r, i) {
    if (this.placed = s, this.line = new er(e, n.messages, s.id, s.route, o, s.label, r, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const c = xb(s.route.end, s.route.endDirection);
      for (const l of this.line.root.querySelectorAll(".rv-arrow")) U(l, "d", c);
    }
    this.cover = T(e, "rect", { class: "rv-msg-cover", rx: 3 }, n.covers);
    const a = T(e, "clipPath", { id: i }, n.defs);
    this.clip = T(e, "rect", {}, a), this.clipRef = `url(#${i})`;
  }
  placed;
  line;
  cover;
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
    n !== this.clipped && (this.clipped = n, U(this.line.root, "clip-path", n ? this.clipRef : null), U(this.cover, "clip-path", n ? this.clipRef : null));
  }
  draw(e, n) {
    this.setClip(n), this.line.draw(e, 0);
    const s = this.line.labelRect(1 - Je(e.status, "idle"));
    X(this.cover, s ? e.visible : 0), s && e.visible > 0 && (U(this.cover, "x", s.x - is), U(this.cover, "y", s.y - is), U(this.cover, "width", s.width + 2 * is), U(this.cover, "height", s.height + 2 * is));
  }
}
class Mb {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = wi(n.aspect), this.layout = mc(e.model, n.measure, this.aspect), this.element = T(s, "g", { class: "rv-scene rv-sequence" });
    const o = T(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = T(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), T(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = T(s, "g", { class: "rv-world" }, this.element), this.content = T(s, "g", { class: "rv-content" }, this.world);
    const i = T(s, "g", { class: "rv-lifelines" }, this.content), a = T(s, "g", { class: "rv-msg-covers" }, this.content), c = T(s, "g", { class: "rv-messages" }, this.content), l = T(s, "g", { class: "rv-participants" }, this.content);
    for (const h of this.model.participants) {
      const u = this.layout.heads.get(h);
      u && this.heads.set(h, new kb(s, l, i, h, u, n, `url(#${r})`));
    }
    this.model.messages.forEach((h, u) => {
      const d = this.layout.messages.get(h), f = this.model.get(h);
      !d || !f || this.messages.set(h, new $b(s, { covers: a, messages: c, defs: o }, d, f.style ?? "sync", n, `${n.idPrefix}-msg-${String(u)}`));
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
    return wi(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  messageRect(e, n) {
    const s = this.messages.get(e);
    if (!s) return;
    const o = s.labelRect(n.objects.get(e)?.status);
    return Ce(dt([...s.line.geometry.samples.map((r) => ({ x: r.x, y: r.y, width: 0, height: 0 })), ...o ? [o] : []]), Si.message);
  }
  rectOf(e, n) {
    const s = this.model.get(e);
    if (s) {
      if (s.type === "participant") {
        const o = this.heads.get(e);
        return o ? Ce(o.rect, Si.head) : void 0;
      }
      return this.messageRect(e, n);
    }
  }
  bounds(e, n) {
    if (e.kind !== "ids") return { rect: this.layout.top, scale: 1 };
    const s = this.state(n.step), o = new Set(e.ids), r = [];
    for (const i of e.ids) {
      const a = this.rectOf(i, s);
      a && r.push(a);
    }
    for (const i of this.messages.keys()) {
      const a = this.model.get(i)?.ends;
      if (o.has(i) || !a || !o.has(a[0]) || !o.has(a[1]) || !s.drawn.has(i)) continue;
      const c = this.messageRect(i, s);
      c && r.push(c);
    }
    return r.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: dt(r), scale: 1 };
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
      o.push(Ce(c.rect, ln.head));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Ce(l, 2)), o.push(...c.cornerRects()), r.push(c.lifelinePoints());
    }
    for (const [a, c] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const l = c.labelRect(s.objects.get(a)?.status);
      l && o.push(Ce(l, ln.label)), r.push(c.line.geometry.samples.filter((h, u, d) => u % 4 === 0 || u === d.length - 1));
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
class _b {
  constructor(e) {
    this.scene = e, this.model = new nr(e), this.machine = new yn(this.model.index, e.steps, gc(this.model));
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
    return e < 0 ? _i(this.machine, -1, 0, o, !1) : yb(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return _i(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Mb(this, e);
  }
}
function Bs(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Sb(t) {
  const e = {
    version: 1,
    template: "sequence",
    title: t.title,
    participants: t.participants.map((n) => Bs({ ...n })),
    messages: t.messages.map((n) => Bs({ ...n, style: n.style ?? "sync" })),
    steps: t.steps.map((n) => Bs({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), e;
}
const zb = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-msg-cover { fill: var(--rv-bg); stroke: none; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, zi = Vo({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: ub,
  css: zb,
  normalise: Sb,
  check: (t, e, n) => {
    gb(e, n);
  },
  size: (t) => ob(t),
  engine: (t) => new _b(t)
}), Eb = {
  ...zi,
  validate(t, e) {
    const n = e.sink.errors.length, s = fb(t, e.sink), o = zi.validate(s, e);
    return e.sink.errors.length > n ? void 0 : o;
  }
}, Fe = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10 }, Ve = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, ge = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, ie = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, xo = { turn: 20, radius: 8 }, Ei = { keep: 0.8 }, Ob = Math.min(R.label.size, R.groupLabel.size, R.packet.size), ko = ce.minText / Ob, $o = 16 / 9, Oi = 1.25;
function Ti(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / $o) / Math.log(Oi));
  return $o * Oi ** Math.max(-8, Math.min(8, e));
}
function Tb(t, e, n) {
  const s = ce.height - 2 * ce.pad, o = ce.height * n - 2 * ce.pad;
  return Math.min(ce.maxScale, o / Math.max(1, t), s / Math.max(1, e));
}
function Pb(t, e) {
  const n = t.variants(e, "sublabel");
  return n.length > 0 && n.every(Ja) ? R.sublabelMono : R.sublabel;
}
function bc(t, e, n) {
  return t * R.label.line + (e > 0 ? Fe.subGap + e * n.line : 0);
}
function Ab(t, e, n) {
  const s = Pb(t, e);
  let o = 0, r = 1, i = 0;
  for (const l of t.variants(e, "label")) {
    const h = Ge(l, R.label, Fe.maxText, n);
    r = Math.max(r, h.length), o = Math.max(o, Et(h, R.label, n));
  }
  for (const l of t.variants(e, "sublabel")) {
    const h = Ge(l, s, Fe.maxText, n);
    i = Math.max(i, h.length), o = Math.max(o, Et(h, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Fe.minWidth, 2 * Fe.padX + o) / 2) * 2, c = Math.ceil(Math.max(Fe.minHeight, 2 * Fe.padY + bc(r, i, s)) / 2) * 2;
  return { id: e, width: a, height: c, textWidth: o, subStyle: s };
}
function Rb(t, e) {
  if (t === void 0) return { width: ge.dotWidth, height: ge.dotHeight, lines: [] };
  const n = Ge(t, R.packet, ge.maxText, e);
  return { width: Math.ceil(Et(n, R.packet, e)) + 2 * ge.padX, height: n.length * R.packet.line + 2 * ge.padY, lines: n };
}
function Ib(t, e) {
  const n = /* @__PURE__ */ new Map();
  let s = Fe.minHeight;
  for (const c of t.stages) {
    const l = Ab(t, c, e);
    n.set(c, l), s = Math.max(s, l.height);
  }
  for (const c of n.values()) c.height = s;
  const o = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const c of t.lanes) {
    let l = 0, h = 1;
    for (const u of t.variants(c, "label")) {
      const d = Ge(u, R.groupLabel, ie.maxText, e);
      h = Math.max(h, d.length), l = Math.max(l, Et(d, R.groupLabel, e));
    }
    o.set(c, { width: Math.ceil(l), lines: h, height: Math.max(ie.title, h * R.groupLabel.line + 2 * ie.titleTop), marked: t.marked(c) }), r.set(c, Math.max(0, ...t.variants(c, "badge").map((u) => Ht(u, e))));
  }
  const i = t.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let c = 1; c < i.length; c++) {
    const l = i[c - 1] ?? -1, h = i[c] ?? -1;
    for (let u = l + 1; u <= h; u++) a.add(u);
  }
  return { model: t, measure: e, boxes: n, stageHeight: s, token: Rb(t.scene.item, e), titles: o, badges: r, hasEnd: i.includes(t.count), traversed: a };
}
function yc(t, e) {
  return t.y + t.height + ge.gap + e.height / 2;
}
function Mo(t) {
  return t.stageHeight + ge.gap + t.token.height + ge.below;
}
function _s(t) {
  return Math.max(0, ...t.badges.values());
}
function Ss(t) {
  let e = 0;
  for (const n of t.titles.values()) e = Math.max(e, ie.labelPad + n.width + (n.marked ? ie.markRoom : 0));
  return e;
}
function vc(t) {
  return t.hasLanes ? t.lanes.filter((e) => t.stagesOf(e).length === 0) : [];
}
function Cb(t, e) {
  const n = Math.ceil(t.count / e), s = [], o = [], r = vc(t);
  for (let i = 0; i < n; i++) {
    const a = t.stages.slice(i * e, (i + 1) * e), c = i % 2 === 0 ? 1 : -1;
    (t.hasLanes ? t.lanes.filter((h) => a.some((u) => t.laneOf(u) === h) || i === 0 && r.includes(h)) : [null]).forEach((h, u) => {
      const d = o.length, f = a.map((p, m) => ({ id: p, k: m })).filter(({ id: p }) => h === null || t.laneOf(p) === h);
      for (const { id: p, k: m } of f) s.push({ id: p, row: d, column: c > 0 ? m : e - 1 - m, dir: c });
      o.push({ lane: h, rows: f.length > 0 || h === null ? [d] : [], gap: h === null ? Ve.rowGap : u === 0 && i > 0 ? ie.blockGap : ie.gap });
    });
  }
  return s.sort((i, a) => t.position(i.id) - t.position(a.id)), { cells: s, parts: o };
}
function jb(t, e) {
  const n = [], s = [];
  let o = 0, r = 0, i = 1;
  t.stages.forEach((a, c) => {
    const l = t.laneOf(a), h = c > 0 ? t.stages[c - 1] : void 0, u = h === void 0 || t.laneOf(h) !== l;
    if (h !== void 0) {
      const f = r + i;
      f >= 0 && f < e ? (r = f, u && o++) : (o++, i = -i);
    }
    u && s.push({ lane: l, rows: [], gap: ie.gap });
    const d = s[s.length - 1];
    d.rows.includes(o) || d.rows.push(o), n.push({ id: a, row: o, column: r, dir: i });
  });
  for (const a of vc(t)) s.push({ lane: a, rows: [], gap: ie.gap });
  return { cells: n, parts: s };
}
function Lb(t, e, n) {
  const { model: s, token: o } = t, r = s.hasLanes, { cells: i, parts: a } = n === "runs" ? jb(s, e) : Cb(s, e), c = new Array(e).fill(Math.max(o.width - Ve.gap + 2 * ge.spill, Fe.minWidth));
  for (const F of i) c[F.column] = Math.max(c[F.column] ?? 0, t.boxes.get(F.id)?.width ?? 0);
  const l = o.width + ge.slot, h = -12;
  if (r && e >= 2) {
    const F = h + Ss(t) + ie.clear - (l + Ve.gap / 2);
    F > (c[0] ?? 0) && (c[0] = Math.ceil(F));
  }
  const u = [];
  let d = l;
  for (let F = 0; F < e; F++)
    u.push(d), d += (c[F] ?? 0) + Ve.gap;
  const f = d - Ve.gap, p = i[i.length - 1], m = (F) => (u[F] ?? 0) + (c[F] ?? 0);
  let v = f;
  t.hasEnd && p && p.dir > 0 && p.column === e - 1 && (v = f + ge.slot + o.width);
  let b = v + ie.padX;
  if (r) {
    const F = e >= 2 ? (u[e - 1] ?? 0) - Ve.gap / 2 : (u[0] ?? 0) + (c[0] ?? 0) / 2;
    b = Math.max(b, F + ie.clear + ie.badgeEnd + _s(t)), b = Math.max(b, h + Ss(t) + ie.clear + ie.badgeEnd + _s(t));
  }
  const k = /* @__PURE__ */ new Map(), M = /* @__PURE__ */ new Map();
  let y = 0;
  a.forEach((F, K) => {
    if (K > 0 && (y += F.gap), F.lane === null) {
      for (const ae of F.rows)
        k.set(ae, y + Ve.top), y += Ve.top + Mo(t);
      return;
    }
    const Y = t.titles.get(F.lane)?.height ?? ie.title;
    let V = y + Y;
    for (const ae of F.rows)
      k.set(ae, V + ie.top), V += ie.top + Mo(t);
    F.rows.length === 0 && (V += ie.top + t.stageHeight / 2);
    const oe = V + ie.bottom;
    M.set(F.lane, [...M.get(F.lane) ?? [], { rect: { x: h, y, width: b - h, height: oe - y }, title: Y }]), y = oe;
  });
  const w = /* @__PURE__ */ new Map();
  for (const F of i) w.set(F.id, { x: u[F.column] ?? 0, y: k.get(F.row) ?? 0, width: c[F.column] ?? 0, height: t.stageHeight });
  const $ = (F) => w.get(F) ?? { x: 0, y: 0, width: 0, height: 0 }, E = (F) => {
    const K = $(F);
    return { x: K.x + K.width / 2, y: yc(K, o) };
  }, S = i[0], z = [{ x: (u[0] ?? 0) - ge.slot - o.width / 2, y: S ? E(S.id).y : 0 }];
  for (const F of s.stages) z.push(E(F));
  if (p) {
    const F = $(p.id);
    z.push({ x: p.dir > 0 ? F.x + F.width + ge.slot + o.width / 2 : F.x - ge.slot - o.width / 2, y: E(p.id).y });
  }
  const O = [], N = [], ee = r ? h : u[0] ?? 0, W = r ? b : f;
  let q = 0;
  O.push([z[0], z[1]]);
  for (let F = 1; F < i.length; F++) {
    const K = i[F - 1], Y = i[F];
    if (!K || !Y) continue;
    const V = E(K.id), oe = E(Y.id), ae = $(K.id), le = $(Y.id), je = ae.y + ae.height / 2, ne = le.y + le.height / 2;
    if (K.column !== Y.column) {
      V.y === oe.y ? O.push([V, oe]) : oe.y > V.y ? O.push([V, { x: V.x, y: oe.y }, oe]) : O.push([V, { x: oe.x, y: V.y }, oe]);
      const g = K.dir > 0 ? ae.x + ae.width : ae.x, P = K.dir > 0 ? le.x : le.x + le.width, C = (g + P) / 2;
      N.push({ from: K.id, to: Y.id, points: je === ne ? [{ x: g, y: je }, { x: P, y: ne }] : [{ x: g, y: je }, { x: C, y: je }, { x: C, y: ne }, { x: P, y: ne }] });
      continue;
    }
    q++;
    const ue = K.dir, _ = ue > 0 ? m(K.column) + ge.swing + o.width / 2 : (u[K.column] ?? 0) - ge.swing - o.width / 2;
    O.push([V, { x: _, y: V.y }, { x: _, y: oe.y }, oe]);
    const H = ue > 0 ? ae.x + ae.width : ae.x, te = ue > 0 ? le.x + le.width : le.x, J = ue > 0 ? W + xo.turn : ee - xo.turn;
    N.push({ from: K.id, to: Y.id, points: [{ x: H, y: je }, { x: J, y: je }, { x: J, y: ne }, { x: te, y: ne }] });
  }
  p && O.push([E(p.id), z[z.length - 1]]);
  const he = new Set(i.map((F) => F.row)).size;
  return { stages: w, lanes: M, connectors: N, places: z, legs: O, columns: e, rows: he, turns: q, mode: n };
}
function Nb(t) {
  const { model: e, token: n } = t, s = e.hasLanes, o = n.width + ge.slot;
  let r = Math.max(n.width - Ve.gap + 2 * ge.spill, Fe.minWidth, ...[...t.boxes.values()].map((E) => E.width));
  const i = -12;
  if (s) {
    const E = 2 * (i + Ss(t) + ie.clear - o);
    E > r && (r = Math.ceil(E / 2) * 2);
  }
  const a = o, c = a + r / 2, l = a + r;
  let h = l + ie.padX;
  s && (h = Math.max(h, c + ie.clear + ie.badgeEnd + _s(t)), h = Math.max(h, i + Ss(t) + ie.clear + ie.badgeEnd + _s(t)), t.hasEnd && (h = Math.max(h, l + ge.slot + n.width + ie.padX)));
  const u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (E, S) => (u.set(E, { x: a, y: S, width: r, height: t.stageHeight }), S + Mo(t));
  if (s) {
    const E = [];
    for (const S of e.stages) {
      const z = e.laneOf(S) ?? "", O = E[E.length - 1];
      O && O.lane === z ? O.ids.push(S) : E.push({ lane: z, ids: [S] });
    }
    for (const S of e.lanes) e.stagesOf(S).length === 0 && E.push({ lane: S, ids: [] });
    for (const S of E) {
      const z = t.titles.get(S.lane)?.height ?? ie.title;
      let O = f + z;
      for (const ee of S.ids) O = p(ee, O + ie.top);
      S.ids.length === 0 && (O += ie.top + t.stageHeight / 2);
      const N = O + ie.bottom;
      d.set(S.lane, [...d.get(S.lane) ?? [], { rect: { x: i, y: f, width: h - i, height: N - f }, title: z }]), f = N + ie.gap;
    }
  } else
    for (const E of e.stages) f = p(E, f + Ve.top) + Ve.columnGap;
  const m = (E) => {
    const S = u.get(E) ?? { y: 0, height: 0 };
    return { x: c, y: yc(S, n) };
  }, v = e.stages, b = m(v[0] ?? ""), k = m(v[v.length - 1] ?? ""), M = [{ x: a - ge.slot - n.width / 2, y: b.y }, ...v.map(m), { x: l + ge.slot + n.width / 2, y: k.y }], y = [[M[0], b]], w = [], $ = a - ge.swing - n.width / 2;
  for (let E = 1; E < v.length; E++) {
    const S = v[E - 1] ?? "", z = v[E] ?? "", O = m(S), N = m(z);
    y.push([O, { x: $, y: O.y }, { x: $, y: N.y }, N]);
    const ee = u.get(S) ?? { y: 0, height: 0 }, W = u.get(z) ?? { y: 0 };
    w.push({ from: S, to: z, points: [{ x: c, y: ee.y + ee.height }, { x: c, y: W.y }] });
  }
  return y.push([k, M[M.length - 1]]), { stages: u, lanes: d, connectors: w, places: M, legs: y, columns: 1, rows: v.length, turns: 0, mode: "column" };
}
function Pi(t, e) {
  return { x: t.x - e.width / 2 - ge.halo, y: t.y - e.height / 2 - ge.halo, width: e.width + 2 * ge.halo, height: e.height + 2 * ge.halo };
}
function Zb(t, e, n) {
  const { token: s } = t, o = [];
  for (const p of e.stages.values()) o.push({ x: p.x - Fe.overhang, y: p.y - Fe.overhang, width: p.width + 2 * Fe.overhang, height: p.height + 2 * Fe.overhang });
  for (const p of e.lanes.values()) for (const m of p) o.push(m.rect);
  for (const p of e.connectors) for (const m of p.points) o.push({ x: m.x - 2, y: m.y - 2, width: 4, height: 4 });
  const r = /* @__PURE__ */ new Set([0, ...e.places.map((p, m) => m).filter((p) => p > 0 && p <= t.model.count)]);
  t.hasEnd && r.add(t.model.count + 1);
  for (const p of r) {
    const m = e.places[p];
    m && o.push(Pi(m, s));
  }
  e.legs.forEach((p, m) => {
    if (t.traversed.has(m))
      for (const v of p) o.push(Pi(v, s));
  });
  const i = dt(o), a = Ve.margin - i.x, c = Ve.margin - i.y, l = (p) => ({ x: p.x + a, y: p.y + c }), h = (p) => ({ x: p.x + a, y: p.y + c, width: p.width, height: p.height }), u = /* @__PURE__ */ new Map();
  for (const [p, m] of e.stages) u.set(p, h(m));
  const d = /* @__PURE__ */ new Map();
  for (const [p, m] of e.lanes) d.set(p, m.map((v) => ({ rect: h(v.rect), title: v.title })));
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
    bounds: { x: 0, y: 0, width: i.width + 2 * Ve.margin, height: i.height + 2 * Ve.margin }
  };
}
function Db(t, e, n) {
  return e <= 1 || n === "column" ? Nb(t) : Lb(t, e, n);
}
function Fb(t) {
  const e = [];
  for (let n = 1; n <= t; n++) {
    const s = Math.ceil(t / n);
    e.includes(s) || e.push(s);
  }
  return e;
}
function Gb(t, e) {
  return t.turns - e.turns || e.zoom - t.zoom || e.columns - t.columns;
}
function Wb(t) {
  const e = (i) => i.reduce((a, c) => c.zoom > a.zoom ? c : a), n = t.filter((i) => i.zoom >= ko);
  if (n.length > 0) {
    const i = Math.min(...n.map((l) => l.split)), a = n.filter((l) => l.split === i), c = e(a).zoom * Ei.keep;
    return [...a.filter((l) => l.zoom >= c)].sort(Gb)[0];
  }
  const s = e(t), o = t.filter((i) => i.split === 0);
  if (o.length === 0) return s;
  const r = e(o);
  return r.zoom >= s.zoom * Ei.keep ? r : s;
}
function Ub(t, e, n) {
  const s = Ib(t, e), o = [], r = (i, a) => {
    const c = Zb(s, Db(s, i, a), n);
    o.push({ layout: c, zoom: Tb(c.bounds.width, c.bounds.height, n), split: c.split, turns: c.turns, columns: c.columns });
  };
  for (const i of Fb(t.count))
    i <= 1 || (r(i, "blocks"), t.hasLanes && r(i, "runs"));
  return r(1, "column"), o;
}
function wc(t, e, n) {
  return Wb(Ub(t, e, n)).layout;
}
function Hb(t, e, n) {
  const s = [];
  for (let o = e + 1; o <= n; o++) {
    const r = t.legs[o] ?? [];
    for (const i of r) {
      const a = s[s.length - 1];
      (!a || Math.abs(a.x - i.x) > 0.01 || Math.abs(a.y - i.y) > 0.01) && s.push(i);
    }
  }
  return s;
}
function Vs(t, e) {
  return t.places[Math.max(0, Math.min(t.places.length - 1, e + 1))] ?? { x: 0, y: 0 };
}
const Bb = [
  { name: "stage", line: !1, hideable: !1, patch: { status: Wt, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Cn = "start", _o = "end";
class sr {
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
  index = new Yo(Bb);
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
    return e === Cn || e === _o || this.positions.has(e);
  }
  position(e) {
    return e === Cn ? -1 : e === _o ? this.stages.length : this.positions.get(e) ?? -1;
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
    let n = Cn;
    for (const s of this.scene.steps)
      s.at !== void 0 && this.isPlace(s.at) && (n = s.at), e.push(this.position(n));
    return e;
  }
}
const _n = /* @__PURE__ */ new Map(), Vb = 64;
function Jb(t, e, n) {
  return {
    width: (t * ko + 2 * ce.pad) / ce.width * Ye.width,
    height: (e * ko + 2 * ce.pad + n) / ce.height * Ye.height
  };
}
function qb(t) {
  const e = t.stages.flatMap((n) => [...t.variants(n, "label"), ...t.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${ke(e)})` : "";
}
function Kb(t) {
  const e = new sr(t), n = wc(e, en, $o), s = Cs(t.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ce.width, en), o = Jb(n.bounds.width, n.bounds.height, s), r = e.hasLanes ? ", or use fewer lanes" : "", i = 'Steps whose "camera" names only a few stages still show those readable.';
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${qb(e)} and the item, or merge routine stages into one. ${i}`,
    lower: `Make the pipeline lower: use fewer stages${r}, or shorter labels and sublabels that fit on one line. ${i}`
  };
}
function Yb(t) {
  const e = JSON.stringify(t), n = _n.get(e);
  if (n) return n;
  const s = Kb(t);
  if (_n.size >= Vb) {
    const o = _n.keys().next().value;
    o !== void 0 && _n.delete(o);
  }
  return _n.set(e, s), s;
}
const un = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, So = "token";
function Xb(t, e, n) {
  return t >= n || e < t ? "ok" : e === t ? "active" : "idle";
}
function xc(t) {
  return {
    initial: () => ({ at: Cn, position: -1 }),
    lasting: (e, n, s) => {
      const o = n.at !== void 0 && t.isPlace(n.at) ? n.at : e.at, r = t.position(o);
      return t.stages.forEach((i, a) => {
        const c = s.get(i);
        c && (c.status = Xb(r, a, t.count));
      }), o === e.at ? e : { at: o, position: r };
    },
    moment: () => null,
    nameable: (e, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = t.get(e)?.type ?? "stage";
      return {
        message: `${Z(e)} is ${Xt(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${Z(e)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (e) => {
      const { prev: n, cur: s } = e;
      if (n.lasting.at === s.lasting.at) return [];
      const o = t.isStage(s.lasting.at) ? [s.lasting.at] : [];
      return [{ id: So, kind: "token", targets: o, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: ve.main, arrives: [] }], self: null } }];
    },
    carries: (e, n, s) => n === "status" && t.isStage(e) && s.prev.lasting.at !== s.cur.lasting.at ? So : void 0
  };
}
function Qb(t, e, n) {
  for (const i of t.index.duplicates)
    n.error([...i.path, "id"], `The id ${Z(i.id)} is already used at ${Dn(i.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  Rt(n, ["stages"], e.stages.length, un.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = e.lanes;
  s !== void 0 && Rt(n, ["lanes"], s.length, un.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), Ie(n, ["item"], e.item, un.item, "The item");
  const o = (s ?? []).map((i) => i.id), r = e.stages.map((i) => i.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((i, a) => Kt(n, ["lanes", a], i)), e.stages.forEach((i, a) => {
    const c = ["stages", a];
    if (Kt(n, c, i), i.lane === void 0) {
      s !== void 0 && s.length > 0 && n.error([...c, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${ke(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (s === void 0) {
      n.error([...c, "lane"], `No lane with id ${Z(i.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${Z(i.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(i.lane)) {
      if (r.includes(i.lane)) {
        n.error([...c, "lane"], `${Z(i.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${ke(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      s.length > 0 && n.error([...c, "lane"], `No lane with id ${Z(i.lane)}.`, at(i.lane, o) ?? `Lanes: ${ke(o)}.`);
    }
  });
}
function ey(t, e, n) {
  const s = [Cn, _o, ...t.stages];
  e.steps.forEach((o, r) => {
    const i = o.at;
    if (i === void 0 || t.isPlace(i)) return;
    const a = ["steps", r, "at"], c = t.get(i), l = `"at" takes "start", "end" or the id of a stage: ${ke(t.stages)}.`;
    if (c?.type === "lane") {
      n.error(a, `${Z(i)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${ke(t.stagesOf(i))}. ${l}`);
      return;
    }
    n.error(a, `No stage with id ${Z(i)}.`, at(i, s) ?? l);
  });
}
function ty(t, e, n) {
  const s = n.sink, o = new sr(e);
  Qb(o, e, s), Ie(s, ["title"], e.title, B.sceneTitle, "The title"), Ie(s, ["summary"], e.summary, B.summary, "The summary"), Jo(s, e.steps.length, n.inDeck), ey(o, e, s);
  const i = new yn(o.index, e.steps, xc(o)).refs(s);
  e.steps.forEach((a, c) => i.checkCommon(c, a));
}
function ds(t) {
  return { from: t, to: t, travel: !1, fraction: 1, out: 0, in: 1 };
}
function ny(t, e, n, s, o) {
  const r = n.byId.get(So);
  if (!r || t === e) return ds(e);
  const i = rt(r, s);
  return o === "reduced" ? { from: t, to: e, travel: !1, fraction: i, out: 1 - i, in: i } : e < t ? { from: t, to: e, travel: !1, fraction: i, out: 1 - Ze(2 * i), in: Ze(2 * i - 1) } : i >= 1 ? ds(e) : i <= 0 ? ds(t) : { from: t, to: e, travel: !0, fraction: hn(i), out: 0, in: 1 };
}
function sy(t, e, n, s) {
  if (s !== "full") return !1;
  const o = e.state(n);
  return o.pulse.length > 0 ? !0 : t.stages.some((r) => o.objects.get(r)?.status === "busy");
}
function oy(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n);
  return {
    common: e.commonFrame(n, i, o, r),
    loops: sy(t, e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: e.objectFrames(n, i, o, r, () => 1),
    token: ny(a.lasting.position, c.lasting.position, o, i, r),
    busyPhase: Ko(i, r)
  };
}
function Ai(t, e, n, s, o) {
  const r = t.state(e), i = t.settled(e, n, s, o);
  return { common: i.common, step: e, t: 0, motion: s, objects: i.objects, token: ds(r.lasting.position), busyPhase: 0 };
}
const ry = 9, xt = { stage: 6, glyph: ry, label: 3 }, Ri = { stage: 10, lane: 4 }, zs = 9;
class iy {
  constructor(e, n, s, o, r, i, a) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.body = $t(0, 0, o.width, o.height, Fe.radius), this.root = T(e, "g", { class: "rv-pipe-stage", "data-id": s, transform: Xe(o.x, o.y) }, n), this.rings = new Gn(e, T(e, "g", {}, this.root)), this.fill = T(e, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = T(e, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: T(e, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const c = T(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new it(e, c, "rv-label", R.label, i.measure));
    const l = T(e, "g", {}, this.root), h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new it(e, l, h, r.subStyle, i.measure)), this.mark = new ft(e, this.root, Zt, (u, d) => ({ element: Qt(u, d), dots: [] })), this.status = new ft(e, this.root, Wt, (u, d) => d === "idle" ? null : Is(u, d)), this.badge = new Wn(e, this.root, i);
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
    return o === void 0 && (o = Ge(e, n ? this.box.subStyle : R.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  draw(e, n) {
    const s = e.visible * Dt(e);
    if (X(this.root, s), s <= 0) return;
    const o = this.rect.width, r = this.rect.height, i = Je(e.status, "off"), a = Je(e.mark, "removed");
    X(this.fill, 1 - i), X(this.hatch, Je(e.status, "error")), Qe(e.mark).forEach(([f, p], m) => {
      const v = this.outlines[m];
      v && (v.mark !== f && (v.mark = f, U(v.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), X(v.el, p));
    });
    const c = bc(Math.max(1, this.lines(e.label.to, !1)), this.lines(e.sublabel.to, !0), this.box.subStyle), l = (r - c) / 2, h = o / 2, u = i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${x(i * 100)}%, var(--rv-text))` : null;
    Qe(e.label).forEach(([f, p], m) => {
      const v = this.labels[m];
      v && (v.set(f, { x: h, y: l, anchor: "middle", width: this.box.textWidth, line: R.label.line }), v.opacity(p), v.strike(a), v.fill(u));
    });
    const d = l + Math.max(1, this.lines(e.label.to, !1)) * R.label.line + Fe.subGap;
    Qe(e.sublabel).forEach(([f, p], m) => {
      const v = this.subs[m];
      v && (v.set(f, { x: h, y: d, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), v.opacity(p));
    }), this.status.draw(e.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(e.mark, { x: 0, y: r, scale: 1 }, 0), this.badge.draw(e.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(e.pulses, (f) => ({ d: $t(-f, -f, o + 2 * f, r + 2 * f, Fe.radius + f) }));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = Ht(e, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - zs - 1, width: n, height: 2 * zs + 2 };
  }
  cornerRects() {
    const e = this.rect;
    return [
      { x: e.x - xt.glyph, y: e.y - xt.glyph, width: 2 * xt.glyph, height: 2 * xt.glyph },
      { x: e.x - xt.glyph, y: e.y + e.height - xt.glyph, width: 2 * xt.glyph, height: 2 * xt.glyph }
    ];
  }
}
class ay {
  constructor(e, n, s, o, r, i) {
    this.id = s, this.list = o, this.titleWidth = r, this.root = T(e, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const c = new Gn(e, T(e, "g", {}, this.root)), l = a.rect, h = { x: l.x, y: l.y, width: l.width, height: l.height, rx: ie.radius };
      T(e, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const u = [0, 1].map(() => ({ el: T(e, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), d = [0, 1].map(() => new it(e, this.root, "rv-group-label", R.groupLabel, i.measure));
      return { part: a, outlines: u, labels: d, rings: c };
    }), this.mark = new ft(e, this.root, Zt, (a, c) => ({ element: Qt(a, c), dots: [] })), this.badge = new Wn(e, this.root, i);
  }
  id;
  list;
  root;
  parts;
  badge;
  mark;
  titleWidth;
  get first() {
    return this.list[0] ?? { rect: { x: 0, y: 0, width: 0, height: 0 }, title: ie.title };
  }
  titleRects() {
    return this.list.map((e) => ({ x: e.rect.x, y: e.rect.y, width: Math.min(e.rect.width, ie.labelPad + this.titleWidth + ie.markRoom), height: e.title }));
  }
  draw(e) {
    const n = e.visible * Dt(e);
    if (X(this.root, n), n <= 0) return;
    const s = Je(e.mark, "removed");
    for (const i of this.parts) {
      const a = i.part.rect;
      Qe(e.mark).forEach(([c, l], h) => {
        const u = i.outlines[h];
        u && (u.mark !== c && (u.mark = c, U(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), X(u.el, l));
      }), Qe(e.label).forEach(([c, l], h) => {
        const u = i.labels[h];
        u && (u.set(c, { x: a.x + ie.labelPad, y: a.y + ie.titleTop, anchor: "start", width: ie.maxText, line: R.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      }), i.rings.draw(e.pulses, (c) => ({ d: $t(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, ie.radius + c) }));
    }
    const o = this.first.rect, r = o.y + ie.titleTop + R.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + ie.labelPad + this.titleWidth + ie.markGap, y: r, scale: 0.9 }, 0), this.badge.draw(e.badge, { x: o.x + o.width - ie.badgeInset, y: r, scale: 1, align: "end" });
  }
  badgeRect(e, n) {
    if (e === null) return null;
    const s = Ht(e, { width: (i, a) => n.width(i, a) }), o = this.first.rect, r = o.y + ie.titleTop + R.groupLabel.line / 2;
    return { x: o.x + o.width - ie.badgeEnd - s, y: r - zs - 1, width: s, height: 2 * zs + 2 };
  }
}
function cy(t, e) {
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
class ly {
  constructor(e, n, s) {
    this.connector = s, this.root = T(e, "g", { class: "rv-connector" }, n);
    const o = s.points, r = o[o.length - 1], i = o[o.length - 2] ?? r, a = Math.hypot(r.x - i.x, r.y - i.y) || 1, c = (r.x - i.x) / a, l = (r.y - i.y) / a, h = { x: r.x - c * me.back, y: r.y - l * me.back }, u = { x: h.x - c * me.length, y: h.y - l * me.length }, d = [...o.slice(0, -1), { x: u.x + c, y: u.y + l }];
    T(e, "path", { class: "rv-edge-line", d: cy(d, xo.radius) }, this.root);
    const f = -l * me.half, p = c * me.half;
    T(e, "path", { class: "rv-arrow", d: `M${x(h.x)} ${x(h.y)}L${x(u.x + f)} ${x(u.y + p)}L${x(u.x - f)} ${x(u.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(e, n) {
    const s = e ? Dt(e) : 1, o = n ? Dt(n) : 1;
    X(this.root, Math.min(s, o));
  }
}
class Ii {
  root;
  constructor(e, n, s) {
    this.root = T(e, "g", { class: "rv-token" }, n);
    const o = s.width, r = s.height, i = $t(-o / 2, -r / 2, o, r, Math.min(r / 2, 10.5));
    T(e, "path", { class: "rv-token-halo", d: i }, this.root), T(e, "path", { class: "rv-token-shape", d: i }, this.root), s.lines.forEach((a, c) => {
      const l = T(e, "text", { class: "rv-token-text", "dominant-baseline": "central", "text-anchor": "middle", x: 0, y: -r / 2 + ge.padY + c * R.packet.line + R.packet.line / 2 + 0.5 }, this.root);
      l.textContent = a;
    }), X(this.root, 0);
  }
  place(e, n) {
    if (!e || n <= 0) {
      X(this.root, 0);
      return;
    }
    U(this.root, "transform", Xe(e.x, e.y)), X(this.root, n);
  }
}
class hy {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = Ti(n.aspect), this.layout = wc(e.model, n.measure, this.aspect), this.element = T(s, "g", { class: "rv-scene rv-pipeline" });
    const o = T(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = T(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), T(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = T(s, "g", { class: "rv-world" }, this.element), this.content = T(s, "g", { class: "rv-content" }, this.world);
    const i = T(s, "g", {}, this.content), a = T(s, "g", {}, this.content), c = T(s, "g", {}, this.content), l = T(s, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const u = this.layout.lanes.get(h);
      u && u.length > 0 && this.lanes.set(h, new ay(s, i, h, u, this.layout.laneTitles.get(h)?.width ?? 0, n));
    }
    for (const h of this.layout.connectors) this.connectors.push(new ly(s, a, h));
    for (const h of this.model.stages) {
      const u = this.layout.stages.get(h), d = this.layout.boxes.get(h);
      u && d && this.stages.set(h, new iy(s, c, h, u, d, n, `url(#${r})`));
    }
    this.tokens = [new Ii(s, l, this.layout.token), new Ii(s, l, this.layout.token)];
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
  paths = /* @__PURE__ */ new Map();
  obstacleCache = /* @__PURE__ */ new Map();
  zoom = NaN;
  fits(e) {
    return Ti(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  tokenRect(e) {
    const n = Vs(this.layout, e), s = this.layout.token;
    return { x: n.x - s.width / 2, y: n.y - s.height / 2, width: s.width, height: s.height };
  }
  rectOf(e) {
    const n = this.model.get(e);
    if (!n) return;
    if (n.type === "lane") {
      const o = this.layout.lanes.get(e);
      return o && o.length > 0 ? Ce(dt(o.map((r) => r.rect)), Ri.lane) : void 0;
    }
    const s = this.layout.stages.get(e);
    return s ? Ce(dt([s, this.tokenRect(n.position)]), Ri.stage) : void 0;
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
      o.push(Ce(c.rect, xt.stage));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Ce(l, 2)), o.push(...c.cornerRects());
    }
    for (const [a, c] of this.lanes) {
      o.push(...c.titleRects());
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      l && o.push(Ce(l, 2));
    }
    for (const a of this.layout.connectors) r.push(a.points);
    o.push(Ce(this.tokenRect(s.lasting.position), xt.label));
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(e, i), i;
  }
  path(e, n) {
    const s = `${String(e)}:${String(n)}`;
    let o = this.paths.get(s);
    return o || (o = new Qo(Hb(this.layout, e, n)), this.paths.set(s, o)), o;
  }
  drawToken(e) {
    const [n, s] = this.tokens;
    if (e.travel) {
      n.place(this.path(e.from, e.to).at(e.fraction).point, 1), s.place(null, 0);
      return;
    }
    n.place(e.out > 0 ? Vs(this.layout, e.from) : null, e.out), s.place(Vs(this.layout, e.to), e.in);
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
class uy {
  constructor(e) {
    this.scene = e, this.model = new sr(e), this.machine = new yn(this.model.index, e.steps, xc(this.model));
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
    return e < 0 ? Ai(this.machine, -1, 0, o, !1) : oy(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Ai(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new hy(this, e);
  }
}
function Js(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function dy(t) {
  const e = {
    version: 1,
    template: "pipeline",
    title: t.title,
    stages: t.stages.map((n) => Js({ ...n })),
    steps: t.steps.map((n) => Js({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), t.item !== void 0 && (e.item = t.item), t.lanes !== void 0 && (e.lanes = t.lanes.map((n) => Js({ ...n }))), e;
}
const fy = qe({
  id: mt,
  label: Ut,
  ...tn
}), py = qe({
  id: mt,
  label: Ut,
  sublabel: Uo.optional(),
  lane: mt.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...tn
}), my = {
  item: et().min(1).max(un.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: xe(fy).max(un.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: xe(py).min(1).max(un.stages.hard).describe("The stages, in the order the item passes them")
}, gy = {
  at: et().min(1).optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, by = Bo("pipeline", my, gy), yy = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(ge.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(R.packet.size)}px; font-weight: ${String(R.packet.weight)}; }
`, vy = Vo({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: by,
  css: yy,
  normalise: dy,
  check: ty,
  size: (t) => Yb(t),
  engine: (t) => new uy(t)
}), wy = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: Ng,
  pipeline: vy,
  sequence: Eb
}, Symbol.toStringTag, { value: "Module" })), Es = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function Ci(t) {
  const e = Es.indexOf(t);
  return e < 0 ? Es.length : e;
}
const Un = new Map(
  Object.values(wy).sort((t, e) => Ci(t.name) - Ci(e.name) || (t.name < e.name ? -1 : t.name > e.name ? 1 : 0)).map((t) => [t.name, t])
), rn = "http://www.w3.org/2000/svg";
class xy {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = Eo();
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
    const c = this.scene.steps[e]?.title, l = rt(s.byId.get("title"), n);
    return c !== void 0 && l > 0 && r.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(r);
  }
  leaving(e, n, s) {
    const o = this.scene.steps[e]?.title, r = jn(n, s);
    return this.base(o !== void 0 && r > 0 ? [{ key: `title:${String(e)}`, step: e, text: o, opacity: r }] : []);
  }
  createView(e) {
    return new ky(this.scene, e);
  }
}
const an = { x: 0, y: 0, width: 420, height: 160 };
class ky {
  element;
  world;
  content;
  constructor(e, n) {
    const s = n.document;
    this.element = s.createElementNS(rn, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(rn, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(rn, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(rn, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(an.width)), o.setAttribute("height", String(an.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const r = s.createElementNS(rn, "text");
    r.setAttribute("x", String(an.width / 2)), r.setAttribute("y", "70"), r.setAttribute("class", "rv-placeholder-title"), r.textContent = e.title, this.content.appendChild(r);
    const i = s.createElementNS(rn, "text");
    i.setAttribute("x", String(an.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...an }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...an }], lines: [] };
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
const $y = { drawn: Un, named: Es };
function kc(t) {
  return Op(t, $y);
}
function My(t) {
  const e = Un.get(t.template);
  return e ? e.engine(t) : new xy(t);
}
function $c(t) {
  return new Tp(t, My);
}
function Mc(t) {
  const e = kc(t);
  if (!e.ok) throw new Fi(e.issues, e.warnings);
  return $c(e.value);
}
function Uy(t) {
  const e = Mc(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const _y = `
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
  font-family: ${fo};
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
.rv-root text { font-family: ${fo}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${Va}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${R.frameTitle.size}px; font-weight: ${R.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${R.stubName.size}px; font-weight: ${R.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${R.label.size}px; font-weight: ${R.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${R.sublabel.size}px; font-weight: ${R.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${R.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${R.groupLabel.size}px; font-weight: ${R.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${R.edgeLabel.size}px; font-weight: ${R.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${R.badge.size}px; font-weight: ${R.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${R.title.size}px; font-weight: ${R.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${R.callout.size}px; font-weight: ${R.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function Sy(t) {
  return _y.replace(/PREFIX/g, t);
}
const _c = {
  maxScale: ce.maxScale,
  pad: ce.pad
};
function Sc(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function qs(t, e) {
  const n = t.rect, s = Math.max(1, e.width - 2 * e.pad), o = Math.max(1, e.height - e.top - 2 * e.pad), r = s / Math.max(1, n.width), i = o / Math.max(1, n.height), a = _c.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(r, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function zy(t, e, n, s) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const o = Sc(s), r = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: r };
  const a = o.x + e.zoom * (t.cx - e.cx) / (1 - i), c = o.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - o.x) / t.zoom + t.cx, h = (c - o.y) / t.zoom + t.cy;
  return { cx: l - (a - o.x) / r, cy: h - (c - o.y) / r, zoom: r };
}
function On(t, e) {
  const n = Sc(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function Ks(t, e, n, s) {
  const o = On(t, e);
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
class Ey {
  constructor(e, n, s) {
    this.doc = e, this.measure = s, this.root = T(e, "g", { class: "rv-hud" }, n), this.noteLayer = T(e, "g", {}, this.root), this.titleLayer = T(e, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(e, n) {
    const s = /* @__PURE__ */ new Set(), o = ac(n);
    for (const r of e) {
      s.add(r.key);
      let i = this.titles.get(r.key);
      if (!i) {
        const a = T(this.doc, "g", {}, this.titleLayer), c = T(this.doc, "rect", { class: "rv-title-rule", x: Ee.titleX, y: Ee.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new it(this.doc, a, "rv-title-text", R.title, this.measure) }, this.titles.set(r.key, i);
      }
      i.text.set(r.text, { x: Ee.titleX + 13, y: Ee.titleY, anchor: "start", width: o, line: R.title.line }), U(i.rule, "height", Math.max(1, i.text.lineCount()) * R.title.line - 4), X(i.root, r.opacity);
    }
    for (const [r, i] of this.titles)
      s.has(r) || (i.root.remove(), this.titles.delete(r));
  }
  noteSize(e, n = Ee.noteMax) {
    const s = Ge(e, R.callout, n, this.measure);
    let o = 0;
    for (const r of s) o = Math.max(o, this.measure.width(r, R.callout));
    return { width: Math.ceil(o) + 2 * Ee.notePadX, height: s.length * R.callout.line + 2 * Ee.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(e, n, s, o, r, i = []) {
    const a = ze.bigShare * r.width * r.height, c = i.filter((h) => h.width * h.height <= a);
    let l = null;
    return [Ee.noteMax, ...ze.narrower.filter((h) => h < Ee.noteMax)].forEach((h, u) => {
      if (l && l.score < ze.cover) return;
      const d = this.placeWrapped(e, h, n, s, o, r, c), f = d.score + u * ze.narrowCost;
      (!l || f < l.score) && (l = { score: f, placement: d.placement });
    }), l?.placement ?? { dx: 0, dy: 0, ...this.noteSize(e), wrap: Ee.noteMax };
  }
  placeWrapped(e, n, s, o, r, i, a) {
    const c = this.noteSize(e, n), l = c.width, h = c.height, u = s.x + s.width / 2, d = s.y + s.height / 2, f = ($) => Math.max(i.x, Math.min(i.x + i.width - l, $)), p = ($) => Math.max(i.y, Math.min(i.y + i.height - h, $)), m = [];
    for (const $ of ze.rings) {
      const E = Ee.noteGap + $;
      for (const S of ze.angles) {
        const z = Math.cos(S * Math.PI / 180), O = -Math.sin(S * Math.PI / 180), N = Math.min(
          Math.abs(z) > 1e-6 ? (s.width / 2 + E + l / 2) / Math.abs(z) : 1 / 0,
          Math.abs(O) > 1e-6 ? (s.height / 2 + E + h / 2) / Math.abs(O) : 1 / 0
        );
        m.push([f(u + z * N - l / 2), p(d + O * N - h / 2)]);
      }
    }
    const v = Math.min(ze.grid, Math.max(ze.gridMin, Math.round(Math.min(i.width, i.height) / ze.gridCells)));
    for (let $ = i.y; $ <= i.y + i.height - h; $ += v)
      for (let E = i.x; E <= i.x + i.width - l; E += v) m.push([E, $]);
    const b = ($) => sn($, s) >= 0.5 * Math.min($.width * $.height, s.width * s.height), k = o.rects.filter(($) => !b($)), M = [];
    for (const $ of o.lines)
      for (let E = 0; E + 1 < $.length; E++) {
        const S = $[E], z = $[E + 1];
        M.push([S.x, S.y, z.x, z.y]);
      }
    let y = m[0] ?? [u, d], w = 1 / 0;
    return m.forEach(([$, E], S) => {
      const z = { x: $, y: E, width: l, height: h }, O = Math.max($, Math.min(u, $ + l)), N = Math.max(E, Math.min(d, E + h)), ee = Math.max(s.x, Math.min(O, s.x + s.width)), W = Math.max(s.y, Math.min(N, s.y + s.height));
      let q = S * ze.order + Math.hypot(O - ee, N - W) * ze.length;
      sn(z, s) > 0 && (q += ze.forbid);
      for (const K of a) (sn(z, K) > 0 || sn(K, s) === 0 && xn(O, N, ee, W, K)) && (q += ze.forbid);
      for (const K of r) {
        if (q >= w) return;
        sn(z, K.bubble) > 0 && (q += ze.forbid), xn(O, N, ee, W, K.bubble) && (q += ze.forbid);
        const [Y, V, oe, ae] = K.leader;
        xn(Y, V, oe, ae, z) && (q += ze.forbid);
      }
      let he = 0, F = 0;
      for (const K of k) {
        if (q >= w) return;
        const Y = sn(z, K);
        Y > 0 && (he += Y, F++), xn(O, N, ee, W, K) && (q += ze.leaderText);
      }
      he > 0 && (q += ze.cover + F * ze.object + he * ze.area);
      for (const [K, Y, V, oe] of M) {
        if (q >= w) return;
        xn(K, Y, V, oe, z) && (q += ze.line);
      }
      q < w && (w = q, y = [$, E]);
    }), { score: w, placement: { dx: y[0] - u, dy: y[1] - d, width: l, height: h, wrap: n } };
  }
  leader(e, n) {
    const s = e.x + e.width / 2, o = e.y + e.height / 2, r = s + n.dx, i = o + n.dy, a = Math.max(r, Math.min(s, r + n.width)), c = Math.max(i, Math.min(o, i + n.height)), l = Math.max(e.x, Math.min(a, e.x + e.width)), h = Math.max(e.y, Math.min(c, e.y + e.height));
    return [a, c, l, h];
  }
  drawNote(e, n, s) {
    let o = this.notes.get(e.key);
    if (!o) {
      const f = T(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [k, M] of this.notes) ji(k, e.key) > 0 && (p === null || ji(k, this.keyOf(p)) < 0) && (p = M.root);
      this.noteLayer.insertBefore(f, p);
      const m = T(this.doc, "line", { class: "rv-note-leader" }, f), v = T(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), b = T(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: b, leader: m, dot: v, text: new it(this.doc, f, "rv-note-text", R.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, o);
    }
    const r = n.x + n.width / 2, i = n.y + n.height / 2, a = r + s.dx, c = i + s.dy;
    U(o.box, "x", a), U(o.box, "y", c), U(o.box, "width", s.width), U(o.box, "height", s.height), o.text.set(e.text, { x: a + Ee.notePadX, y: c + Ee.notePadY, anchor: "start", width: s.wrap + 1, line: R.callout.line });
    const l = Math.max(a, Math.min(r, a + s.width)), h = Math.max(c, Math.min(i, c + s.height)), u = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(h, n.y + n.height));
    return U(o.leader, "x1", l), U(o.leader, "y1", h), U(o.leader, "x2", u), U(o.leader, "y2", d), U(o.dot, "cx", u), U(o.dot, "cy", d), X(o.root, e.opacity), { x: a, y: c, width: s.width, height: s.height };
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
function ji(t, e) {
  const n = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const r = n[o], i = s[o];
    if (r !== i)
      return r === void 0 ? -1 : i === void 0 ? 1 : typeof r == "number" && typeof i == "number" ? r - i : String(r) < String(i) ? -1 : 1;
  }
  return 0;
}
function zc(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: Sm(t),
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
const Oy = ["light", "dark", "auto"], Ty = ["full", "reduced", "auto"], Li = ["step", "error", "select", "interact"], Ni = Gi([]);
let Py = 0;
const Ay = 16 / 9;
class or {
  constructor(e, n, s, o, r) {
    this.host = e, this.program = r ?? Mc(s);
    const i = o.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = Zi(o.theme ?? "auto"), this.motionSetting = Di(o.motion ?? "auto"), this.current = i, this.ready = new Promise((l) => {
      this.resolveReady = l;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++Py)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [Sy(this.prefix), ...[...Un.values()].map((l) => l.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(qa, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = T(a, "g", { class: "rv-stage" }, this.svg), this.hud = new Ey(a, this.svg, e.measure), this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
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
  timeline = Ni;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : Ay;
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
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : Ni, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    this.guard(), this.themeSetting = Zi(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = Di(e), this.applyMotion();
  }
  on(e, n) {
    if (this.guard(), !Li.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${Li.join(", ")}.`);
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
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), this.running && (this.t < Math.max(this.timeline.runEnd, jc(this.motion)) || n) && this.invalidate();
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
    return n === void 0 && (n = Cs(e.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(e.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: _c.pad };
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
    const o = e >= 0 ? this.program.at(e).step : -1, r = n.engine.frame(o, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(s.view, r, o, i), c = this.timeline.byId.get("scene"), l = e > 0 && c !== void 0 && this.t < c.start + c.duration, h = l ? rt(c, this.t) : 1, u = [...r.common.titles], d = [], f = l ? this.program.sceneOf(e - 1) : null;
    for (const [b, k] of this.views)
      b !== n.index && b !== f?.index && U(k.view.element, "visibility", "hidden");
    if (f && f.index !== n.index) {
      const b = this.views.get(f.index);
      if (b) {
        const k = this.program.at(e - 1).step, M = f.engine.leaving(k, this.t, this.motion), y = this.viewport(f), w = qs(b.view.bounds(M.common.camera.to, { step: k, frame: M }), y);
        this.place(b, w, 1, y), U(b.view.element, "visibility", null), X(b.view.element, 1 - h), b.view.draw(M, { zoom: w.zoom, fromZoom: w.zoom, toZoom: w.zoom, p: 1 }), u.push(...M.common.titles.map(($) => ({ ...$, opacity: $.opacity * (1 - h) })));
        for (const $ of M.common.callouts) d.push({ frame: { ...$, opacity: $.opacity * (1 - h) }, placed: b, at: { step: k, frame: M }, camera: w, target: w, viewport: y });
      }
    }
    const p = r.common.camera.p, m = this.running && !l && r.common.camera.fade >= 1 && p > 0 && p < 1, v = m ? a.from : a.view;
    this.place(s, v, r.common.camera.fade, i), this.composite(m ? { from: a.from, view: a.view, viewport: i } : null), U(s.view.element, "visibility", null), X(s.view.element, h), s.view.draw(r, { zoom: v.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p }), this.crossFade(s, a.from, r.common.camera.fade, i), this.hud.drawTitles(u, this.width);
    for (const b of r.common.callouts) {
      const k = b.step === o ? a.to : a.from;
      d.push({ frame: b, placed: s, at: { step: o, frame: r }, camera: a.view, target: k, viewport: i });
    }
    return this.drawNotes(d), r.loops === !0;
  }
  cameraFor(e, n, s, o) {
    const r = n.common.camera, i = qs(e.bounds(r.from, { step: s - 1, frame: n }), o), a = qs(e.bounds(r.to, { step: s, frame: n }), o);
    return { view: zy(i, a, r.p, o), from: i, to: a };
  }
  place(e, n, s, o) {
    const r = On(n, o);
    U(e.view.world, "transform", Xe(r.x, r.y, r.scale)), X(e.view.world, Math.min(1, Math.max(0, s))), s >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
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
      const o = On(e.from, e.viewport), r = On(e.view, e.viewport), i = r.scale / o.scale, a = r.x - i * o.x, c = r.y - i * o.y;
      n = `translate(${x(a)}px, ${x(c)}px) scale(${String(Math.round(i * 1e6) / 1e6)})`, s = Xe(-a / i, -c / i, 1 / i);
    }
    U(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(e, n, s, o) {
    if (s >= 1) return;
    const r = e.view.content.cloneNode(!0), i = On(n, o), a = T(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: Xe(i.x, i.y, i.scale) });
    X(a, 1 - s), a.appendChild(r), e.snapshot ? e.snapshot.replaceWith(a) : e.view.element.insertBefore(a, e.view.world), e.snapshot = a;
  }
  placementsFor(e, n, s, o) {
    const r = `${String(e.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(r);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(r, a);
    const c = n >= 0 ? e.scene.scene.steps[n] : void 0, l = c?.callout ?? [];
    if (l.length === 0) return a;
    const h = e.view, u = { step: n, frame: null }, d = (k) => {
      const M = Ks(s, o, k.x, k.y);
      return { x: M.x, y: M.y, width: k.width * s.zoom, height: k.height * s.zoom };
    }, f = h.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((k) => k.map((M) => Ks(s, o, M.x, M.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, Ee.titleMax + 40), height: Ee.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, v = [], b = (c?.focus ?? []).flatMap((k) => {
      const M = h.anchor(k, u);
      return M ? [d(M)] : [];
    });
    return l.forEach((k, M) => {
      const y = h.anchor(k.at, u);
      if (!y) return;
      const w = d(y), $ = this.hud.place(k.text, w, p, v, m, b);
      v.push({ bubble: { x: w.x + w.width / 2 + $.dx, y: w.y + w.height / 2 + $.dy, width: $.width, height: $.height }, leader: this.hud.leader(w, $) }), a.set(`callout:${String(n)}:${String(M)}`, $);
    }), a;
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const s of e) {
      const o = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), r = s.placed.view.anchor(s.frame.at, s.at);
      if (!o || !r) continue;
      const i = Ks(s.camera, s.viewport, r.x, r.y);
      this.hud.drawNote(s.frame, { x: i.x, y: i.y, width: r.width * s.camera.zoom, height: r.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function Zi(t) {
  if (!Oy.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function Di(t) {
  if (!Ty.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function Ry(t, e, n, s) {
  if (!(t instanceof or)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, s);
}
function Iy(t, e, n, s = {}) {
  return new or(t, e, n, s, $c(n));
}
function Cy(t, e, n, s = {}) {
  return new or(t, e, n, s);
}
function Hy(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return Cy(zc(t.ownerDocument), t, e, n);
}
const jy = 900;
function Ys(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function Xs() {
  return [...Un.keys()];
}
function Ly(t) {
  const e = [];
  if (!Ys(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${ke(Xs())}.` });
  else if (!Un.has(n)) {
    const s = Es.includes(n), o = s ? void 0 : at(n, Xs());
    e.push({
      path: "template",
      message: s ? `The template ${Z(n)} is not drawn by this build of the library.` : `Unknown template ${Z(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${ke(Xs())}.`
    });
  }
  if (!Ys(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in t.data && e.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(t))
    Dy.has(s) || e.push({ path: Dn([s]), message: `A visual has no field ${Z(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${Z(s)} into "data" if it belongs to the scene, or remove it.` });
  return Ys(t.data) && "scenes" in t.data && e.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), e;
}
function Ny(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const Zy = /* @__PURE__ */ new Set(["template", "steps"]), Dy = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function Fy(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", s = e?.[2] ?? "";
  return Zy.has(n) ? t : n === "" ? `data${t}` : `data.${n}${s}`;
}
function Qs(t) {
  return t.map((e) => ({ ...e, path: Fy(e.path) }));
}
function Gy(t) {
  const e = Ly(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = kc(Ny(t));
  return n.ok ? { ok: !0, value: n.value, warnings: Qs(n.warnings) } : { ok: !1, issues: Qs(n.issues), warnings: Qs(n.warnings) };
}
function Wy(t, e, n, s) {
  const o = Gy(n);
  if (!o.ok) throw new Fi(o.issues, o.warnings);
  const r = s.theme, i = Iy(t, e, o.value, { theme: r, step: -1 }), a = s.fullLength === !0 ? null : jy;
  return {
    viz: i,
    goTo(c, l) {
      Ry(i, c, l.animate, a);
    },
    destroy() {
      i.destroy();
    }
  };
}
function By(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return Wy(zc(t.ownerDocument), t, e, n);
}
export {
  Fi as VizValidationError,
  Hy as createViz,
  Uy as listSteps,
  By as mount,
  kc as validateScene,
  Gy as validateVisual
};
