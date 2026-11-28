const Xa = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function ps(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : Xa.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class uo {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], s = []) {
    this.prefix = e, this.errors = n, this.warnings = s;
  }
  error(e, n, s) {
    this.errors.push(No([...this.prefix, ...e], n, s));
  }
  warn(e, n, s) {
    this.warnings.push(No([...this.prefix, ...e], n, s));
  }
  child(e) {
    return new uo([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function No(t, e, n) {
  const s = { path: ps(t), message: e };
  return n !== void 0 && (s.hint = n), s;
}
class ai extends Error {
  issues;
  warnings;
  constructor(e, n = []) {
    const s = e[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", r = e.length > 1 ? ` (and ${e.length - 1} more)` : "";
    super(`Invalid visual. ${o}${r}`), this.name = "VizValidationError", this.issues = e, this.warnings = n;
  }
}
function Qa(t, e) {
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
function je(t) {
  return t > 0 ? t >= 1 ? 1 : t : 0;
}
function Ue(t, e, n) {
  return t + (e - t) * n;
}
function ot(t, e, n) {
  return { from: t, to: e, p: t === e ? 1 : n };
}
const ec = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], tc = ["insert", "update", "delete", "addColumn", "removeColumn"], be = {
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
function ho(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of ec) e.set(s, n++);
  for (const s of t) e.has(s) || e.set(s, n++);
  for (const s of tc) e.set(s, n);
  return n++, e.set("scene", n), e;
}
const nc = ho();
function ci(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), s = e.motion ?? "full", o = e.kinds ?? nc, r = t.some((b) => b.timing.at === "lead") ? be.lead : 0, i = t.some((b) => b.kind === "appear") ? r + be.main : r, a = /* @__PURE__ */ new Map();
  let c = i, l = i, u = i, h = !0;
  for (const b of t) {
    const w = b.timing;
    switch (w.at) {
      case "lead":
        a.set(b.id, { seed: b, start: 0, duration: be.lead });
        break;
      case "t0":
        a.set(b.id, { seed: b, start: r, duration: w.duration });
        break;
      case "t1":
        a.set(b.id, { seed: b, start: i, duration: w.duration });
        break;
      case "mover":
        a.set(b.id, { seed: b, start: i, duration: w.segments.reduce((x, S) => x + S.duration, 0) });
        break;
      case "message":
        a.set(b.id, { seed: b, start: c, duration: w.duration }), c += w.duration;
        break;
      case "packet":
        !h && !w.withPrevious && (l = u), h = !1, a.set(b.id, { seed: b, start: l, duration: w.duration }), u = Math.max(u, l + w.duration);
        break;
    }
  }
  for (const [b, w] of n) {
    const x = a.get(b);
    x && (x.start = w);
  }
  const d = /* @__PURE__ */ new Map(), f = (b, w) => {
    b !== null && d.set(b, Math.min(d.get(b) ?? 1 / 0, w));
  };
  for (const b of a.values()) {
    const w = b.seed.timing;
    if (w.at === "packet" && f(w.arrives, b.start + b.duration), w.at === "mover") {
      let x = b.start;
      for (const S of w.segments) {
        x += S.duration;
        for (const _ of S.arrives) f(_, x);
      }
      f(w.self, b.start + b.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const b of a.values()) {
    const w = b.seed.waitFor;
    if (w === void 0) continue;
    const x = d.get(w);
    x !== void 0 && (p.add(b.seed.id), b.duration = be.wait, n.has(b.seed.id) || (b.start = x));
  }
  if (s === "reduced")
    for (const b of a.values())
      !n.has(b.seed.id) && (b.seed.timing.at === "message" || p.has(b.seed.id)) && (b.start = r), b.duration = be.reduced;
  const m = (b) => o.get(b.kind) ?? 1e3, y = [...a.values()].sort((b, w) => b.start - w.start || m(b.seed) - m(w.seed) || b.seed.stepOrder - w.seed.stepOrder || b.seed.sceneOrder - w.seed.sceneOrder || sc(b.seed.id, w.seed.id)).map((b) => ({ id: b.seed.id, kind: b.seed.kind, targets: [...b.seed.targets], start: b.start, duration: b.duration }));
  let v = 0, k = 1 / 0, M = -1 / 0;
  for (const b of y)
    v = Math.max(v, b.start + b.duration), a.get(b.id)?.seed.timing.at === "packet" && (k = Math.min(k, b.start), M = Math.max(M, b.start + b.duration));
  return {
    motion: s,
    actions: y,
    byId: new Map(y.map((b) => [b.id, b])),
    runEnd: v,
    t0: r,
    t1: i,
    waiting: p,
    packetSpan: k === 1 / 0 ? null : { p0: k, p1: M }
  };
}
function sc(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function ft(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : je((e - t.start) / t.duration) : 1;
}
function oc(t, e, n) {
  const s = t.runEnd, o = e.start + e.duration;
  if (n < s || t.packetSpan === null)
    return n >= e.start && n < o ? (n - e.start) / e.duration : null;
  const { p0: r, p1: i } = t.packetSpan, a = s + be.pause;
  if (n < a) return null;
  const c = i - r + be.pause, l = Math.floor((n - a) / c), u = n - (a + l * c), h = e.start - r;
  return u >= h && u < h + e.duration ? (u - h) / e.duration : null;
}
function rc(t) {
  return t === "reduced" ? be.reduced : be.leave;
}
function zn(t, e) {
  return 1 - je(t / (e === "reduced" ? be.reduced : be.leave));
}
const W = {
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
}, Xe = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function Fs(t) {
  const e = Object.values(t).filter((s) => typeof s == "number");
  return Object.entries(t).filter(([s, o]) => e.indexOf(+s) === -1).map(([s, o]) => o);
}
function Zo(t, e = "|") {
  return t.map((n) => pi(n)).join(e);
}
function Us(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class ic {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function fo(t) {
  return new ic(t);
}
function ac(t) {
  return t == null;
}
function po(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function cc(t, e) {
  const n = t / e, s = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < o ? 0 : n - s;
}
function Rt(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function li(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function xt(t) {
  return li(t._zod.def) ?? t._zod.def.shape;
}
function ui(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const s = n();
      return Rt(this, e, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function hi(t, e, n) {
  e in t ? Rt(t, e, n) : t[e] = n;
}
function Dt(t, e, n, s) {
  const o = xt(e);
  for (const r of n) {
    const i = Object.getOwnPropertyDescriptor(o, r);
    i.enumerable && (i.get ? ui(t, r, () => {
      const a = e._zod.def.shape[r];
      return s ? s(a, r) : a;
    }) : hi(t, r, s ? s(i.value, r) : i.value));
  }
}
function lc(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.enumerable && (s.get ? ui(t, n, () => e[n]) : hi(t, n, s.value));
  }
}
function Ve(...t) {
  const e = {};
  for (const n of t) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(e, s);
  }
  return Object.defineProperties({}, e);
}
function uc(t) {
  return JSON.stringify(t);
}
function hc(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const di = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function es(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const dc = /* @__PURE__ */ fo(() => {
  if (ct.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function Qt(t) {
  if (es(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(es(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function fi(t) {
  return Qt(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const fc = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function en(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function jt(t, e, n) {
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
function pi(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function pc(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const mi = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, mc = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function gc(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const r = {};
  return Dt(r, t, ms(t, e)), jt(t, Ve(n, { shape: r, checks: [] }));
}
function ms(t, e) {
  const n = xt(t), s = [];
  for (const o of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    e[o] && s.push(o);
  }
  return s;
}
function bc(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const r = new Set(ms(t, e)), i = {};
  return Dt(i, t, Reflect.ownKeys(xt(t)).filter((a) => !r.has(a))), jt(t, Ve(n, { shape: i, checks: [] }));
}
function vc(t, e) {
  if (!Qt(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const o = xt(t);
    for (const r of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(o, r) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return jt(t, Ve(t._zod.def, { shape: gi(t, e) }));
}
function gi(t, e) {
  const n = {};
  return Dt(n, t, Reflect.ownKeys(xt(t))), lc(n, e), n;
}
function yc(t, e) {
  if (!Qt(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return jt(t, Ve(t._zod.def, { shape: gi(t, e) }));
}
function wc(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  Dt(n, t, Reflect.ownKeys(xt(t))), Dt(n, e, Reflect.ownKeys(xt(e)));
  const s = Ve(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return jt(t, s);
}
function Lo(t, e, n, s = "partial") {
  const r = e._zod.def.checks;
  if (r && r.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(ms(e, n)) : void 0, c = {};
  return Dt(c, e, Reflect.ownKeys(xt(e)), t && ((l, u) => a && !a.has(u) ? l : new t({ type: "optional", innerType: l }))), jt(e, Ve(e._zod.def, { shape: c, checks: [] }));
}
function xc(t, e, n) {
  const s = n ? new Set(ms(e, n)) : void 0, o = {};
  return Dt(o, e, Reflect.ownKeys(xt(e)), (r, i) => (
    // overwrite with non-optional
    s && !s.has(i) ? r : new t({ type: "nonoptional", innerType: r })
  )), jt(e, Ve(e._zod.def, { shape: o }));
}
function bt(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function kc(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function Yt(t, e) {
  return e.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(t), n;
  });
}
function un(t) {
  return typeof t == "string" ? t : t?.message;
}
function Do(t) {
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
function Ws(t, e, n) {
  var s;
  for (let o = e; o < t.length; o++)
    (s = t[o]).schema ?? (s.schema = n);
}
function Pt(t, e, n) {
  var s;
  const o = t.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = t).schema ?? (s.schema = t.inst) : t.schema = t.inst);
  const r = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : un(t.inst?._zod.def?.error?.(t)) ?? un(r?.(t)) ?? un(e?.error?.(t)) ?? un(n.customError?.(t)) ?? un(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const $c = /[\uD800-\uDBFF]/;
function mo(t) {
  const e = t.length;
  if (!$c.test(t))
    return e;
  let n = e;
  for (let s = 0; s < e - 1; s++)
    (t.charCodeAt(s) & 64512) === 55296 && (t.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function go(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function Mc(t) {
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
function En(...t) {
  const [e, n, s] = t;
  return typeof e == "string" ? {
    message: e,
    code: "custom",
    input: n,
    inst: s
  } : { ...e };
}
function _c(t, e) {
  for (const n in e) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.get ? Object.defineProperty(t, n, { ...s, enumerable: !1 }) : Sc(t, n, s.value);
  }
}
function It(t, e, n, s = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function bi(t, e, n) {
  return It(t, e, n, !1);
}
function vi(t, e) {
  for (const n in t) {
    const s = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return It(this, n, s(this));
      },
      set(o) {
        It(this, n, o);
      }
    });
  }
  return e;
}
function Sc(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : It(this, e, n.bind(this));
    },
    set(s) {
      It(this, e, s);
    }
  });
}
function zc(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let Ms, zt = !1;
const Ec = {
  configurable: !0,
  get() {
    zt = !0;
  }
};
function de(t, e, n) {
  const s = Object.getPrototypeOf(t._zod);
  if (e in s && Ms !== t._zod) {
    Ms = void 0;
    return;
  }
  Ms = t._zod, Object.defineProperty(s, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, Ec);
      const o = zt;
      zt = !1;
      try {
        const r = n(this);
        return zt ? delete this[e] : Object.defineProperty(this, e, { configurable: !0, writable: !0, value: r }), zt = zt || o, r;
      } catch (r) {
        throw delete this[e], zt = zt || o, r;
      }
    },
    set(o) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, value: o });
    }
  });
}
function Oc(t, e, n, s) {
  const o = zc(t, e);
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
const Tc = "~constantCatch";
function Pc(t) {
  const e = () => t;
  return e[Tc] = !0, e;
}
var Fo;
const _s = { value: void 0, enumerable: !1 };
let Uo = "captureStackTrace" in Error ? Error : null;
function Ic(t) {
  const e = Uo;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return Uo = null, new t();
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
function O(t, e, n, s) {
  const o = {};
  function r(d) {
    this.def = d, this.constr = h, this.traits = /* @__PURE__ */ new Set();
  }
  r.prototype = o;
  const i = n, a = i && /* @__PURE__ */ new WeakSet();
  function c(d, f) {
    if (d._zod) {
      if (d._zod.traits.has(t))
        return;
    } else {
      _s.value = new r(f);
      try {
        Object.defineProperty(d, "_zod", _s);
      } finally {
        _s.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, f), a) {
      const m = Object.getPrototypeOf(d), y = d._zod.constr.prototype;
      let v = m;
      for (; v && v !== y; )
        v = Object.getPrototypeOf(v);
      const k = v ?? m;
      a.has(k) || (a.add(k), _c(k, i));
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
    const f = s?.Parent ? Ic(u) : this;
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
class Lt extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class yi extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(Fo = globalThis).__zod_globalConfig ?? (Fo.__zod_globalConfig = {});
const ct = globalThis.__zod_globalConfig;
function pt(t) {
  return t && Object.assign(ct, t), ct;
}
function Ac() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, Us, 2)), t.message;
}
function Rc(t) {
  this._zod.message = t;
}
const jc = {
  get: Ac,
  set: Rc,
  enumerable: !0,
  configurable: !0
}, Ss = { value: void 0, enumerable: !1 }, Wo = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Cc = (t, e) => {
  t.name = "$ZodError", Ss.value = e, Object.defineProperty(t, "issues", Ss), Ss.value = void 0, Object.defineProperty(t, "message", jc);
  const n = Object.getPrototypeOf(t);
  Wo.has(n) || (Wo.add(n), Object.defineProperty(n, "toString", {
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
}, Nc = O("$ZodError", Cc);
function Zc(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function Lc(t, e = (n) => n.message) {
  const n = {}, s = [];
  for (const o of t.issues)
    o.path.length > 0 ? Zc(n, o.path[0], () => []).push(e(o)) : s.push(e(o));
  return { formErrors: s, fieldErrors: n };
}
function Dc(t, e = (n) => n.message) {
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
function gs(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const bo = (t) => {
  const e = (n, s, o, r) => {
    const i = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise)
      throw new Lt();
    if (a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => Pt(l, i, pt())));
      throw di(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, vo = (t) => {
  const e = async (n, s, o, r) => {
    const i = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => Pt(l, i, pt())));
      throw di(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, yo = (t) => (e, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, r = e._zod.run({ value: n, issues: [] }, o);
  if (r instanceof Promise)
    throw new Lt();
  return r.issues.length ? wi(t, r.issues, o) : { success: !0, data: r.value };
};
function wi(t, e, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new t(e.map((o) => Pt(o, n, pt()))), e = void 0, n = void 0), s;
    },
    set error(o) {
      s = o, e = void 0, n = void 0;
    }
  };
}
const wo = (t) => async (e, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let r = e._zod.run({ value: n, issues: [] }, o);
  return r instanceof Promise && (r = await r), r.issues.length ? wi(t, r.issues, o) : { success: !0, data: r.value };
}, Fc = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), Uc = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Wc = ((t, e, n) => {
  const s = t._zod.bag.validator;
  if (s !== void 0) {
    if (s(e) !== Fc)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return Gc(t, e, n);
});
function Gc(t, e, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = t._zod.bag.fallbackRun;
  let r;
  if (o ? (s[Uc] = !0, r = o({ value: e, issues: [] }, s)) : r = t._zod.run({ value: e, issues: [] }, s), r instanceof Promise)
    throw new Lt();
  return r.issues.length === 0;
}
const Hc = async (t, e, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = t._zod.run({ value: e, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, Bc = (t) => {
  const e = bo(t), n = (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return e(s, o, a, gs(n, i));
  };
  return n;
}, Vc = (t) => {
  const e = bo(t), n = (s, o, r, i) => e(s, o, r, gs(n, i));
  return n;
}, Jc = (t) => {
  const e = vo(t), n = async (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return await e(s, o, a, gs(n, i));
  };
  return n;
}, Kc = (t) => {
  const e = vo(t), n = async (s, o, r, i) => await e(s, o, r, gs(n, i));
  return n;
}, Yc = (t) => (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return yo(t)(e, n, o);
}, qc = (t) => (e, n, s) => yo(t)(e, n, s), Xc = (t) => async (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return wo(t)(e, n, o);
}, Qc = (t) => async (e, n, s) => wo(t)(e, n, s), el = /^[cC][0-9a-z]{6,}$/, tl = /^[0-9a-z]+$/, nl = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, sl = /^[0-9a-vA-V]{20}$/, ol = /^[A-Za-z0-9]{27}$/, rl = /^[a-zA-Z0-9_-]{21}$/;
function il(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const al = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, cl = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, Go = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, ll = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, ul = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function hl() {
  return new RegExp(ul, "u");
}
const dl = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, fl = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, pl = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, ml = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, gl = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, bl = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, vl = /^https?$/, yl = /^\+[1-9]\d{6,14}$/, xi = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function wl(t) {
  return new RegExp(`^${t}$`);
}
const xl = /* @__PURE__ */ wl(xi);
function Gs(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function kl(t) {
  return new RegExp(`^${Gs(t)}$`);
}
function $l(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${Gs({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, s = t.local ? `${n}|${Gs({ precision: t.precision })}` : n;
  return new RegExp(`^${xi}T(?:${s})$`);
}
const Ml = /^[\s\S]{0,}$/, _l = /^-?\d+$/, xo = /^-?\d+(?:\.\d+)?$/, Sl = /^(?:true|false)$/i, zl = /^[^A-Z]*$/, El = /^[^a-z]*$/, He = /* @__PURE__ */ O("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), ko = (t) => {
  const e = t.value;
  return !ac(e) && e.length !== void 0;
}, ts = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, ki = /* @__PURE__ */ O("$ZodCheckLessThan", (t, e) => {
  He.init(t, e);
  const n = ts[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value <= e.value : s.value < e.value) || s.issues.push({
      origin: ts[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), $i = /* @__PURE__ */ O("$ZodCheckGreaterThan", (t, e) => {
  He.init(t, e);
  const n = ts[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value >= e.value : s.value > e.value) || s.issues.push({
      origin: ts[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), Ol = /* @__PURE__ */ O("$ZodCheckMultipleOf", (t, e) => {
  He.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : cc(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Tl = /* @__PURE__ */ O("$ZodCheckNumberFormat", (t, e) => {
  He.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), s = n ? "int" : "number", [o, r] = mi[e.format];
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
}), Pl = /* @__PURE__ */ O("$ZodCheckMaxLength", (t, e) => {
  var n;
  He.init(t, e), (n = t._zod.def).when ?? (n.when = ko), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r > e.maximum ? mo(o) : r) <= e.maximum)
      return;
    const a = go(o);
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
}), Il = /* @__PURE__ */ O("$ZodCheckMinLength", (t, e) => {
  var n;
  He.init(t, e), (n = t._zod.def).when ?? (n.when = ko), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r >= e.minimum && r < e.minimum * 2 ? mo(o) : r) >= e.minimum)
      return;
    const a = go(o);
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
}), Al = /* @__PURE__ */ O("$ZodCheckLengthEquals", (t, e) => {
  var n;
  He.init(t, e), (n = t._zod.def).when ?? (n.when = ko), t._zod.check = (s) => {
    const o = s.value, r = o.length, i = typeof o == "string" && r >= e.length && r <= e.length * 2 ? mo(o) : r;
    if (i === e.length)
      return;
    const a = go(o), c = i > e.length;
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
}), bs = /* @__PURE__ */ O("$ZodCheckStringFormat", (t, e) => {
  var n, s;
  He.init(t, e), e.pattern ? (n = t._zod).check ?? (n.check = (o) => {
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
}), Rl = /* @__PURE__ */ O("$ZodCheckRegex", (t, e) => {
  bs.init(t, e), t._zod.check = (n) => {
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
}), jl = /* @__PURE__ */ O("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = zl), bs.init(t, e);
}), Cl = /* @__PURE__ */ O("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = El), bs.init(t, e);
}), Nl = /* @__PURE__ */ O("$ZodCheckIncludes", (t, e) => {
  He.init(t, e);
  const n = en(e.includes), s = new RegExp(typeof e.position == "number" ? `^.{${e.position},}${n}` : n);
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
}), Zl = /* @__PURE__ */ O("$ZodCheckStartsWith", (t, e) => {
  He.init(t, e);
  const n = new RegExp(`^${en(e.prefix)}.*`);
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
}), Ll = /* @__PURE__ */ O("$ZodCheckEndsWith", (t, e) => {
  He.init(t, e);
  const n = new RegExp(`.*${en(e.suffix)}$`);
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
}), Dl = /* @__PURE__ */ O("$ZodCheckOverwrite", (t, e) => {
  He.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class Fl {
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
const Ul = {
  major: 4,
  minor: 6,
  patch: 7
}, ye = /* @__PURE__ */ O("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = Ul;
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
      let u = bt(a), h;
      for (const d of c) {
        if (d._zod.def.when) {
          if (kc(a) || !d._zod.def.when(a))
            continue;
        } else if (u)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new Lt();
        if (h || p instanceof Promise)
          h = (h ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (Ws(a.issues, f, t), u || (u = bt(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          Ws(a.issues, f, t), u || (u = bt(a, f));
        }
      }
      return h ? h.then(() => a) : a;
    }, i = (a, c, l) => {
      if (bt(a))
        return a.aborted = !0, a;
      const u = r(c, o, l);
      if (u instanceof Promise) {
        if (l.async === !1)
          throw new Lt();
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
          throw new Lt();
        return l.then((u) => r(u, o, c));
      }
      return r(l, o, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return bi(this, "~standard", _i(this));
  },
  set "~standard"(t) {
    It(this, "~standard", t);
  }
}), Mi = (t, e) => t.issues.length ? { issues: t.issues.map((n) => Pt(n, e, pt())) } : { value: t.value };
async function Wl(t, e) {
  const n = { async: !0 };
  return Mi(await t._zod.run({ value: e, issues: [] }, n), n);
}
function _i(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const s = t._zod.run({ value: e, issues: [] }, n);
        if (!(s instanceof Promise))
          return Mi(s, n);
      } catch {
      }
      return Wl(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const $o = /* @__PURE__ */ O("$ZodString", (t, e) => {
  ye.init(t, e), t._zod.pattern = e.pattern ?? Ml, t._zod.parse = (n, s) => {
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
}), ve = /* @__PURE__ */ O("$ZodStringFormat", (t, e) => {
  bs.init(t, e), $o.init(t, e);
}), Gl = /* @__PURE__ */ O("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = cl), ve.init(t, e);
}), Hl = /* @__PURE__ */ O("$ZodUUID", (t, e) => {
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
    e.pattern ?? (e.pattern = Go(s));
  } else
    e.pattern ?? (e.pattern = Go());
  ve.init(t, e);
}), Bl = /* @__PURE__ */ O("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = ll), ve.init(t, e);
}), Si = 1, ns = 2;
function zi(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function Vl(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? zi(t) || ns : Jl(t, e);
}
function Jl(t, e) {
  if (!e.normalize && e.protocol?.source === vl.source && !/^https?:\/\//i.test(t))
    return Si;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? ns;
    }
    return new URL(t);
  } catch {
    return ns;
  }
}
const Kl = /[\t\n\r]/g;
function Ho(t) {
  return t.replace(Kl, "");
}
function Yl(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function ql(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const Xl = /* @__PURE__ */ O("$ZodURL", (t, e) => {
  ve.init(t, e), t._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = Vl(s, e);
      if (o === Si) {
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
      if (o === ns) {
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
        n.value = Ho(s);
        return;
      }
      e.hostname && !Yl(o, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !ql(o, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? o.href : Ho(s);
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
}), Ql = /* @__PURE__ */ O("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = hl()), ve.init(t, e);
}), eu = /* @__PURE__ */ O("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? rl : il(e.length)), ve.init(t, e);
}), tu = /* @__PURE__ */ O("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = el), ve.init(t, e);
}), nu = /* @__PURE__ */ O("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = tl), ve.init(t, e);
}), su = /* @__PURE__ */ O("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = nl), ve.init(t, e);
}), ou = /* @__PURE__ */ O("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = sl), ve.init(t, e);
}), ru = /* @__PURE__ */ O("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = ol), ve.init(t, e);
}), iu = /* @__PURE__ */ O("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = $l(e)), ve.init(t, e);
}), au = /* @__PURE__ */ O("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = xl), ve.init(t, e);
}), cu = /* @__PURE__ */ O("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = kl(e)), ve.init(t, e);
}), lu = /* @__PURE__ */ O("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = al), ve.init(t, e);
}), uu = /* @__PURE__ */ O("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = dl), ve.init(t, e);
}), hu = /^[0-9a-fA-F:.]+$/;
function Ei(t) {
  return hu.test(t) ? zi(`http://[${t}]`) : !1;
}
const du = /* @__PURE__ */ O("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = fl), ve.init(t, e), t._zod.check = (n) => {
    Ei(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), fu = /* @__PURE__ */ O("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = pl), ve.init(t, e);
});
function pu(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, s] = e;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : Ei(n);
}
const mu = /* @__PURE__ */ O("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = ml), ve.init(t, e), t._zod.check = (n) => {
    pu(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function Oi(t) {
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
const Ti = /^[0-9a-zA-Z+/]*={0,2}$/, gu = /* @__PURE__ */ O("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = Ti), ve.init(t, e), t._zod.check = (n) => {
    Oi(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Mo = /^[A-Za-z0-9_-]*$/;
function bu(t) {
  if (!Mo.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return Oi(n);
}
const vu = /* @__PURE__ */ O("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = Mo), ve.init(t, e), t._zod.check = (n) => {
    bu(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), yu = /* @__PURE__ */ O("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = yl), ve.init(t, e);
});
function wu(t, e = null) {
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
const xu = /* @__PURE__ */ O("$ZodJWT", (t, e) => {
  ve.init(t, e), t._zod.check = (n) => {
    wu(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Pi = /* @__PURE__ */ O("$ZodNumber", (t, e) => {
  ye.init(t, e), t._zod.pattern = xo, t._zod.parse = (n, s) => {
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
}), ku = /* @__PURE__ */ O("$ZodNumberFormat", (t, e) => {
  Tl.init(t, e), Pi.init(t, e);
}), $u = /* @__PURE__ */ O("$ZodBoolean", (t, e) => {
  ye.init(t, e), t._zod.pattern = Sl, t._zod.parse = (n, s) => {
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
}), Mu = /* @__PURE__ */ O("$ZodUnknown", (t, e) => {
  ye.init(t, e), t._zod.parse = (n) => n;
}), _u = /* @__PURE__ */ O("$ZodNever", (t, e) => {
  ye.init(t, e), t._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function Su(t, e) {
  const n = Do(t._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((r) => r[0])), o = t._zod.parse;
  t._zod.parse = (r, i) => {
    const a = e(r.value);
    if (a > s && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of Do(t._zod.def.checks))
        if (a > c && l._zod.def.when(r)) {
          const u = r.issues.length;
          return l._zod.check(r), r.issues[u].continue = !1, Ws(r.issues, u, t), r;
        }
    }
    return o(r, i);
  };
}
const zu = (t) => Array.isArray(t) ? t.length : -1;
function Bo(t, e, n) {
  t.issues.length && e.issues.push(...Yt(n, t.issues)), e.value[n] = t.value;
}
const Eu = /* @__PURE__ */ O("$ZodArray", (t, e) => {
  ye.init(t, e);
  const n = ct.memoizer;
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
      const l = r[c], u = e.element._zod.run({
        value: l,
        issues: []
      }, o);
      if (u instanceof Promise)
        i.push(u.then((h) => Bo(h, s, c)));
      else if (Bo(u, s, c), a && u.issues.length !== 0 && bt(u))
        break;
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  }, Su(t, zu);
});
function ss(t, e, n, s, o, r) {
  const i = n in s, a = r === "optional";
  if (!(!i && a && o === "optional")) {
    if (t.issues.length) {
      if (o !== void 0 && a && !i)
        return;
      e.issues.push(...Yt(n, t.issues));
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
const Ou = [];
function Ii(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), s = n.length ? n : Ou, o = s.length ? [...e, ...s] : e;
  for (const i of o)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const r = pc(t.shape);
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
function Ai(t, e, n, s, o, r, i) {
  const a = [], c = o.keySet, l = o.catchall._zod, u = l.def.type, h = l.optin, d = l.optout;
  let f = 0;
  for (const p in e) {
    if (i && n.issues.length !== f) {
      if (bt(n, f))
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
    m instanceof Promise ? t.push(m.then((y) => ss(y, n, p, e, h, d))) : ss(m, n, p, e, h, d);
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
const Tu = /* @__PURE__ */ O("$ZodObject", (t, e) => {
  ye.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), s = n?.get ? n.get.raw : e.shape ?? {};
  if (s) {
    const l = () => {
      const u = { ...s };
      return Object.defineProperty(e, "shape", { value: u }), l.raw = u, u;
    };
    l.raw = s, Object.defineProperty(e, "shape", { get: l });
  }
  const o = fo(() => Ii(e));
  de(t, "propValues", (l) => {
    const u = l.def.shape, h = {};
    for (const d in u) {
      const f = u[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(h, d) || Rt(h, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          h[d].add(p);
        f.optin !== void 0 && h[d].add(void 0);
      }
    }
    return h;
  });
  const r = es, i = e.catchall;
  let a;
  const c = ct.memoizer;
  c?.attach(t), t._zod.parse = (l, u) => {
    a ?? (a = o.value);
    const h = l.value;
    if (!r(h))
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
        if (bt(l, m))
          break;
        m = l.issues.length;
      }
      if (y === "__proto__")
        continue;
      const v = f[y], k = v._zod.optin, M = v._zod.optout, b = v._zod.run({ value: h[y], issues: [] }, u);
      b instanceof Promise ? d.push(b.then((w) => ss(w, l, y, h, k, M))) : ss(b, l, y, h, k, M);
    }
    return i ? Ai(d, h, l, u, o.value, t, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), Pu = /* @__PURE__ */ O("$ZodObjectJIT", (t, e) => {
  Tu.init(t, e);
  const n = t._zod.parse, s = fo(() => Ii(e)), o = ct.memoizer, r = (f) => {
    const p = s.value, m = p.symbolKeys, y = new Fl(["payload", "ctx"], { shape: f, inst: t, memo: o, syms: m }), v = (w) => `shape[${w}]._zod.run({ value: input[${w}], issues: [] }, ctx)`, k = (w, x) => `
          let ${w}_ab = false;
          for (let i = 0; i < ${w}.issues.length; i++) {
            const iss = ${w}.issues[i];
            iss.path = iss.path ? [${x}, ...iss.path] : [${x}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${w}_ab = true;
          }
          if (${w}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    y.write("const input = payload.value;");
    const M = /* @__PURE__ */ Object.create(null);
    let b = 0;
    for (const w of p.allKeys)
      M[w] = `key_${b++}`;
    y.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const w of p.allKeys) {
      if (w === "__proto__")
        continue;
      const x = M[w], S = typeof w == "symbol" ? `syms[${m.indexOf(w)}]` : uc(w), _ = `${S} in input`, R = f[w], C = R?._zod?.optin, U = C !== void 0, re = R?._zod?.optout === "optional";
      if (y.write(`const ${x} = ${v(S)};`), U && re) {
        const V = C === "optional" ? `${x}_present` : `${x}.value !== undefined || ${x}_present`;
        y.write(`
        const ${x}_present = ${_};
        if (!${x}.issues.length || ${x}_present) {
          if (${x}.issues.length) {${k(x, S)}
          }

          if (${V}) {
            newResult[${S}] = ${x}.value;
          }
        }

      `);
      } else U ? (y.write(`
        if (${x}.issues.length) {${k(x, S)}
        }
      `), C === "defaulted" ? y.write(`newResult[${S}] = ${x}.value;`) : y.write(`
        if (${x}.value !== undefined || ${_}) {
          newResult[${S}] = ${x}.value;
        }
      `)) : y.write(`
        const ${x}_present = ${_};
        if (${x}.issues.length) {${k(x, S)}
        }
        if (!${x}_present && !${x}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${S}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${x}_present) {
          newResult[${S}] = ${x}.value;
        }

      `);
    }
    return y.write("payload.value = newResult;"), y.write("return payload;"), y.compile();
  };
  let i;
  const a = es, c = !ct.jitless, u = c && dc.value, h = e.catchall;
  let d;
  t._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const m = f.value;
    return a(m) ? c && u && p?.async === !1 && p.jitless !== !0 ? (i || (i = r(e.shape)), f = i(f, p), h ? Ai([], m, f, p, d, t, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: t
    }), f);
  };
});
function Vo(t, e, n, s) {
  for (const r of t)
    if (r.issues.length === 0)
      return e.value = r.value, e;
  const o = t.filter((r) => !bt(r));
  return o.length === 1 ? (e.value = o[0].value, o[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((r) => r.issues.map((i) => Pt(i, s, pt())))
  }), e);
}
const Iu = /* @__PURE__ */ O("$ZodUnion", (t, e) => {
  ye.init(t, e), de(t, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), de(t, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), de(t, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), de(t, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((r) => r._zod.pattern);
      return new RegExp(`^(${o.map((r) => po(r.source)).join("|")})$`);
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
    return r ? Promise.all(i).then((a) => Vo(a, s, t, o)) : Vo(i, s, t, o);
  };
}), Au = /* @__PURE__ */ O("$ZodIntersection", (t, e) => {
  ye.init(t, e), t._zod.parse = (n, s) => {
    const o = n.value, r = e.left._zod.run({ value: o, issues: [] }, s), i = e.right._zod.run({ value: o, issues: [] }, s);
    return r instanceof Promise || i instanceof Promise ? Promise.all([r, i]).then(([c, l]) => Jo(n, c, l)) : Jo(n, r, i);
  };
});
function Hs(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (Qt(t) && Qt(e)) {
    const n = Object.keys(e), s = Object.keys(t).filter((r) => n.indexOf(r) !== -1), o = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const r of s) {
      if (r === "__proto__")
        continue;
      const i = Hs(t[r], e[r]);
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
      const o = t[s], r = e[s], i = Hs(o, r);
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
function Jo(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  let o;
  const r = /* @__PURE__ */ new Map(), i = (l, u) => {
    let h;
    if (l.code === "unrecognized_keys" && !l.path?.length)
      o ?? (o = l), h = l.keys;
    else if (l.code === "invalid_key" && l.origin === "record" && l.path?.length === 1) {
      const d = String(l.path[0]);
      r.has(d) || r.set(d, l), h = [d];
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
    const l = o ? a.filter((u) => o.keys.includes(u)) : [];
    l.length && t.issues.push({ ...o, keys: l });
    for (const u of a)
      !l.includes(u) && r.has(u) && t.issues.push(r.get(u));
  }
  const c = Hs(e.value, n.value);
  if (!c.valid) {
    if (bt(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const Ru = /* @__PURE__ */ O("$ZodRecord", (t, e) => {
  ye.init(t, e);
  const n = ct.memoizer;
  n?.attach(t), t._zod.parse = (s, o) => {
    const r = s.value;
    if (!Qt(r))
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
      for (const u of a)
        if (typeof u == "string" || typeof u == "number" || typeof u == "symbol") {
          if (c.add(typeof u == "number" ? u.toString() : u), u === "__proto__")
            continue;
          const h = e.keyType._zod.run({ value: u, issues: [] }, o);
          if (h instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          if (h.issues.length) {
            s.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: h.issues.map((p) => Pt(p, o, pt())),
              input: u,
              path: [u],
              inst: t
            });
            continue;
          }
          const d = h.value;
          if (d === "__proto__")
            continue;
          const f = e.valueType._zod.run({ value: r[u], issues: [] }, o);
          f instanceof Promise ? i.push(f.then((p) => {
            p.issues.length && s.issues.push(...Yt(u, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(...Yt(u, f.issues)), s.value[d] = f.value);
        }
      let l;
      for (const u in r)
        if (!c.has(u))
          if (e.mode === "loose") {
            if (u === "__proto__")
              continue;
            s.value[u] = r[u];
          } else
            l = l ?? [], l.push(u);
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
        let u = e.keyType._zod.run({ value: l, issues: [] }, o);
        if (u instanceof Promise)
          throw new Error("Async schemas not supported in object keys currently");
        if (typeof l == "string" && xo.test(l) && u.issues.length) {
          const p = e.keyType._zod.run({ value: Number(l), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (u = p);
        }
        if (u.issues.length) {
          e.mode === "loose" ? s.value[l] = r[l] : a ? (c = c ?? [], c.push(l)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: u.issues.map((p) => Pt(p, o, pt())),
            input: l,
            path: [l],
            inst: t
          });
          continue;
        }
        const d = u.value;
        if (d === "__proto__")
          continue;
        const f = e.valueType._zod.run({ value: r[l], issues: [] }, o);
        f instanceof Promise ? i.push(f.then((p) => {
          p.issues.length && s.issues.push(...Yt(l, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(...Yt(l, f.issues)), s.value[d] = f.value);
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
}), ju = /* @__PURE__ */ O("$ZodEnum", (t, e) => {
  ye.init(t, e);
  const n = Fs(e.entries), s = new Set(n);
  t._zod.values = s, de(t, "pattern", (o) => {
    const r = Fs(o.def.entries).filter((i) => fc.has(typeof i));
    return new RegExp(r.length ? `^(${r.map((i) => en(i.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (o, r) => {
    const i = o.value;
    return s.has(i) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: i,
      inst: t
    }), o;
  };
}), Cu = /* @__PURE__ */ O("$ZodLiteral", (t, e) => {
  ye.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, de(t, "pattern", (s) => {
    const o = s.def.values;
    return new RegExp(o.length ? `^(${o.map((r) => typeof r == "string" ? en(r) : r ? en(r.toString()) : String(r)).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (s, o) => {
    const r = s.value;
    return n.has(r) || s.issues.push({
      code: "invalid_value",
      values: e.values,
      input: r,
      inst: t
    }), s;
  };
}), Nu = /* @__PURE__ */ O("$ZodTransform", (t, e) => {
  ye.init(t, e), t._zod.optin = "optional", ct.memoizer?.guard(t), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new yi(t.constructor.name);
    const o = e.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((i) => (n.value = i, n));
    if (o instanceof Promise)
      throw new Lt();
    return n.value = o, n;
  };
});
function Ko(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const Ri = /* @__PURE__ */ O("$ZodOptional", (t, e) => {
  ye.init(t, e), de(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", de(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), de(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${po(s.source)})?$`) : void 0;
  }), t._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((r) => Ko(n, r)) : Ko(n, o);
    }
    return e.innerType._zod.run(n, s);
  };
}), Zu = /* @__PURE__ */ O("$ZodExactOptional", (t, e) => {
  Ri.init(t, e), de(t, "values", (n) => n.def.innerType._zod.values), de(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, s) => e.innerType._zod.run(n, s);
}), Lu = /* @__PURE__ */ O("$ZodNullable", (t, e) => {
  ye.init(t, e), de(t, "optin", (n) => n.def.innerType._zod.optin), de(t, "optout", (n) => n.def.innerType._zod.optout), de(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${po(s.source)}|null)$`) : void 0;
  }), de(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, s) => n.value === null ? n : e.innerType._zod.run(n, s);
}), Du = /* @__PURE__ */ O("$ZodDefault", (t, e) => {
  ye.init(t, e), t._zod.optin = "defaulted", de(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => Yo(r, e)) : Yo(o, e);
  };
});
function Yo(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const Fu = /* @__PURE__ */ O("$ZodPrefault", (t, e) => {
  ye.init(t, e), t._zod.optin = "defaulted", de(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, s));
}), Uu = /* @__PURE__ */ O("$ZodNonOptional", (t, e) => {
  ye.init(t, e), de(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), t._zod.parse = (n, s) => {
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => qo(r, t)) : qo(o, t);
  };
});
function qo(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function Xo(t, e, n, s) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((o) => Pt(o, s, pt()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const Wu = /* @__PURE__ */ O("$ZodCatch", (t, e) => {
  ye.init(t, e), de(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), de(t, "optout", (n) => n.def.innerType._zod.optout), de(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((r) => Xo(n, r, e, s)) : Xo(n, o, e, s);
  };
}), Gu = /* @__PURE__ */ O("$ZodPipe", (t, e) => {
  ye.init(t, e), de(t, "values", (n) => n.def.in._zod.values), de(t, "optin", (n) => n.def.in._zod.optin), de(t, "optout", (n) => n.def.out._zod.optout), de(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const r = e.out._zod.run(n, s);
      return r instanceof Promise ? r.then((i) => Cn(i, e.in, s)) : Cn(r, e.in, s);
    }
    const o = e.in._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => Cn(r, e.out, s)) : Cn(o, e.out, s);
  };
});
function Cn(t, e, n) {
  return t.issues.some((s) => s.code !== "unrecognized_keys") ? (t.aborted = !0, t) : e._zod.run({ value: t.value, issues: t.issues }, n);
}
const Hu = /* @__PURE__ */ O("$ZodReadonly", (t, e) => {
  ye.init(t, e), de(t, "propValues", (n) => n.def.innerType._zod.propValues), de(t, "values", (n) => n.def.innerType._zod.values), de(t, "optin", (n) => n.def.innerType?._zod?.optin), de(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then(Qo) : Qo(o);
  };
});
function Qo(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const Bu = /* @__PURE__ */ O("$ZodCustom", (t, e) => {
  He.init(t, e), ye.init(t, e), t._zod.parse = (n, s) => n, t._zod.check = (n) => {
    const s = n.value, o = e.fn(s);
    if (o instanceof Promise)
      return o.then((r) => er(r, n, s, t));
    er(o, n, s, t);
  };
});
function er(t, e, n, s) {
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
    s._zod.def.params && (o.params = s._zod.def.params), e.issues.push(En(o));
  }
}
class Vu extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const Bs = "~memo", tr = [];
function ji(t) {
  return t !== null && typeof t == "object";
}
function zs(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const Ci = /* @__PURE__ */ new WeakMap(), mn = 0, Jn = 1, yn = 2;
function Kn(t, e, n) {
  const s = Ci.get(t);
  if (s !== void 0)
    return s ? yn : mn;
  if (e.has(t))
    return yn;
  e.add(t);
  let o = mn;
  const r = (u) => {
    if (o !== yn && u?._zod) {
      const h = Kn(u, e);
      h > o && (o = h);
    }
  }, i = (u, h) => {
    let d = mn;
    for (const f of Reflect.ownKeys(u)) {
      const p = Object.getOwnPropertyDescriptor(u, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? Jn : p.value?._zod ? Kn(p.value, e) : mn;
      m > d && (d = m);
    }
    return d;
  }, a = (u) => {
    u > o && (o = u);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const u = li(c);
      a(u ? i(u) : Jn), r(c.catchall);
      break;
    }
    case "array":
      r(c.element);
      break;
    case "tuple":
      for (const u of c.items)
        r(u);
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
      for (const u of c.options)
        r(u);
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
      const u = c._cachedInner ?? void 0;
      a(u ? Kn(u, e) : Jn);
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
            r(d);
          else if (Array.isArray(d))
            for (const f of d)
              r(f);
        }
      }
  }
  return e.delete(t), Ju(t, o);
}
function Ju(t, e) {
  return e !== Jn && Ci.set(t, e === yn), e;
}
function Ku(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let Nn;
const Zn = [], Yu = {
  alloc(t, e, n) {
    const s = Nn;
    if (!s)
      return n;
    Nn = void 0;
    const o = { value: n, issues: null };
    return s.set(e.value, o), Zn.push(o), n;
  },
  guard(t) {
    var e;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const n = t._zod.parse, s = (o, r) => {
        if (r.direction !== "backward" && Xu(r, o.value))
          throw new Vu();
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
          const v = Kn(t, /* @__PURE__ */ new Set());
          if (v === mn)
            return t._zod.parse = i, t._zod.run === a && (t._zod.run = i), i(c, l);
          v === yn || s ? n = !0 : s = !0;
        }
        const u = c.value;
        if (!ji(u))
          return i(c, l);
        let h = l[Bs];
        h || (h = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[Bs] = h);
        let d;
        o === l ? d = r : (d = Ku(h, t), o = l, r = d);
        const f = d.get(u);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...zs(f.issues)) : (c.memo = !0, h.backEdges ?? (h.backEdges = /* @__PURE__ */ new WeakSet()), h.backEdges.add(f.value)), c;
        Nn = d;
        const p = Zn.length, m = i(c, l);
        Nn = void 0;
        const y = Zn.length > p ? Zn.pop() : void 0;
        return m instanceof Promise ? m.then((v) => (y && (y.issues = v.issues.length ? zs(v.issues) : tr), v)) : (y && (y.issues = m.issues.length ? zs(m.issues) : tr), m);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function qu() {
  return Yu;
}
function Xu(t, e) {
  const n = t[Bs]?.backEdges;
  return n !== void 0 && ji(e) && n.has(e);
}
const Qu = () => {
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
        const i = o(r.expected), a = Mc(r.input), c = o(a, r.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return r.values.length === 1 ? `Invalid input: expected ${pi(r.values[0])}` : `Invalid option: expected one of ${Zo(r.values, "|")}`;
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
        return `Unrecognized key${r.keys.length > 1 ? "s" : ""}: ${Zo(r.keys, ", ")}`;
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
function eh() {
  return {
    localeError: Qu()
  };
}
var nr;
class th {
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
function nh() {
  return new th();
}
(nr = globalThis).__zod_globalRegistry ?? (nr.__zod_globalRegistry = nh());
const gn = globalThis.__zod_globalRegistry;
function Ni(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function sh(t, e) {
  return new t(Ni({ type: "string", ...K(e) }));
}
// @__NO_SIDE_EFFECTS__
function oh(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function rh(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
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
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ah(t, e) {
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
function ch(t, e) {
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
function lh(t, e) {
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
function uh(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function hh(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function dh(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function fh(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ph(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function mh(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function gh(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function bh(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function vh(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function yh(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function wh(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function xh(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function kh(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function $h(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Mh(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function _h(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Sh(t, e) {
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
function zh(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Eh(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Oh(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Th(t, e) {
  return new t(Ni({ type: "number", checks: [], ...K(e) }));
}
// @__NO_SIDE_EFFECTS__
function Ph(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ih(t, e) {
  return new t({
    type: "boolean",
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ah(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function Rh(t, e) {
  return new t({
    type: "never",
    ...K(e)
  });
}
// @__NO_SIDE_EFFECTS__
function sr(t, e) {
  return new ki({
    check: "less_than",
    ...K(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Es(t, e) {
  return new ki({
    check: "less_than",
    ...K(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function or(t, e) {
  return new $i({
    check: "greater_than",
    ...K(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Os(t, e) {
  return new $i({
    check: "greater_than",
    ...K(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function rr(t, e) {
  return new Ol({
    check: "multiple_of",
    ...K(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function Zi(t, e) {
  return new Pl({
    check: "max_length",
    ...K(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function os(t, e) {
  return new Il({
    check: "min_length",
    ...K(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Li(t, e) {
  return new Al({
    check: "length_equals",
    ...K(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function jh(t, e) {
  return new Rl({
    check: "string_format",
    format: "regex",
    ...K(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ch(t) {
  return new jl({
    check: "string_format",
    format: "lowercase",
    ...K(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Nh(t) {
  return new Cl({
    check: "string_format",
    format: "uppercase",
    ...K(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Zh(t, e) {
  return new Nl({
    check: "string_format",
    format: "includes",
    ...K(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function Lh(t, e) {
  return new Zl({
    check: "string_format",
    format: "starts_with",
    ...K(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Dh(t, e) {
  return new Ll({
    check: "string_format",
    format: "ends_with",
    ...K(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function rn(t) {
  return new Dl({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function Fh(t) {
  return /* @__PURE__ */ rn((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function Uh() {
  return /* @__PURE__ */ rn((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function Wh() {
  return /* @__PURE__ */ rn((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Gh() {
  return /* @__PURE__ */ rn((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Hh() {
  return /* @__PURE__ */ rn((t) => hc(t));
}
// @__NO_SIDE_EFFECTS__
function Bh(t, e, n) {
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
function Vh(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...K(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Jh(t, e) {
  const n = /* @__PURE__ */ Kh((s) => (s.addIssue = (o) => {
    if (typeof o == "string")
      s.issues.push(En(o, s.value, n._zod.def));
    else {
      const r = o;
      r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = s.value), r.inst ?? (r.inst = n), r.continue ?? (r.continue = !n._zod.def.abort), s.issues.push(En(r));
    }
  }, t(s.value, s)), e);
  return n;
}
// @__NO_SIDE_EFFECTS__
function Kh(t, e) {
  const n = new He({
    check: "custom",
    ...K(e)
  });
  return n._zod.check = t, n;
}
function wn(t, ...e) {
  for (const n of e)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && Rt(t, s, n[s]);
  return t;
}
function Di(t) {
  let e = t?.target ?? "draft-2020-12";
  return e === "draft-4" && (e = "draft-04"), e === "draft-7" && (e = "draft-07"), {
    processors: t.processors ?? {},
    metadataRegistry: t?.metadata ?? gn,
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
function At(t, e, n, s, o) {
  const r = typeof e.unrepresentable == "function" ? e.unrepresentable({ zodSchema: t, path: s.path, message: o }) : e.unrepresentable;
  if (r === "any")
    return !1;
  if (r === void 0 || r === "throw")
    throw new Error(o);
  return Object.assign(n, r), !0;
}
function ze(t, e, n = { path: [], schemaPath: [] }) {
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
    const u = {
      ...n,
      schemaPath: [...n.schemaPath, t],
      path: n.path
    };
    if (t._zod.processJSONSchema)
      t._zod.processJSONSchema(e, i.schema, u);
    else {
      const d = i.schema, f = e.processors[o.type];
      if (!f)
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${o.type}`);
      f(t, e, d, u);
    }
    const h = t._zod.parent;
    h && (i.ref || (i.ref = h), ze(h, e, u), e.seen.get(h).isParent = !0);
  }
  const c = e.metadataRegistry.get(t);
  return c && wn(i.schema, c), e.io === "input" && Fe(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((s = i.schema).default ?? (s.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function ir(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function Fi(t, e) {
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
      const h = t.external.registry.get(i[0])?.id, d = t.external.uri ?? ((p) => p);
      if (h)
        return { ref: d(h) };
      const f = i[1].defId ?? i[1].schema.id ?? `schema${t.counter++}`;
      return i[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${ir(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const u = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: u, ref: l + ir(u) };
  }, r = (i) => {
    if (i[1].schema.$ref)
      return;
    const a = i[1], { ref: c, defId: l } = o(i);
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
function Ui(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const s of e) {
    if (!s || typeof s != "object")
      return;
    Ui(s);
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
const Wi = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), ar = ["oneOf", "anyOf"];
function cr(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function Vs(t) {
  const e = [];
  for (const r of t) {
    if (typeof r != "object" || r.type !== "object")
      return null;
    for (const i in r)
      if (!Wi.has(i))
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
        const u = l.properties?.[i] ?? cr(l);
        u != null && (a.some((h) => JSON.stringify(h) === JSON.stringify(u)) || a.push(u));
      }
      const c = a.length === 1 ? a[0] : Vs(a) ?? { allOf: a };
      Rt(n, i, c);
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
      const a = cr(i);
      a && !r.some((c) => JSON.stringify(c) === JSON.stringify(a)) && r.push(a);
    }
    r.length === 1 ? o.additionalProperties = r[0] : r.length > 1 && (o.additionalProperties = { allOf: r });
  }
  return o;
}
function Yh(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const o of Wi)
    if (o in t)
      return;
  const n = e.filter((o) => ar.some((r) => Array.isArray(o[r])));
  let s = null;
  if (!n.length)
    s = Vs(e);
  else {
    const o = n[0], r = ar.find((c) => Array.isArray(o[c]));
    if (Object.keys(o).length !== 1)
      return;
    const i = e.filter((c) => c !== o), a = o[r].map((c) => Vs([...i, c]));
    if (a.some((c) => !c))
      return;
    s = { [r]: a };
  }
  s && (delete t.allOf, wn(t, s));
}
function Gi(t, e) {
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
      if (p.$ref && (t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(p)) : wn(l, p), wn(l, u), a._zod.parent === h)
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
        Ui(a[1].def ?? a[1].schema);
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
          Yh(l);
    }
  }
  const o = {};
  if (t.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : t.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : t.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : t.target, t.external?.uri) {
    const a = t.external.registry.get(e)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    o.$id = t.external.uri(a);
  }
  wn(o, n.defId ? n.schema : n.def ?? n.schema);
  const r = t.metadataRegistry.get(e)?.id;
  r !== void 0 && o.id === r && delete o.id;
  const i = t.external?.defs ?? {};
  if (!t.external || t.sharedEmitDoneFor !== t.external)
    for (const a of t.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, Rt(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? o.$defs = i : o.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: rs(e, "input", t.processors),
          output: rs(e, "output", t.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function Fe(t, e) {
  const n = e ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(t))
    return !1;
  n.seen.add(t);
  const s = t._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return Fe(s.element, n);
  if (s.type === "set")
    return Fe(s.valueType, n);
  if (s.type === "lazy")
    return Fe(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return Fe(s.innerType, n);
  if (s.type === "intersection")
    return Fe(s.left, n) || Fe(s.right, n);
  if (s.type === "record" || s.type === "map")
    return Fe(s.keyType, n) || Fe(s.valueType, n);
  if (s.type === "pipe")
    return t._zod.traits.has("$ZodCodec") ? !0 : Fe(s.in, n) || Fe(s.out, n);
  if (s.type === "object") {
    for (const o in s.shape)
      if (Fe(s.shape[o], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const o of s.options)
      if (Fe(o, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const o of s.items)
      if (Fe(o, n))
        return !0;
    return !!(s.rest && Fe(s.rest, n));
  }
  return !1;
}
const qh = (t, e = {}) => (n) => {
  const s = Di({ ...n, processors: e });
  return ze(t, s), Fi(s, t), Gi(s, t);
}, rs = (t, e, n = {}) => (s) => {
  const { libraryOptions: o, target: r } = s ?? {}, i = Di({ ...o ?? {}, target: r, io: e, processors: n });
  return ze(t, i), Fi(i, t), Gi(i, t);
}, tn = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, nn = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, lr = (t, e) => {
  tn(t, "minimum", e), nn(t, "maximum", e);
}, Hi = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, Bi = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, Vi = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, Ji = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, ur = (t, e) => tn(t, "minimum", e.minimum), hr = (t, e) => nn(t, "maximum", e.maximum), dr = (t) => (e, n) => {
  Ji(e, n.format);
  const [s, o] = t[n.format];
  tn(e, "minimum", s), nn(e, "maximum", o);
}, Xh = {
  greater_than: (t, e) => tn(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => nn(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => Hi(t, e.value),
  number_format: dr(mi),
  bigint_format: dr(mc),
  min_length: ur,
  max_length: hr,
  length_equals: (t, e) => lr(t, e.length),
  min_size: ur,
  max_size: hr,
  size_equals: (t, e) => lr(t, e.size),
  string_format: (t, e) => {
    Ji(t, e.format), e.pattern && Bi(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => Vi(t, e.mime)
};
function rt(t) {
  const e = {}, n = t._zod.def, s = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const r of s)
    Xh[r._zod.def.check]?.(e, r._zod.def);
  const o = t._zod.bag;
  o.minimum !== void 0 && tn(e, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && tn(e, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && nn(e, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && nn(e, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && Hi(e, o.multipleOf), o.format !== void 0 && (e.format ?? (e.format = o.format), o.format.includes("int") && (e.isInt = !0)), o.mime && Vi(e, o.mime);
  for (const r of o.patterns ?? [])
    Bi(e, r);
  return e;
}
const Qh = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, ed = /* @__PURE__ */ new Map([
  [Ti, gl],
  [Mo, bl]
]), Ki = (t) => ed.get(t) ?? t, td = (t, e, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: r, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: u } = rt(t);
  if (typeof r == "number" && (o.minLength = r), typeof i == "number" && (o.maxLength = i), a && (o.format = Qh[a] ?? a, o.format === "" && delete o.format, (a === "time" || u) && delete o.format), l && (o.contentEncoding = l), c && c.size > 0) {
    const h = [...c].map(Ki);
    h.length === 1 ? o.pattern = h[0].source : h.length > 1 && (o.allOf = [
      ...h.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, nd = (t, e, n, s) => {
  const o = n, { minimum: r, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: u } = rt(t);
  o.type = u ? "integer" : "number";
  const h = typeof l == "number" && l >= (r ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), f = e.target === "draft-04" || e.target === "openapi-3.0";
  if (h ? f ? (o.minimum = l, o.exclusiveMinimum = !0) : o.exclusiveMinimum = l : typeof r == "number" && (o.minimum = r), d ? f ? (o.maximum = c, o.exclusiveMaximum = !0) : o.exclusiveMaximum = c : typeof i == "number" && (o.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const v of a)
      Number.isFinite(v) && v !== 0 ? p.add(Math.abs(v)) : At(t, e, o, s, `A multipleOf divisor of ${v} cannot be represented in JSON Schema`);
    const [m, ...y] = p;
    m !== void 0 && (o.multipleOf = m), y.length && (o.allOf = [...o.allOf ?? [], ...y.map((v) => ({ multipleOf: v }))]);
  }
}, sd = (t, e, n, s) => {
  n.type = "boolean";
}, od = (t, e, n, s) => {
  n.not = {};
}, rd = (t, e, n, s) => {
}, id = (t, e, n, s) => {
  const o = t._zod.def, r = Fs(o.entries);
  if (r.length === 0) {
    n.not = {};
    return;
  }
  r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), n.enum = r;
}, ad = (t, e, n, s) => {
  const o = t._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const r = [];
  for (const i of o.values)
    if (i === void 0) {
      if (At(t, e, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (At(t, e, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      r.push(Number(i));
    } else
      r.push(i);
  if (r.length !== 0) if (r.length === 1) {
    const i = r[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), r.every((i) => typeof i == "boolean") && (n.type = "boolean"), r.every((i) => i === null) && (n.type = "null"), n.enum = r;
}, cd = (t, e, n, s) => {
  At(t, e, n, s, "Custom types cannot be represented in JSON Schema");
}, ld = (t, e, n, s) => {
  At(t, e, n, s, "Transforms cannot be represented in JSON Schema");
}, ud = (t, e, n, s) => {
  const o = n, r = t._zod.def, { minimum: i, maximum: a } = rt(t);
  typeof i == "number" && (o.minItems = i), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = ze(r.element, e, {
    ...s,
    path: [...s.path, "items"]
  });
};
function is(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? is(e.out) : e.type === "catch" ? is(e.innerType) : t._zod.optin;
}
const hd = (t, e, n, s) => {
  const o = n, r = t._zod.def, i = r.shape;
  if (Object.getOwnPropertySymbols(i).length && At(t, e, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const l in i)
    Rt(o.properties, l, ze(i[l], e, {
      ...s,
      path: [...s.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const u = r.shape[l];
    (e.io === "input" ? is(u) === void 0 : u._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (o.required = c), r.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : r.catchall ? r.catchall && (o.additionalProperties = ze(r.catchall, e, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : e.io === "output" && (o.additionalProperties = !1);
}, dd = (t, e, n, s) => {
  const o = t._zod.def, r = o.inclusive === !1, i = o.options.map((a, c) => ze(a, e, {
    ...s,
    path: [...s.path, r ? "oneOf" : "anyOf", c]
  }));
  r ? n.oneOf = i : n.anyOf = i;
}, fd = (t, e, n, s) => {
  const o = t._zod.def, r = ze(o.left, e, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), i = ze(o.right, e, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(r) ? r.allOf : [r],
    ...a(i) ? i.allOf : [i]
  ];
  n.allOf = c, e.intersections.push(c);
};
function Js(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const p = t.get(e)?.def;
    if (!p)
      return e;
    const m = Js(t, p, n);
    return m === p ? e : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = e[p];
    if (!Array.isArray(m))
      continue;
    const y = m.map((v) => Js(t, v, n));
    y.some((v, k) => v !== m[k]) && (e = { ...e, [p]: y });
  }
  const s = Array.isArray(e.type) ? e.type : [e.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), r = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!o && !r?.some((p) => typeof p == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: u, format: h, id: d, ...f } = e;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", r || (f.pattern = (s.includes("number") ? xo : _l).source)), f;
}
const Ks = /* @__PURE__ */ new WeakMap();
function pd(t) {
  const e = /* @__PURE__ */ new Map();
  for (const s of t.seen.values())
    s.def && !e.has(s.schema) && e.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of Ks.get(t) ?? []) {
    const o = t.seen.get(s), r = (o?.def ?? o?.schema)?.propertyNames;
    if (!r || r === !0 || n.has(r))
      continue;
    const i = Js(e, r, /* @__PURE__ */ new Set());
    i !== r && n.set(r, i);
  }
  if (n.size)
    for (const s of t.seen.values())
      for (const o of [s.schema, s.def]) {
        const r = o && n.get(o.propertyNames);
        r && (o.propertyNames = r);
      }
}
const md = (t, e, n, s) => {
  const o = n, r = t._zod.def;
  o.type = "object";
  const i = r.keyType, a = rt(i).patterns;
  if (r.mode === "loose" && a && a.size > 0) {
    const u = ze(r.valueType, e, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const h of a)
      Rt(o.patternProperties, Ki(h).source, u);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      o.propertyNames = ze(r.keyType, e, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let u = Ks.get(e);
      u || (u = [], Ks.set(e, u), e.deferred.push(() => pd(e))), u.push(t);
    }
    o.additionalProperties = ze(r.valueType, e, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && is(r.valueType) !== void 0;
  if (c && !r.partial && !l) {
    const u = [...c].filter((h) => typeof h == "string" || typeof h == "number");
    u.length > 0 && (o.required = u.map(String));
  }
}, gd = (t, e, n, s) => {
  const o = t._zod.def, r = ze(o.innerType, e, s), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = o.innerType, n.nullable = !0) : n.anyOf = [r, { type: "null" }];
}, bd = (t, e, n, s) => {
  const o = t._zod.def;
  ze(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, _o = /* @__PURE__ */ Symbol();
function Yi(t, e, n, s, o) {
  let r = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (r = !0, null));
  return r ? (At(e, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), _o) : JSON.parse(i);
}
const vd = (t, e, n, s) => {
  const o = t._zod.def;
  ze(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  const i = Yi(o.defaultValue, t, e, n, s);
  i !== _o && (n.default = i);
}, yd = (t, e, n, s) => {
  const o = t._zod.def;
  ze(o.innerType, e, s);
  const r = e.seen.get(t);
  if (r.ref = o.innerType, e.io !== "input")
    return;
  const i = Yi(o.defaultValue, t, e, n, s);
  i !== _o && (n._prefault = i);
}, wd = (t, e, n, s) => {
  const o = t._zod.def;
  ze(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  let i;
  try {
    i = o.catchValue(void 0);
  } catch {
    At(t, e, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, xd = (t, e, n, s) => {
  const o = t._zod.def, r = o.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? r ? o.out : o.in : o.out;
  ze(i, e, s);
  const a = e.seen.get(t);
  a.ref = i;
}, kd = (t, e, n, s) => {
  const o = t._zod.def;
  ze(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType, n.readOnly = !0;
}, qi = (t, e, n, s) => {
  const o = t._zod.def;
  ze(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, fr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function Ln(t, e, n) {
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
const $d = (t, e) => {
  Nc.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  fr.has(n) || (fr.add(n), Ln(n, "format", (s) => (o) => Dc(s, o)), Ln(n, "flatten", (s) => (o) => Lc(s, o)), Ln(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, Us, 2);
  }), Ln(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, Us, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, tt = /* @__PURE__ */ O("ZodError", $d, void 0, {
  Parent: Error
}), Md = /* @__PURE__ */ bo(tt), _d = /* @__PURE__ */ vo(tt), Sd = /* @__PURE__ */ yo(tt), zd = /* @__PURE__ */ wo(tt), Ed = /* @__PURE__ */ Bc(tt), Od = /* @__PURE__ */ Vc(tt), Td = /* @__PURE__ */ Jc(tt), Pd = /* @__PURE__ */ Kc(tt), Id = /* @__PURE__ */ Yc(tt), Ad = /* @__PURE__ */ qc(tt), Rd = /* @__PURE__ */ Xc(tt), jd = /* @__PURE__ */ Qc(tt);
function Cd() {
  ct.localeError || pt(eh());
}
function vs() {
  ct.memoizer || pt({ memoizer: qu() });
}
const we = /* @__PURE__ */ O("ZodType", (t, e) => (Cd(), ye.init(t, e), t.def = e, t.type = e.type, t), {
  check(...t) {
    const e = this.def;
    return this.clone(Ve(e, {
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
    return jt(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(Pf(t, e));
  },
  superRefine(t, e) {
    return this.check(If(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ rn(t));
  },
  optional() {
    return br(this);
  },
  exactOptional() {
    return vf(this);
  },
  nullable() {
    return vr(this);
  },
  nullish() {
    return br(vr(this));
  },
  nonoptional(t) {
    return Mf(this, t);
  },
  array() {
    return _e(this);
  },
  or(t) {
    return So([this, t]);
  },
  and(t) {
    return pf(this, t);
  },
  transform(t) {
    return yr(this, bf(t));
  },
  default(t) {
    return xf(this, t);
  },
  prefault(t) {
    return $f(this, t);
  },
  catch(t) {
    return Sf(this, t);
  },
  pipe(t) {
    return yr(this, t);
  },
  readonly() {
    return Of(this);
  },
  describe(t) {
    const e = this.clone();
    return gn.add(e, { description: t }), e;
  },
  meta(...t) {
    if (t.length === 0)
      return gn.get(this);
    const e = this.clone();
    return gn.add(e, t[0]), e;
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
    return bi(this, "~standard", {
      ..._i(this),
      jsonSchema: {
        input: rs(this, "input"),
        output: rs(this, "output")
      }
    });
  },
  set "~standard"(t) {
    It(this, "~standard", t);
  },
  parse: function t(e, n) {
    return Md(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await _d(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return Sd(this, t, e);
  },
  async safeParseAsync(t, e) {
    return zd(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    It(this, "spa", t);
  },
  validate(t, e) {
    return Wc(this, t, e);
  },
  validateAsync(t, e) {
    return Hc(this, t, e);
  },
  encode: function t(e, n) {
    return Ed(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return Od(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await Td(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await Pd(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return Id(this, t, e);
  },
  safeDecode(t, e) {
    return Ad(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return Rd(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return jd(this, t, e);
  },
  toJSONSchema(t) {
    return qh(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return gn.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), Xi = /* @__PURE__ */ O(
  "_ZodString",
  (t, e) => {
    $o.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => td(t, n, s);
  },
  /* @__PURE__ */ vi({
    format: (t) => rt(t).format ?? null,
    minLength: (t) => rt(t).minimum ?? null,
    maxLength: (t) => rt(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ jh(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ Zh(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ Lh(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ Dh(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ os(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ Zi(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ Li(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ os(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ Ch(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ Nh(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ Uh());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ Fh(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Wh());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ Gh());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Hh());
    }
  })
), Nd = /* @__PURE__ */ O("ZodString", (t, e) => {
  $o.init(t, e), Xi.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ oh(Ud, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ uh(Gd, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ _h(rf, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ hh(Hd, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ rh(Wd, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ ih(Dn, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ ah(Dn, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ ch(Dn, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ lh(Dn, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ dh(Bd, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ fh(Vd, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ ph(Jd, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ mh(Kd, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ kh(nf, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ $h(sf, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ gh(Yd, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ bh(qd, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ vh(Xd, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ yh(Qd, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ wh(ef, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ xh(tf, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ Mh(of, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ Sh(Zd, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ zh(Ld, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ Eh(Dd, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ Oh(Fd, t));
  }
});
function Ke(t) {
  return /* @__PURE__ */ sh(Nd, t);
}
const xe = /* @__PURE__ */ O("ZodStringFormat", (t, e) => {
  ve.init(t, e), Xi.init(t, e);
}), Zd = /* @__PURE__ */ O("ZodISODateTime", (t, e) => {
  iu.init(t, e), xe.init(t, e);
}), Ld = /* @__PURE__ */ O("ZodISODate", (t, e) => {
  au.init(t, e), xe.init(t, e);
}), Dd = /* @__PURE__ */ O("ZodISOTime", (t, e) => {
  cu.init(t, e), xe.init(t, e);
}), Fd = /* @__PURE__ */ O("ZodISODuration", (t, e) => {
  lu.init(t, e), xe.init(t, e);
}), Ud = /* @__PURE__ */ O("ZodEmail", (t, e) => {
  Bl.init(t, e), xe.init(t, e);
}), Wd = /* @__PURE__ */ O("ZodGUID", (t, e) => {
  Gl.init(t, e), xe.init(t, e);
}), Dn = /* @__PURE__ */ O("ZodUUID", (t, e) => {
  Hl.init(t, e), xe.init(t, e);
}), Gd = /* @__PURE__ */ O("ZodURL", (t, e) => {
  Xl.init(t, e), xe.init(t, e);
}), Hd = /* @__PURE__ */ O("ZodEmoji", (t, e) => {
  Ql.init(t, e), xe.init(t, e);
}), Bd = /* @__PURE__ */ O("ZodNanoID", (t, e) => {
  eu.init(t, e), xe.init(t, e);
}), Vd = /* @__PURE__ */ O("ZodCUID", (t, e) => {
  tu.init(t, e), xe.init(t, e);
}), Jd = /* @__PURE__ */ O("ZodCUID2", (t, e) => {
  nu.init(t, e), xe.init(t, e);
}), Kd = /* @__PURE__ */ O("ZodULID", (t, e) => {
  su.init(t, e), xe.init(t, e);
}), Yd = /* @__PURE__ */ O("ZodXID", (t, e) => {
  ou.init(t, e), xe.init(t, e);
}), qd = /* @__PURE__ */ O("ZodKSUID", (t, e) => {
  ru.init(t, e), xe.init(t, e);
}), Xd = /* @__PURE__ */ O("ZodIPv4", (t, e) => {
  uu.init(t, e), xe.init(t, e);
}), Qd = /* @__PURE__ */ O("ZodIPv6", (t, e) => {
  du.init(t, e), xe.init(t, e);
}), ef = /* @__PURE__ */ O("ZodCIDRv4", (t, e) => {
  fu.init(t, e), xe.init(t, e);
}), tf = /* @__PURE__ */ O("ZodCIDRv6", (t, e) => {
  mu.init(t, e), xe.init(t, e);
}), nf = /* @__PURE__ */ O("ZodBase64", (t, e) => {
  gu.init(t, e), xe.init(t, e);
}), sf = /* @__PURE__ */ O("ZodBase64URL", (t, e) => {
  vu.init(t, e), xe.init(t, e);
}), of = /* @__PURE__ */ O("ZodE164", (t, e) => {
  yu.init(t, e), xe.init(t, e);
}), rf = /* @__PURE__ */ O("ZodJWT", (t, e) => {
  xu.init(t, e), xe.init(t, e);
}), Qi = /* @__PURE__ */ O(
  "ZodNumber",
  (t, e) => {
    Pi.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => nd(t, n, s, o), t.isFinite = !0;
  },
  /* @__PURE__ */ vi({
    minValue: (t) => {
      const { minimum: e, exclusiveMinimum: n } = rt(t);
      return Math.max(e ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (t) => {
      const { maximum: e, exclusiveMaximum: n } = rt(t);
      return Math.min(e ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (t) => {
      const { isInt: e, multipleOf: n } = rt(t);
      return !!e || !!n?.some(Number.isSafeInteger);
    },
    format: (t) => rt(t).format ?? null
  }, {
    gt(t, e) {
      return this.check(/* @__PURE__ */ or(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ Os(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ Os(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ sr(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ Es(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ Es(t, e));
    },
    int(t) {
      return this.check(pr(t));
    },
    safe(t) {
      return this.check(pr(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ or(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ Os(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ sr(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ Es(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ rr(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ rr(t, e));
    },
    finite() {
      return this;
    }
  })
);
function ea(t) {
  return /* @__PURE__ */ Th(Qi, t);
}
const af = /* @__PURE__ */ O("ZodNumberFormat", (t, e) => {
  ku.init(t, e), Qi.init(t, e);
});
function pr(t) {
  return /* @__PURE__ */ Ph(af, t);
}
const cf = /* @__PURE__ */ O("ZodBoolean", (t, e) => {
  $u.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => sd(t, n, s);
});
function ys(t) {
  return /* @__PURE__ */ Ih(cf, t);
}
const lf = /* @__PURE__ */ O("ZodUnknown", (t, e) => {
  Mu.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => rd();
});
function as() {
  return /* @__PURE__ */ Ah(lf);
}
const uf = /* @__PURE__ */ O("ZodNever", (t, e) => {
  _u.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => od(t, n, s);
});
function ta(t) {
  return /* @__PURE__ */ Rh(uf, t);
}
const hf = /* @__PURE__ */ O("ZodArray", (t, e) => {
  vs(), Eu.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => ud(t, n, s, o), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ os(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ os(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ Zi(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ Li(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function _e(t, e) {
  return /* @__PURE__ */ Bh(hf, t, e);
}
const na = /* @__PURE__ */ O("ZodObject", (t, e) => {
  vs(), Pu.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => hd(t, n, s, o), Oc(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return Mt(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(Ve(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(Ve(this._zod.def, { catchall: as() }));
  },
  loose() {
    return this.clone(Ve(this._zod.def, { catchall: as() }));
  },
  strict() {
    return this.clone(Ve(this._zod.def, { catchall: ta() }));
  },
  strip() {
    return this.clone(Ve(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return vc(this, t);
  },
  safeExtend(t) {
    return yc(this, t);
  },
  merge(t) {
    return wc(this, t);
  },
  pick(t) {
    return gc(this, t);
  },
  omit(t) {
    return bc(this, t);
  },
  partial(...t) {
    return Lo(sa, this, t[0]);
  },
  exactPartial(...t) {
    return Lo(oa, this, t[0], "exactPartial");
  },
  required(...t) {
    return xc(ra, this, t[0]);
  }
});
function Ye(t, e) {
  return new na({
    type: "object",
    shape: t,
    catchall: ta(),
    ...K(e)
  });
}
function mr(t, e) {
  return new na({
    type: "object",
    shape: t,
    catchall: as(),
    ...K(e)
  });
}
const df = /* @__PURE__ */ O("ZodUnion", (t, e) => {
  Iu.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => dd(t, n, s, o), t.options = e.options;
});
function So(t, e) {
  return new df({
    type: "union",
    options: t,
    ...K(e)
  });
}
const ff = /* @__PURE__ */ O("ZodIntersection", (t, e) => {
  Au.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => fd(t, n, s, o);
});
function pf(t, e) {
  return new ff({
    type: "intersection",
    left: t,
    right: e
  });
}
const gr = /* @__PURE__ */ O("ZodRecord", (t, e) => {
  vs(), Ru.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => md(t, n, s, o), t.keyType = e.keyType, t.valueType = e.valueType;
});
function Ys(t, e, n) {
  return !e || !e._zod ? new gr({
    type: "record",
    keyType: Ke(),
    valueType: t,
    ...K(e)
  }) : new gr({
    type: "record",
    keyType: t,
    valueType: e,
    ...K(n)
  });
}
const qs = /* @__PURE__ */ O("ZodEnum", (t, e) => {
  ju.init(t, e), we.init(t, e), t._zod.processJSONSchema = (s, o, r) => id(t, s, o), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (s, o) => {
    const r = {};
    for (const i of s)
      if (n.has(i))
        r[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new qs({
      ...e,
      checks: [],
      ...K(o),
      entries: r
    });
  }, t.exclude = (s, o) => {
    const r = { ...e.entries };
    for (const i of s)
      if (n.has(i))
        delete r[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new qs({
      ...e,
      checks: [],
      ...K(o),
      entries: r
    });
  };
});
function Mt(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((s) => [s, s])) : t;
  return new qs({
    type: "enum",
    entries: n,
    ...K(e)
  });
}
const mf = /* @__PURE__ */ O("ZodLiteral", (t, e) => {
  Cu.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => ad(t, n, s, o), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function sn(t, e) {
  return new mf({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...K(e)
  });
}
const gf = /* @__PURE__ */ O("ZodTransform", (t, e) => {
  vs(), Nu.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => ld(t, n, s, o), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new yi(t.constructor.name);
    n.addIssue = (r) => {
      if (typeof r == "string")
        n.issues.push(En(r, n.value, e));
      else {
        const i = r;
        i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = t), n.issues.push(En(i));
      }
    };
    const o = e.transform(n.value, n);
    return o instanceof Promise ? o.then((r) => (n.value = r, n)) : (n.value = o, n);
  };
});
function bf(t) {
  return new gf({
    type: "transform",
    transform: t
  });
}
const sa = /* @__PURE__ */ O("ZodOptional", (t, e) => {
  Ri.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => qi(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function br(t) {
  return new sa({
    type: "optional",
    innerType: t
  });
}
const oa = /* @__PURE__ */ O("ZodExactOptional", (t, e) => {
  Zu.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => qi(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function vf(t) {
  return new oa({
    type: "optional",
    innerType: t
  });
}
const yf = /* @__PURE__ */ O("ZodNullable", (t, e) => {
  Lu.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => gd(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function vr(t) {
  return new yf({
    type: "nullable",
    innerType: t
  });
}
const wf = /* @__PURE__ */ O("ZodDefault", (t, e) => {
  Du.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => vd(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function xf(t, e) {
  return new wf({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : fi(e);
    }
  });
}
const kf = /* @__PURE__ */ O("ZodPrefault", (t, e) => {
  Fu.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => yd(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function $f(t, e) {
  return new kf({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : fi(e);
    }
  });
}
const ra = /* @__PURE__ */ O("ZodNonOptional", (t, e) => {
  Uu.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => bd(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Mf(t, e) {
  return new ra({
    type: "nonoptional",
    innerType: t,
    ...K(e)
  });
}
const _f = /* @__PURE__ */ O("ZodCatch", (t, e) => {
  Wu.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => wd(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function Sf(t, e) {
  return new _f({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : Pc(e)
  });
}
const zf = /* @__PURE__ */ O("ZodPipe", (t, e) => {
  Gu.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => xd(t, n, s, o), t.in = e.in, t.out = e.out;
});
function yr(t, e) {
  return new zf({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const Ef = /* @__PURE__ */ O("ZodReadonly", (t, e) => {
  Hu.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => kd(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Of(t) {
  return new Ef({
    type: "readonly",
    innerType: t
  });
}
const Tf = /* @__PURE__ */ O("ZodCustom", (t, e) => {
  Bu.init(t, e), we.init(t, e), t._zod.processJSONSchema = (n, s, o) => cd(t, n, s, o);
});
function Pf(t, e = {}) {
  return /* @__PURE__ */ Vh(Tf, t, e);
}
function If(t, e) {
  return /* @__PURE__ */ Jh(t, e);
}
const Af = /^[a-z][a-z0-9-]*$/, an = ["idle", "active", "busy", "ok", "error", "off"], ia = ["idle", "active", "error", "off"], Ft = ["added", "changed", "removed"], Rf = ["added", "changed", "removed", "none"], kt = Ke().regex(Af).describe("Lowercase letters, digits and hyphens, starting with a letter"), st = Ke().min(1).describe("Id of an object in this scene"), Je = (t) => Ke().min(1).max(t), jf = Ye({
  file: Ke().min(1).describe("Path relative to the repository root"),
  line: ea().int().min(1).optional(),
  symbol: Ke().min(1).optional()
}), Cf = Ys(Ke().min(W.dataKey.min).max(W.dataKey.max), So([Ke().max(W.valueText.hard), ea(), ys()])).meta({ maxProperties: W.dataEntries.hard }), Nf = Mt(Ft), An = {
  note: Je(W.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: _e(jf).max(W.refEntries.hard).optional(),
  data: Cf.optional(),
  change: Nf.optional().describe("What the work did to this object")
}, cn = Je(W.label.hard), zo = Je(W.sublabel.hard), Zf = Ye({
  status: Mt(an).nullable().optional(),
  badge: Je(W.badge.hard).nullable().optional(),
  label: cn.nullable().optional(),
  sublabel: zo.nullable().optional()
}), Lf = Ye({
  at: st,
  text: Je(W.calloutText.hard)
}), Df = {
  say: Je(W.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: Je(W.part.hard).optional().describe("Starts a chapter with this title"),
  title: Je(W.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: _e(st).optional(),
  hide: _e(st).optional(),
  set: Ys(st, Zf).optional(),
  mark: Ys(st, Mt(Rf)).optional(),
  camera: So([sn("all"), _e(st).min(1)]).optional(),
  focus: _e(st).min(1).optional(),
  pulse: _e(st).optional(),
  callout: _e(Lf).max(W.calloutsPerStep.hard).optional()
}, Eo = Je(W.sceneTitle.hard), aa = Je(W.summary.hard);
function ca(t, e, n) {
  const s = Ye({ ...Df, ...n });
  return Ye({
    version: sn(1).optional(),
    id: kt.optional(),
    template: sn(t),
    title: Eo,
    summary: aa.optional(),
    ...e,
    steps: _e(s).min(W.stepsHard.min).max(W.stepsHard.max)
  });
}
const wr = Ye({
  version: sn(1),
  title: Eo,
  scenes: _e(as()).min(W.scenesHard.min).max(W.scenesHard.max)
}), xr = mr({
  version: sn(1).optional(),
  id: kt.optional(),
  template: Ke(),
  title: Eo,
  summary: aa.optional(),
  steps: _e(
    mr({
      say: Je(W.say.hard).optional(),
      part: Je(W.part.hard).optional(),
      title: Je(W.stepTitle.hard).optional()
    })
  ).min(W.stepsHard.min).max(W.stepsHard.max)
});
function On(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function cs(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function D(t) {
  return JSON.stringify(t);
}
function Pe(t) {
  return t.map(D).join(", ");
}
function Ff(t, e) {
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
function Uf(t, e) {
  let n, s = 1 / 0;
  const o = t.toLowerCase();
  for (const i of e) {
    const a = Ff(o, i.toLowerCase());
    a < s && (s = a, n = i);
  }
  if (n === void 0) return;
  const r = Math.max(2, Math.ceil(t.length / 3));
  if (s <= r || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function mt(t, e) {
  const n = Uf(t, e);
  return n === void 0 ? void 0 : `Did you mean ${D(n)}?`;
}
function Ts(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${D(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function Tn(t) {
  return typeof t != "object" || t === null ? void 0 : t._zod?.def;
}
function bn(t) {
  let e = t;
  for (let n = 0; n < 20; n++) {
    const s = Tn(e);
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
function kr(t, e) {
  const n = Tn(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const s of n.options) {
    const o = bn(s), r = Tn(o);
    if (r?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || r?.type === "array" && Array.isArray(e)) return o;
  }
  return t;
}
function Wf(t, e, n) {
  let s = bn(t), o = n;
  for (const r of e) {
    s = bn(kr(s, o));
    const i = Tn(s);
    if (!i) return;
    if (i.type === "object" && i.shape && typeof r == "string")
      s = i.shape[r];
    else if (i.type === "array" && typeof r == "number")
      s = i.element;
    else if (i.type === "record")
      s = i.valueType;
    else
      return;
    o = la(o, [r]), s = bn(s);
  }
  return bn(kr(s, o));
}
function Gf(t, e, n) {
  const s = Tn(Wf(t, e, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function la(t, e) {
  let n = t;
  for (const s of e) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function Xs(t) {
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
function Hf(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function $r(t) {
  const e = [];
  for (const s of t) {
    const o = s[0];
    o && (o.code === "invalid_type" ? e.push(Xs(o.expected)) : o.code === "invalid_value" && e.push(o.values.map((r) => JSON.stringify(r)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function Bf(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${D(e === "" ? "node-1" : e)}.`;
}
const Vf = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function ws(t, e, n, s, o = []) {
  for (const r of t) {
    const i = [...o, ...r.path];
    Jf(r, i, e, n, s);
  }
}
function Jf(t, e, n, s, o) {
  const r = la(s, e), i = Hf(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = Gf(n, e, s);
      for (const c of t.keys) {
        const u = mt(c, a) ?? (a.length > 0 ? `Allowed fields here: ${Pe(a)}.` : void 0);
        o.error([...e, c], `Unknown field ${D(c)}.`, u);
      }
      return;
    }
    case "invalid_type": {
      r === void 0 ? o.error(e, `Missing required field ${D(i)}.`, `Add ${D(i)} as ${Xs(t.expected)}.`) : o.error(e, `Expected ${Xs(t.expected)}, got ${Ts(r)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((u) => JSON.stringify(u));
      if (r === void 0) {
        o.error(e, `Missing required field ${D(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof r == "string" ? mt(r, t.values.filter((u) => typeof u == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(e, `${cs(Ts(r))} is not allowed for ${D(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? o.error(e, `${D(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? o.error(e, `${D(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, Vf[i]) : o.error(e, `${D(i)} must be at least ${String(t.minimum)}.`);
      return;
    }
    case "too_big": {
      if (t.origin === "string") {
        const a = typeof r == "string" ? r.length : 0;
        o.error(e, `${D(i)} is ${String(a)} characters long; the limit is ${String(t.maximum)}.`, "Shorten the text.");
      } else if (t.origin === "array" || t.origin === "set") {
        const a = Array.isArray(r) ? r.length : 0;
        o.error(e, `${D(i)} has ${String(a)} entries; the limit is ${String(t.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        o.error(e, `${D(i)} must be at most ${String(t.maximum)}.`);
      return;
    }
    case "invalid_format": {
      t.format === "regex" && typeof r == "string" ? o.error(e, `${D(r)} is not a valid id.`, Bf(r)) : o.error(e, `${D(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && r !== void 0 && typeof r == "object") {
        ws(a, n, s, o, e);
        return;
      }
      r === void 0 ? o.error(e, `Missing required field ${D(i)}.`, `Use ${$r(t.errors)}.`) : o.error(e, `${cs(Ts(r))} is not allowed for ${D(i)}.`, `Use ${$r(t.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(e[e.length - 1]);
      e[e.length - 2] === "data" ? o.error(e, `The key ${D(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : o.error(e, a === "" ? "An empty key names no object." : `The key ${D(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      o.error(e, t.message);
  }
}
function Kf(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Mr(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Fn(t) {
  return [.../* @__PURE__ */ new Set([...t.drawn.keys(), ...t.named])];
}
function ua(t, e, n, s) {
  if (typeof t != "object" || t === null || Array.isArray(t)) {
    e.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = t, r = o.template;
  if (r === void 0) {
    e.error(["template"], 'Missing required field "template".', `Use one of: ${Pe(Fn(s))}.`);
    return;
  }
  if (typeof r != "string") {
    e.error(["template"], '"template" must be text.', `Use one of: ${Pe(Fn(s))}.`);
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
      `The template ${D(r)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${Pe([...s.drawn.keys()])}.`
    );
    const c = xr.safeParse(t);
    if (!c.success) {
      ws(c.error.issues, xr, t, e);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = mt(r, Fn(s));
  e.error(["template"], `Unknown template ${D(r)}.`, `${a ? `${a} ` : ""}Templates: ${Pe(Fn(s))}.`);
}
function Yf(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function qf(t, e, n) {
  const s = wr.safeParse(t);
  if (!s.success && (ws(s.error.issues, wr, t, e), !Array.isArray(t.scenes)))
    return;
  const o = Array.isArray(t.scenes) ? t.scenes : [];
  o.length > W.scenesRecommended && e.warn(["scenes"], `The deck has ${String(o.length)} scenes; up to ${String(W.scenesRecommended)} reads best.`);
  const r = /* @__PURE__ */ new Map(), i = [];
  if (o.forEach((a, c) => {
    const l = e.child(["scenes", c]);
    if (typeof a == "object" && a !== null && !Array.isArray(a)) {
      const h = a.id;
      if (h === void 0)
        l.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof h == "string") {
        const d = r.get(h);
        d !== void 0 ? l.error(["id"], `The scene id ${D(h)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : r.set(h, c);
      }
    }
    const u = ua(a, l, !0, n);
    u && i.push(Yf(u));
  }), !(e.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: i };
}
function Xf(t, e) {
  const n = new uo();
  let s;
  try {
    Kf(t) ? s = qf(t, n, e) : s = ua(t, n, !1, e);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class Qf {
  constructor(e, n) {
    this.value = e, this.isDeck = Mr(e);
    const s = Mr(e) ? e.scenes : [e];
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
    return n && (o.retiming = n), ci(this.seeds(e), o);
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
function ep(t, e) {
  const n = t.width > Xe.width, s = t.height > Xe.height;
  if (!n && !s) return;
  const o = Math.ceil(t.width), r = Math.ceil(t.height), i = [n ? `${String(o)} label sizes wide (the budget is ${String(Xe.width)})` : "", s ? `${String(r)} label sizes high (the budget is ${String(Xe.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", s ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(Xe.text)} px in a picture of ${Xe.picture}.`, a);
}
function ha(t) {
  return {
    name: t.name,
    summary: t.summary,
    example: t.example,
    schema: t.schema,
    css: t.css ?? "",
    validate(e, n) {
      const s = t.schema.safeParse(e);
      if (!s.success) {
        ws(s.error.issues, t.schema, e, n.sink);
        return;
      }
      const o = t.normalise(s.data), r = n.sink.errors.length;
      if (t.check(s.data, o, n), n.sink.errors.length > r) return;
      const i = t.size?.(o) ?? null;
      return i && ep(i, n.sink), o;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function Le(t, e, n, s, o) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && t.warn(e, `${o} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function xn(t, e, n) {
  if (Le(t, [...e, "label"], n.label, W.label, "The label"), Le(t, [...e, "sublabel"], n.sublabel, W.sublabel, "The sublabel"), Le(t, [...e, "note"], n.note, W.note, "The note"), n.ref && n.ref.length > W.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(W.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > W.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(W.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > W.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(s.length)} entries; up to ${String(W.dataEntries.recommended)} reads best.`);
    for (const [o, r] of s) {
      const i = String(r);
      i.length > W.valueText.hard ? t.error([...e, "data", o], `The value of ${D(o)} is ${String(i.length)} characters long as text; the limit is ${String(W.valueText.hard)}.`, "Shorten the value.") : i.length > W.valueText.recommended && t.warn([...e, "data", o], `The value of ${D(o)} is ${String(i.length)} characters long; up to ${String(W.valueText.recommended)} reads best.`);
    }
  }
}
function tp(t, e, n) {
  Le(t, [...e, "say"], n.say, W.say, '"say"'), Le(t, [...e, "part"], n.part, W.part, '"part"'), Le(t, [...e, "title"], n.title, W.stepTitle, "The title");
  for (const [o, r] of Object.entries(n.set ?? {}))
    Le(t, [...e, "set", o, "badge"], r.badge, W.badge, "The badge"), Le(t, [...e, "set", o, "label"], r.label, W.label, "The label"), Le(t, [...e, "set", o, "sublabel"], r.sublabel, W.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > W.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(s.length)} callouts in one step; up to ${String(W.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, r) => Le(t, [...e, "callout", r, "text"], o.text, W.calloutText, "The callout text"));
}
function da(t, e, n) {
  const s = n ? W.stepsInDeckRecommended : W.stepsRecommended;
  (e < s.min || e > s.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function np(t) {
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
function qt(t, e, n, s, o, r = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? t.error(e, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, r) : n > s.recommended && t.warn(e, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`);
}
function sp(t, e) {
  return `${t}->${e}`;
}
function op(t, e, n, s = "edge", o = "edges") {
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
          `Several ${s}s go from ${D(c.from)} to ${D(c.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${D(`${c.from}-${c.to}-${String(i.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function rp(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function ip(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, s] of t) e.set(n, { ...s });
  return e;
}
function ap(t, e, n) {
  for (const s of e ?? []) {
    const o = t.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = t.get(s);
    o && (o.hidden = !0);
  }
}
function cp(t, e) {
  if (e)
    for (const [n, s] of Object.entries(e)) {
      const o = t.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function _r(t, e) {
  const n = [], s = /* @__PURE__ */ new Set([t]), o = [...e.containers(t)];
  for (; o.length > 0; ) {
    const r = o.shift();
    s.has(r) || (s.add(r), n.push(r), o.push(...e.containers(r)));
  }
  return n;
}
function lp(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) s.set(c, "normal");
    return s;
  }
  const o = new Set(t), r = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (o.has(c) || _r(c, e).some((l) => o.has(l))) && r.add(c);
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
      for (const l of _r(c, e)) a.add(l);
  for (const c of e.ids()) s.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return s;
}
const up = ["status", "badge", "label", "sublabel"];
class Sr {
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
function zr(t, e, n, s = (o) => t.containers(o)) {
  const o = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Set(), i = (c) => {
    const l = o.get(c);
    if (l !== void 0) return l;
    const u = t.get(c), h = e.get(c);
    if (!u || !h || r.has(c)) return !1;
    r.add(c);
    let d = !h.hidden;
    d && n && (d = n(c));
    for (const f of s(c)) {
      if (!d) break;
      t.get(f) && (d = i(f));
    }
    return d && u.ends && (d = i(u.ends[0]) && i(u.ends[1])), r.delete(c), o.set(c, d), d;
  }, a = /* @__PURE__ */ new Set();
  for (const c of t.ids()) i(c) && a.add(c);
  return a;
}
function hp(t, e, n) {
  const s = e.containers;
  if (!s) return new Sr(t, (r) => t.containers(r), !1);
  const o = /* @__PURE__ */ new Map();
  return new Sr(
    t,
    (r) => {
      let i = o.get(r);
      return i || (i = s(r, n) ?? t.containers(r), o.set(r, i)), i;
    },
    !0
  );
}
function dp(t, e, n) {
  const s = n.region?.(t, e) ?? null;
  return s || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function Er(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function fp(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function pp(t, e, n) {
  const s = t, o = (d, f, p, m, y, v, k) => {
    const M = n.gate ? (U) => n.gate(U, m) : null, b = hp(s, n, m), w = (U) => b.containers(U), x = zr(t, f, M, w), S = M ? zr(t, f, null, w) : x, _ = n.drawn, R = _ ? new Set([...x].filter((U) => _(U, m, x))) : x, C = v?.focus ? [...v.focus] : null;
    return {
      index: d,
      objects: f,
      visible: x,
      placed: S,
      drawn: R,
      graph: b,
      set: p,
      camera: y,
      region: dp(y, m, n),
      focus: C,
      emphasis: lp(C, b, x),
      title: v?.title ?? null,
      pulse: [...new Set(v?.pulse ?? [])],
      callouts: (v?.callout ?? []).map((U) => ({ at: U.at, text: U.text })),
      lasting: m,
      moment: n.moment(v, { index: d, lasting: m, visible: x, drawn: R, objects: f, previous: k })
    };
  }, r = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) r.set(d.id, rp(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, f] of r) i.set(d, Er(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", u = r;
  const h = [o(-1, r, a, c, l, null, null)];
  return e.forEach((d, f) => {
    u = ip(u);
    for (const [m, y] of u) {
      const v = i.get(m);
      v && fp(y, v);
    }
    const p = c;
    c = n.lasting(p, d, u, f), i = /* @__PURE__ */ new Map();
    for (const [m, y] of u) i.set(m, Er(y));
    if (ap(u, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, y]) => [m, { ...y }]));
      for (const [m, y] of Object.entries(d.set)) {
        if (!t.get(m)) continue;
        let k = a.get(m) ?? {};
        for (const M of up) {
          const b = y[M];
          b !== void 0 && (b === null ? k = Object.fromEntries(Object.entries(k).filter(([w]) => w !== M)) : k[M] = b);
        }
        Object.keys(k).length > 0 ? a.set(m, k) : a.delete(m);
      }
    }
    for (const [m, y] of u) {
      const v = a.get(m);
      v && (v.status !== void 0 && (y.status = v.status), v.badge !== void 0 && (y.badge = v.badge), v.label !== void 0 && (y.label = v.label), v.sublabel !== void 0 && (y.sublabel = v.sublabel));
    }
    cp(u, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), h.push(o(f, u, a, c, l, d, h[h.length - 1] ?? null));
  }), h;
}
function Un(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * n * t + 3 * s * n * n * e + n * n * n;
}
function mp(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * t + 6 * s * n * (e - t) + 3 * n * n * (1 - e);
}
function gp(t, e, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let r = o;
    for (let i = 0; i < 8; i++) {
      const a = Un(t, n, r) - o;
      if (Math.abs(a) < 1e-7) break;
      const c = mp(t, n, r);
      if (Math.abs(c) < 1e-6) break;
      r -= a / c;
    }
    if (!(r >= 0 && r <= 1) || Math.abs(Un(t, n, r) - o) > 1e-5) {
      let i = 0, a = 1;
      r = o;
      for (let c = 0; c < 40; c++) {
        const l = Un(t, n, r);
        if (Math.abs(l - o) < 1e-7) break;
        l < o ? i = r : a = r, r = (i + a) / 2;
      }
    }
    return Un(e, s, r);
  };
}
const kn = gp(0.42, 0, 0.58, 1);
function bp(t, e) {
  return t.length === e.length && t.every((n, s) => n === e[s]);
}
function fa(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const o = t.prev.graph.containers(e), r = t.cur.graph.containers(e);
  if (!bp(o, r)) return { kind: "template" };
  for (const i of r)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return fa(t, i, n + 1);
  return { kind: "own", id: e };
}
function Oo(t, e, n = 0) {
  if (t.prev.visible.has(e) === t.cur.visible.has(e)) return { kind: "template" };
  const s = t.drawn;
  if (s && (!s(e, t.prev.lasting, t.prev.visible) || !s(e, t.cur.lasting, t.cur.visible))) return { kind: "template" };
  const o = t.index.get(e)?.ends;
  if (o && n < 8) {
    for (const r of o)
      if (t.prev.visible.has(r) !== t.cur.visible.has(r) && !(!t.prev.drawn.has(r) && !t.cur.drawn.has(r)) && Oo(t, r, n + 1).kind === "template")
        return { kind: "template" };
  }
  return fa(t, e, 0);
}
function vp(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Ps(t) {
  return [...new Set(t ?? [])];
}
function yp(t, e) {
  for (const [n, s] of e.emphasis)
    if (s === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function wp(t, e) {
  const { index: n, prev: s, cur: o } = t, r = [], i = (l) => n.order(l), a = { at: "t0", duration: be.main }, c = { at: "t0", duration: be.short };
  for (const l of n.objects.values()) {
    if (s.drawn.has(l.id) === o.drawn.has(l.id)) continue;
    const u = Oo(t, l.id);
    if (u.kind !== "own" || u.id !== l.id) continue;
    const h = o.drawn.has(l.id), d = h ? "appear" : "disappear";
    r.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: vp(h ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, u) => r.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, u) => r.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), yp(s, o) && r.push({ id: "focus", kind: "focus", targets: Ps(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Ps(e.pulse).forEach((l, u) => r.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: u, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, u) => r.push({ id: `callout:${String(u)}`, kind: "callout", targets: [l.at], stepOrder: u, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && r.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !Qa(s.region, o.region)) {
    const l = o.region, u = l.kind === "ids" ? Ps(l.ids) : l.kind === "open" ? [l.id] : [];
    r.push({ id: "camera", kind: "camera", targets: u, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return r;
}
function Yn(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function xp(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: je((e - t) / be.reduced), still: !0 };
  const s = e - t, o = s % be.loop / be.loop, r = s < be.loop ? je(s / be.short) : 1;
  return { phase: o, opacity: r, still: !1 };
}
function kp(t) {
  const { index: e, prev: n, cur: s, timeline: o, motion: r } = t, i = Math.max(0, t.t), a = (h) => ft(o.byId.get(h), i), c = zn(i, r), l = o.byId.has("focus") ? a("focus") : 1, u = /* @__PURE__ */ new Map();
  for (const h of e.objects.values()) {
    const d = h.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), y = s.drawn.has(d);
    let v = y ? 1 : 0, k = null;
    if (m !== y) {
      k = y ? "appear" : "disappear";
      const S = Oo(t, d), _ = S.kind === "template" ? t.carried(d, y) : a(`${y ? "appear" : "disappear"}:${S.id}`);
      v = y ? _ : 1 - _;
    }
    const M = (S, _) => {
      const R = o.byId.get(S === "mark" ? `mark:${d}` : `set:${d}`);
      if (R) return ft(R, i);
      if (!_) return 1;
      const C = t.carries?.(d, S);
      return C ? ft(o.byId.get(C), i) : 1;
    }, b = [];
    n.pulse.includes(d) && c > 0 && b.push({ phase: 0.35, opacity: c, still: !0 });
    const w = o.byId.get(`pulse:${d}`);
    if (w) {
      const S = xp(w.start, i, r);
      S && b.push(S);
    }
    const x = !m && y ? Yn(s, d) : Ue(Yn(n, d), Yn(s, d), l);
    u.set(d, {
      id: d,
      visible: v,
      entering: v > 0 && v < 1 ? k : null,
      dim: x,
      status: ot(f.status, p.status, M("status", f.status !== p.status)),
      badge: ot(f.badge, p.badge, M("badge", f.badge !== p.badge)),
      label: ot(f.label, p.label, M("label", f.label !== p.label)),
      sublabel: ot(f.sublabel, p.sublabel, M("sublabel", f.sublabel !== p.sublabel)),
      mark: ot(f.mark, p.mark, M("mark", f.mark !== p.mark)),
      pulses: b
    });
  }
  return u;
}
function $p(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of t.index.objects.values()) {
    const r = e.objects.get(o.id);
    r && s.set(o.id, {
      id: o.id,
      visible: e.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: Yn(e, o.id),
      status: ot(r.status, r.status, 1),
      badge: ot(r.badge, r.badge, 1),
      label: ot(r.label, r.label, 1),
      sublabel: ot(r.sublabel, r.sublabel, 1),
      mark: ot(r.mark, r.mark, 1),
      pulses: e.pulse.includes(o.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function Mp(t, e, n, s, o) {
  const r = (d) => ft(n.byId.get(d), s), i = zn(s, o), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = r("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, f) => c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: ft(p, s) });
  });
  const l = n.byId.get("camera"), u = ft(l, s), h = o === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? u : 1 } : { from: t.region, to: e.region, p: l ? kn(u) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: h, sceneFade: 1 };
}
function _p(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, s) => ({ key: `callout:${String(t.index)}:${String(s)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function pa(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % be.loop / be.loop;
}
function Sp(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === an.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const zp = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class Ep {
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
      if (a && !n.visible.has(i)) return `its ${a.type} ${D(i)} is ${n.objects.get(i)?.hidden ? "hidden" : "not visible"}`;
    }
    if (s.ends) {
      const i = s.ends.find((a) => !n.visible.has(a));
      if (i !== void 0) return `its end ${D(i)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(e) {
    const n = this.drawnSteps(e);
    if (n.length > 0) return `It is visible at ${np(n)}.`;
    const s = this.states.every((r) => r.objects.get(e)?.hidden !== !1), o = this.hooks.gateHint?.(e);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${cs(o)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = zp.exec(e);
    if (!n) return;
    const [, s, o] = n;
    if (!this.index.get(s) || !this.index.get(o)) return;
    const r = this.index.linesAt(s).filter((u) => {
      const h = this.index.ends(u);
      return h !== void 0 && (h[0] === s && h[1] === o || h[0] === o && h[1] === s);
    }), i = [...this.index.types.values()].filter((u) => u.line), a = (u) => (u === void 0 ? i[0]?.noun : this.index.typeOf(u)?.noun) ?? "line";
    if (r.length === 0) return `No ${a(void 0)} joins ${D(s)} and ${D(o)}.`;
    const c = r.map((u) => {
      const h = this.index.ends(u);
      return `${D(u)} (from ${D(h?.[0] ?? "")} to ${D(h?.[1] ?? "")})`;
    }), l = a(r[0]);
    return `${r.length === 1 ? `The ${l}` : `The ${l}s`} between ${D(s)} and ${D(o)}: ${c.join(", ")}. Use ${r.length === 1 ? "its" : "one of their"} id${r.length === 1 ? "" : "s"}.`;
  }
  exists(e, n, s, o) {
    const r = this.index.get(n);
    if (!r) {
      this.sink.error(e, `No object with id ${D(n)}.`, this.lineHint(n) ?? mt(n, o ?? this.index.ids()));
      return;
    }
    const i = this.hooks.nameable?.(n, s);
    if (i !== void 0) {
      const a = typeof i == "string" ? i : i.message, c = typeof i == "string" ? void 0 : i.hint;
      this.sink.error(e, a, c ?? `Remove ${D(n)} from ${D(s)}.`);
      return;
    }
    return r;
  }
  visible(e, n, s, o) {
    const r = this.exists(e, n, o);
    if (r) {
      if (!s.drawn.has(n)) {
        this.sink.error(e, `${D(n)} is not visible at this step, so ${o === "callout" ? "a callout" : D(o)} cannot name it: ${this.reason(n, s)}.`, this.visibilityHint(n));
        return;
      }
      return r;
    }
  }
  blockedBy(e, n) {
    for (const s of n.graph.containers(e.id)) {
      const o = this.index.get(s);
      if (o && !n.placed.has(s)) return `its ${o.type} ${D(s)} is hidden`;
    }
    for (const s of e.ends ?? [])
      if (this.index.get(s) && !n.placed.has(s)) return `its end ${D(s)} is hidden`;
  }
  checkCommon(e, n) {
    const s = this.states[e], o = this.states[e + 1];
    if (!s || !o) return;
    const r = ["steps", e];
    tp(this.sink, r, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, u) => {
        const h = [...r, c, u], d = this.exists(h, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(h, `${D(l)} is ${On(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (c === "show") {
          s.objects.get(l)?.hidden === !1 && this.sink.warn(h, `${D(l)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, o);
          p && this.sink.error(h, `${D(l)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else i.has(l) && this.sink.error(h, `${D(l)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [c, l] of Object.entries(n.set ?? {})) {
      const u = [...r, "set", c], h = this.exists(u, c, "set"), d = h ? this.index.types.get(h.type) : void 0;
      if (!h || !d) continue;
      const f = cs(On(h.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...u, m], `${f} has no ${D(m)} to set.`, `${f} accepts: ${Sp(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...u, "status"], `${f} cannot have the status ${D(p)}.`, `${f} accepts the statuses ${Pe(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...r, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...r, "camera", l], c, o, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...r, "focus", l], c, o, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...r, "pulse", l], c, o, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...r, "callout", l, "at"], c.at, o, "callout"));
  }
}
class xs {
  constructor(e, n, s) {
    this.index = e, this.steps = n, this.hooks = s, this.states = pp(e, n, s), this.kinds = ho(s.kinds ?? []);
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
    return [...wp(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(e, n, s, o, r) {
    const i = this.context(e), a = this.hooks.carries;
    return kp({ ...i, timeline: s, t: n, motion: o, carried: r, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, s, o) {
    return Mp(this.state(e - 1), this.state(e), s, n, o);
  }
  settled(e, n, s, o = !0) {
    const r = o ? zn(n, s) : 0, i = this.state(e);
    return { objects: $p({ index: this.index }, i, r), common: _p(i, r) };
  }
  refs(e) {
    return new Ep(this.index, this.states, e, this.hooks);
  }
}
class ma {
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
const Op = [
  { name: "node", line: !1, hideable: !0, patch: { status: an, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: ia, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Tp = "";
function Nt(t) {
  return t ?? Tp;
}
class To {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Is(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new ma(Op);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(e, n, s, o) {
    const r = { owner: n, direction: e.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(Nt(n), r);
    const i = n === null ? [] : [n], a = { level: n, levelDepth: s, group: null, kind: null, style: null, hasInside: !1, sublabel: null, ends: null };
    e.nodes.forEach((c, l) => {
      const u = [...o, "nodes", l];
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
      }), r.nodes.includes(c.id) || r.nodes.push(c.id), c.inside && this.addLevel(c.inside, c.id, s + 1, [...u, "inside"]);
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
    return this.levels.get(Nt(e));
  }
  ancestors(e) {
    const n = [];
    let s = this.index.get(e)?.level ?? null, o = 0;
    for (; s !== null && o++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(e, n) {
    return [...this.edgesByPair.get(Is(e, n)) ?? [], ...this.edgesByPair.get(Is(n, e)) ?? []].sort((s, o) => this.index.order(s) - this.index.order(o));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function Is(t, e) {
  return `${t}\0${e}`;
}
function vt(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function $n(t, e, n) {
  const s = vt(n);
  if (s === null) return !1;
  const o = t.get(e);
  return o?.type === "edge" && o.level === (t.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function Pp(t, e, n) {
  const s = vt(n);
  return s === null || e === s || t.get(e)?.level === s ? !0 : $n(t, e, n);
}
function Ip(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function Ap(t, e, n) {
  const s = [];
  for (let o = 0; o + 1 < e.length; o++) {
    const r = e[o] ?? "", i = e[o + 1] ?? "", a = t.edgesJoining(r, i).filter((u) => n.has(u)), l = a.find((u) => t.get(u)?.ends?.[0] === r) ?? a[0] ?? null;
    s.push({ from: r, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === r });
  }
  return s;
}
function Or(t, e) {
  const n = Ip(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function ga(t) {
  return {
    initial: () => Or(t, null),
    lasting: (e, n) => n.open === void 0 ? e : Or(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: Ap(t, s.path, n.drawn),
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
      if (s !== null && n.visible.has(s) && !n.lasting.openNodes.has(s)) return `it is inside ${D(s)}, which is not open`;
    },
    gateHint: (e) => {
      const n = t.ancestors(e), s = n[n.length - 1];
      return s === void 0 ? void 0 : `open ${D(s)} with "open"`;
    },
    drawn: (e, n) => Pp(t, e, n),
    drawnReason: (e, n) => {
      const s = n.lasting.openPath[n.lasting.openPath.length - 1];
      return s === void 0 ? void 0 : `while ${D(s)} is open, only its inside and its own edges are drawn`;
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
          timing: { at: "packet", duration: be.packetPerEdge * Math.max(1, r.path.length - 1), withPrevious: r.withPrevious, arrives: r.path[r.path.length - 1] ?? null }
        });
      return o;
    }
  };
}
function gt(t) {
  return t === null ? "at the top level" : `inside ${D(t)}`;
}
function Rp(t) {
  const e = [], n = (s, o, r, i) => {
    e.push({ level: s, owner: o, depth: r, path: i }), s.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, r + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function ba(t, e, n) {
  op(n, e, t.edges ?? []), t.nodes.forEach((s, o) => {
    s.inside && ba(s.inside, [...e, "nodes", o, "inside"], n);
  });
}
function jp(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${D(o.id)} is already used at ${ps(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of Rp(e)) {
    const r = o.level.nodes.map((a) => a.id), i = o.level.groups.map((a) => a.id);
    o.depth > W.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(W.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > W.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), qt(n, [...o.path, "nodes"], o.level.nodes.length, W.nodesPerLevel, "nodes on one level"), qt(n, [...o.path, "edges"], o.level.edges.length, W.edgesPerLevel, "edges on one level"), qt(n, [...o.path, "groups"], o.level.groups.length, W.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, c) => {
      const l = [...o.path, "nodes", c];
      if (xn(n, l, a), a.group !== void 0) {
        const u = t.get(a.group);
        !u || u.type !== "group" ? n.error([...l, "group"], `No group with id ${D(a.group)} ${gt(o.owner)}.`, mt(a.group, i) ?? (i.length > 0 ? `Groups here: ${Pe(i)}.` : `Add the group to "groups" ${gt(o.owner)}.`)) : u.level !== o.owner && n.error([...l, "group"], `The group ${D(a.group)} is ${gt(u.level)}, but this node is ${gt(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, c) => {
      const l = [...o.path, "edges", c];
      xn(n, l, a);
      for (const u of ["from", "to"]) {
        const h = a[u], d = t.get(h);
        d ? d.type !== "node" ? n.error([...l, u], `${D(h)} is ${On(d.type)}, not a node.`, "Edges join nodes.") : d.level !== o.owner && n.error([...l, u], `The node ${D(h)} is ${gt(d.level)}, but this edge is ${gt(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, u], `No node with id ${D(h)}.`, mt(h, r) ?? `Nodes ${gt(o.owner)}: ${Pe(r)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, c) => xn(n, [...o.path, "groups", c], a));
  }
  const s = t.nodeCount();
  qt(n, ["nodes"], s, W.nodesPerScene, "nodes in the scene, all levels together");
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
    const o = ["steps", e];
    if (this.refs.checkCommon(e, n), n.open !== void 0 && n.open !== null) {
      const i = [...this.model.objects.values()].filter((c) => c.hasInside).map((c) => c.id), a = this.refs.exists([...o, "open"], n.open, "open", i);
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${D(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${Pe(i)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...o, "open"], `${D(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const r = n.send ?? [];
    r.length > W.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(r.length)} packets in one step; up to ${String(W.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), r.forEach((i, a) => this.checkPacket([...o, "send", a], i, a, s));
  }
  checkPacket(e, n, s, o) {
    const r = this.refs.sink;
    Le(r, [...e, "label"], n.label, W.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && r.error([...e, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((u) => u.type === "node").map((u) => u.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((u, h) => {
      const d = [...e, "path", h], f = this.model.get(u);
      if (!f) {
        r.error(d, `No node with id ${D(u)}.`, mt(u, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        r.error(d, `${D(u)} is ${On(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        r.error(d, `${D(u)} is ${gt(f.level)}, but the packet starts ${gt(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
        return;
      }
      if (h > 0 && n.path[h - 1] === u) {
        r.error(d, `The path visits ${D(u)} twice in a row.`, "Remove the repeated id."), l = !1;
        return;
      }
      o.drawn.has(u) || (r.error(d, `${D(u)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(u, o)}.`, this.refs.visibilityHint(u)), l = !1);
    }), !!l)
      for (let u = 0; u + 1 < n.path.length; u++) {
        const h = n.path[u] ?? "", d = n.path[u + 1] ?? "", f = this.model.edgesJoining(h, d);
        f.some((p) => o.drawn.has(p)) || (f.length > 0 ? r.error([...e, "path", u + 1], `The edge between ${D(h)} and ${D(d)} is not visible at this step.`, `Show ${D(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : r.error([...e, "path", u + 1], `No edge joins ${D(h)} and ${D(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function Np(t, e, n) {
  const s = n.sink;
  ba(t, [], s);
  const o = new To(e);
  jp(o, e, s), Le(s, ["title"], e.title, W.sceneTitle, "The title"), Le(s, ["summary"], e.summary, W.summary, "The summary"), da(s, e.steps.length, n.inDeck);
  const r = new xs(o.index, e.steps, ga(o)), i = new Cp(o, r.refs(s));
  return e.steps.forEach((a, c) => i.check(c)), { model: o, states: r.states };
}
function Tr(t, e, n) {
  return $n(t, e, n) ? vt(n) : null;
}
function va(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  if (vt(e) === null && vt(n) === null) return r;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = Tr(t, i.id, e), c = Tr(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, u = (h, d) => {
      h === null ? l.line += d : l.stubs.set(h, (l.stubs.get(h) ?? 0) + d);
    };
    a === c ? u(c, 1) : (u(a, s), u(c, o)), r.set(i.id, l);
  }
  return r;
}
function Zp(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = o.byId.get("open"), u = l ? ft(l, i) : 1, h = e.objectFrames(n, i, o, r, (M, b) => r === "reduced" ? u : je(b ? 2 * u - 1 : 2 * u)), d = /* @__PURE__ */ new Map();
  for (const M of t.objects.values()) {
    if (!M.hasInside) continue;
    const b = a.lasting.openNodes.has(M.id), w = c.lasting.openNodes.has(M.id);
    let x = w ? 1 : 0;
    l && b !== w && (r === "reduced" ? x = w ? u : 1 - u : x = w ? kn(je(2 * u)) : 1 - kn(je(2 * u - 1))), d.set(M.id, x);
  }
  const f = l ? r === "reduced" ? 1 - u : 1 - je(2 * u) : 0, p = l ? r === "reduced" ? u : je(2 * u - 1) : 1, m = va(t, a.lasting, c.lasting, f, p), y = /* @__PURE__ */ new Map(), v = [];
  for (const M of c.moment.packets) {
    const b = o.byId.get(`packet:${String(M.index)}`);
    if (!b) continue;
    const w = t.get(M.path[0] ?? "")?.level ?? null, x = { key: `packet:${String(M.index)}`, level: w, hops: M.hops, label: M.label, tone: M.tone };
    if (r === "reduced") {
      if (i < b.start) continue;
      const _ = je((i - b.start) / be.reduced);
      v.push({ ...x, fraction: 1, opacity: _, still: !0 });
      for (const R of M.hops) R.edge !== null && y.set(R.edge, Math.max(y.get(R.edge) ?? 0, _));
      continue;
    }
    const S = oc(o, b, i);
    S !== null && v.push({ ...x, fraction: kn(S), opacity: 1, still: !1 });
  }
  let k = r === "full" && (v.length > 0 || o.packetSpan !== null || c.pulse.length > 0);
  if (r === "full" && !k) {
    for (const [M, b] of c.objects)
      if (b.status === "busy" && c.drawn.has(M)) {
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
    objects: h,
    open: d,
    forms: m,
    highlight: y,
    packets: v,
    busyPhase: pa(i, r)
  };
}
function Pr(t, e, n, s, o, r) {
  const i = e.state(n), a = e.settled(n, s, o, r), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: c, forms: va(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], busyPhase: 0 };
}
function Lp(t, e) {
  const n = 1 - e, s = n * n * n, o = 3 * n * n * e, r = 3 * n * e * e, i = e * e * e;
  return { x: s * t[0].x + o * t[1].x + r * t[2].x + i * t[3].x, y: s * t[0].y + o * t[1].y + r * t[2].y + i * t[3].y };
}
class Po {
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
      const h = s + o >> 1;
      (this.lengths[h] ?? 0) <= n ? s = h : o = h;
    }
    const r = this.points[s], i = this.points[o] ?? r, a = this.lengths[s] ?? 0, l = (this.lengths[o] ?? a) - a, u = l > 0 ? (n - a) / l : 0;
    return { point: { x: r.x + (i.x - r.x) * u, y: r.y + (i.y - r.y) * u }, angle: Math.atan2(i.y - r.y, i.x - r.x) };
  }
}
function Dp(t, e = 16) {
  const n = [];
  return t.forEach((s, o) => {
    for (let r = o === 0 ? 0 : 1; r <= e; r++) n.push(Lp(s, r / e));
  }), n;
}
function yt(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const r of t)
    e = Math.min(e, r.x), n = Math.min(n, r.y), s = Math.max(s, r.x + r.width), o = Math.max(o, r.y + r.height);
  return { x: e, y: n, width: s - e, height: o - n };
}
function Be(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function Bt(t, e) {
  const n = Math.min(t.x + t.width, e.x + e.width) - Math.max(t.x, e.x), s = Math.min(t.y + t.height, e.y + e.height) - Math.max(t.y, e.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function Wn(t, e, n) {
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
const St = [0, 1];
function hn(t, e, n, s, o) {
  const r = o.x + o.width, i = o.y + o.height;
  if (t < o.x && n < o.x || t > r && n > r || e < o.y && s < o.y || e > i && s > i) return !1;
  const a = n - t, c = s - e;
  return St[0] = 0, St[1] = 1, !Wn(-a, t - o.x, St) || !Wn(a, r - t, St) || !Wn(-c, e - o.y, St) || !Wn(c, i - e, St) ? !1 : St[1] - St[0] > 0.02;
}
const Qs = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', ya = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', N = {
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
function Fp(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? ya : Qs}`;
}
function wa(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const xa = "http://www.w3.org/2000/svg", Ir = /* @__PURE__ */ new WeakMap();
function z(t) {
  return (Math.round(t * 100) / 100).toString();
}
function B(t, e, n) {
  let s = Ir.get(t);
  s || (s = /* @__PURE__ */ new Map(), Ir.set(t, s));
  const o = n === null ? null : typeof n == "number" ? z(n) : n, r = s.get(e);
  if (o === null) {
    if (r === void 0) return;
    s.delete(e), t.removeAttribute(e);
    return;
  }
  r !== o && (s.set(e, o), t.setAttribute(e, o));
}
function Q(t, e) {
  const n = e >= 0.999 ? 1 : e <= 1e-3 ? 0 : e;
  B(t, "opacity", n === 1 ? null : n), B(t, "visibility", n === 0 ? "hidden" : null);
}
function Up(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function T(t, e, n = {}, s) {
  const o = t.createElementNS(xa, e);
  for (const [r, i] of Object.entries(n)) B(o, r, i);
  return s && s.appendChild(o), o;
}
function Qe(t, e, n = 1) {
  const s = `translate(${z(t)} ${z(e)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
const Wp = 0.35, Mn = { height: 19, pad: 16, overhang: 8 };
function Gt(t, e) {
  return Math.ceil(e.width(t, N.badge)) + Mn.pad;
}
function it(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function Ut(t) {
  return 1 - (1 - Wp) * t.dim;
}
function $t(t, e, n, s, o) {
  const r = Math.min(o, n / 2, s / 2);
  return `M${z(t + r)} ${z(e)}H${z(t + n - r)}A${z(r)} ${z(r)} 0 0 1 ${z(t + n)} ${z(e + r)}V${z(e + s - r)}A${z(r)} ${z(r)} 0 0 1 ${z(t + n - r)} ${z(e + s)}H${z(t + r)}A${z(r)} ${z(r)} 0 0 1 ${z(t)} ${z(e + s - r)}V${z(e + r)}A${z(r)} ${z(r)} 0 0 1 ${z(t + r)} ${z(e)}Z`;
}
function et(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const dn = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class ks {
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
        Q(s, 0);
        return;
      }
      const i = r.still ? dn.still : dn.start + dn.grow * r.phase, a = n(i);
      B(s, "d", a.d), B(s, "transform", a.transform ?? null), Q(s, (r.still ? dn.alphaStill : dn.alpha * (1 - r.phase)) * r.opacity);
    });
  }
}
class wt {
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
    B(this.group, "transform", `${Qe(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${z(n.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    e.from !== null && e.p < 1 && o.set(e.from, (o.get(e.from) ?? 0) + (1 - e.p)), e.to !== null && e.p > 0 && o.set(e.to, (o.get(e.to) ?? 0) + e.p);
    for (const [r, i] of this.cache) o.has(r) || Q(i.element, 0);
    for (const [r, i] of o) {
      const a = this.get(r);
      a && (Q(a.element, i), a.dots.forEach((c, l) => {
        const u = Math.sin(2 * Math.PI * (s - l * 0.16));
        B(c, "cy", s === 0 ? 0 : -1.6 * Math.max(0, u)), Q(c, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, u));
      }));
    }
  }
}
class $s {
  constructor(e, n, s) {
    this.env = s, this.group = T(e, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const r = T(e, "g", {}, this.group), i = T(e, "rect", { class: "rv-badge-box", height: Mn.height, y: -19 / 2, rx: Mn.height / 2 }, r), a = T(e, "text", { class: "rv-badge-text", "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, r);
      this.pills.push({ root: r, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(e, n) {
    B(this.group, "transform", Qe(n.x, n.y, n.scale)), [
      [e.from, e.from === e.to ? 0 : 1 - e.p],
      [e.to, e.from === e.to ? 1 : e.p]
    ].forEach(([o, r], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (o === null || r <= 0) {
        Q(a.root, 0);
        return;
      }
      a.value !== o && (a.value = o, a.text.textContent = o, a.width = Gt(o, this.env.measure));
      const c = n.align === "end" ? Mn.overhang - a.width : -8;
      B(a.box, "x", c), B(a.box, "width", a.width), B(a.text, "x", c + a.width / 2), Q(a.root, r);
    });
  }
}
function Se(t, e, n, s) {
  const o = { d: n };
  return s && (o.class = s), T(t, "path", o, e);
}
function Gp(t, e) {
  const n = T(t, "g", { class: "rv-kind" });
  switch (e) {
    case "service":
      Se(t, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), T(t, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      Se(t, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), Se(t, n, "M4.6 6.6H10");
      break;
    case "worker":
      Se(t, n, "M13 8A5 5 0 1 1 11.4 4.4"), Se(t, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      Se(t, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      T(t, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), Se(t, n, "M1.8 5.8H14.2");
      break;
    case "database":
      Se(t, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), Se(t, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      Se(t, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      T(t, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), Se(t, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      T(t, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), T(t, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), T(t, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      Se(t, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      T(t, "circle", { cx: 8, cy: 8, r: 6.2 }, n), Se(t, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      T(t, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function Io(t, e) {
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
      T(t, "circle", { r: 8, class: "rv-chip" }, n), Se(t, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      T(t, "circle", { r: 8, class: "rv-chip-strong" }, n), Se(t, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      T(t, "circle", { r: 8, class: "rv-chip" }, n), Se(t, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function on(t, e) {
  const n = T(t, "g", { class: `rv-markglyph rv-markglyph-${e}` });
  switch (e) {
    case "added":
      T(t, "circle", { r: 7.5, class: "rv-chip-accent" }, n), Se(t, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      T(t, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), Se(t, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      T(t, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), Se(t, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function Hp(t) {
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
function Bp(t) {
  const e = T(t, "g", { class: "rv-chevron" });
  return T(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), Se(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const Vp = new Set("iljtf.,;:'|!()[]{} "), Jp = new Set("mwMW@%");
function Kp(t) {
  return t === " " || Vp.has(t) ? 0.3 : Jp.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const Pn = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const s of t) n += Kp(s);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function Yp(t) {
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
  if (!e) return Pn;
  const n = e, s = /* @__PURE__ */ new Map();
  return {
    width(o, r) {
      const i = Fp(r), a = `${i}\0${o}`, c = s.get(a);
      if (c !== void 0) return c;
      n.font = i;
      const l = n.measureText(o).width;
      return s.set(a, l), l;
    }
  };
}
function qe(t, e, n, s) {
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
function Wt(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, n.width(o, e));
  return s;
}
class at {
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
      for (this.current = e, this.lines = e === null ? [] : qe(e, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(T(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, o) => Up(s, this.lines[o] ?? ""));
    }
    B(this.text, "text-anchor", n.anchor), this.spans.forEach((s, o) => {
      B(s, "x", n.x), B(s, "y", n.y + o * n.line + n.line / 2);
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
          Q(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - i / 2 : s.x - i, c = s.y + r * s.line + s.line / 2 + 0.5;
        B(o, "x1", a - 1), B(o, "x2", a + i + 1), B(o, "y1", c), B(o, "y2", c), Q(o, e);
      });
    }
  }
  opacity(e) {
    Q(this.group, e);
  }
  fill(e) {
    B(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const Te = { length: 8, half: 4.6, back: 1 }, Et = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function qp(t, e, n) {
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
function Xp(t) {
  const e = t.segments.map((m) => [...m]), n = e[e.length - 1], s = t.endDirection;
  n && (n[3] = { x: n[3].x - s.x * Te.length, y: n[3].y - s.y * Te.length }, n[2] = { x: n[2].x - s.x * Te.length * 0.5, y: n[2].y - s.y * Te.length * 0.5 });
  let o = "";
  e.forEach((m, y) => {
    y === 0 && (o += `M${z(m[0].x)} ${z(m[0].y)}`), o += `C${z(m[1].x)} ${z(m[1].y)} ${z(m[2].x)} ${z(m[2].y)} ${z(m[3].x)} ${z(m[3].y)}`;
  });
  const r = t.end, i = { x: r.x - s.x * (Te.length + Te.back), y: r.y - s.y * (Te.length + Te.back) }, a = { x: -s.y, y: s.x }, c = `M${z(r.x)} ${z(r.y)}L${z(i.x + a.x * Te.half)} ${z(i.y + a.y * Te.half)}L${z(i.x - a.x * Te.half)} ${z(i.y - a.y * Te.half)}Z`, l = Dp(t.segments, Et.samples);
  let u = 0, h = 1 / 0;
  l.forEach((m, y) => {
    const v = Math.hypot(m.x - t.mid.x, m.y - t.mid.y);
    v < h && (h = v, u = y);
  });
  const d = l[Math.max(0, u - 1)] ?? t.mid, f = l[Math.min(l.length - 1, u + 1)] ?? t.mid, p = new Po(l);
  return { samples: l, line: o, arrow: c, mid: t.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class ka {
  constructor(e, n, s, o, r, i, a, c = "rv-edge") {
    this.doc = e, this.id = s, this.route = o, this.style = r, this.labelBox = i, this.geometry = Xp(o), this.root = T(e, "g", { class: c, "data-id": s }, n), this.highlight = T(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = T(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: T(e, "path", { class: `rv-edge-line rv-s-${r}`, d: this.geometry.line }, this.root),
        arrow: T(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new at(e, this.root, "rv-edge-label", N.edgeLabel, a.measure)), this.extra = T(e, "g", {}, this.root), this.mark = new wt(e, this.root, Ft, (l, u) => ({ element: on(l, u), dots: [] })), this.status = new wt(e, this.root, ia, (l, u) => u === "active" ? { element: Bp(l), dots: [] } : u === "error" || u === "off" ? Io(l, u) : null);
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
      x: Ue(n.label.x, n.labelAside.x, s),
      y: Ue(n.label.y, n.labelAside.y, s),
      width: n.label.width,
      height: n.label.height
    };
  }
  draw(e, n, s = 1) {
    const o = e.visible * Ut(e) * s;
    if (Q(this.root, o), o <= 0) return;
    Q(this.highlight, n);
    const r = it(e.status, "active");
    et(e.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, B(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), B(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), B(m.line, "style", r > 0 ? `stroke-width: ${z((this.style === "data" ? Et.dataWidth : Et.width) + Et.activeExtra * r)}px` : null), Q(m.line, f), Q(m.arrow, f));
    });
    const i = it(e.mark, "removed"), a = this.labelRect(1 - it(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    et(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const y = this.route.axis === "horizontal", v = this.labelBox?.textWidth ?? a.width, k = y ? a.x + c + (a.width - c - v) / 2 : a.x + c;
      m.set(d, { x: k, y: a.y, anchor: "start", width: v + 1, line: N.edgeLabel.line }), m.opacity(f), m.strike(i);
    });
    const l = a ? { x: a.x + Et.markInset, y: a.y + N.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? Et.glyphScale : 1 }, 0);
    const u = this.geometry.mid;
    for (this.status.draw(e.status, { x: u.x, y: u.y, scale: Et.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(T(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const h = Et.halo;
    this.rings.forEach((d, f) => {
      const p = e.pulses[f];
      if (!p) {
        Q(d, 0);
        return;
      }
      B(d, "style", `stroke-width: ${z(p.still ? h.still : h.start + h.grow * p.phase)}px`), Q(d, (p.still ? h.alphaStill : h.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const ge = {
  width: 1280,
  height: 720,
  pad: 36,
  maxScale: 1.35,
  minText: 11
}, P = {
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
function Ar(t, e) {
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
      const v = y[m.next++], k = o.get(v.to) ?? 0;
      k === 1 ? s.add(v.id) : k === 0 && (o.set(v.to, 1), p.push({ id: v.to, next: 0 }));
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
  const u = new Set(l);
  for (const f of t) u.has(f) || l.push(f);
  const h = /* @__PURE__ */ new Map();
  for (const f of l) {
    let p = 0;
    for (const m of i.get(f) ?? []) p = Math.max(p, (h.get(m) ?? 0) + 1);
    h.set(f, p);
  }
  for (let f = 0; f < P.balancePasses; f++) {
    const p = f % 2 === 0 ? l.slice().reverse() : l;
    for (const m of p) {
      const y = i.get(m) ?? [], v = r.get(m) ?? [];
      if (y.length === 0 && v.length === 0) continue;
      const k = y.length > 0 ? Math.max(...y.map((x) => h.get(x) ?? 0)) + 1 : -1 / 0, M = v.length > 0 ? Math.min(...v.map((x) => h.get(x) ?? 0)) - 1 : 1 / 0;
      if (k > M) continue;
      const b = [...y.map((x) => (h.get(x) ?? 0) + 1), ...v.map((x) => (h.get(x) ?? 0) - 1)].sort((x, S) => x - S), w = b[Math.floor((b.length - 1) / 2)] ?? 0;
      h.set(m, Math.min(M, Math.max(k, w)));
    }
  }
  const d = Math.min(0, ...h.values());
  for (const [f, p] of h) h.set(f, p - d);
  return { rank: h, reversed: s };
}
function $a(t, e = "units") {
  const n = t.nodes.map((_) => _.id), s = new Set(n), o = new Set(t.groups.map((_) => _.id)), r = /* @__PURE__ */ new Map();
  for (const _ of t.nodes) r.set(_.id, e === "units" && _.group !== null && o.has(_.group) ? `g:${_.group}` : `n:${_.id}`);
  const i = t.edges.filter((_) => s.has(_.from) && s.has(_.to) && _.from !== _.to), a = [], c = /* @__PURE__ */ new Set();
  for (const _ of t.nodes) {
    const R = r.get(_.id);
    c.has(R) || (c.add(R), a.push(R));
  }
  const l = [];
  for (const _ of i) {
    const R = r.get(_.from), C = r.get(_.to);
    R !== C && l.push({ id: _.id, from: R, to: C });
  }
  const u = Ar(a, l), h = /* @__PURE__ */ new Set();
  for (const _ of l)
    h.add(_.from), h.add(_.to);
  const d = a.filter((_) => !h.has(_));
  if (d.length > 1) {
    const _ = Math.max(0, ...[...u.rank].filter(([C]) => h.has(C)).map(([, C]) => C)) + 1, R = h.size > 0 ? _ : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((C, U) => u.rank.set(C, U % Math.max(1, R)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const _ of a) {
    const R = t.nodes.filter((q) => r.get(q.id) === _).map((q) => q.id), C = new Set(R), U = i.filter((q) => C.has(q.from) && C.has(q.to)).map((q) => ({ id: q.id, from: q.from, to: q.to })), re = Ar(R, U);
    let V = 0;
    for (const q of R) {
      const he = re.rank.get(q) ?? 0;
      p.set(q, he), V = Math.max(V, he);
    }
    f.set(_, V + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const _ of a) {
    const R = u.rank.get(_) ?? 0;
    m.set(R, Math.max(m.get(R) ?? 1, f.get(_) ?? 1));
  }
  const y = /* @__PURE__ */ new Map(), v = [];
  let k = 0;
  for (const _ of [...m.keys()].sort((R, C) => R - C))
    y.set(_, k), k > 0 && v.push(k), k += m.get(_) ?? 1;
  const M = /* @__PURE__ */ new Map();
  for (const _ of n) {
    const R = r.get(_);
    M.set(_, (y.get(u.rank.get(R) ?? 0) ?? 0) + (p.get(_) ?? 0));
  }
  const b = /* @__PURE__ */ new Set();
  for (const _ of i) (M.get(_.from) ?? 0) > (M.get(_.to) ?? 0) && b.add(_.id);
  const w = Math.max(0, k - 1);
  if (e === "units") return { rank: M, reversed: b, breaks: v, maxRank: w };
  const x = /* @__PURE__ */ new Map();
  for (const _ of t.nodes) {
    if (_.group === null || !o.has(_.group)) continue;
    const R = M.get(_.id) ?? 0, C = x.get(_.group);
    x.set(_.group, C ? [Math.min(C[0], R), Math.max(C[1], R)] : [R, R]);
  }
  const S = [];
  for (let _ = 1; _ <= w; _++) [...x.values()].some(([R, C]) => R < _ && _ <= C) || S.push(_);
  return { rank: M, reversed: b, breaks: S, maxRank: w };
}
function Zt(t, e) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(t) && n(e) ? P.nodeGap : n(t) || n(e) ? (P.nodeGap + P.dummyGap) / 2 : P.dummyGap;
}
function Qp(t) {
  const e = t.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(t.groups.map((g) => g.id));
  for (const { node: g, layer: E } of t.nodes) {
    const I = e ? g.height : g.width, A = { key: `n:${g.id}`, kind: "node", layer: E, c: I, m: e ? g.width : g.height, anchor: I / 2, group: g.group !== null && o.has(g.group) ? g.group : null, node: g, pos: 0, offset: 0 };
    n.push(A), s.set(A.key, A);
  }
  for (const g of t.anchors) {
    const E = Math.max(P.thin, P.corridorShare * g.corridor), I = { key: g.key, kind: "anchor", layer: g.layer, c: E, m: 0, anchor: E / 2, group: null, pos: 0, offset: 0, ...g.pin ? { pin: g.pin } : {} };
    n.push(I), s.set(I.key, I);
  }
  const r = /* @__PURE__ */ new Map();
  for (const g of n) {
    if (g.group === null) continue;
    const E = r.get(g.group);
    r.set(g.group, E ? { first: Math.min(E.first, g.layer), last: Math.max(E.last, g.layer) } : { first: g.layer, last: g.layer });
  }
  const i = Math.min(0, ...n.map((g) => g.layer));
  for (const g of t.groups)
    r.has(g.id) || (n.push({ key: `h:${g.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: g.id, pos: 0, offset: 0 }), r.set(g.id, { first: i, last: i }));
  const a = [];
  for (const g of t.edges) {
    const E = s.get(g.from), I = s.get(g.to);
    if (!E || !I || E.layer >= I.layer) continue;
    const A = g.edge, L = E.group, j = I.group, Z = E.layer, ee = I.layer, ne = (Z + ee) / 2;
    let me = Z + 1;
    for (let ue = Z + 1; ue < ee; ue += 2) Math.abs(ue - ne) < Math.abs(me - ne) && (me = ue);
    const ke = [E];
    let De = null, lt = null;
    const Ee = Math.max(P.lineHalf, P.corridorShare * 0.5 * A.corridor);
    for (let ue = Z + 1; ue < ee; ue++) {
      let Ae = null;
      const Ct = L !== null ? r.get(L) : void 0, _t = j !== null ? r.get(j) : void 0;
      if (L !== null && L === j) Ae = L;
      else {
        const Ge = Ct !== void 0 && ue <= Ct.last, ln = _t !== void 0 && ue >= _t.first;
        Ge && ln ? Ae = ue - Z <= ee - ue ? L : j : Ge ? Ae = L : ln && (Ae = j);
      }
      let ut;
      if (ue === me && g.labelled && A.label) {
        const Ge = A.labelGap + A.statusRoom;
        ut = e ? { key: `l:${A.id}`, kind: "label", layer: ue, c: A.label.height + Ge + Ee, m: A.label.width + 2 * P.labelPadMain, anchor: A.label.height + Ge, group: Ae, pos: 0, offset: 0 } : { key: `l:${A.id}`, kind: "label", layer: ue, c: Ee + Ge + A.label.width, m: A.label.height + 2 * P.labelPadMain, anchor: Ee, group: Ae, pos: 0, offset: 0 }, De = ut;
      } else {
        const Ge = Math.max(P.thin, P.corridorShare * A.corridor);
        ut = { key: `d:${A.id}:${String(ue)}`, kind: "dummy", layer: ue, c: Ge, m: 0, anchor: Ge / 2, group: Ae, pos: 0, offset: 0 };
      }
      ue === me && (lt = ut), n.push(ut), ke.push(ut);
    }
    ke.push(I), a.push({ id: A.id, edge: A, elements: ke, labelEl: De, midEl: lt ?? E });
  }
  const c = new Map(t.groups.map((g) => [g.id, g.labelWidth])), l = t.flip === !0 && !e, u = e || l ? 0 : P.groupHeader, h = l ? P.groupHeader : 0;
  if (!e)
    for (const [g, E] of r) {
      const I = l ? a.some((L) => L.elements.some((j, Z) => Z + 1 < L.elements.length && j.layer === E.last && j.group === g && L.elements[Z + 1].group !== g)) : a.some((L) => L.elements.some((j, Z) => Z > 0 && j.layer === E.first && j.group === g && L.elements[Z - 1].group !== g)), A = l ? E.last : E.first;
      I && n.push({ key: `t:${g}`, kind: "title", layer: A, c: c.get(g) ?? 0, m: 0, anchor: 0, group: g, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((g) => g.layer)), f = Math.max(...n.map((g) => g.layer));
  for (const [g, E] of r)
    for (let I = E.first; I <= E.last; I++)
      n.some((A) => A.layer === I && A.group === g) || n.push({ key: `h:${g}:${String(I)}`, kind: "hold", layer: I, c: 0, m: 0, anchor: 0, group: g, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const g of n) p[g.layer - d]?.push(g);
  const m = (g) => g - d, y = /* @__PURE__ */ new Map(), v = /* @__PURE__ */ new Map(), k = /* @__PURE__ */ new Map(), M = (g, E, I) => {
    let A = k.get(g);
    A || (A = /* @__PURE__ */ new Map(), k.set(g, A)), A.set(E, I);
  };
  for (const g of a)
    for (let E = 0; E + 1 < g.elements.length; E++) {
      const I = g.elements[E], A = g.elements[E + 1];
      v.set(I, [...v.get(I) ?? [], A]), y.set(A, [...y.get(A) ?? [], I]);
      const L = I.kind !== "node" && A.kind !== "node" ? 8 : I.kind !== "node" || A.kind !== "node" ? 2 : 1;
      M(I, A, L), M(A, I, L);
    }
  const b = t.nodes.map(({ node: g }) => s.get(`n:${g.id}`)).filter((g) => g !== void 0);
  sm(p, y, v, b, a);
  const w = /* @__PURE__ */ new Map();
  for (const [g, E] of r) w.set(g, { group: g, first: E.first, last: E.last, members: n.filter((I) => I.group === g), size: 0, top: 0 });
  rm(p, a, w, m), im(a);
  for (const g of w.values()) am(g, p, m, y, v, k, e, c.get(g.group) ?? 0);
  cm(p, w, y, v, k);
  const x = (g) => {
    if (g.group !== null) {
      const E = w.get(g.group);
      if (E) return E.top + g.offset;
    }
    return g.pos;
  };
  lm(a, p, m, w, x);
  const S = um(a, x), _ = /* @__PURE__ */ new Map();
  for (const g of a) {
    const E = g.elements[0], I = g.elements[g.elements.length - 1], A = [{ layer: E.layer, m: 0, c: S.get(`out:${g.id}`) ?? x(E) + E.anchor, el: E, side: "start" }];
    for (let L = 1; L + 1 < g.elements.length; L++) {
      const j = g.elements[L], Z = x(j) + j.anchor;
      j.kind === "label" ? A.push({ layer: j.layer, m: 0, c: Z, el: j, side: "start" }, { layer: j.layer, m: 0, c: Z, el: j, side: "end" }) : A.push({ layer: j.layer, m: 0, c: Z, el: j, side: "through" });
    }
    A.push({ layer: I.layer, m: 0, c: S.get(`in:${g.id}`) ?? x(I) + I.anchor, el: I, side: "end" });
    for (let L = 1; L < A.length; L++) {
      const j = A[L], Z = A[L - 1];
      (j.el.kind === "dummy" && Math.abs(j.c - Z.c) < P.snap || Math.abs(j.c - Z.c) < 0.5) && (j.c = Z.c);
    }
    for (let L = A.length - 2; L > 0; L--) {
      const j = A[L], Z = A[L + 1];
      j.el.kind === "dummy" && Math.abs(j.c - Z.c) < P.snap && (j.c = Z.c);
    }
    for (let L = 1; L < A.length; L++) {
      const j = A[L], Z = A[L - 1];
      j.el.kind === "node" && Math.abs(j.c - Z.c) < 2 && (j.c = Z.c);
    }
    _.set(g.id, A);
  }
  const R = [];
  for (const [g, E] of _)
    for (let I = 0; I + 1 < E.length; I++) {
      const A = E[I], L = E[I + 1];
      A.layer === L.layer || Math.abs(A.c - L.c) < 0.5 || R.push({ chain: g, index: I, layer: A.layer, a: A, b: L, lo: 0, hi: 0, lane: 0 });
    }
  const C = /* @__PURE__ */ new Map();
  for (const g of R) C.set(g.layer, [...C.get(g.layer) ?? [], g]);
  const U = /* @__PURE__ */ new Map(), re = (g, E) => g.el.kind === "node" ? E === "start" ? P.startClear : P.endClear : g.el.kind === "label" ? P.corner : 0;
  for (const [g, E] of C) {
    const I = em(E.map((L) => [Math.min(L.a.c, L.b.c) - P.laneGap / 2, Math.max(L.a.c, L.b.c) + P.laneGap / 2]));
    let A = Math.max(...E.map((L) => re(L.a, "start") + re(L.b, "end"))) + 2 * P.corner + (I - 1) * P.laneGap;
    for (const L of w.values())
      L.last === g && (A += P.groupPad + P.bendClear + h), L.first === g + 1 && (A += P.groupPad + P.bendClear + u);
    U.set(m(g + 1), A);
  }
  const V = p.map((g) => Math.max(0, ...g.map((E) => E.m))), q = /* @__PURE__ */ new Map(), he = /* @__PURE__ */ new Map();
  for (const g of w.values())
    q.set(g.group, P.groupPad + u), he.set(g.group, P.groupPad + h);
  const G = [...w.values()].map((g) => ({ ...g, first: m(g.first), last: m(g.last) })), te = [];
  for (const g of a) {
    const E = g.elements[0], I = g.elements[g.elements.length - 1], A = g.edge.run ?? 0;
    A > 0 && E.kind === "node" && I.kind === "node" && te.push({ a: m(E.layer), b: m(I.layer), half: (E.m + I.m) / 2, run: A });
  }
  let ie = Cr(p, V, G, q, he, e, U, te);
  if (e) {
    let g = !1;
    for (const E of G) {
      const I = jr(E, ie, V, he) - Rr(E, ie, V, q), A = (c.get(E.group) ?? 0) + 2 * P.groupPad;
      if (I < A) {
        const L = (A - I) / 2;
        q.set(E.group, (q.get(E.group) ?? 0) + L), he.set(E.group, (he.get(E.group) ?? 0) + L), g = !0;
      }
    }
    g && (ie = Cr(p, V, G, q, he, e, U, te));
  }
  const J = (g) => ie[m(g.layer)] ?? 0, oe = /* @__PURE__ */ new Map();
  for (const g of b) oe.set(g.node?.id ?? g.key, { m: J(g) - g.m / 2, c: x(g), mw: g.m, cw: g.c });
  const ce = /* @__PURE__ */ new Map();
  for (const g of G) {
    const E = Rr(g, ie, V, q), I = jr(g, ie, V, he);
    let A = 1 / 0, L = -1 / 0;
    for (const ne of g.members) {
      if (ne.kind === "hold" || ne.kind === "title") continue;
      const me = ie[m(ne.layer)] ?? 0;
      A = Math.min(A, me - ne.m / 2), L = Math.max(L, me + ne.m / 2);
    }
    let j = A === 1 / 0 ? E : A - P.groupPad - u, Z = L === -1 / 0 ? I : L + P.groupPad + h;
    const ee = e ? (c.get(g.group) ?? 0) + 2 * P.groupPad : 0;
    if (Z - j < ee) {
      const ne = (ee - (Z - j)) / 2;
      j = Math.max(E, j - ne), Z = Math.min(I, Math.max(Z + ne, j + ee));
    }
    ce.set(g.group, { m: j, c: g.top, mw: Z - j, cw: g.size });
  }
  for (const g of _.values())
    for (const E of g) {
      const I = E.el, A = J(I), L = I.node?.attach, j = E.c - x(I);
      I.kind === "node" ? E.m = E.side === "start" ? A + I.m / 2 - (L?.far(j, I.c) ?? 0) : A - I.m / 2 + (L?.near(j, I.c) ?? 0) : I.kind === "label" ? E.m = E.side === "start" ? A - I.m / 2 : A + I.m / 2 : E.m = A;
    }
  const ae = /* @__PURE__ */ new Map();
  for (const g of a) for (const E of g.elements) E.kind !== "node" && ae.set(E, g.id);
  const Ie = [...ce.values()];
  for (const g of R) {
    const E = Math.min(g.a.c, g.b.c) - P.bendClear, I = Math.max(g.a.c, g.b.c) + P.bendClear, A = (Z, ee) => ee > E && Z < I;
    let L = g.a.m, j = g.b.m;
    g.a.el.kind === "node" ? L = J(g.a.el) + g.a.el.m / 2 + P.startClear : g.a.el.kind === "label" && (L = g.a.m + P.corner), g.b.el.kind === "node" ? j = J(g.b.el) - g.b.el.m / 2 - P.endClear : g.b.el.kind === "label" && (j = g.b.m - P.corner);
    for (const Z of p[m(g.a.layer)] ?? [])
      Z === g.a.el || Z.kind !== "node" && Z.kind !== "label" || ae.get(Z) === g.chain || A(x(Z), x(Z) + Z.c) && (L = Math.max(L, J(Z) + Z.m / 2 + P.bendClear));
    for (const Z of p[m(g.b.layer)] ?? [])
      Z === g.b.el || Z.kind !== "node" && Z.kind !== "label" || ae.get(Z) === g.chain || A(x(Z), x(Z) + Z.c) && (j = Math.min(j, J(Z) - Z.m / 2 - P.bendClear));
    for (const Z of Ie) {
      if (!A(Z.c, Z.c + Z.cw)) continue;
      const ee = Z.m, ne = Z.m + Z.mw;
      ee > g.a.m && ee < g.b.m && (j = Math.min(j, ee - P.bendClear)), ne > g.a.m && ne < g.b.m && (L = Math.max(L, ne + P.bendClear));
    }
    if (j - L < 2) {
      const Z = (ie[m(g.a.layer)] ?? 0) + (V[m(g.a.layer)] ?? 0) / 2, ee = (ie[m(g.b.layer)] ?? 0) - (V[m(g.b.layer)] ?? 0) / 2, ne = Math.min(g.b.m - 1, Math.max(g.a.m + 1, (Z + ee) / 2));
      L = ne - 1, j = ne + 1;
    }
    g.lo = L, g.hi = j;
  }
  for (const g of C.values()) tm(g);
  const X = /* @__PURE__ */ new Map();
  for (const g of a) {
    const E = _.get(g.id) ?? [], I = /* @__PURE__ */ new Map();
    for (const Ee of R) Ee.chain === g.id && I.set(Ee.index, Ee.lane);
    const A = [];
    E.forEach((Ee, ue) => {
      A.push({ m: Ee.m, c: Ee.c });
      const Ae = I.get(ue), Ct = E[ue + 1];
      Ae !== void 0 && Ct && A.push({ m: Ae, c: Ee.c }, { m: Ae, c: Ct.c });
    });
    const L = Xn(qn(A));
    let j = null, Z = null;
    const ee = g.edge.label;
    if (ee && g.labelEl) {
      const Ee = J(g.labelEl), ue = x(g.labelEl) + g.labelEl.anchor;
      e ? (j = { m: Ee - ee.width / 2, c: ue - g.edge.labelGap - ee.height, mw: ee.width, cw: ee.height }, Z = { ...j, c: j.c - g.edge.statusRoom }) : (j = { m: Ee - ee.height / 2, c: ue + g.edge.labelGap, mw: ee.height, cw: ee.width }, Z = { ...j, c: j.c + g.edge.statusRoom });
    }
    const ne = E[0], me = E[E.length - 1], ke = g.midEl, De = E.find((Ee) => Ee.el === ke), lt = ke === g.elements[0] || !De ? { m: ne.m, c: ne.c } : { m: J(ke), c: De.c };
    X.set(g.id, { cubics: L, first: { m: ne.m, c: ne.c }, last: { m: me.m, c: me.c }, label: j, labelAside: Z, mid: lt });
  }
  let le = 1 / 0, $ = -1 / 0, F = 1 / 0, Y = -1 / 0;
  const H = (g) => {
    le = Math.min(le, g.m), $ = Math.max($, g.m + g.mw), F = Math.min(F, g.c), Y = Math.max(Y, g.c + g.cw);
  };
  for (const g of oe.values()) H(g);
  for (const g of ce.values()) H(g);
  for (const g of X.values()) {
    for (const E of g.cubics) for (const I of E) H({ m: I.m, c: I.c, mw: 0, cw: 0 });
    g.label && H(g.label), g.labelAside && H(g.labelAside);
  }
  for (const g of p) for (const E of g) E.kind === "anchor" && H({ m: J(E), c: x(E), mw: 0, cw: E.c });
  return le === 1 / 0 && (le = 0, $ = 0, F = 0, Y = 0), { nodes: oe, groups: ce, chains: X, extent: { m0: le, m1: $, c0: F, c1: Y } };
}
function em(t) {
  const e = [];
  for (const [o, r] of t) e.push([o, 1], [r, -1]);
  e.sort((o, r) => o[0] - r[0] || o[1] - r[1]);
  let n = 0, s = 0;
  for (const [, o] of e)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function tm(t) {
  const e = (r) => [Math.min(r.a.c, r.b.c), Math.max(r.a.c, r.b.c)], n = t.slice().sort((r, i) => e(r)[0] - e(i)[0]), s = [];
  let o = -1 / 0;
  for (const r of n) {
    const [i, a] = e(r), c = s[s.length - 1];
    c && i < o + P.laneGap ? (c.push(r), o = Math.max(o, a)) : (s.push([r]), o = a);
  }
  for (const r of s) {
    const i = (f) => (f.a.c + f.b.c) / 2, a = r.filter((f) => f.b.c < f.a.c).sort((f, p) => i(f) - i(p)), c = r.filter((f) => f.b.c > f.a.c).sort((f, p) => i(p) - i(f)), l = [...a, ...c], u = Math.max(...l.map((f) => f.lo)), h = Math.min(...l.map((f) => f.hi)), d = l.length;
    if (d === 1 || h - u >= 0) {
      const f = Math.max(0, h - u), p = d > 1 ? Math.min(P.laneGap * 1.5, f / (d - 1)) : 0, m = (u + h) / 2;
      l.forEach((y, v) => {
        y.lane = d === 1 ? (y.lo + y.hi) / 2 : m + (v - (d - 1) / 2) * p;
      });
    } else
      for (const f of l) f.lane = (f.lo + f.hi) / 2;
  }
}
function qn(t) {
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
function Rr(t, e, n, s) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (s.get(t.group) ?? 0);
}
function jr(t, e, n, s) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (s.get(t.group) ?? 0);
}
function Cr(t, e, n, s, o, r, i, a = []) {
  const c = [], l = r ? P.minRankGapRight : P.minRankGapDown;
  let u = 0;
  for (let h = 0; h < t.length; h++) {
    if (h === 0) {
      c.push(0);
      continue;
    }
    let d = P.layerGap;
    const f = t[h]?.some((p) => p.kind === "node") ? h - 1 : h;
    d = Math.max(d, (l - (e[f] ?? 0)) / 2, i.get(h) ?? 0);
    for (const p of n)
      p.first === h && (d = Math.max(d, (s.get(p.group) ?? 0) + P.frameClear)), p.last === h - 1 && (d = Math.max(d, (o.get(p.group) ?? 0) + P.frameClear));
    u += (e[h - 1] ?? 0) / 2 + d + (e[h] ?? 0) / 2;
    for (const p of a) p.b === h && p.a < h && (u = Math.max(u, (c[p.a] ?? 0) + p.half + p.run));
    c.push(u);
  }
  return c;
}
function nm(t, e, n) {
  const s = t[n], o = t[n + 1];
  if (!s || !o || s.length === 0 || o.length === 0) return 0;
  const r = new Map(o.map((u, h) => [u, h])), i = [];
  for (const u of s) {
    const h = [];
    for (const d of e.get(u) ?? []) {
      const f = r.get(d);
      f !== void 0 && h.push(f);
    }
    h.sort((d, f) => d - f), i.push(...h);
  }
  const a = new Array(o.length + 1).fill(0);
  let c = 0, l = 0;
  for (const u of i) {
    let h = 0;
    for (let d = u + 1; d > 0; d -= d & -d) h += a[d] ?? 0;
    c += l - h;
    for (let d = u + 1; d <= o.length; d += d & -d) a[d] = (a[d] ?? 0) + 1;
    l++;
  }
  return c;
}
function Nr(t, e) {
  let n = 0;
  for (let s = 0; s + 1 < t.length; s++) n += nm(t, e, s);
  return n;
}
function Gn(t, e) {
  let n = 0;
  for (const s of t) for (const o of e) s > o && n++;
  return n;
}
function sm(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  let i = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const y = m.pop();
      if (r.has(y)) continue;
      r.set(y, i++);
      const v = n.get(y) ?? [];
      for (let k = v.length - 1; k >= 0; k--) m.push(v[k]);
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
      for (const v of y) {
        if (v.group === null) continue;
        const k = m.get(v.group) ?? { sum: 0, n: 0 };
        k.sum += p(v), k.n += 1, m.set(v.group, k);
      }
    for (const [y, v] of m) c.set(y, v.sum / v.n);
  }, u = (p) => r.get(p) ?? 0;
  l(u);
  for (let p = 0; p < t.length; p++) t[p] = Zr(t[p] ?? [], u, c);
  let h = t.map((p) => p.slice()), d = Nr(t, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, y = /* @__PURE__ */ new Map();
    for (const b of t) b.forEach((w, x) => y.set(w, b.length > 1 ? x / (b.length - 1) : 0.5));
    const v = m ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const b of v) {
      const w = t[b] ?? [], x = (_) => {
        const C = ((m ? e.get(_) : n.get(_)) ?? []).map((U) => y.get(U)).filter((U) => U !== void 0);
        return C.length === 0 ? y.get(_) ?? 0 : C.reduce((U, re) => U + re, 0) / C.length;
      }, S = new Map(w.map((_) => [_, x(_)]));
      t[b] = Zr(w, (_) => S.get(_) ?? 0, c), t[b]?.forEach((_, R, C) => y.set(_, C.length > 1 ? R / (C.length - 1) : 0.5));
    }
    const k = /* @__PURE__ */ new Map();
    for (const b of t) b.forEach((w, x) => k.set(w, b.length > 1 ? x / (b.length - 1) : 0.5));
    l((b) => k.get(b) ?? 0), om(t, e, n);
    const M = Nr(t, n);
    M < d ? (d = M, h = t.map((b) => b.slice()), f = 0) : f++;
  }
  for (let p = 0; p < t.length; p++) t[p] = h[p] ?? [];
}
function om(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const r of t) r.forEach((i, a) => s.set(i, a));
  const o = (r, i) => (i.get(r) ?? []).map((a) => s.get(a) ?? 0);
  for (let r = 0; r < 6; r++) {
    let i = !1;
    for (let a = 0; a < t.length; a++) {
      const c = t[a];
      if (c)
        for (let l = 0; l + 1 < c.length; l++) {
          const u = c[l], h = c[l + 1];
          if (u.group !== h.group || u.kind === "title" || h.kind === "title" || u.pin || h.pin) continue;
          const d = o(u, e), f = o(h, e), p = o(u, n), m = o(h, n), y = Gn(d, f) + Gn(p, m);
          Gn(f, d) + Gn(m, p) < y && (c[l] = h, c[l + 1] = u, s.set(u, l + 1), s.set(h, l), i = !0);
        }
    }
    if (!i) break;
  }
}
function Zr(t, e, n) {
  const s = (h) => h.pin === "first" ? -1e9 : h.pin === "last" ? 1e9 : e(h), o = [], r = /* @__PURE__ */ new Map();
  for (const h of t) {
    if (h.group === null) {
      o.push({ key: s(h), els: [h], group: null });
      continue;
    }
    let d = r.get(h.group);
    d || (d = { key: 0, els: [], group: h.group }, r.set(h.group, d), o.push(d)), d.els.push(h);
  }
  const i = (h) => h.kind === "title" ? -1 / 0 : s(h);
  for (const h of r.values()) {
    h.els.sort((f, p) => i(f) - i(p));
    const d = h.els.filter((f) => f.kind !== "title");
    h.key = d.length > 0 ? d.reduce((f, p) => f + s(p), 0) / d.length : 0;
  }
  const a = o.map((h, d) => ({ entry: h, index: d }));
  a.sort((h, d) => h.entry.key - d.entry.key || h.index - d.index);
  const c = a.map((h) => h.entry), l = c.map((h, d) => h.group !== null ? d : -1).filter((h) => h >= 0), u = c.filter((h) => h.group !== null).sort((h, d) => (n.get(h.group ?? "") ?? 0) - (n.get(d.group ?? "") ?? 0) || (h.group ?? "").localeCompare(d.group ?? ""));
  return l.forEach((h, d) => {
    c[h] = u[d];
  }), c.flatMap((h) => h.els);
}
function rm(t, e, n, s) {
  for (const o of n.values())
    for (const r of e) {
      const i = r.elements.filter((l) => l.group !== o.group && l.layer >= o.first && l.layer <= o.last && l.kind !== "node");
      if (i.length < 2) continue;
      const a = (l) => {
        const u = t[s(l.layer)] ?? [], h = u.indexOf(l), d = u.findIndex((f) => f.group === o.group);
        return d < 0 || h < 0 ? null : h < d ? "before" : "after";
      }, c = a(i[0]);
      if (c !== null)
        for (const l of i.slice(1)) {
          const u = a(l);
          if (u === c || u === null) continue;
          const h = t[s(l.layer)] ?? [];
          if (h.splice(h.indexOf(l), 1), c === "before") h.splice(h.findIndex((d) => d.group === o.group), 0, l);
          else {
            let d = -1;
            h.forEach((f, p) => {
              f.group === o.group && (d = p);
            }), h.splice(d + 1, 0, l);
          }
        }
    }
}
function Ma(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(P.portEdge, n.nearStart), Math.max(P.portEdge, n.nearEnd)] : [Math.max(P.portEdge, n.farStart), Math.max(P.portEdge, n.farEnd)] : [P.portEdge, P.portEdge];
}
function _a(t, e) {
  return Math.max(P.portGap, Math.min(P.portCorridorMax, t + e));
}
function im(t) {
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
      const [l, u] = Ma(s.node, i), h = Math.max(0, ...a);
      r = Math.max(r, l + u + (c - 1) * _a(h, h) + (c > 1 ? 0 : 2 * P.portEdge));
    }
    r > s.c + 0.01 && (s.c = Math.ceil(r / 2) * 2, s.anchor = s.c / 2);
  }
}
function am(t, e, n, s, o, r, i, a) {
  const c = new Set(t.members), l = [];
  for (let k = t.first; k <= t.last; k++) l.push((e[n(k)] ?? []).filter((M) => c.has(M)));
  for (const k of l) {
    let M = 0;
    k.forEach((b, w) => {
      w > 0 && (M += Zt(k[w - 1], b)), b.offset = M, M += b.c;
    });
  }
  for (let k = 0; k < 30; k++) {
    const M = k % 2 === 0 ? l : l.slice().reverse();
    for (const b of M)
      b.forEach((w, x) => {
        if (w.kind === "title") return;
        const S = [...s.get(w) ?? [], ...o.get(w) ?? []].filter((V) => c.has(V));
        let _ = w.offset;
        if (S.length > 0) {
          let V = 0, q = 0;
          for (const he of S) {
            const G = r.get(w)?.get(he) ?? 1;
            V += G * (he.offset + he.anchor), q += G;
          }
          _ = V / q - w.anchor;
        }
        const R = b[x - 1], C = b[x + 1], U = R ? R.offset + R.c + Zt(R, w) : -1 / 0, re = C ? C.offset - w.c - Zt(w, C) : 1 / 0;
        w.offset = Math.min(Math.max(_, U), Math.max(U, re));
      });
  }
  const u = l.find((k) => k.some((M) => M.kind === "title")), h = u?.find((k) => k.kind === "title");
  if (u && h) {
    const k = t.members.filter((w) => w.kind !== "hold" && w.kind !== "title");
    h.offset = k.length > 0 ? Math.min(...k.map((w) => w.offset)) : 0;
    let M = h.offset + h.c, b = h;
    for (const w of u)
      w === h || w.kind === "hold" || (w.offset = Math.max(w.offset, M + Zt(b, w)), M = w.offset + w.c, b = w);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const k of t.members)
    k.kind !== "hold" && (d = Math.min(d, k.offset), f = Math.max(f, k.offset + k.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = P.groupPad + (i ? P.groupHeader : 0);
  let m = f - d;
  const y = i ? P.groupHeader : a;
  let v = 0;
  m < y && (v = (y - m) / 2, m = y);
  for (const k of t.members) k.offset = k.kind === "hold" ? p + v : k.offset - d + p + v;
  t.size = p + m + P.groupPad;
}
function cm(t, e, n, s, o) {
  const r = [], i = /* @__PURE__ */ new Map();
  for (const v of e.values()) {
    const k = { kind: "block", block: v, top: 0 };
    r.push(k);
    for (const M of v.members) i.set(M, k);
  }
  for (const v of t)
    for (const k of v) {
      if (i.has(k)) continue;
      const M = { kind: "el", el: k, top: 0 };
      r.push(M), i.set(k, M);
    }
  const a = (v) => v.kind === "el" ? v.el.c : v.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const v of r)
    c.set(v, /* @__PURE__ */ new Map()), l.set(v, /* @__PURE__ */ new Map());
  for (const v of t)
    for (let k = 0; k + 1 < v.length; k++) {
      const M = v[k], b = v[k + 1], w = i.get(M), x = i.get(b);
      if (w === x) continue;
      const S = w.kind === "block" || x.kind === "block" ? P.blockGap : Zt(M, b), _ = l.get(w)?.get(x) ?? -1 / 0;
      S > _ && (l.get(w)?.set(x, S), c.get(x)?.set(w, S));
    }
  const u = new Map(r.map((v) => [v, c.get(v)?.size ?? 0])), h = r.filter((v) => u.get(v) === 0), d = [];
  for (; h.length > 0; ) {
    const v = h.shift();
    d.push(v);
    for (const k of l.get(v)?.keys() ?? []) {
      const M = (u.get(k) ?? 0) - 1;
      u.set(k, M), M === 0 && h.push(k);
    }
  }
  if (d.length < r.length) {
    const v = new Set(d);
    for (const k of r) v.has(k) || d.push(k);
  }
  for (const v of d) {
    let k = 0;
    for (const [M, b] of c.get(v) ?? []) k = Math.max(k, M.top + a(M) + b);
    v.top = k;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [v, k] of i) f.set(v, k.kind === "block" ? v.offset + v.anchor : v.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const v of r) {
    const k = [], M = v.kind === "el" ? [v.el] : v.block.members;
    for (const b of M)
      for (const w of [...n.get(b) ?? [], ...s.get(b) ?? []]) {
        const x = i.get(w);
        !x || x === v || k.push({ own: f.get(b) ?? 0, other: x, otherRel: f.get(w) ?? 0, w: o.get(b)?.get(w) ?? 1 });
      }
    p.set(v, k);
  }
  const m = /* @__PURE__ */ new Map();
  for (const v of r) m.set(v, { preds: [...c.get(v) ?? []], succs: [...l.get(v) ?? []] });
  const y = d.slice().reverse();
  for (let v = 0; v < 60; v++) {
    const k = v % 2 === 0 ? d : y;
    let M = 0;
    for (const b of k) {
      const w = p.get(b) ?? [];
      if (w.length === 0) continue;
      let x = 0, S = 0;
      for (const V of w)
        x += V.w * (V.other.top + V.otherRel - V.own), S += V.w;
      const _ = x / S;
      let R = -1 / 0, C = 1 / 0;
      const U = m.get(b);
      for (const [V, q] of U?.preds ?? []) R = Math.max(R, V.top + a(V) + q);
      for (const [V, q] of U?.succs ?? []) C = Math.min(C, V.top - a(b) - q);
      R > C && (C = R);
      const re = Math.min(Math.max(_, R), C);
      M = Math.max(M, Math.abs(re - b.top)), b.top = re;
    }
    if (M < 0.05 && v > 4) break;
  }
  for (const v of r)
    v.kind === "el" ? v.el.pos = v.top : v.block.top = v.top;
}
function lm(t, e, n, s, o) {
  const r = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? s.get(l.group) : void 0;
    return h ? h.top + h.size + P.blockGap : o(l) + l.c + Zt(l, u);
  }, i = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? s.get(l.group) : void 0;
    return h ? h.top - P.blockGap : o(l) - Zt(u, l);
  }, a = (l, u) => {
    const h = e[n(l.layer)] ?? [], d = h.indexOf(l), f = h[d - 1], p = h[d + 1], m = o(l) + u;
    if (f && r(f, l) > m + 0.01 || p && m + l.c > i(p, l) + 0.01) return !1;
    const y = l.group !== null ? s.get(l.group) : void 0;
    if (y) {
      const v = l.offset + u;
      if (v < P.groupPad - 0.01 || v + l.c > y.size - P.groupPad + 0.01) return !1;
      l.offset = v;
    } else l.pos += u;
    return !0;
  }, c = (l) => l.kind === "node" ? o(l) + (l.node?.attach?.centre(l.c) ?? l.c / 2) : o(l) + l.anchor;
  for (let l = 0; l < 3; l++)
    for (const u of t)
      for (let h = 1; h + 1 < u.elements.length; h++) {
        const d = u.elements[h];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = o(d) + d.anchor, p = [c(u.elements[h - 1]) - f, c(u.elements[h + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < P.straightReach).sort((m, y) => Math.abs(m) - Math.abs(y));
        for (const m of p) if (a(d, m)) break;
      }
}
function um(t, e) {
  const n = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), o = (r, i, a, c, l) => {
    let u = s.get(r);
    u || (u = /* @__PURE__ */ new Map(), s.set(r, u)), u.set(i, [...u.get(i) ?? [], { key: a, other: c, corridor: l }]);
  };
  for (const r of t) {
    const i = r.elements[0], a = r.elements[r.elements.length - 1], c = r.elements[1], l = r.elements[r.elements.length - 2];
    i.kind === "node" && o(i, "far", `out:${r.id}`, e(c) + c.anchor, r.edge.corridor), a.kind === "node" && o(a, "near", `in:${r.id}`, e(l) + l.anchor, r.edge.corridor);
  }
  for (const [r, i] of s)
    for (const [a, c] of i) {
      c.sort((S, _) => S.other - _.other || S.key.localeCompare(_.key));
      const l = e(r), [u, h] = Ma(r.node, a), d = r.node?.span?.(a, r.c), f = l + (d ? d[0] : u), p = l + (d ? d[1] : r.c - h), m = Math.min(Math.max(f, l + (r.node?.attach?.centre(r.c) ?? r.c / 2)), Math.max(f, p)), y = c.length;
      if (y === 1) {
        const S = c[0];
        n.set(S.key, m);
        continue;
      }
      const v = [];
      for (let S = 0; S + 1 < y; S++) v.push(Math.max(P.portSpread, _a(c[S].corridor, c[S + 1].corridor)));
      const k = v.reduce((S, _) => S + _, 0), M = k > 0 ? Math.min(1, Math.max(0, p - f) / k) : 0, b = k * M;
      let w = m - b / 2;
      w < f && (w = f), w + b > p && (w = Math.max(f, p - b));
      let x = w;
      c.forEach((S, _) => {
        n.set(S.key, x), x += (v[_] ?? 0) * M;
      });
    }
  return n;
}
function Lr(t, e) {
  return [t, { m: t.m + (e.m - t.m) / 3, c: t.c + (e.c - t.c) / 3 }, { m: t.m + 2 * (e.m - t.m) / 3, c: t.c + 2 * (e.c - t.c) / 3 }, e];
}
const Hn = 0.5523;
function Xn(t) {
  const e = [];
  if (t.length < 2) return e;
  let n = t[0];
  for (let s = 1; s < t.length; s++) {
    const o = t[s], r = t[s + 1];
    if (!r) {
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && e.push(Lr(n, o));
      break;
    }
    const i = t[s - 1], a = Math.hypot(o.m - i.m, o.c - i.c), c = Math.hypot(r.m - o.m, r.c - o.c), l = Math.min(P.corner, a / 2, c / 2), u = { m: (o.m - i.m) / (a || 1), c: (o.c - i.c) / (a || 1) }, h = { m: (r.m - o.m) / (c || 1), c: (r.c - o.c) / (c || 1) }, d = { m: o.m - u.m * l, c: o.c - u.c * l }, f = { m: o.m + h.m * l, c: o.c + h.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(Lr(n, d)), l > 0.01 && e.push([d, { m: d.m + u.m * l * Hn, c: d.c + u.c * l * Hn }, { m: f.m - h.m * l * Hn, c: f.c - h.c * l * Hn }, f]), n = f;
  }
  return e;
}
function eo(t, e) {
  return Math.max(0, t.bands.findIndex(([n, s]) => e >= n && e <= s));
}
function hm(t) {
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
function to(t, e, n) {
  const s = t.direction === "right", o = new Set(t.nodes.map(($) => $.id)), i = t.edges.filter(($) => o.has($.from) && o.has($.to) && $.from !== $.to).map(($) => {
    const F = e.reversed.has($.id), Y = F ? $.to : $.from, H = F ? $.from : $.to;
    return { edge: $, u: Y, v: H, reversed: F, bu: eo(n, e.rank.get(Y) ?? 0), bv: eo(n, e.rank.get(H) ?? 0) };
  }), a = i.filter(($) => $.bu !== $.bv), c = ($) => $.bv === $.bu + 1, l = [];
  n.bands.forEach(([$, F], Y) => {
    const H = a.some((j) => j.bv === Y) ? 1 : 0, g = { right: s, flip: n.bands.length > 1 && Y % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, E = /* @__PURE__ */ new Set();
    for (const j of t.nodes) {
      const Z = e.rank.get(j.id) ?? 0;
      Z < $ || Z > F || (E.add(j.id), g.nodes.push({ node: j, layer: 2 * (Z - $ + H) }));
    }
    const I = new Set(t.nodes.filter((j) => E.has(j.id) && j.group !== null).map((j) => j.group));
    g.groups = t.groups.filter((j) => I.has(j.id) || Y === 0 && !t.nodes.some((Z) => Z.group === j.id));
    const A = 2 * (F - $ + H + 1), L = (j) => 2 * ((e.rank.get(j) ?? 0) - $ + H);
    for (const j of i)
      if (j.bu === Y && j.bv === Y) g.edges.push({ edge: j.edge, from: `n:${j.u}`, to: `n:${j.v}`, labelled: !0 });
      else if (j.bu === Y) {
        const Z = `x:${j.edge.id}`, ee = c(j);
        g.anchors.push({ key: Z, layer: ee ? L(j.u) + 2 : A, corridor: j.edge.corridor, ...ee ? { pin: "last" } : {} }), g.edges.push({ edge: j.edge, from: `n:${j.u}`, to: Z, labelled: !0 });
      } else if (j.bv === Y) {
        const Z = `e:${j.edge.id}`, ee = c(j);
        g.anchors.push({ key: Z, layer: ee ? L(j.v) - 2 : 0, corridor: j.edge.corridor, ...ee ? { pin: "first" } : {} }), g.edges.push({ edge: j.edge, from: Z, to: `n:${j.v}`, labelled: !1 });
      }
    l.push(Qp(g));
  });
  const u = n.bands.length > 1;
  for (let $ = 1; $ < l.length; $ += 2) u && (l[$] = hm(l[$]));
  const h = ($) => $ % 2 === 0 ? "high" : "low", d = ($) => $ % 2 === 0 ? "low" : "high", f = ($) => h($.bu) === d($.bv) && !c($), p = Math.min(P.gutterLaneMax, Math.max(P.laneGap, ...a.map(($) => P.corridorShare * $.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const $ of a) {
    if (f($)) continue;
    const F = $.bv - 1;
    m.set(F, [...m.get(F) ?? [], $]);
  }
  const y = Math.max(0, ...l.map(($) => $.extent.m1 - $.extent.m0)), v = [];
  let k = 0;
  l.forEach(($, F) => {
    const Y = F % 2 === 1 && u ? y - $.extent.m1 : -$.extent.m0;
    v.push({ dm: Y, dc: k - $.extent.c0 });
    const H = m.get(F)?.length ?? 0;
    k += $.extent.c1 - $.extent.c0 + 2 * P.gutterPad + Math.max(0, H - 1) * p;
  });
  const M = ($, F) => ({ m: F.m + (v[$]?.dm ?? 0), c: F.c + (v[$]?.dc ?? 0) }), b = ($, F) => ({ ...F, m: F.m + (v[$]?.dm ?? 0), c: F.c + (v[$]?.dc ?? 0) }), w = ($) => {
    const F = l[$.bu]?.chains.get($.edge.id);
    return F ? M($.bu, F.last) : { m: 0, c: 0 };
  }, x = ($) => {
    const F = l[$.bv]?.chains.get($.edge.id);
    return F ? M($.bv, F.first) : { m: 0, c: 0 };
  }, S = /* @__PURE__ */ new Map();
  for (const $ of ["high", "low"]) {
    const F = a.filter((H) => !c(H) && (h(H.bu) === $ || d(H.bv) === $)), Y = (H) => f(H) ? Math.abs(x(H).c - w(H).c) : 1 / 0;
    F.sort((H, g) => Y(H) - Y(g) || w(H).c - w(g).c || H.edge.id.localeCompare(g.edge.id)), F.forEach((H, g) => S.set(`${$}|${H.edge.id}`, $ === "high" ? y + P.lanePad + g * P.laneGap : -20 - g * P.laneGap));
  }
  const _ = /* @__PURE__ */ new Map();
  for (const [$, F] of m) {
    const Y = (I) => c(I) ? Math.abs(x(I).m - w(I).m) : 1e9 + w(I).c, H = F.slice().sort((I, A) => Y(A) - Y(I) || I.edge.id.localeCompare(A.edge.id)), g = l[$], E = (v[$]?.dc ?? 0) + (g?.extent.c1 ?? 0) + P.gutterPad;
    H.forEach((I, A) => _.set(I, E + (H.length - 1 - A) * p));
  }
  const R = ($) => s ? { x: $.m, y: $.c } : { x: $.c, y: $.m }, C = ($) => s ? { x: $.m, y: $.c, width: $.mw, height: $.cw } : { x: $.c, y: $.m, width: $.cw, height: $.mw }, U = /* @__PURE__ */ new Map(), re = /* @__PURE__ */ new Map(), V = /* @__PURE__ */ new Map(), q = /* @__PURE__ */ new Map();
  l.forEach(($, F) => {
    for (const [Y, H] of $.nodes) {
      const g = b(F, H);
      U.set(Y, C(g));
      const E = e.rank.get(Y) ?? 0, I = q.get(E);
      q.set(E, I ? { m0: Math.min(I.m0, g.m), m1: Math.max(I.m1, g.m + g.mw), c0: Math.min(I.c0, g.c), c1: Math.max(I.c1, g.c + g.cw) } : { m0: g.m, m1: g.m + g.mw, c0: g.c, c1: g.c + g.cw });
    }
    for (const [Y, H] of $.groups) {
      const g = C(b(F, H));
      re.has(Y) || re.set(Y, g), V.set(Y, [...V.get(Y) ?? [], g]);
    }
  });
  const he = ($, F) => F.map((Y) => M($, Y)), G = /* @__PURE__ */ new Map();
  for (const $ of i) {
    const F = l[$.bu]?.chains.get($.edge.id);
    if (!F) continue;
    let Y = F.cubics.map((Z) => he($.bu, Z)), H = M($.bu, F.mid);
    const g = F.label ? b($.bu, F.label) : null, E = F.labelAside ? b($.bu, F.labelAside) : null;
    if ($.bu !== $.bv) {
      const Z = l[$.bv]?.chains.get($.edge.id);
      if (!Z) continue;
      const ee = M($.bu, F.last), ne = M($.bv, Z.first), me = S.get(`${h($.bu)}|${$.edge.id}`) ?? y;
      if (c($)) {
        const ke = _.get($) ?? (ee.c + ne.c) / 2;
        Y.push(...Xn(qn([ee, { m: ee.m, c: ke }, { m: ne.m, c: ke }, ne]))), F.label || (H = { m: (ee.m + ne.m) / 2, c: ke });
      } else if (f($))
        Y.push(...Xn(qn([ee, { m: me, c: ee.c }, { m: me, c: ne.c }, ne]))), F.label || (H = { m: me, c: (ee.c + ne.c) / 2 });
      else {
        const ke = S.get(`${d($.bv)}|${$.edge.id}`) ?? 0, De = _.get($) ?? ee.c;
        Y.push(...Xn(qn([ee, { m: me, c: ee.c }, { m: me, c: De }, { m: ke, c: De }, { m: ke, c: ne.c }, ne]))), F.label || (H = { m: me, c: (ee.c + De) / 2 });
      }
      Y.push(...Z.cubics.map((ke) => he($.bv, ke)));
    }
    if ($.reversed && (Y = Y.slice().reverse().map((Z) => [Z[3], Z[2], Z[1], Z[0]])), Y.length === 0) continue;
    const I = Y.map((Z) => Z.map(R)), A = I[I.length - 1];
    let L = { x: A[3].x - A[2].x, y: A[3].y - A[2].y };
    Math.hypot(L.x, L.y) < 0.01 && (L = { x: A[3].x - A[0].x, y: A[3].y - A[0].y });
    const j = Math.hypot(L.x, L.y) || 1;
    G.set($.edge.id, {
      id: $.edge.id,
      segments: I,
      mid: R(H),
      axis: s ? "horizontal" : "vertical",
      label: g ? C(g) : null,
      labelAside: E ? C(E) : null,
      start: I[0][0],
      end: A[3],
      endDirection: { x: L.x / j, y: L.y / j }
    });
  }
  let te = 1 / 0, ie = 1 / 0, J = -1 / 0, oe = -1 / 0;
  const ce = ($) => {
    te = Math.min(te, $.x), ie = Math.min(ie, $.y), J = Math.max(J, $.x + $.width), oe = Math.max(oe, $.y + $.height);
  };
  for (const $ of U.values()) ce($);
  for (const $ of V.values()) for (const F of $) ce(F);
  for (const $ of G.values()) {
    $.label && ce($.label), $.labelAside && ce($.labelAside);
    for (const F of $.segments) for (const Y of F) ce({ x: Y.x, y: Y.y, width: 0, height: 0 });
  }
  te === 1 / 0 && (te = 0, ie = 0, J = 0, oe = 0);
  const ae = P.margin - te, Ie = P.margin - ie, X = ($) => ({ x: $.x + ae, y: $.y + Ie, width: $.width, height: $.height }), le = ($) => ({ x: $.x + ae, y: $.y + Ie });
  for (const [$, F] of U) U.set($, X(F));
  for (const [$, F] of re) re.set($, X(F));
  for (const [$, F] of V) V.set($, F.map(X));
  for (const [$, F] of G)
    G.set($, {
      ...F,
      segments: F.segments.map((Y) => Y.map(le)),
      mid: le(F.mid),
      label: F.label ? X(F.label) : null,
      labelAside: F.labelAside ? X(F.labelAside) : null,
      start: le(F.start),
      end: le(F.end)
    });
  return {
    layout: { direction: t.direction, width: J - te + 2 * P.margin, height: oe - ie + 2 * P.margin, nodes: U, groups: re, groupParts: V, edges: G, bands: n.bands.length },
    rankExtent: q
  };
}
function no(t, e, n) {
  const s = ge.height - 2 * ge.pad, o = ge.height * n - 2 * ge.pad;
  return Math.min(ge.maxScale, o / Math.max(1, t), s / Math.max(1, e));
}
function dm(t, e) {
  const n = t.maxRank, s = new Set(t.breaks), o = /* @__PURE__ */ new Set();
  for (let a = 0; a < n; a++) o.add(Math.round(e(0, a)));
  const r = /* @__PURE__ */ new Set(), i = [];
  for (const a of [...o].sort((c, l) => c - l)) {
    const c = [];
    let l = 0;
    for (; l <= n; ) {
      let h = l;
      for (; h + 1 <= n && e(l, h + 1) <= a + 0.5; ) h++;
      if (h < n) {
        for (let d = h; d > l; d--)
          if (s.has(d + 1) && e(l, d) >= P.foldUnitShare * a) {
            h = d;
            break;
          }
      }
      c.push([l, h]), l = h + 1;
    }
    if (c.length < 2 || c.length > P.foldMax) continue;
    const u = c.map((h) => h.join("-")).join(",");
    r.has(u) || (r.add(u), i.push({ bands: c }));
  }
  return i;
}
function fm(t, e, n, s) {
  const o = n.direction === "right", r = n.aspect ?? 1, i = (b, w) => {
    let x = 1 / 0, S = -1 / 0, _ = 1 / 0, R = -1 / 0;
    for (let C = b; C <= w; C++) {
      const U = t.rankExtent.get(C);
      U && (x = Math.min(x, U.m0), S = Math.max(S, U.m1), _ = Math.min(_, U.c0), R = Math.max(R, U.c1));
    }
    return x === 1 / 0 ? { main: 0, cross: 0 } : { main: S - x, cross: R - _ };
  }, a = t.layout, c = o ? a.width : a.height, l = o ? a.height : a.width, u = i(0, e.maxRank), h = Math.max(0, c - u.main), d = Math.max(0, l - u.cross), f = (b, w) => o ? no(b, w, r) : no(w, b, r), p = new Set(n.nodes.map((b) => b.id)), m = new Map(n.nodes.map((b) => [b.id, b.group])), y = n.edges.filter((b) => p.has(b.from) && p.has(b.to) && b.from !== b.to), v = f(c, l), k = [], M = (b, w) => {
    if (!w) return !0;
    const x = P.foldTie;
    return b.zoom > w.zoom * x ? !0 : w.zoom > b.zoom * x ? !1 : b.wraps !== w.wraps ? b.wraps < w.wraps : b.inner !== w.inner ? b.inner < w.inner : b.plan.bands.length < w.plan.bands.length;
  };
  for (const b of dm(e, (w, x) => i(w, x).main)) {
    let w = 0, x = 0;
    for (const [U, re] of b.bands) {
      const V = i(U, re);
      w = Math.max(w, V.main), x += V.cross + d * P.bandSlack;
    }
    const S = b.bands.length;
    x += d * (1 - P.bandSlack) + (S - 1) * (2 * P.gutterPad + P.laneGap), w += h + 2 * P.lanePad + 2 * P.laneGap;
    const _ = (U) => eo(b, e.rank.get(U) ?? 0);
    let R = 0, C = 0;
    for (const U of y) {
      if (_(U.from) === _(U.to)) continue;
      R++;
      const re = m.get(U.from) ?? null;
      re !== null && re === (m.get(U.to) ?? null) && C++;
    }
    k.push({ plan: b, zoom: f(w, x), wraps: R, inner: C });
  }
  return k.sort((b, w) => M(b, w) ? -1 : M(w, b) ? 1 : 0), k.filter((b) => b.zoom > v * P.foldEstimateSlack).slice(0, P.foldTry).map((b) => ({ plan: b.plan, zoom: b.zoom }));
}
function pm(t) {
  const e = [];
  for (const n of t.edges.values()) {
    const s = [];
    n.segments.forEach((o, r) => {
      r === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), e.push(s);
  }
  return e;
}
function mm(t, e, n, s) {
  const o = (e.x - t.x) * (s.y - n.y) - (e.y - t.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const r = ((n.x - t.x) * (s.y - n.y) - (n.y - t.y) * (s.x - n.x)) / o, i = ((n.x - t.x) * (e.y - t.y) - (n.y - t.y) * (e.x - t.x)) / o;
  return r > 1e-6 && r < 1 - 1e-6 && i > 1e-6 && i < 1 - 1e-6;
}
function gm(t) {
  const e = pm(t);
  let n = 0, s = 0;
  const o = (t.width + t.height) / 2, r = e.map((l) => {
    let u = 0, h = 1 / 0, d = 1 / 0, f = -1 / 0, p = -1 / 0;
    return l.forEach((m, y) => {
      y > 0 && (u += Math.hypot(m.x - l[y - 1].x, m.y - l[y - 1].y)), h = Math.min(h, m.x), d = Math.min(d, m.y), f = Math.max(f, m.x), p = Math.max(p, m.y);
    }), n += u, u > o && s++, { x0: h, y0: d, x1: f, y1: p };
  });
  let i = 0;
  for (let l = 0; l < e.length; l++)
    for (let u = l + 1; u < e.length; u++) {
      const h = r[l], d = r[u];
      if (h.x1 < d.x0 || d.x1 < h.x0 || h.y1 < d.y0 || d.y1 < h.y0) continue;
      const f = e[l], p = e[u];
      for (let m = 1; m < f.length; m++) {
        const y = f[m - 1], v = f[m], k = Math.min(y.x, v.x), M = Math.max(y.x, v.x), b = Math.min(y.y, v.y), w = Math.max(y.y, v.y);
        for (let x = 1; x < p.length; x++) {
          const S = p[x - 1], _ = p[x];
          Math.max(S.x, _.x) < k || Math.min(S.x, _.x) > M || Math.max(S.y, _.y) < b || Math.min(S.y, _.y) > w || mm(y, v, S, _) && i++;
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
      c += Math.max(0, u.width * u.height - P.frameFill * h);
    }
  return { length: n / P.lineUnit, long: s, crossings: i, split: a, emptyFrame: c / (P.lineUnit * P.lineUnit) };
}
function bm(t) {
  return t.length + P.scoreLong * t.long + P.scoreCrossing * t.crossings + P.scoreSplit * t.split + P.scoreEmptyFrame * t.emptyFrame;
}
function vm(t) {
  const e = t.aspect ?? 1.7777777777777777, n = t.readable ?? P.readableDefault, s = (c) => no(c.width, c.height, e), o = t.nodes.length > P.foldTryNodes, r = t.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], i = [], a = (c, l, u) => {
    const h = gm(c);
    i.push({ layout: c, mode: l, bands: u, zoom: s(c), quality: h, score: bm(h) });
  };
  for (const c of r) {
    const l = $a(t, c), u = to(t, l, { bands: [[0, l.maxRank]] });
    if (a(u.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const h = s(u.layout), d = fm(u, l, t), f = t.nodes.length <= P.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      h >= n && p.zoom < h / P.textMuchSmaller || a(to(t, l, p.plan).layout, c, p.plan.bands);
  }
  return i;
}
function ym(t, e) {
  const n = t.filter((s) => s.zoom >= e);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * P.textMuchSmaller), r = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= r * P.scoreTie + P.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return t.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / P.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function wm(t) {
  if (t.aspect === void 0) {
    const s = $a(t);
    return to(t, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const e = t.readable ?? P.readableDefault, n = vm(t);
  return (ym(n, e) ?? n[0]).layout;
}
function xm(t) {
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
const fe = {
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
}, Ot = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function ls(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set(), r = s?.[n];
  typeof r == "string" && o.add(r);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function km(t, e) {
  const n = ls(t, e, "sublabel");
  return n.length > 0 && n.every(wa) ? N.sublabelMono : N.sublabel;
}
function Sa(t, e, n) {
  return t * N.label.line + (e > 0 ? fe.subGap + e * n.line : 0);
}
function $m(t, e, n) {
  const o = t.get(e)?.kind ?? "generic", r = xm(o), i = km(t, e), a = ls(t, e, "label"), c = ls(t, e, "sublabel");
  let l = 0, u = 1, h = 0;
  for (const S of a) {
    const _ = qe(S, N.label, fe.maxText, n);
    u = Math.max(u, _.length), l = Math.max(l, Wt(_, N.label, n));
  }
  for (const S of c) {
    const _ = qe(S, i, fe.maxText, n);
    h = Math.max(h, _.length), l = Math.max(l, Wt(_, i, n));
  }
  l = Math.ceil(l);
  const d = Sa(u, h, i), f = r !== "person", p = f ? fe.glyph + fe.glyphGap : 0;
  let m = fe.padX, y = fe.padX, v = fe.padY, k = fe.padY;
  r === "cylinder" ? (v = fe.capRy * 2 + 7, k = 9) : r === "pipe" ? (m = fe.pipeRx * 2 + 6, y = fe.pipeRx + 12) : r === "cloud" ? (m = 22, y = 22, v = 15, k = 15) : r === "page" ? y = fe.padX + 4 : r === "person" && (v = 8 + fe.figure + 6, k = 6, m = 8, y = 8);
  let M = m + p + l + y, b = v + d + k;
  r === "person" ? M = Math.max(M, 76) : M = Math.max(M, fe.minWidth), r !== "person" && (b = Math.max(b, fe.minHeight + (r === "cylinder" ? 8 : 0))), M = Math.ceil(M / 2) * 2, b = Math.ceil(b / 2) * 2;
  const w = p + l, x = r === "person" ? (M - l) / 2 : m + (M - m - y - w) / 2;
  return {
    id: e,
    shape: r,
    kind: o,
    width: M,
    height: b,
    glyph: f,
    textX: r === "person" ? M / 2 : x + p,
    textTop: v,
    textBottom: b - k,
    textWidth: l,
    centred: r === "person",
    subStyle: i
  };
}
function Mm(t, e, n) {
  const s = ls(t, e, "label"), o = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), r = t.scene.steps.some((l) => {
    const u = l.set?.[e]?.status;
    return typeof u == "string" && u !== "idle";
  });
  if (s.length === 0) return null;
  let i = 0, a = 1;
  for (const l of s) {
    const u = qe(l, N.edgeLabel, Ot.maxText, n);
    a = Math.max(a, u.length), i = Math.max(i, Wt(u, N.edgeLabel, n));
  }
  const c = o ? Ot.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * N.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: r ? Ot.statusRoom : 0 };
}
const Oe = {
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
}, ht = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, Re = {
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
}, Ze = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, Vt = 11, Dr = 3, Bn = 6, As = { mark: 24, badgeGap: 16, end: 8 }, Fr = 13, Ce = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, za = Math.min(N.label.size, N.edgeLabel.size, N.groupLabel.size, N.packet.size, N.frameTitle.size, N.stubName.size), _m = ge.minText / za, Ur = 1.25, so = 16 / 9;
function Wr(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / so) / Math.log(Ur));
  return so * Ur ** Math.max(-8, Math.min(8, e));
}
const _n = N.stubName;
function Ao(t, e, n) {
  const s = e === "error" ? Ce.errorRoom : 0;
  return t === null ? (e === "event" ? Ce.eventDot : Ce.dotWidth) + s : Math.ceil(n.width(t, N.packet)) + Ce.pad + s;
}
function Sm(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const s of t.scene.steps)
    for (const o of s.send ?? []) {
      const r = Ao(o.label ?? null, o.tone, e);
      for (let i = 0; i + 1 < o.path.length; i++)
        for (const a of t.edgesJoining(o.path[i] ?? "", o.path[i + 1] ?? "")) {
          const c = t.level(t.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, u = (c ? r : Ce.height) + 2 * Ce.clear + Ce.travel;
          n.set(a, { across: Math.max(l.across, Ce.height / 2 + Ce.clear), along: Math.max(l.along, r / 2 + Ce.clear), run: Math.max(l.run, u) });
        }
    }
  return n;
}
function Vn(t, e, n) {
  const s = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function zm(t, e) {
  const n = e - 2 * Ze.side, s = Math.max(2, Math.round(n / Ze.bumpWidth)), o = n / s;
  if (t < Ze.side || t > e - Ze.side) return Ze.base;
  const r = Math.min(s - 1, Math.floor((t - Ze.side) / o)), i = Ze.side + (r + 0.5) * o, a = o * Ze.bumpRadius, c = Ze.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function Gr(t, e) {
  const n = e - Ze.base, s = n * Ze.lobe, o = (e + Ze.base) / 2, r = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), i = t - o;
  return Math.abs(i) >= s ? Ze.side : Math.max(0, Ze.side + r - Math.sqrt(s * s - i * i));
}
function Em(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (s, o) => Vn(s - o / 2, o / 2, fe.capRy), far: (s, o) => Vn(s - o / 2, o / 2, fe.capRy), centre: (s) => s / 2 };
    case "pipe":
      return e ? { near: (s, o) => Vn(s - o / 2, o / 2, fe.pipeRx), far: (s, o) => Vn(s - o / 2, o / 2, fe.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => Re.headCy - Re.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < Re.shoulderTop ? n / 2 - Re.headR - 1 : o <= Re.shoulderBottom ? n / 2 - Re.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Re.shoulderTop + Re.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (s, o) => Math.max(0, Gr(s, o) - 1), far: (s, o) => Math.max(0, Gr(s, o) - 1), centre: (s) => (s + Ze.base) / 2 } : { near: (s) => Math.max(0, zm(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function Om(t, e) {
  const n = t.width;
  return e ? () => [Re.figureTop + Re.portInset, Re.shoulderBottom - Re.portInset] : (s, o) => s === "near" ? [o / 2 - Re.shoulderHalf + Re.portInset, o / 2 + Re.shoulderHalf - Re.portInset] : [Math.max(0, (n - t.textWidth) / 2), Math.min(n, (n + t.textWidth) / 2)];
}
function Ea(t, e, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const r of t.scene.steps) {
    const i = r.set?.[e]?.badge;
    typeof i == "string" && o.add(i);
  }
  for (const r of o) s = Math.max(s, Gt(r, n));
  return s;
}
function Tm(t, e, n, s) {
  const o = Ea(t, e.id, s), r = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: Vt, nearEnd: Vt, farStart: o > 0 ? Fr : Bn, farEnd: r ? Vt : Bn } : { nearStart: Vt + Dr, nearEnd: o > 0 ? Math.max(Fr, o - Mn.overhang + Dr) : Bn, farStart: Vt, farEnd: r ? Vt : Bn };
}
function Pm(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let r = 0, i = s?.change !== null && s?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && o.add(l.label), typeof l?.badge == "string" && (r = Math.max(r, Gt(l.badge, n))), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of o) a = Math.max(a, n.width(c, N.groupLabel));
  return Math.ceil(a + (i ? As.mark : 0) + (r > 0 ? r + As.badgeGap : 0) + As.end);
}
function Oa(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function Im(t, e, n, s) {
  let o = 0;
  for (const r of Oa(t, e)) o = Math.max(o, n.width(r, s));
  return Math.ceil(o);
}
const us = " › ";
function Am(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function Rm(t, e, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  for (const a of t.objects.values())
    if (a.type === "node" && s.set(a.id, $m(t, a.id, e)), a.type === "edge") {
      const c = Mm(t, a.id, e);
      c && o.set(a.id, c);
    }
  const r = Sm(t, e), i = /* @__PURE__ */ new Map();
  for (const [a, c] of t.levels) {
    const l = c.direction === "right", u = {
      direction: c.direction,
      aspect: n,
      readable: _m,
      nodes: c.nodes.map((h) => {
        const d = s.get(h), f = t.get(h)?.group ?? null, p = { id: h, width: d?.width ?? fe.minWidth, height: d?.height ?? fe.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!d) return p;
        const m = Em(d, l), y = d.shape === "person" ? Om(d, l) : void 0;
        return { ...p, reserve: Tm(t, d, l, e), ...m ? { attach: m } : {}, ...y ? { span: y } : {} };
      }),
      edges: c.edges.map((h) => t.get(h)).filter((h) => h !== void 0 && h.ends !== null).map((h) => {
        const d = o.get(h.id), f = r.get(h.id);
        return {
          id: h.id,
          from: h.ends?.[0] ?? "",
          to: h.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: Ot.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? l ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: c.groups.map((h) => ({ id: h, labelWidth: Pm(t, h, e) }))
    };
    i.set(a, u);
  }
  return { nodes: s, edgeLabels: o, inputs: i };
}
function Ta(t, e, n) {
  const { nodes: s, edgeLabels: o, inputs: r } = Rm(t, e, n), i = /* @__PURE__ */ new Map();
  for (const [m, y] of r) i.set(m, wm(y));
  const a = i.get(Nt(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (m, y, v, k, M) => {
    c.set(m, { key: m, owner: y, layout: v, x: k, y: M });
    for (const [b, w] of v.nodes) l.set(b, { x: w.x + k, y: w.y + M, width: w.width, height: w.height });
    for (const [b, w] of v.groupParts) {
      const x = w.map((S) => ({ x: S.x + k, y: S.y + M, width: S.width, height: S.height }));
      d.set(b, x), l.set(b, yt(x));
    }
  };
  f(Nt(null), null, a, 0, 0);
  const p = (m) => {
    const y = c.get(Nt(m)), v = t.level(m);
    if (!(!y || !v))
      for (const k of v.nodes) {
        const M = i.get(Nt(k)), b = y.layout.nodes.get(k), w = s.get(k);
        if (!M || !b || !w) continue;
        const x = { x: b.x + y.x, y: b.y + y.y, width: b.width, height: b.height }, _ = t.ancestors(k).map((X) => t.get(X)?.label ?? X).join(us), R = Math.max(1, ...Oa(t, k).map((X) => qe(X, N.label, w.textWidth, e).length)), C = Oe.title + (R - 1) * N.frameTitle.line, U = N.frameTitle.size / N.label.size, re = (_ ? e.width(_ + us, N.frameTitle) : 0) + w.textWidth * U, V = Oe.padX + Oe.statusGap + Oe.textGap + re + Oe.markGap + Oe.markRoom + Ea(t, k, e) + Oe.badgeInset + Oe.endRoom, q = [];
        for (const X of v.edges) {
          const le = t.get(X), $ = y.layout.edges.get(X);
          if (!le?.ends || !$ || le.ends[0] !== k && le.ends[1] !== k) continue;
          const F = le.ends[1] === k, Y = F ? le.ends[0] : le.ends[1], H = F ? $.end : $.start, g = y.layout.nodes.get(Y), E = Am(H, b), I = E === "left" || E === "right" ? (g ? g.y + g.height / 2 : H.y) * 1e3 + H.y : (g ? g.x + g.width / 2 : H.x) * 1e3 + H.x;
          q.push({ edge: X, other: Y, side: E, incoming: F, order: I, label: o.get(X), nameWidth: Im(t, Y, e, _n) });
        }
        const he = /* @__PURE__ */ new Map();
        for (const X of q) he.set(X.side, [...he.get(X.side) ?? [], X]);
        for (const X of he.values()) X.sort((le, $) => le.order - $.order || le.edge.localeCompare($.edge));
        const G = (X, le) => le === "left" || le === "right" ? Math.max(ht.pitchSide, (X.label?.height ?? 0) + Ot.labelGap + _n.line + ht.pitchPad) : Math.max(X.nameWidth, 2 * ((X.label?.width ?? 0) + Ot.labelGap)) + ht.pitchEnd, te = (X) => (he.get(X) ?? []).reduce((le, $) => le + G($, X), 0) + 2 * ht.margin, ie = Math.max(M.width, V, Oe.minWidth, te("top"), te("bottom")), J = C + Math.max(M.height, te("left"), te("right")), oe = { x: x.x + x.width / 2 - ie / 2, y: x.y + x.height / 2 - J / 2, width: ie, height: J }, ce = oe.x + (ie - M.width) / 2, ae = oe.y + C + (J - C - M.height) / 2, Ie = [oe];
        for (const [X, le] of he) {
          const $ = X === "left" || X === "right", F = le.reduce((H, g) => H + G(g, X), 0);
          let Y = $ ? oe.y + C + (J - C) / 2 - F / 2 : oe.x + ie / 2 - F / 2;
          for (const H of le) {
            const g = G(H, X), E = Y + g / 2;
            Y += g;
            const I = H.label?.width ?? 0, A = H.label?.height ?? 0, L = Math.max(ht.length, $ ? I + ht.labelRoom : A + ht.labelRoom), j = X === "right" || X === "bottom" ? 1 : -1, Z = $ ? { x: X === "right" ? oe.x + ie : oe.x, y: E } : { x: E, y: X === "bottom" ? oe.y + J : oe.y }, ee = $ ? { x: Z.x + j * L, y: E } : { x: E, y: Z.y + j * L }, ne = H.incoming ? ee : Z, me = H.incoming ? Z : ee, ke = { x: (ne.x + me.x) / 2, y: (ne.y + me.y) / 2 }, De = me.x - ne.x, lt = me.y - ne.y, Ee = Math.hypot(De, lt) || 1;
            let ue = null, Ae = null;
            H.label && ($ ? (ue = { x: ke.x - I / 2, y: ke.y - Ot.labelGap - A, width: I, height: A }, Ae = { ...ue, y: ue.y - H.label.statusRoom }) : (ue = { x: ke.x + Ot.labelGap, y: ke.y - A / 2, width: I, height: A }, Ae = { ...ue, x: ue.x + H.label.statusRoom }));
            const Ct = {
              segments: [[ne, { x: ne.x + De / 3, y: ne.y + lt / 3 }, { x: ne.x + 2 * De / 3, y: ne.y + 2 * lt / 3 }, me]],
              mid: ke,
              axis: $ ? "horizontal" : "vertical",
              label: ue,
              labelAside: Ae,
              start: ne,
              end: me,
              endDirection: { x: De / Ee, y: lt / Ee }
            }, _t = _n.line;
            let ut, Ge;
            if ($) {
              const Ht = ee.x + j * ht.nameGap;
              ut = { x: Ht, y: E - _t / 2, anchor: X === "right" ? "start" : "end" }, Ge = { x: X === "right" ? Ht : Ht - H.nameWidth, y: E - _t / 2, width: H.nameWidth, height: _t };
            } else {
              const Ht = X === "bottom" ? ee.y + ht.nameGap : ee.y - ht.nameGap - _t;
              ut = { x: E, y: Ht, anchor: "middle" }, Ge = { x: E - H.nameWidth / 2, y: Ht, width: H.nameWidth, height: _t };
            }
            const ln = yt([
              { x: Math.min(ne.x, me.x), y: Math.min(ne.y, me.y), width: Math.abs(De), height: Math.abs(lt) },
              Ge,
              ...Ae ? [Ae] : [],
              ...ue ? [ue] : []
            ]);
            Ie.push(ln);
            const qa = { edge: H.edge, owner: k, other: H.other, side: X, route: Ct, name: ut, nameRect: Ge, bounds: ln };
            let jn = h.get(H.edge);
            jn || (jn = /* @__PURE__ */ new Map(), h.set(H.edge, jn)), jn.set(k, qa);
          }
        }
        u.set(k, { id: k, rect: oe, title: C, prefix: _, bounds: yt(Ie) }), f(Nt(k), k, M, ce, ae), p(k);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: s, edgeLabels: o, rects: l, frames: u, parts: d, stubs: h, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const nt = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, Pa = 9, Hr = 12, Ia = 9, Br = { probe: 6 }, Tt = { node: 6, label: 3, glyph: Ia }, Vr = { node: 10, edge: 6 };
function jm(t, e, n) {
  const s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const o = fe.capRy;
      return {
        body: `M0 ${z(o)}A${z(e / 2)} ${z(o)} 0 0 1 ${z(e)} ${z(o)}V${z(n - o)}A${z(e / 2)} ${z(o)} 0 0 1 0 ${z(n - o)}Z`,
        detail: `M0 ${z(o)}A${z(e / 2)} ${z(o)} 0 0 0 ${z(e)} ${z(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: n - o - 1 },
        badge: { x: e, y: o },
        badgeAlign: "end",
        open: { x: e - 2, y: n - o - 1 },
        ring: s
      };
    }
    case "pipe": {
      const o = fe.pipeRx;
      return {
        body: `M${z(o)} 0H${z(e - o)}A${z(o)} ${z(n / 2)} 0 0 1 ${z(e - o)} ${z(n)}H${z(o)}A${z(o)} ${z(n / 2)} 0 0 1 ${z(o)} 0Z`,
        detail: `M${z(e - o)} 0A${z(o)} ${z(n / 2)} 0 0 0 ${z(e - o)} ${z(n)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: n - 3 },
        badge: { x: e - o * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: e - o * 0.4, y: n - 3 },
        ring: s
      };
    }
    case "person": {
      const o = Re, r = e / 2, i = `M${z(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${z(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${z(r + o.headR)} ${o.headCy}Z`, a = z(r - o.shoulderHalf), c = z(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${z(r - o.curveCtrlX)} ${o.shoulderTop} ${z(r)} ${o.shoulderTop}C${z(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = Ze, r = (n - o.base) * o.lobe, i = e - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), c = i / a;
      let l = `M${z(o.side)} ${z(n)}H${z(e - o.side)}A${z(r)} ${z(r)} 0 0 0 ${z(e - o.side)} ${z(o.base)}`;
      for (let u = 0; u < a; u++) {
        const h = e - o.side - (u + 1) * c;
        l += `A${z(c * o.bumpRadius)} ${z(c * o.bumpRadius)} 0 0 0 ${z(h)} ${z(o.base)}`;
      }
      return l += `A${z(r)} ${z(r)} 0 0 0 ${z(o.side)} ${z(n)}Z`, {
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
      const o = fe.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${z(e - o)}L${z(e)} ${z(o)}V${z(n - 4)}A4 4 0 0 1 ${z(e - 4)} ${z(n)}H4A4 4 0 0 1 0 ${z(n - 4)}Z`,
        detail: `M${z(e - o)} 0V${z(o)}H${z(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - o, y: 0 },
        badgeAlign: "end",
        open: { x: e, y: n },
        ring: s
      };
    }
    default:
      return { body: $t(0, 0, e, n, Pa), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: s };
  }
}
function Cm(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${z(s)} ${z(o)}) scale(${z(r)} ${z(i)}) translate(${z(-s)} ${z(-o)})` };
}
class Nm {
  constructor(e, n, s, o, r, i, a, c) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.frame = a, this.paths = jm(r, o.width, o.height), this.dx = (o.width - r.width) / 2, this.dy = r.shape === "person" ? 0 : (o.height - r.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = T(e, "g", { class: `rv-node rv-kind-${r.kind}`, "data-id": s, transform: Qe(o.x, o.y) }, n);
    const l = T(e, "g", {}, this.root);
    this.rings = new ks(e, l), this.fill = T(e, "path", { class: "rv-body", d: this.paths.body }, this.root), a && (this.openFill = T(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = T(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = T(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let h = 0; h < 2; h++)
      this.outlines.push({
        closed: T(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? T(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = T(e, "line", { class: "rv-frame-rule" }, this.root)), r.glyph && (this.kind = Gp(e, r.kind), this.root.appendChild(this.kind)), this.labelGroup = T(e, "g", {}, this.root), this.labels = [0, 1].map(() => new at(e, this.labelGroup, "rv-label", N.label, i.measure)), a && (this.prefix = new at(e, this.root, "rv-frame-prefix", N.frameTitle, i.measure)), this.subGroup = T(e, "g", {}, this.root);
    const u = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new at(e, this.subGroup, u, r.subStyle, i.measure)), a && (this.open = Hp(e), this.root.appendChild(this.open), B(this.open, "transform", Qe(this.paths.open.x, this.paths.open.y))), this.mark = new wt(e, this.root, Ft, (h, d) => ({ element: on(h, d), dots: [] })), a && (this.openMark = new wt(e, this.root, Ft, (h, d) => ({ element: on(h, d), dots: [] }))), this.status = new wt(e, this.root, an, (h, d) => d === "idle" ? null : Io(h, d)), this.badge = new $s(e, this.root, i);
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
    return o === void 0 && (o = qe(e, n ? this.box.subStyle : N.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(e, n) {
    const s = Sa(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Ue(0, n.x, e), y: Ue(0, n.y, e), width: Ue(this.rect.width, n.width, e), height: Ue(this.rect.height, n.height, e) };
  }
  draw(e, n, s, o) {
    const r = e.visible * Ut(e);
    if (Q(this.root, r), r <= 0) return;
    const i = this.local ? je(n) : 0, a = this.box, c = it(e.status, "off"), l = it(e.status, "error"), u = it(e.mark, "removed"), h = this.morphRect(i), d = $t(h.x, h.y, h.width, h.height, Ue(Pa, Oe.radius, i));
    if (this.openFill) {
      B(this.openFill, "d", d);
      for (const J of this.outlines) J.open && B(J.open, "d", d);
    }
    const f = i > 0 ? 1 : 0;
    Q(this.fill, (1 - c) * (1 - f)), this.openFill && Q(this.openFill, f), B(this.hatch, "d", i > 0.5 ? d : this.paths.body), Q(this.hatch, l), this.detail && Q(this.detail, 1 - i), et(e.mark).forEach(([J, oe], ce) => {
      const ae = this.outlines[ce];
      if (ae) {
        if (ae.mark !== J) {
          ae.mark = J;
          const Ie = `rv-outline${J ? ` rv-m-${J}` : ""}`;
          B(ae.closed, "class", Ie), ae.open && B(ae.open, "class", Ie);
        }
        Q(ae.closed, oe * (ae.open ? 1 - f : 1)), ae.open && Q(ae.open, oe * f);
      }
    });
    const p = a.centred ? "middle" : "start";
    et(e.label).forEach(([J, oe], ce) => {
      const ae = this.labels[ce];
      ae && (ae.set(J, { x: 0, y: 0, anchor: p, width: a.textWidth, line: N.label.line }), ae.opacity(oe), ae.strike(u), ae.fill(c > 0 ? `color-mix(in srgb, var(--rv-text-3) ${z(c * 100)}%, var(--rv-text))` : null));
    });
    const m = this.textTop(e.label.to, e.sublabel.to), y = a.textX + this.dx;
    let v = y, k = m, M = 1;
    const b = N.frameTitle.size / N.label.size, w = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * b, x = this.local, S = x ? x.y + Oe.title / 2 : 0, _ = x ? x.x + Oe.padX + Oe.statusGap + Oe.textGap : 0, R = o ? `${o}${us}` : "", C = R ? this.env.measure.width(R, N.frameTitle) : 0;
    if (x && this.frame) {
      const J = Math.max(1, this.lines(e.label.to, !1)), oe = _ + C + (a.centred ? w / 2 : 0), ce = x.y + (this.frame.title - J * N.label.line * b) / 2;
      v = Ue(y, oe, i), k = Ue(m, ce, i), M = Ue(1, b, i);
    }
    B(this.labelGroup, "transform", Qe(v, k, M)), this.kind && (B(this.kind, "transform", Qe(y - fe.glyph - fe.glyphGap, m + N.label.line / 2 - fe.glyph / 2)), Q(this.kind, 1 - i));
    const U = m + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * N.label.line + fe.subGap);
    et(e.sublabel).forEach(([J, oe], ce) => {
      const ae = this.subs[ce];
      ae && (ae.set(J, { x: y, y: U, anchor: p, width: a.textWidth, line: a.subStyle.line }), ae.opacity(oe * (1 - i)));
    });
    const re = je(2 * i - 1);
    if (this.prefix && x && (this.prefix.set(R || null, { x: h.x + (_ - x.x), y: h.y + (Oe.title - N.frameTitle.line) / 2, anchor: "start", width: 1e5, line: N.frameTitle.line }), this.prefix.opacity(re)), this.rule && this.frame) {
      const J = h.y + this.frame.title;
      B(this.rule, "x1", h.x), B(this.rule, "x2", h.x + h.width), B(this.rule, "y1", J), B(this.rule, "y2", J), Q(this.rule, re);
    }
    const V = this.paths;
    this.open && Q(this.open, 1 - i);
    const q = x ? { x: x.x + Oe.padX + Ia - 1, y: S } : V.status;
    this.status.draw(e.status, { x: Ue(V.status.x, q.x, i), y: Ue(V.status.y, q.y, i), scale: 1 }, s);
    const he = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * M, G = a.centred ? v + he / 2 : v + he, te = je(2 * i - 1);
    i > 0 && this.openMark ? (this.mark.draw(e.mark, { x: V.mark.x, y: V.mark.y, scale: 1 }, 0), Q(this.mark.group, je(1 - 2 * i)), this.openMark.draw(e.mark, { x: G + Oe.markGap, y: k + N.label.line * M / 2, scale: 1 }, 0), Q(this.openMark.group, te)) : (this.mark.draw(e.mark, { x: V.mark.x, y: V.mark.y, scale: 1 }, 0), Q(this.mark.group, 1), this.openMark && Q(this.openMark.group, 0));
    const ie = x ? { x: x.x + x.width - Oe.badgeInset, y: S } : V.badge;
    this.badge.draw(e.badge, { x: Ue(V.badge.x, ie.x, i), y: Ue(V.badge.y, ie.y, i), scale: 1, align: i > 0.5 ? "end" : V.badgeAlign }), this.rings.draw(e.pulses, (J) => i > 0 ? { d: $t(h.x - J, h.y - J, h.width + 2 * J, h.height + 2 * J, Oe.radius + J) } : Cm(V, J));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = Gt(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - Tt.glyph, y: this.rect.y + n.y - Tt.glyph, width: 2 * Tt.glyph, height: 2 * Tt.glyph });
    return e;
  }
}
class Zm {
  constructor(e, n, s, o, r) {
    this.id = s, this.rects = o, this.root = T(e, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((i) => {
      const a = new ks(e, T(e, "g", {}, this.root)), c = { x: i.x, y: i.y, width: i.width, height: i.height, rx: Hr };
      T(e, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: T(e, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), u = [0, 1].map(() => new at(e, this.root, "rv-group-label", N.groupLabel, r.measure));
      return { rect: i, outlines: l, labels: u, rings: a };
    }), this.mark = new wt(e, this.root, Ft, (i, a) => ({ element: on(i, a), dots: [] })), this.badge = new $s(e, this.root, r);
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
    return this.rects.map((e) => ({ x: e.x, y: e.y, width: Math.min(e.width, nt.padX * 2 + this.titleWidth + 2 * nt.markGap), height: nt.height }));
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
    const n = e.visible * Ut(e);
    if (Q(this.root, n), n <= 0) return;
    const s = it(e.mark, "removed");
    for (const i of this.parts) {
      et(e.mark).forEach(([c, l], u) => {
        const h = i.outlines[u];
        h && (h.mark !== c && (h.mark = c, B(h.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), Q(h.el, l));
      }), et(e.label).forEach(([c, l], u) => {
        const h = i.labels[u];
        h && (h.set(c, { x: i.rect.x + nt.padX, y: i.rect.y + nt.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * nt.padX), line: N.groupLabel.line }), h.opacity(l), h.strike(s), u === 1 && (this.titleWidth = Math.max(0, ...h.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(e.pulses, (c) => ({ d: $t(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, Hr + c) }));
    }
    const o = this.rect, r = o.y + nt.top + N.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + nt.padX + this.titleWidth + nt.markGap, y: r, scale: nt.markScale }, 0), this.badge.draw(e.badge, { x: o.x + o.width - nt.badgeInset, y: r, scale: 1, align: "end" });
  }
}
class Lm {
  constructor(e, n, s, o, r, i) {
    this.stub = s, this.line = new ka(e, n, s.edge, s.route, o, r, i, "rv-edge rv-stub"), this.name = new at(e, this.line.extra, "rv-stub-name", _n, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, s) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: _n.line });
  }
}
class Dm {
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
    this.tone = e, this.label = n, B(this.root, "class", `rv-packet rv-packet-${e}`);
    const s = e === "error" ? Ce.errorRoom : 0, o = Ce.height, r = Ao(n, e, this.env.measure);
    this.width = r;
    const i = r / 2, a = Ce.dotWidth / 2;
    let c;
    if (e === "event") {
      const l = n === null ? i : 7;
      c = n === null ? `M0 ${-i}L${i} 0 0 ${i}${-i} 0Z` : `M${-i} 0L${-i + l} ${-o / 2}H${i - l}L${i} 0L${i - l} ${o / 2}H${-i + l}Z`;
    } else {
      const l = n === null ? Math.min(i, a) : o / 2;
      c = $t(-i, -(n === null ? a : o / 2), r, n === null ? 2 * a : o, l);
    }
    if (B(this.shape, "d", c), B(this.halo, "d", c), B(this.text, "x", s / 2), this.text.textContent = n ?? "", e === "error") {
      const l = -i + 9;
      B(this.cross, "d", `M${z(l - 2.6)} -2.6L${z(l + 2.6)} 2.6M${z(l + 2.6)} -2.6L${z(l - 2.6)} 2.6`), Q(this.cross, 1);
    } else Q(this.cross, 0);
  }
}
class Fm {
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
class Um {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = Wr(n.aspect), this.layout = Ta(e.model, n.measure, this.aspect), this.element = T(s, "g", { class: "rv-scene rv-flow" });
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
    const o = this.env.document, r = new Fm(o, this.content, e);
    this.levels.set(e, r);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of s.groups) {
      const l = this.layout.rects.get(c), u = this.layout.parts.get(c) ?? (l ? [l] : []);
      u.length > 0 && this.groups.set(c, new Zm(o, r.groups, c, u, this.env));
    }
    for (const c of s.edges) {
      const l = i?.layout.edges.get(c), u = this.model.get(c);
      if (!l || !u || !i) continue;
      const h = u.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new ka(o, r.edges, c, qp(l, i.x, i.y), h, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, y] of f) p.set(m, new Lm(o, r.stubs, y, h, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of s.nodes) {
      const l = this.layout.rects.get(c), u = this.layout.nodes.get(c);
      if (!l || !u) continue;
      const h = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new Nm(o, h ? r.frames : r.nodes, c, l, u, this.env, h, n)), h && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return Wr(e) === this.aspect;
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
    const o = vt(n.lasting);
    if (s.type === "node") {
      if (e === o) return this.frameBounds(e);
      const a = this.layout.rects.get(e);
      return a ? Be(a, Vr.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(e);
    if (o !== null && $n(this.model, e, n.lasting)) return this.stubs.get(e)?.get(o)?.stub.bounds;
    const r = this.edges.get(e);
    if (!r) return;
    const i = r.labelRect(n.objects.get(e)?.status);
    return Be(yt([...r.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), Vr.edge);
  }
  bounds(e, n) {
    const s = this.state(n.step);
    if (e.kind === "all") {
      const i = vt(s.lasting);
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
    return o.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: yt(o), scale: 1 };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const o = this.state(n.step), r = vt(o.lasting);
    if (s.type === "edge") {
      if (r !== null && $n(this.model, e, o.lasting)) {
        const u = this.stubs.get(e)?.get(r);
        if (!u) return;
        const h = u.line.labelRect(o.objects.get(e)?.status), d = u.stub.route.mid;
        return h ?? { x: d.x - 5, y: d.y - 5, width: 10, height: 10 };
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
    const s = this.state(e), o = vt(s.lasting), r = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!s.drawn.has(c)) continue;
      const u = s.objects.get(c);
      if (c === o && l.frame) {
        r.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      r.push(Be(l.rect, Tt.node));
      const h = l.badgeRect(u?.badge ?? null);
      h && r.push(Be(h, 2)), r.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      s.drawn.has(c) && r.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!s.drawn.has(c)) continue;
      const u = s.objects.get(c)?.status;
      if (o !== null && $n(this.model, c, s.lasting)) {
        const d = this.stubs.get(c)?.get(o);
        if (!d) continue;
        const f = d.line.labelRect(u);
        f && r.push(Be(f, Tt.label)), r.push(Be(d.stub.nameRect, Tt.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const h = l.labelRect(u);
      h && r.push(Be(h, Tt.label)), i.push(l.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of s.moment.packets) {
      const l = Ao(c.label, c.tone, this.env.measure), u = this.trackFor(e, `packet:${String(c.index)}`, c.hops, l);
      if (u)
        for (const h of u.hops) {
          const d = Math.max(8, l / 2);
          for (let f = h.lo; f <= h.hi + 0.01; f += d) {
            const p = h.line.at(h.line.length > 0 ? f / h.line.length : 0).point;
            r.push({ x: p.x - l / 2, y: p.y - Ce.height / 2, width: l, height: Ce.height });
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
    const c = Ce.height;
    for (const u of s) {
      const h = u.edge === null ? void 0 : this.edges.get(u.edge);
      if (!h)
        return this.tracks.set(r, null), null;
      const d = u.forward ? h.geometry.samples : [...h.geometry.samples].reverse(), f = new Po(d), p = f.length, m = (M, b) => {
        const w = f.at(M / Math.max(1, p)).point, x = f.at(b / Math.max(1, p)).point, S = Math.hypot(x.x - w.x, x.y - w.y) || 1;
        return { x: (x.x - w.x) / S, y: (x.y - w.y) / S };
      }, y = (M) => Math.abs(M.x) * (o / 2) + Math.abs(M.y) * (c / 2) + Ce.clear;
      let v = y(m(0, Math.min(p, Br.probe))), k = p - y(m(p, Math.max(0, p - Br.probe)));
      k < v && (v = p / 2, k = p / 2), i.push({ line: f, lo: v, hi: k, start: a }), a += k - v;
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
    return this.model.ancestors(e).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(us);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, B(this.pattern, "patternTransform", `scale(${z(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
        for (const [l, u] of c) {
          const h = u.stub.other;
          u.draw(i, a?.stubs.get(l) ?? 0, e.objects.get(h)?.label.to ?? this.model.get(h)?.label ?? h);
        }
    }
    for (const [o, r] of this.nodes) {
      const i = e.objects.get(o);
      i && r.draw(i, e.open.get(o) ?? 0, e.busyPhase, r.frame ? this.prefixOf(o, e) : "");
    }
    for (const [o, r] of this.levels)
      o !== null && B(r.root, "visibility", (e.open.get(o) ?? 0) > 0 ? null : "hidden");
    const s = /* @__PURE__ */ new Set();
    for (const o of e.packets) {
      const r = this.levels.get(o.level);
      if (!r) continue;
      let i = r.packetViews.get(o.key);
      i || (i = new Dm(this.env.document, r.packets, this.env), r.packetViews.set(o.key, i)), i.setup(o.tone, o.label);
      const a = this.trackFor(e.step, o.key, o.hops, i.width), c = a ? this.placePacket(a, o) : null;
      c && (B(i.root, "transform", Qe(c.point.x, c.point.y)), Q(i.root, c.opacity), s.add(i));
    }
    for (const o of this.levels.values()) for (const r of o.packetViews.values()) s.has(r) || Q(r.root, 0);
  }
  destroy() {
    this.element.remove();
  }
}
class Wm {
  constructor(e) {
    this.scene = e, this.model = new To(e), this.machine = new xs(this.model.index, e.steps, ga(this.model));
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
    return e < 0 ? Pr(this.model, this.machine, -1, 0, o, !1) : Zp(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Pr(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Um(this, e);
  }
}
const Me = {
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
function Aa(t) {
  return Math.max(Me.titleMin, Math.min(Me.titleMax, t * Me.titleShare - Me.titleX));
}
function Gm(t, e, n) {
  return qe(t, N.title, Aa(e), n).length * N.title.line;
}
function Ro(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, Gm(o, e, n));
  return s > 0 ? Math.max(0, Me.titleY + s + Me.titleGap - ge.pad / 2) : 0;
}
const fn = /* @__PURE__ */ new Map(), Hm = 64;
function Bm(t) {
  const e = JSON.stringify(t), n = fn.get(e);
  if (n) return n;
  const s = Vm(t);
  if (fn.size >= Hm) {
    const o = fn.keys().next().value;
    o !== void 0 && fn.delete(o);
  }
  return fn.set(e, s), s;
}
function Jr(t, e, n) {
  const s = ge.minText / za;
  return {
    width: (t * s + 2 * ge.pad) / ge.width * Xe.width,
    height: (e * s + 2 * ge.pad + n) / ge.height * Xe.height
  };
}
function Vm(t) {
  const e = new To(t), n = Ta(e, Pn, so), s = Ro(t.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), ge.width, Pn), o = (d) => Math.max(d.width / Xe.width, d.height / Xe.height);
  let r = Jr(n.top.width, n.top.height, s), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of t.steps) if (typeof d.open == "string") for (const f of [...e.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = Jr(f.bounds.width, f.bounds.height, s);
    o(p) > o(r) && (r = p, i = `the inside of "${d}"`);
  }
  const c = [...e.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${Pe(c)})` : "", h = [...e.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: r.width,
    height: r.height,
    narrower: `Make ${i} narrower: shorten the longest labels${l}, leave out nodes and edges the story does not need${h}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${i} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function In(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Jm(t) {
  return In({ ...t, id: t.id ?? sp(t.from, t.to), style: t.style ?? "sync" });
}
function Km(t) {
  return In({ ...t });
}
function Ym(t) {
  const { inside: e, ...n } = t, s = In({ ...n });
  return e && (s.inside = Ra(e)), s;
}
function Ra(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(Ym),
    edges: (t.edges ?? []).map(Jm),
    groups: (t.groups ?? []).map(Km)
  };
}
function qm(t) {
  const { send: e, ...n } = t, s = In({ ...n });
  return e && (s.send = e.map((o) => In({ ...o, tone: o.tone ?? "request" }))), s;
}
function Xm(t) {
  const e = Ra(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(qm)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const Qm = [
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
], eg = ["sync", "async", "data"], ja = ["right", "down"], tg = ["request", "response", "event", "data", "error"], Ca = Ye({
  id: kt.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: st,
  to: st,
  label: cn.optional(),
  style: Mt(eg).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: ys().optional(),
  ...An
}), Na = Ye({
  id: kt,
  label: cn,
  hidden: ys().optional(),
  ...An
}), Za = Ye({
  id: kt,
  kind: Mt(Qm),
  label: cn,
  sublabel: zo.optional(),
  group: kt.optional().describe("Id of a group on the same level"),
  hidden: ys().optional(),
  get inside() {
    return ng.optional();
  },
  ...An
}), ng = Ye({
  direction: Mt(ja).optional(),
  get nodes() {
    return _e(Za).min(1).max(W.nodesPerLevel.hard);
  },
  edges: _e(Ca).max(W.edgesPerLevel.hard).optional(),
  groups: _e(Na).max(W.groupsPerLevel.hard).optional()
}), sg = Ye({
  path: _e(st).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Ke().min(1).max(W.packetLabel.hard).optional(),
  tone: Mt(tg).optional(),
  with: sn("previous").optional().describe("Start together with the packet before it")
}), og = {
  direction: Mt(ja).optional(),
  nodes: _e(Za).min(1).max(W.nodesPerLevel.hard),
  edges: _e(Ca).max(W.edgesPerLevel.hard).optional(),
  groups: _e(Na).max(W.groupsPerLevel.hard).optional()
}, rg = {
  send: _e(sg).max(W.packetsPerStep.hard).optional(),
  open: Ke().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, ig = ca("flow", og, rg), ag = 3, cg = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${ag * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${N.packet.size}px; font-weight: ${N.packet.weight}; }
`, lg = ha({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: ig,
  css: cg,
  normalise: Xm,
  check: (t, e, n) => {
    Np(t, e, n);
  },
  size: (t) => Bm(t),
  engine: (t) => new Wm(t)
}), Ne = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10 }, We = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, pe = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, se = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, oo = { turn: 20, radius: 8 }, Kr = { keep: 0.8 }, ug = Math.min(N.label.size, N.groupLabel.size, N.packet.size), ro = ge.minText / ug, io = 16 / 9, Yr = 1.25;
function qr(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / io) / Math.log(Yr));
  return io * Yr ** Math.max(-8, Math.min(8, e));
}
function hg(t, e, n) {
  const s = ge.height - 2 * ge.pad, o = ge.height * n - 2 * ge.pad;
  return Math.min(ge.maxScale, o / Math.max(1, t), s / Math.max(1, e));
}
function dg(t, e) {
  const n = t.variants(e, "sublabel");
  return n.length > 0 && n.every(wa) ? N.sublabelMono : N.sublabel;
}
function La(t, e, n) {
  return t * N.label.line + (e > 0 ? Ne.subGap + e * n.line : 0);
}
function fg(t, e, n) {
  const s = dg(t, e);
  let o = 0, r = 1, i = 0;
  for (const l of t.variants(e, "label")) {
    const u = qe(l, N.label, Ne.maxText, n);
    r = Math.max(r, u.length), o = Math.max(o, Wt(u, N.label, n));
  }
  for (const l of t.variants(e, "sublabel")) {
    const u = qe(l, s, Ne.maxText, n);
    i = Math.max(i, u.length), o = Math.max(o, Wt(u, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Ne.minWidth, 2 * Ne.padX + o) / 2) * 2, c = Math.ceil(Math.max(Ne.minHeight, 2 * Ne.padY + La(r, i, s)) / 2) * 2;
  return { id: e, width: a, height: c, textWidth: o, subStyle: s };
}
function pg(t, e) {
  if (t === void 0) return { width: pe.dotWidth, height: pe.dotHeight, lines: [] };
  const n = qe(t, N.packet, pe.maxText, e);
  return { width: Math.ceil(Wt(n, N.packet, e)) + 2 * pe.padX, height: n.length * N.packet.line + 2 * pe.padY, lines: n };
}
function mg(t, e) {
  const n = /* @__PURE__ */ new Map();
  let s = Ne.minHeight;
  for (const c of t.stages) {
    const l = fg(t, c, e);
    n.set(c, l), s = Math.max(s, l.height);
  }
  for (const c of n.values()) c.height = s;
  const o = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const c of t.lanes) {
    let l = 0, u = 1;
    for (const h of t.variants(c, "label")) {
      const d = qe(h, N.groupLabel, se.maxText, e);
      u = Math.max(u, d.length), l = Math.max(l, Wt(d, N.groupLabel, e));
    }
    o.set(c, { width: Math.ceil(l), lines: u, height: Math.max(se.title, u * N.groupLabel.line + 2 * se.titleTop), marked: t.marked(c) }), r.set(c, Math.max(0, ...t.variants(c, "badge").map((h) => Gt(h, e))));
  }
  const i = t.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let c = 1; c < i.length; c++) {
    const l = i[c - 1] ?? -1, u = i[c] ?? -1;
    for (let h = l + 1; h <= u; h++) a.add(h);
  }
  return { model: t, measure: e, boxes: n, stageHeight: s, token: pg(t.scene.item, e), titles: o, badges: r, hasEnd: i.includes(t.count), traversed: a };
}
function Da(t, e) {
  return t.y + t.height + pe.gap + e.height / 2;
}
function ao(t) {
  return t.stageHeight + pe.gap + t.token.height + pe.below;
}
function hs(t) {
  return Math.max(0, ...t.badges.values());
}
function ds(t) {
  let e = 0;
  for (const n of t.titles.values()) e = Math.max(e, se.labelPad + n.width + (n.marked ? se.markRoom : 0));
  return e;
}
function Fa(t) {
  return t.hasLanes ? t.lanes.filter((e) => t.stagesOf(e).length === 0) : [];
}
function gg(t, e) {
  const n = Math.ceil(t.count / e), s = [], o = [], r = Fa(t);
  for (let i = 0; i < n; i++) {
    const a = t.stages.slice(i * e, (i + 1) * e), c = i % 2 === 0 ? 1 : -1;
    (t.hasLanes ? t.lanes.filter((u) => a.some((h) => t.laneOf(h) === u) || i === 0 && r.includes(u)) : [null]).forEach((u, h) => {
      const d = o.length, f = a.map((p, m) => ({ id: p, k: m })).filter(({ id: p }) => u === null || t.laneOf(p) === u);
      for (const { id: p, k: m } of f) s.push({ id: p, row: d, column: c > 0 ? m : e - 1 - m, dir: c });
      o.push({ lane: u, rows: f.length > 0 || u === null ? [d] : [], gap: u === null ? We.rowGap : h === 0 && i > 0 ? se.blockGap : se.gap });
    });
  }
  return s.sort((i, a) => t.position(i.id) - t.position(a.id)), { cells: s, parts: o };
}
function bg(t, e) {
  const n = [], s = [];
  let o = 0, r = 0, i = 1;
  t.stages.forEach((a, c) => {
    const l = t.laneOf(a), u = c > 0 ? t.stages[c - 1] : void 0, h = u === void 0 || t.laneOf(u) !== l;
    if (u !== void 0) {
      const f = r + i;
      f >= 0 && f < e ? (r = f, h && o++) : (o++, i = -i);
    }
    h && s.push({ lane: l, rows: [], gap: se.gap });
    const d = s[s.length - 1];
    d.rows.includes(o) || d.rows.push(o), n.push({ id: a, row: o, column: r, dir: i });
  });
  for (const a of Fa(t)) s.push({ lane: a, rows: [], gap: se.gap });
  return { cells: n, parts: s };
}
function vg(t, e, n) {
  const { model: s, token: o } = t, r = s.hasLanes, { cells: i, parts: a } = n === "runs" ? bg(s, e) : gg(s, e), c = new Array(e).fill(Math.max(o.width - We.gap + 2 * pe.spill, Ne.minWidth));
  for (const G of i) c[G.column] = Math.max(c[G.column] ?? 0, t.boxes.get(G.id)?.width ?? 0);
  const l = o.width + pe.slot, u = -12;
  if (r && e >= 2) {
    const G = u + ds(t) + se.clear - (l + We.gap / 2);
    G > (c[0] ?? 0) && (c[0] = Math.ceil(G));
  }
  const h = [];
  let d = l;
  for (let G = 0; G < e; G++)
    h.push(d), d += (c[G] ?? 0) + We.gap;
  const f = d - We.gap, p = i[i.length - 1], m = (G) => (h[G] ?? 0) + (c[G] ?? 0);
  let y = f;
  t.hasEnd && p && p.dir > 0 && p.column === e - 1 && (y = f + pe.slot + o.width);
  let v = y + se.padX;
  if (r) {
    const G = e >= 2 ? (h[e - 1] ?? 0) - We.gap / 2 : (h[0] ?? 0) + (c[0] ?? 0) / 2;
    v = Math.max(v, G + se.clear + se.badgeEnd + hs(t)), v = Math.max(v, u + ds(t) + se.clear + se.badgeEnd + hs(t));
  }
  const k = /* @__PURE__ */ new Map(), M = /* @__PURE__ */ new Map();
  let b = 0;
  a.forEach((G, te) => {
    if (te > 0 && (b += G.gap), G.lane === null) {
      for (const ce of G.rows)
        k.set(ce, b + We.top), b += We.top + ao(t);
      return;
    }
    const ie = t.titles.get(G.lane)?.height ?? se.title;
    let J = b + ie;
    for (const ce of G.rows)
      k.set(ce, J + se.top), J += se.top + ao(t);
    G.rows.length === 0 && (J += se.top + t.stageHeight / 2);
    const oe = J + se.bottom;
    M.set(G.lane, [...M.get(G.lane) ?? [], { rect: { x: u, y: b, width: v - u, height: oe - b }, title: ie }]), b = oe;
  });
  const w = /* @__PURE__ */ new Map();
  for (const G of i) w.set(G.id, { x: h[G.column] ?? 0, y: k.get(G.row) ?? 0, width: c[G.column] ?? 0, height: t.stageHeight });
  const x = (G) => w.get(G) ?? { x: 0, y: 0, width: 0, height: 0 }, S = (G) => {
    const te = x(G);
    return { x: te.x + te.width / 2, y: Da(te, o) };
  }, _ = i[0], R = [{ x: (h[0] ?? 0) - pe.slot - o.width / 2, y: _ ? S(_.id).y : 0 }];
  for (const G of s.stages) R.push(S(G));
  if (p) {
    const G = x(p.id);
    R.push({ x: p.dir > 0 ? G.x + G.width + pe.slot + o.width / 2 : G.x - pe.slot - o.width / 2, y: S(p.id).y });
  }
  const C = [], U = [], re = r ? u : h[0] ?? 0, V = r ? v : f;
  let q = 0;
  C.push([R[0], R[1]]);
  for (let G = 1; G < i.length; G++) {
    const te = i[G - 1], ie = i[G];
    if (!te || !ie) continue;
    const J = S(te.id), oe = S(ie.id), ce = x(te.id), ae = x(ie.id), Ie = ce.y + ce.height / 2, X = ae.y + ae.height / 2;
    if (te.column !== ie.column) {
      J.y === oe.y ? C.push([J, oe]) : oe.y > J.y ? C.push([J, { x: J.x, y: oe.y }, oe]) : C.push([J, { x: oe.x, y: J.y }, oe]);
      const g = te.dir > 0 ? ce.x + ce.width : ce.x, E = te.dir > 0 ? ae.x : ae.x + ae.width, I = (g + E) / 2;
      U.push({ from: te.id, to: ie.id, points: Ie === X ? [{ x: g, y: Ie }, { x: E, y: X }] : [{ x: g, y: Ie }, { x: I, y: Ie }, { x: I, y: X }, { x: E, y: X }] });
      continue;
    }
    q++;
    const le = te.dir, $ = le > 0 ? m(te.column) + pe.swing + o.width / 2 : (h[te.column] ?? 0) - pe.swing - o.width / 2;
    C.push([J, { x: $, y: J.y }, { x: $, y: oe.y }, oe]);
    const F = le > 0 ? ce.x + ce.width : ce.x, Y = le > 0 ? ae.x + ae.width : ae.x, H = le > 0 ? V + oo.turn : re - oo.turn;
    U.push({ from: te.id, to: ie.id, points: [{ x: F, y: Ie }, { x: H, y: Ie }, { x: H, y: X }, { x: Y, y: X }] });
  }
  p && C.push([S(p.id), R[R.length - 1]]);
  const he = new Set(i.map((G) => G.row)).size;
  return { stages: w, lanes: M, connectors: U, places: R, legs: C, columns: e, rows: he, turns: q, mode: n };
}
function yg(t) {
  const { model: e, token: n } = t, s = e.hasLanes, o = n.width + pe.slot;
  let r = Math.max(n.width - We.gap + 2 * pe.spill, Ne.minWidth, ...[...t.boxes.values()].map((S) => S.width));
  const i = -12;
  if (s) {
    const S = 2 * (i + ds(t) + se.clear - o);
    S > r && (r = Math.ceil(S / 2) * 2);
  }
  const a = o, c = a + r / 2, l = a + r;
  let u = l + se.padX;
  s && (u = Math.max(u, c + se.clear + se.badgeEnd + hs(t)), u = Math.max(u, i + ds(t) + se.clear + se.badgeEnd + hs(t)), t.hasEnd && (u = Math.max(u, l + pe.slot + n.width + se.padX)));
  const h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (S, _) => (h.set(S, { x: a, y: _, width: r, height: t.stageHeight }), _ + ao(t));
  if (s) {
    const S = [];
    for (const _ of e.stages) {
      const R = e.laneOf(_) ?? "", C = S[S.length - 1];
      C && C.lane === R ? C.ids.push(_) : S.push({ lane: R, ids: [_] });
    }
    for (const _ of e.lanes) e.stagesOf(_).length === 0 && S.push({ lane: _, ids: [] });
    for (const _ of S) {
      const R = t.titles.get(_.lane)?.height ?? se.title;
      let C = f + R;
      for (const re of _.ids) C = p(re, C + se.top);
      _.ids.length === 0 && (C += se.top + t.stageHeight / 2);
      const U = C + se.bottom;
      d.set(_.lane, [...d.get(_.lane) ?? [], { rect: { x: i, y: f, width: u - i, height: U - f }, title: R }]), f = U + se.gap;
    }
  } else
    for (const S of e.stages) f = p(S, f + We.top) + We.columnGap;
  const m = (S) => {
    const _ = h.get(S) ?? { y: 0, height: 0 };
    return { x: c, y: Da(_, n) };
  }, y = e.stages, v = m(y[0] ?? ""), k = m(y[y.length - 1] ?? ""), M = [{ x: a - pe.slot - n.width / 2, y: v.y }, ...y.map(m), { x: l + pe.slot + n.width / 2, y: k.y }], b = [[M[0], v]], w = [], x = a - pe.swing - n.width / 2;
  for (let S = 1; S < y.length; S++) {
    const _ = y[S - 1] ?? "", R = y[S] ?? "", C = m(_), U = m(R);
    b.push([C, { x, y: C.y }, { x, y: U.y }, U]);
    const re = h.get(_) ?? { y: 0, height: 0 }, V = h.get(R) ?? { y: 0 };
    w.push({ from: _, to: R, points: [{ x: c, y: re.y + re.height }, { x: c, y: V.y }] });
  }
  return b.push([k, M[M.length - 1]]), { stages: h, lanes: d, connectors: w, places: M, legs: b, columns: 1, rows: y.length, turns: 0, mode: "column" };
}
function Xr(t, e) {
  return { x: t.x - e.width / 2 - pe.halo, y: t.y - e.height / 2 - pe.halo, width: e.width + 2 * pe.halo, height: e.height + 2 * pe.halo };
}
function wg(t, e, n) {
  const { token: s } = t, o = [];
  for (const p of e.stages.values()) o.push({ x: p.x - Ne.overhang, y: p.y - Ne.overhang, width: p.width + 2 * Ne.overhang, height: p.height + 2 * Ne.overhang });
  for (const p of e.lanes.values()) for (const m of p) o.push(m.rect);
  for (const p of e.connectors) for (const m of p.points) o.push({ x: m.x - 2, y: m.y - 2, width: 4, height: 4 });
  const r = /* @__PURE__ */ new Set([0, ...e.places.map((p, m) => m).filter((p) => p > 0 && p <= t.model.count)]);
  t.hasEnd && r.add(t.model.count + 1);
  for (const p of r) {
    const m = e.places[p];
    m && o.push(Xr(m, s));
  }
  e.legs.forEach((p, m) => {
    if (t.traversed.has(m))
      for (const y of p) o.push(Xr(y, s));
  });
  const i = yt(o), a = We.margin - i.x, c = We.margin - i.y, l = (p) => ({ x: p.x + a, y: p.y + c }), u = (p) => ({ x: p.x + a, y: p.y + c, width: p.width, height: p.height }), h = /* @__PURE__ */ new Map();
  for (const [p, m] of e.stages) h.set(p, u(m));
  const d = /* @__PURE__ */ new Map();
  for (const [p, m] of e.lanes) d.set(p, m.map((y) => ({ rect: u(y.rect), title: y.title })));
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
    stages: h,
    lanes: d,
    laneTitles: f,
    connectors: e.connectors.map((p) => ({ from: p.from, to: p.to, points: p.points.map(l) })),
    token: s,
    places: e.places.map(l),
    legs: e.legs.map((p) => p.map(l)),
    bounds: { x: 0, y: 0, width: i.width + 2 * We.margin, height: i.height + 2 * We.margin }
  };
}
function xg(t, e, n) {
  return e <= 1 || n === "column" ? yg(t) : vg(t, e, n);
}
function kg(t) {
  const e = [];
  for (let n = 1; n <= t; n++) {
    const s = Math.ceil(t / n);
    e.includes(s) || e.push(s);
  }
  return e;
}
function $g(t, e) {
  return t.turns - e.turns || e.zoom - t.zoom || e.columns - t.columns;
}
function Mg(t) {
  const e = (i) => i.reduce((a, c) => c.zoom > a.zoom ? c : a), n = t.filter((i) => i.zoom >= ro);
  if (n.length > 0) {
    const i = Math.min(...n.map((l) => l.split)), a = n.filter((l) => l.split === i), c = e(a).zoom * Kr.keep;
    return [...a.filter((l) => l.zoom >= c)].sort($g)[0];
  }
  const s = e(t), o = t.filter((i) => i.split === 0);
  if (o.length === 0) return s;
  const r = e(o);
  return r.zoom >= s.zoom * Kr.keep ? r : s;
}
function _g(t, e, n) {
  const s = mg(t, e), o = [], r = (i, a) => {
    const c = wg(s, xg(s, i, a), n);
    o.push({ layout: c, zoom: hg(c.bounds.width, c.bounds.height, n), split: c.split, turns: c.turns, columns: c.columns });
  };
  for (const i of kg(t.count))
    i <= 1 || (r(i, "blocks"), t.hasLanes && r(i, "runs"));
  return r(1, "column"), o;
}
function Ua(t, e, n) {
  return Mg(_g(t, e, n)).layout;
}
function Sg(t, e, n) {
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
function Rs(t, e) {
  return t.places[Math.max(0, Math.min(t.places.length - 1, e + 1))] ?? { x: 0, y: 0 };
}
const zg = [
  { name: "stage", line: !1, hideable: !1, label: "required", patch: { status: an, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, label: "required", patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Sn = "start", co = "end";
class jo {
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
  index = new ma(zg);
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
    return e === Sn || e === co || this.positions.has(e);
  }
  position(e) {
    return e === Sn ? -1 : e === co ? this.stages.length : this.positions.get(e) ?? -1;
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
    let n = Sn;
    for (const s of this.scene.steps)
      s.at !== void 0 && this.isPlace(s.at) && (n = s.at), e.push(this.position(n));
    return e;
  }
}
const pn = /* @__PURE__ */ new Map(), Eg = 64;
function Og(t, e, n) {
  return {
    width: (t * ro + 2 * ge.pad) / ge.width * Xe.width,
    height: (e * ro + 2 * ge.pad + n) / ge.height * Xe.height
  };
}
function Tg(t) {
  const e = t.stages.flatMap((n) => [...t.variants(n, "label"), ...t.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${Pe(e)})` : "";
}
function Pg(t) {
  const e = new jo(t), n = Ua(e, Pn, io), s = Ro(t.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ge.width, Pn), o = Og(n.bounds.width, n.bounds.height, s), r = e.hasLanes ? ", or use fewer lanes" : "", i = 'Steps whose "camera" names only a few stages still show those readable.';
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${Tg(e)} and the item, or merge routine stages into one. ${i}`,
    lower: `Make the pipeline lower: use fewer stages${r}, or shorter labels and sublabels that fit on one line. ${i}`
  };
}
function Ig(t) {
  const e = JSON.stringify(t), n = pn.get(e);
  if (n) return n;
  const s = Pg(t);
  if (pn.size >= Eg) {
    const o = pn.keys().next().value;
    o !== void 0 && pn.delete(o);
  }
  return pn.set(e, s), s;
}
const Xt = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, lo = "token";
function Ag(t, e, n) {
  return t >= n || e < t ? "ok" : e === t ? "active" : "idle";
}
function Wa(t) {
  return {
    initial: () => ({ at: Sn, position: -1 }),
    lasting: (e, n, s) => {
      const o = n.at !== void 0 && t.isPlace(n.at) ? n.at : e.at, r = t.position(o);
      return t.stages.forEach((i, a) => {
        const c = s.get(i);
        c && (c.status = Ag(r, a, t.count));
      }), o === e.at ? e : { at: o, position: r };
    },
    moment: () => null,
    nameable: (e, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = t.get(e)?.type ?? "stage";
      return {
        message: `${D(e)} is ${On(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${D(e)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (e) => {
      const { prev: n, cur: s } = e;
      if (n.lasting.at === s.lasting.at) return [];
      const o = t.isStage(s.lasting.at) ? [s.lasting.at] : [];
      return [{ id: lo, kind: "token", targets: o, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: be.main, arrives: [] }], self: null } }];
    },
    carries: (e, n, s) => n === "status" && t.isStage(e) && s.prev.lasting.at !== s.cur.lasting.at ? lo : void 0
  };
}
function Rg(t, e, n) {
  for (const i of t.index.duplicates)
    n.error([...i.path, "id"], `The id ${D(i.id)} is already used at ${ps(i.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  qt(n, ["stages"], e.stages.length, Xt.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = e.lanes;
  s !== void 0 && qt(n, ["lanes"], s.length, Xt.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), Le(n, ["item"], e.item, Xt.item, "The item");
  const o = (s ?? []).map((i) => i.id), r = e.stages.map((i) => i.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((i, a) => xn(n, ["lanes", a], i)), e.stages.forEach((i, a) => {
    const c = ["stages", a];
    if (xn(n, c, i), i.lane === void 0) {
      s !== void 0 && s.length > 0 && n.error([...c, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${Pe(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (s === void 0) {
      n.error([...c, "lane"], `No lane with id ${D(i.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${D(i.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(i.lane)) {
      if (r.includes(i.lane)) {
        n.error([...c, "lane"], `${D(i.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${Pe(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      s.length > 0 && n.error([...c, "lane"], `No lane with id ${D(i.lane)}.`, mt(i.lane, o) ?? `Lanes: ${Pe(o)}.`);
    }
  });
}
function jg(t, e, n) {
  const s = [Sn, co, ...t.stages];
  e.steps.forEach((o, r) => {
    const i = o.at;
    if (i === void 0 || t.isPlace(i)) return;
    const a = ["steps", r, "at"], c = t.get(i), l = `"at" takes "start", "end" or the id of a stage: ${Pe(t.stages)}.`;
    if (c?.type === "lane") {
      n.error(a, `${D(i)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${Pe(t.stagesOf(i))}. ${l}`);
      return;
    }
    n.error(a, `No stage with id ${D(i)}.`, mt(i, s) ?? l);
  });
}
function Cg(t, e, n) {
  const s = n.sink, o = new jo(e);
  Rg(o, e, s), Le(s, ["title"], e.title, W.sceneTitle, "The title"), Le(s, ["summary"], e.summary, W.summary, "The summary"), da(s, e.steps.length, n.inDeck), jg(o, e, s);
  const i = new xs(o.index, e.steps, Wa(o)).refs(s);
  e.steps.forEach((a, c) => i.checkCommon(c, a));
}
function Qn(t) {
  return { from: t, to: t, travel: !1, fraction: 1, out: 0, in: 1 };
}
function Ng(t, e, n, s, o) {
  const r = n.byId.get(lo);
  if (!r || t === e) return Qn(e);
  const i = ft(r, s);
  return o === "reduced" ? { from: t, to: e, travel: !1, fraction: i, out: 1 - i, in: i } : e < t ? { from: t, to: e, travel: !1, fraction: i, out: 1 - je(2 * i), in: je(2 * i - 1) } : i >= 1 ? Qn(e) : i <= 0 ? Qn(t) : { from: t, to: e, travel: !0, fraction: kn(i), out: 0, in: 1 };
}
function Zg(t, e, n, s) {
  if (s !== "full") return !1;
  const o = e.state(n);
  return o.pulse.length > 0 ? !0 : t.stages.some((r) => o.objects.get(r)?.status === "busy");
}
function Lg(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n);
  return {
    common: e.commonFrame(n, i, o, r),
    loops: Zg(t, e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: e.objectFrames(n, i, o, r, () => 1),
    token: Ng(a.lasting.position, c.lasting.position, o, i, r),
    busyPhase: pa(i, r)
  };
}
function Qr(t, e, n, s, o) {
  const r = t.state(e), i = t.settled(e, n, s, o);
  return { common: i.common, step: e, t: 0, motion: s, objects: i.objects, token: Qn(r.lasting.position), busyPhase: 0 };
}
const Dg = 9, dt = { stage: 6, glyph: Dg, label: 3 }, ei = { stage: 10, lane: 4 }, fs = 9;
class Fg {
  constructor(e, n, s, o, r, i, a) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.body = $t(0, 0, o.width, o.height, Ne.radius), this.root = T(e, "g", { class: "rv-pipe-stage", "data-id": s, transform: Qe(o.x, o.y) }, n), this.rings = new ks(e, T(e, "g", {}, this.root)), this.fill = T(e, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = T(e, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let h = 0; h < 2; h++) this.outlines.push({ el: T(e, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const c = T(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new at(e, c, "rv-label", N.label, i.measure));
    const l = T(e, "g", {}, this.root), u = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new at(e, l, u, r.subStyle, i.measure)), this.mark = new wt(e, this.root, Ft, (h, d) => ({ element: on(h, d), dots: [] })), this.status = new wt(e, this.root, an, (h, d) => d === "idle" ? null : Io(h, d)), this.badge = new $s(e, this.root, i);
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
    return o === void 0 && (o = qe(e, n ? this.box.subStyle : N.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  draw(e, n) {
    const s = e.visible * Ut(e);
    if (Q(this.root, s), s <= 0) return;
    const o = this.rect.width, r = this.rect.height, i = it(e.status, "off"), a = it(e.mark, "removed");
    Q(this.fill, 1 - i), Q(this.hatch, it(e.status, "error")), et(e.mark).forEach(([f, p], m) => {
      const y = this.outlines[m];
      y && (y.mark !== f && (y.mark = f, B(y.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), Q(y.el, p));
    });
    const c = La(Math.max(1, this.lines(e.label.to, !1)), this.lines(e.sublabel.to, !0), this.box.subStyle), l = (r - c) / 2, u = o / 2, h = i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${z(i * 100)}%, var(--rv-text))` : null;
    et(e.label).forEach(([f, p], m) => {
      const y = this.labels[m];
      y && (y.set(f, { x: u, y: l, anchor: "middle", width: this.box.textWidth, line: N.label.line }), y.opacity(p), y.strike(a), y.fill(h));
    });
    const d = l + Math.max(1, this.lines(e.label.to, !1)) * N.label.line + Ne.subGap;
    et(e.sublabel).forEach(([f, p], m) => {
      const y = this.subs[m];
      y && (y.set(f, { x: u, y: d, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), y.opacity(p));
    }), this.status.draw(e.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(e.mark, { x: 0, y: r, scale: 1 }, 0), this.badge.draw(e.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(e.pulses, (f) => ({ d: $t(-f, -f, o + 2 * f, r + 2 * f, Ne.radius + f) }));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = Gt(e, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - fs - 1, width: n, height: 2 * fs + 2 };
  }
  cornerRects() {
    const e = this.rect;
    return [
      { x: e.x - dt.glyph, y: e.y - dt.glyph, width: 2 * dt.glyph, height: 2 * dt.glyph },
      { x: e.x - dt.glyph, y: e.y + e.height - dt.glyph, width: 2 * dt.glyph, height: 2 * dt.glyph }
    ];
  }
}
class Ug {
  constructor(e, n, s, o, r, i) {
    this.id = s, this.list = o, this.titleWidth = r, this.root = T(e, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const c = new ks(e, T(e, "g", {}, this.root)), l = a.rect, u = { x: l.x, y: l.y, width: l.width, height: l.height, rx: se.radius };
      T(e, "rect", { ...u, class: "rv-group-frame rv-group-fill" }, this.root);
      const h = [0, 1].map(() => ({ el: T(e, "rect", { ...u, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), d = [0, 1].map(() => new at(e, this.root, "rv-group-label", N.groupLabel, i.measure));
      return { part: a, outlines: h, labels: d, rings: c };
    }), this.mark = new wt(e, this.root, Ft, (a, c) => ({ element: on(a, c), dots: [] })), this.badge = new $s(e, this.root, i);
  }
  id;
  list;
  root;
  parts;
  badge;
  mark;
  titleWidth;
  get first() {
    return this.list[0] ?? { rect: { x: 0, y: 0, width: 0, height: 0 }, title: se.title };
  }
  titleRects() {
    return this.list.map((e) => ({ x: e.rect.x, y: e.rect.y, width: Math.min(e.rect.width, se.labelPad + this.titleWidth + se.markRoom), height: e.title }));
  }
  draw(e) {
    const n = e.visible * Ut(e);
    if (Q(this.root, n), n <= 0) return;
    const s = it(e.mark, "removed");
    for (const i of this.parts) {
      const a = i.part.rect;
      et(e.mark).forEach(([c, l], u) => {
        const h = i.outlines[u];
        h && (h.mark !== c && (h.mark = c, B(h.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), Q(h.el, l));
      }), et(e.label).forEach(([c, l], u) => {
        const h = i.labels[u];
        h && (h.set(c, { x: a.x + se.labelPad, y: a.y + se.titleTop, anchor: "start", width: se.maxText, line: N.groupLabel.line }), h.opacity(l), h.strike(s), u === 1 && (this.titleWidth = Math.max(0, ...h.lineWidths())));
      }), i.rings.draw(e.pulses, (c) => ({ d: $t(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, se.radius + c) }));
    }
    const o = this.first.rect, r = o.y + se.titleTop + N.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + se.labelPad + this.titleWidth + se.markGap, y: r, scale: 0.9 }, 0), this.badge.draw(e.badge, { x: o.x + o.width - se.badgeInset, y: r, scale: 1, align: "end" });
  }
  badgeRect(e, n) {
    if (e === null) return null;
    const s = Gt(e, { width: (i, a) => n.width(i, a) }), o = this.first.rect, r = o.y + se.titleTop + N.groupLabel.line / 2;
    return { x: o.x + o.width - se.badgeEnd - s, y: r - fs - 1, width: s, height: 2 * fs + 2 };
  }
}
function Wg(t, e) {
  const n = t[0];
  if (!n) return "";
  let s = `M${z(n.x)} ${z(n.y)}`;
  for (let r = 1; r < t.length - 1; r++) {
    const i = t[r - 1], a = t[r], c = t[r + 1], l = Math.hypot(a.x - i.x, a.y - i.y), u = Math.hypot(c.x - a.x, c.y - a.y), h = Math.min(e, l / 2, u / 2), d = { x: a.x - (a.x - i.x) / (l || 1) * h, y: a.y - (a.y - i.y) / (l || 1) * h }, f = { x: a.x + (c.x - a.x) / (u || 1) * h, y: a.y + (c.y - a.y) / (u || 1) * h };
    s += `L${z(d.x)} ${z(d.y)}Q${z(a.x)} ${z(a.y)} ${z(f.x)} ${z(f.y)}`;
  }
  const o = t[t.length - 1];
  return s += `L${z(o.x)} ${z(o.y)}`, s;
}
class Gg {
  constructor(e, n, s) {
    this.connector = s, this.root = T(e, "g", { class: "rv-connector" }, n);
    const o = s.points, r = o[o.length - 1], i = o[o.length - 2] ?? r, a = Math.hypot(r.x - i.x, r.y - i.y) || 1, c = (r.x - i.x) / a, l = (r.y - i.y) / a, u = { x: r.x - c * Te.back, y: r.y - l * Te.back }, h = { x: u.x - c * Te.length, y: u.y - l * Te.length }, d = [...o.slice(0, -1), { x: h.x + c, y: h.y + l }];
    T(e, "path", { class: "rv-edge-line", d: Wg(d, oo.radius) }, this.root);
    const f = -l * Te.half, p = c * Te.half;
    T(e, "path", { class: "rv-arrow", d: `M${z(u.x)} ${z(u.y)}L${z(h.x + f)} ${z(h.y + p)}L${z(h.x - f)} ${z(h.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(e, n) {
    const s = e ? Ut(e) : 1, o = n ? Ut(n) : 1;
    Q(this.root, Math.min(s, o));
  }
}
class ti {
  root;
  constructor(e, n, s) {
    this.root = T(e, "g", { class: "rv-token" }, n);
    const o = s.width, r = s.height, i = $t(-o / 2, -r / 2, o, r, Math.min(r / 2, 10.5));
    T(e, "path", { class: "rv-token-halo", d: i }, this.root), T(e, "path", { class: "rv-token-shape", d: i }, this.root), s.lines.forEach((a, c) => {
      const l = T(e, "text", { class: "rv-token-text", "dominant-baseline": "central", "text-anchor": "middle", x: 0, y: -r / 2 + pe.padY + c * N.packet.line + N.packet.line / 2 + 0.5 }, this.root);
      l.textContent = a;
    }), Q(this.root, 0);
  }
  place(e, n) {
    if (!e || n <= 0) {
      Q(this.root, 0);
      return;
    }
    B(this.root, "transform", Qe(e.x, e.y)), Q(this.root, n);
  }
}
class Hg {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = qr(n.aspect), this.layout = Ua(e.model, n.measure, this.aspect), this.element = T(s, "g", { class: "rv-scene rv-pipeline" });
    const o = T(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = T(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), T(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = T(s, "g", { class: "rv-world" }, this.element), this.content = T(s, "g", { class: "rv-content" }, this.world);
    const i = T(s, "g", {}, this.content), a = T(s, "g", {}, this.content), c = T(s, "g", {}, this.content), l = T(s, "g", {}, this.content);
    for (const u of this.model.lanes) {
      const h = this.layout.lanes.get(u);
      h && h.length > 0 && this.lanes.set(u, new Ug(s, i, u, h, this.layout.laneTitles.get(u)?.width ?? 0, n));
    }
    for (const u of this.layout.connectors) this.connectors.push(new Gg(s, a, u));
    for (const u of this.model.stages) {
      const h = this.layout.stages.get(u), d = this.layout.boxes.get(u);
      h && d && this.stages.set(u, new Fg(s, c, u, h, d, n, `url(#${r})`));
    }
    this.tokens = [new ti(s, l, this.layout.token), new ti(s, l, this.layout.token)];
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
    return qr(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  tokenRect(e) {
    const n = Rs(this.layout, e), s = this.layout.token;
    return { x: n.x - s.width / 2, y: n.y - s.height / 2, width: s.width, height: s.height };
  }
  rectOf(e) {
    const n = this.model.get(e);
    if (!n) return;
    if (n.type === "lane") {
      const o = this.layout.lanes.get(e);
      return o && o.length > 0 ? Be(yt(o.map((r) => r.rect)), ei.lane) : void 0;
    }
    const s = this.layout.stages.get(e);
    return s ? Be(yt([s, this.tokenRect(n.position)]), ei.stage) : void 0;
  }
  bounds(e, n) {
    if (e.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const s = [];
    for (const o of e.ids) {
      const r = this.rectOf(o);
      r && s.push(r);
    }
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: yt(s), scale: 1 };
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
      o.push(Be(c.rect, dt.stage));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Be(l, 2)), o.push(...c.cornerRects());
    }
    for (const [a, c] of this.lanes) {
      o.push(...c.titleRects());
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      l && o.push(Be(l, 2));
    }
    for (const a of this.layout.connectors) r.push(a.points);
    o.push(Be(this.tokenRect(s.lasting.position), dt.label));
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(e, i), i;
  }
  path(e, n) {
    const s = `${String(e)}:${String(n)}`;
    let o = this.paths.get(s);
    return o || (o = new Po(Sg(this.layout, e, n)), this.paths.set(s, o)), o;
  }
  drawToken(e) {
    const [n, s] = this.tokens;
    if (e.travel) {
      n.place(this.path(e.from, e.to).at(e.fraction).point, 1), s.place(null, 0);
      return;
    }
    n.place(e.out > 0 ? Rs(this.layout, e.from) : null, e.out), s.place(Rs(this.layout, e.to), e.in);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, B(this.pattern, "patternTransform", `scale(${z(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
class Bg {
  constructor(e) {
    this.scene = e, this.model = new jo(e), this.machine = new xs(this.model.index, e.steps, Wa(this.model));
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
    return e < 0 ? Qr(this.machine, -1, 0, o, !1) : Lg(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Qr(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Hg(this, e);
  }
}
function js(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Vg(t) {
  const e = {
    version: 1,
    template: "pipeline",
    title: t.title,
    stages: t.stages.map((n) => js({ ...n })),
    steps: t.steps.map((n) => js({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), t.item !== void 0 && (e.item = t.item), t.lanes !== void 0 && (e.lanes = t.lanes.map((n) => js({ ...n }))), e;
}
const Jg = Ye({
  id: kt,
  label: cn,
  ...An
}), Kg = Ye({
  id: kt,
  label: cn,
  sublabel: zo.optional(),
  lane: kt.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...An
}), Yg = {
  item: Ke().min(1).max(Xt.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: _e(Jg).max(Xt.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: _e(Kg).min(1).max(Xt.stages.hard).describe("The stages, in the order the item passes them")
}, qg = {
  at: Ke().min(1).optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, Xg = ca("pipeline", Yg, qg), Qg = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(pe.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(N.packet.size)}px; font-weight: ${String(N.packet.weight)}; }
`, eb = ha({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: Xg,
  css: Qg,
  normalise: Vg,
  check: Cg,
  size: (t) => Ig(t),
  engine: (t) => new Bg(t)
}), tb = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: lg,
  pipeline: eb
}, Symbol.toStringTag, { value: "Module" })), Rn = new Map(Object.values(tb).map((t) => [t.name, t])), Ga = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"], Jt = "http://www.w3.org/2000/svg";
class nb {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = ho();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(e) {
    const n = this.scene.steps[e];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: be.short } }] : [];
  }
  base(e) {
    const n = { kind: "all" };
    return { common: { titles: e, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: ot(this.scene.title, this.scene.title, 1) };
  }
  frame(e, n, s, o) {
    if (e < 0) return this.base([]);
    const r = [], i = e > 0 ? this.scene.steps[e - 1]?.title : void 0, a = zn(n, o);
    i !== void 0 && a > 0 && r.push({ key: `title:${String(e - 1)}`, step: e - 1, text: i, opacity: a });
    const c = this.scene.steps[e]?.title, l = ft(s.byId.get("title"), n);
    return c !== void 0 && l > 0 && r.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(r);
  }
  leaving(e, n, s) {
    const o = this.scene.steps[e]?.title, r = zn(n, s);
    return this.base(o !== void 0 && r > 0 ? [{ key: `title:${String(e)}`, step: e, text: o, opacity: r }] : []);
  }
  createView(e) {
    return new sb(this.scene, e);
  }
}
const Kt = { x: 0, y: 0, width: 420, height: 160 };
class sb {
  element;
  world;
  content;
  constructor(e, n) {
    const s = n.document;
    this.element = s.createElementNS(Jt, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(Jt, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(Jt, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(Jt, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(Kt.width)), o.setAttribute("height", String(Kt.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const r = s.createElementNS(Jt, "text");
    r.setAttribute("x", String(Kt.width / 2)), r.setAttribute("y", "70"), r.setAttribute("class", "rv-placeholder-title"), r.textContent = e.title, this.content.appendChild(r);
    const i = s.createElementNS(Jt, "text");
    i.setAttribute("x", String(Kt.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...Kt }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...Kt }], lines: [] };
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
const ob = { drawn: Rn, named: Ga };
function Ha(t) {
  return Xf(t, ob);
}
function rb(t) {
  const e = Rn.get(t.template);
  return e ? e.engine(t) : new nb(t);
}
function Ba(t) {
  return new Qf(t, rb);
}
function Va(t) {
  const e = Ha(t);
  if (!e.ok) throw new ai(e.issues, e.warnings);
  return Ba(e.value);
}
function _b(t) {
  const e = Va(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const ib = `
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
  font-family: ${Qs};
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
.rv-root text { font-family: ${Qs}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${ya}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${N.frameTitle.size}px; font-weight: ${N.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${N.stubName.size}px; font-weight: ${N.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${N.label.size}px; font-weight: ${N.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${N.sublabel.size}px; font-weight: ${N.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${N.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${N.groupLabel.size}px; font-weight: ${N.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${N.edgeLabel.size}px; font-weight: ${N.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${N.badge.size}px; font-weight: ${N.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${N.title.size}px; font-weight: ${N.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${N.callout.size}px; font-weight: ${N.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function ab(t) {
  return ib.replace(/PREFIX/g, t);
}
const Ja = {
  maxScale: ge.maxScale,
  pad: ge.pad
};
function Ka(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function Cs(t, e) {
  const n = t.rect, s = Math.max(1, e.width - 2 * e.pad), o = Math.max(1, e.height - e.top - 2 * e.pad), r = s / Math.max(1, n.width), i = o / Math.max(1, n.height), a = Ja.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(r, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function cb(t, e, n, s) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const o = Ka(s), r = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: r };
  const a = o.x + e.zoom * (t.cx - e.cx) / (1 - i), c = o.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - o.x) / t.zoom + t.cx, u = (c - o.y) / t.zoom + t.cy;
  return { cx: l - (a - o.x) / r, cy: u - (c - o.y) / r, zoom: r };
}
function vn(t, e) {
  const n = Ka(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function Ns(t, e, n, s) {
  const o = vn(t, e);
  return { x: o.x + n * o.scale, y: o.y + s * o.scale };
}
const $e = {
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
class lb {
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
    const s = /* @__PURE__ */ new Set(), o = Aa(n);
    for (const r of e) {
      s.add(r.key);
      let i = this.titles.get(r.key);
      if (!i) {
        const a = T(this.doc, "g", {}, this.titleLayer), c = T(this.doc, "rect", { class: "rv-title-rule", x: Me.titleX, y: Me.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new at(this.doc, a, "rv-title-text", N.title, this.measure) }, this.titles.set(r.key, i);
      }
      i.text.set(r.text, { x: Me.titleX + 13, y: Me.titleY, anchor: "start", width: o, line: N.title.line }), B(i.rule, "height", Math.max(1, i.text.lineCount()) * N.title.line - 4), Q(i.root, r.opacity);
    }
    for (const [r, i] of this.titles)
      s.has(r) || (i.root.remove(), this.titles.delete(r));
  }
  noteSize(e, n = Me.noteMax) {
    const s = qe(e, N.callout, n, this.measure);
    let o = 0;
    for (const r of s) o = Math.max(o, this.measure.width(r, N.callout));
    return { width: Math.ceil(o) + 2 * Me.notePadX, height: s.length * N.callout.line + 2 * Me.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(e, n, s, o, r, i = []) {
    const a = $e.bigShare * r.width * r.height, c = i.filter((u) => u.width * u.height <= a);
    let l = null;
    return [Me.noteMax, ...$e.narrower.filter((u) => u < Me.noteMax)].forEach((u, h) => {
      if (l && l.score < $e.cover) return;
      const d = this.placeWrapped(e, u, n, s, o, r, c), f = d.score + h * $e.narrowCost;
      (!l || f < l.score) && (l = { score: f, placement: d.placement });
    }), l?.placement ?? { dx: 0, dy: 0, ...this.noteSize(e), wrap: Me.noteMax };
  }
  placeWrapped(e, n, s, o, r, i, a) {
    const c = this.noteSize(e, n), l = c.width, u = c.height, h = s.x + s.width / 2, d = s.y + s.height / 2, f = (x) => Math.max(i.x, Math.min(i.x + i.width - l, x)), p = (x) => Math.max(i.y, Math.min(i.y + i.height - u, x)), m = [];
    for (const x of $e.rings) {
      const S = Me.noteGap + x;
      for (const _ of $e.angles) {
        const R = Math.cos(_ * Math.PI / 180), C = -Math.sin(_ * Math.PI / 180), U = Math.min(
          Math.abs(R) > 1e-6 ? (s.width / 2 + S + l / 2) / Math.abs(R) : 1 / 0,
          Math.abs(C) > 1e-6 ? (s.height / 2 + S + u / 2) / Math.abs(C) : 1 / 0
        );
        m.push([f(h + R * U - l / 2), p(d + C * U - u / 2)]);
      }
    }
    const y = Math.min($e.grid, Math.max($e.gridMin, Math.round(Math.min(i.width, i.height) / $e.gridCells)));
    for (let x = i.y; x <= i.y + i.height - u; x += y)
      for (let S = i.x; S <= i.x + i.width - l; S += y) m.push([S, x]);
    const v = (x) => Bt(x, s) >= 0.5 * Math.min(x.width * x.height, s.width * s.height), k = o.rects.filter((x) => !v(x)), M = [];
    for (const x of o.lines)
      for (let S = 0; S + 1 < x.length; S++) {
        const _ = x[S], R = x[S + 1];
        M.push([_.x, _.y, R.x, R.y]);
      }
    let b = m[0] ?? [h, d], w = 1 / 0;
    return m.forEach(([x, S], _) => {
      const R = { x, y: S, width: l, height: u }, C = Math.max(x, Math.min(h, x + l)), U = Math.max(S, Math.min(d, S + u)), re = Math.max(s.x, Math.min(C, s.x + s.width)), V = Math.max(s.y, Math.min(U, s.y + s.height));
      let q = _ * $e.order + Math.hypot(C - re, U - V) * $e.length;
      Bt(R, s) > 0 && (q += $e.forbid);
      for (const te of a) (Bt(R, te) > 0 || Bt(te, s) === 0 && hn(C, U, re, V, te)) && (q += $e.forbid);
      for (const te of r) {
        if (q >= w) return;
        Bt(R, te.bubble) > 0 && (q += $e.forbid), hn(C, U, re, V, te.bubble) && (q += $e.forbid);
        const [ie, J, oe, ce] = te.leader;
        hn(ie, J, oe, ce, R) && (q += $e.forbid);
      }
      let he = 0, G = 0;
      for (const te of k) {
        if (q >= w) return;
        const ie = Bt(R, te);
        ie > 0 && (he += ie, G++), hn(C, U, re, V, te) && (q += $e.leaderText);
      }
      he > 0 && (q += $e.cover + G * $e.object + he * $e.area);
      for (const [te, ie, J, oe] of M) {
        if (q >= w) return;
        hn(te, ie, J, oe, R) && (q += $e.line);
      }
      q < w && (w = q, b = [x, S]);
    }), { score: w, placement: { dx: b[0] - h, dy: b[1] - d, width: l, height: u, wrap: n } };
  }
  leader(e, n) {
    const s = e.x + e.width / 2, o = e.y + e.height / 2, r = s + n.dx, i = o + n.dy, a = Math.max(r, Math.min(s, r + n.width)), c = Math.max(i, Math.min(o, i + n.height)), l = Math.max(e.x, Math.min(a, e.x + e.width)), u = Math.max(e.y, Math.min(c, e.y + e.height));
    return [a, c, l, u];
  }
  drawNote(e, n, s) {
    let o = this.notes.get(e.key);
    if (!o) {
      const f = T(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [k, M] of this.notes) ni(k, e.key) > 0 && (p === null || ni(k, this.keyOf(p)) < 0) && (p = M.root);
      this.noteLayer.insertBefore(f, p);
      const m = T(this.doc, "line", { class: "rv-note-leader" }, f), y = T(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), v = T(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: v, leader: m, dot: y, text: new at(this.doc, f, "rv-note-text", N.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, o);
    }
    const r = n.x + n.width / 2, i = n.y + n.height / 2, a = r + s.dx, c = i + s.dy;
    B(o.box, "x", a), B(o.box, "y", c), B(o.box, "width", s.width), B(o.box, "height", s.height), o.text.set(e.text, { x: a + Me.notePadX, y: c + Me.notePadY, anchor: "start", width: s.wrap + 1, line: N.callout.line });
    const l = Math.max(a, Math.min(r, a + s.width)), u = Math.max(c, Math.min(i, c + s.height)), h = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(u, n.y + n.height));
    return B(o.leader, "x1", l), B(o.leader, "y1", u), B(o.leader, "x2", h), B(o.leader, "y2", d), B(o.dot, "cx", h), B(o.dot, "cy", d), Q(o.root, e.opacity), { x: a, y: c, width: s.width, height: s.height };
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
function ni(t, e) {
  const n = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const r = n[o], i = s[o];
    if (r !== i)
      return r === void 0 ? -1 : i === void 0 ? 1 : typeof r == "number" && typeof i == "number" ? r - i : String(r) < String(i) ? -1 : 1;
  }
  return 0;
}
function Ya(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: Yp(t),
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
const ub = ["light", "dark", "auto"], hb = ["full", "reduced", "auto"], si = ["step", "error", "select", "interact"], oi = ci([]);
let db = 0;
const fb = 16 / 9;
class Co {
  constructor(e, n, s, o, r) {
    this.host = e, this.program = r ?? Va(s);
    const i = o.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = ri(o.theme ?? "auto"), this.motionSetting = ii(o.motion ?? "auto"), this.current = i, this.ready = new Promise((l) => {
      this.resolveReady = l;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++db)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [ab(this.prefix), ...[...Rn.values()].map((l) => l.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(xa, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = T(a, "g", { class: "rv-stage" }, this.svg), this.hud = new lb(a, this.svg, e.measure), this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
    for (const l of this.program.scenes) this.createView(l);
    n.appendChild(this.root), this.enterStep(i, !1), this.cleanups.push(e.observeSize(n, (l, u) => this.resize(l, u)));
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
  timeline = oi;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : fb;
  }
  createView(e) {
    const n = this.root.ownerDocument, s = this.views.get(e.index), o = e.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(e.index)}`, aspect: this.aspect() });
    B(o.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(o.element), s.view.destroy()) : this.stage.appendChild(o.element), this.views.set(e.index, { view: o, scene: e, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : oi, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    this.guard(), this.themeSetting = ri(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = ii(e), this.applyMotion();
  }
  on(e, n) {
    if (this.guard(), !si.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${si.join(", ")}.`);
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
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), this.running && (this.t < Math.max(this.timeline.runEnd, rc(this.motion)) || n) && this.invalidate();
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
    return n === void 0 && (n = Ro(e.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(e.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: Ja.pad };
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
    const o = e >= 0 ? this.program.at(e).step : -1, r = n.engine.frame(o, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(s.view, r, o, i), c = this.timeline.byId.get("scene"), l = e > 0 && c !== void 0 && this.t < c.start + c.duration, u = l ? ft(c, this.t) : 1, h = [...r.common.titles], d = [], f = l ? this.program.sceneOf(e - 1) : null;
    for (const [v, k] of this.views)
      v !== n.index && v !== f?.index && B(k.view.element, "visibility", "hidden");
    if (f && f.index !== n.index) {
      const v = this.views.get(f.index);
      if (v) {
        const k = this.program.at(e - 1).step, M = f.engine.leaving(k, this.t, this.motion), b = this.viewport(f), w = Cs(v.view.bounds(M.common.camera.to, { step: k, frame: M }), b);
        this.place(v, w, 1, b), B(v.view.element, "visibility", null), Q(v.view.element, 1 - u), v.view.draw(M, { zoom: w.zoom, fromZoom: w.zoom, toZoom: w.zoom, p: 1 }), h.push(...M.common.titles.map((x) => ({ ...x, opacity: x.opacity * (1 - u) })));
        for (const x of M.common.callouts) d.push({ frame: { ...x, opacity: x.opacity * (1 - u) }, placed: v, at: { step: k, frame: M }, camera: w, target: w, viewport: b });
      }
    }
    const p = r.common.camera.p, m = this.running && !l && r.common.camera.fade >= 1 && p > 0 && p < 1, y = m ? a.from : a.view;
    this.place(s, y, r.common.camera.fade, i), this.composite(m ? { from: a.from, view: a.view, viewport: i } : null), B(s.view.element, "visibility", null), Q(s.view.element, u), s.view.draw(r, { zoom: y.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p }), this.crossFade(s, a.from, r.common.camera.fade, i), this.hud.drawTitles(h, this.width);
    for (const v of r.common.callouts) {
      const k = v.step === o ? a.to : a.from;
      d.push({ frame: v, placed: s, at: { step: o, frame: r }, camera: a.view, target: k, viewport: i });
    }
    return this.drawNotes(d), r.loops === !0;
  }
  cameraFor(e, n, s, o) {
    const r = n.common.camera, i = Cs(e.bounds(r.from, { step: s - 1, frame: n }), o), a = Cs(e.bounds(r.to, { step: s, frame: n }), o);
    return { view: cb(i, a, r.p, o), from: i, to: a };
  }
  place(e, n, s, o) {
    const r = vn(n, o);
    B(e.view.world, "transform", Qe(r.x, r.y, r.scale)), Q(e.view.world, Math.min(1, Math.max(0, s))), s >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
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
      const o = vn(e.from, e.viewport), r = vn(e.view, e.viewport), i = r.scale / o.scale, a = r.x - i * o.x, c = r.y - i * o.y;
      n = `translate(${z(a)}px, ${z(c)}px) scale(${String(Math.round(i * 1e6) / 1e6)})`, s = Qe(-a / i, -c / i, 1 / i);
    }
    B(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(e, n, s, o) {
    if (s >= 1) return;
    const r = e.view.content.cloneNode(!0), i = vn(n, o), a = T(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: Qe(i.x, i.y, i.scale) });
    Q(a, 1 - s), a.appendChild(r), e.snapshot ? e.snapshot.replaceWith(a) : e.view.element.insertBefore(a, e.view.world), e.snapshot = a;
  }
  placementsFor(e, n, s, o) {
    const r = `${String(e.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(r);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(r, a);
    const c = n >= 0 ? e.scene.scene.steps[n] : void 0, l = c?.callout ?? [];
    if (l.length === 0) return a;
    const u = e.view, h = { step: n, frame: null }, d = (k) => {
      const M = Ns(s, o, k.x, k.y);
      return { x: M.x, y: M.y, width: k.width * s.zoom, height: k.height * s.zoom };
    }, f = u.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((k) => k.map((M) => Ns(s, o, M.x, M.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, Me.titleMax + 40), height: Me.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, y = [], v = (c?.focus ?? []).flatMap((k) => {
      const M = u.anchor(k, h);
      return M ? [d(M)] : [];
    });
    return l.forEach((k, M) => {
      const b = u.anchor(k.at, h);
      if (!b) return;
      const w = d(b), x = this.hud.place(k.text, w, p, y, m, v);
      y.push({ bubble: { x: w.x + w.width / 2 + x.dx, y: w.y + w.height / 2 + x.dy, width: x.width, height: x.height }, leader: this.hud.leader(w, x) }), a.set(`callout:${String(n)}:${String(M)}`, x);
    }), a;
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const s of e) {
      const o = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), r = s.placed.view.anchor(s.frame.at, s.at);
      if (!o || !r) continue;
      const i = Ns(s.camera, s.viewport, r.x, r.y);
      this.hud.drawNote(s.frame, { x: i.x, y: i.y, width: r.width * s.camera.zoom, height: r.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function ri(t) {
  if (!ub.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function ii(t) {
  if (!hb.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function pb(t, e, n, s) {
  if (!(t instanceof Co)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, s);
}
function mb(t, e, n, s = {}) {
  return new Co(t, e, n, s, Ba(n));
}
function gb(t, e, n, s = {}) {
  return new Co(t, e, n, s);
}
function Sb(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return gb(Ya(t.ownerDocument), t, e, n);
}
const bb = 900;
function Zs(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function Ls() {
  return [...Rn.keys()];
}
function vb(t) {
  const e = [];
  if (!Zs(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${Pe(Ls())}.` });
  else if (!Rn.has(n)) {
    const s = Ga.includes(n), o = s ? void 0 : mt(n, Ls());
    e.push({
      path: "template",
      message: s ? `The template ${D(n)} is not drawn by this build of the library.` : `Unknown template ${D(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${Pe(Ls())}.`
    });
  }
  if (!Zs(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in t.data && e.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(t))
    xb.has(s) || e.push({ path: ps([s]), message: `A visual has no field ${D(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${D(s)} into "data" if it belongs to the scene, or remove it.` });
  return Zs(t.data) && "scenes" in t.data && e.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), e;
}
function yb(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const wb = /* @__PURE__ */ new Set(["template", "steps"]), xb = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function kb(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", s = e?.[2] ?? "";
  return wb.has(n) ? t : n === "" ? `data${t}` : `data.${n}${s}`;
}
function Ds(t) {
  return t.map((e) => ({ ...e, path: kb(e.path) }));
}
function $b(t) {
  const e = vb(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = Ha(yb(t));
  return n.ok ? { ok: !0, value: n.value, warnings: Ds(n.warnings) } : { ok: !1, issues: Ds(n.issues), warnings: Ds(n.warnings) };
}
function Mb(t, e, n, s) {
  const o = $b(n);
  if (!o.ok) throw new ai(o.issues, o.warnings);
  const r = s.theme, i = mb(t, e, o.value, { theme: r, step: -1 }), a = s.fullLength === !0 ? null : bb;
  return {
    viz: i,
    goTo(c, l) {
      pb(i, c, l.animate, a);
    },
    destroy() {
      i.destroy();
    }
  };
}
function zb(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return Mb(Ya(t.ownerDocument), t, e, n);
}
export {
  ai as VizValidationError,
  Sb as createViz,
  _b as listSteps,
  zb as mount,
  Ha as validateScene,
  $b as validateVisual
};
