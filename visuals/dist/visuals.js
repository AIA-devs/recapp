const Kd = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function nn(e) {
  let t = "";
  for (const n of e)
    typeof n == "number" ? t += `[${n}]` : Kd.test(n) ? t += t === "" ? n : `.${n}` : t += `[${JSON.stringify(n)}]`;
  return t;
}
class Dr {
  errors;
  warnings;
  prefix;
  constructor(t = [], n = [], s = []) {
    this.prefix = t, this.errors = n, this.warnings = s;
  }
  error(t, n, s) {
    this.errors.push(_a([...this.prefix, ...t], n, s));
  }
  warn(t, n, s) {
    this.warnings.push(_a([...this.prefix, ...t], n, s));
  }
  child(t) {
    return new Dr([...this.prefix, ...t], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function _a(e, t, n) {
  const s = { path: nn(e), message: t };
  return n !== void 0 && (s.hint = n), s;
}
class Fr extends Error {
  issues;
  warnings;
  constructor(t, n = []) {
    const s = t[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", i = t.length > 1 ? ` (and ${t.length - 1} more)` : "";
    super(`Invalid visual. ${o}${i}`), this.name = "VizValidationError", this.issues = t, this.warnings = n;
  }
}
function Jd(e, t) {
  if (e.kind !== t.kind) return !1;
  if (e.kind === "open" && t.kind === "open") return e.id === t.id;
  if (e.kind === "ids" && t.kind === "ids") {
    const n = new Set(e.ids), s = new Set(t.ids);
    if (n.size !== s.size) return !1;
    for (const o of n) if (!s.has(o)) return !1;
    return !0;
  }
  return !0;
}
function vt(e) {
  return e > 0 ? e >= 1 ? 1 : e : 0;
}
function At(e, t, n) {
  return e + (t - e) * n;
}
function Te(e, t, n) {
  return { from: e, to: t, p: e === t ? 1 : n };
}
const Qd = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], tf = ["insert", "update", "delete", "addColumn", "removeColumn"], zt = {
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
function Wr(e = []) {
  const t = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of Qd) t.set(s, n++);
  for (const s of e) t.has(s) || t.set(s, n++);
  for (const s of tf) t.set(s, n);
  return n++, t.set("scene", n), t;
}
const ef = Wr();
function Xc(e, t = {}) {
  const n = t.retiming ?? /* @__PURE__ */ new Map(), s = t.motion ?? "full", o = t.kinds ?? ef, i = e.some((v) => v.timing.at === "lead") ? zt.lead : 0, r = e.some((v) => v.kind === "appear") ? i + zt.main : i, a = /* @__PURE__ */ new Map();
  let l = r, c = r, h = r, u = !0;
  for (const v of e) {
    const y = v.timing;
    switch (y.at) {
      case "lead":
        a.set(v.id, { seed: v, start: 0, duration: zt.lead });
        break;
      case "t0":
        a.set(v.id, { seed: v, start: i, duration: y.duration });
        break;
      case "t1":
        a.set(v.id, { seed: v, start: r, duration: y.duration });
        break;
      case "mover":
        a.set(v.id, { seed: v, start: r, duration: y.segments.reduce((M, E) => M + E.duration, 0) });
        break;
      case "message":
        a.set(v.id, { seed: v, start: l, duration: y.duration }), l += y.duration;
        break;
      case "packet":
        !u && !y.withPrevious && (c = h), u = !1, a.set(v.id, { seed: v, start: c, duration: y.duration }), h = Math.max(h, c + y.duration);
        break;
    }
  }
  for (const [v, y] of n) {
    const M = a.get(v);
    M && (M.start = y);
  }
  const d = /* @__PURE__ */ new Map(), f = (v, y) => {
    v !== null && d.set(v, Math.min(d.get(v) ?? 1 / 0, y));
  };
  for (const v of a.values()) {
    const y = v.seed.timing;
    if ((y.at === "packet" || y.at === "message") && f(y.arrives ?? null, v.start + v.duration), y.at === "mover") {
      let M = v.start;
      for (const E of y.segments) {
        M += E.duration;
        for (const _ of E.arrives) f(_, M);
      }
      f(y.self, v.start + v.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const v of a.values()) {
    const y = v.seed.waitFor;
    if (y === void 0) continue;
    const M = d.get(y);
    M !== void 0 && (p.add(v.seed.id), v.duration = zt.wait, n.has(v.seed.id) || (v.start = M));
  }
  if (s === "reduced")
    for (const v of a.values())
      !n.has(v.seed.id) && (v.seed.timing.at === "message" || p.has(v.seed.id)) && (v.start = i), v.duration = zt.reduced;
  const g = (v) => o.get(v.kind) ?? 1e3, m = [...a.values()].sort((v, y) => v.start - y.start || g(v.seed) - g(y.seed) || v.seed.stepOrder - y.seed.stepOrder || v.seed.sceneOrder - y.seed.sceneOrder || nf(v.seed.id, y.seed.id)).map((v) => ({ id: v.seed.id, kind: v.seed.kind, targets: [...v.seed.targets], start: v.start, duration: v.duration }));
  let b = 0, x = 1 / 0, w = -1 / 0;
  for (const v of m)
    b = Math.max(b, v.start + v.duration), a.get(v.id)?.seed.timing.at === "packet" && (x = Math.min(x, v.start), w = Math.max(w, v.start + v.duration));
  return {
    motion: s,
    actions: m,
    byId: new Map(m.map((v) => [v.id, v])),
    runEnd: b,
    t0: i,
    t1: r,
    waiting: p,
    packetSpan: x === 1 / 0 ? null : { p0: x, p1: w }
  };
}
function nf(e, t) {
  return e < t ? -1 : e > t ? 1 : 0;
}
function Qt(e, t) {
  return e ? e.duration <= 0 ? t >= e.start ? 1 : 0 : vt((t - e.start) / e.duration) : 1;
}
function sf(e, t, n) {
  if (n < t.start) return null;
  const s = e.runEnd;
  if (n < s || e.packetSpan === null) return n - t.start;
  const { p0: o, p1: i } = e.packetSpan, r = s + zt.pause;
  if (n < r) return n - t.start;
  const a = i - o + zt.pause, l = Math.floor((n - r) / a), c = t.start - o, h = n - (r + l * a) - c;
  return h >= 0 ? h : l > 0 ? h + a : n - t.start;
}
function of(e) {
  return e === "reduced" ? zt.reduced : zt.leave;
}
function Dn(e, t) {
  return 1 - vt(e / (t === "reduced" ? zt.reduced : zt.leave));
}
const J = {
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
}, ge = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function Qi(e) {
  const t = Object.values(e).filter((s) => typeof s == "number");
  return Object.entries(e).filter(([s, o]) => t.indexOf(+s) === -1).map(([s, o]) => o);
}
function Oa(e, t = "|") {
  return e.map((n) => eh(n)).join(t);
}
function tr(e, t) {
  return typeof t == "bigint" ? t.toString() : t;
}
class rf {
  constructor(t) {
    this._getter = t, this._value = void 0;
  }
  get value() {
    const t = this._getter;
    return t !== void 0 && (this._value = t(), this._getter = void 0), this._value;
  }
}
function Gr(e) {
  return new rf(e);
}
function af(e) {
  return e == null;
}
function Hr(e) {
  const t = e.startsWith("^") ? 1 : 0, n = e.endsWith("$") ? e.length - 1 : e.length;
  return e.slice(t, n);
}
function lf(e, t) {
  const n = e / t, s = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < o ? 0 : n - s;
}
function On(e, t, n) {
  Object.defineProperty(e, t, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function qc(e) {
  const t = Object.getOwnPropertyDescriptor(e, "shape");
  return t?.get ? t.get.raw : t?.value;
}
function rn(e) {
  return qc(e._zod.def) ?? e._zod.def.shape;
}
function Kc(e, t, n) {
  Object.defineProperty(e, t, {
    get() {
      const s = n();
      return On(this, t, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function Jc(e, t, n) {
  t in e ? On(e, t, n) : e[t] = n;
}
function Fn(e, t, n, s) {
  const o = rn(t);
  for (const i of n) {
    const r = Object.getOwnPropertyDescriptor(o, i);
    r.enumerable && (r.get ? Kc(e, i, () => {
      const a = t._zod.def.shape[i];
      return s ? s(a, i) : a;
    }) : Jc(e, i, s ? s(r.value, i) : r.value));
  }
}
function cf(e, t) {
  for (const n of Reflect.ownKeys(t)) {
    const s = Object.getOwnPropertyDescriptor(t, n);
    s.enumerable && (s.get ? Kc(e, n, () => t[n]) : Jc(e, n, s.value));
  }
}
function ze(...e) {
  const t = {};
  for (const n of e) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(t, s);
  }
  return Object.defineProperties({}, t);
}
function hf(e) {
  return JSON.stringify(e);
}
function uf(e) {
  return e.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const Qc = "captureStackTrace" in Error ? Error.captureStackTrace : (...e) => {
};
function Do(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
const df = /* @__PURE__ */ Gr(() => {
  if (Fe.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const e = Function;
    return new e(""), !0;
  } catch {
    return !1;
  }
});
function rs(e) {
  if (Do(e) === !1)
    return !1;
  const t = e.constructor;
  if (t === void 0 || typeof t != "function")
    return !0;
  const n = t.prototype;
  return !(Do(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function th(e) {
  return rs(e) ? { ...e } : Array.isArray(e) ? [...e] : e instanceof Map ? new Map(e) : e instanceof Set ? new Set(e) : e;
}
const ff = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function as(e) {
  return e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function En(e, t, n) {
  const s = new e._zod.constr(t ?? e._zod.def);
  return (!t || n?.parent) && (s._zod.parent = e), s;
}
function ct(e) {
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
function eh(e) {
  return typeof e == "bigint" ? e.toString() + "n" : typeof e == "string" ? `"${e}"` : `${e}`;
}
function pf(e) {
  return Object.keys(e).filter((t) => e[t]._zod.optin !== void 0 && e[t]._zod.optout === "optional");
}
const nh = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, gf = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function mf(e, t) {
  const n = e._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const i = {};
  return Fn(i, e, pi(e, t)), En(e, ze(n, { shape: i, checks: [] }));
}
function pi(e, t) {
  const n = rn(e), s = [];
  for (const o of Reflect.ownKeys(t)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    t[o] && s.push(o);
  }
  return s;
}
function bf(e, t) {
  const n = e._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const i = new Set(pi(e, t)), r = {};
  return Fn(r, e, Reflect.ownKeys(rn(e)).filter((a) => !i.has(a))), En(e, ze(n, { shape: r, checks: [] }));
}
function vf(e, t) {
  if (!rs(t))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = e._zod.def.checks;
  if (n && n.length > 0) {
    const o = rn(e);
    for (const i of Reflect.ownKeys(t))
      if (Object.getOwnPropertyDescriptor(o, i) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return En(e, ze(e._zod.def, { shape: sh(e, t) }));
}
function sh(e, t) {
  const n = {};
  return Fn(n, e, Reflect.ownKeys(rn(e))), cf(n, t), n;
}
function yf(e, t) {
  if (!rs(t))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return En(e, ze(e._zod.def, { shape: sh(e, t) }));
}
function wf(e, t) {
  if (!t?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (e._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  Fn(n, e, Reflect.ownKeys(rn(e))), Fn(n, t, Reflect.ownKeys(rn(t)));
  const s = ze(e._zod.def, {
    shape: n,
    get catchall() {
      return t._zod.def.catchall;
    },
    checks: t._zod.def.checks ?? []
  });
  return En(e, s);
}
function Ea(e, t, n, s = "partial") {
  const i = t._zod.def.checks;
  if (i && i.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(pi(t, n)) : void 0, l = {};
  return Fn(l, t, Reflect.ownKeys(rn(t)), e && ((c, h) => a && !a.has(h) ? c : new e({ type: "optional", innerType: c }))), En(t, ze(t._zod.def, { shape: l, checks: [] }));
}
function xf(e, t, n) {
  const s = n ? new Set(pi(t, n)) : void 0, o = {};
  return Fn(o, t, Reflect.ownKeys(rn(t)), (i, r) => (
    // overwrite with non-optional
    s && !s.has(r) ? i : new e({ type: "nonoptional", innerType: i })
  )), En(t, ze(t._zod.def, { shape: o }));
}
function tn(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let n = t; n < e.issues.length; n++)
    if (e.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function kf(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let n = t; n < e.issues.length; n++)
    if (e.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function Jn(e, t) {
  return t.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(e), n;
  });
}
function vs(e) {
  return typeof e == "string" ? e : e?.message;
}
function Ta(e) {
  const t = [];
  for (const n of e ?? []) {
    const s = n._zod.def;
    if (!/_(length|size)$|_equals$/.test(s.check))
      break;
    const o = s.maximum ?? s.length ?? s.size;
    o >= 0 && t.push([o, n]);
  }
  return t;
}
function er(e, t, n) {
  var s;
  for (let o = t; o < e.length; o++)
    (s = e[o]).schema ?? (s.schema = n);
}
function $n(e, t, n) {
  var s;
  const o = e.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = e).schema ?? (s.schema = e.inst) : e.schema = e.inst);
  const i = e.schema !== e.inst ? e.schema?._zod.def?.error : void 0, r = e.message ? e.message : vs(e.inst?._zod.def?.error?.(e)) ?? vs(i?.(e)) ?? vs(t?.error?.(e)) ?? vs(n.customError?.(e)) ?? vs(n.localeError?.(e)) ?? "Invalid input", a = {};
  for (const l of Object.keys(e))
    l === "inst" || l === "schema" || l === "continue" || l === "input" || l === "__proto__" || (a[l] = e[l]);
  return a.path ?? (a.path = []), a.message = r, t?.reportInput && (a.input = e.input), a;
}
const $f = /[\uD800-\uDBFF]/;
function Br(e) {
  const t = e.length;
  if (!$f.test(e))
    return t;
  let n = t;
  for (let s = 0; s < t - 1; s++)
    (e.charCodeAt(s) & 64512) === 55296 && (e.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function Ur(e) {
  return Array.isArray(e) ? "array" : typeof e == "string" ? "string" : "unknown";
}
function Mf(e) {
  const t = typeof e;
  switch (t) {
    case "number":
      return Number.isNaN(e) ? "nan" : "number";
    case "object": {
      if (e === null)
        return "null";
      if (Array.isArray(e))
        return "array";
      const n = e;
      if (n && Object.getPrototypeOf(n) !== Object.prototype && "constructor" in n && n.constructor)
        return n.constructor.name;
    }
  }
  return t;
}
function Ls(...e) {
  const [t, n, s] = e;
  return typeof t == "string" ? {
    message: t,
    code: "custom",
    input: n,
    inst: s
  } : { ...t };
}
function Sf(e, t) {
  for (const n in t) {
    const s = Object.getOwnPropertyDescriptor(t, n);
    s.get ? Object.defineProperty(e, n, { ...s, enumerable: !1 }) : _f(e, n, s.value);
  }
}
function Mn(e, t, n, s = !0) {
  return Object.defineProperty(e, t, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function oh(e, t, n) {
  return Mn(e, t, n, !1);
}
function ih(e, t) {
  for (const n in e) {
    const s = e[n];
    Object.defineProperty(t, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return Mn(this, n, s(this));
      },
      set(o) {
        Mn(this, n, o);
      }
    });
  }
  return t;
}
function _f(e, t, n) {
  Object.defineProperty(e, t, {
    configurable: !0,
    get() {
      return this == null ? n : Mn(this, t, n.bind(this));
    },
    set(s) {
      Mn(this, t, s);
    }
  });
}
function Of(e, t) {
  const n = Object.getPrototypeOf(e);
  return t in n ? void 0 : n;
}
let _i, gn = !1;
const Ef = {
  configurable: !0,
  get() {
    gn = !0;
  }
};
function Tt(e, t, n) {
  const s = Object.getPrototypeOf(e._zod);
  if (t in s && _i !== e._zod) {
    _i = void 0;
    return;
  }
  _i = e._zod, Object.defineProperty(s, t, {
    configurable: !0,
    get() {
      Object.defineProperty(this, t, Ef);
      const o = gn;
      gn = !1;
      try {
        const i = n(this);
        return gn ? delete this[t] : Object.defineProperty(this, t, { configurable: !0, writable: !0, value: i }), gn = gn || o, i;
      } catch (i) {
        throw delete this[t], gn = gn || o, i;
      }
    },
    set(o) {
      Object.defineProperty(this, t, { configurable: !0, writable: !0, value: o });
    }
  });
}
function Tf(e, t, n, s) {
  const o = Of(e, t);
  o && Object.defineProperty(o, t, {
    configurable: !0,
    get() {
      const i = { configurable: !0, writable: !0, enumerable: s, value: void 0 };
      return Object.defineProperty(this, t, i), i.value = n(this), Object.defineProperty(this, t, i), i.value;
    },
    set(i) {
      Object.defineProperty(this, t, { configurable: !0, writable: !0, enumerable: s, value: i });
    }
  });
}
const zf = "~constantCatch";
function Rf(e) {
  const t = () => e;
  return t[zf] = !0, t;
}
var za;
const Oi = { value: void 0, enumerable: !1 };
let Ra = "captureStackTrace" in Error ? Error : null;
function Pf(e) {
  const t = Ra;
  if (t) {
    const n = t.stackTraceLimit;
    if (typeof n == "number") {
      try {
        t.stackTraceLimit = 0;
      } catch {
        return Ra = null, new e();
      }
      try {
        return new e();
      } finally {
        t.stackTraceLimit = n;
      }
    }
  }
  return new e();
}
function N(e, t, n, s) {
  const o = {};
  function i(d) {
    this.def = d, this.constr = u, this.traits = /* @__PURE__ */ new Set();
  }
  i.prototype = o;
  const r = n, a = r && /* @__PURE__ */ new WeakSet();
  function l(d, f) {
    if (d._zod) {
      if (d._zod.traits.has(e))
        return;
    } else {
      Oi.value = new i(f);
      try {
        Object.defineProperty(d, "_zod", Oi);
      } finally {
        Oi.value = void 0;
      }
    }
    if (d._zod.traits.add(e), t(d, f), a) {
      const g = Object.getPrototypeOf(d), m = d._zod.constr.prototype;
      let b = g;
      for (; b && b !== m; )
        b = Object.getPrototypeOf(b);
      const x = b ?? g;
      a.has(x) || (a.add(x), Sf(x, r));
    }
    const p = u.prototype;
    for (const g in p)
      Object.prototype.hasOwnProperty.call(p, g) && (g in d || (d[g] = p[g].bind(d)));
  }
  const c = s?.Parent ?? Object;
  class h extends c {
  }
  Object.defineProperty(h, "name", { value: e });
  function u(d) {
    const f = s?.Parent ? Pf(h) : this;
    l(f, d);
    const p = f._zod.deferred;
    if (p) {
      for (const m of p)
        m();
      f._zod.deferred = void 0;
    }
    const g = globalThis.__zod_globalConfig?.postProcessor;
    return g && g(f), f;
  }
  return Object.defineProperty(u, "init", { value: l }), Object.defineProperty(u, Symbol.hasInstance, {
    value: (d) => s?.Parent && d instanceof s.Parent ? !0 : d?._zod?.traits?.has(e)
  }), Object.defineProperty(u, "name", { value: e }), u;
}
class jn extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class rh extends Error {
  constructor(t) {
    super(`Encountered unidirectional transform during encode: ${t}`), this.name = "ZodEncodeError";
  }
}
(za = globalThis).__zod_globalConfig ?? (za.__zod_globalConfig = {});
const Fe = globalThis.__zod_globalConfig;
function Xe(e) {
  return e && Object.assign(Fe, e), Fe;
}
function Af() {
  const e = this._zod;
  return e.message ?? (e.message = JSON.stringify(e.def, tr, 2)), e.message;
}
function If(e) {
  this._zod.message = e;
}
const Cf = {
  get: Af,
  set: If,
  enumerable: !0,
  configurable: !0
}, Ei = { value: void 0, enumerable: !1 }, Pa = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), jf = (e, t) => {
  e.name = "$ZodError", Ei.value = t, Object.defineProperty(e, "issues", Ei), Ei.value = void 0, Object.defineProperty(e, "message", Cf);
  const n = Object.getPrototypeOf(e);
  Pa.has(n) || (Pa.add(n), Object.defineProperty(n, "toString", {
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
}, Lf = N("$ZodError", jf);
function Nf(e, t, n) {
  return Object.prototype.hasOwnProperty.call(e, t) || (t === "__proto__" ? Object.defineProperty(e, t, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : e[t] = n()), e[t];
}
function Zf(e, t = (n) => n.message) {
  const n = {}, s = [];
  for (const o of e.issues)
    o.path.length > 0 ? Nf(n, o.path[0], () => []).push(t(o)) : s.push(t(o));
  return { formErrors: s, fieldErrors: n };
}
function Df(e, t = (n) => n.message) {
  const n = { _errors: [] }, s = (o, i = []) => {
    for (const r of o.issues)
      if (r.code === "invalid_union" && r.errors.length)
        r.errors.map((a) => s({ issues: a }, [...i, ...r.path]));
      else if (r.code === "invalid_key")
        s({ issues: r.issues }, [...i, ...r.path]);
      else if (r.code === "invalid_element")
        s({ issues: r.issues }, [...i, ...r.path]);
      else {
        const a = [...i, ...r.path];
        if (a.length === 0)
          n._errors.push(t(r));
        else {
          let l = n, c = 0;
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
  return s(e), n;
}
function gi(e, t) {
  return { callee: t?.callee ?? e, Err: t?.Err };
}
const Vr = (e) => {
  const t = (n, s, o, i) => {
    const r = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, r);
    if (a instanceof Promise)
      throw new jn();
    if (a.issues.length) {
      const l = new (i?.Err ?? e)(a.issues.map((c) => $n(c, r, Xe())));
      throw Qc(l, i?.callee ?? t), l;
    }
    return a.value;
  };
  return t;
}, Yr = (e) => {
  const t = async (n, s, o, i) => {
    const r = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, r);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const l = new (i?.Err ?? e)(a.issues.map((c) => $n(c, r, Xe())));
      throw Qc(l, i?.callee ?? t), l;
    }
    return a.value;
  };
  return t;
}, Xr = (e) => (t, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, i = t._zod.run({ value: n, issues: [] }, o);
  if (i instanceof Promise)
    throw new jn();
  return i.issues.length ? ah(e, i.issues, o) : { success: !0, data: i.value };
};
function ah(e, t, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new e(t.map((o) => $n(o, n, Xe()))), t = void 0, n = void 0), s;
    },
    set error(o) {
      s = o, t = void 0, n = void 0;
    }
  };
}
const qr = (e) => async (t, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let i = t._zod.run({ value: n, issues: [] }, o);
  return i instanceof Promise && (i = await i), i.issues.length ? ah(e, i.issues, o) : { success: !0, data: i.value };
}, Ff = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), Wf = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Gf = ((e, t, n) => {
  const s = e._zod.bag.validator;
  if (s !== void 0) {
    if (s(t) !== Ff)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return Hf(e, t, n);
});
function Hf(e, t, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = e._zod.bag.fallbackRun;
  let i;
  if (o ? (s[Wf] = !0, i = o({ value: t, issues: [] }, s)) : i = e._zod.run({ value: t, issues: [] }, s), i instanceof Promise)
    throw new jn();
  return i.issues.length === 0;
}
const Bf = async (e, t, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = e._zod.run({ value: t, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, Uf = (e) => {
  const t = Vr(e), n = (s, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return t(s, o, a, gi(n, r));
  };
  return n;
}, Vf = (e) => {
  const t = Vr(e), n = (s, o, i, r) => t(s, o, i, gi(n, r));
  return n;
}, Yf = (e) => {
  const t = Yr(e), n = async (s, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return await t(s, o, a, gi(n, r));
  };
  return n;
}, Xf = (e) => {
  const t = Yr(e), n = async (s, o, i, r) => await t(s, o, i, gi(n, r));
  return n;
}, qf = (e) => (t, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Xr(e)(t, n, o);
}, Kf = (e) => (t, n, s) => Xr(e)(t, n, s), Jf = (e) => async (t, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return qr(e)(t, n, o);
}, Qf = (e) => async (t, n, s) => qr(e)(t, n, s), tp = /^[cC][0-9a-z]{6,}$/, ep = /^[0-9a-z]+$/, np = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, sp = /^[0-9a-vA-V]{20}$/, op = /^[A-Za-z0-9]{27}$/, ip = /^[a-zA-Z0-9_-]{21}$/;
function rp(e) {
  return new RegExp(`^[a-zA-Z0-9_-]{${e}}$`);
}
const ap = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, lp = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, Aa = (e) => e ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${e}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, cp = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, hp = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function up() {
  return new RegExp(hp, "u");
}
const dp = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, fp = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, pp = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, gp = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, mp = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, bp = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, vp = /^https?$/, yp = /^\+[1-9]\d{6,14}$/, lh = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function wp(e) {
  return new RegExp(`^${e}$`);
}
const xp = /* @__PURE__ */ wp(lh);
function nr(e) {
  const t = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof e.precision == "number" ? e.precision === -1 ? `${t}` : e.precision === 0 ? `${t}:[0-5]\\d` : `${t}:[0-5]\\d\\.\\d{${e.precision}}` : e.seconds ? `${t}:[0-5]\\d(?:\\.\\d+)?` : `${t}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function kp(e) {
  return new RegExp(`^${nr(e)}$`);
}
function $p(e) {
  const t = ["Z"];
  e.offset && t.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${nr({ precision: e.precision, seconds: !0 })}(?:${t.join("|")})`, s = e.local ? `${n}|${nr({ precision: e.precision })}` : n;
  return new RegExp(`^${lh}T(?:${s})$`);
}
const Mp = /^[\s\S]{0,}$/, Sp = /^-?\d+$/, Kr = /^-?\d+(?:\.\d+)?$/, _p = /^(?:true|false)$/i, Op = /^null$/i, Ep = /^[^A-Z]*$/, Tp = /^[^a-z]*$/, Ee = /* @__PURE__ */ N("$ZodCheck", (e, t) => {
  var n;
  e._zod ?? (e._zod = {}), e._zod.def = t, (n = e._zod).onattach ?? (n.onattach = []);
}), Jr = (e) => {
  const t = e.value;
  return !af(t) && t.length !== void 0;
}, Fo = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, ch = /* @__PURE__ */ N("$ZodCheckLessThan", (e, t) => {
  Ee.init(e, t);
  const n = Fo[typeof t.value];
  e._zod.check = (s) => {
    (t.inclusive ? s.value <= t.value : s.value < t.value) || s.issues.push({
      origin: Fo[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: s.value,
      inclusive: t.inclusive,
      inst: e,
      continue: !t.abort
    });
  };
}), hh = /* @__PURE__ */ N("$ZodCheckGreaterThan", (e, t) => {
  Ee.init(e, t);
  const n = Fo[typeof t.value];
  e._zod.check = (s) => {
    (t.inclusive ? s.value >= t.value : s.value > t.value) || s.issues.push({
      origin: Fo[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: s.value,
      inclusive: t.inclusive,
      inst: e,
      continue: !t.abort
    });
  };
}), zp = /* @__PURE__ */ N("$ZodCheckMultipleOf", (e, t) => {
  Ee.init(e, t), e._zod.check = (n) => {
    if (typeof n.value != typeof t.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      t.value !== BigInt(0) && n.value % t.value === BigInt(0)
    ) : lf(n.value, t.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: t.value,
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Rp = /* @__PURE__ */ N("$ZodCheckNumberFormat", (e, t) => {
  Ee.init(e, t), t.format = t.format || "float64";
  const n = t.format?.includes("int"), s = n ? "int" : "number", [o, i] = nh[t.format];
  e._zod.check = (r) => {
    const a = r.value;
    if (n) {
      if (!Number.isInteger(a)) {
        r.issues.push({
          expected: s,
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
          origin: s,
          inclusive: !0,
          continue: !t.abort
        }) : r.issues.push({
          input: a,
          code: "too_small",
          minimum: Number.MIN_SAFE_INTEGER,
          note: "Integers must be within the safe integer range.",
          inst: e,
          origin: s,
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
}), Pp = /* @__PURE__ */ N("$ZodCheckMaxLength", (e, t) => {
  var n;
  Ee.init(e, t), (n = e._zod.def).when ?? (n.when = Jr), e._zod.check = (s) => {
    const o = s.value, i = o.length;
    if ((typeof o == "string" && i > t.maximum ? Br(o) : i) <= t.maximum)
      return;
    const a = Ur(o);
    s.issues.push({
      origin: a,
      code: "too_big",
      maximum: t.maximum,
      inclusive: !0,
      input: o,
      inst: e,
      continue: !t.abort
    });
  };
}), Ap = /* @__PURE__ */ N("$ZodCheckMinLength", (e, t) => {
  var n;
  Ee.init(e, t), (n = e._zod.def).when ?? (n.when = Jr), e._zod.check = (s) => {
    const o = s.value, i = o.length;
    if ((typeof o == "string" && i >= t.minimum && i < t.minimum * 2 ? Br(o) : i) >= t.minimum)
      return;
    const a = Ur(o);
    s.issues.push({
      origin: a,
      code: "too_small",
      minimum: t.minimum,
      inclusive: !0,
      input: o,
      inst: e,
      continue: !t.abort
    });
  };
}), Ip = /* @__PURE__ */ N("$ZodCheckLengthEquals", (e, t) => {
  var n;
  Ee.init(e, t), (n = e._zod.def).when ?? (n.when = Jr), e._zod.check = (s) => {
    const o = s.value, i = o.length, r = typeof o == "string" && i >= t.length && i <= t.length * 2 ? Br(o) : i;
    if (r === t.length)
      return;
    const a = Ur(o), l = r > t.length;
    s.issues.push({
      origin: a,
      ...l ? { code: "too_big", maximum: t.length } : { code: "too_small", minimum: t.length },
      inclusive: !0,
      exact: !0,
      input: s.value,
      inst: e,
      continue: !t.abort
    });
  };
}), mi = /* @__PURE__ */ N("$ZodCheckStringFormat", (e, t) => {
  var n, s;
  Ee.init(e, t), t.pattern ? (n = e._zod).check ?? (n.check = (o) => {
    t.pattern.lastIndex = 0, !t.pattern.test(o.value) && o.issues.push({
      origin: "string",
      code: "invalid_format",
      format: t.format,
      input: o.value,
      ...t.pattern ? { pattern: t.pattern.toString() } : {},
      inst: e,
      continue: !t.abort
    });
  }) : (s = e._zod).check ?? (s.check = () => {
  });
}), Cp = /* @__PURE__ */ N("$ZodCheckRegex", (e, t) => {
  mi.init(e, t), e._zod.check = (n) => {
    t.pattern.lastIndex = 0, !t.pattern.test(n.value) && n.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: n.value,
      pattern: t.pattern.toString(),
      inst: e,
      continue: !t.abort
    });
  };
}), jp = /* @__PURE__ */ N("$ZodCheckLowerCase", (e, t) => {
  t.pattern ?? (t.pattern = Ep), mi.init(e, t);
}), Lp = /* @__PURE__ */ N("$ZodCheckUpperCase", (e, t) => {
  t.pattern ?? (t.pattern = Tp), mi.init(e, t);
}), Np = /* @__PURE__ */ N("$ZodCheckIncludes", (e, t) => {
  Ee.init(e, t);
  const n = as(t.includes), s = new RegExp(typeof t.position == "number" ? `^.{${t.position},}${n}` : n);
  t.pattern = s, e._zod.check = (o) => {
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
}), Zp = /* @__PURE__ */ N("$ZodCheckStartsWith", (e, t) => {
  Ee.init(e, t);
  const n = new RegExp(`^${as(t.prefix)}.*`);
  t.pattern ?? (t.pattern = n), e._zod.check = (s) => {
    s.value.startsWith(t.prefix) || s.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: t.prefix,
      input: s.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Dp = /* @__PURE__ */ N("$ZodCheckEndsWith", (e, t) => {
  Ee.init(e, t);
  const n = new RegExp(`.*${as(t.suffix)}$`);
  t.pattern ?? (t.pattern = n), e._zod.check = (s) => {
    s.value.endsWith(t.suffix) || s.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: t.suffix,
      input: s.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Fp = /* @__PURE__ */ N("$ZodCheckOverwrite", (e, t) => {
  Ee.init(e, t), e._zod.check = (n) => {
    n.value = t.tx(n.value);
  };
});
class Wp {
  constructor(t = [], n = {}) {
    this.content = [], this.indent = 0, this.args = t, this.closed = n;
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
    const s = t.split(`
`).filter((r) => r), o = Math.min(...s.map((r) => r.length - r.trimStart().length)), i = s.map((r) => r.slice(o)).map((r) => " ".repeat(this.indent * 2) + r);
    for (const r of i)
      this.content.push(r);
  }
  compile() {
    const t = Function, n = this?.content ?? [""];
    return new t(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {
${n.join(`
`)}
};`)(...Object.values(this.closed));
  }
}
const Gp = {
  major: 4,
  minor: 6,
  patch: 7
}, Nt = /* @__PURE__ */ N("$ZodType", (e, t) => {
  var n;
  e ?? (e = {}), e._zod.def = t, e._zod.bag = e._zod.bag || {}, e._zod.version = Gp;
  const s = e._zod.def.checks, o = e._zod.traits.has("$ZodCheck") ? [e, ...s ?? []] : s?.length ? [...s] : [];
  for (const i of o)
    for (const r of i._zod.onattach)
      r(e);
  if (o.length === 0)
    (n = e._zod).deferred ?? (n.deferred = []), e._zod.deferred?.push(() => {
      e._zod.run = e._zod.parse;
    });
  else {
    const i = (a, l, c) => {
      if (a.memo)
        return a;
      let h = tn(a), u;
      for (const d of l) {
        if (d._zod.def.when) {
          if (kf(a) || !d._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && c?.async === !1)
          throw new jn();
        if (u || p instanceof Promise)
          u = (u ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (er(a.issues, f, e), h || (h = tn(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          er(a.issues, f, e), h || (h = tn(a, f));
        }
      }
      return u ? u.then(() => a) : a;
    }, r = (a, l, c) => {
      if (tn(a))
        return a.aborted = !0, a;
      const h = i(l, o, c);
      if (h instanceof Promise) {
        if (c.async === !1)
          throw new jn();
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
          throw new jn();
        return c.then((h) => i(h, o, l));
      }
      return i(c, o, l);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return oh(this, "~standard", dh(this));
  },
  set "~standard"(e) {
    Mn(this, "~standard", e);
  }
}), uh = (e, t) => e.issues.length ? { issues: e.issues.map((n) => $n(n, t, Xe())) } : { value: e.value };
async function Hp(e, t) {
  const n = { async: !0 };
  return uh(await e._zod.run({ value: t, issues: [] }, n), n);
}
function dh(e) {
  return {
    validate: (t) => {
      const n = { async: !1 };
      try {
        const s = e._zod.run({ value: t, issues: [] }, n);
        if (!(s instanceof Promise))
          return uh(s, n);
      } catch {
      }
      return Hp(e, t);
    },
    vendor: "zod",
    version: 1
  };
}
const Qr = /* @__PURE__ */ N("$ZodString", (e, t) => {
  Nt.init(e, t), e._zod.pattern = t.pattern ?? Mp, e._zod.parse = (n, s) => {
    if (t.coerce)
      try {
        n.value = String(n.value);
      } catch {
      }
    return typeof n.value == "string" || n.issues.push({
      expected: "string",
      code: "invalid_type",
      input: n.value,
      inst: e
    }), n;
  };
}), Zt = /* @__PURE__ */ N("$ZodStringFormat", (e, t) => {
  mi.init(e, t), Qr.init(e, t);
}), Bp = /* @__PURE__ */ N("$ZodGUID", (e, t) => {
  t.pattern ?? (t.pattern = lp), Zt.init(e, t);
}), Up = /* @__PURE__ */ N("$ZodUUID", (e, t) => {
  if (t.version) {
    const s = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    }[t.version];
    if (s === void 0)
      throw new Error(`Invalid UUID version: "${t.version}"`);
    t.pattern ?? (t.pattern = Aa(s));
  } else
    t.pattern ?? (t.pattern = Aa());
  Zt.init(e, t);
}), Vp = /* @__PURE__ */ N("$ZodEmail", (e, t) => {
  t.pattern ?? (t.pattern = cp), Zt.init(e, t);
}), fh = 1, Wo = 2;
function ph(e) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(e) : (new URL(e), !0);
  } catch {
    return !1;
  }
}
function Yp(e, t) {
  return !("normalize" in t) && !("hostname" in t) && !("protocol" in t) ? ph(e) || Wo : Xp(e, t);
}
function Xp(e, t) {
  if (!t.normalize && t.protocol?.source === vp.source && !/^https?:\/\//i.test(e))
    return fh;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(e) ?? Wo;
    }
    return new URL(e);
  } catch {
    return Wo;
  }
}
const qp = /[\t\n\r]/g;
function Ia(e) {
  return e.replace(qp, "");
}
function Kp(e, t) {
  return t.lastIndex = 0, t.test(e.hostname);
}
function Jp(e, t) {
  return t.lastIndex = 0, t.test(e.protocol.endsWith(":") ? e.protocol.slice(0, -1) : e.protocol);
}
const Qp = /* @__PURE__ */ N("$ZodURL", (e, t) => {
  Zt.init(e, t), e._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = Yp(s, t);
      if (o === fh) {
        n.issues.push({
          code: "invalid_format",
          format: "url",
          note: "Invalid URL format",
          input: n.value,
          inst: e,
          continue: !t.abort
        });
        return;
      }
      if (o === Wo) {
        n.issues.push({
          code: "invalid_format",
          format: "url",
          input: n.value,
          inst: e,
          continue: !t.abort
        });
        return;
      }
      if (o === !0) {
        n.value = Ia(s);
        return;
      }
      t.hostname && !Kp(o, t.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: t.hostname.source,
        input: n.value,
        inst: e,
        continue: !t.abort
      }), t.protocol && !Jp(o, t.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: t.protocol.source,
        input: n.value,
        inst: e,
        continue: !t.abort
      }), n.value = t.normalize ? o.href : Ia(s);
      return;
    } catch {
      n.issues.push({
        code: "invalid_format",
        format: "url",
        input: n.value,
        inst: e,
        continue: !t.abort
      });
    }
  };
}), tg = /* @__PURE__ */ N("$ZodEmoji", (e, t) => {
  t.pattern ?? (t.pattern = up()), Zt.init(e, t);
}), eg = /* @__PURE__ */ N("$ZodNanoID", (e, t) => {
  if (t.length !== void 0 && (!Number.isInteger(t.length) || t.length < 1))
    throw new Error(`Invalid nanoid length: ${t.length}`);
  t.pattern ?? (t.pattern = t.length === void 0 ? ip : rp(t.length)), Zt.init(e, t);
}), ng = /* @__PURE__ */ N("$ZodCUID", (e, t) => {
  t.pattern ?? (t.pattern = tp), Zt.init(e, t);
}), sg = /* @__PURE__ */ N("$ZodCUID2", (e, t) => {
  t.pattern ?? (t.pattern = ep), Zt.init(e, t);
}), og = /* @__PURE__ */ N("$ZodULID", (e, t) => {
  t.pattern ?? (t.pattern = np), Zt.init(e, t);
}), ig = /* @__PURE__ */ N("$ZodXID", (e, t) => {
  t.pattern ?? (t.pattern = sp), Zt.init(e, t);
}), rg = /* @__PURE__ */ N("$ZodKSUID", (e, t) => {
  t.pattern ?? (t.pattern = op), Zt.init(e, t);
}), ag = /* @__PURE__ */ N("$ZodISODateTime", (e, t) => {
  t.pattern ?? (t.pattern = $p(t)), Zt.init(e, t);
}), lg = /* @__PURE__ */ N("$ZodISODate", (e, t) => {
  t.pattern ?? (t.pattern = xp), Zt.init(e, t);
}), cg = /* @__PURE__ */ N("$ZodISOTime", (e, t) => {
  t.pattern ?? (t.pattern = kp(t)), Zt.init(e, t);
}), hg = /* @__PURE__ */ N("$ZodISODuration", (e, t) => {
  t.pattern ?? (t.pattern = ap), Zt.init(e, t);
}), ug = /* @__PURE__ */ N("$ZodIPv4", (e, t) => {
  t.pattern ?? (t.pattern = dp), Zt.init(e, t);
}), dg = /^[0-9a-fA-F:.]+$/;
function gh(e) {
  return dg.test(e) ? ph(`http://[${e}]`) : !1;
}
const fg = /* @__PURE__ */ N("$ZodIPv6", (e, t) => {
  t.pattern ?? (t.pattern = fp), Zt.init(e, t), e._zod.check = (n) => {
    gh(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), pg = /* @__PURE__ */ N("$ZodCIDRv4", (e, t) => {
  t.pattern ?? (t.pattern = pp), Zt.init(e, t);
});
function gg(e) {
  const t = e.split("/");
  if (t.length !== 2)
    return !1;
  const [n, s] = t;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : gh(n);
}
const mg = /* @__PURE__ */ N("$ZodCIDRv6", (e, t) => {
  t.pattern ?? (t.pattern = gp), Zt.init(e, t), e._zod.check = (n) => {
    gg(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
});
function mh(e) {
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
const bh = /^[0-9a-zA-Z+/]*={0,2}$/, bg = /* @__PURE__ */ N("$ZodBase64", (e, t) => {
  t.pattern ?? (t.pattern = bh), Zt.init(e, t), e._zod.check = (n) => {
    mh(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), ta = /^[A-Za-z0-9_-]*$/;
function vg(e) {
  if (!ta.test(e))
    return !1;
  const t = e.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = t.padEnd(Math.ceil(t.length / 4) * 4, "=");
  return mh(n);
}
const yg = /* @__PURE__ */ N("$ZodBase64URL", (e, t) => {
  t.pattern ?? (t.pattern = ta), Zt.init(e, t), e._zod.check = (n) => {
    vg(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), wg = /* @__PURE__ */ N("$ZodE164", (e, t) => {
  t.pattern ?? (t.pattern = yp), Zt.init(e, t);
});
function xg(e, t = null) {
  try {
    const n = e.split(".");
    if (n.length !== 3)
      return !1;
    const [s] = n;
    if (!s)
      return !1;
    const o = JSON.parse(atob(s));
    return !("typ" in o && o?.typ !== "JWT" || !o.alg || t && (!("alg" in o) || o.alg !== t));
  } catch {
    return !1;
  }
}
const kg = /* @__PURE__ */ N("$ZodJWT", (e, t) => {
  Zt.init(e, t), e._zod.check = (n) => {
    xg(n.value, t.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), vh = /* @__PURE__ */ N("$ZodNumber", (e, t) => {
  Nt.init(e, t), e._zod.pattern = Kr, e._zod.parse = (n, s) => {
    if (t.coerce)
      try {
        n.value = Number(n.value);
      } catch {
      }
    const o = n.value;
    if (typeof o == "number" && !Number.isNaN(o) && Number.isFinite(o))
      return n;
    const i = typeof o == "number" ? Number.isNaN(o) ? "NaN" : Number.isFinite(o) ? void 0 : String(o) : void 0;
    return n.issues.push({
      expected: "number",
      code: "invalid_type",
      input: o,
      inst: e,
      ...i ? { received: i } : {}
    }), n;
  };
}), $g = /* @__PURE__ */ N("$ZodNumberFormat", (e, t) => {
  Rp.init(e, t), vh.init(e, t);
}), Mg = /* @__PURE__ */ N("$ZodBoolean", (e, t) => {
  Nt.init(e, t), e._zod.pattern = _p, e._zod.parse = (n, s) => {
    if (t.coerce)
      try {
        n.value = !!n.value;
      } catch {
      }
    const o = n.value;
    return typeof o == "boolean" || n.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input: o,
      inst: e
    }), n;
  };
}), Sg = /* @__PURE__ */ N("$ZodNull", (e, t) => {
  Nt.init(e, t), e._zod.pattern = Op, e._zod.values = /* @__PURE__ */ new Set([null]), e._zod.parse = (n, s) => {
    const o = n.value;
    return o === null || n.issues.push({
      expected: "null",
      code: "invalid_type",
      input: o,
      inst: e
    }), n;
  };
}), _g = /* @__PURE__ */ N("$ZodUnknown", (e, t) => {
  Nt.init(e, t), e._zod.parse = (n) => n;
}), Og = /* @__PURE__ */ N("$ZodNever", (e, t) => {
  Nt.init(e, t), e._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: e
  }), n);
});
function Eg(e, t) {
  const n = Ta(e._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((i) => i[0])), o = e._zod.parse;
  e._zod.parse = (i, r) => {
    const a = t(i.value);
    if (a > s && !r?.skipChecks && r?.direction !== "backward") {
      for (const [l, c] of Ta(e._zod.def.checks))
        if (a > l && c._zod.def.when(i)) {
          const h = i.issues.length;
          return c._zod.check(i), i.issues[h].continue = !1, er(i.issues, h, e), i;
        }
    }
    return o(i, r);
  };
}
const Tg = (e) => Array.isArray(e) ? e.length : -1;
function Ca(e, t, n) {
  e.issues.length && t.issues.push(...Jn(n, e.issues)), t.value[n] = e.value;
}
const zg = /* @__PURE__ */ N("$ZodArray", (e, t) => {
  Nt.init(e, t);
  const n = Fe.memoizer;
  n?.attach(e), e._zod.parse = (s, o) => {
    const i = s.value;
    if (!Array.isArray(i))
      return s.issues.push({
        expected: "array",
        code: "invalid_type",
        input: i,
        inst: e
      }), s;
    s.value = n ? n.alloc(e, s, Array(i.length), o) : Array(i.length);
    const r = [], a = o?.abortEarly;
    for (let l = 0; l < i.length; l++) {
      const c = i[l], h = t.element._zod.run({
        value: c,
        issues: []
      }, o);
      if (h instanceof Promise)
        r.push(h.then((u) => Ca(u, s, l)));
      else if (Ca(h, s, l), a && h.issues.length !== 0 && tn(h))
        break;
    }
    return r.length ? Promise.all(r).then(() => s) : s;
  }, Eg(e, Tg);
});
function Go(e, t, n, s, o, i) {
  const r = n in s, a = i === "optional";
  if (!(!r && a && o === "optional")) {
    if (e.issues.length) {
      if (o !== void 0 && a && !r)
        return;
      t.issues.push(...Jn(n, e.issues));
    }
    if (!r && o === void 0) {
      e.issues.length || t.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: void 0,
        path: [n]
      });
      return;
    }
    e.value === void 0 ? (r || o === "defaulted" && !a) && (t.value[n] = void 0) : t.value[n] = e.value;
  }
}
const Rg = [];
function yh(e) {
  const t = Object.keys(e.shape), n = Object.getOwnPropertySymbols(e.shape), s = n.length ? n : Rg, o = s.length ? [...t, ...s] : t;
  for (const r of o)
    if (!e.shape?.[r]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(r)}": expected a Zod schema`);
  const i = pf(e.shape);
  return {
    ...e,
    allKeys: o,
    symbolKeys: s,
    // string-only: handleCatchall matches it against `for...in`, which never yields a symbol
    keySet: new Set(t),
    numKeys: t.length,
    optionalKeys: new Set(i)
  };
}
function wh(e, t, n, s, o, i, r) {
  const a = [], l = o.keySet, c = o.catchall._zod, h = c.def.type, u = c.optin, d = c.optout;
  let f = 0;
  for (const p in t) {
    if (r && n.issues.length !== f) {
      if (tn(n, f))
        break;
      f = n.issues.length;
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
    const g = c.run({ value: t[p], issues: [] }, s);
    g instanceof Promise ? e.push(g.then((m) => Go(m, n, p, t, u, d))) : Go(g, n, p, t, u, d);
  }
  return a.length && n.issues.push({
    code: "unrecognized_keys",
    keys: a,
    input: t,
    inst: i,
    // Describes the shape of the input, not the validity of the parsed value, so it never aborts. The parse still fails; the schema's own checks just get to run first, and an enclosing intersection can reconcile the key against a sibling operand.
    continue: !0
  }), e.length ? Promise.all(e).then(() => n) : n;
}
const Pg = /* @__PURE__ */ N("$ZodObject", (e, t) => {
  Nt.init(e, t);
  const n = Object.getOwnPropertyDescriptor(t, "shape"), s = n?.get ? n.get.raw : t.shape ?? {};
  if (s) {
    const c = () => {
      const h = { ...s };
      return Object.defineProperty(t, "shape", { value: h }), c.raw = h, h;
    };
    c.raw = s, Object.defineProperty(t, "shape", { get: c });
  }
  const o = Gr(() => yh(t));
  Tt(e, "propValues", (c) => {
    const h = c.def.shape, u = {};
    for (const d in h) {
      const f = h[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(u, d) || On(u, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          u[d].add(p);
        f.optin !== void 0 && u[d].add(void 0);
      }
    }
    return u;
  });
  const i = Do, r = t.catchall;
  let a;
  const l = Fe.memoizer;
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
    for (const m of a.allKeys) {
      if (p && c.issues.length !== g) {
        if (tn(c, g))
          break;
        g = c.issues.length;
      }
      if (m === "__proto__")
        continue;
      const b = f[m], x = b._zod.optin, w = b._zod.optout, v = b._zod.run({ value: u[m], issues: [] }, h);
      v instanceof Promise ? d.push(v.then((y) => Go(y, c, m, u, x, w))) : Go(v, c, m, u, x, w);
    }
    return r ? wh(d, u, c, h, o.value, e, p === !0) : d.length ? Promise.all(d).then(() => c) : c;
  };
}), Ag = /* @__PURE__ */ N("$ZodObjectJIT", (e, t) => {
  Pg.init(e, t);
  const n = e._zod.parse, s = Gr(() => yh(t)), o = Fe.memoizer, i = (f) => {
    const p = s.value, g = p.symbolKeys, m = new Wp(["payload", "ctx"], { shape: f, inst: e, memo: o, syms: g }), b = (y) => `shape[${y}]._zod.run({ value: input[${y}], issues: [] }, ctx)`, x = (y, M) => `
          let ${y}_ab = false;
          for (let i = 0; i < ${y}.issues.length; i++) {
            const iss = ${y}.issues[i];
            iss.path = iss.path ? [${M}, ...iss.path] : [${M}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${y}_ab = true;
          }
          if (${y}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    m.write("const input = payload.value;");
    const w = /* @__PURE__ */ Object.create(null);
    let v = 0;
    for (const y of p.allKeys)
      w[y] = `key_${v++}`;
    m.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const y of p.allKeys) {
      if (y === "__proto__")
        continue;
      const M = w[y], E = typeof y == "symbol" ? `syms[${g.indexOf(y)}]` : hf(y), _ = `${E} in input`, R = f[y], O = R?._zod?.optin, P = O !== void 0, I = R?._zod?.optout === "optional";
      if (m.write(`const ${M} = ${b(E)};`), P && I) {
        const D = O === "optional" ? `${M}_present` : `${M}.value !== undefined || ${M}_present`;
        m.write(`
        const ${M}_present = ${_};
        if (!${M}.issues.length || ${M}_present) {
          if (${M}.issues.length) {${x(M, E)}
          }

          if (${D}) {
            newResult[${E}] = ${M}.value;
          }
        }

      `);
      } else P ? (m.write(`
        if (${M}.issues.length) {${x(M, E)}
        }
      `), O === "defaulted" ? m.write(`newResult[${E}] = ${M}.value;`) : m.write(`
        if (${M}.value !== undefined || ${_}) {
          newResult[${E}] = ${M}.value;
        }
      `)) : m.write(`
        const ${M}_present = ${_};
        if (${M}.issues.length) {${x(M, E)}
        }
        if (!${M}_present && !${M}.issues.length) {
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

        if (${M}_present) {
          newResult[${E}] = ${M}.value;
        }

      `);
    }
    return m.write("payload.value = newResult;"), m.write("return payload;"), m.compile();
  };
  let r;
  const a = Do, l = !Fe.jitless, h = l && df.value, u = t.catchall;
  let d;
  e._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const g = f.value;
    return a(g) ? l && h && p?.async === !1 && p.jitless !== !0 ? (r || (r = i(t.shape)), f = r(f, p), u ? wh([], g, f, p, d, e, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: g,
      inst: e
    }), f);
  };
});
function ja(e, t, n, s) {
  for (const i of e)
    if (i.issues.length === 0)
      return t.value = i.value, t;
  const o = e.filter((i) => !tn(i));
  return o.length === 1 ? (t.value = o[0].value, o[0]) : (t.issues.push({
    code: "invalid_union",
    input: t.value,
    inst: n,
    errors: e.map((i) => i.issues.map((r) => $n(r, s, Xe())))
  }), t);
}
const Ig = /* @__PURE__ */ N("$ZodUnion", (e, t) => {
  Nt.init(e, t), Tt(e, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), Tt(e, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), Tt(e, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), Tt(e, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((i) => i._zod.pattern);
      return new RegExp(`^(${o.map((i) => Hr(i.source)).join("|")})$`);
    }
  });
  const n = t.options.length === 1 ? t.options[0]._zod.run : null;
  e._zod.parse = (s, o) => {
    if (n)
      return n(s, o);
    let i = !1;
    const r = [];
    for (const a of t.options) {
      const l = a._zod.run({
        value: s.value,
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
    return i ? Promise.all(r).then((a) => ja(a, s, e, o)) : ja(r, s, e, o);
  };
}), Cg = /* @__PURE__ */ N("$ZodIntersection", (e, t) => {
  Nt.init(e, t), e._zod.parse = (n, s) => {
    const o = n.value, i = t.left._zod.run({ value: o, issues: [] }, s), r = t.right._zod.run({ value: o, issues: [] }, s);
    return i instanceof Promise || r instanceof Promise ? Promise.all([i, r]).then(([l, c]) => La(n, l, c)) : La(n, i, r);
  };
});
function sr(e, t) {
  if (e === t)
    return { valid: !0, data: e };
  if (e instanceof Date && t instanceof Date && +e == +t)
    return { valid: !0, data: e };
  if (rs(e) && rs(t)) {
    const n = Object.keys(t), s = Object.keys(e).filter((i) => n.indexOf(i) !== -1), o = { ...e, ...t };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const i of s) {
      if (i === "__proto__")
        continue;
      const r = sr(e[i], t[i]);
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
    const n = [];
    for (let s = 0; s < e.length; s++) {
      const o = e[s], i = t[s], r = sr(o, i);
      if (!r.valid)
        return {
          valid: !1,
          mergeErrorPath: [s, ...r.mergeErrorPath]
        };
      n.push(r.data);
    }
    return { valid: !0, data: n };
  }
  return { valid: !1, mergeErrorPath: [] };
}
function La(e, t, n) {
  const s = /* @__PURE__ */ new Map();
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
      s.has(d) || s.set(d, {}), s.get(d)[h] = !0;
    return !0;
  };
  for (const c of t.issues)
    r(c, "l") || e.issues.push(c);
  for (const c of n.issues)
    r(c, "r") || e.issues.push(c);
  const a = [...s].filter(([, c]) => c.l && c.r).map(([c]) => c);
  if (a.length) {
    const c = o ? a.filter((h) => o.keys.includes(h)) : [];
    c.length && e.issues.push({ ...o, keys: c });
    for (const h of a)
      !c.includes(h) && i.has(h) && e.issues.push(i.get(h));
  }
  const l = sr(t.value, n.value);
  if (!l.valid) {
    if (tn(e))
      return e;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(l.mergeErrorPath)}`);
  }
  return e.value = l.data, e;
}
const jg = /* @__PURE__ */ N("$ZodRecord", (e, t) => {
  Nt.init(e, t);
  const n = Fe.memoizer;
  n?.attach(e), e._zod.parse = (s, o) => {
    const i = s.value;
    if (!rs(i))
      return s.issues.push({
        expected: "record",
        code: "invalid_type",
        input: i,
        inst: e
      }), s;
    const r = [], a = t.keyType._zod.values;
    if (a && !t.partial) {
      s.value = n ? n.alloc(e, s, {}, o) : {};
      const l = /* @__PURE__ */ new Set();
      for (const h of a)
        if (typeof h == "string" || typeof h == "number" || typeof h == "symbol") {
          if (l.add(typeof h == "number" ? h.toString() : h), h === "__proto__")
            continue;
          const u = t.keyType._zod.run({ value: h, issues: [] }, o);
          if (u instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          if (u.issues.length) {
            s.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: u.issues.map((p) => $n(p, o, Xe())),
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
            p.issues.length && s.issues.push(...Jn(h, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(...Jn(h, f.issues)), s.value[d] = f.value);
        }
      let c;
      for (const h in i)
        if (!l.has(h))
          if (t.mode === "loose") {
            if (h === "__proto__")
              continue;
            s.value[h] = i[h];
          } else
            c = c ?? [], c.push(h);
      c && c.length > 0 && s.issues.push({
        code: "unrecognized_keys",
        input: i,
        inst: e,
        keys: c,
        continue: !0
      });
    } else {
      s.value = n ? n.alloc(e, s, {}, o) : {};
      let l;
      for (const c of Reflect.ownKeys(i)) {
        if (c === "__proto__" || !Object.prototype.propertyIsEnumerable.call(i, c))
          continue;
        let h = t.keyType._zod.run({ value: c, issues: [] }, o);
        if (h instanceof Promise)
          throw new Error("Async schemas not supported in object keys currently");
        if (typeof c == "string" && Kr.test(c) && h.issues.length) {
          const p = t.keyType._zod.run({ value: Number(c), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          t.mode === "loose" ? s.value[c] = i[c] : a ? (l = l ?? [], l.push(c)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => $n(p, o, Xe())),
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
          p.issues.length && s.issues.push(...Jn(c, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(...Jn(c, f.issues)), s.value[d] = f.value);
      }
      l && l.length > 0 && s.issues.push({
        code: "unrecognized_keys",
        input: i,
        inst: e,
        keys: l,
        continue: !0
      });
    }
    return r.length ? Promise.all(r).then(() => s) : s;
  };
}), Lg = /* @__PURE__ */ N("$ZodEnum", (e, t) => {
  Nt.init(e, t);
  const n = Qi(t.entries), s = new Set(n);
  e._zod.values = s, Tt(e, "pattern", (o) => {
    const i = Qi(o.def.entries).filter((r) => ff.has(typeof r));
    return new RegExp(i.length ? `^(${i.map((r) => as(r.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (o, i) => {
    const r = o.value;
    return s.has(r) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: r,
      inst: e
    }), o;
  };
}), Ng = /* @__PURE__ */ N("$ZodLiteral", (e, t) => {
  Nt.init(e, t);
  const n = new Set(t.values);
  e._zod.values = n, Tt(e, "pattern", (s) => {
    const o = s.def.values;
    return new RegExp(o.length ? `^(${o.map((i) => typeof i == "string" ? as(i) : i ? as(i.toString()) : String(i)).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (s, o) => {
    const i = s.value;
    return n.has(i) || s.issues.push({
      code: "invalid_value",
      values: t.values,
      input: i,
      inst: e
    }), s;
  };
}), Zg = /* @__PURE__ */ N("$ZodTransform", (e, t) => {
  Nt.init(e, t), e._zod.optin = "optional", Fe.memoizer?.guard(e), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new rh(e.constructor.name);
    const o = t.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((r) => (n.value = r, n));
    if (o instanceof Promise)
      throw new jn();
    return n.value = o, n;
  };
});
function Na(e, t) {
  return e.value = t.issues.length ? void 0 : t.value, e;
}
const xh = /* @__PURE__ */ N("$ZodOptional", (e, t) => {
  Nt.init(e, t), Tt(e, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), e._zod.optout = "optional", Tt(e, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), Tt(e, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Hr(s.source)})?$`) : void 0;
  }), e._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (t.innerType._zod.optin !== "defaulted")
        return n;
      const o = t.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((i) => Na(n, i)) : Na(n, o);
    }
    return t.innerType._zod.run(n, s);
  };
}), Dg = /* @__PURE__ */ N("$ZodExactOptional", (e, t) => {
  xh.init(e, t), Tt(e, "values", (n) => n.def.innerType._zod.values), Tt(e, "pattern", (n) => n.def.innerType._zod.pattern), e._zod.parse = (n, s) => t.innerType._zod.run(n, s);
}), Fg = /* @__PURE__ */ N("$ZodNullable", (e, t) => {
  Nt.init(e, t), Tt(e, "optin", (n) => n.def.innerType._zod.optin), Tt(e, "optout", (n) => n.def.innerType._zod.optout), Tt(e, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Hr(s.source)}|null)$`) : void 0;
  }), Tt(e, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), e._zod.parse = (n, s) => n.value === null ? n : t.innerType._zod.run(n, s);
}), Wg = /* @__PURE__ */ N("$ZodDefault", (e, t) => {
  Nt.init(e, t), e._zod.optin = "defaulted", Tt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = t.defaultValue, n;
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => Za(i, t)) : Za(o, t);
  };
});
function Za(e, t) {
  return e.value === void 0 && (e.value = t.defaultValue), e;
}
const Gg = /* @__PURE__ */ N("$ZodPrefault", (e, t) => {
  Nt.init(e, t), e._zod.optin = "defaulted", Tt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = t.defaultValue), t.innerType._zod.run(n, s));
}), Hg = /* @__PURE__ */ N("$ZodNonOptional", (e, t) => {
  Nt.init(e, t), Tt(e, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), e._zod.parse = (n, s) => {
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => Da(i, e)) : Da(o, e);
  };
});
function Da(e, t) {
  return !e.issues.length && e.value === void 0 && e.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: e.value,
    inst: t
  }), e;
}
function Fa(e, t, n, s) {
  return t.issues.length ? (e.value = n.catchValue({
    ...t,
    value: e.value,
    error: {
      issues: t.issues.map((o) => $n(o, s, Xe()))
    },
    input: e.value
  }), e) : (e.value = t.value, t.memo && (e.memo = !0), e);
}
const Bg = /* @__PURE__ */ N("$ZodCatch", (e, t) => {
  Nt.init(e, t), Tt(e, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), Tt(e, "optout", (n) => n.def.innerType._zod.optout), Tt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    const o = t.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((i) => Fa(n, i, t, s)) : Fa(n, o, t, s);
  };
}), Ug = /* @__PURE__ */ N("$ZodPipe", (e, t) => {
  Nt.init(e, t), Tt(e, "values", (n) => n.def.in._zod.values), Tt(e, "optin", (n) => n.def.in._zod.optin), Tt(e, "optout", (n) => n.def.out._zod.optout), Tt(e, "propValues", (n) => n.def.in._zod.propValues), e._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const i = t.out._zod.run(n, s);
      return i instanceof Promise ? i.then((r) => ao(r, t.in, s)) : ao(i, t.in, s);
    }
    const o = t.in._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => ao(i, t.out, s)) : ao(o, t.out, s);
  };
});
function ao(e, t, n) {
  return e.issues.some((s) => s.code !== "unrecognized_keys") ? (e.aborted = !0, e) : t._zod.run({ value: e.value, issues: e.issues }, n);
}
const Vg = /* @__PURE__ */ N("$ZodReadonly", (e, t) => {
  Nt.init(e, t), Tt(e, "propValues", (n) => n.def.innerType._zod.propValues), Tt(e, "values", (n) => n.def.innerType._zod.values), Tt(e, "optin", (n) => n.def.innerType?._zod?.optin), Tt(e, "optout", (n) => n.def.innerType?._zod?.optout), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then(Wa) : Wa(o);
  };
});
function Wa(e) {
  return e.memo || (e.value = Object.freeze(e.value)), e;
}
const Yg = /* @__PURE__ */ N("$ZodCustom", (e, t) => {
  Ee.init(e, t), Nt.init(e, t), e._zod.parse = (n, s) => n, e._zod.check = (n) => {
    const s = n.value, o = t.fn(s);
    if (o instanceof Promise)
      return o.then((i) => Ga(i, n, s, e));
    Ga(o, n, s, e);
  };
});
function Ga(e, t, n, s) {
  if (!e) {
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
    s._zod.def.params && (o.params = s._zod.def.params), t.issues.push(Ls(o));
  }
}
class Xg extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const or = "~memo", Ha = [];
function kh(e) {
  return e !== null && typeof e == "object";
}
function Ti(e) {
  return e.map((t) => t.path ? { ...t, path: t.path.slice() } : { ...t });
}
const $h = /* @__PURE__ */ new WeakMap(), Ts = 0, _o = 1, Ps = 2;
function Oo(e, t, n) {
  const s = $h.get(e);
  if (s !== void 0)
    return s ? Ps : Ts;
  if (t.has(e))
    return Ps;
  t.add(e);
  let o = Ts;
  const i = (h) => {
    if (o !== Ps && h?._zod) {
      const u = Oo(h, t);
      u > o && (o = u);
    }
  }, r = (h, u) => {
    let d = Ts;
    for (const f of Reflect.ownKeys(h)) {
      const p = Object.getOwnPropertyDescriptor(h, f);
      if (!p.enumerable)
        continue;
      const g = p.get ? _o : p.value?._zod ? Oo(p.value, t) : Ts;
      g > d && (d = g);
    }
    return d;
  }, a = (h) => {
    h > o && (o = h);
  }, l = e._zod.def;
  switch (l.type) {
    case "object": {
      const h = qc(l);
      a(h ? r(h) : _o), i(l.catchall);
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
      a(h ? Oo(h, t) : _o);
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
  return t.delete(e), qg(e, o);
}
function qg(e, t) {
  return t !== _o && $h.set(e, t === Ps), t;
}
function Kg(e, t) {
  let n = e.buckets.get(t);
  return n || (n = /* @__PURE__ */ new WeakMap(), e.buckets.set(t, n)), n;
}
let lo;
const co = [], Jg = {
  alloc(e, t, n) {
    const s = lo;
    if (!s)
      return n;
    lo = void 0;
    const o = { value: n, issues: null };
    return s.set(t.value, o), co.push(o), n;
  },
  guard(e) {
    var t;
    (t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
      const n = e._zod.parse, s = (o, i) => {
        if (i.direction !== "backward" && tm(i, o.value))
          throw new Xg();
        return n(o, i);
      };
      e._zod.parse = s, e._zod.run === n && (e._zod.run = s);
    });
  },
  attach(e) {
    var t;
    let n, s = !1, o, i;
    (t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
      const r = e._zod.parse, a = (l, c) => {
        if (n === void 0) {
          const b = Oo(e, /* @__PURE__ */ new Set());
          if (b === Ts)
            return e._zod.parse = r, e._zod.run === a && (e._zod.run = r), r(l, c);
          b === Ps || s ? n = !0 : s = !0;
        }
        const h = l.value;
        if (!kh(h))
          return r(l, c);
        let u = c[or];
        u || (u = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, c[or] = u);
        let d;
        o === c ? d = i : (d = Kg(u, e), o = c, i = d);
        const f = d.get(h);
        if (f)
          return l.value = f.value, f.issues ? f.issues.length && l.issues.push(...Ti(f.issues)) : (l.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), l;
        lo = d;
        const p = co.length, g = r(l, c);
        lo = void 0;
        const m = co.length > p ? co.pop() : void 0;
        return g instanceof Promise ? g.then((b) => (m && (m.issues = b.issues.length ? Ti(b.issues) : Ha), b)) : (m && (m.issues = g.issues.length ? Ti(g.issues) : Ha), g);
      };
      e._zod.parse = a, e._zod.run === r && (e._zod.run = a);
    });
  }
};
function Qg() {
  return Jg;
}
function tm(e, t) {
  const n = e[or]?.backEdges;
  return n !== void 0 && kh(t) && n.has(t);
}
const em = () => {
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
  function o(i, r) {
    return i === "number" && typeof r == "number" && !Number.isFinite(r) ? String(r) : s[i] ?? i;
  }
  return (i) => {
    switch (i.code) {
      case "invalid_type": {
        const r = o(i.expected), a = Mf(i.input), l = o(a, i.input);
        return `Invalid input: expected ${r}, received ${l}`;
      }
      case "invalid_value":
        return i.values.length === 1 ? `Invalid input: expected ${eh(i.values[0])}` : `Invalid option: expected one of ${Oa(i.values, "|")}`;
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
        return r.format === "starts_with" ? `Invalid string: must start with "${r.prefix}"` : r.format === "ends_with" ? `Invalid string: must end with "${r.suffix}"` : r.format === "includes" ? `Invalid string: must include "${r.includes}"` : r.format === "regex" ? `Invalid string: must match pattern ${r.pattern}` : `Invalid ${n[r.format] ?? i.format}`;
      }
      case "not_multiple_of":
        return `Invalid number: must be a multiple of ${i.divisor}`;
      case "unrecognized_keys":
        return `Unrecognized key${i.keys.length > 1 ? "s" : ""}: ${Oa(i.keys, ", ")}`;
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
function nm() {
  return {
    localeError: em()
  };
}
var Ba;
class sm {
  constructor() {
    this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map();
  }
  add(t, ...n) {
    const s = n[0];
    return this._map.set(t, s), s && typeof s == "object" && "id" in s && this._idmap.set(s.id, t), this;
  }
  clear() {
    return this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map(), this;
  }
  remove(t) {
    const n = this._map.get(t);
    return n && typeof n == "object" && "id" in n && this._idmap.delete(n.id), this._map.delete(t), this;
  }
  get(t) {
    const n = t._zod.parent;
    if (n) {
      const s = { ...this.get(n) ?? {} };
      delete s.id;
      const o = { ...s, ...this._map.get(t) };
      return Object.keys(o).length ? o : void 0;
    }
    return this._map.get(t);
  }
  has(t) {
    return this._map.has(t);
  }
}
function om() {
  return new sm();
}
(Ba = globalThis).__zod_globalRegistry ?? (Ba.__zod_globalRegistry = om());
const zs = globalThis.__zod_globalRegistry;
function Mh(e) {
  return e.checks && (e.checks = [...e.checks]), e;
}
// @__NO_SIDE_EFFECTS__
function im(e, t) {
  return new e(Mh({ type: "string", ...ct(t) }));
}
// @__NO_SIDE_EFFECTS__
function rm(e, t) {
  return new e({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function am(e, t) {
  return new e({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function lm(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function cm(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function hm(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function um(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function dm(e, t) {
  return new e({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function fm(e, t) {
  return new e({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function pm(e, t) {
  return new e({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function gm(e, t) {
  return new e({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function mm(e, t) {
  return new e({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function bm(e, t) {
  return new e({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function vm(e, t) {
  return new e({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ym(e, t) {
  return new e({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function wm(e, t) {
  return new e({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function xm(e, t) {
  return new e({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function km(e, t) {
  return new e({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function $m(e, t) {
  return new e({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Mm(e, t) {
  return new e({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Sm(e, t) {
  return new e({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function _m(e, t) {
  return new e({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Om(e, t) {
  return new e({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Em(e, t) {
  return new e({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Tm(e, t) {
  return new e({
    type: "string",
    format: "date",
    check: "string_format",
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function zm(e, t) {
  return new e({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Rm(e, t) {
  return new e({
    type: "string",
    format: "duration",
    check: "string_format",
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Pm(e, t) {
  return new e(Mh({ type: "number", checks: [], ...ct(t) }));
}
// @__NO_SIDE_EFFECTS__
function Am(e, t) {
  return new e({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Im(e, t) {
  return new e({
    type: "boolean",
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Cm(e, t) {
  return new e({
    type: "null",
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function jm(e) {
  return new e({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function Lm(e, t) {
  return new e({
    type: "never",
    ...ct(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ua(e, t) {
  return new ch({
    check: "less_than",
    ...ct(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function zi(e, t) {
  return new ch({
    check: "less_than",
    ...ct(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Va(e, t) {
  return new hh({
    check: "greater_than",
    ...ct(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Ri(e, t) {
  return new hh({
    check: "greater_than",
    ...ct(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Ya(e, t) {
  return new zp({
    check: "multiple_of",
    ...ct(t),
    value: e
  });
}
// @__NO_SIDE_EFFECTS__
function Sh(e, t) {
  return new Pp({
    check: "max_length",
    ...ct(t),
    maximum: e
  });
}
// @__NO_SIDE_EFFECTS__
function Ho(e, t) {
  return new Ap({
    check: "min_length",
    ...ct(t),
    minimum: e
  });
}
// @__NO_SIDE_EFFECTS__
function _h(e, t) {
  return new Ip({
    check: "length_equals",
    ...ct(t),
    length: e
  });
}
// @__NO_SIDE_EFFECTS__
function Nm(e, t) {
  return new Cp({
    check: "string_format",
    format: "regex",
    ...ct(t),
    pattern: e
  });
}
// @__NO_SIDE_EFFECTS__
function Zm(e) {
  return new jp({
    check: "string_format",
    format: "lowercase",
    ...ct(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Dm(e) {
  return new Lp({
    check: "string_format",
    format: "uppercase",
    ...ct(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Fm(e, t) {
  return new Np({
    check: "string_format",
    format: "includes",
    ...ct(t),
    includes: e
  });
}
// @__NO_SIDE_EFFECTS__
function Wm(e, t) {
  return new Zp({
    check: "string_format",
    format: "starts_with",
    ...ct(t),
    prefix: e
  });
}
// @__NO_SIDE_EFFECTS__
function Gm(e, t) {
  return new Dp({
    check: "string_format",
    format: "ends_with",
    ...ct(t),
    suffix: e
  });
}
// @__NO_SIDE_EFFECTS__
function ps(e) {
  return new Fp({
    check: "overwrite",
    tx: e
  });
}
// @__NO_SIDE_EFFECTS__
function Hm(e) {
  return /* @__PURE__ */ ps((t) => t.normalize(e));
}
// @__NO_SIDE_EFFECTS__
function Bm() {
  return /* @__PURE__ */ ps((e) => e.trim());
}
// @__NO_SIDE_EFFECTS__
function Um() {
  return /* @__PURE__ */ ps((e) => e.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Vm() {
  return /* @__PURE__ */ ps((e) => e.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Ym() {
  return /* @__PURE__ */ ps((e) => uf(e));
}
// @__NO_SIDE_EFFECTS__
function Xm(e, t, n) {
  return new e({
    type: "array",
    element: t,
    // get element() {
    //   return element;
    // },
    ...ct(n)
  });
}
// @__NO_SIDE_EFFECTS__
function qm(e, t, n) {
  return new e({
    type: "custom",
    check: "custom",
    fn: t,
    ...ct(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Km(e, t) {
  const n = /* @__PURE__ */ Jm((s) => (s.addIssue = (o) => {
    if (typeof o == "string")
      s.issues.push(Ls(o, s.value, n._zod.def));
    else {
      const i = o;
      i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = s.value), i.inst ?? (i.inst = n), i.continue ?? (i.continue = !n._zod.def.abort), s.issues.push(Ls(i));
    }
  }, e(s.value, s)), t);
  return n;
}
// @__NO_SIDE_EFFECTS__
function Jm(e, t) {
  const n = new Ee({
    check: "custom",
    ...ct(t)
  });
  return n._zod.check = e, n;
}
function As(e, ...t) {
  for (const n of t)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && On(e, s, n[s]);
  return e;
}
function Oh(e) {
  let t = e?.target ?? "draft-2020-12";
  return t === "draft-4" && (t = "draft-04"), t === "draft-7" && (t = "draft-07"), {
    processors: e.processors ?? {},
    metadataRegistry: e?.metadata ?? zs,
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
function Sn(e, t, n, s, o) {
  const i = typeof t.unrepresentable == "function" ? t.unrepresentable({ zodSchema: e, path: s.path, message: o }) : t.unrepresentable;
  if (i === "any")
    return !1;
  if (i === void 0 || i === "throw")
    throw new Error(o);
  return Object.assign(n, i), !0;
}
function te(e, t, n = { path: [], schemaPath: [] }) {
  var s;
  const o = e._zod.def, i = t.seen.get(e);
  if (i)
    return i.count++, n.schemaPath.includes(e) && (i.cycle = n.path), i.schema;
  const r = { schema: {}, count: 1, cycle: void 0, path: n.path };
  t.seen.set(e, r), t.sharedDefsExtractedFor = void 0, t.sharedEmitDoneFor = void 0;
  const a = e._zod.toJSONSchema?.();
  if (a)
    r.schema = a;
  else {
    const h = {
      ...n,
      schemaPath: [...n.schemaPath, e],
      path: n.path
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
    u && (r.ref || (r.ref = u), te(u, t, h), t.seen.get(u).isParent = !0);
  }
  const l = t.metadataRegistry.get(e);
  return l && As(r.schema, l), t.io === "input" && ye(e) && (delete r.schema.examples, delete r.schema.default), t.io === "input" && "_prefault" in r.schema && ((s = r.schema).default ?? (s.default = r.schema._prefault)), delete r.schema._prefault, t.seen.get(e).schema;
}
function Xa(e) {
  return e.replace(/~/g, "~0").replace(/\//g, "~1");
}
function Eh(e, t) {
  const n = e.seen.get(t);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  if (e.external && e.sharedDefsExtractedFor === e.external)
    return;
  const s = /* @__PURE__ */ new Map();
  for (const r of e.seen.entries()) {
    const a = e.metadataRegistry.get(r[0])?.id;
    if (a) {
      const l = s.get(a);
      if (l && l !== r[0])
        throw new Error(`Duplicate schema id "${a}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      s.set(a, r[0]);
    }
  }
  const o = (r) => {
    const a = e.target === "draft-2020-12" ? "$defs" : "definitions";
    if (e.external) {
      const u = e.external.registry.get(r[0])?.id, d = e.external.uri ?? ((p) => p);
      if (u)
        return { ref: d(u) };
      const f = r[1].defId ?? r[1].schema.id ?? `schema${e.counter++}`;
      return r[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${Xa(f)}` };
    }
    const l = "#", c = `${l}/${a}/`;
    if (r[1] === n && !r[1].schema.id)
      return { ref: l };
    const h = r[1].schema.id ?? `__schema${e.counter++}`;
    return { defId: h, ref: c + Xa(h) };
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
function Th(e) {
  const t = e.anyOf;
  if (!Array.isArray(t) || t.length === 0 || e.type !== void 0)
    return;
  const n = [];
  for (const s of t) {
    if (!s || typeof s != "object")
      return;
    Th(s);
    const o = Object.keys(s);
    if (o.length !== 1 || o[0] !== "type")
      return;
    const i = s.type;
    for (const r of Array.isArray(i) ? i : [i]) {
      if (typeof r != "string")
        return;
      n.includes(r) || n.push(r);
    }
  }
  delete e.anyOf, e.type = n.length === 1 ? n[0] : n;
}
const zh = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), qa = ["oneOf", "anyOf"];
function Ka(e) {
  const t = e.additionalProperties;
  return t === void 0 || t === !1 || typeof t != "object" || t === null ? null : Object.keys(t).length ? t : null;
}
function ir(e) {
  const t = [];
  for (const i of e) {
    if (typeof i != "object" || i.type !== "object")
      return null;
    for (const r in i)
      if (!zh.has(r))
        return null;
    t.push(i);
  }
  const n = {}, s = /* @__PURE__ */ new Set();
  for (const i of t) {
    for (const r in i.properties) {
      if (Object.prototype.hasOwnProperty.call(n, r))
        continue;
      const a = [];
      for (const c of t) {
        const h = c.properties?.[r] ?? Ka(c);
        h != null && (a.some((u) => JSON.stringify(u) === JSON.stringify(h)) || a.push(h));
      }
      const l = a.length === 1 ? a[0] : ir(a) ?? { allOf: a };
      On(n, r, l);
    }
    for (const r of i.required ?? [])
      s.add(r);
  }
  const o = { type: "object", properties: n };
  if (s.size && (o.required = [...s]), t.every((i) => i.additionalProperties === !1))
    o.additionalProperties = !1;
  else {
    const i = [];
    for (const r of t) {
      const a = Ka(r);
      a && !i.some((l) => JSON.stringify(l) === JSON.stringify(a)) && i.push(a);
    }
    i.length === 1 ? o.additionalProperties = i[0] : i.length > 1 && (o.additionalProperties = { allOf: i });
  }
  return o;
}
function Qm(e) {
  const t = e.allOf;
  if (!Array.isArray(t) || t.length < 2)
    return;
  for (const o of zh)
    if (o in e)
      return;
  const n = t.filter((o) => qa.some((i) => Array.isArray(o[i])));
  let s = null;
  if (!n.length)
    s = ir(t);
  else {
    const o = n[0], i = qa.find((l) => Array.isArray(o[l]));
    if (Object.keys(o).length !== 1)
      return;
    const r = t.filter((l) => l !== o), a = o[i].map((l) => ir([...r, l]));
    if (a.some((l) => !l))
      return;
    s = { [i]: a };
  }
  s && (delete e.allOf, As(e, s));
}
function Rh(e, t) {
  const n = e.seen.get(t);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const s = (a) => {
    const l = e.seen.get(a);
    if (l.ref === null)
      return;
    const c = l.def ?? l.schema, h = { ...c }, u = l.ref;
    if (l.ref = null, u) {
      s(u);
      const f = e.seen.get(u), p = f.schema;
      if (p.$ref && (e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0") ? (c.allOf = c.allOf ?? [], c.allOf.push(p)) : As(c, p), As(c, h), a._zod.parent === u)
        for (const m in c)
          m === "$ref" || m === "allOf" || m in h || delete c[m];
      if (p.$ref && f.def)
        for (const m in c)
          m === "$ref" || m === "allOf" || m in f.def && JSON.stringify(c[m]) === JSON.stringify(f.def[m]) && delete c[m];
    }
    const d = a._zod.parent;
    if (d && d !== u) {
      s(d);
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
      s(a[0]);
    if (e.target !== "openapi-3.0")
      for (const a of e.seen.entries())
        Th(a[1].def ?? a[1].schema);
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
          Qm(c);
    }
  }
  const o = {};
  if (e.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : e.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : e.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : e.target, e.external?.uri) {
    const a = e.external.registry.get(t)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    o.$id = e.external.uri(a);
  }
  As(o, n.defId ? n.schema : n.def ?? n.schema);
  const i = e.metadataRegistry.get(t)?.id;
  i !== void 0 && o.id === i && delete o.id;
  const r = e.external?.defs ?? {};
  if (!e.external || e.sharedEmitDoneFor !== e.external)
    for (const a of e.seen.entries()) {
      const l = a[1];
      l.def && l.defId && (l.def.id === l.defId && delete l.def.id, On(r, l.defId, l.def));
    }
  e.external && (e.sharedEmitDoneFor = e.external), e.external || Object.keys(r).length > 0 && (e.target === "draft-2020-12" ? o.$defs = r : o.definitions = r);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...t["~standard"],
        jsonSchema: {
          input: Bo(t, "input", e.processors),
          output: Bo(t, "output", e.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function ye(e, t) {
  const n = t ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(e))
    return !1;
  n.seen.add(e);
  const s = e._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return ye(s.element, n);
  if (s.type === "set")
    return ye(s.valueType, n);
  if (s.type === "lazy")
    return ye(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return ye(s.innerType, n);
  if (s.type === "intersection")
    return ye(s.left, n) || ye(s.right, n);
  if (s.type === "record" || s.type === "map")
    return ye(s.keyType, n) || ye(s.valueType, n);
  if (s.type === "pipe")
    return e._zod.traits.has("$ZodCodec") ? !0 : ye(s.in, n) || ye(s.out, n);
  if (s.type === "object") {
    for (const o in s.shape)
      if (ye(s.shape[o], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const o of s.options)
      if (ye(o, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const o of s.items)
      if (ye(o, n))
        return !0;
    return !!(s.rest && ye(s.rest, n));
  }
  return !1;
}
const tb = (e, t = {}) => (n) => {
  const s = Oh({ ...n, processors: t });
  return te(e, s), Eh(s, e), Rh(s, e);
}, Bo = (e, t, n = {}) => (s) => {
  const { libraryOptions: o, target: i } = s ?? {}, r = Oh({ ...o ?? {}, target: i, io: t, processors: n });
  return te(e, r), Eh(r, e), Rh(r, e);
}, ls = (e, t, n) => {
  (e[t] === void 0 || n > e[t]) && (e[t] = n);
}, cs = (e, t, n) => {
  (e[t] === void 0 || n < e[t]) && (e[t] = n);
}, Ja = (e, t) => {
  ls(e, "minimum", t), cs(e, "maximum", t);
}, Ph = (e, t) => {
  e.multipleOf ?? (e.multipleOf = []), e.multipleOf.includes(t) || e.multipleOf.push(t);
}, Ah = (e, t) => {
  e.patterns ?? (e.patterns = /* @__PURE__ */ new Set()), e.patterns.add(t);
}, Ih = (e, t) => {
  e.mime = e.mime ? e.mime.filter((n) => t.includes(n)) : [...t];
}, Ch = (e, t) => {
  e.format = t, t.includes("int") && (e.isInt = !0);
}, Qa = (e, t) => ls(e, "minimum", t.minimum), tl = (e, t) => cs(e, "maximum", t.maximum), el = (e) => (t, n) => {
  Ch(t, n.format);
  const [s, o] = e[n.format];
  ls(t, "minimum", s), cs(t, "maximum", o);
}, eb = {
  greater_than: (e, t) => ls(e, t.inclusive ? "minimum" : "exclusiveMinimum", t.value),
  less_than: (e, t) => cs(e, t.inclusive ? "maximum" : "exclusiveMaximum", t.value),
  multiple_of: (e, t) => Ph(e, t.value),
  number_format: el(nh),
  bigint_format: el(gf),
  min_length: Qa,
  max_length: tl,
  length_equals: (e, t) => Ja(e, t.length),
  min_size: Qa,
  max_size: tl,
  size_equals: (e, t) => Ja(e, t.size),
  string_format: (e, t) => {
    Ch(e, t.format), t.pattern && Ah(e, t.pattern), (t.format === "base64" || t.format === "base64url") && (e.contentEncoding = t.format), (t.local || t.precision === -1) && (e.laxFormat = !0);
  },
  mime_type: (e, t) => Ih(e, t.mime)
};
function Ne(e) {
  const t = {}, n = e._zod.def, s = e._zod.traits.has("$ZodCheck") ? [e, ...n.checks ?? []] : n.checks ?? [];
  for (const i of s)
    eb[i._zod.def.check]?.(t, i._zod.def);
  const o = e._zod.bag;
  o.minimum !== void 0 && ls(t, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && ls(t, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && cs(t, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && cs(t, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && Ph(t, o.multipleOf), o.format !== void 0 && (t.format ?? (t.format = o.format), o.format.includes("int") && (t.isInt = !0)), o.mime && Ih(t, o.mime);
  for (const i of o.patterns ?? [])
    Ah(t, i);
  return t;
}
const nb = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, sb = /* @__PURE__ */ new Map([
  [bh, mp],
  [ta, bp]
]), jh = (e) => sb.get(e) ?? e, ob = (e, t, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: i, maximum: r, format: a, patterns: l, contentEncoding: c, laxFormat: h } = Ne(e);
  if (typeof i == "number" && (o.minLength = i), typeof r == "number" && (o.maxLength = r), a && (o.format = nb[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), c && (o.contentEncoding = c), l && l.size > 0) {
    const u = [...l].map(jh);
    u.length === 1 ? o.pattern = u[0].source : u.length > 1 && (o.allOf = [
      ...u.map((d) => ({
        ...t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, ib = (e, t, n, s) => {
  const o = n, { minimum: i, maximum: r, multipleOf: a, exclusiveMaximum: l, exclusiveMinimum: c, isInt: h } = Ne(e);
  o.type = h ? "integer" : "number";
  const u = typeof c == "number" && c >= (i ?? Number.NEGATIVE_INFINITY), d = typeof l == "number" && l <= (r ?? Number.POSITIVE_INFINITY), f = t.target === "draft-04" || t.target === "openapi-3.0";
  if (u ? f ? (o.minimum = c, o.exclusiveMinimum = !0) : o.exclusiveMinimum = c : typeof i == "number" && (o.minimum = i), d ? f ? (o.maximum = l, o.exclusiveMaximum = !0) : o.exclusiveMaximum = l : typeof r == "number" && (o.maximum = r), a) {
    const p = /* @__PURE__ */ new Set();
    for (const b of a)
      Number.isFinite(b) && b !== 0 ? p.add(Math.abs(b)) : Sn(e, t, o, s, `A multipleOf divisor of ${b} cannot be represented in JSON Schema`);
    const [g, ...m] = p;
    g !== void 0 && (o.multipleOf = g), m.length && (o.allOf = [...o.allOf ?? [], ...m.map((b) => ({ multipleOf: b }))]);
  }
}, rb = (e, t, n, s) => {
  n.type = "boolean";
}, ab = (e, t, n, s) => {
  t.target === "openapi-3.0" ? (n.type = "string", n.nullable = !0, n.enum = [null]) : n.type = "null";
}, lb = (e, t, n, s) => {
  n.not = {};
}, cb = (e, t, n, s) => {
}, hb = (e, t, n, s) => {
  const o = e._zod.def, i = Qi(o.entries);
  if (i.length === 0) {
    n.not = {};
    return;
  }
  i.every((r) => typeof r == "number") && (n.type = "number"), i.every((r) => typeof r == "string") && (n.type = "string"), n.enum = i;
}, ub = (e, t, n, s) => {
  const o = e._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const i = [];
  for (const r of o.values)
    if (r === void 0) {
      if (Sn(e, t, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof r == "bigint") {
      if (Sn(e, t, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      i.push(Number(r));
    } else
      i.push(r);
  if (i.length !== 0) if (i.length === 1) {
    const r = i[0];
    n.type = r === null ? "null" : typeof r, t.target === "draft-04" || t.target === "openapi-3.0" ? n.enum = [r] : n.const = r;
  } else
    i.every((r) => typeof r == "number") && (n.type = "number"), i.every((r) => typeof r == "string") && (n.type = "string"), i.every((r) => typeof r == "boolean") && (n.type = "boolean"), i.every((r) => r === null) && (n.type = "null"), n.enum = i;
}, db = (e, t, n, s) => {
  Sn(e, t, n, s, "Custom types cannot be represented in JSON Schema");
}, fb = (e, t, n, s) => {
  Sn(e, t, n, s, "Transforms cannot be represented in JSON Schema");
}, pb = (e, t, n, s) => {
  const o = n, i = e._zod.def, { minimum: r, maximum: a } = Ne(e);
  typeof r == "number" && (o.minItems = r), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = te(i.element, t, {
    ...s,
    path: [...s.path, "items"]
  });
};
function Uo(e) {
  const t = e._zod.def;
  return t.type === "pipe" && t.in._zod.traits.has("$ZodTransform") ? Uo(t.out) : t.type === "catch" ? Uo(t.innerType) : e._zod.optin;
}
const gb = (e, t, n, s) => {
  const o = n, i = e._zod.def, r = i.shape;
  if (Object.getOwnPropertySymbols(r).length && Sn(e, t, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const c in r)
    On(o.properties, c, te(r[c], t, {
      ...s,
      path: [...s.path, "properties", c]
    }));
  const l = [];
  for (const c of Object.keys(r)) {
    const h = i.shape[c];
    (t.io === "input" ? Uo(h) === void 0 : h._zod.optout === void 0) && l.push(c);
  }
  l.length > 0 && (o.required = l), i.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : i.catchall ? i.catchall && (o.additionalProperties = te(i.catchall, t, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : t.io === "output" && (o.additionalProperties = !1);
}, mb = (e, t, n, s) => {
  const o = e._zod.def, i = o.inclusive === !1, r = o.options.map((a, l) => te(a, t, {
    ...s,
    path: [...s.path, i ? "oneOf" : "anyOf", l]
  }));
  i ? n.oneOf = r : n.anyOf = r;
}, bb = (e, t, n, s) => {
  const o = e._zod.def, i = te(o.left, t, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), r = te(o.right, t, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (c) => "allOf" in c && Object.keys(c).length === 1, l = [
    ...a(i) ? i.allOf : [i],
    ...a(r) ? r.allOf : [r]
  ];
  n.allOf = l, t.intersections.push(l);
};
function rr(e, t, n) {
  if (t.$ref) {
    if (n.has(t))
      return t;
    n.add(t);
    const p = e.get(t)?.def;
    if (!p)
      return t;
    const g = rr(e, p, n);
    return g === p ? t : g;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const g = t[p];
    if (!Array.isArray(g))
      continue;
    const m = g.map((b) => rr(e, b, n));
    m.some((b, x) => b !== g[x]) && (t = { ...t, [p]: m });
  }
  const s = Array.isArray(t.type) ? t.type : [t.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), i = t.enum ?? (t.const !== void 0 ? [t.const] : void 0);
  if (!o && !i?.some((p) => typeof p == "number"))
    return t;
  const { minimum: r, maximum: a, exclusiveMinimum: l, exclusiveMaximum: c, multipleOf: h, format: u, id: d, ...f } = t;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", i || (f.pattern = (s.includes("number") ? Kr : Sp).source)), f;
}
const ar = /* @__PURE__ */ new WeakMap();
function vb(e) {
  const t = /* @__PURE__ */ new Map();
  for (const s of e.seen.values())
    s.def && !t.has(s.schema) && t.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of ar.get(e) ?? []) {
    const o = e.seen.get(s), i = (o?.def ?? o?.schema)?.propertyNames;
    if (!i || i === !0 || n.has(i))
      continue;
    const r = rr(t, i, /* @__PURE__ */ new Set());
    r !== i && n.set(i, r);
  }
  if (n.size)
    for (const s of e.seen.values())
      for (const o of [s.schema, s.def]) {
        const i = o && n.get(o.propertyNames);
        i && (o.propertyNames = i);
      }
}
const yb = (e, t, n, s) => {
  const o = n, i = e._zod.def;
  o.type = "object";
  const r = i.keyType, a = Ne(r).patterns;
  if (i.mode === "loose" && a && a.size > 0) {
    const h = te(i.valueType, t, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const u of a)
      On(o.patternProperties, jh(u).source, h);
  } else {
    if (t.target === "draft-07" || t.target === "draft-2020-12") {
      o.propertyNames = te(i.keyType, t, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let h = ar.get(t);
      h || (h = [], ar.set(t, h), t.deferred.push(() => vb(t))), h.push(e);
    }
    o.additionalProperties = te(i.valueType, t, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const l = r._zod.values, c = t.io === "input" && Uo(i.valueType) !== void 0;
  if (l && !i.partial && !c) {
    const h = [...l].filter((u) => typeof u == "string" || typeof u == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, wb = (e, t, n, s) => {
  const o = e._zod.def, i = te(o.innerType, t, s), r = t.seen.get(e);
  t.target === "openapi-3.0" ? (r.ref = o.innerType, n.nullable = !0) : n.anyOf = [i, { type: "null" }];
}, xb = (e, t, n, s) => {
  const o = e._zod.def;
  te(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
}, ea = /* @__PURE__ */ Symbol();
function Lh(e, t, n, s, o) {
  let i = !1;
  const r = JSON.stringify(e, (a, l) => typeof l != "bigint" ? l : (i = !0, null));
  return i ? (Sn(t, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), ea) : JSON.parse(r);
}
const kb = (e, t, n, s) => {
  const o = e._zod.def;
  te(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
  const r = Lh(o.defaultValue, e, t, n, s);
  r !== ea && (n.default = r);
}, $b = (e, t, n, s) => {
  const o = e._zod.def;
  te(o.innerType, t, s);
  const i = t.seen.get(e);
  if (i.ref = o.innerType, t.io !== "input")
    return;
  const r = Lh(o.defaultValue, e, t, n, s);
  r !== ea && (n._prefault = r);
}, Mb = (e, t, n, s) => {
  const o = e._zod.def;
  te(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
  let r;
  try {
    r = o.catchValue(void 0);
  } catch {
    Sn(e, t, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = r;
}, Sb = (e, t, n, s) => {
  const o = e._zod.def, i = o.in._zod.traits.has("$ZodTransform"), r = t.io === "input" ? i ? o.out : o.in : o.out;
  te(r, t, s);
  const a = t.seen.get(e);
  a.ref = r;
}, _b = (e, t, n, s) => {
  const o = e._zod.def;
  te(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType, n.readOnly = !0;
}, Nh = (e, t, n, s) => {
  const o = e._zod.def;
  te(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
}, nl = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function ho(e, t, n) {
  Object.defineProperty(e, t, {
    configurable: !0,
    enumerable: !1,
    get() {
      const s = n(this);
      return Object.defineProperty(this, t, { value: s, configurable: !0, writable: !0 }), s;
    },
    set(s) {
      Object.defineProperty(this, t, { value: s, configurable: !0, writable: !0 });
    }
  });
}
const Ob = (e, t) => {
  Lf.init(e, t), e.name = "ZodError";
  const n = Object.getPrototypeOf(e);
  nl.has(n) || (nl.add(n), ho(n, "format", (s) => (o) => Df(s, o)), ho(n, "flatten", (s) => (o) => Zf(s, o)), ho(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, tr, 2);
  }), ho(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, tr, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, je = /* @__PURE__ */ N("ZodError", Ob, void 0, {
  Parent: Error
}), Eb = /* @__PURE__ */ Vr(je), Tb = /* @__PURE__ */ Yr(je), zb = /* @__PURE__ */ Xr(je), Rb = /* @__PURE__ */ qr(je), Pb = /* @__PURE__ */ Uf(je), Ab = /* @__PURE__ */ Vf(je), Ib = /* @__PURE__ */ Yf(je), Cb = /* @__PURE__ */ Xf(je), jb = /* @__PURE__ */ qf(je), Lb = /* @__PURE__ */ Kf(je), Nb = /* @__PURE__ */ Jf(je), Zb = /* @__PURE__ */ Qf(je);
function Db() {
  Fe.localeError || Xe(nm());
}
function bi() {
  Fe.memoizer || Xe({ memoizer: Qg() });
}
const Dt = /* @__PURE__ */ N("ZodType", (e, t) => (Db(), Nt.init(e, t), e.def = t, e.type = t.type, e), {
  check(...e) {
    const t = this.def;
    return this.clone(ze(t, {
      checks: [
        ...t.checks ?? [],
        ...e.map((n) => typeof n == "function" ? { _zod: { check: n, def: { check: "custom" }, onattach: [] } } : n)
      ]
    }), { parent: !0 });
  },
  with(...e) {
    return this.check(...e);
  },
  clone(e, t) {
    return En(this, e, t);
  },
  brand() {
    return this;
  },
  register(e, t) {
    return e.add(this, t), this;
  },
  refine(e, t) {
    return this.check(Cv(e, t));
  },
  superRefine(e, t) {
    return this.check(jv(e, t));
  },
  overwrite(e) {
    return this.check(/* @__PURE__ */ ps(e));
  },
  optional() {
    return rl(this);
  },
  exactOptional() {
    return kv(this);
  },
  nullable() {
    return al(this);
  },
  nullish() {
    return rl(al(this));
  },
  nonoptional(e) {
    return Ev(this, e);
  },
  array() {
    return Ot(this);
  },
  or(e) {
    return Ks([this, e]);
  },
  and(e) {
    return vv(this, e);
  },
  transform(e) {
    return ll(this, xv(e));
  },
  default(e) {
    return Sv(this, e);
  },
  prefault(e) {
    return Ov(this, e);
  },
  catch(e) {
    return zv(this, e);
  },
  pipe(e) {
    return ll(this, e);
  },
  readonly() {
    return Av(this);
  },
  describe(e) {
    const t = this.clone();
    return zs.add(t, { description: e }), t;
  },
  meta(...e) {
    if (e.length === 0)
      return zs.get(this);
    const t = this.clone();
    return zs.add(t, e[0]), t;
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
    return oh(this, "~standard", {
      ...dh(this),
      jsonSchema: {
        input: Bo(this, "input"),
        output: Bo(this, "output")
      }
    });
  },
  set "~standard"(e) {
    Mn(this, "~standard", e);
  },
  parse: function e(t, n) {
    return Eb(this, t, n, { callee: e });
  },
  parseAsync: async function e(t, n) {
    return await Tb(this, t, n, { callee: e });
  },
  safeParse(e, t) {
    return zb(this, e, t);
  },
  async safeParseAsync(e, t) {
    return Rb(this, e, t);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(e) {
    Mn(this, "spa", e);
  },
  validate(e, t) {
    return Gf(this, e, t);
  },
  validateAsync(e, t) {
    return Bf(this, e, t);
  },
  encode: function e(t, n) {
    return Pb(this, t, n, { callee: e });
  },
  decode: function e(t, n) {
    return Ab(this, t, n, { callee: e });
  },
  encodeAsync: async function e(t, n) {
    return await Ib(this, t, n, { callee: e });
  },
  decodeAsync: async function e(t, n) {
    return await Cb(this, t, n, { callee: e });
  },
  safeEncode(e, t) {
    return jb(this, e, t);
  },
  safeDecode(e, t) {
    return Lb(this, e, t);
  },
  async safeEncodeAsync(e, t) {
    return Nb(this, e, t);
  },
  async safeDecodeAsync(e, t) {
    return Zb(this, e, t);
  },
  toJSONSchema(e) {
    return tb(this, {})(e);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return zs.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), Zh = /* @__PURE__ */ N(
  "_ZodString",
  (e, t) => {
    Qr.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => ob(e, n, s);
  },
  /* @__PURE__ */ ih({
    format: (e) => Ne(e).format ?? null,
    minLength: (e) => Ne(e).minimum ?? null,
    maxLength: (e) => Ne(e).maximum ?? null
  }, {
    regex(...e) {
      return this.check(/* @__PURE__ */ Nm(...e));
    },
    includes(...e) {
      return this.check(/* @__PURE__ */ Fm(...e));
    },
    startsWith(...e) {
      return this.check(/* @__PURE__ */ Wm(...e));
    },
    endsWith(...e) {
      return this.check(/* @__PURE__ */ Gm(...e));
    },
    min(...e) {
      return this.check(/* @__PURE__ */ Ho(...e));
    },
    max(...e) {
      return this.check(/* @__PURE__ */ Sh(...e));
    },
    length(...e) {
      return this.check(/* @__PURE__ */ _h(...e));
    },
    nonempty(...e) {
      return this.check(/* @__PURE__ */ Ho(1, ...e));
    },
    lowercase(e) {
      return this.check(/* @__PURE__ */ Zm(e));
    },
    uppercase(e) {
      return this.check(/* @__PURE__ */ Dm(e));
    },
    trim() {
      return this.check(/* @__PURE__ */ Bm());
    },
    normalize(...e) {
      return this.check(/* @__PURE__ */ Hm(...e));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Um());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ Vm());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Ym());
    }
  })
), Fb = /* @__PURE__ */ N("ZodString", (e, t) => {
  Qr.init(e, t), Zh.init(e, t);
}, {
  email(e) {
    return this.check(/* @__PURE__ */ rm(Ub, e));
  },
  url(e) {
    return this.check(/* @__PURE__ */ dm(Yb, e));
  },
  jwt(e) {
    return this.check(/* @__PURE__ */ Om(cv, e));
  },
  emoji(e) {
    return this.check(/* @__PURE__ */ fm(Xb, e));
  },
  guid(e) {
    return this.check(/* @__PURE__ */ am(Vb, e));
  },
  uuid(e) {
    return this.check(/* @__PURE__ */ lm(uo, e));
  },
  uuidv4(e) {
    return this.check(/* @__PURE__ */ cm(uo, e));
  },
  uuidv6(e) {
    return this.check(/* @__PURE__ */ hm(uo, e));
  },
  uuidv7(e) {
    return this.check(/* @__PURE__ */ um(uo, e));
  },
  nanoid(e) {
    return this.check(/* @__PURE__ */ pm(qb, e));
  },
  cuid(e) {
    return this.check(/* @__PURE__ */ gm(Kb, e));
  },
  cuid2(e) {
    return this.check(/* @__PURE__ */ mm(Jb, e));
  },
  ulid(e) {
    return this.check(/* @__PURE__ */ bm(Qb, e));
  },
  base64(e) {
    return this.check(/* @__PURE__ */ Mm(rv, e));
  },
  base64url(e) {
    return this.check(/* @__PURE__ */ Sm(av, e));
  },
  xid(e) {
    return this.check(/* @__PURE__ */ vm(tv, e));
  },
  ksuid(e) {
    return this.check(/* @__PURE__ */ ym(ev, e));
  },
  ipv4(e) {
    return this.check(/* @__PURE__ */ wm(nv, e));
  },
  ipv6(e) {
    return this.check(/* @__PURE__ */ xm(sv, e));
  },
  cidrv4(e) {
    return this.check(/* @__PURE__ */ km(ov, e));
  },
  cidrv6(e) {
    return this.check(/* @__PURE__ */ $m(iv, e));
  },
  e164(e) {
    return this.check(/* @__PURE__ */ _m(lv, e));
  },
  datetime(e) {
    return this.check(/* @__PURE__ */ Em(Wb, e));
  },
  date(e) {
    return this.check(/* @__PURE__ */ Tm(Gb, e));
  },
  time(e) {
    return this.check(/* @__PURE__ */ zm(Hb, e));
  },
  duration(e) {
    return this.check(/* @__PURE__ */ Rm(Bb, e));
  }
});
function ee(e) {
  return /* @__PURE__ */ im(Fb, e);
}
const Wt = /* @__PURE__ */ N("ZodStringFormat", (e, t) => {
  Zt.init(e, t), Zh.init(e, t);
}), Wb = /* @__PURE__ */ N("ZodISODateTime", (e, t) => {
  ag.init(e, t), Wt.init(e, t);
}), Gb = /* @__PURE__ */ N("ZodISODate", (e, t) => {
  lg.init(e, t), Wt.init(e, t);
}), Hb = /* @__PURE__ */ N("ZodISOTime", (e, t) => {
  cg.init(e, t), Wt.init(e, t);
}), Bb = /* @__PURE__ */ N("ZodISODuration", (e, t) => {
  hg.init(e, t), Wt.init(e, t);
}), Ub = /* @__PURE__ */ N("ZodEmail", (e, t) => {
  Vp.init(e, t), Wt.init(e, t);
}), Vb = /* @__PURE__ */ N("ZodGUID", (e, t) => {
  Bp.init(e, t), Wt.init(e, t);
}), uo = /* @__PURE__ */ N("ZodUUID", (e, t) => {
  Up.init(e, t), Wt.init(e, t);
}), Yb = /* @__PURE__ */ N("ZodURL", (e, t) => {
  Qp.init(e, t), Wt.init(e, t);
}), Xb = /* @__PURE__ */ N("ZodEmoji", (e, t) => {
  tg.init(e, t), Wt.init(e, t);
}), qb = /* @__PURE__ */ N("ZodNanoID", (e, t) => {
  eg.init(e, t), Wt.init(e, t);
}), Kb = /* @__PURE__ */ N("ZodCUID", (e, t) => {
  ng.init(e, t), Wt.init(e, t);
}), Jb = /* @__PURE__ */ N("ZodCUID2", (e, t) => {
  sg.init(e, t), Wt.init(e, t);
}), Qb = /* @__PURE__ */ N("ZodULID", (e, t) => {
  og.init(e, t), Wt.init(e, t);
}), tv = /* @__PURE__ */ N("ZodXID", (e, t) => {
  ig.init(e, t), Wt.init(e, t);
}), ev = /* @__PURE__ */ N("ZodKSUID", (e, t) => {
  rg.init(e, t), Wt.init(e, t);
}), nv = /* @__PURE__ */ N("ZodIPv4", (e, t) => {
  ug.init(e, t), Wt.init(e, t);
}), sv = /* @__PURE__ */ N("ZodIPv6", (e, t) => {
  fg.init(e, t), Wt.init(e, t);
}), ov = /* @__PURE__ */ N("ZodCIDRv4", (e, t) => {
  pg.init(e, t), Wt.init(e, t);
}), iv = /* @__PURE__ */ N("ZodCIDRv6", (e, t) => {
  mg.init(e, t), Wt.init(e, t);
}), rv = /* @__PURE__ */ N("ZodBase64", (e, t) => {
  bg.init(e, t), Wt.init(e, t);
}), av = /* @__PURE__ */ N("ZodBase64URL", (e, t) => {
  yg.init(e, t), Wt.init(e, t);
}), lv = /* @__PURE__ */ N("ZodE164", (e, t) => {
  wg.init(e, t), Wt.init(e, t);
}), cv = /* @__PURE__ */ N("ZodJWT", (e, t) => {
  kg.init(e, t), Wt.init(e, t);
}), Dh = /* @__PURE__ */ N(
  "ZodNumber",
  (e, t) => {
    vh.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => ib(e, n, s, o), e.isFinite = !0;
  },
  /* @__PURE__ */ ih({
    minValue: (e) => {
      const { minimum: t, exclusiveMinimum: n } = Ne(e);
      return Math.max(t ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (e) => {
      const { maximum: t, exclusiveMaximum: n } = Ne(e);
      return Math.min(t ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (e) => {
      const { isInt: t, multipleOf: n } = Ne(e);
      return !!t || !!n?.some(Number.isSafeInteger);
    },
    format: (e) => Ne(e).format ?? null
  }, {
    gt(e, t) {
      return this.check(/* @__PURE__ */ Va(e, t));
    },
    gte(e, t) {
      return this.check(/* @__PURE__ */ Ri(e, t));
    },
    min(e, t) {
      return this.check(/* @__PURE__ */ Ri(e, t));
    },
    lt(e, t) {
      return this.check(/* @__PURE__ */ Ua(e, t));
    },
    lte(e, t) {
      return this.check(/* @__PURE__ */ zi(e, t));
    },
    max(e, t) {
      return this.check(/* @__PURE__ */ zi(e, t));
    },
    int(e) {
      return this.check(sl(e));
    },
    safe(e) {
      return this.check(sl(e));
    },
    positive(e) {
      return this.check(/* @__PURE__ */ Va(0, e));
    },
    nonnegative(e) {
      return this.check(/* @__PURE__ */ Ri(0, e));
    },
    negative(e) {
      return this.check(/* @__PURE__ */ Ua(0, e));
    },
    nonpositive(e) {
      return this.check(/* @__PURE__ */ zi(0, e));
    },
    multipleOf(e, t) {
      return this.check(/* @__PURE__ */ Ya(e, t));
    },
    step(e, t) {
      return this.check(/* @__PURE__ */ Ya(e, t));
    },
    finite() {
      return this;
    }
  })
);
function kn(e) {
  return /* @__PURE__ */ Pm(Dh, e);
}
const hv = /* @__PURE__ */ N("ZodNumberFormat", (e, t) => {
  $g.init(e, t), Dh.init(e, t);
});
function sl(e) {
  return /* @__PURE__ */ Am(hv, e);
}
const uv = /* @__PURE__ */ N("ZodBoolean", (e, t) => {
  Mg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => rb(e, n, s);
});
function Ke(e) {
  return /* @__PURE__ */ Im(uv, e);
}
const dv = /* @__PURE__ */ N("ZodNull", (e, t) => {
  Sg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => ab(e, n, s);
});
function Fh(e) {
  return /* @__PURE__ */ Cm(dv, e);
}
const fv = /* @__PURE__ */ N("ZodUnknown", (e, t) => {
  _g.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => cb();
});
function Ns() {
  return /* @__PURE__ */ jm(fv);
}
const pv = /* @__PURE__ */ N("ZodNever", (e, t) => {
  Og.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => lb(e, n, s);
});
function Wh(e) {
  return /* @__PURE__ */ Lm(pv, e);
}
const gv = /* @__PURE__ */ N("ZodArray", (e, t) => {
  bi(), zg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => pb(e, n, s, o), e.element = t.element;
}, {
  min(e, t) {
    return this.check(/* @__PURE__ */ Ho(e, t));
  },
  nonempty(e) {
    return this.check(/* @__PURE__ */ Ho(1, e));
  },
  max(e, t) {
    return this.check(/* @__PURE__ */ Sh(e, t));
  },
  length(e, t) {
    return this.check(/* @__PURE__ */ _h(e, t));
  },
  unwrap() {
    return this.element;
  }
});
function Ot(e, t) {
  return /* @__PURE__ */ Xm(gv, e, t);
}
const Gh = /* @__PURE__ */ N("ZodObject", (e, t) => {
  bi(), Ag.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => gb(e, n, s, o), Tf(e, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return Ae(Object.keys(this._zod.def.shape));
  },
  catchall(e) {
    return this.clone(ze(this._zod.def, { catchall: e }));
  },
  passthrough() {
    return this.clone(ze(this._zod.def, { catchall: Ns() }));
  },
  loose() {
    return this.clone(ze(this._zod.def, { catchall: Ns() }));
  },
  strict() {
    return this.clone(ze(this._zod.def, { catchall: Wh() }));
  },
  strip() {
    return this.clone(ze(this._zod.def, { catchall: void 0 }));
  },
  extend(e) {
    return vf(this, e);
  },
  safeExtend(e) {
    return yf(this, e);
  },
  merge(e) {
    return wf(this, e);
  },
  pick(e) {
    return mf(this, e);
  },
  omit(e) {
    return bf(this, e);
  },
  partial(...e) {
    return Ea(Hh, this, e[0]);
  },
  exactPartial(...e) {
    return Ea(Bh, this, e[0], "exactPartial");
  },
  required(...e) {
    return xf(Uh, this, e[0]);
  }
});
function Ct(e, t) {
  return new Gh({
    type: "object",
    shape: e,
    catchall: Wh(),
    ...ct(t)
  });
}
function ol(e, t) {
  return new Gh({
    type: "object",
    shape: e,
    catchall: Ns(),
    ...ct(t)
  });
}
const mv = /* @__PURE__ */ N("ZodUnion", (e, t) => {
  Ig.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => mb(e, n, s, o), e.options = t.options;
});
function Ks(e, t) {
  return new mv({
    type: "union",
    options: e,
    ...ct(t)
  });
}
const bv = /* @__PURE__ */ N("ZodIntersection", (e, t) => {
  Cg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => bb(e, n, s, o);
});
function vv(e, t) {
  return new bv({
    type: "intersection",
    left: e,
    right: t
  });
}
const il = /* @__PURE__ */ N("ZodRecord", (e, t) => {
  bi(), jg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => yb(e, n, s, o), e.keyType = t.keyType, e.valueType = t.valueType;
});
function Zs(e, t, n) {
  return !t || !t._zod ? new il({
    type: "record",
    keyType: ee(),
    valueType: e,
    ...ct(t)
  }) : new il({
    type: "record",
    keyType: e,
    valueType: t,
    ...ct(n)
  });
}
const lr = /* @__PURE__ */ N("ZodEnum", (e, t) => {
  Lg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (s, o, i) => hb(e, s, o), e.enum = t.entries, e.options = [...e._zod.values];
  const n = new Set(Object.keys(t.entries));
  e.extract = (s, o) => {
    const i = {};
    for (const r of s)
      if (n.has(r))
        i[r] = t.entries[r];
      else
        throw new Error(`Key ${r} not found in enum`);
    return new lr({
      ...t,
      checks: [],
      ...ct(o),
      entries: i
    });
  }, e.exclude = (s, o) => {
    const i = { ...t.entries };
    for (const r of s)
      if (n.has(r))
        delete i[r];
      else
        throw new Error(`Key ${r} not found in enum`);
    return new lr({
      ...t,
      checks: [],
      ...ct(o),
      entries: i
    });
  };
});
function Ae(e, t) {
  const n = Array.isArray(e) ? Object.fromEntries(e.map((s) => [s, s])) : e;
  return new lr({
    type: "enum",
    entries: n,
    ...ct(t)
  });
}
const yv = /* @__PURE__ */ N("ZodLiteral", (e, t) => {
  Ng.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => ub(e, n, s, o), e.values = new Set(t.values), Object.defineProperty(e, "value", {
    get() {
      if (t.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return t.values[0];
    }
  });
});
function hs(e, t) {
  return new yv({
    type: "literal",
    values: Array.isArray(e) ? e : [e],
    ...ct(t)
  });
}
const wv = /* @__PURE__ */ N("ZodTransform", (e, t) => {
  bi(), Zg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => fb(e, n, s, o), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new rh(e.constructor.name);
    n.addIssue = (i) => {
      if (typeof i == "string")
        n.issues.push(Ls(i, n.value, t));
      else {
        const r = i;
        r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = n.value), r.inst ?? (r.inst = e), n.issues.push(Ls(r));
      }
    };
    const o = t.transform(n.value, n);
    return o instanceof Promise ? o.then((i) => (n.value = i, n)) : (n.value = o, n);
  };
});
function xv(e) {
  return new wv({
    type: "transform",
    transform: e
  });
}
const Hh = /* @__PURE__ */ N("ZodOptional", (e, t) => {
  xh.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Nh(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function rl(e) {
  return new Hh({
    type: "optional",
    innerType: e
  });
}
const Bh = /* @__PURE__ */ N("ZodExactOptional", (e, t) => {
  Dg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Nh(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function kv(e) {
  return new Bh({
    type: "optional",
    innerType: e
  });
}
const $v = /* @__PURE__ */ N("ZodNullable", (e, t) => {
  Fg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => wb(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function al(e) {
  return new $v({
    type: "nullable",
    innerType: e
  });
}
const Mv = /* @__PURE__ */ N("ZodDefault", (e, t) => {
  Wg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => kb(e, n, s, o), e.unwrap = () => e._zod.def.innerType, e.removeDefault = e.unwrap;
});
function Sv(e, t) {
  return new Mv({
    type: "default",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : th(t);
    }
  });
}
const _v = /* @__PURE__ */ N("ZodPrefault", (e, t) => {
  Gg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => $b(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Ov(e, t) {
  return new _v({
    type: "prefault",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : th(t);
    }
  });
}
const Uh = /* @__PURE__ */ N("ZodNonOptional", (e, t) => {
  Hg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => xb(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Ev(e, t) {
  return new Uh({
    type: "nonoptional",
    innerType: e,
    ...ct(t)
  });
}
const Tv = /* @__PURE__ */ N("ZodCatch", (e, t) => {
  Bg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Mb(e, n, s, o), e.unwrap = () => e._zod.def.innerType, e.removeCatch = e.unwrap;
});
function zv(e, t) {
  return new Tv({
    type: "catch",
    innerType: e,
    catchValue: typeof t == "function" ? t : Rf(t)
  });
}
const Rv = /* @__PURE__ */ N("ZodPipe", (e, t) => {
  Ug.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Sb(e, n, s, o), e.in = t.in, e.out = t.out;
});
function ll(e, t) {
  return new Rv({
    type: "pipe",
    in: e,
    out: t
    // ...util.normalizeParams(params),
  });
}
const Pv = /* @__PURE__ */ N("ZodReadonly", (e, t) => {
  Vg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => _b(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Av(e) {
  return new Pv({
    type: "readonly",
    innerType: e
  });
}
const Iv = /* @__PURE__ */ N("ZodCustom", (e, t) => {
  Yg.init(e, t), Dt.init(e, t), e._zod.processJSONSchema = (n, s, o) => db(e, n, s, o);
});
function Cv(e, t = {}) {
  return /* @__PURE__ */ qm(Iv, e, t);
}
function jv(e, t) {
  return /* @__PURE__ */ Km(e, t);
}
const Lv = /^[a-z][a-z0-9-]*$/, hn = ["idle", "active", "busy", "ok", "error", "off"], na = ["idle", "active", "error", "off"], qe = ["added", "changed", "removed"], Nv = ["added", "changed", "removed", "none"], Ft = ee().regex(Lv).describe("Lowercase letters, digits and hyphens, starting with a letter"), we = ee().min(1).describe("Id of an object in this scene"), Pe = (e) => ee().min(1).max(e), Vh = Ct({
  file: ee().min(1).describe("Path relative to the repository root"),
  line: kn().int().min(1).optional(),
  symbol: ee().min(1).optional()
}), Yh = Zs(ee().min(J.dataKey.min).max(J.dataKey.max), Ks([ee().max(J.valueText.hard), kn(), Ke()])).meta({ maxProperties: J.dataEntries.hard }), Zv = Ae(qe), xe = {
  note: Pe(J.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: Ot(Vh).max(J.refEntries.hard).optional(),
  data: Yh.optional(),
  change: Zv.optional().describe("What the work did to this object")
}, ke = Pe(J.label.hard), Js = Pe(J.sublabel.hard), Dv = Ct({
  status: Ae(hn).nullable().optional(),
  badge: Pe(J.badge.hard).nullable().optional(),
  label: ke.nullable().optional(),
  sublabel: Js.nullable().optional()
}), Fv = Ct({
  at: we,
  text: Pe(J.calloutText.hard)
}), Wv = {
  say: Pe(J.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: Pe(J.part.hard).optional().describe("Starts a chapter with this title"),
  title: Pe(J.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: Ot(we).optional(),
  hide: Ot(we).optional(),
  set: Zs(we, Dv).optional(),
  mark: Zs(we, Ae(Nv)).optional(),
  camera: Ks([hs("all"), Ot(we).min(1)]).optional(),
  focus: Ot(we).min(1).optional(),
  pulse: Ot(we).optional(),
  callout: Ot(Fv).max(J.calloutsPerStep.hard).optional()
}, sa = Pe(J.sceneTitle.hard), Xh = Pe(J.summary.hard);
function Qs(e, t, n) {
  const s = Ct({ ...Wv, ...n });
  return Ct({
    version: hs(1).optional(),
    id: Ft.optional(),
    template: hs(e),
    title: sa,
    summary: Xh.optional(),
    ...t,
    steps: Ot(s).min(J.stepsHard.min).max(J.stepsHard.max)
  });
}
const cl = Ct({
  version: hs(1),
  title: sa,
  scenes: Ot(Ns()).min(J.scenesHard.min).max(J.scenesHard.max)
}), hl = ol({
  version: hs(1).optional(),
  id: Ft.optional(),
  template: ee(),
  title: sa,
  summary: Xh.optional(),
  steps: Ot(
    ol({
      say: Pe(J.say.hard).optional(),
      part: Pe(J.part.hard).optional(),
      title: Pe(J.stepTitle.hard).optional()
    })
  ).min(J.stepsHard.min).max(J.stepsHard.max)
});
function Wn(e) {
  return /^[aeiou]/.test(e) ? `an ${e}` : `a ${e}`;
}
function Ds(e) {
  return `${e[0]?.toUpperCase() ?? ""}${e.slice(1)}`;
}
function T(e) {
  return JSON.stringify(e);
}
function kt(e) {
  return e.map(T).join(", ");
}
function In(e, t, n = `${t}s`) {
  return `${e} ${e === 1 ? t : n}`;
}
function Gv(e, t) {
  if (e === t) return 0;
  const n = e.length + 1, s = t.length + 1;
  let o = new Array(s), i = new Array(s);
  for (let r = 0; r < s; r++) o[r] = r;
  for (let r = 1; r < n; r++) {
    i[0] = r;
    for (let a = 1; a < s; a++) {
      const l = e[r - 1] === t[a - 1] ? 0 : 1;
      i[a] = Math.min((o[a] ?? 0) + 1, (i[a - 1] ?? 0) + 1, (o[a - 1] ?? 0) + l);
    }
    [o, i] = [i, o];
  }
  return o[s - 1] ?? 0;
}
function Hv(e, t) {
  let n, s = 1 / 0;
  const o = e.toLowerCase();
  for (const r of t) {
    const a = Gv(o, r.toLowerCase());
    a < s && (s = a, n = r);
  }
  if (n === void 0) return;
  const i = Math.max(2, Math.ceil(e.length / 3));
  if (s <= i || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function ae(e, t) {
  const n = Hv(e, t);
  return n === void 0 ? void 0 : `Did you mean ${T(n)}?`;
}
function Pi(e) {
  return e === null ? "null" : Array.isArray(e) ? "an array" : typeof e == "string" ? `the text ${T(e.length > 40 ? `${e.slice(0, 40)}…` : e)}` : typeof e == "number" ? `the number ${String(e)}` : typeof e == "boolean" ? `the value ${String(e)}` : typeof e == "object" ? "an object" : "nothing";
}
function vi(e) {
  if (!Number.isFinite(e)) return String(e);
  const t = String(e), n = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(t);
  if (!n) return t;
  const s = n[1] ?? "", o = `${n[2] ?? ""}${n[3] ?? ""}`, i = Number(n[4]) - (n[3]?.length ?? 0);
  if (i >= 0) return `${s}${o}${"0".repeat(i)}`;
  const r = o.length + i;
  return r > 0 ? `${s}${o.slice(0, r)}.${o.slice(r)}` : `${s}0.${"0".repeat(-r)}${o}`;
}
function Fs(e) {
  return typeof e != "object" || e === null ? void 0 : e._zod?.def;
}
function Rs(e) {
  let t = e;
  for (let n = 0; n < 20; n++) {
    const s = Fs(t);
    if (!s) return t;
    if (s.type === "optional" || s.type === "nullable" || s.type === "default" || s.type === "readonly" || s.type === "catch")
      t = s.innerType;
    else if (s.type === "lazy" && s.getter)
      t = s.getter();
    else if (s.type === "pipe")
      t = s.in;
    else
      return t;
  }
  return t;
}
function ul(e, t) {
  const n = Fs(e);
  if (n?.type !== "union" || !n.options) return e;
  for (const s of n.options) {
    const o = Rs(s), i = Fs(o);
    if (i?.type === "object" && typeof t == "object" && t !== null && !Array.isArray(t) || i?.type === "array" && Array.isArray(t)) return o;
  }
  return e;
}
function Bv(e, t, n) {
  let s = Rs(e), o = n;
  for (const i of t) {
    s = Rs(ul(s, o));
    const r = Fs(s);
    if (!r) return;
    if (r.type === "object" && r.shape && typeof i == "string")
      s = r.shape[i];
    else if (r.type === "array" && typeof i == "number")
      s = r.element;
    else if (r.type === "record")
      s = r.valueType;
    else
      return;
    o = qh(o, [i]), s = Rs(s);
  }
  return Rs(ul(s, o));
}
function Uv(e, t, n) {
  const s = Fs(Bv(e, t, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function qh(e, t) {
  let n = e;
  for (const s of t) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function cr(e) {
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
function Vv(e) {
  for (let t = e.length - 1; t >= 0; t--) {
    const n = e[t];
    if (typeof n == "string") return n;
  }
  return "value";
}
function dl(e) {
  const t = [];
  for (const s of e) {
    const o = s[0];
    o && (o.code === "invalid_type" ? t.push(cr(o.expected)) : o.code === "invalid_value" && t.push(o.values.map((i) => JSON.stringify(i)).join(" or ")));
  }
  const n = [...new Set(t)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function Yv(e) {
  const t = e.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${T(t === "" ? "node-1" : t)}.`;
}
const Xv = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function yi(e, t, n, s, o = []) {
  for (const i of e) {
    const r = [...o, ...i.path];
    qv(i, r, t, n, s);
  }
}
function qv(e, t, n, s, o) {
  const i = qh(s, t), r = Vv(t);
  switch (e.code) {
    case "unrecognized_keys": {
      const a = Uv(n, t, s);
      for (const l of e.keys) {
        const h = ae(l, a) ?? (a.length > 0 ? `Allowed fields here: ${kt(a)}.` : void 0);
        o.error([...t, l], `Unknown field ${T(l)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      i === void 0 ? o.error(t, `Missing required field ${T(r)}.`, `Add ${T(r)} as ${cr(e.expected)}.`) : o.error(t, `Expected ${cr(e.expected)}, got ${Pi(i)}.`);
      return;
    }
    case "invalid_value": {
      const a = e.values.map((h) => JSON.stringify(h));
      if (i === void 0) {
        o.error(t, `Missing required field ${T(r)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const c = [typeof i == "string" ? ae(i, e.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(t, `${Ds(Pi(i))} is not allowed for ${T(r)}.`, c);
      return;
    }
    case "too_small": {
      e.origin === "string" ? o.error(t, `${T(r)} must not be empty.`) : e.origin === "array" || e.origin === "set" ? o.error(t, `${T(r)} needs at least ${String(e.minimum)} ${Number(e.minimum) === 1 ? "entry" : "entries"}.`, Xv[r]) : o.error(t, `${T(r)} must be at least ${String(e.minimum)}.`);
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
      e.format === "regex" && typeof i == "string" ? o.error(t, `${T(i)} is not a valid id.`, Yv(i)) : o.error(t, `${T(r)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = e.errors.find((l) => l.some((c) => c.path.length > 0));
      if (a && i !== void 0 && typeof i == "object") {
        yi(a, n, s, o, t);
        return;
      }
      i === void 0 ? o.error(t, `Missing required field ${T(r)}.`, `Use ${dl(e.errors)}.`) : o.error(t, `${Ds(Pi(i))} is not allowed for ${T(r)}.`, `Use ${dl(e.errors)}.`);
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
function Kv(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e) && Object.prototype.hasOwnProperty.call(e, "scenes");
}
function fl(e) {
  return Object.prototype.hasOwnProperty.call(e, "scenes");
}
function fo(e) {
  return [.../* @__PURE__ */ new Set([...e.drawn.keys(), ...e.named])];
}
function Kh(e, t, n, s) {
  if (typeof e != "object" || e === null || Array.isArray(e)) {
    t.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = e, i = o.template;
  if (i === void 0) {
    t.error(["template"], 'Missing required field "template".', `Use one of: ${kt(fo(s))}.`);
    return;
  }
  if (typeof i != "string") {
    t.error(["template"], '"template" must be text.', `Use one of: ${kt(fo(s))}.`);
    return;
  }
  !n && o.version === void 0 && t.error(["version"], 'Missing required field "version".', 'Add "version": 1.');
  const r = s.drawn.get(i);
  if (r) {
    const l = t.errors.length, c = r.validate(e, { sink: t, inDeck: n });
    return c && t.errors.length === l ? c : void 0;
  }
  if (s.named.includes(i)) {
    t.warn(
      ["template"],
      `The template ${T(i)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${kt([...s.drawn.keys()])}.`
    );
    const l = hl.safeParse(e);
    if (!l.success) {
      yi(l.error.issues, hl, e, t);
      return;
    }
    return { ...l.data, version: 1 };
  }
  const a = ae(i, fo(s));
  t.error(["template"], `Unknown template ${T(i)}.`, `${a ? `${a} ` : ""}Templates: ${kt(fo(s))}.`);
}
function Jv(e) {
  const { version: t, ...n } = e;
  return { version: 1, ...n };
}
function Qv(e, t, n) {
  const s = cl.safeParse(e);
  if (!s.success && (yi(s.error.issues, cl, e, t), !Array.isArray(e.scenes)))
    return;
  const o = Array.isArray(e.scenes) ? e.scenes : [];
  o.length > J.scenesRecommended && t.warn(["scenes"], `The deck has ${String(o.length)} scenes; up to ${String(J.scenesRecommended)} reads best.`);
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
    const h = Kh(a, c, !0, n);
    h && r.push(Jv(h));
  }), !(t.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: r };
}
function ty(e, t) {
  const n = new Dr();
  let s;
  try {
    Kv(e) ? s = Qv(e, n, t) : s = Kh(e, n, !1, t);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class ey {
  constructor(t, n) {
    this.value = t, this.isDeck = fl(t);
    const s = fl(t) ? t.scenes : [t];
    this.title = t.title;
    let o = 0;
    s.forEach((i, r) => {
      const a = n(i), l = { index: r, scene: i, engine: a, first: o };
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
    const n = this.flat[t];
    if (!n) throw new RangeError(`Step ${String(t)} is out of range.`);
    return n;
  }
  sceneOf(t) {
    if (t < 0) {
      const n = this.scenes[0];
      if (!n) throw new RangeError("The program has no scenes.");
      return n;
    }
    return this.at(t).scene;
  }
  seeds(t) {
    const n = this.at(t), s = n.scene.engine.seeds(n.step);
    return n.step === 0 && n.scene.index > 0 && s.push({ id: "scene", kind: "scene", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } }), s;
  }
  timeline(t, n, s = "full") {
    const o = { motion: s, kinds: this.at(t).scene.engine.kinds };
    return n && (o.retiming = n), Xc(this.seeds(t), o);
  }
  stepInfo(t, n) {
    const s = this.at(t), o = s.scene.scene.steps;
    let i = null;
    for (let l = s.step; l >= 0; l--) {
      const c = o[l]?.part;
      if (c !== void 0) {
        i = c;
        break;
      }
    }
    const r = o[s.step], a = this.timeline(t, n);
    return {
      index: t,
      sceneId: s.scene.scene.id ?? null,
      sceneTitle: s.scene.scene.title,
      step: s.step,
      part: i,
      chapterStart: r?.part !== void 0,
      title: r?.title ?? null,
      say: r?.say ?? null,
      actions: a.actions,
      minMs: a.runEnd
    };
  }
}
function ny(e, t) {
  const n = e.width > ge.width, s = e.height > ge.height;
  if (!n && !s) return;
  const o = Math.ceil(e.width), i = Math.ceil(e.height), r = [n ? `${String(o)} label sizes wide (the budget is ${String(ge.width)})` : "", s ? `${String(i)} label sizes high (the budget is ${String(ge.height)})` : ""].filter(Boolean).join(" and "), a = [n ? e.narrower : "", s ? e.lower : ""].filter(Boolean).join(" ");
  t.warn([], `At "all" the picture would be ${r}, so its text would be drawn under ${String(ge.text)} px in a picture of ${ge.picture}.`, a);
}
function to(e) {
  return {
    name: e.name,
    summary: e.summary,
    example: e.example,
    schema: e.schema,
    css: e.css ?? "",
    validate(t, n) {
      const s = e.schema.safeParse(t);
      if (!s.success) {
        yi(s.error.issues, e.schema, t, n.sink);
        return;
      }
      const o = e.normalise(s.data), i = n.sink.errors.length;
      if (e.check(s.data, o, n), n.sink.errors.length > i) return;
      const r = e.size?.(o) ?? null;
      return r && ny(r, n.sink), o;
    },
    engine(t) {
      return e.engine(t);
    }
  };
}
function Ht(e, t, n, s, o) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && e.warn(t, `${o} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function me(e, t, n) {
  if (Ht(e, [...t, "label"], n.label, J.label, "The label"), Ht(e, [...t, "sublabel"], n.sublabel, J.sublabel, "The sublabel"), Ht(e, [...t, "note"], n.note, J.note, "The note"), n.ref && n.ref.length > J.refEntries.recommended && e.warn([...t, "ref"], `${String(n.ref.length)} code references; up to ${String(J.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > J.dataEntries.hard ? e.error([...t, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(J.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > J.dataEntries.recommended && e.warn([...t, "data"], `"data" has ${String(s.length)} entries; up to ${String(J.dataEntries.recommended)} reads best.`);
    for (const [o, i] of s) {
      const r = String(i);
      r.length > J.valueText.hard ? e.error([...t, "data", o], `The value of ${T(o)} is ${String(r.length)} characters long as text; the limit is ${String(J.valueText.hard)}.`, "Shorten the value.") : r.length > J.valueText.recommended && e.warn([...t, "data", o], `The value of ${T(o)} is ${String(r.length)} characters long; up to ${String(J.valueText.recommended)} reads best.`);
    }
  }
}
function sy(e, t, n) {
  Ht(e, [...t, "say"], n.say, J.say, '"say"'), Ht(e, [...t, "part"], n.part, J.part, '"part"'), Ht(e, [...t, "title"], n.title, J.stepTitle, "The title");
  for (const [o, i] of Object.entries(n.set ?? {}))
    Ht(e, [...t, "set", o, "badge"], i.badge, J.badge, "The badge"), Ht(e, [...t, "set", o, "label"], i.label, J.label, "The label"), Ht(e, [...t, "set", o, "sublabel"], i.sublabel, J.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > J.calloutsPerStep.recommended && e.warn([...t, "callout"], `${String(s.length)} callouts in one step; up to ${String(J.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, i) => Ht(e, [...t, "callout", i, "text"], o.text, J.calloutText, "The callout text"));
}
function eo(e, t, n) {
  const s = n ? J.stepsInDeckRecommended : J.stepsRecommended;
  (t < s.min || t > s.max) && e.warn(["steps"], `The scene has ${String(t)} ${t === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function oy(e) {
  const t = [];
  let n = e[0], s = n;
  const o = () => {
    n === void 0 || s === void 0 || t.push(n === s ? `steps[${String(n)}]` : `steps[${String(n)}] to steps[${String(s)}]`);
  };
  for (let i = 1; i < e.length; i++) {
    const r = e[i];
    r === void 0 || s === void 0 || (r === s + 1 || (o(), n = r), s = r);
  }
  return o(), t.length <= 1 ? t[0] ?? "" : `${t.slice(0, -1).join(", ")} and ${t[t.length - 1] ?? ""}`;
}
function Ce(e, t, n, s, o, i = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? e.error(t, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, i) : n > s.recommended && e.warn(t, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`);
}
function iy(e, t) {
  return `${e}->${t}`;
}
function ry(e, t, n, s = "edge", o = "edges") {
  const i = /* @__PURE__ */ new Map();
  n.forEach((r, a) => {
    const l = `${r.from}\0${r.to}`;
    i.set(l, [...i.get(l) ?? [], a]);
  });
  for (const r of i.values())
    if (!(r.length < 2))
      for (const a of r) {
        const l = n[a];
        !l || l.id !== void 0 || e.error(
          [...t, o, a, "id"],
          `Several ${s}s go from ${T(l.from)} to ${T(l.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${T(`${l.from}-${l.to}-${String(r.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function ay(e) {
  return {
    hidden: e.hidden,
    status: "idle",
    badge: null,
    label: e.label,
    sublabel: e.sublabel,
    mark: e.change
  };
}
function ly(e) {
  const t = /* @__PURE__ */ new Map();
  for (const [n, s] of e) t.set(n, { ...s });
  return t;
}
function cy(e, t, n) {
  for (const s of t ?? []) {
    const o = e.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = e.get(s);
    o && (o.hidden = !0);
  }
}
function hy(e, t) {
  if (t)
    for (const [n, s] of Object.entries(t)) {
      const o = e.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function pl(e, t) {
  const n = [], s = /* @__PURE__ */ new Set([e]), o = [...t.containers(e)];
  for (; o.length > 0; ) {
    const i = o.shift();
    s.has(i) || (s.add(i), n.push(i), o.push(...t.containers(i)));
  }
  return n;
}
function Jh(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  if (e === null) {
    for (const l of t.ids()) s.set(l, "normal");
    return s;
  }
  const o = new Set(e), i = /* @__PURE__ */ new Set();
  for (const l of t.ids())
    (o.has(l) || pl(l, t).some((c) => o.has(c))) && i.add(l);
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
    if (n.has(l))
      for (const c of pl(l, t)) a.add(c);
  for (const l of t.ids()) s.set(l, r.has(l) || a.has(l) ? "focused" : "dimmed");
  return s;
}
const uy = ["status", "badge", "label", "sublabel"];
class gl {
  constructor(t, n, s) {
    this.index = t, this.containersOf = n, this.dynamic = s;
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
      for (const n of this.index.objects.values())
        for (const s of this.containersOf(n.id)) this.partsOf.set(s, [...this.partsOf.get(s) ?? [], n.id]);
    }
    return this.partsOf.get(t) ?? [];
  }
}
function Vo(e, t, n, s = (o) => e.containers(o)) {
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set(), r = (l) => {
    const c = o.get(l);
    if (c !== void 0) return c;
    const h = e.get(l), u = t.get(l);
    if (!h || !u || i.has(l)) return !1;
    i.add(l);
    let d = !u.hidden;
    d && n && (d = n(l));
    for (const f of s(l)) {
      if (!d) break;
      e.get(f) && (d = r(f));
    }
    return d && h.ends && (d = r(h.ends[0]) && r(h.ends[1])), i.delete(l), o.set(l, d), d;
  }, a = /* @__PURE__ */ new Set();
  for (const l of e.ids()) r(l) && a.add(l);
  return a;
}
function Qh(e, t, n) {
  const s = t.containers;
  if (!s) return new gl(e, (i) => e.containers(i), !1);
  const o = /* @__PURE__ */ new Map();
  return new gl(
    e,
    (i) => {
      let r = o.get(i);
      return r || (r = s(i, n) ?? e.containers(i), o.set(i, r)), r;
    },
    !0
  );
}
function dy(e, t, n) {
  const s = n.region?.(e, t) ?? null;
  return s || (e === "all" ? { kind: "all" } : { kind: "ids", ids: [...e] });
}
function ml(e) {
  return { status: e.status, badge: e.badge, label: e.label, sublabel: e.sublabel };
}
function fy(e, t) {
  e.status = t.status, e.badge = t.badge, e.label = t.label, e.sublabel = t.sublabel;
}
function py(e, t, n) {
  const s = e, o = (d, f, p, g, m, b, x) => {
    const w = n.gate ? (P) => n.gate(P, g) : null, v = Qh(s, n, g), y = (P) => v.containers(P), M = Vo(e, f, w, y), E = w ? Vo(e, f, null, y) : M, _ = n.drawn, R = _ ? new Set([...M].filter((P) => _(P, g, M))) : M, O = b?.focus ? [...b.focus] : null;
    return {
      index: d,
      objects: f,
      visible: M,
      placed: E,
      drawn: R,
      graph: v,
      set: p,
      camera: m,
      region: dy(m, g, n),
      focus: O,
      emphasis: Jh(O, v, M),
      title: b?.title ?? null,
      pulse: [...new Set(b?.pulse ?? [])],
      callouts: (b?.callout ?? []).map((P) => ({ at: P.at, text: P.text })),
      lasting: g,
      moment: n.moment(b, { index: d, lasting: g, visible: M, drawn: R, objects: f, previous: x })
    };
  }, i = /* @__PURE__ */ new Map();
  for (const d of e.objects.values()) i.set(d.id, ay(d));
  let r = /* @__PURE__ */ new Map();
  for (const [d, f] of i) r.set(d, ml(f));
  let a = /* @__PURE__ */ new Map(), l = n.initial(), c = "all", h = i;
  const u = [o(-1, i, a, l, c, null, null)];
  return t.forEach((d, f) => {
    h = ly(h);
    for (const [g, m] of h) {
      const b = r.get(g);
      b && fy(m, b);
    }
    const p = l;
    l = n.lasting(p, d, h, f), r = /* @__PURE__ */ new Map();
    for (const [g, m] of h) r.set(g, ml(m));
    if (cy(h, d.show, d.hide), d.set) {
      a = new Map([...a].map(([g, m]) => [g, { ...m }]));
      for (const [g, m] of Object.entries(d.set)) {
        if (!e.get(g)) continue;
        let x = a.get(g) ?? {};
        for (const w of uy) {
          const v = m[w];
          v !== void 0 && (v === null ? x = Object.fromEntries(Object.entries(x).filter(([y]) => y !== w)) : x[w] = v);
        }
        Object.keys(x).length > 0 ? a.set(g, x) : a.delete(g);
      }
    }
    for (const [g, m] of h) {
      const b = a.get(g);
      b && (b.status !== void 0 && (m.status = b.status), b.badge !== void 0 && (m.badge = b.badge), b.label !== void 0 && (m.label = b.label), b.sublabel !== void 0 && (m.sublabel = b.sublabel));
    }
    hy(h, d.mark), d.camera !== void 0 ? c = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, l) && (c = "all"), u.push(o(f, h, a, l, c, d, u[u.length - 1] ?? null));
  }), u;
}
function po(e, t, n) {
  const s = 1 - n;
  return 3 * s * s * n * e + 3 * s * n * n * t + n * n * n;
}
function gy(e, t, n) {
  const s = 1 - n;
  return 3 * s * s * e + 6 * s * n * (t - e) + 3 * n * n * (1 - t);
}
function my(e, t, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let i = o;
    for (let r = 0; r < 8; r++) {
      const a = po(e, n, i) - o;
      if (Math.abs(a) < 1e-7) break;
      const l = gy(e, n, i);
      if (Math.abs(l) < 1e-6) break;
      i -= a / l;
    }
    if (!(i >= 0 && i <= 1) || Math.abs(po(e, n, i) - o) > 1e-5) {
      let r = 0, a = 1;
      i = o;
      for (let l = 0; l < 40; l++) {
        const c = po(e, n, i);
        if (Math.abs(c - o) < 1e-7) break;
        c < o ? r = i : a = i, i = (r + a) / 2;
      }
    }
    return po(t, s, i);
  };
}
const be = my(0.42, 0, 0.58, 1);
function by(e, t) {
  return e.length === t.length && e.every((n, s) => n === t[s]);
}
function tu(e, t, n) {
  if (!e.index.get(t) || n > 32) return { kind: "own", id: t };
  if (e.gate && e.gate(t, e.prev.lasting) !== e.gate(t, e.cur.lasting)) return { kind: "template" };
  const o = e.prev.graph.containers(t), i = e.cur.graph.containers(t);
  if (!by(o, i)) return { kind: "template" };
  for (const r of i)
    if (e.index.get(r) && e.prev.visible.has(r) !== e.cur.visible.has(r))
      return tu(e, r, n + 1);
  return { kind: "own", id: t };
}
function oa(e, t, n = 0) {
  if (e.prev.visible.has(t) === e.cur.visible.has(t)) return { kind: "template" };
  const s = e.drawn;
  if (s && (!s(t, e.prev.lasting, e.prev.visible) || !s(t, e.cur.lasting, e.cur.visible))) return { kind: "template" };
  const o = e.index.get(t)?.ends;
  if (o && n < 8) {
    for (const i of o)
      if (e.prev.visible.has(i) !== e.cur.visible.has(i) && !(!e.prev.drawn.has(i) && !e.cur.drawn.has(i)) && oa(e, i, n + 1).kind === "template")
        return { kind: "template" };
  }
  return tu(e, t, 0);
}
function vy(e, t) {
  const n = e?.indexOf(t) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Ai(e) {
  return [...new Set(e ?? [])];
}
function yy(e, t) {
  for (const [n, s] of t.emphasis)
    if (s === "dimmed" != (e.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function wy(e, t) {
  const { index: n, prev: s, cur: o } = e, i = [], r = (c) => n.order(c), a = { at: "t0", duration: zt.main }, l = { at: "t0", duration: zt.short };
  for (const c of n.objects.values()) {
    if (s.drawn.has(c.id) === o.drawn.has(c.id)) continue;
    const h = oa(e, c.id);
    if (h.kind !== "own" || h.id !== c.id) continue;
    const u = o.drawn.has(c.id), d = u ? "appear" : "disappear";
    i.push({ id: `${d}:${c.id}`, kind: d, targets: [c.id], stepOrder: vy(u ? t.show : t.hide, c.id), sceneOrder: c.order, timing: a });
  }
  if (Object.keys(t.set ?? {}).forEach((c, h) => i.push({ id: `set:${c}`, kind: "set", targets: [c], stepOrder: h, sceneOrder: r(c), timing: a, waitFor: c })), Object.keys(t.mark ?? {}).forEach((c, h) => i.push({ id: `mark:${c}`, kind: "mark", targets: [c], stepOrder: h, sceneOrder: r(c), timing: a, waitFor: c })), yy(s, o) && i.push({ id: "focus", kind: "focus", targets: Ai(t.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Ai(t.pulse).forEach((c, h) => i.push({ id: `pulse:${c}`, kind: "pulse", targets: [c], stepOrder: h, sceneOrder: r(c), timing: l, waitFor: c })), (t.callout ?? []).forEach((c, h) => i.push({ id: `callout:${String(h)}`, kind: "callout", targets: [c.at], stepOrder: h, sceneOrder: r(c.at), timing: l })), t.title !== void 0 && i.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: l }), !Jd(s.region, o.region)) {
    const c = o.region, h = c.kind === "ids" ? Ai(c.ids) : c.kind === "open" ? [c.id] : [];
    i.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return i;
}
function Eo(e, t) {
  return e.emphasis.get(t) === "dimmed" ? 1 : 0;
}
function xy(e, t, n) {
  if (t < e) return null;
  if (n === "reduced") return { phase: 1, opacity: vt((t - e) / zt.reduced), still: !0 };
  const s = t - e, o = s % zt.loop / zt.loop, i = s < zt.loop ? vt(s / zt.short) : 1;
  return { phase: o, opacity: i, still: !1 };
}
function ky(e) {
  const { index: t, prev: n, cur: s, timeline: o, motion: i } = e, r = Math.max(0, e.t), a = (u) => Qt(o.byId.get(u), r), l = Dn(r, i), c = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const u of t.objects.values()) {
    const d = u.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const g = n.drawn.has(d), m = s.drawn.has(d);
    let b = m ? 1 : 0, x = null;
    if (g !== m) {
      x = m ? "appear" : "disappear";
      const E = oa(e, d), _ = E.kind === "template" ? e.carried(d, m) : a(`${m ? "appear" : "disappear"}:${E.id}`);
      b = m ? _ : 1 - _;
    }
    const w = (E, _) => {
      const R = o.byId.get(E === "mark" ? `mark:${d}` : `set:${d}`), O = E === "mark" || n.set.get(d)?.[E] !== s.set.get(d)?.[E];
      if (R && (O || !_)) return Qt(R, r);
      if (!_) return 1;
      const P = e.carries?.(d, E);
      return P ? Qt(o.byId.get(P), r) : R ? Qt(R, r) : 1;
    }, v = [];
    n.pulse.includes(d) && l > 0 && v.push({ phase: 0.35, opacity: l, still: !0 });
    const y = o.byId.get(`pulse:${d}`);
    if (y) {
      const E = xy(y.start, r, i);
      E && v.push(E);
    }
    const M = !g && m ? Eo(s, d) : At(Eo(n, d), Eo(s, d), c);
    h.set(d, {
      id: d,
      visible: b,
      entering: b > 0 && b < 1 ? x : null,
      dim: M,
      status: Te(f.status, p.status, w("status", f.status !== p.status)),
      badge: Te(f.badge, p.badge, w("badge", f.badge !== p.badge)),
      label: Te(f.label, p.label, w("label", f.label !== p.label)),
      sublabel: Te(f.sublabel, p.sublabel, w("sublabel", f.sublabel !== p.sublabel)),
      mark: Te(f.mark, p.mark, w("mark", f.mark !== p.mark)),
      pulses: v
    });
  }
  return h;
}
function $y(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of e.index.objects.values()) {
    const i = t.objects.get(o.id);
    i && s.set(o.id, {
      id: o.id,
      visible: t.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: Eo(t, o.id),
      status: Te(i.status, i.status, 1),
      badge: Te(i.badge, i.badge, 1),
      label: Te(i.label, i.label, 1),
      sublabel: Te(i.sublabel, i.sublabel, 1),
      mark: Te(i.mark, i.mark, 1),
      pulses: t.pulse.includes(o.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function My(e, t, n, s, o) {
  const i = (d) => Qt(n.byId.get(d), s), r = Dn(s, o), a = [];
  if (e.title !== null && r > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: r }), t.title !== null) {
    const d = i("title");
    d > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: d });
  }
  const l = [];
  r > 0 && e.callouts.forEach((d, f) => l.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: r })), t.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || l.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: Qt(p, s) });
  });
  const c = n.byId.get("camera"), h = Qt(c, s), u = o === "reduced" ? { from: e.region, to: t.region, p: 1, fade: c ? h : 1 } : { from: e.region, to: t.region, p: c ? be(h) : 1, fade: 1 };
  return { titles: a, callouts: l, camera: u, sceneFade: 1 };
}
function Sy(e, t) {
  return {
    titles: e.title !== null && t > 0 ? [{ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: t }] : [],
    callouts: t > 0 ? e.callouts.map((n, s) => ({ key: `callout:${String(e.index)}:${String(s)}`, step: e.index, at: n.at, text: n.text, opacity: t })) : [],
    camera: { from: e.region, to: e.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function wi(e, t) {
  return t === "reduced" ? 0 : Math.max(0, e) % zt.loop / zt.loop;
}
function _y(e) {
  const t = [];
  return e.patch.status && t.push(e.patch.status.length === hn.length ? "status" : `status (${e.patch.status.join(", ")})`), e.patch.badge && t.push("badge"), e.patch.label && t.push("label"), e.patch.sublabel && t.push("sublabel"), t.length > 0 ? t.join(", ") : "nothing";
}
const Oy = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class Ey {
  constructor(t, n, s, o = {}) {
    this.index = t, this.states = n, this.sink = s, this.hooks = o;
  }
  index;
  states;
  sink;
  hooks;
  drawnSteps(t) {
    const n = [];
    for (const s of this.states) s.index >= 0 && s.drawn.has(t) && n.push(s.index);
    return n;
  }
  reason(t, n) {
    const s = this.index.get(t), o = n.objects.get(t);
    if (!s || !o) return "it does not exist";
    if (o.hidden) return "it is hidden";
    if (n.visible.has(t) && !n.drawn.has(t)) return this.hooks.drawnReason?.(t, n) ?? "it is not drawn at this step";
    const i = this.hooks.gateReason?.(t, n);
    if (i !== void 0) return i;
    for (const r of n.graph.containers(t)) {
      const a = this.index.get(r);
      if (a && !n.visible.has(r)) return `its ${a.type} ${T(r)} is ${n.objects.get(r)?.hidden ? "hidden" : "not visible"}`;
    }
    if (s.ends) {
      const r = s.ends.find((a) => !n.visible.has(a));
      if (r !== void 0) return `its end ${T(r)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(t) {
    const n = this.drawnSteps(t);
    if (n.length > 0) return `It is visible at ${oy(n)}.`;
    const s = this.states.every((i) => i.objects.get(t)?.hidden !== !1), o = this.hooks.gateHint?.(t);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${Ds(o)} first.` : "It is not visible at any step.";
  }
  lineHint(t) {
    const n = Oy.exec(t);
    if (!n) return;
    const [, s, o] = n;
    if (!this.index.get(s) || !this.index.get(o)) return;
    const i = this.index.linesAt(s).filter((h) => {
      const u = this.index.ends(h);
      return u !== void 0 && (u[0] === s && u[1] === o || u[0] === o && u[1] === s);
    }), r = [...this.index.types.values()].filter((h) => h.line), a = (h) => (h === void 0 ? r[0]?.noun : this.index.typeOf(h)?.noun) ?? "line";
    if (i.length === 0) return `No ${a(void 0)} joins ${T(s)} and ${T(o)}.`;
    const l = i.map((h) => {
      const u = this.index.ends(h);
      return `${T(h)} (from ${T(u?.[0] ?? "")} to ${T(u?.[1] ?? "")})`;
    }), c = a(i[0]);
    return `${i.length === 1 ? `The ${c}` : `The ${c}s`} between ${T(s)} and ${T(o)}: ${l.join(", ")}. Use ${i.length === 1 ? "its" : "one of their"} id${i.length === 1 ? "" : "s"}.`;
  }
  exists(t, n, s, o) {
    const i = this.index.get(n);
    if (!i) {
      this.sink.error(t, `No object with id ${T(n)}.`, this.lineHint(n) ?? ae(n, o ?? this.index.ids()));
      return;
    }
    const r = this.hooks.nameable?.(n, s);
    if (r !== void 0) {
      const a = typeof r == "string" ? r : r.message, l = typeof r == "string" ? void 0 : r.hint;
      this.sink.error(t, a, l ?? `Remove ${T(n)} from ${T(s)}.`);
      return;
    }
    return i;
  }
  visible(t, n, s, o) {
    const i = this.exists(t, n, o);
    if (i) {
      if (!s.drawn.has(n)) {
        this.sink.error(t, `${T(n)} is not visible at this step, so ${o === "callout" ? "a callout" : T(o)} cannot name it: ${this.reason(n, s)}.`, this.visibilityHint(n));
        return;
      }
      return i;
    }
  }
  blockedBy(t, n) {
    for (const s of n.graph.containers(t.id)) {
      const o = this.index.get(s);
      if (o && !n.placed.has(s)) return `its ${o.type} ${T(s)} is hidden`;
    }
    for (const s of t.ends ?? [])
      if (this.index.get(s) && !n.placed.has(s)) return `its end ${T(s)} is hidden`;
  }
  checkCommon(t, n) {
    const s = this.states[t], o = this.states[t + 1];
    if (!s || !o) return;
    const i = ["steps", t];
    sy(this.sink, i, n);
    const r = new Set(n.show ?? []), a = [...this.index.types.values()].filter((l) => l.hideable).map((l) => l.name);
    for (const l of ["show", "hide"])
      (n[l] ?? []).forEach((c, h) => {
        const u = [...i, l, h], d = this.exists(u, c, l);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(u, `${T(c)} is ${Wn(d.type)}, which "${l}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (l === "show") {
          s.objects.get(c)?.hidden === !1 && this.sink.warn(u, `${T(c)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, o);
          p && this.sink.error(u, `${T(c)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else r.has(c) && this.sink.error(u, `${T(c)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [l, c] of Object.entries(n.set ?? {})) {
      const h = [...i, "set", l], u = this.exists(h, l, "set"), d = u ? this.index.types.get(u.type) : void 0;
      if (!u || !d) continue;
      const f = Ds(Wn(u.type));
      for (const g of ["status", "badge", "label", "sublabel"]) {
        if (c[g] === void 0) continue;
        (g === "status" ? d.patch.status !== null : d.patch[g]) || this.sink.error([...h, g], `${f} has no ${T(g)} to set.`, `${f} accepts: ${_y(d)}.`);
      }
      const p = c.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${T(p)}.`, `${f} accepts the statuses ${kt(d.patch.status)}.`);
    }
    for (const l of Object.keys(n.mark ?? {})) this.exists([...i, "mark", l], l, "mark");
    Array.isArray(n.camera) && n.camera.forEach((l, c) => this.visible([...i, "camera", c], l, o, "camera")), (n.focus ?? []).forEach((l, c) => this.visible([...i, "focus", c], l, o, "focus")), (n.pulse ?? []).forEach((l, c) => this.visible([...i, "pulse", c], l, o, "pulse")), (n.callout ?? []).forEach((l, c) => this.visible([...i, "callout", c, "at"], l.at, o, "callout"));
  }
}
class Je {
  constructor(t, n, s) {
    this.index = t, this.steps = n, this.hooks = s, this.states = py(t, n, s), this.kinds = Wr(s.kinds ?? []);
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
    const n = this.states[t + 1];
    if (!n) throw new RangeError(`No step ${String(t)} in this scene.`);
    return n;
  }
  context(t) {
    const n = this.hooks.gate ? this.hooks.gate.bind(this.hooks) : null, s = this.hooks.drawn ? this.hooks.drawn.bind(this.hooks) : null;
    return { index: this.index, prev: this.state(t - 1), cur: this.state(t), gate: n, drawn: s };
  }
  seeds(t) {
    const n = this.steps[t];
    if (!n) throw new RangeError(`No step ${String(t)} in this scene.`);
    const s = this.context(t);
    return [...wy(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(t, n, s, o, i) {
    const r = this.context(t), a = this.hooks.carries;
    return ky({ ...r, timeline: s, t: n, motion: o, carried: i, carries: a ? (l, c) => a(l, c, r) : void 0 });
  }
  commonFrame(t, n, s, o) {
    return My(this.state(t - 1), this.state(t), s, n, o);
  }
  settled(t, n, s, o = !0) {
    const i = o ? Dn(n, s) : 0, r = this.state(t);
    return { objects: $y({ index: this.index }, r, i), common: Sy(r, i) };
  }
  refs(t) {
    return new Ey(this.index, this.states, t, this.hooks);
  }
}
class no {
  objects = /* @__PURE__ */ new Map();
  duplicates = [];
  types;
  partsOf = /* @__PURE__ */ new Map();
  linesOf = /* @__PURE__ */ new Map();
  sealed = !1;
  constructor(t) {
    this.types = new Map(t.map((n) => [n.name, n]));
  }
  add(t) {
    if (this.sealed) throw new Error("The object index is sealed.");
    const n = this.objects.get(t.id);
    if (n) {
      this.duplicates.push({ id: t.id, path: t.path, first: n.path });
      return;
    }
    this.objects.set(t.id, t);
  }
  seal() {
    this.sealed = !0;
    for (const t of this.objects.values()) {
      const n = this.types.get(t.type);
      if (n && n.line !== (t.ends !== null)) throw new Error(`The object type "${n.name}" is ${n.line ? "a line, so" : "not a line, so"} "${t.id}" must ${n.line ? "have" : "not have"} ends.`);
      for (const s of t.containers) this.partsOf.set(s, [...this.partsOf.get(s) ?? [], t.id]);
      if (t.ends)
        for (const s of new Set(t.ends)) this.linesOf.set(s, [...this.linesOf.get(s) ?? [], t.id]);
    }
    return this;
  }
  get(t) {
    return this.objects.get(t);
  }
  typeOf(t) {
    const n = this.objects.get(t);
    return n ? this.types.get(n.type) : void 0;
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
const Ty = [
  { name: "node", line: !1, hideable: !0, patch: { status: hn, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: na, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], zy = "";
function Pn(e) {
  return e ?? zy;
}
class ia {
  constructor(t) {
    this.scene = t, this.addLevel(t, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Ii(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new no(Ty);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(t, n, s, o) {
    const i = { owner: n, direction: t.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(Pn(n), i);
    const r = n === null ? [] : [n], a = { level: n, levelDepth: s, group: null, kind: null, style: null, hasInside: !1, sublabel: null, ends: null };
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
      }), i.nodes.includes(l.id) || i.nodes.push(l.id), l.inside && this.addLevel(l.inside, l.id, s + 1, [...h, "inside"]);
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
    return this.levels.get(Pn(t));
  }
  ancestors(t) {
    const n = [];
    let s = this.index.get(t)?.level ?? null, o = 0;
    for (; s !== null && o++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(t, n) {
    return [...this.edgesByPair.get(Ii(t, n)) ?? [], ...this.edgesByPair.get(Ii(n, t)) ?? []].sort((s, o) => this.index.order(s) - this.index.order(o));
  }
  nodeCount() {
    let t = 0;
    for (const n of this.index.objects.values()) n.type === "node" && t++;
    return t;
  }
}
function Ii(e, t) {
  return `${e}\0${t}`;
}
function ie(e) {
  return e.openPath[e.openPath.length - 1] ?? null;
}
function Ln(e, t, n) {
  const s = ie(n);
  if (s === null) return !1;
  const o = e.get(t);
  return o?.type === "edge" && o.level === (e.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function Ry(e, t, n) {
  const s = ie(n);
  return s === null || t === s || e.get(t)?.level === s ? !0 : Ln(e, t, n);
}
function eu(e, t) {
  return t === null || !e.get(t) ? [] : [...e.ancestors(t), t];
}
function Py(e, t, n) {
  const s = [];
  for (let o = 0; o + 1 < t.length; o++) {
    const i = t[o] ?? "", r = t[o + 1] ?? "", a = e.edgesJoining(i, r).filter((h) => n.has(h)), c = a.find((h) => e.get(h)?.ends?.[0] === i) ?? a[0] ?? null;
    s.push({ from: i, to: r, edge: c, forward: c === null ? !0 : e.get(c)?.ends?.[0] === i });
  }
  return s;
}
function bl(e, t) {
  const n = eu(e, t);
  return { open: t, openPath: n, openNodes: new Set(n) };
}
function nu(e) {
  return {
    initial: () => bl(e, null),
    lasting: (t, n) => n.open === void 0 ? t : bl(e, n.open),
    moment: (t, n) => ({
      packets: (t?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: Py(e, s.path, n.drawn),
        label: s.label ?? null,
        tone: s.tone,
        withPrevious: s.with === "previous" && o > 0
      }))
    }),
    gate: (t, n) => {
      const s = e.get(t)?.level ?? null;
      return s === null || n.openNodes.has(s);
    },
    region: (t, n) => {
      const s = n.openPath[n.openPath.length - 1];
      return t === "all" && s !== void 0 ? { kind: "open", id: s } : null;
    },
    resetsCamera: (t, n) => t.open !== n.open,
    gateReason: (t, n) => {
      const s = e.get(t)?.level ?? null;
      if (s !== null && n.visible.has(s) && !n.lasting.openNodes.has(s)) return `it is inside ${T(s)}, which is not open`;
    },
    gateHint: (t) => {
      const n = e.ancestors(t), s = n[n.length - 1];
      return s === void 0 ? void 0 : `open ${T(s)} with "open"`;
    },
    drawn: (t, n) => Ry(e, t, n),
    drawnReason: (t, n) => {
      const s = n.lasting.openPath[n.lasting.openPath.length - 1];
      return s === void 0 ? void 0 : `while ${T(s)} is open, only its inside and its own edges are drawn`;
    },
    seeds: (t) => {
      const { prev: n, cur: s } = t, o = [];
      if (n.lasting.open !== s.lasting.open) {
        const i = n.lasting.openPath.filter((a) => !s.lasting.openNodes.has(a)).reverse(), r = s.lasting.openPath.filter((a) => !n.lasting.openNodes.has(a));
        o.push({ id: "open", kind: "open", targets: [...i, ...r], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
      }
      for (const i of s.moment.packets)
        o.push({
          id: `packet:${String(i.index)}`,
          kind: "packet",
          targets: [...new Set(i.path)],
          stepOrder: i.index,
          sceneOrder: 0,
          timing: { at: "packet", duration: zt.packetPerEdge * Math.max(1, i.path.length - 1), withPrevious: i.withPrevious, arrives: i.path[i.path.length - 1] ?? null }
        });
      return o;
    }
  };
}
function Qe(e) {
  return e === null ? "at the top level" : `inside ${T(e)}`;
}
function Ay(e) {
  const t = [], n = (s, o, i, r) => {
    t.push({ level: s, owner: o, depth: i, path: r }), s.nodes.forEach((a, l) => {
      a.inside && n(a.inside, a.id, i + 1, [...r, "nodes", l, "inside"]);
    });
  };
  return n(e, null, 0, []), t;
}
function su(e, t, n) {
  ry(n, t, e.edges ?? []), e.nodes.forEach((s, o) => {
    s.inside && su(s.inside, [...t, "nodes", o, "inside"], n);
  });
}
function Iy(e, t, n) {
  for (const o of e.index.duplicates)
    n.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${nn(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of Ay(t)) {
    const i = o.level.nodes.map((a) => a.id), r = o.level.groups.map((a) => a.id);
    o.depth > J.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(J.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > J.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), Ce(n, [...o.path, "nodes"], o.level.nodes.length, J.nodesPerLevel, "nodes on one level"), Ce(n, [...o.path, "edges"], o.level.edges.length, J.edgesPerLevel, "edges on one level"), Ce(n, [...o.path, "groups"], o.level.groups.length, J.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, l) => {
      const c = [...o.path, "nodes", l];
      if (me(n, c, a), a.group !== void 0) {
        const h = e.get(a.group);
        !h || h.type !== "group" ? n.error([...c, "group"], `No group with id ${T(a.group)} ${Qe(o.owner)}.`, ae(a.group, r) ?? (r.length > 0 ? `Groups here: ${kt(r)}.` : `Add the group to "groups" ${Qe(o.owner)}.`)) : h.level !== o.owner && n.error([...c, "group"], `The group ${T(a.group)} is ${Qe(h.level)}, but this node is ${Qe(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, l) => {
      const c = [...o.path, "edges", l];
      me(n, c, a);
      for (const h of ["from", "to"]) {
        const u = a[h], d = e.get(u);
        d ? d.type !== "node" ? n.error([...c, h], `${T(u)} is ${Wn(d.type)}, not a node.`, "Edges join nodes.") : d.level !== o.owner && n.error([...c, h], `The node ${T(u)} is ${Qe(d.level)}, but this edge is ${Qe(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...c, h], `No node with id ${T(u)}.`, ae(u, i) ?? `Nodes ${Qe(o.owner)}: ${kt(i)}.`);
      }
      a.from === a.to && n.error([...c, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, l) => me(n, [...o.path, "groups", l], a));
  }
  const s = e.nodeCount();
  Ce(n, ["nodes"], s, J.nodesPerScene, "nodes in the scene, all levels together");
}
class Cy {
  constructor(t, n) {
    this.model = t, this.refs = n;
  }
  model;
  refs;
  check(t) {
    const n = this.model.scene.steps[t], s = this.refs.states[t + 1];
    if (!n || !s) return;
    const o = ["steps", t];
    if (this.refs.checkCommon(t, n), n.open !== void 0 && n.open !== null) {
      const r = [...this.model.objects.values()].filter((l) => l.hasInside).map((l) => l.id), a = this.refs.exists([...o, "open"], n.open, "open", r);
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${T(n.open)} has no "inside", so it cannot be opened.`, r.length > 0 ? `Nodes that can be opened: ${kt(r)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...o, "open"], `${T(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const i = n.send ?? [];
    i.length > J.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(i.length)} packets in one step; up to ${String(J.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), i.forEach((r, a) => this.checkPacket([...o, "send", a], r, a, s));
  }
  checkPacket(t, n, s, o) {
    const i = this.refs.sink;
    Ht(i, [...t, "label"], n.label, J.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && i.error([...t, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const r = this.model.get(n.path[0] ?? ""), a = r?.type === "node" ? r.level : void 0, l = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let c = !0;
    if (n.path.forEach((h, u) => {
      const d = [...t, "path", u], f = this.model.get(h);
      if (!f) {
        i.error(d, `No node with id ${T(h)}.`, ae(h, l)), c = !1;
        return;
      }
      if (f.type !== "node") {
        i.error(d, `${T(h)} is ${Wn(f.type)}, not a node.`, "A packet path lists nodes."), c = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        i.error(d, `${T(h)} is ${Qe(f.level)}, but the packet starts ${Qe(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), c = !1;
        return;
      }
      if (u > 0 && n.path[u - 1] === h) {
        i.error(d, `The path visits ${T(h)} twice in a row.`, "Remove the repeated id."), c = !1;
        return;
      }
      o.drawn.has(h) || (i.error(d, `${T(h)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(h, o)}.`, this.refs.visibilityHint(h)), c = !1);
    }), !!c)
      for (let h = 0; h + 1 < n.path.length; h++) {
        const u = n.path[h] ?? "", d = n.path[h + 1] ?? "", f = this.model.edgesJoining(u, d);
        f.some((p) => o.drawn.has(p)) || (f.length > 0 ? i.error([...t, "path", h + 1], `The edge between ${T(u)} and ${T(d)} is not visible at this step.`, `Show ${T(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : i.error([...t, "path", h + 1], `No edge joins ${T(u)} and ${T(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function jy(e, t, n) {
  const s = n.sink;
  su(e, [], s);
  const o = new ia(t);
  Iy(o, t, s), Ht(s, ["title"], t.title, J.sceneTitle, "The title"), Ht(s, ["summary"], t.summary, J.summary, "The summary"), eo(s, t.steps.length, n.inDeck);
  const i = new Je(o.index, t.steps, nu(o)), r = new Cy(o, i.refs(s));
  return t.steps.forEach((a, l) => r.check(l)), { model: o, states: i.states };
}
function Ly(e, t) {
  const n = 1 - t, s = n * n * n, o = 3 * n * n * t, i = 3 * n * t * t, r = t * t * t;
  return { x: s * e[0].x + o * e[1].x + i * e[2].x + r * e[3].x, y: s * e[0].y + o * e[1].y + i * e[2].y + r * e[3].y };
}
class so {
  points;
  lengths;
  length;
  constructor(t) {
    this.points = t.length > 0 ? t : [{ x: 0, y: 0 }], this.lengths = [0];
    let n = 0;
    for (let s = 1; s < this.points.length; s++) {
      const o = this.points[s - 1], i = this.points[s];
      n += Math.hypot(i.x - o.x, i.y - o.y), this.lengths.push(n);
    }
    this.length = n;
  }
  at(t) {
    const n = Math.max(0, Math.min(1, t)) * this.length;
    let s = 0, o = this.lengths.length - 1;
    for (; s < o - 1; ) {
      const u = s + o >> 1;
      (this.lengths[u] ?? 0) <= n ? s = u : o = u;
    }
    const i = this.points[s], r = this.points[o] ?? i, a = this.lengths[s] ?? 0, c = (this.lengths[o] ?? a) - a, h = c > 0 ? (n - a) / c : 0;
    return { point: { x: i.x + (r.x - i.x) * h, y: i.y + (r.y - i.y) * h }, angle: Math.atan2(r.y - i.y, r.x - i.x) };
  }
}
function ou(e, t = 16) {
  const n = [];
  return e.forEach((s, o) => {
    for (let i = o === 0 ? 0 : 1; i <= t; i++) n.push(Ly(s, i / t));
  }), n;
}
function _e(e) {
  if (e.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let t = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const i of e)
    t = Math.min(t, i.x), n = Math.min(n, i.y), s = Math.max(s, i.x + i.width), o = Math.max(o, i.y + i.height);
  return { x: t, y: n, width: s - t, height: o - n };
}
function St(e, t) {
  return { x: e.x - t, y: e.y - t, width: e.width + 2 * t, height: e.height + 2 * t };
}
function Ny(e, t) {
  let n = [e];
  for (const s of t) {
    const o = [];
    for (const i of n) {
      const r = Math.max(i.x, s.x), a = Math.max(i.y, s.y), l = Math.min(i.x + i.width, s.x + s.width), c = Math.min(i.y + i.height, s.y + s.height);
      if (l <= r || c <= a) {
        o.push(i);
        continue;
      }
      a > i.y && o.push({ x: i.x, y: i.y, width: i.width, height: a - i.y }), c < i.y + i.height && o.push({ x: i.x, y: c, width: i.width, height: i.y + i.height - c }), r > i.x && o.push({ x: i.x, y: a, width: r - i.x, height: c - a }), l < i.x + i.width && o.push({ x: l, y: a, width: i.x + i.width - l, height: c - a });
    }
    n = o;
  }
  return n;
}
function Vn(e, t) {
  const n = Math.min(e.x + e.width, t.x + t.width) - Math.max(e.x, t.x), s = Math.min(e.y + e.height, t.y + t.height) - Math.max(e.y, t.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function go(e, t, n) {
  if (e === 0) return t >= 0;
  const s = t / e;
  if (e < 0) {
    if (s > n[1]) return !1;
    s > n[0] && (n[0] = s);
  } else {
    if (s < n[0]) return !1;
    s < n[1] && (n[1] = s);
  }
  return !0;
}
const fn = [0, 1];
function ys(e, t, n, s, o) {
  const i = o.x + o.width, r = o.y + o.height;
  if (e < o.x && n < o.x || e > i && n > i || t < o.y && s < o.y || t > r && s > r) return !1;
  const a = n - e, l = s - t;
  return fn[0] = 0, fn[1] = 1, !go(-a, e - o.x, fn) || !go(a, i - e, fn) || !go(-l, t - o.y, fn) || !go(l, r - t, fn) ? !1 : fn[1] - fn[0] > 0.02;
}
const Re = { settle: 0.08, inside: 0.5, lead: 300, tail: 300, bend: 0.4, turn: 3, curve: 12, probe: 6, far: 1e9 };
function vl(e, t) {
  const n = Math.hypot(t.x - e.x, t.y - e.y);
  return n > 0 ? { x: (t.x - e.x) / n, y: (t.y - e.y) / n } : { x: 1, y: 0 };
}
function Qn(e, t) {
  const n = new so([...e]), s = n.length;
  return t ? vl(n.at(Math.max(0, s - Re.probe) / Math.max(1, s)).point, n.at(1).point) : vl(n.at(0).point, n.at(Math.min(s, Re.probe) / Math.max(1, s)).point);
}
function bn(e, t, n) {
  return Math.abs(e.x) * (t / 2) + Math.abs(e.y) * (n / 2);
}
function Zy(e, t, n, s, o) {
  const i = Math.hypot(n.x - e.x, n.y - e.y), r = Math.max(Re.bend * i, o), a = { x: e.x + t.x * r, y: e.y + t.y * r }, l = { x: n.x - s.x * r, y: n.y - s.y * r }, c = [];
  for (let h = 1; h < Re.curve; h++) {
    const u = h / Re.curve, d = 1 - u, f = d * d * d, p = 3 * d * d * u, g = 3 * d * u * u, m = u * u * u;
    c.push({ x: f * e.x + p * a.x + g * l.x + m * n.x, y: f * e.y + p * a.y + g * l.y + m * n.y });
  }
  return c;
}
function yl(e, t) {
  return t >= 2 * e ? e : Math.max(0, t - e);
}
function hr(e, t) {
  const n = vt((t + e.ein - e.a) / (2 * e.ein)), s = vt((t + e.eout - e.b) / (2 * e.eout));
  return Math.max(0, n - s);
}
function Dy(e) {
  const t = vt(e);
  return t * t * (3 - 2 * t);
}
function Fy(e, t) {
  return e.peak > 0 ? Dy(hr(e, t) / e.peak) : 0;
}
function Wy(e) {
  const { path: t, lines: n, width: s, height: o } = e;
  if (n.length === 0 || n.length !== t.length - 1) return null;
  const i = n[0], r = n[n.length - 1], a = i[0], l = Qn(i, !1), c = bn(l, s, o), h = e.room(t[0] ?? "", a, { x: -l.x, y: -l.y }), u = r[r.length - 1], d = Qn(r, !0), f = bn(d, s, o), p = e.room(t[t.length - 1] ?? "", u, d), g = yl(c, h), m = yl(f, p), b = wl(e, g, m), x = be(Re.settle), w = x * b.weighted / (1 - 2 * x), v = Math.max(0, Math.min(w, h - c - g)), y = Math.max(0, Math.min(w, p - f - m));
  return { ...v > 0 || y > 0 ? wl(e, g + v, m + y) : b, fadeIn: c - g, fadeOut: f - m };
}
function wl(e, t, n) {
  const { path: s, lines: o, width: i, height: r } = e, a = [];
  let l = 0;
  const c = (I) => {
    const D = a[a.length - 1];
    if (D) {
      const L = Math.hypot(I.x - D.x, I.y - D.y);
      if (L < 1e-6) return;
      l += L;
    }
    a.push(I);
  }, h = () => l, u = o[0], d = u[0], f = Qn(u, !1), p = bn(f, i, r);
  c({ x: d.x - f.x * t, y: d.y - f.y * t });
  const g = [], m = [];
  o.forEach((I, D) => {
    const L = I[0], nt = I[I.length - 1];
    if (D > 0) {
      const it = g[D - 1], at = Qn(I, !1), rt = Re.turn * Math.max(bn(it.d, i, r), bn(at, i, r)), ot = it.d.x * at.x + it.d.y * at.y < -0.5;
      for (const ut of Zy(it.p, it.d, L, at, ot ? rt : 0)) c(ut);
    }
    c(L), m.push({ p: L, d: Qn(I, !1), at: h() });
    for (const it of I) c(it);
    g.push({ p: nt, d: Qn(I, !0), at: h() });
  });
  const b = g[g.length - 1], x = bn(b.d, i, r);
  c({ x: b.p.x + b.d.x * n, y: b.p.y + b.d.y * n });
  const w = new so(a), v = 0, y = w.length, M = [], E = m[0];
  M.push({ node: s[0] ?? "", a: -1e9, b: E.at, ein: p, eout: p, peak: 1, first: !0, last: !1 });
  for (let I = 1; I < s.length - 1; I++) {
    const D = g[I - 1], L = m[I];
    M.push({ node: s[I] ?? "", a: D.at, b: L.at, ein: bn(D.d, i, r), eout: bn(L.d, i, r), peak: 1, first: !1, last: !1 });
  }
  M.push({ node: s[s.length - 1] ?? "", a: b.at, b: Re.far, ein: x, eout: x, peak: 1, first: !1, last: !0 });
  for (const I of M) {
    let D = 0;
    const L = Math.max(v, I.a - I.ein), nt = Math.min(y, I.b + I.eout);
    for (let it = L; it <= nt; it += 1) D = Math.max(D, hr(I, it));
    D = Math.max(D, hr(I, nt)), I.peak = D;
  }
  const _ = [];
  for (const I of M) {
    if (I.first || I.last) continue;
    const D = I.a + I.ein, L = I.b - I.eout;
    L > D && _.push({ from: D, to: L });
  }
  const R = [];
  let O = v, P = 0;
  for (const I of _)
    I.from > O && (R.push({ from: O, to: I.from, weight: 1, at: P }), P += I.from - O), R.push({ from: I.from, to: I.to, weight: Re.inside, at: P }), P += (I.to - I.from) * Re.inside, O = I.to;
  return y > O && (R.push({ from: O, to: y, weight: 1, at: P }), P += y - O), { line: w, start: v, end: y, spans: M, stretches: R, weighted: P, fadeIn: 0, fadeOut: 0 };
}
function Gy(e, t) {
  const n = vt(t) * e.weighted;
  let s = e.stretches[0];
  for (const o of e.stretches) n >= o.at - 1e-9 && (s = o);
  return s ? Math.min(s.to, s.from + (n - s.at) / s.weight) : e.start;
}
function Hy(e, t, n, s) {
  const o = Gy(e, t), i = /* @__PURE__ */ new Map();
  for (const l of e.spans) {
    let c = Fy(l, o);
    l.first && (c *= vt(n)), l.last && s < 1 && (c = vt(s)), c > (i.get(l.node) ?? 0) && i.set(l.node, c);
  }
  let r = 1;
  s < 1 ? r = 0 : (e.fadeIn > 0 && (r = Math.min(r, vt((o - e.start) / e.fadeIn))), e.fadeOut > 0 && (r = Math.min(r, vt((e.end - o) / e.fadeOut))));
  const a = e.line.length;
  return { point: e.line.at(a > 0 ? o / a : 0).point, opacity: r, lights: i };
}
function xl(e, t, n) {
  return Ln(e, t, n) ? ie(n) : null;
}
function ra(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map();
  if (ie(t) === null && ie(n) === null) return i;
  for (const r of e.objects.values()) {
    if (r.type !== "edge") continue;
    const a = xl(e, r.id, t), l = xl(e, r.id, n);
    if (a === null && l === null) continue;
    const c = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (u, d) => {
      u === null ? c.line += d : c.stubs.set(u, (c.stubs.get(u) ?? 0) + d);
    };
    a === l ? h(l, 1) : (h(a, s), h(l, o)), i.set(r.id, c);
  }
  return i;
}
function iu(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = o.byId.get("open"), h = c ? Qt(c, r) : 1, u = t.objectFrames(n, r, o, i, (v, y) => i === "reduced" ? h : vt(y ? 2 * h - 1 : 2 * h)), d = /* @__PURE__ */ new Map();
  for (const v of e.objects.values()) {
    if (!v.hasInside) continue;
    const y = a.lasting.openNodes.has(v.id), M = l.lasting.openNodes.has(v.id);
    let E = M ? 1 : 0;
    c && y !== M && (i === "reduced" ? E = M ? h : 1 - h : E = M ? be(vt(2 * h)) : 1 - be(vt(2 * h - 1))), d.set(v.id, E);
  }
  const f = c ? i === "reduced" ? 1 - h : 1 - vt(2 * h) : 0, p = c ? i === "reduced" ? h : vt(2 * h - 1) : 1, g = ra(e, a.lasting, l.lasting, f, p), m = /* @__PURE__ */ new Map(), b = [], x = [];
  for (const v of l.moment.packets) {
    const y = o.byId.get(`packet:${String(v.index)}`);
    if (!y) continue;
    const M = e.get(v.path[0] ?? "")?.level ?? null, E = { key: `packet:${String(v.index)}`, level: M, hops: v.hops, label: v.label, tone: v.tone };
    if (i === "reduced") {
      if (r < y.start) continue;
      const R = vt((r - y.start) / zt.reduced);
      b.push({ ...E, fraction: 1, opacity: R, still: !0, lead: 1, tail: 1 });
      for (const O of v.hops) O.edge !== null && m.set(O.edge, Math.max(m.get(O.edge) ?? 0, R));
      continue;
    }
    const _ = sf(o, y, r);
    _ !== null && (_ < y.duration ? b.push({ ...E, fraction: be(_ / y.duration), opacity: 1, still: !1, lead: vt(_ / Re.lead), tail: 1 }) : _ < y.duration + Re.tail && x.push({ ...E, fraction: 1, opacity: 0, still: !1, lead: 1, tail: 1 - (_ - y.duration) / Re.tail }));
  }
  let w = i === "full" && (b.length > 0 || o.packetSpan !== null || l.pulse.length > 0);
  if (i === "full" && !w) {
    for (const [v, y] of l.objects)
      if (y.status === "busy" && l.drawn.has(v)) {
        w = !0;
        break;
      }
  }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: w,
    step: n,
    t: r,
    motion: i,
    objects: u,
    open: d,
    forms: g,
    highlight: m,
    packets: b,
    landings: x,
    busyPhase: wi(r, i)
  };
}
function ur(e, t, n, s, o, i) {
  const r = t.state(n), a = t.settled(n, s, o, i), l = /* @__PURE__ */ new Map();
  for (const c of e.objects.values()) c.hasInside && l.set(c.id, r.lasting.openNodes.has(c.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: l, forms: ra(e, r.lasting, r.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], landings: [], busyPhase: 0 };
}
function By(e, t, n, s) {
  if (s === n.lasting) return n;
  const o = t.gate, i = o ? (p) => o(p, s) : null, r = Qh(e, t, s), a = (p) => r.containers(p), l = Vo(e, n.objects, i, a), c = i ? Vo(e, n.objects, null, a) : l, h = t.drawn, u = h ? new Set([...l].filter((p) => h(p, s, l))) : l, f = t.region?.(n.camera, s) ?? null ?? (n.camera === "all" ? { kind: "all" } : { kind: "ids", ids: [...n.camera] });
  return { ...n, visible: l, placed: c, drawn: u, graph: r, region: f, emphasis: Jh(n.focus, r, l), lasting: s };
}
const dr = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', ru = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', C = {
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
}, Uy = 0.31;
function Tn(e) {
  return Uy * e;
}
function fr(e) {
  return `${e.italic ? "italic " : ""}${String(e.weight)} ${String(e.size)}px ${e.family === "mono" ? ru : dr}`;
}
function au(e) {
  return /[/._#:(){}<>=@[\]]/.test(e) || /^[a-z0-9_-]+$/.test(e);
}
const Yo = "http://www.w3.org/2000/svg", kl = /* @__PURE__ */ new WeakMap();
function $(e) {
  return (Math.round(e * 100) / 100).toString();
}
function A(e, t, n) {
  let s = kl.get(e);
  s || (s = /* @__PURE__ */ new Map(), kl.set(e, s));
  const o = n === null ? null : typeof n == "number" ? $(n) : n, i = s.get(t);
  if (o === null) {
    if (i === void 0) return;
    s.delete(t), e.removeAttribute(t);
    return;
  }
  i !== o && (s.set(t, o), e.setAttribute(t, o));
}
function Z(e, t) {
  const n = t >= 0.999 ? 1 : t <= 1e-3 ? 0 : t;
  A(e, "opacity", n === 1 ? null : n), A(e, "visibility", n === 0 ? "hidden" : null);
}
function aa(e, t) {
  e.textContent !== t && (e.textContent = t);
}
function S(e, t, n = {}, s) {
  const o = e.createElementNS(Yo, t);
  for (const [i, r] of Object.entries(n)) A(o, i, r);
  return s && s.appendChild(o), o;
}
function re(e, t, n = 1) {
  const s = `translate(${$(e)} ${$(t)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
function qt(e, t, n, s) {
  const o = { d: n };
  return s && (o.class = s), S(e, "path", o, t);
}
function lu(e, t) {
  const n = S(e, "g", { class: "rv-kind" });
  switch (t) {
    case "service":
      qt(e, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), S(e, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      qt(e, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), qt(e, n, "M4.6 6.6H10");
      break;
    case "worker":
      qt(e, n, "M13 8A5 5 0 1 1 11.4 4.4"), qt(e, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      qt(e, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      S(e, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), qt(e, n, "M1.8 5.8H14.2");
      break;
    case "database":
      qt(e, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), qt(e, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      qt(e, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      S(e, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), qt(e, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      S(e, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), S(e, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), S(e, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      qt(e, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      S(e, "circle", { cx: 8, cy: 8, r: 6.2 }, n), qt(e, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      S(e, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function oo(e, t) {
  const n = S(e, "g", { class: `rv-status rv-status-${t}` }), s = [];
  switch (t) {
    case "active":
      S(e, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      S(e, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let o = 0; o < 3; o++) s.push(S(e, "circle", { cx: -6 + o * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      S(e, "circle", { r: 8, class: "rv-chip" }, n), qt(e, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      S(e, "circle", { r: 8, class: "rv-chip-strong" }, n), qt(e, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      S(e, "circle", { r: 8, class: "rv-chip" }, n), qt(e, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function an(e, t) {
  const n = S(e, "g", { class: `rv-markglyph rv-markglyph-${t}` });
  switch (t) {
    case "added":
      S(e, "circle", { r: 7.5, class: "rv-chip-accent" }, n), qt(e, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      S(e, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), qt(e, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      S(e, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), qt(e, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function Vy(e) {
  const t = S(e, "g", { class: "rv-open-sign" });
  S(e, "circle", { r: 8, class: "rv-chip" }, t);
  for (const [n, s] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    S(e, "rect", { x: n, y: s, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, t);
  return t;
}
function Yy(e) {
  const t = S(e, "g", { class: "rv-chevron" });
  return S(e, "circle", { r: 7.5, class: "rv-chip-accent" }, t), qt(e, t, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), t;
}
const Xy = 0.72, Ye = { height: 19, pad: 16, overhang: 8 };
function le(e, t) {
  return Math.ceil(t.width(e, C.badge)) + Ye.pad;
}
function jt(e, t) {
  return (e.from === t ? 1 - e.p : 0) + (e.to === t ? e.p : 0);
}
function de(e) {
  return 1 - (1 - Xy) * e.dim;
}
function Lt(e, t, n, s, o) {
  const i = Math.min(o, n / 2, s / 2);
  return `M${$(e + i)} ${$(t)}H${$(e + n - i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + n)} ${$(t + i)}V${$(t + s - i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + n - i)} ${$(t + s)}H${$(e + i)}A${$(i)} ${$(i)} 0 0 1 ${$(e)} ${$(t + s - i)}V${$(t + i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + i)} ${$(t)}Z`;
}
const Ut = {
  status: (e) => e === "busy" ? { w: 12, h: 7 } : e === "active" ? { w: 6, h: 6 } : { w: 8, h: 8 },
  mark: () => ({ w: 7.5, h: 7.5 }),
  open: { w: 8, h: 8 }
};
function cu(e, t, n, s = 1) {
  const o = n.w * s, i = n.h * s;
  return { rect: { x: e - o, y: t - i, width: 2 * o, height: 2 * i }, radius: Math.min(o, i) };
}
function Pt(e) {
  return e.from === e.to ? [[e.from, 0], [e.to, 1]] : [[e.from, 1 - e.p], [e.to, e.p]];
}
const ws = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class Ie {
  constructor(t, n, s = "rv-ring") {
    this.doc = t, this.parent = n, this.cls = s;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(t, n) {
    for (; this.paths.length < t.length; ) this.paths.push(S(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, o) => {
      const i = t[o];
      if (!i) {
        Z(s, 0);
        return;
      }
      const r = i.still ? ws.still : ws.start + ws.grow * i.phase, a = n(r);
      A(s, "d", a.d), A(s, "transform", a.transform ?? null), Z(s, (i.still ? ws.alphaStill : ws.alpha * (1 - i.phase)) * i.opacity);
    });
  }
}
class Oe {
  constructor(t, n, s, o) {
    this.doc = t, this.order = s, this.build = o, this.group = S(t, "g", {}, n);
  }
  doc;
  order;
  build;
  group;
  cache = /* @__PURE__ */ new Map();
  shown = null;
  get(t) {
    let n = this.cache.get(t);
    if (!n) {
      const s = this.build(this.doc, t);
      if (!s) return null;
      n = s;
      const o = this.order.indexOf(t);
      let i = null, r = 1 / 0;
      for (const [a, l] of this.cache) {
        const c = this.order.indexOf(a);
        c > o && c < r && (i = l.element, r = c);
      }
      this.group.insertBefore(n.element, i), this.cache.set(t, n);
    }
    return n;
  }
  draw(t, n, s) {
    A(this.group, "transform", `${re(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${$(n.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    t.from !== null && t.p < 1 && o.set(t.from, (o.get(t.from) ?? 0) + (1 - t.p)), t.to !== null && t.p > 0 && o.set(t.to, (o.get(t.to) ?? 0) + t.p);
    for (const [i, r] of this.cache) o.has(i) || Z(r.element, 0);
    this.shown = { x: n.x, y: n.y, scale: n.scale, keys: [...o.keys()] };
    for (const [i, r] of o) {
      const a = this.get(i);
      a && (Z(a.element, r), a.dots.forEach((l, c) => {
        const h = Math.sin(2 * Math.PI * (s - c * 0.16));
        A(l, "cy", s === 0 ? 0 : -1.6 * Math.max(0, h)), Z(l, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
      }));
    }
  }
  cover(t, n = 0, s = 0, o = 1) {
    const i = this.shown;
    if (!i || o <= 0) return null;
    let r = 0, a = 0;
    for (const l of i.keys) {
      if (!this.get(l)) continue;
      const c = t(l);
      c && (r = Math.max(r, c.w), a = Math.max(a, c.h));
    }
    return r > 0 && a > 0 ? cu(i.x + n, i.y + s, { w: r, h: a }, i.scale) : null;
  }
}
class un {
  constructor(t, n, s) {
    this.env = s, this.group = S(t, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const i = S(t, "g", {}, this.group), r = S(t, "rect", { class: "rv-badge-box", height: Ye.height, y: -19 / 2, rx: Ye.height / 2 }, i), a = S(t, "text", { class: "rv-badge-text", "text-anchor": "middle", y: Tn(C.badge.size) }, i);
      this.pills.push({ root: i, box: r, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  shown = null;
  draw(t, n) {
    A(this.group, "transform", re(n.x, n.y, n.scale));
    const s = [
      [t.from, t.from === t.to ? 0 : 1 - t.p],
      [t.to, t.from === t.to ? 1 : t.p]
    ], o = [];
    this.shown = { place: n, spans: o }, s.forEach(([i, r], a) => {
      const l = this.pills[a];
      if (!l) return;
      if (i === null || r <= 0) {
        Z(l.root, 0);
        return;
      }
      l.value !== i && (l.value = i, l.text.textContent = i, l.width = le(i, this.env.measure));
      const c = n.align === "end" ? Ye.overhang - l.width : -8;
      A(l.box, "x", c), A(l.box, "width", l.width), A(l.text, "x", c + l.width / 2), Z(l.root, r), o.push([c, c + l.width]);
    });
  }
  cover(t = 0, n = 0, s = 1) {
    const o = this.shown;
    if (!o || o.spans.length === 0 || s <= 0) return null;
    const { x: i, y: r, scale: a } = o.place, l = Math.min(...o.spans.map((u) => u[0])), c = Math.max(...o.spans.map((u) => u[1])), h = Ye.height * a;
    return { rect: { x: i + t + l * a, y: r + n - h / 2, width: (c - l) * a, height: h }, radius: h / 2 };
  }
}
const qy = new Set("iljtf.,;:'|!()[]{} "), Ky = new Set("mwMW@%");
function Jy(e) {
  return e === " " || qy.has(e) ? 0.3 : Ky.has(e) ? 0.86 : e >= "A" && e <= "Z" ? 0.68 : e >= "0" && e <= "9" ? 0.6 : 0.56;
}
const Ws = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * 0.62;
    let n = 0;
    for (const s of e) n += Jy(s);
    return n * t.size * (t.weight >= 600 ? 1.05 : 1);
  }
};
function Qy(e) {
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
  if (!t) return Ws;
  const n = t, s = /* @__PURE__ */ new Map();
  return {
    width(o, i) {
      const r = fr(i), a = `${r}\0${o}`, l = s.get(a);
      if (l !== void 0) return l;
      n.font = r;
      const c = n.measureText(o).width;
      return s.set(a, c), c;
    }
  };
}
const pr = /* @__PURE__ */ new WeakMap();
function tw(e) {
  const t = e.fonts;
  typeof t?.addEventListener == "function" && t.addEventListener("loadingdone", () => pr.set(e, /* @__PURE__ */ new WeakMap()));
}
function ew(e, t) {
  let n = pr.get(e);
  n || (n = /* @__PURE__ */ new WeakMap(), pr.set(e, n), tw(e));
  let s = n.get(t);
  return s || (s = /* @__PURE__ */ new Map(), n.set(t, s)), s;
}
function nw(e, t, n = /* @__PURE__ */ new Map()) {
  const s = e.createElementNS(Yo, "svg");
  s.setAttribute("class", "rv-measure"), s.setAttribute("aria-hidden", "true"), s.setAttribute("style", "position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: hidden; visibility: hidden; pointer-events: none");
  const o = /* @__PURE__ */ new Map(), i = (a, l) => {
    let c = o.get(a);
    for (c || (c = [], o.set(a, c)); c.length <= l; ) {
      const h = e.createElementNS(Yo, "text");
      h.setAttribute("style", `font: ${a}`), s.appendChild(h), c.push(h);
    }
    return c[l];
  }, r = (a, l, c, h) => {
    const u = a.getComputedTextLength();
    return !(u > 0) && c.trim() !== "" ? t.width(c, h) : (n.set(l, u), u);
  };
  return {
    element: s,
    width(a, l) {
      const c = fr(l), h = `${c}\0${a}`, u = n.get(h);
      if (u !== void 0) return u;
      if (!s.isConnected) return t.width(a, l);
      const d = i(c, 0);
      return typeof d.getComputedTextLength != "function" ? t.width(a, l) : (d.textContent = a, r(d, h, a, l));
    },
    many(a) {
      const l = new Array(a.length), c = /* @__PURE__ */ new Map();
      if (a.forEach(([p, g], m) => {
        const b = fr(g), x = `${b}\0${p}`, w = n.get(x);
        if (w !== void 0) l[m] = w;
        else {
          const v = c.get(x);
          v ? v.indices.push(m) : c.set(x, { value: p, font: g, f: b, indices: [m] });
        }
      }), c.size === 0) return l;
      const h = c.values().next().value;
      if (!(s.isConnected && typeof i(h.f, 0).getComputedTextLength == "function")) {
        for (const { value: p, font: g, indices: m } of c.values()) for (const b of m) l[b] = t.width(p, g);
        return l;
      }
      const d = /* @__PURE__ */ new Map(), f = [...c].map(([p, g]) => {
        const m = d.get(g.f) ?? 0;
        d.set(g.f, m + 1);
        const b = i(g.f, m);
        return b.textContent = g.value, { key: p, entry: g, text: b };
      });
      for (const { key: p, entry: g, text: m } of f) {
        const b = r(m, p, g.value, g.font);
        for (const x of g.indices) l[x] = b;
      }
      return l;
    }
  };
}
function hu(e, t, n) {
  return n.many ? n.many(e.map((s) => [s, t])) : e.map((s) => n.width(s, t));
}
const sw = 1.5;
function fe(e, t, n, s) {
  const o = e.split(/\s+/).filter((r) => r.length > 0);
  if (o.length === 0) return [""];
  const i = { words: o, font: t, maxWidth: n, start: 0, line: o[0], end: 1, candidates: [], lines: [] };
  for (; i.start < o.length; ) {
    if (i.end >= o.length) {
      i.lines.push(i.line);
      break;
    }
    i.candidates = uu(i), du(i, hu(i.candidates, t, s));
  }
  return i.lines;
}
function ln(e, t, n) {
  let s = 0;
  for (const o of hu(e, t, n)) s = Math.max(s, o);
  return s;
}
function gs(e, t) {
  if (!e.many) return;
  const n = [...t].filter(([s]) => s !== "");
  n.length > 0 && e.many(n);
}
function uu(e) {
  const t = [];
  let n = e.line;
  for (let s = e.end; s < e.words.length && (n = `${n} ${e.words[s]}`, t.push(n), !(Ws.width(n, e.font) > e.maxWidth * sw)); s++)
    ;
  return t;
}
function du(e, t) {
  let n = 0;
  for (; n < e.candidates.length && t[n] <= e.maxWidth; ) n++;
  return n > 0 && (e.line = e.candidates[n - 1]), e.end += n, n === e.candidates.length && e.end < e.words.length ? !1 : (e.lines.push(e.line), e.start = e.end, e.start < e.words.length && (e.line = e.words[e.start], e.end = e.start + 1), e.start >= e.words.length);
}
function la(e, t) {
  if (!e.many) return;
  const n = [];
  for (const [i, r, a] of t) {
    const l = i.split(/\s+/).filter((c) => c.length > 0);
    l.length > 0 && n.push({ words: l, font: r, maxWidth: a, start: 0, line: l[0], end: 1, candidates: [], lines: [] });
  }
  const s = [];
  let o = n;
  for (; o.length > 0; ) {
    const i = [], r = [];
    for (const c of o) {
      for (; c.start < c.words.length && c.end >= c.words.length; )
        c.lines.push(c.line), c.start = c.end;
      if (c.start >= c.words.length) {
        s.push(c);
        continue;
      }
      c.candidates = uu(c);
      for (const h of c.candidates) i.push([h, c.font]);
      r.push(c);
    }
    if (i.length === 0) break;
    const a = e.many(i);
    let l = 0;
    o = [];
    for (const c of r) {
      const h = du(c, a.slice(l, l + c.candidates.length));
      l += c.candidates.length, h ? s.push(c) : o.push(c);
    }
  }
  gs(e, s.flatMap((i) => i.lines.map((r) => [r, i.font])));
}
class Vt {
  constructor(t, n, s, o, i) {
    this.doc = t, this.font = o, this.measure = i, this.group = S(t, "g", {}, n), this.text = S(t, "text", { class: s }, this.group);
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
  set(t, n) {
    if (t !== this.current) {
      for (this.current = t, this.lines = t === null ? [] : fe(t, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(S(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, o) => aa(s, this.lines[o] ?? ""));
    }
    A(this.text, "text-anchor", n.anchor), this.spans.forEach((s, o) => {
      A(s, "x", n.x), A(s, "y", n.y + o * n.line + n.line / 2 + Tn(this.font.size));
    }), this.layout = n;
  }
  layout = null;
  strike(t, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(S(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((o, i) => {
        const r = this.widths[i] ?? 0;
        if (i >= this.lines.length || t <= 0) {
          Z(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - r / 2 : s.x - r, l = s.y + i * s.line + s.line / 2 + 0.5;
        A(o, "x1", a - 1), A(o, "x2", a + r + 1), A(o, "y1", l), A(o, "y2", l), Z(o, t);
      });
    }
  }
  opacity(t) {
    Z(this.group, t);
  }
  fill(t) {
    A(this.text, "style", t === null ? null : `fill: ${t}`);
  }
}
const Rt = { length: 8, half: 4.6, back: 1 }, mn = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function fu(e, t, n) {
  const s = (i) => ({ x: i.x + t, y: i.y + n }), o = (i) => i ? { ...i, x: i.x + t, y: i.y + n } : null;
  return {
    segments: e.segments.map((i) => i.map(s)),
    mid: s(e.mid),
    axis: e.axis,
    label: o(e.label),
    labelAside: o(e.labelAside),
    end: s(e.end),
    endDirection: e.endDirection,
    start: s(e.start)
  };
}
function ow(e) {
  const t = e.segments.map((g) => [...g]), n = t[t.length - 1], s = e.endDirection;
  n && (n[3] = { x: n[3].x - s.x * Rt.length, y: n[3].y - s.y * Rt.length }, n[2] = { x: n[2].x - s.x * Rt.length * 0.5, y: n[2].y - s.y * Rt.length * 0.5 });
  let o = "";
  t.forEach((g, m) => {
    m === 0 && (o += `M${$(g[0].x)} ${$(g[0].y)}`), o += `C${$(g[1].x)} ${$(g[1].y)} ${$(g[2].x)} ${$(g[2].y)} ${$(g[3].x)} ${$(g[3].y)}`;
  });
  const i = e.end, r = { x: i.x - s.x * (Rt.length + Rt.back), y: i.y - s.y * (Rt.length + Rt.back) }, a = { x: -s.y, y: s.x }, l = `M${$(i.x)} ${$(i.y)}L${$(r.x + a.x * Rt.half)} ${$(r.y + a.y * Rt.half)}L${$(r.x - a.x * Rt.half)} ${$(r.y - a.y * Rt.half)}Z`, c = ou(e.segments, mn.samples);
  let h = 0, u = 1 / 0;
  c.forEach((g, m) => {
    const b = Math.hypot(g.x - e.mid.x, g.y - e.mid.y);
    b < u && (u = b, h = m);
  });
  const d = c[Math.max(0, h - 1)] ?? e.mid, f = c[Math.min(c.length - 1, h + 1)] ?? e.mid, p = new so(c);
  return { samples: c, line: o, arrow: l, mid: e.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class ca {
  constructor(t, n, s, o, i, r, a, l = "rv-edge") {
    this.doc = t, this.id = s, this.route = o, this.style = i, this.labelBox = r, this.geometry = ow(o), this.root = S(t, "g", { class: l, "data-id": s }, n), this.highlight = S(t, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = S(t, "g", {}, this.root);
    for (let c = 0; c < 2; c++)
      this.lines.push({
        line: S(t, "path", { class: `rv-edge-line rv-s-${i}`, d: this.geometry.line }, this.root),
        arrow: S(t, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new Vt(t, this.root, "rv-edge-label", C.edgeLabel, a.measure)), this.extra = S(t, "g", {}, this.root), this.mark = new Oe(t, this.root, qe, (c, h) => ({ element: an(c, h), dots: [] })), this.status = new Oe(t, this.root, na, (c, h) => h === "active" ? { element: Yy(c), dots: [] } : h === "error" || h === "off" ? oo(c, h) : null);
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
    const n = this.route;
    if (!n.label || !n.labelAside) return null;
    const s = typeof t == "number" ? t : t === void 0 || t === "idle" ? 0 : 1;
    return {
      x: At(n.label.x, n.labelAside.x, s),
      y: At(n.label.y, n.labelAside.y, s),
      width: n.label.width,
      height: n.label.height
    };
  }
  covers() {
    if (this.shown <= 0) return [];
    const t = [], n = this.status.cover((o) => o === "active" ? { w: 7.5, h: 7.5 } : o === "idle" ? null : Ut.status(o)), s = this.mark.cover(Ut.mark);
    return n && t.push(n), s && t.push(s), t;
  }
  draw(t, n, s = 1) {
    const o = t.visible * de(t) * s;
    if (this.shown = o, Z(this.root, o), o <= 0) return;
    Z(this.highlight, n);
    const i = jt(t.status, "active");
    Pt(t.mark).forEach(([d, f], p) => {
      const g = this.lines[p];
      g && (g.mark !== d && (g.mark = d, A(g.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), A(g.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), A(g.line, "style", i > 0 ? `stroke-width: ${$((this.style === "data" ? mn.dataWidth : mn.width) + mn.activeExtra * i)}px` : null), Z(g.line, f), Z(g.arrow, f));
    });
    const r = jt(t.mark, "removed"), a = this.labelRect(1 - jt(t.status, "idle")), l = this.labelBox?.markRoom ?? 0;
    Pt(t.label).forEach(([d, f], p) => {
      const g = this.labels[p];
      if (!g) return;
      if (!a) {
        g.opacity(0);
        return;
      }
      const m = this.route.axis === "horizontal", b = this.labelBox?.textWidth ?? a.width, x = m ? a.x + l + (a.width - l - b) / 2 : a.x + l;
      g.set(d, { x, y: a.y, anchor: "start", width: b + 1, line: C.edgeLabel.line }), g.opacity(f), g.strike(r);
    });
    const c = a ? { x: a.x + mn.markInset, y: a.y + C.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(t.mark, { x: c.x, y: c.y, scale: a ? mn.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(t.status, { x: h.x, y: h.y, scale: mn.glyphScale, rotate: t.status.to === "active" || t.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < t.pulses.length; ) this.rings.push(S(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const u = mn.halo;
    this.rings.forEach((d, f) => {
      const p = t.pulses[f];
      if (!p) {
        Z(d, 0);
        return;
      }
      A(d, "style", `stroke-width: ${$(p.still ? u.still : u.start + u.grow * p.phase)}px`), Z(d, (p.still ? u.alphaStill : u.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const ht = {
  width: 1280,
  height: 720,
  pad: 36,
  maxScale: 1.35,
  minText: 11
}, F = {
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
function $l(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const f of e) n.set(f, []);
  for (const f of t) n.get(f.from)?.push(f);
  const s = /* @__PURE__ */ new Set(), o = /* @__PURE__ */ new Map();
  for (const f of e) {
    if (o.get(f)) continue;
    const p = [{ id: f, next: 0 }];
    for (o.set(f, 1); p.length > 0; ) {
      const g = p[p.length - 1], m = n.get(g.id) ?? [];
      if (g.next >= m.length) {
        o.set(g.id, 2), p.pop();
        continue;
      }
      const b = m[g.next++], x = o.get(b.to) ?? 0;
      x === 1 ? s.add(b.id) : x === 0 && (o.set(b.to, 1), p.push({ id: b.to, next: 0 }));
    }
  }
  const i = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const f of e)
    i.set(f, []), r.set(f, []);
  for (const f of t) {
    const [p, g] = s.has(f.id) ? [f.to, f.from] : [f.from, f.to];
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
  for (let f = 0; f < F.balancePasses; f++) {
    const p = f % 2 === 0 ? c.slice().reverse() : c;
    for (const g of p) {
      const m = r.get(g) ?? [], b = i.get(g) ?? [];
      if (m.length === 0 && b.length === 0) continue;
      const x = m.length > 0 ? Math.max(...m.map((M) => u.get(M) ?? 0)) + 1 : -1 / 0, w = b.length > 0 ? Math.min(...b.map((M) => u.get(M) ?? 0)) - 1 : 1 / 0;
      if (x > w) continue;
      const v = [...m.map((M) => (u.get(M) ?? 0) + 1), ...b.map((M) => (u.get(M) ?? 0) - 1)].sort((M, E) => M - E), y = v[Math.floor((v.length - 1) / 2)] ?? 0;
      u.set(g, Math.min(w, Math.max(x, y)));
    }
  }
  const d = Math.min(0, ...u.values());
  for (const [f, p] of u) u.set(f, p - d);
  return { rank: u, reversed: s };
}
function pu(e, t = "units") {
  const n = e.nodes.map((_) => _.id), s = new Set(n), o = new Set(e.groups.map((_) => _.id)), i = /* @__PURE__ */ new Map();
  for (const _ of e.nodes) i.set(_.id, t === "units" && _.group !== null && o.has(_.group) ? `g:${_.group}` : `n:${_.id}`);
  const r = e.edges.filter((_) => s.has(_.from) && s.has(_.to) && _.from !== _.to), a = [], l = /* @__PURE__ */ new Set();
  for (const _ of e.nodes) {
    const R = i.get(_.id);
    l.has(R) || (l.add(R), a.push(R));
  }
  const c = [];
  for (const _ of r) {
    const R = i.get(_.from), O = i.get(_.to);
    R !== O && c.push({ id: _.id, from: R, to: O });
  }
  const h = $l(a, c), u = /* @__PURE__ */ new Set();
  for (const _ of c)
    u.add(_.from), u.add(_.to);
  const d = a.filter((_) => !u.has(_));
  if (d.length > 1) {
    const _ = Math.max(0, ...[...h.rank].filter(([O]) => u.has(O)).map(([, O]) => O)) + 1, R = u.size > 0 ? _ : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((O, P) => h.rank.set(O, P % Math.max(1, R)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const _ of a) {
    const R = e.nodes.filter((L) => i.get(L.id) === _).map((L) => L.id), O = new Set(R), P = r.filter((L) => O.has(L.from) && O.has(L.to)).map((L) => ({ id: L.id, from: L.from, to: L.to })), I = $l(R, P);
    let D = 0;
    for (const L of R) {
      const nt = I.rank.get(L) ?? 0;
      p.set(L, nt), D = Math.max(D, nt);
    }
    f.set(_, D + 1);
  }
  const g = /* @__PURE__ */ new Map();
  for (const _ of a) {
    const R = h.rank.get(_) ?? 0;
    g.set(R, Math.max(g.get(R) ?? 1, f.get(_) ?? 1));
  }
  const m = /* @__PURE__ */ new Map(), b = [];
  let x = 0;
  for (const _ of [...g.keys()].sort((R, O) => R - O))
    m.set(_, x), x > 0 && b.push(x), x += g.get(_) ?? 1;
  const w = /* @__PURE__ */ new Map();
  for (const _ of n) {
    const R = i.get(_);
    w.set(_, (m.get(h.rank.get(R) ?? 0) ?? 0) + (p.get(_) ?? 0));
  }
  const v = /* @__PURE__ */ new Set();
  for (const _ of r) (w.get(_.from) ?? 0) > (w.get(_.to) ?? 0) && v.add(_.id);
  const y = Math.max(0, x - 1);
  if (t === "units") return { rank: w, reversed: v, breaks: b, maxRank: y };
  const M = /* @__PURE__ */ new Map();
  for (const _ of e.nodes) {
    if (_.group === null || !o.has(_.group)) continue;
    const R = w.get(_.id) ?? 0, O = M.get(_.group);
    M.set(_.group, O ? [Math.min(O[0], R), Math.max(O[1], R)] : [R, R]);
  }
  const E = [];
  for (let _ = 1; _ <= y; _++) [...M.values()].some(([R, O]) => R < _ && _ <= O) || E.push(_);
  return { rank: w, reversed: v, breaks: E, maxRank: y };
}
function Cn(e, t) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(e) && n(t) ? F.nodeGap : n(e) || n(t) ? (F.nodeGap + F.dummyGap) / 2 : F.dummyGap;
}
function iw(e) {
  const t = e.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(e.groups.map((k) => k.id));
  for (const { node: k, layer: j } of e.nodes) {
    const H = t ? k.height : k.width, W = { key: `n:${k.id}`, kind: "node", layer: j, c: H, m: t ? k.width : k.height, anchor: H / 2, group: k.group !== null && o.has(k.group) ? k.group : null, node: k, pos: 0, offset: 0 };
    n.push(W), s.set(W.key, W);
  }
  for (const k of e.anchors) {
    const j = Math.max(F.thin, F.corridorShare * k.corridor), H = { key: k.key, kind: "anchor", layer: k.layer, c: j, m: 0, anchor: j / 2, group: null, pos: 0, offset: 0, ...k.pin ? { pin: k.pin } : {} };
    n.push(H), s.set(H.key, H);
  }
  const i = /* @__PURE__ */ new Map();
  for (const k of n) {
    if (k.group === null) continue;
    const j = i.get(k.group);
    i.set(k.group, j ? { first: Math.min(j.first, k.layer), last: Math.max(j.last, k.layer) } : { first: k.layer, last: k.layer });
  }
  const r = Math.min(0, ...n.map((k) => k.layer));
  for (const k of e.groups)
    i.has(k.id) || (n.push({ key: `h:${k.id}:${String(r)}`, kind: "hold", layer: r, c: 0, m: 0, anchor: 0, group: k.id, pos: 0, offset: 0 }), i.set(k.id, { first: r, last: r }));
  const a = [];
  for (const k of e.edges) {
    const j = s.get(k.from), H = s.get(k.to);
    if (!j || !H || j.layer >= H.layer) continue;
    const W = k.edge, V = j.group, G = H.group, U = j.layer, dt = H.layer, pt = (U + dt) / 2;
    let It = U + 1;
    for (let Mt = U + 1; Mt < dt; Mt += 2) Math.abs(Mt - pt) < Math.abs(It - pt) && (It = Mt);
    const Gt = [j];
    let ve = null, We = null;
    const ne = Math.max(F.lineHalf, F.corridorShare * 0.5 * W.corridor);
    for (let Mt = U + 1; Mt < dt; Mt++) {
      let ce = null;
      const zn = V !== null ? i.get(V) : void 0, dn = G !== null ? i.get(G) : void 0;
      if (V !== null && V === G) ce = V;
      else {
        const $e = zn !== void 0 && Mt <= zn.last, bs = dn !== void 0 && Mt >= dn.first;
        $e && bs ? ce = Mt - U <= dt - Mt ? V : G : $e ? ce = V : bs && (ce = G);
      }
      let Ge;
      if (Mt === It && k.labelled && W.label) {
        const $e = W.labelGap + W.statusRoom;
        Ge = t ? { key: `l:${W.id}`, kind: "label", layer: Mt, c: W.label.height + $e + ne, m: W.label.width + 2 * F.labelPadMain, anchor: W.label.height + $e, group: ce, pos: 0, offset: 0 } : { key: `l:${W.id}`, kind: "label", layer: Mt, c: ne + $e + W.label.width, m: W.label.height + 2 * F.labelPadMain, anchor: ne, group: ce, pos: 0, offset: 0 }, ve = Ge;
      } else {
        const $e = Math.max(F.thin, F.corridorShare * W.corridor);
        Ge = { key: `d:${W.id}:${String(Mt)}`, kind: "dummy", layer: Mt, c: $e, m: 0, anchor: $e / 2, group: ce, pos: 0, offset: 0 };
      }
      Mt === It && (We = Ge), n.push(Ge), Gt.push(Ge);
    }
    Gt.push(H), a.push({ id: W.id, edge: W, elements: Gt, labelEl: ve, midEl: We ?? j });
  }
  const l = new Map(e.groups.map((k) => [k.id, k.labelWidth])), c = e.flip === !0 && !t, h = t || c ? 0 : F.groupHeader, u = c ? F.groupHeader : 0;
  if (!t)
    for (const [k, j] of i) {
      const H = c ? a.some((V) => V.elements.some((G, U) => U + 1 < V.elements.length && G.layer === j.last && G.group === k && V.elements[U + 1].group !== k)) : a.some((V) => V.elements.some((G, U) => U > 0 && G.layer === j.first && G.group === k && V.elements[U - 1].group !== k)), W = c ? j.last : j.first;
      H && n.push({ key: `t:${k}`, kind: "title", layer: W, c: l.get(k) ?? 0, m: 0, anchor: 0, group: k, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((k) => k.layer)), f = Math.max(...n.map((k) => k.layer));
  for (const [k, j] of i)
    for (let H = j.first; H <= j.last; H++)
      n.some((W) => W.layer === H && W.group === k) || n.push({ key: `h:${k}:${String(H)}`, kind: "hold", layer: H, c: 0, m: 0, anchor: 0, group: k, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const k of n) p[k.layer - d]?.push(k);
  const g = (k) => k - d, m = /* @__PURE__ */ new Map(), b = /* @__PURE__ */ new Map(), x = /* @__PURE__ */ new Map(), w = (k, j, H) => {
    let W = x.get(k);
    W || (W = /* @__PURE__ */ new Map(), x.set(k, W)), W.set(j, H);
  };
  for (const k of a)
    for (let j = 0; j + 1 < k.elements.length; j++) {
      const H = k.elements[j], W = k.elements[j + 1];
      b.set(H, [...b.get(H) ?? [], W]), m.set(W, [...m.get(W) ?? [], H]);
      const V = H.kind !== "node" && W.kind !== "node" ? 8 : H.kind !== "node" || W.kind !== "node" ? 2 : 1;
      w(H, W, V), w(W, H, V);
    }
  const v = e.nodes.map(({ node: k }) => s.get(`n:${k.id}`)).filter((k) => k !== void 0);
  cw(p, m, b, v, a);
  const y = /* @__PURE__ */ new Map();
  for (const [k, j] of i) y.set(k, { group: k, first: j.first, last: j.last, members: n.filter((H) => H.group === k), size: 0, top: 0 });
  uw(p, a, y, g), dw(a);
  for (const k of y.values()) fw(k, p, g, m, b, x, t, l.get(k.group) ?? 0);
  pw(p, y, m, b, x);
  const M = (k) => {
    if (k.group !== null) {
      const j = y.get(k.group);
      if (j) return j.top + k.offset;
    }
    return k.pos;
  };
  gw(a, p, g, y, M);
  const E = mw(a, M), _ = /* @__PURE__ */ new Map();
  for (const k of a) {
    const j = k.elements[0], H = k.elements[k.elements.length - 1], W = [{ layer: j.layer, m: 0, c: E.get(`out:${k.id}`) ?? M(j) + j.anchor, el: j, side: "start" }];
    for (let V = 1; V + 1 < k.elements.length; V++) {
      const G = k.elements[V], U = M(G) + G.anchor;
      G.kind === "label" ? W.push({ layer: G.layer, m: 0, c: U, el: G, side: "start" }, { layer: G.layer, m: 0, c: U, el: G, side: "end" }) : W.push({ layer: G.layer, m: 0, c: U, el: G, side: "through" });
    }
    W.push({ layer: H.layer, m: 0, c: E.get(`in:${k.id}`) ?? M(H) + H.anchor, el: H, side: "end" });
    for (let V = 1; V < W.length; V++) {
      const G = W[V], U = W[V - 1];
      (G.el.kind === "dummy" && Math.abs(G.c - U.c) < F.snap || Math.abs(G.c - U.c) < 0.5) && (G.c = U.c);
    }
    for (let V = W.length - 2; V > 0; V--) {
      const G = W[V], U = W[V + 1];
      G.el.kind === "dummy" && Math.abs(G.c - U.c) < F.snap && (G.c = U.c);
    }
    for (let V = 1; V < W.length; V++) {
      const G = W[V], U = W[V - 1];
      G.el.kind === "node" && Math.abs(G.c - U.c) < 2 && (G.c = U.c);
    }
    _.set(k.id, W);
  }
  const R = [];
  for (const [k, j] of _)
    for (let H = 0; H + 1 < j.length; H++) {
      const W = j[H], V = j[H + 1];
      W.layer === V.layer || Math.abs(W.c - V.c) < 0.5 || R.push({ chain: k, index: H, layer: W.layer, a: W, b: V, lo: 0, hi: 0, lane: 0 });
    }
  const O = /* @__PURE__ */ new Map();
  for (const k of R) O.set(k.layer, [...O.get(k.layer) ?? [], k]);
  const P = /* @__PURE__ */ new Map(), I = (k, j) => k.el.kind === "node" ? j === "start" ? F.startClear : F.endClear : k.el.kind === "label" ? F.corner : 0;
  for (const [k, j] of O) {
    const H = rw(j.map((V) => [Math.min(V.a.c, V.b.c) - F.laneGap / 2, Math.max(V.a.c, V.b.c) + F.laneGap / 2]));
    let W = Math.max(...j.map((V) => I(V.a, "start") + I(V.b, "end"))) + 2 * F.corner + (H - 1) * F.laneGap;
    for (const V of y.values())
      V.last === k && (W += F.groupPad + F.bendClear + u), V.first === k + 1 && (W += F.groupPad + F.bendClear + h);
    P.set(g(k + 1), W);
  }
  const D = p.map((k) => Math.max(0, ...k.map((j) => j.m))), L = /* @__PURE__ */ new Map(), nt = /* @__PURE__ */ new Map();
  for (const k of y.values())
    L.set(k.group, F.groupPad + h), nt.set(k.group, F.groupPad + u);
  const it = [...y.values()].map((k) => ({ ...k, first: g(k.first), last: g(k.last) })), at = [];
  for (const k of a) {
    const j = k.elements[0], H = k.elements[k.elements.length - 1], W = k.edge.run ?? 0;
    W > 0 && j.kind === "node" && H.kind === "node" && at.push({ a: g(j.layer), b: g(H.layer), half: (j.m + H.m) / 2, run: W });
  }
  let rt = _l(p, D, it, L, nt, t, P, at);
  if (t) {
    let k = !1;
    for (const j of it) {
      const H = Sl(j, rt, D, nt) - Ml(j, rt, D, L), W = (l.get(j.group) ?? 0) + 2 * F.groupPad;
      if (H < W) {
        const V = (W - H) / 2;
        L.set(j.group, (L.get(j.group) ?? 0) + V), nt.set(j.group, (nt.get(j.group) ?? 0) + V), k = !0;
      }
    }
    k && (rt = _l(p, D, it, L, nt, t, P, at));
  }
  const ot = (k) => rt[g(k.layer)] ?? 0, ut = /* @__PURE__ */ new Map();
  for (const k of v) ut.set(k.node?.id ?? k.key, { m: ot(k) - k.m / 2, c: M(k), mw: k.m, cw: k.c });
  const Y = /* @__PURE__ */ new Map();
  for (const k of it) {
    const j = Ml(k, rt, D, L), H = Sl(k, rt, D, nt);
    let W = 1 / 0, V = -1 / 0;
    for (const pt of k.members) {
      if (pt.kind === "hold" || pt.kind === "title") continue;
      const It = rt[g(pt.layer)] ?? 0;
      W = Math.min(W, It - pt.m / 2), V = Math.max(V, It + pt.m / 2);
    }
    let G = W === 1 / 0 ? j : W - F.groupPad - h, U = V === -1 / 0 ? H : V + F.groupPad + u;
    const dt = t ? (l.get(k.group) ?? 0) + 2 * F.groupPad : 0;
    if (U - G < dt) {
      const pt = (dt - (U - G)) / 2;
      G = Math.max(j, G - pt), U = Math.min(H, Math.max(U + pt, G + dt));
    }
    Y.set(k.group, { m: G, c: k.top, mw: U - G, cw: k.size });
  }
  for (const k of _.values())
    for (const j of k) {
      const H = j.el, W = ot(H), V = H.node?.attach, G = j.c - M(H);
      H.kind === "node" ? j.m = j.side === "start" ? W + H.m / 2 - (V?.far(G, H.c) ?? 0) : W - H.m / 2 + (V?.near(G, H.c) ?? 0) : H.kind === "label" ? j.m = j.side === "start" ? W - H.m / 2 : W + H.m / 2 : j.m = W;
    }
  const K = /* @__PURE__ */ new Map();
  for (const k of a) for (const j of k.elements) j.kind !== "node" && K.set(j, k.id);
  const _t = [...Y.values()];
  for (const k of R) {
    const j = Math.min(k.a.c, k.b.c) - F.bendClear, H = Math.max(k.a.c, k.b.c) + F.bendClear, W = (U, dt) => dt > j && U < H;
    let V = k.a.m, G = k.b.m;
    k.a.el.kind === "node" ? V = ot(k.a.el) + k.a.el.m / 2 + F.startClear : k.a.el.kind === "label" && (V = k.a.m + F.corner), k.b.el.kind === "node" ? G = ot(k.b.el) - k.b.el.m / 2 - F.endClear : k.b.el.kind === "label" && (G = k.b.m - F.corner);
    for (const U of p[g(k.a.layer)] ?? [])
      U === k.a.el || U.kind !== "node" && U.kind !== "label" || K.get(U) === k.chain || W(M(U), M(U) + U.c) && (V = Math.max(V, ot(U) + U.m / 2 + F.bendClear));
    for (const U of p[g(k.b.layer)] ?? [])
      U === k.b.el || U.kind !== "node" && U.kind !== "label" || K.get(U) === k.chain || W(M(U), M(U) + U.c) && (G = Math.min(G, ot(U) - U.m / 2 - F.bendClear));
    for (const U of _t) {
      if (!W(U.c, U.c + U.cw)) continue;
      const dt = U.m, pt = U.m + U.mw;
      dt > k.a.m && dt < k.b.m && (G = Math.min(G, dt - F.bendClear)), pt > k.a.m && pt < k.b.m && (V = Math.max(V, pt + F.bendClear));
    }
    if (G - V < 2) {
      const U = (rt[g(k.a.layer)] ?? 0) + (D[g(k.a.layer)] ?? 0) / 2, dt = (rt[g(k.b.layer)] ?? 0) - (D[g(k.b.layer)] ?? 0) / 2, pt = Math.min(k.b.m - 1, Math.max(k.a.m + 1, (U + dt) / 2));
      V = pt - 1, G = pt + 1;
    }
    k.lo = V, k.hi = G;
  }
  for (const k of O.values()) aw(k);
  const tt = /* @__PURE__ */ new Map();
  for (const k of a) {
    const j = _.get(k.id) ?? [], H = /* @__PURE__ */ new Map();
    for (const ne of R) ne.chain === k.id && H.set(ne.index, ne.lane);
    const W = [];
    j.forEach((ne, Mt) => {
      W.push({ m: ne.m, c: ne.c });
      const ce = H.get(Mt), zn = j[Mt + 1];
      ce !== void 0 && zn && W.push({ m: ce, c: ne.c }, { m: ce, c: zn.c });
    });
    const V = zo(To(W));
    let G = null, U = null;
    const dt = k.edge.label;
    if (dt && k.labelEl) {
      const ne = ot(k.labelEl), Mt = M(k.labelEl) + k.labelEl.anchor;
      t ? (G = { m: ne - dt.width / 2, c: Mt - k.edge.labelGap - dt.height, mw: dt.width, cw: dt.height }, U = { ...G, c: G.c - k.edge.statusRoom }) : (G = { m: ne - dt.height / 2, c: Mt + k.edge.labelGap, mw: dt.height, cw: dt.width }, U = { ...G, c: G.c + k.edge.statusRoom });
    }
    const pt = j[0], It = j[j.length - 1], Gt = k.midEl, ve = j.find((ne) => ne.el === Gt), We = Gt === k.elements[0] || !ve ? { m: pt.m, c: pt.c } : { m: ot(Gt), c: ve.c };
    tt.set(k.id, { cubics: V, first: { m: pt.m, c: pt.c }, last: { m: It.m, c: It.c }, label: G, labelAside: U, mid: We });
  }
  let st = 1 / 0, z = -1 / 0, X = 1 / 0, lt = -1 / 0;
  const et = (k) => {
    st = Math.min(st, k.m), z = Math.max(z, k.m + k.mw), X = Math.min(X, k.c), lt = Math.max(lt, k.c + k.cw);
  };
  for (const k of ut.values()) et(k);
  for (const k of Y.values()) et(k);
  for (const k of tt.values()) {
    for (const j of k.cubics) for (const H of j) et({ m: H.m, c: H.c, mw: 0, cw: 0 });
    k.label && et(k.label), k.labelAside && et(k.labelAside);
  }
  for (const k of p) for (const j of k) j.kind === "anchor" && et({ m: ot(j), c: M(j), mw: 0, cw: j.c });
  return st === 1 / 0 && (st = 0, z = 0, X = 0, lt = 0), { nodes: ut, groups: Y, chains: tt, extent: { m0: st, m1: z, c0: X, c1: lt } };
}
function rw(e) {
  const t = [];
  for (const [o, i] of e) t.push([o, 1], [i, -1]);
  t.sort((o, i) => o[0] - i[0] || o[1] - i[1]);
  let n = 0, s = 0;
  for (const [, o] of t)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function aw(e) {
  const t = (i) => [Math.min(i.a.c, i.b.c), Math.max(i.a.c, i.b.c)], n = e.slice().sort((i, r) => t(i)[0] - t(r)[0]), s = [];
  let o = -1 / 0;
  for (const i of n) {
    const [r, a] = t(i), l = s[s.length - 1];
    l && r < o + F.laneGap ? (l.push(i), o = Math.max(o, a)) : (s.push([i]), o = a);
  }
  for (const i of s) {
    const r = (f) => (f.a.c + f.b.c) / 2, a = i.filter((f) => f.b.c < f.a.c).sort((f, p) => r(f) - r(p)), l = i.filter((f) => f.b.c > f.a.c).sort((f, p) => r(p) - r(f)), c = [...a, ...l], h = Math.max(...c.map((f) => f.lo)), u = Math.min(...c.map((f) => f.hi)), d = c.length;
    if (d === 1 || u - h >= 0) {
      const f = Math.max(0, u - h), p = d > 1 ? Math.min(F.laneGap * 1.5, f / (d - 1)) : 0, g = (h + u) / 2;
      c.forEach((m, b) => {
        m.lane = d === 1 ? (m.lo + m.hi) / 2 : g + (b - (d - 1) / 2) * p;
      });
    } else
      for (const f of c) f.lane = (f.lo + f.hi) / 2;
  }
}
function To(e) {
  const t = [];
  for (const n of e) {
    const s = t[t.length - 1];
    s && Math.abs(s.m - n.m) < 0.01 && Math.abs(s.c - n.c) < 0.01 || t.push(n);
  }
  for (let n = t.length - 2; n > 0; n--) {
    const s = t[n - 1], o = t[n], i = t[n + 1], r = Math.hypot(i.m - s.m, i.c - s.c) || 1, a = Math.abs((o.m - s.m) * (i.c - s.c) - (o.c - s.c) * (i.m - s.m)) / r, l = (o.m - s.m) * (i.m - o.m) + (o.c - s.c) * (i.c - o.c);
    a < 0.05 && l >= 0 && t.splice(n, 1);
  }
  return t;
}
function Ml(e, t, n, s) {
  return (t[e.first] ?? 0) - (n[e.first] ?? 0) / 2 - (s.get(e.group) ?? 0);
}
function Sl(e, t, n, s) {
  return (t[e.last] ?? 0) + (n[e.last] ?? 0) / 2 + (s.get(e.group) ?? 0);
}
function _l(e, t, n, s, o, i, r, a = []) {
  const l = [], c = i ? F.minRankGapRight : F.minRankGapDown;
  let h = 0;
  for (let u = 0; u < e.length; u++) {
    if (u === 0) {
      l.push(0);
      continue;
    }
    let d = F.layerGap;
    const f = e[u]?.some((p) => p.kind === "node") ? u - 1 : u;
    d = Math.max(d, (c - (t[f] ?? 0)) / 2, r.get(u) ?? 0);
    for (const p of n)
      p.first === u && (d = Math.max(d, (s.get(p.group) ?? 0) + F.frameClear)), p.last === u - 1 && (d = Math.max(d, (o.get(p.group) ?? 0) + F.frameClear));
    h += (t[u - 1] ?? 0) / 2 + d + (t[u] ?? 0) / 2;
    for (const p of a) p.b === u && p.a < u && (h = Math.max(h, (l[p.a] ?? 0) + p.half + p.run));
    l.push(h);
  }
  return l;
}
function lw(e, t, n) {
  const s = e[n], o = e[n + 1];
  if (!s || !o || s.length === 0 || o.length === 0) return 0;
  const i = new Map(o.map((h, u) => [h, u])), r = [];
  for (const h of s) {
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
function Ol(e, t) {
  let n = 0;
  for (let s = 0; s + 1 < e.length; s++) n += lw(e, t, s);
  return n;
}
function mo(e, t) {
  let n = 0;
  for (const s of e) for (const o of t) s > o && n++;
  return n;
}
function cw(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map();
  let r = 0;
  const a = (p) => {
    const g = [p];
    for (; g.length > 0; ) {
      const m = g.pop();
      if (i.has(m)) continue;
      i.set(m, r++);
      const b = n.get(m) ?? [];
      for (let x = b.length - 1; x >= 0; x--) g.push(b[x]);
    }
  };
  for (const p of e) for (const g of p) g.kind === "anchor" && (t.get(g)?.length ?? 0) === 0 && a(g);
  for (const p of s) (t.get(p)?.length ?? 0) === 0 && a(p);
  for (const p of s) a(p);
  for (const p of o) for (const g of p.elements) i.has(g) || i.set(g, r++);
  for (const p of e) for (const g of p) i.has(g) || i.set(g, r++);
  const l = /* @__PURE__ */ new Map(), c = (p) => {
    const g = /* @__PURE__ */ new Map();
    for (const m of e)
      for (const b of m) {
        if (b.group === null) continue;
        const x = g.get(b.group) ?? { sum: 0, n: 0 };
        x.sum += p(b), x.n += 1, g.set(b.group, x);
      }
    for (const [m, b] of g) l.set(m, b.sum / b.n);
  }, h = (p) => i.get(p) ?? 0;
  c(h);
  for (let p = 0; p < e.length; p++) e[p] = El(e[p] ?? [], h, l);
  let u = e.map((p) => p.slice()), d = Ol(e, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const g = p % 2 === 0, m = /* @__PURE__ */ new Map();
    for (const v of e) v.forEach((y, M) => m.set(y, v.length > 1 ? M / (v.length - 1) : 0.5));
    const b = g ? [...Array(e.length).keys()].slice(1) : [...Array(e.length).keys()].reverse().slice(1);
    for (const v of b) {
      const y = e[v] ?? [], M = (_) => {
        const O = ((g ? t.get(_) : n.get(_)) ?? []).map((P) => m.get(P)).filter((P) => P !== void 0);
        return O.length === 0 ? m.get(_) ?? 0 : O.reduce((P, I) => P + I, 0) / O.length;
      }, E = new Map(y.map((_) => [_, M(_)]));
      e[v] = El(y, (_) => E.get(_) ?? 0, l), e[v]?.forEach((_, R, O) => m.set(_, O.length > 1 ? R / (O.length - 1) : 0.5));
    }
    const x = /* @__PURE__ */ new Map();
    for (const v of e) v.forEach((y, M) => x.set(y, v.length > 1 ? M / (v.length - 1) : 0.5));
    c((v) => x.get(v) ?? 0), hw(e, t, n);
    const w = Ol(e, n);
    w < d ? (d = w, u = e.map((v) => v.slice()), f = 0) : f++;
  }
  for (let p = 0; p < e.length; p++) e[p] = u[p] ?? [];
}
function hw(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  for (const i of e) i.forEach((r, a) => s.set(r, a));
  const o = (i, r) => (r.get(i) ?? []).map((a) => s.get(a) ?? 0);
  for (let i = 0; i < 6; i++) {
    let r = !1;
    for (let a = 0; a < e.length; a++) {
      const l = e[a];
      if (l)
        for (let c = 0; c + 1 < l.length; c++) {
          const h = l[c], u = l[c + 1];
          if (h.group !== u.group || h.kind === "title" || u.kind === "title" || h.pin || u.pin) continue;
          const d = o(h, t), f = o(u, t), p = o(h, n), g = o(u, n), m = mo(d, f) + mo(p, g);
          mo(f, d) + mo(g, p) < m && (l[c] = u, l[c + 1] = h, s.set(h, c + 1), s.set(u, c), r = !0);
        }
    }
    if (!r) break;
  }
}
function El(e, t, n) {
  const s = (u) => u.pin === "first" ? -1e9 : u.pin === "last" ? 1e9 : t(u), o = [], i = /* @__PURE__ */ new Map();
  for (const u of e) {
    if (u.group === null) {
      o.push({ key: s(u), els: [u], group: null });
      continue;
    }
    let d = i.get(u.group);
    d || (d = { key: 0, els: [], group: u.group }, i.set(u.group, d), o.push(d)), d.els.push(u);
  }
  const r = (u) => u.kind === "title" ? -1 / 0 : s(u);
  for (const u of i.values()) {
    u.els.sort((f, p) => r(f) - r(p));
    const d = u.els.filter((f) => f.kind !== "title");
    u.key = d.length > 0 ? d.reduce((f, p) => f + s(p), 0) / d.length : 0;
  }
  const a = o.map((u, d) => ({ entry: u, index: d }));
  a.sort((u, d) => u.entry.key - d.entry.key || u.index - d.index);
  const l = a.map((u) => u.entry), c = l.map((u, d) => u.group !== null ? d : -1).filter((u) => u >= 0), h = l.filter((u) => u.group !== null).sort((u, d) => (n.get(u.group ?? "") ?? 0) - (n.get(d.group ?? "") ?? 0) || (u.group ?? "").localeCompare(d.group ?? ""));
  return c.forEach((u, d) => {
    l[u] = h[d];
  }), l.flatMap((u) => u.els);
}
function uw(e, t, n, s) {
  for (const o of n.values())
    for (const i of t) {
      const r = i.elements.filter((c) => c.group !== o.group && c.layer >= o.first && c.layer <= o.last && c.kind !== "node");
      if (r.length < 2) continue;
      const a = (c) => {
        const h = e[s(c.layer)] ?? [], u = h.indexOf(c), d = h.findIndex((f) => f.group === o.group);
        return d < 0 || u < 0 ? null : u < d ? "before" : "after";
      }, l = a(r[0]);
      if (l !== null)
        for (const c of r.slice(1)) {
          const h = a(c);
          if (h === l || h === null) continue;
          const u = e[s(c.layer)] ?? [];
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
function gu(e, t) {
  const n = e?.reserve;
  return n ? t === "near" ? [Math.max(F.portEdge, n.nearStart), Math.max(F.portEdge, n.nearEnd)] : [Math.max(F.portEdge, n.farStart), Math.max(F.portEdge, n.farEnd)] : [F.portEdge, F.portEdge];
}
function mu(e, t) {
  return Math.max(F.portGap, Math.min(F.portCorridorMax, e + t));
}
function dw(e) {
  const t = /* @__PURE__ */ new Map(), n = (s, o, i) => {
    const r = t.get(s) ?? { near: [], far: [] };
    r[o].push(i), t.set(s, r);
  };
  for (const s of e) {
    const o = s.elements[0], i = s.elements[s.elements.length - 1];
    o.kind === "node" && n(o, "far", s.edge.corridor), i.kind === "node" && n(i, "near", s.edge.corridor);
  }
  for (const [s, o] of t) {
    let i = s.c;
    for (const r of ["near", "far"]) {
      const a = o[r], l = a.length;
      if (l < 1 || s.node?.span) continue;
      const [c, h] = gu(s.node, r), u = Math.max(0, ...a);
      i = Math.max(i, c + h + (l - 1) * mu(u, u) + (l > 1 ? 0 : 2 * F.portEdge));
    }
    i > s.c + 0.01 && (s.c = Math.ceil(i / 2) * 2, s.anchor = s.c / 2);
  }
}
function fw(e, t, n, s, o, i, r, a) {
  const l = new Set(e.members), c = [];
  for (let x = e.first; x <= e.last; x++) c.push((t[n(x)] ?? []).filter((w) => l.has(w)));
  for (const x of c) {
    let w = 0;
    x.forEach((v, y) => {
      y > 0 && (w += Cn(x[y - 1], v)), v.offset = w, w += v.c;
    });
  }
  for (let x = 0; x < 30; x++) {
    const w = x % 2 === 0 ? c : c.slice().reverse();
    for (const v of w)
      v.forEach((y, M) => {
        if (y.kind === "title") return;
        const E = [...s.get(y) ?? [], ...o.get(y) ?? []].filter((D) => l.has(D));
        let _ = y.offset;
        if (E.length > 0) {
          let D = 0, L = 0;
          for (const nt of E) {
            const it = i.get(y)?.get(nt) ?? 1;
            D += it * (nt.offset + nt.anchor), L += it;
          }
          _ = D / L - y.anchor;
        }
        const R = v[M - 1], O = v[M + 1], P = R ? R.offset + R.c + Cn(R, y) : -1 / 0, I = O ? O.offset - y.c - Cn(y, O) : 1 / 0;
        y.offset = Math.min(Math.max(_, P), Math.max(P, I));
      });
  }
  const h = c.find((x) => x.some((w) => w.kind === "title")), u = h?.find((x) => x.kind === "title");
  if (h && u) {
    const x = e.members.filter((y) => y.kind !== "hold" && y.kind !== "title");
    u.offset = x.length > 0 ? Math.min(...x.map((y) => y.offset)) : 0;
    let w = u.offset + u.c, v = u;
    for (const y of h)
      y === u || y.kind === "hold" || (y.offset = Math.max(y.offset, w + Cn(v, y)), w = y.offset + y.c, v = y);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const x of e.members)
    x.kind !== "hold" && (d = Math.min(d, x.offset), f = Math.max(f, x.offset + x.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = F.groupPad + (r ? F.groupHeader : 0);
  let g = f - d;
  const m = r ? F.groupHeader : a;
  let b = 0;
  g < m && (b = (m - g) / 2, g = m);
  for (const x of e.members) x.offset = x.kind === "hold" ? p + b : x.offset - d + p + b;
  e.size = p + g + F.groupPad;
}
function pw(e, t, n, s, o) {
  const i = [], r = /* @__PURE__ */ new Map();
  for (const b of t.values()) {
    const x = { kind: "block", block: b, top: 0 };
    i.push(x);
    for (const w of b.members) r.set(w, x);
  }
  for (const b of e)
    for (const x of b) {
      if (r.has(x)) continue;
      const w = { kind: "el", el: x, top: 0 };
      i.push(w), r.set(x, w);
    }
  const a = (b) => b.kind === "el" ? b.el.c : b.block.size, l = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map();
  for (const b of i)
    l.set(b, /* @__PURE__ */ new Map()), c.set(b, /* @__PURE__ */ new Map());
  for (const b of e)
    for (let x = 0; x + 1 < b.length; x++) {
      const w = b[x], v = b[x + 1], y = r.get(w), M = r.get(v);
      if (y === M) continue;
      const E = y.kind === "block" || M.kind === "block" ? F.blockGap : Cn(w, v), _ = c.get(y)?.get(M) ?? -1 / 0;
      E > _ && (c.get(y)?.set(M, E), l.get(M)?.set(y, E));
    }
  const h = new Map(i.map((b) => [b, l.get(b)?.size ?? 0])), u = i.filter((b) => h.get(b) === 0), d = [];
  for (; u.length > 0; ) {
    const b = u.shift();
    d.push(b);
    for (const x of c.get(b)?.keys() ?? []) {
      const w = (h.get(x) ?? 0) - 1;
      h.set(x, w), w === 0 && u.push(x);
    }
  }
  if (d.length < i.length) {
    const b = new Set(d);
    for (const x of i) b.has(x) || d.push(x);
  }
  for (const b of d) {
    let x = 0;
    for (const [w, v] of l.get(b) ?? []) x = Math.max(x, w.top + a(w) + v);
    b.top = x;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [b, x] of r) f.set(b, x.kind === "block" ? b.offset + b.anchor : b.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const b of i) {
    const x = [], w = b.kind === "el" ? [b.el] : b.block.members;
    for (const v of w)
      for (const y of [...n.get(v) ?? [], ...s.get(v) ?? []]) {
        const M = r.get(y);
        !M || M === b || x.push({ own: f.get(v) ?? 0, other: M, otherRel: f.get(y) ?? 0, w: o.get(v)?.get(y) ?? 1 });
      }
    p.set(b, x);
  }
  const g = /* @__PURE__ */ new Map();
  for (const b of i) g.set(b, { preds: [...l.get(b) ?? []], succs: [...c.get(b) ?? []] });
  const m = d.slice().reverse();
  for (let b = 0; b < 60; b++) {
    const x = b % 2 === 0 ? d : m;
    let w = 0;
    for (const v of x) {
      const y = p.get(v) ?? [];
      if (y.length === 0) continue;
      let M = 0, E = 0;
      for (const D of y)
        M += D.w * (D.other.top + D.otherRel - D.own), E += D.w;
      const _ = M / E;
      let R = -1 / 0, O = 1 / 0;
      const P = g.get(v);
      for (const [D, L] of P?.preds ?? []) R = Math.max(R, D.top + a(D) + L);
      for (const [D, L] of P?.succs ?? []) O = Math.min(O, D.top - a(v) - L);
      R > O && (O = R);
      const I = Math.min(Math.max(_, R), O);
      w = Math.max(w, Math.abs(I - v.top)), v.top = I;
    }
    if (w < 0.05 && b > 4) break;
  }
  for (const b of i)
    b.kind === "el" ? b.el.pos = b.top : b.block.top = b.top;
}
function gw(e, t, n, s, o) {
  const i = (c, h) => {
    const u = c.group !== null && c.group !== h.group ? s.get(c.group) : void 0;
    return u ? u.top + u.size + F.blockGap : o(c) + c.c + Cn(c, h);
  }, r = (c, h) => {
    const u = c.group !== null && c.group !== h.group ? s.get(c.group) : void 0;
    return u ? u.top - F.blockGap : o(c) - Cn(h, c);
  }, a = (c, h) => {
    const u = t[n(c.layer)] ?? [], d = u.indexOf(c), f = u[d - 1], p = u[d + 1], g = o(c) + h;
    if (f && i(f, c) > g + 0.01 || p && g + c.c > r(p, c) + 0.01) return !1;
    const m = c.group !== null ? s.get(c.group) : void 0;
    if (m) {
      const b = c.offset + h;
      if (b < F.groupPad - 0.01 || b + c.c > m.size - F.groupPad + 0.01) return !1;
      c.offset = b;
    } else c.pos += h;
    return !0;
  }, l = (c) => c.kind === "node" ? o(c) + (c.node?.attach?.centre(c.c) ?? c.c / 2) : o(c) + c.anchor;
  for (let c = 0; c < 3; c++)
    for (const h of e)
      for (let u = 1; u + 1 < h.elements.length; u++) {
        const d = h.elements[u];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = o(d) + d.anchor, p = [l(h.elements[u - 1]) - f, l(h.elements[u + 1]) - f].filter((g) => Math.abs(g) > 0.01 && Math.abs(g) < F.straightReach).sort((g, m) => Math.abs(g) - Math.abs(m));
        for (const g of p) if (a(d, g)) break;
      }
}
function mw(e, t) {
  const n = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), o = (i, r, a, l, c) => {
    let h = s.get(i);
    h || (h = /* @__PURE__ */ new Map(), s.set(i, h)), h.set(r, [...h.get(r) ?? [], { key: a, other: l, corridor: c }]);
  };
  for (const i of e) {
    const r = i.elements[0], a = i.elements[i.elements.length - 1], l = i.elements[1], c = i.elements[i.elements.length - 2];
    r.kind === "node" && o(r, "far", `out:${i.id}`, t(l) + l.anchor, i.edge.corridor), a.kind === "node" && o(a, "near", `in:${i.id}`, t(c) + c.anchor, i.edge.corridor);
  }
  for (const [i, r] of s)
    for (const [a, l] of r) {
      l.sort((E, _) => E.other - _.other || E.key.localeCompare(_.key));
      const c = t(i), [h, u] = gu(i.node, a), d = i.node?.span?.(a, i.c), f = c + (d ? d[0] : h), p = c + (d ? d[1] : i.c - u), g = Math.min(Math.max(f, c + (i.node?.attach?.centre(i.c) ?? i.c / 2)), Math.max(f, p)), m = l.length;
      if (m === 1) {
        const E = l[0];
        n.set(E.key, g);
        continue;
      }
      const b = [];
      for (let E = 0; E + 1 < m; E++) b.push(Math.max(F.portSpread, mu(l[E].corridor, l[E + 1].corridor)));
      const x = b.reduce((E, _) => E + _, 0), w = x > 0 ? Math.min(1, Math.max(0, p - f) / x) : 0, v = x * w;
      let y = g - v / 2;
      y < f && (y = f), y + v > p && (y = Math.max(f, p - v));
      let M = y;
      l.forEach((E, _) => {
        n.set(E.key, M), M += (b[_] ?? 0) * w;
      });
    }
  return n;
}
function Tl(e, t) {
  return [e, { m: e.m + (t.m - e.m) / 3, c: e.c + (t.c - e.c) / 3 }, { m: e.m + 2 * (t.m - e.m) / 3, c: e.c + 2 * (t.c - e.c) / 3 }, t];
}
const bo = 0.5523;
function zo(e) {
  const t = [];
  if (e.length < 2) return t;
  let n = e[0];
  for (let s = 1; s < e.length; s++) {
    const o = e[s], i = e[s + 1];
    if (!i) {
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && t.push(Tl(n, o));
      break;
    }
    const r = e[s - 1], a = Math.hypot(o.m - r.m, o.c - r.c), l = Math.hypot(i.m - o.m, i.c - o.c), c = Math.min(F.corner, a / 2, l / 2), h = { m: (o.m - r.m) / (a || 1), c: (o.c - r.c) / (a || 1) }, u = { m: (i.m - o.m) / (l || 1), c: (i.c - o.c) / (l || 1) }, d = { m: o.m - h.m * c, c: o.c - h.c * c }, f = { m: o.m + u.m * c, c: o.c + u.c * c };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && t.push(Tl(n, d)), c > 0.01 && t.push([d, { m: d.m + h.m * c * bo, c: d.c + h.c * c * bo }, { m: f.m - u.m * c * bo, c: f.c - u.c * c * bo }, f]), n = f;
  }
  return t;
}
function gr(e, t) {
  return Math.max(0, e.bands.findIndex(([n, s]) => t >= n && t <= s));
}
function bw(e) {
  const t = e.extent.m0 + e.extent.m1, n = (i) => ({ m: t - i.m, c: i.c }), s = (i) => ({ ...i, m: t - i.m - i.mw }), o = /* @__PURE__ */ new Map();
  for (const [i, r] of e.chains)
    o.set(i, {
      cubics: r.cubics.map((a) => a.map(n)),
      first: n(r.first),
      last: n(r.last),
      label: r.label ? s(r.label) : null,
      labelAside: r.labelAside ? s(r.labelAside) : null,
      mid: n(r.mid)
    });
  return {
    nodes: new Map([...e.nodes].map(([i, r]) => [i, s(r)])),
    groups: new Map([...e.groups].map(([i, r]) => [i, s(r)])),
    chains: o,
    extent: e.extent
  };
}
function mr(e, t, n) {
  const s = e.direction === "right", o = new Set(e.nodes.map((z) => z.id)), r = e.edges.filter((z) => o.has(z.from) && o.has(z.to) && z.from !== z.to).map((z) => {
    const X = t.reversed.has(z.id), lt = X ? z.to : z.from, et = X ? z.from : z.to;
    return { edge: z, u: lt, v: et, reversed: X, bu: gr(n, t.rank.get(lt) ?? 0), bv: gr(n, t.rank.get(et) ?? 0) };
  }), a = r.filter((z) => z.bu !== z.bv), l = (z) => z.bv === z.bu + 1, c = [];
  n.bands.forEach(([z, X], lt) => {
    const et = a.some((G) => G.bv === lt) ? 1 : 0, k = { right: s, flip: n.bands.length > 1 && lt % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, j = /* @__PURE__ */ new Set();
    for (const G of e.nodes) {
      const U = t.rank.get(G.id) ?? 0;
      U < z || U > X || (j.add(G.id), k.nodes.push({ node: G, layer: 2 * (U - z + et) }));
    }
    const H = new Set(e.nodes.filter((G) => j.has(G.id) && G.group !== null).map((G) => G.group));
    k.groups = e.groups.filter((G) => H.has(G.id) || lt === 0 && !e.nodes.some((U) => U.group === G.id));
    const W = 2 * (X - z + et + 1), V = (G) => 2 * ((t.rank.get(G) ?? 0) - z + et);
    for (const G of r)
      if (G.bu === lt && G.bv === lt) k.edges.push({ edge: G.edge, from: `n:${G.u}`, to: `n:${G.v}`, labelled: !0 });
      else if (G.bu === lt) {
        const U = `x:${G.edge.id}`, dt = l(G);
        k.anchors.push({ key: U, layer: dt ? V(G.u) + 2 : W, corridor: G.edge.corridor, ...dt ? { pin: "last" } : {} }), k.edges.push({ edge: G.edge, from: `n:${G.u}`, to: U, labelled: !0 });
      } else if (G.bv === lt) {
        const U = `e:${G.edge.id}`, dt = l(G);
        k.anchors.push({ key: U, layer: dt ? V(G.v) - 2 : 0, corridor: G.edge.corridor, ...dt ? { pin: "first" } : {} }), k.edges.push({ edge: G.edge, from: U, to: `n:${G.v}`, labelled: !1 });
      }
    c.push(iw(k));
  });
  const h = n.bands.length > 1;
  for (let z = 1; z < c.length; z += 2) h && (c[z] = bw(c[z]));
  const u = (z) => z % 2 === 0 ? "high" : "low", d = (z) => z % 2 === 0 ? "low" : "high", f = (z) => u(z.bu) === d(z.bv) && !l(z), p = Math.min(F.gutterLaneMax, Math.max(F.laneGap, ...a.map((z) => F.corridorShare * z.edge.corridor))), g = /* @__PURE__ */ new Map();
  for (const z of a) {
    if (f(z)) continue;
    const X = z.bv - 1;
    g.set(X, [...g.get(X) ?? [], z]);
  }
  const m = Math.max(0, ...c.map((z) => z.extent.m1 - z.extent.m0)), b = [];
  let x = 0;
  c.forEach((z, X) => {
    const lt = X % 2 === 1 && h ? m - z.extent.m1 : -z.extent.m0;
    b.push({ dm: lt, dc: x - z.extent.c0 });
    const et = g.get(X)?.length ?? 0;
    x += z.extent.c1 - z.extent.c0 + 2 * F.gutterPad + Math.max(0, et - 1) * p;
  });
  const w = (z, X) => ({ m: X.m + (b[z]?.dm ?? 0), c: X.c + (b[z]?.dc ?? 0) }), v = (z, X) => ({ ...X, m: X.m + (b[z]?.dm ?? 0), c: X.c + (b[z]?.dc ?? 0) }), y = (z) => {
    const X = c[z.bu]?.chains.get(z.edge.id);
    return X ? w(z.bu, X.last) : { m: 0, c: 0 };
  }, M = (z) => {
    const X = c[z.bv]?.chains.get(z.edge.id);
    return X ? w(z.bv, X.first) : { m: 0, c: 0 };
  }, E = /* @__PURE__ */ new Map();
  for (const z of ["high", "low"]) {
    const X = a.filter((et) => !l(et) && (u(et.bu) === z || d(et.bv) === z)), lt = (et) => f(et) ? Math.abs(M(et).c - y(et).c) : 1 / 0;
    X.sort((et, k) => lt(et) - lt(k) || y(et).c - y(k).c || et.edge.id.localeCompare(k.edge.id)), X.forEach((et, k) => E.set(`${z}|${et.edge.id}`, z === "high" ? m + F.lanePad + k * F.laneGap : -20 - k * F.laneGap));
  }
  const _ = /* @__PURE__ */ new Map();
  for (const [z, X] of g) {
    const lt = (H) => l(H) ? Math.abs(M(H).m - y(H).m) : 1e9 + y(H).c, et = X.slice().sort((H, W) => lt(W) - lt(H) || H.edge.id.localeCompare(W.edge.id)), k = c[z], j = (b[z]?.dc ?? 0) + (k?.extent.c1 ?? 0) + F.gutterPad;
    et.forEach((H, W) => _.set(H, j + (et.length - 1 - W) * p));
  }
  const R = (z) => s ? { x: z.m, y: z.c } : { x: z.c, y: z.m }, O = (z) => s ? { x: z.m, y: z.c, width: z.mw, height: z.cw } : { x: z.c, y: z.m, width: z.cw, height: z.mw }, P = /* @__PURE__ */ new Map(), I = /* @__PURE__ */ new Map(), D = /* @__PURE__ */ new Map(), L = /* @__PURE__ */ new Map();
  c.forEach((z, X) => {
    for (const [lt, et] of z.nodes) {
      const k = v(X, et);
      P.set(lt, O(k));
      const j = t.rank.get(lt) ?? 0, H = L.get(j);
      L.set(j, H ? { m0: Math.min(H.m0, k.m), m1: Math.max(H.m1, k.m + k.mw), c0: Math.min(H.c0, k.c), c1: Math.max(H.c1, k.c + k.cw) } : { m0: k.m, m1: k.m + k.mw, c0: k.c, c1: k.c + k.cw });
    }
    for (const [lt, et] of z.groups) {
      const k = O(v(X, et));
      I.has(lt) || I.set(lt, k), D.set(lt, [...D.get(lt) ?? [], k]);
    }
  });
  const nt = (z, X) => X.map((lt) => w(z, lt)), it = /* @__PURE__ */ new Map();
  for (const z of r) {
    const X = c[z.bu]?.chains.get(z.edge.id);
    if (!X) continue;
    let lt = X.cubics.map((U) => nt(z.bu, U)), et = w(z.bu, X.mid);
    const k = X.label ? v(z.bu, X.label) : null, j = X.labelAside ? v(z.bu, X.labelAside) : null;
    if (z.bu !== z.bv) {
      const U = c[z.bv]?.chains.get(z.edge.id);
      if (!U) continue;
      const dt = w(z.bu, X.last), pt = w(z.bv, U.first), It = E.get(`${u(z.bu)}|${z.edge.id}`) ?? m;
      if (l(z)) {
        const Gt = _.get(z) ?? (dt.c + pt.c) / 2;
        lt.push(...zo(To([dt, { m: dt.m, c: Gt }, { m: pt.m, c: Gt }, pt]))), X.label || (et = { m: (dt.m + pt.m) / 2, c: Gt });
      } else if (f(z))
        lt.push(...zo(To([dt, { m: It, c: dt.c }, { m: It, c: pt.c }, pt]))), X.label || (et = { m: It, c: (dt.c + pt.c) / 2 });
      else {
        const Gt = E.get(`${d(z.bv)}|${z.edge.id}`) ?? 0, ve = _.get(z) ?? dt.c;
        lt.push(...zo(To([dt, { m: It, c: dt.c }, { m: It, c: ve }, { m: Gt, c: ve }, { m: Gt, c: pt.c }, pt]))), X.label || (et = { m: It, c: (dt.c + ve) / 2 });
      }
      lt.push(...U.cubics.map((Gt) => nt(z.bv, Gt)));
    }
    if (z.reversed && (lt = lt.slice().reverse().map((U) => [U[3], U[2], U[1], U[0]])), lt.length === 0) continue;
    const H = lt.map((U) => U.map(R)), W = H[H.length - 1];
    let V = { x: W[3].x - W[2].x, y: W[3].y - W[2].y };
    Math.hypot(V.x, V.y) < 0.01 && (V = { x: W[3].x - W[0].x, y: W[3].y - W[0].y });
    const G = Math.hypot(V.x, V.y) || 1;
    it.set(z.edge.id, {
      id: z.edge.id,
      segments: H,
      mid: R(et),
      axis: s ? "horizontal" : "vertical",
      label: k ? O(k) : null,
      labelAside: j ? O(j) : null,
      start: H[0][0],
      end: W[3],
      endDirection: { x: V.x / G, y: V.y / G }
    });
  }
  let at = 1 / 0, rt = 1 / 0, ot = -1 / 0, ut = -1 / 0;
  const Y = (z) => {
    at = Math.min(at, z.x), rt = Math.min(rt, z.y), ot = Math.max(ot, z.x + z.width), ut = Math.max(ut, z.y + z.height);
  };
  for (const z of P.values()) Y(z);
  for (const z of D.values()) for (const X of z) Y(X);
  for (const z of it.values()) {
    z.label && Y(z.label), z.labelAside && Y(z.labelAside);
    for (const X of z.segments) for (const lt of X) Y({ x: lt.x, y: lt.y, width: 0, height: 0 });
  }
  at === 1 / 0 && (at = 0, rt = 0, ot = 0, ut = 0);
  const K = F.margin - at, _t = F.margin - rt, tt = (z) => ({ x: z.x + K, y: z.y + _t, width: z.width, height: z.height }), st = (z) => ({ x: z.x + K, y: z.y + _t });
  for (const [z, X] of P) P.set(z, tt(X));
  for (const [z, X] of I) I.set(z, tt(X));
  for (const [z, X] of D) D.set(z, X.map(tt));
  for (const [z, X] of it)
    it.set(z, {
      ...X,
      segments: X.segments.map((lt) => lt.map(st)),
      mid: st(X.mid),
      label: X.label ? tt(X.label) : null,
      labelAside: X.labelAside ? tt(X.labelAside) : null,
      start: st(X.start),
      end: st(X.end)
    });
  return {
    layout: { direction: e.direction, width: ot - at + 2 * F.margin, height: ut - rt + 2 * F.margin, nodes: P, groups: I, groupParts: D, edges: it, bands: n.bands.length },
    rankExtent: L
  };
}
function br(e, t, n) {
  const s = ht.height - 2 * ht.pad, o = ht.height * n - 2 * ht.pad;
  return Math.min(ht.maxScale, o / Math.max(1, e), s / Math.max(1, t));
}
function vw(e, t) {
  const n = e.maxRank, s = new Set(e.breaks), o = /* @__PURE__ */ new Set();
  for (let a = 0; a < n; a++) o.add(Math.round(t(0, a)));
  const i = /* @__PURE__ */ new Set(), r = [];
  for (const a of [...o].sort((l, c) => l - c)) {
    const l = [];
    let c = 0;
    for (; c <= n; ) {
      let u = c;
      for (; u + 1 <= n && t(c, u + 1) <= a + 0.5; ) u++;
      if (u < n) {
        for (let d = u; d > c; d--)
          if (s.has(d + 1) && t(c, d) >= F.foldUnitShare * a) {
            u = d;
            break;
          }
      }
      l.push([c, u]), c = u + 1;
    }
    if (l.length < 2 || l.length > F.foldMax) continue;
    const h = l.map((u) => u.join("-")).join(",");
    i.has(h) || (i.add(h), r.push({ bands: l }));
  }
  return r;
}
function yw(e, t, n, s) {
  const o = n.direction === "right", i = n.aspect ?? 1, r = (v, y) => {
    let M = 1 / 0, E = -1 / 0, _ = 1 / 0, R = -1 / 0;
    for (let O = v; O <= y; O++) {
      const P = e.rankExtent.get(O);
      P && (M = Math.min(M, P.m0), E = Math.max(E, P.m1), _ = Math.min(_, P.c0), R = Math.max(R, P.c1));
    }
    return M === 1 / 0 ? { main: 0, cross: 0 } : { main: E - M, cross: R - _ };
  }, a = e.layout, l = o ? a.width : a.height, c = o ? a.height : a.width, h = r(0, t.maxRank), u = Math.max(0, l - h.main), d = Math.max(0, c - h.cross), f = (v, y) => o ? br(v, y, i) : br(y, v, i), p = new Set(n.nodes.map((v) => v.id)), g = new Map(n.nodes.map((v) => [v.id, v.group])), m = n.edges.filter((v) => p.has(v.from) && p.has(v.to) && v.from !== v.to), b = f(l, c), x = [], w = (v, y) => {
    if (!y) return !0;
    const M = F.foldTie;
    return v.zoom > y.zoom * M ? !0 : y.zoom > v.zoom * M ? !1 : v.wraps !== y.wraps ? v.wraps < y.wraps : v.inner !== y.inner ? v.inner < y.inner : v.plan.bands.length < y.plan.bands.length;
  };
  for (const v of vw(t, (y, M) => r(y, M).main)) {
    let y = 0, M = 0;
    for (const [P, I] of v.bands) {
      const D = r(P, I);
      y = Math.max(y, D.main), M += D.cross + d * F.bandSlack;
    }
    const E = v.bands.length;
    M += d * (1 - F.bandSlack) + (E - 1) * (2 * F.gutterPad + F.laneGap), y += u + 2 * F.lanePad + 2 * F.laneGap;
    const _ = (P) => gr(v, t.rank.get(P) ?? 0);
    let R = 0, O = 0;
    for (const P of m) {
      if (_(P.from) === _(P.to)) continue;
      R++;
      const I = g.get(P.from) ?? null;
      I !== null && I === (g.get(P.to) ?? null) && O++;
    }
    x.push({ plan: v, zoom: f(y, M), wraps: R, inner: O });
  }
  return x.sort((v, y) => w(v, y) ? -1 : w(y, v) ? 1 : 0), x.filter((v) => v.zoom > b * F.foldEstimateSlack).slice(0, F.foldTry).map((v) => ({ plan: v.plan, zoom: v.zoom }));
}
function ww(e) {
  const t = [];
  for (const n of e.edges.values()) {
    const s = [];
    n.segments.forEach((o, i) => {
      i === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), t.push(s);
  }
  return t;
}
function xw(e, t, n, s) {
  const o = (t.x - e.x) * (s.y - n.y) - (t.y - e.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const i = ((n.x - e.x) * (s.y - n.y) - (n.y - e.y) * (s.x - n.x)) / o, r = ((n.x - e.x) * (t.y - e.y) - (n.y - e.y) * (t.x - e.x)) / o;
  return i > 1e-6 && i < 1 - 1e-6 && r > 1e-6 && r < 1 - 1e-6;
}
function kw(e) {
  const t = ww(e);
  let n = 0, s = 0;
  const o = (e.width + e.height) / 2, i = t.map((c) => {
    let h = 0, u = 1 / 0, d = 1 / 0, f = -1 / 0, p = -1 / 0;
    return c.forEach((g, m) => {
      m > 0 && (h += Math.hypot(g.x - c[m - 1].x, g.y - c[m - 1].y)), u = Math.min(u, g.x), d = Math.min(d, g.y), f = Math.max(f, g.x), p = Math.max(p, g.y);
    }), n += h, h > o && s++, { x0: u, y0: d, x1: f, y1: p };
  });
  let r = 0;
  for (let c = 0; c < t.length; c++)
    for (let h = c + 1; h < t.length; h++) {
      const u = i[c], d = i[h];
      if (u.x1 < d.x0 || d.x1 < u.x0 || u.y1 < d.y0 || d.y1 < u.y0) continue;
      const f = t[c], p = t[h];
      for (let g = 1; g < f.length; g++) {
        const m = f[g - 1], b = f[g], x = Math.min(m.x, b.x), w = Math.max(m.x, b.x), v = Math.min(m.y, b.y), y = Math.max(m.y, b.y);
        for (let M = 1; M < p.length; M++) {
          const E = p[M - 1], _ = p[M];
          Math.max(E.x, _.x) < x || Math.min(E.x, _.x) > w || Math.max(E.y, _.y) < v || Math.min(E.y, _.y) > y || xw(m, b, E, _) && r++;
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
      l += Math.max(0, h.width * h.height - F.frameFill * u);
    }
  return { length: n / F.lineUnit, long: s, crossings: r, split: a, emptyFrame: l / (F.lineUnit * F.lineUnit) };
}
function $w(e) {
  return e.length + F.scoreLong * e.long + F.scoreCrossing * e.crossings + F.scoreSplit * e.split + F.scoreEmptyFrame * e.emptyFrame;
}
function Mw(e) {
  const t = e.aspect ?? 1.7777777777777777, n = e.readable ?? F.readableDefault, s = (l) => br(l.width, l.height, t), o = e.nodes.length > F.foldTryNodes, i = e.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], r = [], a = (l, c, h) => {
    const u = kw(l);
    r.push({ layout: l, mode: c, bands: h, zoom: s(l), quality: u, score: $w(u) });
  };
  for (const l of i) {
    const c = pu(e, l), h = mr(e, c, { bands: [[0, c.maxRank]] });
    if (a(h.layout, l, [[0, c.maxRank]]), c.maxRank === 0) continue;
    const u = s(h.layout), d = yw(h, c, e), f = e.nodes.length <= F.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      u >= n && p.zoom < u / F.textMuchSmaller || a(mr(e, c, p.plan).layout, l, p.plan.bands);
  }
  return r;
}
function Sw(e, t) {
  const n = e.filter((s) => s.zoom >= t);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * F.textMuchSmaller), i = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= i * F.scoreTie + F.scoreTieAbs).slice().sort((a, l) => l.zoom - a.zoom || a.score - l.score)[0];
  }
  return e.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / F.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function _w(e) {
  if (e.aspect === void 0) {
    const s = pu(e);
    return mr(e, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const t = e.readable ?? F.readableDefault, n = Mw(e);
  return (Sw(n, t) ?? n[0]).layout;
}
function Ow(e) {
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
const yt = {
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
}, en = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function Nn(e, t, n) {
  const s = e.get(t), o = /* @__PURE__ */ new Set(), i = s?.[n];
  typeof i == "string" && o.add(i);
  for (const r of e.scene.steps) {
    const a = r.set?.[t]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function bu(e, t) {
  const n = Nn(e, t, "sublabel");
  return n.length > 0 && n.every(au) ? C.sublabelMono : C.sublabel;
}
function vu(e, t, n) {
  return e * C.label.line + (t > 0 ? yt.subGap + t * n.line : 0);
}
function Ew(e, t, n) {
  const o = e.get(t)?.kind ?? "generic", i = Ow(o), r = bu(e, t), a = Nn(e, t, "label"), l = Nn(e, t, "sublabel");
  let c = 0, h = 1, u = 0;
  for (const E of a) {
    const _ = fe(E, C.label, yt.maxText, n);
    h = Math.max(h, _.length), c = Math.max(c, ln(_, C.label, n));
  }
  for (const E of l) {
    const _ = fe(E, r, yt.maxText, n);
    u = Math.max(u, _.length), c = Math.max(c, ln(_, r, n));
  }
  c = Math.ceil(c);
  const d = vu(h, u, r), f = i !== "person", p = f ? yt.glyph + yt.glyphGap : 0;
  let g = yt.padX, m = yt.padX, b = yt.padY, x = yt.padY;
  i === "cylinder" ? (b = yt.capRy * 2 + 7, x = 9) : i === "pipe" ? (g = yt.pipeRx * 2 + 6, m = yt.pipeRx + 12) : i === "cloud" ? (g = 22, m = 22, b = 15, x = 15) : i === "page" ? m = yt.padX + 4 : i === "person" && (b = 8 + yt.figure + 6, x = 6, g = 8, m = 8);
  let w = g + p + c + m, v = b + d + x;
  i === "person" ? w = Math.max(w, 76) : w = Math.max(w, yt.minWidth), i !== "person" && (v = Math.max(v, yt.minHeight + (i === "cylinder" ? 8 : 0))), w = Math.ceil(w / 2) * 2, v = Math.ceil(v / 2) * 2;
  const y = p + c, M = i === "person" ? (w - c) / 2 : g + (w - g - m - y) / 2;
  return {
    id: t,
    shape: i,
    kind: o,
    width: w,
    height: v,
    glyph: f,
    textX: i === "person" ? w / 2 : M + p,
    textTop: b,
    textBottom: v - x,
    textWidth: c,
    centred: i === "person",
    subStyle: r
  };
}
function* Tw(e) {
  for (const t of e.objects.values()) {
    if (t.type === "node") {
      for (const s of Nn(e, t.id, "label")) yield [s, C.label, yt.maxText];
      const n = bu(e, t.id);
      for (const s of Nn(e, t.id, "sublabel")) yield [s, n, yt.maxText];
    }
    if (t.type === "edge") for (const n of Nn(e, t.id, "label")) yield [n, C.edgeLabel, en.maxText];
  }
}
function zw(e, t, n) {
  const s = Nn(e, t, "label"), o = e.get(t)?.change !== null || e.scene.steps.some((c) => c.mark?.[t] !== void 0 && c.mark[t] !== "none"), i = e.scene.steps.some((c) => {
    const h = c.set?.[t]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (s.length === 0) return null;
  let r = 0, a = 1;
  for (const c of s) {
    const h = fe(c, C.edgeLabel, en.maxText, n);
    a = Math.max(a, h.length), r = Math.max(r, ln(h, C.edgeLabel, n));
  }
  const l = o ? en.markRoom : 0;
  return { width: Math.ceil(r) + l + 2, height: a * C.edgeLabel.line, textWidth: Math.ceil(r), markRoom: l, statusRoom: i ? en.statusRoom : 0 };
}
const Jt = {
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
}, He = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, ue = {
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
}, he = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, Yn = 11, zl = 3, vo = 6, Ci = { mark: 24, badgeGap: 16, end: 8 }, Rl = 13, oe = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, halo: 3, travel: 16 }, yu = Math.min(C.label.size, C.edgeLabel.size, C.groupLabel.size, C.packet.size, C.frameTitle.size, C.stubName.size), Rw = ht.minText / yu, Pl = 1.25, vr = 16 / 9;
function Al(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / vr) / Math.log(Pl));
  return vr * Pl ** Math.max(-8, Math.min(8, t));
}
const Is = C.stubName;
function ha(e, t, n) {
  const s = t === "error" ? oe.errorRoom : 0;
  return e === null ? (t === "event" ? oe.eventDot : oe.dotWidth) + s : Math.ceil(n.width(e, C.packet)) + oe.pad + s;
}
function Pw(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const s of e.scene.steps)
    for (const o of s.send ?? []) {
      const i = ha(o.label ?? null, o.tone, t);
      for (let r = 0; r + 1 < o.path.length; r++)
        for (const a of e.edgesJoining(o.path[r] ?? "", o.path[r + 1] ?? "")) {
          const l = e.level(e.get(a)?.level ?? null)?.direction !== "down", c = n.get(a) ?? { across: 0, along: 0, run: 0 }, h = (l ? i : oe.height) + 2 * oe.clear + oe.travel;
          n.set(a, { across: Math.max(c.across, oe.height / 2 + oe.clear), along: Math.max(c.along, i / 2 + oe.clear), run: Math.max(c.run, h) });
        }
    }
  return n;
}
function yo(e, t, n) {
  const s = Math.min(1, Math.abs(e) / Math.max(1, t));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function Aw(e, t) {
  const n = t - 2 * he.side, s = Math.max(2, Math.round(n / he.bumpWidth)), o = n / s;
  if (e < he.side || e > t - he.side) return he.base;
  const i = Math.min(s - 1, Math.floor((e - he.side) / o)), r = he.side + (i + 0.5) * o, a = o * he.bumpRadius, l = he.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, l - Math.sqrt(Math.max(0, a * a - (e - r) ** 2)));
}
function Il(e, t) {
  const n = t - he.base, s = n * he.lobe, o = (t + he.base) / 2, i = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), r = e - o;
  return Math.abs(r) >= s ? he.side : Math.max(0, he.side + i - Math.sqrt(s * s - r * r));
}
function Iw(e, t) {
  const n = e.width;
  switch (e.shape) {
    case "cylinder":
      return t ? void 0 : { near: (s, o) => yo(s - o / 2, o / 2, yt.capRy), far: (s, o) => yo(s - o / 2, o / 2, yt.capRy), centre: (s) => s / 2 };
    case "pipe":
      return t ? { near: (s, o) => yo(s - o / 2, o / 2, yt.pipeRx), far: (s, o) => yo(s - o / 2, o / 2, yt.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!t) return { near: () => ue.headCy - ue.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < ue.shoulderTop ? n / 2 - ue.headR - 1 : o <= ue.shoulderBottom ? n / 2 - ue.shoulderHalf - 1 : Math.max(0, (n - e.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (ue.shoulderTop + ue.shoulderBottom) / 2 };
    }
    case "cloud":
      return t ? { near: (s, o) => Math.max(0, Il(s, o) - 1), far: (s, o) => Math.max(0, Il(s, o) - 1), centre: (s) => (s + he.base) / 2 } : { near: (s) => Math.max(0, Aw(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function Cw(e, t) {
  const n = e.width;
  return t ? () => [ue.figureTop + ue.portInset, ue.shoulderBottom - ue.portInset] : (s, o) => s === "near" ? [o / 2 - ue.shoulderHalf + ue.portInset, o / 2 + ue.shoulderHalf - ue.portInset] : [Math.max(0, (n - e.textWidth) / 2), Math.min(n, (n + e.textWidth) / 2)];
}
function wu(e, t, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const i of e.scene.steps) {
    const r = i.set?.[t]?.badge;
    typeof r == "string" && o.add(r);
  }
  for (const i of o) s = Math.max(s, le(i, n));
  return s;
}
function jw(e, t, n, s) {
  const o = wu(e, t.id, s), i = e.get(t.id)?.hasInside ?? !1;
  return t.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: Yn, nearEnd: Yn, farStart: o > 0 ? Rl : vo, farEnd: i ? Yn : vo } : { nearStart: Yn + zl, nearEnd: o > 0 ? Math.max(Rl, o - Ye.overhang + zl) : vo, farStart: Yn, farEnd: i ? Yn : vo };
}
function Lw(e, t, n) {
  const s = e.get(t), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let i = 0, r = s?.change !== null && s?.change !== void 0;
  for (const l of e.scene.steps) {
    const c = l.set?.[t];
    typeof c?.label == "string" && o.add(c.label), typeof c?.badge == "string" && (i = Math.max(i, le(c.badge, n))), l.mark?.[t] !== void 0 && l.mark[t] !== "none" && (r = !0);
  }
  let a = 0;
  for (const l of o) a = Math.max(a, n.width(l, C.groupLabel));
  return Math.ceil(a + (r ? Ci.mark : 0) + (i > 0 ? i + Ci.badgeGap : 0) + Ci.end);
}
function xu(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.get(t)?.label;
  typeof s == "string" && n.add(s);
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && n.add(i);
  }
  return [...n];
}
function Nw(e, t, n, s) {
  let o = 0;
  for (const i of xu(e, t)) o = Math.max(o, n.width(i, s));
  return Math.ceil(o);
}
const Xo = " › ";
function Zw(e, t) {
  const n = [
    ["left", Math.abs(e.x - t.x)],
    ["right", Math.abs(e.x - t.x - t.width)],
    ["top", Math.abs(e.y - t.y)],
    ["bottom", Math.abs(e.y - t.y - t.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function Dw(e, t, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  la(t, Tw(e)), gs(t, e.scene.steps.flatMap((a) => [
    ...(a.send ?? []).flatMap((l) => l.label ? [[l.label, C.packet]] : []),
    ...Object.values(a.set ?? {}).flatMap((l) => typeof l?.badge == "string" ? [[l.badge, C.badge]] : [])
  ]));
  for (const a of e.objects.values())
    if (a.type === "node" && s.set(a.id, Ew(e, a.id, t)), a.type === "edge") {
      const l = zw(e, a.id, t);
      l && o.set(a.id, l);
    }
  const i = Pw(e, t), r = /* @__PURE__ */ new Map();
  for (const [a, l] of e.levels) {
    const c = l.direction === "right", h = {
      direction: l.direction,
      aspect: n,
      readable: Rw,
      nodes: l.nodes.map((u) => {
        const d = s.get(u), f = e.get(u)?.group ?? null, p = { id: u, width: d?.width ?? yt.minWidth, height: d?.height ?? yt.minHeight, group: f !== null && l.groups.includes(f) ? f : null };
        if (!d) return p;
        const g = Iw(d, c), m = d.shape === "person" ? Cw(d, c) : void 0;
        return { ...p, reserve: jw(e, d, c, t), ...g ? { attach: g } : {}, ...m ? { span: m } : {} };
      }),
      edges: l.edges.map((u) => e.get(u)).filter((u) => u !== void 0 && u.ends !== null).map((u) => {
        const d = o.get(u.id), f = i.get(u.id);
        return {
          id: u.id,
          from: u.ends?.[0] ?? "",
          to: u.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: en.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? c ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: l.groups.map((u) => ({ id: u, labelWidth: Lw(e, u, t) }))
    };
    r.set(a, h);
  }
  return { nodes: s, edgeLabels: o, inputs: r };
}
function ku(e, t, n) {
  const { nodes: s, edgeLabels: o, inputs: i } = Dw(e, t, n), r = /* @__PURE__ */ new Map();
  for (const [g, m] of i) r.set(g, _w(m));
  const a = r.get(Pn(null));
  if (!a) throw new Error("The scene has no top level.");
  const l = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (g, m, b, x, w) => {
    l.set(g, { key: g, owner: m, layout: b, x, y: w });
    for (const [v, y] of b.nodes) c.set(v, { x: y.x + x, y: y.y + w, width: y.width, height: y.height });
    for (const [v, y] of b.groupParts) {
      const M = y.map((E) => ({ x: E.x + x, y: E.y + w, width: E.width, height: E.height }));
      d.set(v, M), c.set(v, _e(M));
    }
  };
  f(Pn(null), null, a, 0, 0);
  const p = (g) => {
    const m = l.get(Pn(g)), b = e.level(g);
    if (!(!m || !b))
      for (const x of b.nodes) {
        const w = r.get(Pn(x)), v = m.layout.nodes.get(x), y = s.get(x);
        if (!w || !v || !y) continue;
        const M = { x: v.x + m.x, y: v.y + m.y, width: v.width, height: v.height }, _ = e.ancestors(x).map((tt) => e.get(tt)?.label ?? tt).join(Xo), R = Math.max(1, ...xu(e, x).map((tt) => fe(tt, C.label, y.textWidth, t).length)), O = Jt.title + (R - 1) * C.frameTitle.line, P = C.frameTitle.size / C.label.size, I = (_ ? t.width(_ + Xo, C.frameTitle) : 0) + y.textWidth * P, D = Jt.padX + Jt.statusGap + Jt.textGap + I + Jt.markGap + Jt.markRoom + wu(e, x, t) + Jt.badgeInset + Jt.endRoom, L = [];
        for (const tt of b.edges) {
          const st = e.get(tt), z = m.layout.edges.get(tt);
          if (!st?.ends || !z || st.ends[0] !== x && st.ends[1] !== x) continue;
          const X = st.ends[1] === x, lt = X ? st.ends[0] : st.ends[1], et = X ? z.end : z.start, k = m.layout.nodes.get(lt), j = Zw(et, v), H = j === "left" || j === "right" ? (k ? k.y + k.height / 2 : et.y) * 1e3 + et.y : (k ? k.x + k.width / 2 : et.x) * 1e3 + et.x;
          L.push({ edge: tt, other: lt, side: j, incoming: X, order: H, label: o.get(tt), nameWidth: Nw(e, lt, t, Is) });
        }
        const nt = /* @__PURE__ */ new Map();
        for (const tt of L) nt.set(tt.side, [...nt.get(tt.side) ?? [], tt]);
        for (const tt of nt.values()) tt.sort((st, z) => st.order - z.order || st.edge.localeCompare(z.edge));
        const it = (tt, st) => st === "left" || st === "right" ? Math.max(He.pitchSide, (tt.label?.height ?? 0) + en.labelGap + Is.line + He.pitchPad) : Math.max(tt.nameWidth, 2 * ((tt.label?.width ?? 0) + en.labelGap)) + He.pitchEnd, at = (tt) => (nt.get(tt) ?? []).reduce((st, z) => st + it(z, tt), 0) + 2 * He.margin, rt = Math.max(w.width, D, Jt.minWidth, at("top"), at("bottom")), ot = O + Math.max(w.height, at("left"), at("right")), ut = { x: M.x + M.width / 2 - rt / 2, y: M.y + M.height / 2 - ot / 2, width: rt, height: ot }, Y = ut.x + (rt - w.width) / 2, K = ut.y + O + (ot - O - w.height) / 2, _t = [ut];
        for (const [tt, st] of nt) {
          const z = tt === "left" || tt === "right", X = st.reduce((et, k) => et + it(k, tt), 0);
          let lt = z ? ut.y + O + (ot - O) / 2 - X / 2 : ut.x + rt / 2 - X / 2;
          for (const et of st) {
            const k = it(et, tt), j = lt + k / 2;
            lt += k;
            const H = et.label?.width ?? 0, W = et.label?.height ?? 0, V = Math.max(He.length, z ? H + He.labelRoom : W + He.labelRoom), G = tt === "right" || tt === "bottom" ? 1 : -1, U = z ? { x: tt === "right" ? ut.x + rt : ut.x, y: j } : { x: j, y: tt === "bottom" ? ut.y + ot : ut.y }, dt = z ? { x: U.x + G * V, y: j } : { x: j, y: U.y + G * V }, pt = et.incoming ? dt : U, It = et.incoming ? U : dt, Gt = { x: (pt.x + It.x) / 2, y: (pt.y + It.y) / 2 }, ve = It.x - pt.x, We = It.y - pt.y, ne = Math.hypot(ve, We) || 1;
            let Mt = null, ce = null;
            et.label && (z ? (Mt = { x: Gt.x - H / 2, y: Gt.y - en.labelGap - W, width: H, height: W }, ce = { ...Mt, y: Mt.y - et.label.statusRoom }) : (Mt = { x: Gt.x + en.labelGap, y: Gt.y - W / 2, width: H, height: W }, ce = { ...Mt, x: Mt.x + et.label.statusRoom }));
            const zn = {
              segments: [[pt, { x: pt.x + ve / 3, y: pt.y + We / 3 }, { x: pt.x + 2 * ve / 3, y: pt.y + 2 * We / 3 }, It]],
              mid: Gt,
              axis: z ? "horizontal" : "vertical",
              label: Mt,
              labelAside: ce,
              start: pt,
              end: It,
              endDirection: { x: ve / ne, y: We / ne }
            }, dn = Is.line;
            let Ge, $e;
            if (z) {
              const Un = dt.x + G * He.nameGap;
              Ge = { x: Un, y: j - dn / 2, anchor: tt === "right" ? "start" : "end" }, $e = { x: tt === "right" ? Un : Un - et.nameWidth, y: j - dn / 2, width: et.nameWidth, height: dn };
            } else {
              const Un = tt === "bottom" ? dt.y + He.nameGap : dt.y - He.nameGap - dn;
              Ge = { x: j, y: Un, anchor: "middle" }, $e = { x: j - et.nameWidth / 2, y: Un, width: et.nameWidth, height: dn };
            }
            const bs = _e([
              { x: Math.min(pt.x, It.x), y: Math.min(pt.y, It.y), width: Math.abs(ve), height: Math.abs(We) },
              $e,
              ...ce ? [ce] : [],
              ...Mt ? [Mt] : []
            ]);
            _t.push(bs);
            const qd = { edge: et.edge, owner: x, other: et.other, side: tt, route: zn, name: Ge, nameRect: $e, bounds: bs };
            let ro = u.get(et.edge);
            ro || (ro = /* @__PURE__ */ new Map(), u.set(et.edge, ro)), ro.set(x, qd);
          }
        }
        h.set(x, { id: x, rect: ut, title: O, prefix: _, bounds: _e(_t) }), f(Pn(x), x, w, Y, K), p(x);
      }
  };
  return p(null), { aspect: n, levels: l, nodes: s, edgeLabels: o, rects: c, frames: h, parts: d, stubs: u, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const Fw = {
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
}, Ww = {
  sync: "sync (solid line)",
  async: "async (dashed line)",
  data: "data (dotted line)"
}, ji = { node: 9, group: 12 }, Gw = 10;
function yr(e, t, n, s = 0) {
  const o = n.objects.get(t)?.label ?? null;
  if (o !== null) return o;
  const i = e.get(t)?.ends;
  return i && s < 2 ? `${yr(e, i[0], n, s + 1)} → ${yr(e, i[1], n, s + 1)}` : t;
}
function Hw(e) {
  return [...e.levels.values()].map((s, o) => ({ level: s, i: o })).sort((s, o) => s.level.depth - o.level.depth || s.i - o.i).map(({ level: s }) => [...s.groups, ...s.nodes, ...s.edges]);
}
function ua(e, t) {
  const n = e.get(t), s = n?.node ?? n?.edge ?? n?.groupDef, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function Bw(e, t, n, s) {
  const o = e.get(t);
  if (!o || o.kind === null) return;
  const i = [];
  for (const l of e.index.linesAt(t)) {
    const c = e.get(l)?.ends;
    if (!c || !n.drawn.has(l)) continue;
    const h = c[0] === t ? c[1] : c[0];
    n.drawn.has(h) && i.push({ role: c[0] === t ? "sends-to" : "receives-from", id: h, label: n.label(h), via: l, viaLabel: s.objects.get(l)?.label ?? null });
  }
  const r = [];
  o.group !== null && n.drawn.has(o.group) && (i.push({ role: "inside", id: o.group, label: n.label(o.group) }), r.push(`inside group ${T(n.label(o.group))}`)), o.level !== null && n.drawn.has(o.level) && (i.push({ role: "inside", id: o.level, label: n.label(o.level) }), r.push(`inside ${T(n.label(o.level))}`));
  const a = [];
  if (o.hasInside) {
    const l = e.level(t)?.nodes ?? [], c = n.openPath.includes(t);
    if (c)
      for (const h of l) n.drawn.has(h) && i.push({ role: "contains", id: h, label: n.label(h) });
    a.push(c ? `It is open: the picture shows the ${In(l.length, "node")} inside it.` : `It holds a smaller flow of ${In(l.length, "node")}, drawn when it is opened.`);
  }
  return {
    type: "node",
    noun: Fw[o.kind],
    kind: o.kind,
    ...ua(e, t),
    where: r,
    told: ["inside"],
    packets: s.moment.packets.filter((l) => l.path.includes(t)).map((l) => ({ label: l.label, tone: l.tone })),
    relations: i,
    sentences: a
  };
}
function Uw(e, t, n, s) {
  const o = e.get(t);
  if (!o?.ends) return;
  const [i, r] = o.ends, a = o.style ?? "sync", l = [];
  n.drawn.has(i) && l.push({ role: "from", id: i, label: n.label(i) }), n.drawn.has(r) && l.push({ role: "to", id: r, label: n.label(r) });
  const c = [`from ${T(n.label(i))} to ${T(n.label(r))}`, Ww[a]];
  o.level !== null && n.drawn.has(o.level) && c.push(`inside ${T(n.label(o.level))}`);
  const h = ie(s.lasting), u = [];
  return h !== null && Ln(e, t, s.lasting) && u.push(`It is drawn as a short stub at the frame of ${T(n.label(h))}, because its other end is outside that frame.`), {
    type: "edge",
    noun: "Edge",
    ...ua(e, t),
    extra: { style: a, from: i, to: r },
    where: c,
    told: ["from", "to"],
    packets: s.moment.packets.filter((d) => d.hops.some((f) => f.edge === t)).map((d) => ({ label: d.label, tone: d.tone })),
    relations: l,
    sentences: u
  };
}
function Vw(e, t, n) {
  const s = e.get(t);
  if (!s) return;
  const o = (e.level(s.level)?.nodes ?? []).filter((r) => e.get(r)?.group === t && n.drawn.has(r)), i = [];
  return s.level !== null && n.drawn.has(s.level) && i.push(`inside ${T(n.label(s.level))}`), {
    type: "group",
    noun: "Group",
    ...ua(e, t),
    where: i,
    relations: o.map((r) => ({ role: "contains", id: r, label: n.label(r) }))
  };
}
function Cl(e, t) {
  const n = Object.create(e);
  return n.state = (s) => t.get(s) ?? e.state(s), n;
}
class Yw {
  constructor(t) {
    this.engine = t;
  }
  engine;
  cache = /* @__PURE__ */ new Map();
  lasting(t) {
    const n = eu(this.engine.model, t);
    return { open: t, openPath: n, openNodes: new Set(n) };
  }
  viewed(t, n) {
    const s = this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, t)));
    if (ie(s.lasting) === n) return s;
    const o = `${String(s.index)}|${n ?? ""}`;
    let i = this.cache.get(o);
    return i || (i = By(this.engine.model.index, this.engine.machine.hooks, s, this.lasting(n)), this.cache.set(o, i)), i;
  }
  frame(t, n, s, o, i) {
    const r = this.engine.model, a = this.engine.machine, l = this.viewed(t, i.to), c = t < 0 ? ur(r, Cl(a, /* @__PURE__ */ new Map([[-1, l]])), -1, 0, o, !1) : iu(r, Cl(a, /* @__PURE__ */ new Map([[t - 1, this.viewed(t - 1, i.to)], [t, l]])), t, n, s, o), h = o === "reduced" ? 1 : vt(i.p), u = ie(this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, t))).lasting), d = i.from !== i.to && h < 1, f = d ? this.viewed(t, i.from) : l, p = d ? 1 - vt(2 * h) : 0, g = d ? vt(2 * h - 1) : 1;
    if (d) {
      for (const [b, x] of c.objects) {
        const w = f.drawn.has(b), v = l.drawn.has(b);
        w !== v && c.objects.set(b, { ...x, visible: v ? g * x.visible : p, entering: v ? "appear" : "disappear" });
      }
      for (const b of c.open.keys()) {
        const x = f.lasting.openNodes.has(b), w = l.lasting.openNodes.has(b);
        x !== w && c.open.set(b, w ? be(vt(2 * h)) : 1 - be(vt(2 * h - 1)));
      }
      c.forms = ra(r, f.lasting, l.lasting, p, g);
    }
    const m = (b) => {
      const x = ie(f.lasting) === b, w = ie(l.lasting) === b;
      return x === w ? w ? 1 : 0 : w ? g : p;
    };
    return c.packets = c.packets.flatMap((b) => {
      const x = m(b.level);
      return x > 0 ? [{ ...b, opacity: b.opacity * x }] : [];
    }), c.common = {
      ...c.common,
      callouts: c.common.callouts.flatMap((b) => {
        const x = f.drawn.has(b.at), w = l.drawn.has(b.at);
        if (!x && !w) return [];
        const v = d && (!w || x && h < 0.5), y = d ? v ? p : g : 1;
        if (y <= 0) return [];
        const M = v ? f : l, E = ie(M.lasting), _ = E === u ? void 0 : { key: `open:${E ?? ""}`, frame: { ...c, viewState: M } };
        return [{ ...b, opacity: b.opacity * y, ..._ ? { view: _ } : {} }];
      })
    }, c.viewState = l, c;
  }
}
function Xw(e) {
  const t = e.model, n = new Yw(e), s = Hw(t);
  return {
    state: (o) => e.state(o),
    order: (o) => s.flatMap((i) => i.filter((r) => o.has(r))),
    label: (o, i) => yr(t, o, i),
    facts: (o, i) => {
      const r = i.state;
      switch (t.get(o)?.type) {
        case "node":
          return Bw(t, o, i, r);
        case "edge":
          return Uw(t, o, i, r);
        case "group":
          return Vw(t, o, i);
        default:
          return;
      }
    },
    drill: {
      openable: (o) => t.get(o)?.hasInside === !0,
      holders: (o) => t.ancestors(o),
      open: (o) => ie(e.state(o).lasting),
      drawn: (o, i) => n.viewed(o, i).drawn,
      frame: (o, i, r, a, l) => n.frame(o, i, r, a, l)
    }
  };
}
function $u(e, t) {
  return t.frame?.viewState ?? e.state(Math.max(-1, Math.min(e.stepCount - 1, t.step)));
}
function qw(e, t, n) {
  return n <= 0 ? e : n >= 1 ? t : { x: At(e.x, t.x, n), y: At(e.y, t.y, n), width: At(e.width, t.width, n), height: At(e.height, t.height, n) };
}
function jl(e, t, n, s) {
  const o = t.label && t.labelAside ? n === "idle" ? t.label : t.labelAside : null;
  return { id: e, form: "line", points: ou(t.segments, Gw), areas: [...o ? [o] : [], ...s] };
}
function Kw(e, t, n) {
  const s = e.model, o = $u(e, n), i = o.lasting, r = ie(i), a = o.drawn, l = [];
  for (const [c, h] of s.levels) {
    const u = t.levels.get(c);
    for (const p of h.groups) {
      if (!a.has(p)) continue;
      const g = t.rects.get(p);
      for (const m of t.parts.get(p) ?? (g ? [g] : [])) l.push({ id: p, form: "body", rect: m, radius: ji.group });
    }
    const d = [];
    for (const p of h.edges) {
      if (!a.has(p)) continue;
      const g = o.objects.get(p)?.status ?? "idle";
      if (r !== null && Ln(s, p, i)) {
        const b = t.stubs.get(p)?.get(r);
        b && d.push(jl(p, b.route, g, [b.nameRect]));
        continue;
      }
      const m = u?.layout.edges.get(p);
      m && u && l.push(jl(p, fu(m, u.x, u.y), g, []));
    }
    const f = [];
    for (const p of h.nodes) {
      if (!a.has(p)) continue;
      const g = t.rects.get(p);
      if (!g) continue;
      const m = t.frames.get(p);
      if (!m) {
        l.push({ id: p, form: "body", rect: g, radius: ji.node });
        continue;
      }
      const b = vt(n.frame?.open.get(p) ?? (p === r ? 1 : 0));
      f.push({ id: p, form: "body", rect: qw(g, m.rect, b), radius: At(ji.node, Jt.radius, b) });
    }
    l.push(...f, ...d);
  }
  return l;
}
function Jw(e, t, n) {
  const s = ie($u(e, n).lasting);
  if (s === null) return null;
  const o = t.frames.get(s);
  return !o || (n.frame?.open.get(s) ?? 1) < 1 ? null : { x: o.rect.x, y: o.rect.y + o.title / 2 };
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
function Mu(e) {
  return Math.max(xt.titleMin, Math.min(xt.titleMax, e * xt.titleShare - xt.titleX));
}
function Qw(e, t, n) {
  return fe(e, C.title, Mu(t), n).length * C.title.line;
}
function ms(e, t, n) {
  let s = 0;
  for (const o of e) s = Math.max(s, Qw(o, t, n));
  return s > 0 ? Math.max(0, xt.titleY + s + xt.titleGap - ht.pad / 2) : 0;
}
function qo(e, t, n) {
  const s = e < n ? n - e : e > t - n ? e - (t - n) : 0;
  return s <= 0 ? 0 : n - Math.sqrt(Math.max(0, n * n - Math.min(s, n) ** 2));
}
function Su(e, t, n, s) {
  const o = e < n ? n - e : e > t - n ? e - (t - n) : 0;
  if (o <= 0) return 0;
  const i = Math.min(1, o / Math.max(1e-6, n));
  return s * (1 - Math.sqrt(Math.max(0, 1 - i * i)));
}
function _u(e, t) {
  const n = e - 2 * t.side, s = Math.max(2, Math.round(n / t.bumpWidth));
  return { bumps: s, bw: n / s };
}
function t0(e, t, n) {
  const { bumps: s, bw: o } = _u(t, n);
  if (e <= n.side || e >= t - n.side) return n.base;
  const i = Math.min(s - 1, Math.floor((e - n.side) / o)), r = n.side + (i + 0.5) * o, a = o * n.bumpRadius, l = n.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, l - Math.sqrt(Math.max(0, a * a - (e - r) ** 2)));
}
function Ou(e, t, n) {
  const s = Math.min(1, Math.abs(e - t / 2) / Math.max(1e-6, t / 2));
  return n * Math.sqrt(Math.max(0, 1 - s * s));
}
function e0(e, t) {
  const { width: n, height: s, spec: o } = e;
  switch (e.shape) {
    case "cylinder":
      return o.capRy + Ou(t, n, o.capRy);
    case "pipe":
      return Su(t, n, o.pipeRx, s / 2);
    case "cloud":
      return t0(t, n, o.cloud);
    case "page":
      return Math.max(t < 4 ? qo(t, n, 4) : 0, t - (n - o.fold));
    case "person":
      return 0;
    default:
      return qo(t, n, o.radius);
  }
}
function n0(e, t) {
  const { width: n, height: s, spec: o } = e;
  switch (e.shape) {
    case "cylinder":
      return s - o.capRy + Ou(t, n, o.capRy);
    case "pipe":
      return s - Su(t, n, o.pipeRx, s / 2);
    case "cloud":
      return s;
    case "page":
      return s - qo(t, n, 4);
    case "person":
      return s;
    default:
      return s - qo(t, n, o.radius);
  }
}
function s0(e, t, n) {
  const s = [t, n], o = e.width;
  if (e.shape === "cylinder" && o / 2 > t && o / 2 < n && s.push(o / 2), e.shape === "cloud") {
    const i = e.spec.cloud, { bumps: r, bw: a } = _u(o, i);
    for (let l = 0; l <= r; l++) {
      const c = i.side + l * a;
      c > t && c < n && s.push(c);
    }
  }
  return s;
}
function o0(e, t, n) {
  const s = s0(e, Math.min(t, n), Math.max(t, n));
  return { top: Math.max(...s.map((o) => e0(e, o))), bottom: Math.min(...s.map((o) => n0(e, o))) };
}
function Eu(e, t, n, s, o = -1 / 0) {
  const i = o0(e, t, n);
  return Math.max(o, (i.top + i.bottom - s) / 2);
}
const Tu = { radius: 9, capRy: yt.capRy, pipeRx: yt.pipeRx, fold: yt.fold, cloud: he };
function i0(e, t, n) {
  return { shape: e.shape, width: t, height: n, spec: Tu };
}
function r0(e, t, n, s) {
  const o = (t - e.width) / 2;
  if (e.centred) return e.textTop + (e.textBottom - e.textTop - s) / 2;
  const i = e.glyph ? yt.glyph + yt.glyphGap : 0, r = o + e.textX - i;
  return Eu(i0(e, t, n), r, r + i + e.textWidth, s);
}
const Le = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, zu = Tu.radius, Ll = 12, Ru = 9, Nl = { probe: 6 }, wn = { node: 6, label: 3, glyph: Ru }, Zl = { node: 10, edge: 6 }, xs = { body: 1, person: 1, labelPad: 2, reach: 600 }, pn = 1e5;
function a0(e, t, n) {
  const s = { x: 0, y: 0, width: t, height: n };
  switch (e.shape) {
    case "cylinder": {
      const o = yt.capRy;
      return {
        body: `M0 ${$(o)}A${$(t / 2)} ${$(o)} 0 0 1 ${$(t)} ${$(o)}V${$(n - o)}A${$(t / 2)} ${$(o)} 0 0 1 0 ${$(n - o)}Z`,
        detail: `M0 ${$(o)}A${$(t / 2)} ${$(o)} 0 0 0 ${$(t)} ${$(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: n - o - 1 },
        badge: { x: t, y: o },
        badgeAlign: "end",
        open: { x: t - 2, y: n - o - 1 },
        ring: s
      };
    }
    case "pipe": {
      const o = yt.pipeRx;
      return {
        body: `M${$(o)} 0H${$(t - o)}A${$(o)} ${$(n / 2)} 0 0 1 ${$(t - o)} ${$(n)}H${$(o)}A${$(o)} ${$(n / 2)} 0 0 1 ${$(o)} 0Z`,
        detail: `M${$(t - o)} 0A${$(o)} ${$(n / 2)} 0 0 0 ${$(t - o)} ${$(n)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: n - 3 },
        badge: { x: t - o * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: t - o * 0.4, y: n - 3 },
        ring: s
      };
    }
    case "person": {
      const o = ue, i = t / 2, r = `M${$(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i + o.headR)} ${o.headCy}Z`, a = $(i - o.shoulderHalf), l = $(i + o.shoulderHalf), c = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(i - o.curveCtrlX)} ${o.shoulderTop} ${$(i)} ${o.shoulderTop}C${$(i + o.curveCtrlX)} ${o.shoulderTop} ${l} ${o.curveCtrlY} ${l} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = he, i = (n - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), l = r / a;
      let c = `M${$(o.side)} ${$(n)}H${$(t - o.side)}A${$(i)} ${$(i)} 0 0 0 ${$(t - o.side)} ${$(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = t - o.side - (h + 1) * l;
        c += `A${$(l * o.bumpRadius)} ${$(l * o.bumpRadius)} 0 0 0 ${$(u)} ${$(o.base)}`;
      }
      return c += `A${$(i)} ${$(i)} 0 0 0 ${$(o.side)} ${$(n)}Z`, {
        body: c,
        detail: null,
        status: { x: o.side + 8, y: o.base - 3 },
        mark: { x: o.side + 8, y: n },
        badge: { x: t - o.side + 4, y: o.base - 2 },
        badgeAlign: "end",
        open: { x: t - o.side + 2, y: n },
        ring: s
      };
    }
    case "page": {
      const o = yt.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${$(t - o)}L${$(t)} ${$(o)}V${$(n - 4)}A4 4 0 0 1 ${$(t - 4)} ${$(n)}H4A4 4 0 0 1 0 ${$(n - 4)}Z`,
        detail: `M${$(t - o)} 0V${$(o)}H${$(t)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: t - o, y: 0 },
        badgeAlign: "end",
        open: { x: t, y: n },
        ring: s
      };
    }
    default:
      return { body: Lt(0, 0, t, n, zu), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: t, y: 0 }, badgeAlign: "end", open: { x: t, y: n }, ring: s };
  }
}
function l0(e, t) {
  const n = e.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, i = (n.width + 2 * t) / Math.max(1, n.width), r = (n.height + 2 * t) / Math.max(1, n.height);
  return { d: e.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(i)} ${$(r)}) translate(${$(-s)} ${$(-o)})` };
}
class c0 {
  constructor(t, n, s, o, i, r, a, l) {
    this.id = s, this.rect = o, this.box = i, this.env = r, this.frame = a, this.paths = a0(i, o.width, o.height), this.dx = (o.width - i.width) / 2, this.dy = i.shape === "person" ? 0 : (o.height - i.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = S(t, "g", { class: `rv-node rv-kind-${i.kind}`, "data-id": s, transform: re(o.x, o.y) }, n);
    const c = S(t, "g", {}, this.root);
    this.rings = new Ie(t, c), this.fill = S(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.light = S(t, "path", { class: "rv-pass", d: this.paths.body, opacity: 0 }, this.root), a && (this.openFill = S(t, "path", { class: "rv-open-body" }, this.root)), this.hatch = S(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: l }, this.root), this.paths.detail && (this.detail = S(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let u = 0; u < 2; u++)
      this.outlines.push({
        closed: S(t, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? S(t, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = S(t, "line", { class: "rv-frame-rule" }, this.root)), i.glyph && (this.kind = lu(t, i.kind), this.root.appendChild(this.kind)), this.labelGroup = S(t, "g", {}, this.root), this.labels = [0, 1].map(() => new Vt(t, this.labelGroup, "rv-label", C.label, r.measure)), a && (this.prefix = new Vt(t, this.root, "rv-frame-prefix", C.frameTitle, r.measure)), this.subGroup = S(t, "g", {}, this.root);
    const h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Vt(t, this.subGroup, h, i.subStyle, r.measure)), a && (this.open = Vy(t), this.root.appendChild(this.open), A(this.open, "transform", re(this.paths.open.x, this.paths.open.y))), this.mark = new Oe(t, this.root, qe, (u, d) => ({ element: an(u, d), dots: [] })), a && (this.openMark = new Oe(t, this.root, qe, (u, d) => ({ element: an(u, d), dots: [] }))), this.status = new Oe(t, this.root, hn, (u, d) => d === "idle" ? null : oo(u, d)), this.badge = new un(t, this.root, r);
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
  lines(t, n) {
    if (t === null) return 0;
    const s = `${n ? "s" : "l"}:${t}`;
    let o = this.lineCache.get(s);
    return o === void 0 && (o = fe(t, n ? this.box.subStyle : C.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(t, n) {
    const s = vu(this.lines(t, !1), this.lines(n, !0), this.box.subStyle);
    return this.box.centred ? this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2 : r0(this.box, this.rect.width, this.rect.height, s);
  }
  morphRect(t) {
    const n = this.local;
    return !n || t <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: At(0, n.x, t), y: At(0, n.y, t), width: At(this.rect.width, n.width, t), height: At(this.rect.height, n.height, t) };
  }
  draw(t, n, s, o, i) {
    const r = de(t), a = t.visible * r;
    if (this.shown = a, Z(this.root, a), a <= 0) return;
    const l = this.local ? vt(n) : 0;
    this.openShown = this.open ? 1 - l : 0;
    const c = this.box.shape === "person" ? xs.person : xs.body;
    Z(this.light, vt(i * (1 - l) * c / Math.max(r, 1e-3)));
    const h = this.box, u = jt(t.status, "off"), d = jt(t.status, "error"), f = jt(t.mark, "removed"), p = this.morphRect(l), g = Lt(p.x, p.y, p.width, p.height, At(zu, Jt.radius, l));
    if (this.openFill) {
      A(this.openFill, "d", g);
      for (const K of this.outlines) K.open && A(K.open, "d", g);
    }
    const m = l > 0 ? 1 : 0;
    Z(this.fill, (1 - u) * (1 - m)), this.openFill && Z(this.openFill, m), A(this.hatch, "d", l > 0.5 ? g : this.paths.body), Z(this.hatch, d), this.detail && Z(this.detail, 1 - l), Pt(t.mark).forEach(([K, _t], tt) => {
      const st = this.outlines[tt];
      if (st) {
        if (st.mark !== K) {
          st.mark = K;
          const z = `rv-outline${K ? ` rv-m-${K}` : ""}`;
          A(st.closed, "class", z), st.open && A(st.open, "class", z);
        }
        Z(st.closed, _t * (st.open ? 1 - m : 1)), st.open && Z(st.open, _t * m);
      }
    });
    const b = h.centred ? "middle" : "start";
    Pt(t.label).forEach(([K, _t], tt) => {
      const st = this.labels[tt];
      st && (st.set(K, { x: 0, y: 0, anchor: b, width: h.textWidth, line: C.label.line }), st.opacity(_t), st.strike(f), st.fill(u > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(u * 100)}%, var(--rv-text))` : null));
    });
    const x = this.textTop(t.label.to, t.sublabel.to), w = h.textX + this.dx;
    let v = w, y = x, M = 1;
    const E = C.frameTitle.size / C.label.size, _ = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * E, R = this.local, O = R ? R.y + Jt.title / 2 : 0, P = R ? R.x + Jt.padX + Jt.statusGap + Jt.textGap : 0, I = o ? `${o}${Xo}` : "", D = I ? this.env.measure.width(I, C.frameTitle) : 0;
    if (R && this.frame) {
      const K = Math.max(1, this.lines(t.label.to, !1)), _t = P + D + (h.centred ? _ / 2 : 0), tt = R.y + (this.frame.title - K * C.label.line * E) / 2;
      v = At(w, _t, l), y = At(x, tt, l), M = At(1, E, l);
    }
    A(this.labelGroup, "transform", re(v, y, M)), this.kind && (A(this.kind, "transform", re(w - yt.glyph - yt.glyphGap, x + C.label.line / 2 - yt.glyph / 2)), Z(this.kind, 1 - l));
    const L = x + (t.label.to === null ? 0 : this.lines(t.label.to, !1) * C.label.line + yt.subGap);
    Pt(t.sublabel).forEach(([K, _t], tt) => {
      const st = this.subs[tt];
      st && (st.set(K, { x: w, y: L, anchor: b, width: h.textWidth, line: h.subStyle.line }), st.opacity(_t * (1 - l)));
    });
    const nt = vt(2 * l - 1);
    if (this.prefix && R && (this.prefix.set(I || null, { x: p.x + (P - R.x), y: p.y + (Jt.title - C.frameTitle.line) / 2, anchor: "start", width: 1e5, line: C.frameTitle.line }), this.prefix.opacity(nt)), this.rule && this.frame) {
      const K = p.y + this.frame.title;
      A(this.rule, "x1", p.x), A(this.rule, "x2", p.x + p.width), A(this.rule, "y1", K), A(this.rule, "y2", K), Z(this.rule, nt);
    }
    const it = this.paths;
    this.open && Z(this.open, 1 - l);
    const at = R ? { x: R.x + Jt.padX + Ru - 1, y: O } : it.status;
    this.status.draw(t.status, { x: At(it.status.x, at.x, l), y: At(it.status.y, at.y, l), scale: 1 }, s);
    const rt = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * M, ot = h.centred ? v + rt / 2 : v + rt, ut = vt(2 * l - 1);
    l > 0 && this.openMark ? (this.mark.draw(t.mark, { x: it.mark.x, y: it.mark.y, scale: 1 }, 0), Z(this.mark.group, vt(1 - 2 * l)), this.openMark.draw(t.mark, { x: ot + Jt.markGap, y: y + C.label.line * M / 2, scale: 1 }, 0), Z(this.openMark.group, ut)) : (this.mark.draw(t.mark, { x: it.mark.x, y: it.mark.y, scale: 1 }, 0), Z(this.mark.group, 1), this.openMark && Z(this.openMark.group, 0));
    const Y = R ? { x: R.x + R.width - Jt.badgeInset, y: O } : it.badge;
    this.badge.draw(t.badge, { x: At(it.badge.x, Y.x, l), y: At(it.badge.y, Y.y, l), scale: 1, align: l > 0.5 ? "end" : it.badgeAlign }), this.rings.draw(t.pulses, (K) => l > 0 ? { d: Lt(p.x - K, p.y - K, p.width + 2 * K, p.height + 2 * K, Jt.radius + K) } : l0(it, K));
  }
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: n } = this.rect;
    return [
      this.status.cover((o) => o === "idle" ? null : Ut.status(o), t, n),
      this.mark.cover(Ut.mark, t, n),
      this.openMark?.cover(Ut.mark, t, n) ?? null,
      this.badge.cover(t, n),
      this.openShown > 0 ? cu(t + this.paths.open.x, n + this.paths.open.y, Ut.open) : null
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
    const n = this.paths.ring, s = Math.max(this.box.textWidth, n.width), o = this.box.textTop - xs.labelPad;
    return [
      { x: t.x + n.x, y: t.y + n.y, width: n.width, height: n.height },
      { x: t.x + (t.width - s) / 2, y: t.y + o, width: s, height: t.height - o }
    ];
  }
  maskInto(t, n) {
    if (this.box.shape === "person") {
      for (const s of this.hideRects()) S(t, "rect", { ...s, fill: "black" }, n);
      return;
    }
    S(t, "path", { d: this.paths.body, transform: re(this.rect.x, this.rect.y), fill: "black" }, n);
  }
  room(t, n) {
    const s = this.hideRects(), o = (a) => s.some((l) => a.x >= l.x - 0.5 && a.x <= l.x + l.width + 0.5 && a.y >= l.y - 0.5 && a.y <= l.y + l.height + 0.5), i = (a) => ({ x: t.x + n.x * a, y: t.y + n.y * a });
    let r = 0;
    for (; r < xs.labelPad * 4 && !o(i(r)); ) r += 1;
    for (; r < xs.reach && o(i(r + 1)); ) r += 1;
    return r;
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = le(t, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const t = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) t.push({ x: this.rect.x + n.x - wn.glyph, y: this.rect.y + n.y - wn.glyph, width: 2 * wn.glyph, height: 2 * wn.glyph });
    return t;
  }
}
let h0 = class {
  constructor(t, n, s, o, i) {
    this.id = s, this.rects = o, this.root = S(t, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((r) => {
      const a = new Ie(t, S(t, "g", {}, this.root)), l = { x: r.x, y: r.y, width: r.width, height: r.height, rx: Ll };
      S(t, "rect", { ...l, class: "rv-group-frame rv-group-fill" }, this.root);
      const c = [0, 1].map(() => ({ el: S(t, "rect", { ...l, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new Vt(t, this.root, "rv-group-label", C.groupLabel, i.measure));
      return { rect: r, outlines: c, labels: h, rings: a };
    }), this.mark = new Oe(t, this.root, qe, (r, a) => ({ element: an(r, a), dots: [] })), this.badge = new un(t, this.root, i);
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
    return this.shown <= 0 ? [] : [this.mark.cover(Ut.mark), this.badge.cover()].filter((t) => t !== null);
  }
  titleRects() {
    return this.rects.map((t) => ({ x: t.x, y: t.y, width: Math.min(t.width, Le.padX * 2 + this.titleWidth + 2 * Le.markGap), height: Le.height }));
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
    const n = t.visible * de(t);
    if (this.shown = n, Z(this.root, n), n <= 0) return;
    const s = jt(t.mark, "removed");
    for (const r of this.parts) {
      Pt(t.mark).forEach(([l, c], h) => {
        const u = r.outlines[h];
        u && (u.mark !== l && (u.mark = l, A(u.el, "class", `rv-group-frame rv-group-outline${l ? ` rv-m-${l}` : ""}`)), Z(u.el, c));
      }), Pt(t.label).forEach(([l, c], h) => {
        const u = r.labels[h];
        u && (u.set(l, { x: r.rect.x + Le.padX, y: r.rect.y + Le.top, anchor: "start", width: Math.max(60, r.rect.width - 2 * Le.padX), line: C.groupLabel.line }), u.opacity(c), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      });
      const a = r.rect;
      r.rings.draw(t.pulses, (l) => ({ d: Lt(a.x - l, a.y - l, a.width + 2 * l, a.height + 2 * l, Ll + l) }));
    }
    const o = this.rect, i = o.y + Le.top + C.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + Le.padX + this.titleWidth + Le.markGap, y: i, scale: Le.markScale }, 0), this.badge.draw(t.badge, { x: o.x + o.width - Le.badgeInset, y: i, scale: 1, align: "end" });
  }
};
class u0 {
  constructor(t, n, s, o, i, r) {
    this.stub = s, this.line = new ca(t, n, s.edge, s.route, o, i, r, "rv-edge rv-stub"), this.name = new Vt(t, this.line.extra, "rv-stub-name", Is, r.measure);
  }
  stub;
  line;
  name;
  draw(t, n, s) {
    this.line.draw(t, 0, n), !(n * t.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: Is.line });
  }
}
class d0 {
  constructor(t, n, s) {
    this.env = s, this.holder = S(t, "g", {}, n), this.root = S(t, "g", { class: "rv-packet" }, this.holder), this.halo = S(t, "path", { class: "rv-packet-halo" }, this.root), this.shape = S(t, "path", { class: "rv-packet-shape" }, this.root), this.cross = S(t, "path", { class: "rv-packet-cross" }, this.root), this.text = S(t, "text", { "text-anchor": "middle", y: Tn(C.packet.size) }, this.root);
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
  hideIn(t, n, s, o) {
    if (this.maskKey === t) return;
    this.maskKey = t;
    const i = this.holder.ownerDocument;
    this.mask?.remove();
    const r = S(i, "mask", { id: s, maskUnits: "userSpaceOnUse", x: -pn, y: -pn, width: 2 * pn, height: 2 * pn }, n);
    S(i, "rect", { x: -pn, y: -pn, width: 2 * pn, height: 2 * pn, fill: "white" }, r);
    for (const a of o) a.maskInto(i, r);
    this.mask = r, A(this.holder, "mask", `url(#${s})`);
  }
  hide() {
    Z(this.root, 0), this.clearMask(), A(this.holder, "visibility", "hidden");
  }
  clearMask() {
    this.maskKey !== "" && (this.maskKey = "", this.mask?.remove(), this.mask = null, A(this.holder, "mask", null));
  }
  setup(t, n) {
    if (this.tone === t && this.label === n) return;
    this.tone = t, this.label = n, A(this.root, "class", `rv-packet rv-packet-${t}`);
    const s = t === "error" ? oe.errorRoom : 0, o = oe.height, i = ha(n, t, this.env.measure);
    this.width = i;
    const r = i / 2, a = oe.dotWidth / 2;
    this.half = { x: r, y: n === null ? t === "event" ? r : a : o / 2 };
    let l;
    if (t === "event") {
      const c = n === null ? r : 7;
      l = n === null ? `M0 ${-r}L${r} 0 0 ${r}${-r} 0Z` : `M${-r} 0L${-r + c} ${-o / 2}H${r - c}L${r} 0L${r - c} ${o / 2}H${-r + c}Z`;
    } else {
      const c = n === null ? Math.min(r, a) : o / 2;
      l = Lt(-r, -(n === null ? a : o / 2), i, n === null ? 2 * a : o, c);
    }
    if (A(this.shape, "d", l), A(this.halo, "d", l), A(this.text, "x", s / 2), this.text.textContent = n ?? "", t === "error") {
      const c = -r + 9;
      A(this.cross, "d", `M${$(c - 2.6)} -2.6L${$(c + 2.6)} 2.6M${$(c + 2.6)} -2.6L${$(c - 2.6)} 2.6`), Z(this.cross, 1);
    } else Z(this.cross, 0);
  }
}
class f0 {
  constructor(t, n, s, o) {
    this.owner = s, this.index = o, this.root = S(t, "g", { class: "rv-level" }, n), this.groups = S(t, "g", {}, this.root), this.edges = S(t, "g", {}, this.root), this.nodes = S(t, "g", {}, this.root), this.frames = S(t, "g", {}, this.root), this.stubs = S(t, "g", {}, this.root), this.packets = S(t, "g", {}, this.root);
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
function p0(e, t, n) {
  const s = t.x + oe.halo, o = t.y + oe.halo, i = { x: e.x - s, y: e.y - o, width: 2 * s, height: 2 * o }, r = Ny(i, n);
  return r.length === 1 && r[0] === i ? [{ rect: i, radius: o }] : r.map((a) => ({ rect: a, radius: 0 }));
}
function wo(e) {
  return Number(e.slice(e.indexOf(":") + 1));
}
class g0 {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = Al(n.aspect), this.layout = ku(t.model, n.measure, this.aspect), this.element = S(s, "g", { class: "rv-scene rv-flow" });
    const o = S(s, "defs", {}, this.element);
    this.defs = o;
    const i = `${n.idPrefix}-hatch`;
    this.pattern = S(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), S(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = S(s, "g", { class: "rv-world" }, this.element), this.content = S(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${i})`);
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
  buildLevel(t, n) {
    const s = this.model.level(t);
    if (!s) return;
    const o = this.env.document, i = new f0(o, this.content, t, this.levels.size);
    this.levels.set(t, i);
    const r = this.layout.levels.get(t === null ? "" : t);
    for (const l of s.groups) {
      const c = this.layout.rects.get(l), h = this.layout.parts.get(l) ?? (c ? [c] : []);
      h.length > 0 && this.groups.set(l, new h0(o, i.groups, l, h, this.env));
    }
    for (const l of s.edges) {
      const c = r?.layout.edges.get(l), h = this.model.get(l);
      if (!c || !h || !r) continue;
      const u = h.style ?? "sync", d = this.layout.edgeLabels.get(l);
      this.edges.set(l, new ca(o, i.edges, l, fu(c, r.x, r.y), u, d, this.env));
      const f = this.layout.stubs.get(l);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [g, m] of f) p.set(g, new u0(o, i.stubs, m, u, d, this.env));
        this.stubs.set(l, p);
      }
    }
    const a = [];
    for (const l of s.nodes) {
      const c = this.layout.rects.get(l), h = this.layout.nodes.get(l);
      if (!c || !h) continue;
      const u = this.layout.frames.get(l) ?? null;
      this.nodes.set(l, new c0(o, u ? i.frames : i.nodes, l, c, h, this.env, u, n)), u && a.push(l);
    }
    for (const l of a) this.buildLevel(l, n);
  }
  fits(t) {
    return Al(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  frameBounds(t) {
    return this.layout.frames.get(t)?.bounds ?? this.layout.rects.get(t) ?? this.layout.top;
  }
  rectOf(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    const o = ie(n.lasting);
    if (s.type === "node") {
      if (t === o) return this.frameBounds(t);
      const a = this.layout.rects.get(t);
      return a ? St(a, Zl.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(t);
    if (o !== null && Ln(this.model, t, n.lasting)) return this.stubs.get(t)?.get(o)?.stub.bounds;
    const i = this.edges.get(t);
    if (!i) return;
    const r = i.labelRect(n.objects.get(t)?.status);
    return St(_e([...i.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...r ? [r] : []]), Zl.edge);
  }
  bounds(t, n) {
    const s = n.frame?.viewState ?? this.state(n.step);
    if (t.kind === "all") {
      const r = ie(s.lasting);
      return { rect: r !== null ? this.frameBounds(r) : this.layout.top, scale: 1 };
    }
    if (t.kind === "open") return { rect: this.frameBounds(t.id), scale: 1 };
    const o = [], i = new Set(t.ids);
    for (const r of t.ids) {
      const a = this.rectOf(r, s);
      a && o.push(a);
    }
    for (const r of this.edges.keys()) {
      const a = this.model.get(r)?.ends;
      if (i.has(r) || !a || !i.has(a[0]) || !i.has(a[1]) || !s.drawn.has(r)) continue;
      const l = this.rectOf(r, s);
      l && o.push(l);
    }
    return o.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: _e(o), scale: 1 };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    const o = n.frame?.viewState ?? this.state(n.step), i = ie(o.lasting);
    if (s.type === "edge") {
      if (i !== null && Ln(this.model, t, o.lasting)) {
        const c = this.stubs.get(t)?.get(i);
        if (!c) return;
        const h = c.line.labelRect(o.objects.get(t)?.status), u = c.stub.route.mid;
        return h ? St(h, xt.textAnchorRoom) : { x: u.x - 5, y: u.y - 5, width: 10, height: 10 };
      }
      const r = this.edges.get(t);
      if (!r) return;
      const a = r.geometry.mid, l = r.labelRect(o.objects.get(t)?.status);
      return l ? St(l, xt.textAnchorRoom) : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
    }
    if (s.type === "group") return this.groups.get(t)?.titleRect() ?? this.layout.rects.get(t);
    if (t === i) {
      const r = this.layout.frames.get(t);
      if (r) return { x: r.rect.x, y: r.rect.y, width: r.rect.width, height: r.title };
    }
    return this.layout.rects.get(t);
  }
  obstacles(t, n) {
    const s = n?.frame?.viewState ?? this.state(t), o = ie(s.lasting), i = `${String(t)}|${o ?? ""}`, r = this.obstacleCache.get(i);
    if (r) return r;
    const a = [], l = [];
    for (const [h, u] of this.nodes) {
      if (!s.drawn.has(h)) continue;
      const d = s.objects.get(h);
      if (h === o && u.frame) {
        a.push({ x: u.frame.rect.x, y: u.frame.rect.y, width: u.frame.rect.width, height: u.frame.title });
        continue;
      }
      a.push(St(u.rect, wn.node));
      const f = u.badgeRect(d?.badge ?? null);
      f && a.push(St(f, 2)), a.push(...u.cornerRects());
    }
    for (const [h, u] of this.groups)
      s.drawn.has(h) && a.push(...u.titleRects());
    for (const [h, u] of this.edges) {
      if (!s.drawn.has(h)) continue;
      const d = s.objects.get(h)?.status;
      if (o !== null && Ln(this.model, h, s.lasting)) {
        const p = this.stubs.get(h)?.get(o);
        if (!p) continue;
        const g = p.line.labelRect(d);
        g && a.push(St(g, wn.label)), a.push(St(p.stub.nameRect, wn.label)), l.push(p.line.geometry.samples);
        continue;
      }
      const f = u.labelRect(d);
      f && a.push(St(f, wn.label)), l.push(u.geometry.samples.filter((p, g, m) => g % 4 === 0 || g === m.length - 1));
    }
    for (const h of s.moment.packets) {
      const u = ha(h.label, h.tone, this.env.measure), d = this.trackFor(t, `packet:${String(h.index)}`, h.hops, u);
      if (d)
        for (const f of d.hops) {
          const p = Math.max(8, u / 2);
          for (let g = f.lo; g <= f.hi + 0.01; g += p) {
            const m = f.line.at(f.line.length > 0 ? g / f.line.length : 0).point;
            a.push({ x: m.x - u / 2, y: m.y - oe.height / 2, width: u, height: oe.height });
          }
        }
    }
    const c = { rects: a, lines: l };
    return this.obstacleCache.set(i, c), c;
  }
  trackFor(t, n, s, o) {
    const i = `${String(t)}|${n}|${String(o)}`;
    if (this.tracks.has(i)) return this.tracks.get(i) ?? null;
    const r = [];
    let a = 0;
    const l = oe.height;
    for (const f of s) {
      const p = f.edge === null ? void 0 : this.edges.get(f.edge);
      if (!p)
        return this.tracks.set(i, null), null;
      const g = f.forward ? p.geometry.samples : [...p.geometry.samples].reverse(), m = new so(g), b = m.length, x = (M, E) => {
        const _ = m.at(M / Math.max(1, b)).point, R = m.at(E / Math.max(1, b)).point, O = Math.hypot(R.x - _.x, R.y - _.y) || 1;
        return { x: (R.x - _.x) / O, y: (R.y - _.y) / O };
      }, w = (M) => Math.abs(M.x) * (o / 2) + Math.abs(M.y) * (l / 2) + oe.clear;
      let v = w(x(0, Math.min(b, Nl.probe))), y = b - w(x(b, Math.max(0, b - Nl.probe)));
      y < v && (v = b / 2, y = b / 2), r.push({ line: m, lo: v, hi: y, start: a }), a += y - v;
    }
    const c = s.length > 0 ? [s[0]?.from ?? "", ...s.map((f) => f.to)] : [], h = [];
    for (const f of new Set(c)) {
      const p = this.nodes.get(f);
      p && h.push(p);
    }
    const u = Wy({
      path: c,
      lines: r.map((f) => f.line.points),
      width: o,
      height: l,
      room: (f, p, g) => this.nodes.get(f)?.room(p, g) ?? 0
    }), d = { hops: r, total: a, width: o, passage: u, nodes: h };
    return this.tracks.set(i, d), d;
  }
  placePacket(t, n) {
    const s = t.hops[t.hops.length - 1];
    if (!s) return null;
    if (n.still || !t.passage) {
      const i = s.hi;
      return { point: s.line.at(s.line.length > 0 ? i / s.line.length : 0).point, opacity: n.opacity, lights: /* @__PURE__ */ new Map() };
    }
    const o = Hy(t.passage, n.fraction, n.lead, n.tail);
    return { point: o.point, opacity: o.opacity * n.opacity, lights: o.lights };
  }
  prefixOf(t, n) {
    return this.model.ancestors(t).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(Xo);
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, A(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
    const s = /* @__PURE__ */ new Map(), o = [], i = /* @__PURE__ */ new Set();
    for (const r of [...t.packets, ...t.landings]) {
      const a = this.levels.get(r.level);
      if (!a) continue;
      let l = a.packetViews.get(r.key);
      if (!l) {
        l = new d0(this.env.document, a.packets, this.env);
        const u = wo(r.key), d = [...a.packetViews].filter(([f]) => wo(f) > u).sort((f, p) => wo(f[0]) - wo(p[0]))[0];
        d && a.packets.insertBefore(l.holder, d[1].holder), a.packetViews.set(r.key, l);
      }
      l.setup(r.tone, r.label);
      const c = this.trackFor(t.step, r.key, r.hops, l.width), h = c ? this.placePacket(c, r) : null;
      if (!(!c || !h)) {
        for (const [u, d] of h.lights) s.set(u, Math.max(s.get(u) ?? 0, d));
        h.opacity <= 0 || (r.still ? l.clearMask() : l.hideIn(`${String(t.step)}|${r.key}`, this.defs, `${this.env.idPrefix}-pass-${String(a.index)}-${r.key.replace(/[^\w-]/g, "-")}`, c.nodes), o.push({ view: l, point: h.point, opacity: h.opacity, level: r.level, hidden: c.nodes.filter((u) => u.isPerson()).flatMap((u) => u.hideRects()) }));
      }
    }
    for (const [r, a] of this.nodes) {
      const l = t.objects.get(r);
      l && a.draw(l, t.open.get(r) ?? 0, t.busyPhase, a.frame ? this.prefixOf(r, t) : "", s.get(r) ?? 0);
    }
    for (const [r, a] of this.levels)
      r !== null && A(a.root, "visibility", (t.open.get(r) ?? 0) > 0 ? null : "hidden");
    for (const { view: r, point: a, opacity: l } of o)
      A(r.holder, "visibility", null), A(r.root, "transform", re(a.x, a.y)), Z(r.root, l), i.add(r);
    for (const r of this.levels.values()) for (const a of r.packetViews.values()) i.has(a) || a.hide();
    this.drawnCovers = this.collectCovers(t, o);
  }
  collectCovers(t, n) {
    const s = [];
    for (const o of this.groups.values()) s.push(...o.covers());
    for (const o of this.edges.values()) s.push(...o.covers());
    for (const o of this.stubs.values()) for (const i of o.values()) s.push(...i.line.covers());
    for (const o of this.nodes.values()) s.push(...o.covers());
    for (const o of n)
      o.level !== null && !((t.open.get(o.level) ?? 0) > 0) || s.push(...p0(o.point, o.view.half, o.hidden));
    return s;
  }
  covers() {
    return this.drawnCovers;
  }
  shapes(t) {
    return Kw(this.engine, this.layout, t).map((n) => {
      if (n.form !== "body") return n;
      const s = this.nodes.get(n.id);
      if (!s || n.rect.width !== s.rect.width || n.rect.height !== s.rect.height) return n;
      const o = s.outline();
      return o ? { ...n, outline: o } : n;
    });
  }
  back(t) {
    return Jw(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class m0 {
  constructor(t) {
    this.scene = t, this.model = new ia(t), this.machine = new Je(this.model.index, t.steps, nu(this.model)), this.selection = Xw(this);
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
  frame(t, n, s, o) {
    return t < 0 ? ur(this.model, this.machine, -1, 0, o, !1) : iu(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return ur(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new g0(this, t);
  }
}
const ks = /* @__PURE__ */ new Map(), b0 = 64;
function v0(e) {
  const t = JSON.stringify(e), n = ks.get(t);
  if (n) return n;
  const s = y0(e);
  if (ks.size >= b0) {
    const o = ks.keys().next().value;
    o !== void 0 && ks.delete(o);
  }
  return ks.set(t, s), s;
}
function Dl(e, t, n) {
  const s = ht.minText / yu;
  return {
    width: (e * s + 2 * ht.pad) / ht.width * ge.width,
    height: (t * s + 2 * ht.pad + n) / ht.height * ge.height
  };
}
function y0(e) {
  const t = new ia(e), n = ku(t, Ws, vr), s = ms(e.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), ht.width, Ws), o = (d) => Math.max(d.width / ge.width, d.height / ge.height);
  let i = Dl(n.top.width, n.top.height, s), r = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of e.steps) if (typeof d.open == "string") for (const f of [...t.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = Dl(f.bounds.width, f.bounds.height, s);
    o(p) > o(i) && (i = p, r = `the inside of "${d}"`);
  }
  const l = [...t.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), c = l.length > 0 ? ` (the longest: ${kt(l)})` : "", u = [...t.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: i.width,
    height: i.height,
    narrower: `Make ${r} narrower: shorten the longest labels${c}, leave out nodes and edges the story does not need${u}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${r} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function Gs(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function w0(e) {
  return Gs({ ...e, id: e.id ?? iy(e.from, e.to), style: e.style ?? "sync" });
}
function x0(e) {
  return Gs({ ...e });
}
function k0(e) {
  const { inside: t, ...n } = e, s = Gs({ ...n });
  return t && (s.inside = Pu(t)), s;
}
function Pu(e) {
  return {
    direction: e.direction ?? "right",
    nodes: e.nodes.map(k0),
    edges: (e.edges ?? []).map(w0),
    groups: (e.groups ?? []).map(x0)
  };
}
function $0(e) {
  const { send: t, ...n } = e, s = Gs({ ...n });
  return t && (s.send = t.map((o) => Gs({ ...o, tone: o.tone ?? "request" }))), s;
}
function M0(e) {
  const t = Pu(e), n = {
    version: 1,
    template: "flow",
    title: e.title,
    direction: t.direction,
    nodes: t.nodes,
    edges: t.edges,
    groups: t.groups,
    steps: e.steps.map($0)
  };
  return e.id !== void 0 && (n.id = e.id), e.summary !== void 0 && (n.summary = e.summary), n;
}
const Au = [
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
], S0 = ["sync", "async", "data"], Iu = ["right", "down"], _0 = ["request", "response", "event", "data", "error"], Cu = Ct({
  id: Ft.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: we,
  to: we,
  label: ke.optional(),
  style: Ae(S0).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: Ke().optional(),
  ...xe
}), ju = Ct({
  id: Ft,
  label: ke,
  hidden: Ke().optional(),
  ...xe
}), Lu = Ct({
  id: Ft,
  kind: Ae(Au),
  label: ke,
  sublabel: Js.optional(),
  group: Ft.optional().describe("Id of a group on the same level"),
  hidden: Ke().optional(),
  get inside() {
    return O0.optional();
  },
  ...xe
}), O0 = Ct({
  direction: Ae(Iu).optional(),
  get nodes() {
    return Ot(Lu).min(1).max(J.nodesPerLevel.hard);
  },
  edges: Ot(Cu).max(J.edgesPerLevel.hard).optional(),
  groups: Ot(ju).max(J.groupsPerLevel.hard).optional()
}), E0 = Ct({
  path: Ot(we).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: ee().min(1).max(J.packetLabel.hard).optional(),
  tone: Ae(_0).optional(),
  with: hs("previous").optional().describe("Start together with the packet before it")
}), T0 = {
  direction: Ae(Iu).optional(),
  nodes: Ot(Lu).min(1).max(J.nodesPerLevel.hard),
  edges: Ot(Cu).max(J.edgesPerLevel.hard).optional(),
  groups: Ot(ju).max(J.groupsPerLevel.hard).optional()
}, z0 = {
  send: Ot(E0).max(J.packetsPerStep.hard).optional(),
  open: ee().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, R0 = Qs("flow", T0, z0), P0 = 3, A0 = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${P0 * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${C.packet.size}px; font-weight: ${C.packet.weight}; }
`, I0 = to({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: R0,
  css: A0,
  normalise: M0,
  check: (e, t, n) => {
    jy(e, t, n);
  },
  size: (e) => v0(e),
  engine: (e) => new m0(e)
}), C0 = [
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
], j0 = [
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
], L0 = 0.63;
function Fl(e) {
  const t = /* @__PURE__ */ new Map();
  let n = 0;
  for (const [s, o] of e) {
    for (const i of o) t.set(i, s);
    n = Math.max(n, s);
  }
  return { widths: t, widest: n };
}
const Wl = { regular: Fl(C0), bold: Fl(j0) }, Gl = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * L0;
    const { widths: n, widest: s } = t.weight >= 600 ? Wl.bold : Wl.regular;
    let o = 0;
    for (const i of e) o += n.get(i) ?? s;
    return o * t.size;
  }
}, mt = {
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
}, Nu = {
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
}, Ko = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function N0(e) {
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
const Zu = {
  normal: { minWidth: mt.minWidth, maxText: mt.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 }
}, Z0 = 9;
function D0(e, t) {
  const n = Z0 + mt.badgeGap;
  switch (e) {
    case "cylinder":
      return t - 8 + 2 + n;
    case "pipe":
      return t - 4.4 + mt.pipeRx * 0.7 + n;
    case "person":
      return 2 * (t + Nu.badgeDx - 16);
    case "cloud":
      return t + Ko.side - 8 + Ko.side + 8 + n;
    case "page":
      return t + mt.fold - 8 + n;
    default:
      return t - 8 + n;
  }
}
function F0(e, t, n, s = Zu.normal, o = []) {
  const i = N0(e);
  let r = 0, a = 1;
  for (const w of t) {
    let v = fe(w, C.label, s.maxText, n);
    for (let y = 1; v.length > mt.maxLines && y <= mt.widen; y++) v = fe(w, C.label, s.maxText * (1 + y / mt.widen), n);
    a = Math.max(a, v.length), r = Math.max(r, ln(v, C.label, n));
  }
  r = Math.ceil(r);
  const l = a * C.label.line, c = i !== "person", h = c ? mt.glyph + mt.glyphGap : 0;
  let u = mt.padX, d = mt.padX, f = mt.padY, p = mt.padY;
  i === "cylinder" ? (f = mt.capRy * 2 + 7, p = 9) : i === "pipe" ? (u = mt.pipeRx * 2 + 6, d = mt.pipeRx + 12) : i === "cloud" ? (u = 22, d = 22, f = 15, p = 15) : i === "page" ? d = mt.padX + 4 : i === "person" && (f = 8 + mt.figure + 6, p = 6, u = 8, d = 8);
  const g = Math.max(0, ...o.map((w) => le(w, n)));
  g > 0 && (i === "box" || i === "page") && (f = Math.max(f, mt.badgeClear)), g > 0 && i === "pipe" && (f = Math.max(f, mt.pipeBadgeClear));
  let m = u + h + r + d, b = f + l + p;
  i === "person" ? m = Math.max(m, mt.personWidth) : m = Math.max(m, s.minWidth), g > 0 && (m = Math.max(m, Math.ceil(D0(i, g)))), i !== "person" && (b = Math.max(b, mt.minHeight + (i === "cylinder" ? 8 : 0))), m = Math.ceil(m / 2) * 2, b = Math.ceil(b / 2) * 2;
  const x = i === "person" ? (m - r) / 2 : u + (m - u - d - h - r) / 2;
  return {
    shape: i,
    kind: e,
    width: m,
    height: b,
    glyph: c,
    textX: i === "person" ? m / 2 : x + h,
    textTop: f,
    textBottom: b - p,
    textWidth: r,
    centred: i === "person",
    badged: g > 0
  };
}
function Du(e) {
  const t = e.width, n = e.height, s = { x: 0, y: 0, width: t, height: n };
  switch (e.shape) {
    case "cylinder": {
      const o = mt.capRy;
      return {
        body: `M0 ${$(o)}A${$(t / 2)} ${$(o)} 0 0 1 ${$(t)} ${$(o)}V${$(n - o)}A${$(t / 2)} ${$(o)} 0 0 1 0 ${$(n - o)}Z`,
        detail: `M0 ${$(o)}A${$(t / 2)} ${$(o)} 0 0 0 ${$(t)} ${$(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: n - o - 1 },
        badge: { x: t, y: o },
        badgeAlign: "end",
        ring: s
      };
    }
    case "pipe": {
      const o = mt.pipeRx;
      return {
        body: `M${$(o)} 0H${$(t - o)}A${$(o)} ${$(n / 2)} 0 0 1 ${$(t - o)} ${$(n)}H${$(o)}A${$(o)} ${$(n / 2)} 0 0 1 ${$(o)} 0Z`,
        detail: `M${$(t - o)} 0A${$(o)} ${$(n / 2)} 0 0 0 ${$(t - o)} ${$(n)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: n - 3 },
        badge: { x: t - o * 0.4, y: 2 },
        badgeAlign: "end",
        ring: s
      };
    }
    case "person": {
      const o = Nu, i = t / 2, r = `M${$(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i + o.headR)} ${o.headCy}Z`, a = $(i - o.shoulderHalf), l = $(i + o.shoulderHalf), c = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(i - o.curveCtrlX)} ${o.shoulderTop} ${$(i)} ${o.shoulderTop}C${$(i + o.curveCtrlX)} ${o.shoulderTop} ${l} ${o.curveCtrlY} ${l} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = Ko, i = (n - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), l = r / a;
      let c = `M${$(o.side)} ${$(n)}H${$(t - o.side)}A${$(i)} ${$(i)} 0 0 0 ${$(t - o.side)} ${$(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = t - o.side - (h + 1) * l;
        c += `A${$(l * o.bumpRadius)} ${$(l * o.bumpRadius)} 0 0 0 ${$(u)} ${$(o.base)}`;
      }
      return c += `A${$(i)} ${$(i)} 0 0 0 ${$(o.side)} ${$(n)}Z`, {
        body: c,
        detail: null,
        status: { x: o.side + 8, y: o.base - 3 },
        mark: { x: o.side + 8, y: n },
        badge: { x: t - o.side, y: 0 },
        badgeAlign: "end",
        ring: s
      };
    }
    case "page": {
      const o = mt.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${$(t - o)}L${$(t)} ${$(o)}V${$(n - 4)}A4 4 0 0 1 ${$(t - 4)} ${$(n)}H4A4 4 0 0 1 0 ${$(n - 4)}Z`,
        detail: `M${$(t - o)} 0V${$(o)}H${$(t)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: t - o, y: 0 },
        badgeAlign: "end",
        ring: s
      };
    }
    default:
      return { body: Lt(0, 0, t, n, mt.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: t, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const W0 = { radius: mt.radius, capRy: mt.capRy, pipeRx: mt.pipeRx, fold: mt.fold, cloud: Ko };
function G0(e, t) {
  if (e.centred) return e.textTop + (e.textBottom - e.textTop - t) / 2;
  const n = e.glyph ? mt.glyph + mt.glyphGap : 0, s = e.textX - n, o = e.badged ? Du(e).badge.y + Ye.height / 2 : 0;
  return Eu({ shape: e.shape, width: e.width, height: e.height, spec: W0 }, s, s + n + e.textWidth, t, o);
}
const Ro = { gap: 32, compactGap: 20, narrowGap: 12, badgeClear: 20 }, Kt = {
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
}, H0 = [60, 80, 110, 150, 200, 260], xo = 10, B0 = Math.min(C.label.size, C.edgeLabel.size), Jo = ht.minText / B0, Hl = 1.25, wr = 16 / 9, U0 = 0.95, V0 = 0.99;
function Bl(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / wr) / Math.log(Hl));
  return wr * Hl ** Math.max(-8, Math.min(8, t));
}
function Po(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.get(t)?.label;
  typeof s == "string" && n.add(s);
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && n.add(i);
  }
  return [...n];
}
function Y0(e, t) {
  return e.get(t)?.change !== null || e.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
}
function X0(e, t) {
  return e.scene.steps.some((n) => {
    const s = n.set?.[t]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function q0(e, t, n, s) {
  let o = 0, i = 1;
  for (const l of Po(e, t)) {
    const c = fe(l, C.edgeLabel, n, s);
    i = Math.max(i, c.length), o = Math.max(o, ln(c, C.edgeLabel, s));
  }
  const r = Y0(e, t) ? Kt.markRoom : 0, a = Math.ceil(o);
  return { width: a + r + 2, height: i * C.edgeLabel.line, textWidth: a, markRoom: r, statusRoom: X0(e, t) ? Kt.statusRoom : 0 };
}
function ko(e, t) {
  return [e, { x: e.x + (t.x - e.x) / 3, y: e.y + (t.y - e.y) / 3 }, { x: e.x + 2 * (t.x - e.x) / 3, y: e.y + 2 * (t.y - e.y) / 3 }, t];
}
function Ul(e, t, n) {
  return [e, { x: e.x + (t.x - e.x) * 0.5523, y: e.y + (t.y - e.y) * 0.5523 }, { x: n.x + (t.x - n.x) * 0.5523, y: n.y + (t.y - n.y) * 0.5523 }, n];
}
function Vl(e, t) {
  return Kt.loopWidth + Kt.loopLabelGap + e.statusRoom + e.width + t;
}
function K0(e, t) {
  return e ? Math.max(Kt.loopHeight, t.height) : t.statusRoom + t.height + Kt.labelGap;
}
const J0 = [
  { name: "narrow", gap: Ro.narrowGap, pad: Kt.narrowPad },
  { name: "compact", gap: Ro.compactGap, pad: Kt.pad },
  { name: "normal", gap: Ro.gap, pad: Kt.pad }
];
function Li(e, t) {
  const n = /* @__PURE__ */ new Set();
  for (const s of e.scene.steps) {
    const o = s.set?.[t]?.badge;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function Q0(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map(), r = (l, c) => {
    s[l] = Math.max(s[l] ?? 0, c);
  }, a = [];
  for (const l of e.scene.messages) {
    const c = n.get(l.from), h = n.get(l.to), u = t.get(l.id);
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
    for (const f of u) (s[f] ?? 0) > (s[d] ?? 0) && (d = f);
    i.set(l.id, d), r(d, l.width);
  }
  return i;
}
function tx(e, t, n, s, o) {
  const i = e.scene, r = Zu[s.name], a = s.pad;
  la(t, [
    ...i.participants.flatMap((O) => Po(e, O.id).map((P) => [P, C.label, r.maxText])),
    ...i.messages.flatMap((O) => Po(e, O.id).map((P) => [P, C.edgeLabel, n]))
  ]), gs(t, i.participants.flatMap((O) => Li(e, O.id).map((P) => [P, C.badge])));
  const l = i.participants.map((O) => F0(O.kind, Po(e, O.id), t, r, Li(e, O.id))), c = new Map(i.messages.map((O) => [O.id, q0(e, O.id, n, t)])), h = /* @__PURE__ */ new Map();
  i.participants.forEach((O, P) => {
    h.has(O.id) || h.set(O.id, P);
  });
  const u = l.length, d = i.participants.map((O) => Li(e, O.id).length > 0), f = Array.from({ length: Math.max(0, u - 1) }, (O, P) => ((l[P]?.width ?? 0) + (l[P + 1]?.width ?? 0)) / 2 + Math.max(s.gap, d[P] ? Ro.badgeClear : 0)), p = new Array(u).fill(0);
  for (const O of i.messages) {
    const P = h.get(O.from), I = c.get(O.id);
    if (P === void 0 || !I || O.from !== O.to) continue;
    const D = Vl(I, a);
    P + 1 < u && (f[P] = Math.max(f[P] ?? 0, D)), p[P] = Math.max(p[P] ?? 0, D);
  }
  const g = Q0(e, c, h, f, a), m = [];
  for (let O = 0; O < u; O++) m.push(O === 0 ? (l[0]?.width ?? 0) / 2 : (m[O - 1] ?? 0) + (f[O - 1] ?? 0));
  const b = Math.max(0, ...l.map((O) => O.height)), x = /* @__PURE__ */ new Map();
  i.participants.forEach((O, P) => {
    const I = l[P];
    if (!I || x.has(O.id)) return;
    const D = m[P] ?? 0, L = { x: D - I.width / 2, y: b - I.height, width: I.width, height: I.height };
    x.set(O.id, { box: I, rect: L, x: D, lifeline: { top: b, bottom: b } });
  });
  let w = b + Kt.firstGap;
  const v = /* @__PURE__ */ new Map();
  let y = b;
  for (const O of i.messages) {
    const P = c.get(O.id), I = h.get(O.from), D = h.get(O.to);
    if (!P || I === void 0 || D === void 0 || v.has(O.id)) continue;
    const L = m[I] ?? 0, nt = m[D] ?? 0, it = K0(I === D, P);
    if (I === D) {
      const at = w + (it - Kt.loopHeight) / 2, rt = at + Kt.loopHeight, ot = L + Kt.loopWidth, ut = Kt.corner, Y = [
        ko({ x: L, y: at }, { x: ot - ut, y: at }),
        Ul({ x: ot - ut, y: at }, { x: ot, y: at }, { x: ot, y: at + ut }),
        ko({ x: ot, y: at + ut }, { x: ot, y: rt - ut }),
        Ul({ x: ot, y: rt - ut }, { x: ot, y: rt }, { x: ot - ut, y: rt }),
        ko({ x: ot - ut, y: rt }, { x: L, y: rt })
      ], K = { x: ot + Kt.loopLabelGap, y: at + Kt.loopHeight / 2 - P.height / 2, width: P.width, height: P.height };
      v.set(O.id, {
        id: O.id,
        self: !0,
        from: L,
        to: L,
        gap: I + 1 < u ? I : null,
        y: at,
        route: {
          segments: Y,
          mid: { x: ot, y: (at + rt) / 2 },
          axis: "vertical",
          label: K,
          labelAside: { ...K, x: K.x + P.statusRoom },
          end: { x: L, y: rt },
          endDirection: { x: -1, y: 0 },
          start: { x: L, y: at }
        },
        label: P,
        band: { x: L, y: Math.min(at, K.y), width: Vl(P, a), height: Math.max(rt, K.y + K.height) - Math.min(at, K.y) }
      }), y = Math.max(rt, K.y + K.height);
    } else {
      const at = w + it, rt = g.get(O.id) ?? Math.min(I, D), ot = { x: ((m[rt] ?? L) + (m[rt + 1] ?? nt)) / 2, y: at }, ut = { x: ot.x - P.width / 2, y: at - Kt.labelGap - P.height, width: P.width, height: P.height };
      v.set(O.id, {
        id: O.id,
        self: !1,
        from: L,
        to: nt,
        gap: rt,
        y: at,
        route: {
          segments: [ko({ x: L, y: at }, { x: nt, y: at })],
          mid: ot,
          axis: "horizontal",
          label: ut,
          labelAside: { ...ut, y: ut.y - P.statusRoom },
          end: { x: nt, y: at },
          endDirection: { x: Math.sign(nt - L), y: 0 },
          start: { x: L, y: at }
        },
        label: P,
        band: { x: Math.min(L, nt), y: w, width: Math.abs(nt - L), height: it }
      }), y = at;
    }
    w += it + Kt.rowGap;
  }
  const M = v.size > 0 ? y + Kt.lastGap : b + Kt.emptyLifeline;
  for (const O of x.values()) O.lifeline = { top: O.rect.y + O.rect.height, bottom: M };
  let E = 1 / 0, _ = -1 / 0;
  for (const O of x.values())
    E = Math.min(E, O.rect.x), _ = Math.max(_, O.rect.x + O.rect.width);
  p.forEach((O, P) => {
    O > 0 && (_ = Math.max(_, (m[P] ?? 0) + O));
  }), Number.isFinite(E) || (E = 0, _ = 0);
  const R = { x: E - xo, y: -xo, width: _ - E + 2 * xo, height: M + xo };
  return { width: R.width, height: R.height, layout: { aspect: o, wrap: n, style: s.name, heads: x, messages: v, top: R } };
}
function ex(e, t, n) {
  const s = n >= ht.width / ht.height, o = s ? ht.width : ht.height * n, i = s ? ht.width / n : ht.height;
  return Math.min(ht.maxScale, (o - 2 * ht.pad) / Math.max(1, e), (i - 2 * ht.pad) / Math.max(1, t));
}
function Fu(e, t, n) {
  const s = J0.flatMap((l) => H0.map((c) => tx(e, t, c, l, n))), o = s.map((l) => ex(l.width, l.height, n)), i = Math.max(...o), r = i >= Jo ? Math.max(Jo, i * U0) : i * V0;
  let a = s[0];
  return s.forEach((l, c) => {
    (o[c] ?? 0) >= r && (a = l);
  }), a.layout;
}
const nx = [
  { name: "participant", line: !1, hideable: !0, patch: { status: hn, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: na, badge: !1, label: !0, sublabel: !1 } }
];
class da {
  constructor(t) {
    this.scene = t;
    let n = 0;
    t.participants.forEach((s, o) => {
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
    }), t.messages.forEach((s, o) => {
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
  index = new no(nx);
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
    const n = this.rows.get(t);
    return n === void 0 ? 0 : n + 1;
  }
}
const $s = /* @__PURE__ */ new Map(), sx = 64;
function ox(e, t, n) {
  return {
    width: (e * Jo + 2 * ht.pad) / ht.width * ge.width,
    height: (t * Jo + 2 * ht.pad + n) / ht.height * ge.height
  };
}
function ix(e) {
  const t = [...e].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${kt(t)})` : "";
}
function rx(e) {
  const t = new da(e), n = Fu(t, Gl, wr), s = ms(e.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ht.width, Gl), o = ox(n.top.width, n.top.height, s), i = ix(e.messages.map((a) => a.label)), r = e.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${i} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(r)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(e.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function ax(e) {
  const t = JSON.stringify(e), n = $s.get(t);
  if (n) return n;
  const s = rx(e);
  if ($s.size >= sx) {
    const o = $s.keys().next().value;
    o !== void 0 && $s.delete(o);
  }
  return $s.set(t, s), s;
}
const lx = Au, cx = ["sync", "async", "reply"], xr = ["start", "end"], Qo = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, hx = Ct({
  id: Ft,
  kind: Ae(lx),
  label: ke,
  hidden: Ke().optional(),
  ...xe
}), ux = Ct({
  id: Ft,
  from: we.describe("Id of the participant that sends the message"),
  to: we.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: ke,
  style: Ae(cx).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...xe
}), dx = {
  participants: Ot(hx).min(1).max(Qo.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: Ot(ux).max(Qo.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, fx = {
  at: ee().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, px = Qs("sequence", dx, fx);
function Yl(e, t) {
  return { at: t, reached: e.reach(t) };
}
function gx(e, t, n) {
  return e.messages.filter((s) => {
    const o = e.rowOf(s);
    return o >= t.reached && o < n.reached;
  });
}
function mx(e, t) {
  const n = e.get(t);
  if (!n?.ends || !e.isMessage(t)) return;
  const s = new Map(e.participants.map((h) => [h, e.get(h)?.hidden ?? !1]));
  let o = 0, i = !1;
  const r = /* @__PURE__ */ new Set();
  for (const h of e.scene.steps) {
    h.at !== void 0 && (o = e.reach(h.at));
    for (const u of h.show ?? []) s.has(u) && s.set(u, !1);
    for (const u of h.hide ?? []) s.has(u) && s.set(u, !0);
    if (!(e.rowOf(t) >= o)) {
      i = !0;
      for (const u of new Set(n.ends)) s.get(u) && r.add(u);
    }
  }
  const a = r.size > 0 ? `show the ${r.size === 1 ? "participant" : "participants"} ${kt([...r])} with "show"` : "";
  if (i) return a || void 0;
  const l = `move the cursor to it with "at": ${T(t)}`, c = [...new Set(n.ends)].filter((h) => e.get(h)?.hidden === !0);
  return c.length > 0 ? `${l} and show ${kt(c)} with "show"` : l;
}
function Wu(e) {
  return {
    initial: () => Yl(e, "start"),
    lasting: (t, n) => n.at === void 0 ? t : Yl(e, n.at),
    moment: () => null,
    gate: (t, n) => !e.isMessage(t) || e.rowOf(t) < n.reached,
    gateReason: (t, n) => {
      if (!(!e.isMessage(t) || e.rowOf(t) < n.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${T(n.lasting.at)})`;
    },
    gateHint: (t) => mx(e, t),
    nameable: (t, n) => {
      if (!(n !== "show" && n !== "hide" || !e.isMessage(t)))
        return {
          message: `${T(t)} is a message, which ${T(n)} does not take.`,
          hint: n === "show" ? `Messages are drawn by the cursor: use "at": ${T(t)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (t, n) => {
      const { prev: s, cur: o } = t;
      return gx(e, s.lasting, o.lasting).filter((i) => o.drawn.has(i)).map((i) => ({
        id: `message:${i}`,
        kind: "message",
        targets: [i],
        stepOrder: n.at === i ? 0 : 1 / 0,
        sceneOrder: e.index.order(i),
        timing: { at: "message", duration: zt.message, arrives: i }
      }));
    }
  };
}
const Xl = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function bx(e, t) {
  if (typeof e != "object" || e === null || Array.isArray(e)) return e;
  const n = e.messages;
  if (!Array.isArray(n)) return e;
  let s = !1;
  const o = n.map((i, r) => {
    if (typeof i != "object" || i === null || Array.isArray(i) || !Object.prototype.hasOwnProperty.call(i, "hidden")) return i;
    s = !0, t.error(["messages", r, "hidden"], Xl.message, Xl.hint);
    const { hidden: a, ...l } = i;
    return l;
  });
  return s ? { ...e, messages: o } : e;
}
function vx(e, t, n) {
  for (const o of e.index.duplicates)
    n.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${nn(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  Ce(n, ["participants"], t.participants.length, Qo.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), Ce(n, ["messages"], t.messages.length, Qo.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences."), t.participants.length === 1 && n.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  const s = t.participants.map((o) => o.id);
  t.participants.forEach((o, i) => me(n, ["participants", i], o)), t.messages.forEach((o, i) => {
    const r = ["messages", i];
    me(n, r, o), xr.includes(o.id) && n.error([...r, "id"], `A message cannot have the id ${T(o.id)}: "at": ${T(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${T(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const l = o[a], c = e.get(l);
      c ? c.type !== "participant" && n.error([...r, a], `${T(l)} is ${Wn(c.type)}, not a participant.`, `"from" and "to" name participants: ${kt(s)}.`) : n.error([...r, a], `No participant with id ${T(l)}.`, ae(l, s) ?? `Participants: ${kt(s)}.`);
    }
  });
}
class yx {
  constructor(t, n) {
    this.model = t, this.refs = n;
  }
  model;
  refs;
  check(t) {
    const n = this.model.scene.steps[t];
    n && (this.refs.checkCommon(t, n), n.at !== void 0 && this.checkCursor(["steps", t, "at"], n.at));
  }
  checkCursor(t, n) {
    if (xr.includes(n)) return;
    const s = this.refs.sink, o = this.model.messages, i = this.model.get(n), r = o.length > 0 ? `"at" takes "start", "end" or a message id: ${kt(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!i) {
      const a = ae(n, [...xr, ...o]);
      s.error(t, `No message with id ${T(n)}.`, a ? `${a} ${r}` : r);
      return;
    }
    if (i.type !== "message") {
      const a = o.filter((l) => this.model.get(l)?.ends?.includes(n));
      s.error(t, `${T(n)} is ${Wn(i.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${T(n)}: ${kt(a)}. Use one of them, "start" or "end".` : r);
    }
  }
}
function wx(e, t) {
  const n = t.sink, s = new da(e);
  vx(s, e, n), Ht(n, ["title"], e.title, J.sceneTitle, "The title"), Ht(n, ["summary"], e.summary, J.summary, "The summary"), eo(n, e.steps.length, t.inDeck);
  const o = new Je(s.index, e.steps, Wu(s)), i = new yx(s, o.refs(n));
  return e.steps.forEach((r, a) => i.check(a)), { model: s, states: o.states };
}
function xx(e, t, n) {
  if (n !== "full") return !1;
  const s = e.state(t);
  if (s.pulse.length > 0) return !0;
  for (const [o, i] of s.objects) if (i.status === "busy" && s.drawn.has(o)) return !0;
  return !1;
}
function kx(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.objectFrames(n, r, o, i, (c, h) => h ? Qt(o.byId.get(`message:${c}`), r) : 1), l = /* @__PURE__ */ new Map();
  if (i === "full")
    for (const c of e.messages) {
      const h = o.byId.get(`message:${c}`), u = a.get(c);
      !h || !u || u.entering !== "appear" || (l.set(c, be(Qt(h, r))), a.set(c, { ...u, visible: 1 }));
    }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: xx(t, n, i),
    step: n,
    t: r,
    motion: i,
    objects: a,
    drawing: l,
    busyPhase: wi(r, i)
  };
}
function ql(e, t, n, s, o) {
  const i = e.settled(t, n, s, o);
  return { common: i.common, step: t, t: 0, motion: s, objects: i.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const $x = {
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
}, Mx = {
  sync: "sync call (solid line)",
  async: "async message (dashed line, open arrowhead)",
  reply: "reply (dotted line)"
};
function Sx(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function Gu(e, t) {
  const n = e.get(t), s = n?.participant ?? n?.message, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function _x(e, t, n, s) {
  const o = e.get(t);
  if (o?.type !== "participant" || o.kind === null) return;
  const i = [];
  for (const r of e.messages) {
    const a = e.get(r)?.ends;
    if (!a || !n.drawn.has(r)) continue;
    const l = s.objects.get(r)?.label ?? null;
    a[0] === t && i.push({ role: "sends-to", id: a[1], label: n.label(a[1]), via: r, viaLabel: l }), a[1] === t && i.push({ role: "receives-from", id: a[0], label: n.label(a[0]), via: r, viaLabel: l });
  }
  return { type: "participant", noun: $x[o.kind], kind: o.kind, ...Gu(e, t), relations: i };
}
function Ox(e, t, n) {
  const s = e.get(t);
  if (s?.type !== "message" || !s.ends) return;
  const [o, i] = s.ends, r = s.style ?? "sync", a = [];
  n.drawn.has(o) && a.push({ role: "from", id: o, label: n.label(o) }), n.drawn.has(i) && a.push({ role: "to", id: i, label: n.label(i) });
  const l = [o === i ? `from ${T(n.label(o))} to itself` : `from ${T(n.label(o))} to ${T(n.label(i))}`, Mx[r]], c = e.rowOf(t) + 1;
  return {
    type: "message",
    noun: "Message",
    ...Gu(e, t),
    extra: { style: r, from: o, to: i },
    where: l,
    told: ["from", "to"],
    relations: a,
    sentences: [`It is message ${String(c)} of ${String(e.messages.length)} in the exchange.`]
  };
}
function Ex(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => [...t.participants.filter((s) => n.has(s)), ...t.messages.filter((s) => n.has(s))],
    label: (n, s) => Sx(s, n),
    facts: (n, s) => {
      const o = s.state;
      return t.get(n)?.type === "participant" ? _x(t, n, s, o) : Ox(t, n, s);
    }
  };
}
function Tx(e, t, n, s) {
  const o = e.state(Math.max(-1, Math.min(e.stepCount - 1, s.step))), i = [];
  for (const r of e.model.participants) {
    const a = t(r);
    a && o.drawn.has(r) && i.push({ id: r, form: "body", rect: a.rect, radius: a.radius });
  }
  for (const r of e.model.messages) {
    const a = n(r);
    if (!a || !o.drawn.has(r)) continue;
    const l = a.label(o.objects.get(r)?.status ?? "idle");
    i.push({ id: r, form: "line", points: a.points, areas: l ? [l] : [] });
  }
  return i;
}
const zx = 9, ts = { head: 6, label: 3, glyph: zx }, Kl = { head: 10, message: 6 }, Be = { side: 22, above: 34, below: 26 };
function Rx(e, t) {
  const n = e.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, i = (n.width + 2 * t) / Math.max(1, n.width), r = (n.height + 2 * t) / Math.max(1, n.height);
  return { d: e.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(i)} ${$(r)}) translate(${$(-s)} ${$(-o)})` };
}
function Px(e, t) {
  const n = { x: e.x - t.x * (Rt.length + Rt.back), y: e.y - t.y * (Rt.length + Rt.back) }, s = { x: e.x - t.x * (Rt.length + 1), y: e.y - t.y * (Rt.length + 1) }, o = { x: -t.y, y: t.x }, i = { x: n.x + o.x * Rt.half, y: n.y + o.y * Rt.half }, r = { x: n.x - o.x * Rt.half, y: n.y - o.y * Rt.half };
  return `M${$(i.x)} ${$(i.y)}L${$(e.x)} ${$(e.y)}L${$(r.x)} ${$(r.y)}M${$(s.x)} ${$(s.y)}L${$(e.x)} ${$(e.y)}`;
}
class Ax {
  constructor(t, n, s, o, i, r, a) {
    this.id = o, this.placed = i, this.env = r;
    const { box: l, rect: c } = i;
    this.paths = Du(l), this.lifeline = S(t, "line", { class: "rv-lifeline", "data-id": o, x1: i.x, x2: i.x, y1: i.lifeline.top, y2: i.lifeline.bottom }, s), this.root = S(t, "g", { class: `rv-node rv-participant rv-kind-${l.kind}`, "data-id": o, transform: re(c.x, c.y) }, n), this.rings = new Ie(t, S(t, "g", {}, this.root)), this.fill = S(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = S(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && S(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: S(t, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    l.glyph && (this.kind = lu(t, l.kind), this.root.appendChild(this.kind));
    const h = S(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Vt(t, h, "rv-label", C.label, r.measure)), this.mark = new Oe(t, this.root, qe, (u, d) => ({ element: an(u, d), dots: [] })), this.status = new Oe(t, this.root, hn, (u, d) => d === "idle" ? null : oo(u, d)), this.badge = new un(t, this.root, r);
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
    let n = this.lineCache.get(t);
    return n === void 0 && (n = fe(t, C.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(t, n)), n;
  }
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: n } = this.placed.rect;
    return [this.status.cover((s) => s === "idle" ? null : Ut.status(s), t, n), this.mark.cover(Ut.mark, t, n), this.badge.cover(t, n)].filter((s) => s !== null);
  }
  outline() {
    if (this.placed.box.shape === "box") return null;
    const { x: t, y: n } = this.placed.rect, s = this.paths.ring;
    return { d: this.paths.body, x: t, y: n, box: { x: t + s.x, y: n + s.y, width: s.width, height: s.height } };
  }
  draw(t, n) {
    const s = t.visible * de(t);
    if (this.shown = s, Z(this.root, s), Z(this.lifeline, s), s <= 0) return;
    const o = this.placed.box, i = jt(t.status, "off"), r = jt(t.status, "error"), a = jt(t.mark, "removed");
    Z(this.fill, 1 - i), Z(this.hatch, r), Pt(t.mark).forEach(([d, f], p) => {
      const g = this.outlines[p];
      g && (g.mark !== d && (g.mark = d, A(g.el, "class", `rv-outline${d ? ` rv-m-${d}` : ""}`)), Z(g.el, f));
    });
    const l = Math.max(1, this.lines(t.label.to)) * C.label.line, c = G0(o, l), h = o.centred ? "middle" : "start";
    Pt(t.label).forEach(([d, f], p) => {
      const g = this.labels[p];
      g && (g.set(d, { x: o.textX, y: c, anchor: h, width: o.textWidth, line: C.label.line }), g.opacity(f), g.strike(a), g.fill(i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(i * 100)}%, var(--rv-text))` : null));
    }), this.kind && A(this.kind, "transform", re(o.textX - mt.glyph - mt.glyphGap, c + C.label.line / 2 - mt.glyph / 2));
    const u = this.paths;
    this.status.draw(t.status, { x: u.status.x, y: u.status.y, scale: 1 }, n), this.mark.draw(t.mark, { x: u.mark.x, y: u.mark.y, scale: 1 }, 0), this.badge.draw(t.badge, { x: u.badge.x, y: u.badge.y, scale: 1, align: u.badgeAlign }), this.rings.draw(t.pulses, (d) => Rx(u, d));
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = le(t, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((t) => ({ x: this.rect.x + t.x - ts.glyph, y: this.rect.y + t.y - ts.glyph, width: 2 * ts.glyph, height: 2 * ts.glyph }));
  }
  lifelinePoints() {
    const { x: t, lifeline: n } = this.placed;
    return [
      { x: t, y: n.top },
      { x: t, y: n.bottom }
    ];
  }
}
class Ix {
  constructor(t, n, s, o, i, r) {
    if (this.placed = s, this.line = new ca(t, n.messages, s.id, s.route, o, s.label, i, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const l = Px(s.route.end, s.route.endDirection);
      for (const c of this.line.root.querySelectorAll(".rv-arrow")) A(c, "d", l);
    }
    const a = S(t, "clipPath", { id: r }, n.defs);
    this.clip = S(t, "rect", {}, a), this.clipRef = `url(#${r})`;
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
    const n = t !== void 0 && t < 1;
    if (n) {
      const s = this.placed;
      if (s.self) {
        const o = s.band;
        A(this.clip, "x", o.x - Be.side), A(this.clip, "width", o.width + 2 * Be.side), A(this.clip, "y", o.y - Be.side), A(this.clip, "height", Math.max(0, Be.side + t * (o.height + Be.side)));
      } else {
        const o = s.to >= s.from, i = s.from + t * (s.to - s.from), r = o ? s.from - Be.side : i, a = o ? i : s.from + Be.side;
        A(this.clip, "x", r), A(this.clip, "width", Math.max(0, a - r)), A(this.clip, "y", s.band.y - Be.above), A(this.clip, "height", s.band.height + Be.above + Be.below);
      }
    }
    n !== this.clipped && (this.clipped = n, A(this.line.root, "clip-path", n ? this.clipRef : null));
  }
  draw(t, n) {
    this.setClip(n), this.line.draw(t, 0);
  }
}
class Cx {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = Bl(n.aspect), this.layout = Fu(t.model, n.measure, this.aspect), this.element = S(s, "g", { class: "rv-scene rv-sequence" });
    const o = S(s, "defs", {}, this.element), i = `${n.idPrefix}-hatch`;
    this.pattern = S(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), S(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = S(s, "g", { class: "rv-world" }, this.element), this.content = S(s, "g", { class: "rv-content" }, this.world);
    const r = S(s, "g", { class: "rv-lifelines" }, this.content), a = S(s, "g", { class: "rv-messages" }, this.content), l = S(s, "g", { class: "rv-participants" }, this.content);
    for (const c of this.model.participants) {
      const h = this.layout.heads.get(c);
      h && this.heads.set(c, new Ax(s, l, r, c, h, n, `url(#${i})`));
    }
    this.model.messages.forEach((c, h) => {
      const u = this.layout.messages.get(c), d = this.model.get(c);
      !u || !d || this.messages.set(c, new Ix(s, { messages: a, defs: o }, u, d.style ?? "sync", n, `${n.idPrefix}-msg-${String(h)}`));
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
    return Bl(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  messageRect(t) {
    const n = this.messages.get(t);
    if (!n) return;
    const s = [n.labelRect(0), n.labelRect(1)].filter((o) => o !== null);
    return St(_e([...n.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...s]), Kl.message);
  }
  rectOf(t) {
    const n = this.model.get(t);
    if (n) {
      if (n.type === "participant") {
        const s = this.heads.get(t);
        return s ? St(s.rect, Kl.head) : void 0;
      }
      return this.messageRect(t);
    }
  }
  bounds(t) {
    if (t.kind !== "ids") return { rect: this.layout.top, scale: 1 };
    const n = new Set(t.ids), s = [];
    for (const i of t.ids) {
      const r = this.rectOf(i);
      r && s.push(r);
    }
    const o = t.ids.filter((i) => this.model.get(i)?.type === "participant");
    if (new Set(o).size >= 2)
      for (const i of this.messages.keys()) {
        const r = this.model.get(i)?.ends;
        if (n.has(i) || !r || r[0] === r[1] || !n.has(r[0]) || !n.has(r[1])) continue;
        const a = this.messageRect(i);
        a && s.push(a);
      }
    return s.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: _e(s), scale: 1 };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    if (s.type === "participant") return this.heads.get(t)?.rect;
    const o = this.messages.get(t);
    if (!o) return;
    const i = this.state(n.step), r = o.labelRect(i.objects.get(t)?.status), a = o.line.geometry.mid;
    return r ? St(r, xt.textAnchorRoom) : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = [], i = [];
    for (const [a, l] of this.heads) {
      if (!s.drawn.has(a)) continue;
      o.push(St(l.rect, ts.head));
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null);
      c && o.push(St(c, 2)), o.push(...l.cornerRects()), i.push(l.lifelinePoints());
    }
    for (const [a, l] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const c = l.labelRect(s.objects.get(a)?.status);
      c && o.push(St(c, ts.label)), i.push(l.line.geometry.samples.filter((h, u, d) => u % 4 === 0 || u === d.length - 1));
    }
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, A(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [s, o] of this.heads) {
      const i = t.objects.get(s);
      i && o.draw(i, t.busyPhase);
    }
    for (const [s, o] of this.messages) {
      const i = t.objects.get(s);
      i && o.draw(i, t.drawing.get(s));
    }
  }
  covers() {
    const t = [];
    for (const n of this.heads.values()) t.push(...n.covers());
    for (const n of this.messages.values()) t.push(...n.line.covers());
    return t;
  }
  shapes(t) {
    return Tx(
      this.engine,
      (s) => {
        const o = this.heads.get(s);
        return o ? { rect: o.placed.rect, radius: mt.radius } : void 0;
      },
      (s) => {
        const o = this.messages.get(s);
        return o ? { points: o.line.geometry.samples, label: (i) => o.labelRect(i) } : void 0;
      },
      t
    ).map((s) => {
      if (s.form !== "body") return s;
      const o = this.heads.get(s.id)?.outline();
      return o ? { ...s, outline: o } : s;
    });
  }
  destroy() {
    this.element.remove();
  }
}
class jx {
  constructor(t) {
    this.scene = t, this.model = new da(t), this.machine = new Je(this.model.index, t.steps, Wu(this.model)), this.selection = Ex(this);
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
    const n = this.machine.seeds(t), s = new Set(n.filter((o) => o.kind === "message").flatMap((o) => o.targets));
    return n.map((o) => {
      const i = o.targets[0];
      return o.kind === "callout" && i !== void 0 && s.has(i) ? { ...o, waitFor: i } : o;
    });
  }
  frame(t, n, s, o) {
    return t < 0 ? ql(this.machine, -1, 0, o, !1) : kx(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return ql(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new Cx(this, t);
  }
}
function Ni(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function Lx(e) {
  const t = {
    version: 1,
    template: "sequence",
    title: e.title,
    participants: e.participants.map((n) => Ni({ ...n })),
    messages: e.messages.map((n) => Ni({ ...n, style: n.style ?? "sync" })),
    steps: e.steps.map((n) => Ni({ ...n }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const Nx = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, Jl = to({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: px,
  css: Nx,
  normalise: Lx,
  check: (e, t, n) => {
    wx(t, n);
  },
  size: (e) => ax(e),
  engine: (e) => new jx(e)
}), Zx = {
  ...Jl,
  validate(e, t) {
    const n = t.sink.errors.length, s = bx(e, t.sink), o = Jl.validate(s, t);
    return t.sink.errors.length > n ? void 0 : o;
  }
}, Xt = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 }, Se = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, bt = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, ft = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, kr = { turn: 20, radius: 8 }, Ql = { keep: 0.8, tie: 1.02 }, Dx = Math.min(C.label.size, C.groupLabel.size, C.packet.size), $r = ht.minText / Dx, Mr = 16 / 9, tc = 1.25;
function ec(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Mr) / Math.log(tc));
  return Mr * tc ** Math.max(-8, Math.min(8, t));
}
function Fx(e, t, n, s = 0) {
  const o = ht.height - 2 * ht.pad - s, i = ht.height * n - 2 * ht.pad;
  return Math.min(ht.maxScale, i / Math.max(1, e), o / Math.max(1, t));
}
function Hu(e, t) {
  const n = e.variants(t, "sublabel");
  return n.length > 0 && n.every(au) ? C.sublabelMono : C.sublabel;
}
function Bu(e, t, n) {
  return e * C.label.line + (t > 0 ? Xt.subGap + t * n.line : 0);
}
function Wx(e, t, n) {
  const s = Hu(e, t);
  let o = 0, i = 1, r = 0;
  for (const c of e.variants(t, "label")) {
    const h = fe(c, C.label, Xt.maxText, n);
    i = Math.max(i, h.length), o = Math.max(o, ln(h, C.label, n));
  }
  for (const c of e.variants(t, "sublabel")) {
    const h = fe(c, s, Xt.maxText, n);
    r = Math.max(r, h.length), o = Math.max(o, ln(h, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Xt.minWidth, 2 * Xt.padX + o) / 2) * 2, l = Math.ceil(Math.max(Xt.minHeight, 2 * Xt.padY + Bu(i, r, s)) / 2) * 2;
  return { id: t, width: a, height: l, textWidth: o, subStyle: s };
}
function Gx(e, t) {
  if (e === void 0) return { width: bt.dotWidth, height: bt.dotHeight, lines: [] };
  const n = fe(e, C.packet, bt.maxText, t);
  return { width: Math.ceil(ln(n, C.packet, t)) + 2 * bt.padX, height: n.length * C.packet.line + 2 * bt.padY, lines: n };
}
function Hx(e, t) {
  const n = /* @__PURE__ */ new Map();
  let s = Xt.minHeight;
  la(t, [
    ...e.stages.flatMap((c) => [
      ...e.variants(c, "label").map((h) => [h, C.label, Xt.maxText]),
      ...e.variants(c, "sublabel").map((h) => [h, Hu(e, c), Xt.maxText])
    ]),
    ...e.lanes.flatMap((c) => e.variants(c, "label").map((h) => [h, C.groupLabel, ft.maxText])),
    ...e.scene.item !== void 0 ? [[e.scene.item, C.packet, bt.maxText]] : []
  ]), gs(t, e.lanes.flatMap((c) => e.variants(c, "badge").map((h) => [h, C.badge])));
  for (const c of e.stages) {
    const h = Wx(e, c, t);
    n.set(c, h), s = Math.max(s, h.height);
  }
  for (const c of n.values()) c.height = s;
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const c of e.lanes) {
    let h = 0, u = 1;
    for (const d of e.variants(c, "label")) {
      const f = fe(d, C.groupLabel, ft.maxText, t);
      u = Math.max(u, f.length), h = Math.max(h, ln(f, C.groupLabel, t));
    }
    o.set(c, { width: Math.ceil(h), lines: u, height: Math.max(ft.title, u * C.groupLabel.line + 2 * ft.titleTop), marked: e.marked(c) }), i.set(c, Math.max(0, ...e.variants(c, "badge").map((d) => le(d, t))));
  }
  const r = e.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let c = 1; c < r.length; c++) {
    const h = r[c - 1] ?? -1, u = r[c] ?? -1;
    for (let d = h + 1; d <= u; d++) a.add(d);
  }
  const l = /* @__PURE__ */ new Map();
  for (const c of e.stages) l.set(c, Math.max(0, ...e.variants(c, "badge").map((h) => le(h, t))));
  return { model: e, measure: t, boxes: n, stageHeight: s, token: Gx(e.scene.item, t), titles: o, badges: i, stageBadges: l, hasEnd: r.includes(e.count), traversed: a };
}
function Uu(e, t) {
  const n = e.boxes.get(t)?.width ?? 0, s = e.stageBadges.get(t) ?? 0;
  return Math.max(n, s > 0 ? s - Ye.overhang + Xt.glyph + Xt.badgeClear : 0);
}
function Vu(e) {
  return Math.max(e.token.width - Se.gap + 2 * bt.spill, Xt.minWidth);
}
function Yu(e, t) {
  return e.y + e.height + bt.gap + t.height / 2;
}
function Sr(e) {
  return e.stageHeight + bt.gap + e.token.height + bt.below;
}
function ti(e) {
  return Math.max(0, ...e.badges.values());
}
function ei(e) {
  let t = 0;
  for (const n of e.titles.values()) t = Math.max(t, ft.labelPad + n.width + (n.marked ? ft.markRoom : 0));
  return t;
}
function Xu(e) {
  return e.hasLanes ? e.lanes.filter((t) => e.stagesOf(t).length === 0) : [];
}
function qu(e, t) {
  return e.stages.map((n, s) => {
    const o = Math.floor(s / t), i = s % t, r = o % 2 === 0 ? 1 : -1;
    return { id: n, block: o, column: r > 0 ? i : t - 1 - i, dir: r };
  });
}
function Bx(e, t) {
  const n = Math.ceil(e.count / t), s = qu(e, t), o = [], i = [], r = Xu(e);
  let a = [];
  for (let l = 0; l < n; l++) {
    const c = s.filter((f) => f.block === l);
    let h = e.hasLanes ? e.lanes.filter((f) => c.some((p) => e.laneOf(p.id) === f) || l === 0 && r.includes(f)) : [null];
    const u = c[0], d = l > 0 ? e.laneOf(e.stages[l * t - 1] ?? "") : null;
    if (e.hasLanes && u && d !== null) {
      const f = a.length - 1 - a.indexOf(d), p = e.laneOf(u.id), g = [...h].reverse();
      f + g.indexOf(p) < f + h.indexOf(p) && (h = g);
    }
    h.forEach((f, p) => {
      const g = i.length, m = c.filter((b) => f === null || e.laneOf(b.id) === f);
      for (const b of m) o.push({ id: b.id, row: g, column: b.column, dir: b.dir });
      i.push({ lane: f, rows: m.length > 0 || f === null ? [g] : [], gap: f === null ? Se.rowGap : p === 0 && l > 0 ? ft.blockGap : ft.gap });
    }), a = h;
  }
  return o.sort((l, c) => e.position(l.id) - e.position(c.id)), { cells: o, parts: i };
}
function Ux(e, t, n) {
  const s = qu(e, t), o = /* @__PURE__ */ new Map(), i = s.map((c, h) => {
    const u = e.laneOf(c.id) ?? "", d = o.get(u) ?? [], f = [c.column], p = c.column + c.dir;
    n && h === s.length - 1 && p >= 0 && p < t && f.push(p);
    let g = d.findIndex((m) => f.every((b) => !m.has(b)));
    g < 0 && (d.push(/* @__PURE__ */ new Set()), g = d.length - 1);
    for (const m of f) d[g]?.add(m);
    return o.set(u, d), { ...c, lane: u, sub: g };
  }), r = [], a = /* @__PURE__ */ new Map();
  let l = 0;
  for (const c of e.lanes) {
    const h = [];
    (o.get(c) ?? []).forEach((u, d) => {
      a.set(`${c}\0${String(d)}`, l), h.push(l++);
    }), r.push({ lane: c, rows: h, gap: ft.gap });
  }
  return { cells: i.map((c) => ({ id: c.id, row: a.get(`${c.lane}\0${String(c.sub)}`) ?? 0, column: c.column, dir: c.dir })), parts: r };
}
function Vx(e, t) {
  const n = [], s = [];
  let o = 0, i = 0, r = 1;
  e.stages.forEach((a, l) => {
    const c = e.laneOf(a), h = l > 0 ? e.stages[l - 1] : void 0, u = h === void 0 || e.laneOf(h) !== c;
    if (h !== void 0) {
      const f = i + r;
      f >= 0 && f < t ? (i = f, u && o++) : (o++, r = -r);
    }
    u && s.push({ lane: c, rows: [], gap: ft.gap });
    const d = s[s.length - 1];
    d.rows.includes(o) || d.rows.push(o), n.push({ id: a, row: o, column: i, dir: r });
  });
  for (const a of Xu(e)) s.push({ lane: a, rows: [], gap: ft.gap });
  return { cells: n, parts: s };
}
function Yx(e, t, n) {
  const { model: s, token: o } = e, i = s.hasLanes, { cells: r, parts: a } = n === "runs" ? Vx(s, t) : n === "whole" ? Ux(s, t, e.hasEnd) : Bx(s, t), l = new Array(t).fill(Vu(e));
  for (const Y of r) l[Y.column] = Math.max(l[Y.column] ?? 0, Uu(e, Y.id));
  const c = o.width + bt.slot, h = -12;
  if (i && t >= 2) {
    const Y = h + ei(e) + ft.clear - (c + Se.gap / 2);
    Y > (l[0] ?? 0) && (l[0] = Math.ceil(Y));
  }
  const u = [];
  let d = c;
  for (let Y = 0; Y < t; Y++)
    u.push(d), d += (l[Y] ?? 0) + Se.gap;
  const f = d - Se.gap, p = r[r.length - 1], g = (Y) => (u[Y] ?? 0) + (l[Y] ?? 0);
  let m = f;
  e.hasEnd && p && p.dir > 0 && p.column === t - 1 && (m = f + bt.slot + o.width);
  let b = m + ft.padX;
  if (i) {
    const Y = t >= 2 ? (u[t - 1] ?? 0) - Se.gap / 2 : (u[0] ?? 0) + (l[0] ?? 0) / 2;
    b = Math.max(b, Y + ft.clear + ft.badgeEnd + ti(e)), b = Math.max(b, h + ei(e) + ft.clear + ft.badgeEnd + ti(e));
  }
  const x = /* @__PURE__ */ new Map(), w = /* @__PURE__ */ new Map();
  let v = 0;
  a.forEach((Y, K) => {
    if (K > 0 && (v += Y.gap), Y.lane === null) {
      for (const z of Y.rows)
        x.set(z, v + Se.top), v += Se.top + Sr(e);
      return;
    }
    const _t = e.titles.get(Y.lane)?.height ?? ft.title;
    let tt = v + _t;
    for (const z of Y.rows)
      x.set(z, tt + ft.top), tt += ft.top + Sr(e);
    Y.rows.length === 0 && (tt += ft.top + e.stageHeight / 2);
    const st = tt + ft.bottom;
    w.set(Y.lane, [...w.get(Y.lane) ?? [], { rect: { x: h, y: v, width: b - h, height: st - v }, title: _t }]), v = st;
  });
  const y = /* @__PURE__ */ new Map();
  for (const Y of r) y.set(Y.id, { x: u[Y.column] ?? 0, y: x.get(Y.row) ?? 0, width: l[Y.column] ?? 0, height: e.stageHeight });
  const M = (Y) => y.get(Y) ?? { x: 0, y: 0, width: 0, height: 0 }, E = (Y) => {
    const K = M(Y);
    return { x: K.x + K.width / 2, y: Yu(K, o) };
  }, _ = r[0], R = [{ x: (u[0] ?? 0) - bt.slot - o.width / 2, y: _ ? E(_.id).y : 0 }];
  for (const Y of s.stages) R.push(E(Y));
  if (p) {
    const Y = M(p.id);
    R.push({ x: p.dir > 0 ? Y.x + Y.width + bt.slot + o.width / 2 : Y.x - bt.slot - o.width / 2, y: E(p.id).y });
  }
  const O = [], P = [], I = i ? h : u[0] ?? 0, D = i ? b : f, L = [...y.values()], nt = (Y, K, _t) => {
    const tt = { x: Y - o.width / 2 - bt.halo, y: Math.min(K, _t) - o.height / 2 - bt.halo, width: o.width + 2 * bt.halo, height: Math.abs(_t - K) + o.height + 2 * bt.halo };
    return !L.some((st) => tt.x < st.x + st.width && st.x < tt.x + tt.width && tt.y < st.y + st.height && st.y < tt.y + tt.height);
  }, it = g(t - 1) + bt.swing + o.width / 2, at = (u[0] ?? 0) - bt.swing - o.width / 2, rt = (Y, K) => {
    const tt = K.y > Y.y ? [[Y, { x: Y.x, y: K.y }, K], [Y, { x: K.x, y: Y.y }, K]] : [[Y, { x: K.x, y: Y.y }, K], [Y, { x: Y.x, y: K.y }, K]];
    for (const z of tt) {
      const X = z[1];
      if (nt(X.x, Y.y, K.y)) return z;
    }
    const st = Math.abs(it - (Y.x + K.x) / 2) < Math.abs(at - (Y.x + K.x) / 2) ? it : at;
    return [Y, { x: st, y: Y.y }, { x: st, y: K.y }, K];
  };
  let ot = 0;
  O.push([R[0], R[1]]);
  for (let Y = 1; Y < r.length; Y++) {
    const K = r[Y - 1], _t = r[Y];
    if (!K || !_t) continue;
    const tt = E(K.id), st = E(_t.id), z = M(K.id), X = M(_t.id), lt = z.y + z.height / 2, et = X.y + X.height / 2;
    if (K.column !== _t.column) {
      O.push(tt.y === st.y ? [tt, st] : rt(tt, st));
      const G = K.dir > 0 ? z.x + z.width : z.x, U = K.dir > 0 ? X.x : X.x + X.width, dt = (G + U) / 2;
      P.push({ from: K.id, to: _t.id, points: lt === et ? [{ x: G, y: lt }, { x: U, y: et }] : [{ x: G, y: lt }, { x: dt, y: lt }, { x: dt, y: et }, { x: U, y: et }] });
      continue;
    }
    ot++;
    const k = K.dir, j = k > 0 ? g(K.column) + bt.swing + o.width / 2 : (u[K.column] ?? 0) - bt.swing - o.width / 2;
    O.push([tt, { x: j, y: tt.y }, { x: j, y: st.y }, st]);
    const H = k > 0 ? z.x + z.width : z.x, W = k > 0 ? X.x + X.width : X.x, V = k > 0 ? D + kr.turn : I - kr.turn;
    P.push({ from: K.id, to: _t.id, points: [{ x: H, y: lt }, { x: V, y: lt }, { x: V, y: et }, { x: W, y: et }] });
  }
  p && O.push([E(p.id), R[R.length - 1]]);
  const ut = new Set(r.map((Y) => Y.row)).size;
  return { stages: y, lanes: w, connectors: P, places: R, legs: O, columns: t, rows: ut, turns: ot, mode: n };
}
function Xx(e) {
  const { model: t, token: n } = e, s = t.hasLanes, o = n.width + bt.slot;
  let i = Math.max(Vu(e), ...t.stages.map((E) => Uu(e, E)));
  const r = -12;
  if (s) {
    const E = 2 * (r + ei(e) + ft.clear - o);
    E > i && (i = Math.ceil(E / 2) * 2);
  }
  const a = o, l = a + i / 2, c = a + i;
  let h = c + ft.padX;
  s && (h = Math.max(h, l + ft.clear + ft.badgeEnd + ti(e)), h = Math.max(h, r + ei(e) + ft.clear + ft.badgeEnd + ti(e)), e.hasEnd && (h = Math.max(h, c + bt.slot + n.width + ft.padX)));
  const u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (E, _) => (u.set(E, { x: a, y: _, width: i, height: e.stageHeight }), _ + Sr(e));
  if (s) {
    const E = [];
    for (const _ of t.stages) {
      const R = t.laneOf(_) ?? "", O = E[E.length - 1];
      O && O.lane === R ? O.ids.push(_) : E.push({ lane: R, ids: [_] });
    }
    for (const _ of t.lanes) t.stagesOf(_).length === 0 && E.push({ lane: _, ids: [] });
    for (const _ of E) {
      const R = e.titles.get(_.lane)?.height ?? ft.title;
      let O = f + R;
      for (const I of _.ids) O = p(I, O + ft.top);
      _.ids.length === 0 && (O += ft.top + e.stageHeight / 2);
      const P = O + ft.bottom;
      d.set(_.lane, [...d.get(_.lane) ?? [], { rect: { x: r, y: f, width: h - r, height: P - f }, title: R }]), f = P + ft.gap;
    }
  } else
    for (const E of t.stages) f = p(E, f + Se.top) + Se.columnGap;
  const g = (E) => {
    const _ = u.get(E) ?? { y: 0, height: 0 };
    return { x: l, y: Yu(_, n) };
  }, m = t.stages, b = g(m[0] ?? ""), x = g(m[m.length - 1] ?? ""), w = [{ x: a - bt.slot - n.width / 2, y: b.y }, ...m.map(g), { x: c + bt.slot + n.width / 2, y: x.y }], v = [[w[0], b]], y = [], M = a - bt.swing - n.width / 2;
  for (let E = 1; E < m.length; E++) {
    const _ = m[E - 1] ?? "", R = m[E] ?? "", O = g(_), P = g(R);
    v.push([O, { x: M, y: O.y }, { x: M, y: P.y }, P]);
    const I = u.get(_) ?? { y: 0, height: 0 }, D = u.get(R) ?? { y: 0 };
    y.push({ from: _, to: R, points: [{ x: l, y: I.y + I.height }, { x: l, y: D.y }] });
  }
  return v.push([x, w[w.length - 1]]), { stages: u, lanes: d, connectors: y, places: w, legs: v, columns: 1, rows: m.length, turns: 0, mode: "column" };
}
function nc(e, t) {
  return { x: e.x - t.width / 2 - bt.halo, y: e.y - t.height / 2 - bt.halo, width: t.width + 2 * bt.halo, height: t.height + 2 * bt.halo };
}
function qx(e, t, n) {
  const { token: s } = e, o = [];
  for (const p of t.stages.values()) o.push({ x: p.x - Xt.overhang, y: p.y - Xt.overhang, width: p.width + 2 * Xt.overhang, height: p.height + 2 * Xt.overhang });
  for (const p of t.lanes.values()) for (const g of p) o.push(g.rect);
  for (const p of t.connectors) for (const g of p.points) o.push({ x: g.x - 2, y: g.y - 2, width: 4, height: 4 });
  const i = /* @__PURE__ */ new Set([0, ...t.places.map((p, g) => g).filter((p) => p > 0 && p <= e.model.count)]);
  e.hasEnd && i.add(e.model.count + 1);
  for (const p of i) {
    const g = t.places[p];
    g && o.push(nc(g, s));
  }
  t.legs.forEach((p, g) => {
    if (e.traversed.has(g))
      for (const m of p) o.push(nc(m, s));
  });
  const r = _e(o), a = Se.margin - r.x, l = Se.margin - r.y, c = (p) => ({ x: p.x + a, y: p.y + l }), h = (p) => ({ x: p.x + a, y: p.y + l, width: p.width, height: p.height }), u = /* @__PURE__ */ new Map();
  for (const [p, g] of t.stages) u.set(p, h(g));
  const d = /* @__PURE__ */ new Map();
  for (const [p, g] of t.lanes) d.set(p, g.map((m) => ({ rect: h(m.rect), title: m.title })));
  const f = /* @__PURE__ */ new Map();
  for (const [p, g] of e.titles) f.set(p, { width: g.width, lines: g.lines });
  return {
    aspect: n,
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
    token: s,
    places: t.places.map(c),
    legs: t.legs.map((p) => p.map(c)),
    bounds: { x: 0, y: 0, width: r.width + 2 * Se.margin, height: r.height + 2 * Se.margin }
  };
}
function Kx(e, t, n) {
  return t <= 1 || n === "column" ? Xx(e) : Yx(e, t, n);
}
function Jx(e) {
  const t = [];
  for (let n = 1; n <= e; n++) {
    const s = Math.ceil(e / n);
    t.includes(s) || t.push(s);
  }
  return t;
}
function sc(e, t) {
  return e.turns - t.turns || t.zoom - e.zoom || t.columns - e.columns;
}
function Qx(e) {
  const t = (i) => i.reduce((r, a) => a.zoom > r.zoom ? a : r), n = e.filter((i) => i.zoom >= $r);
  if (n.length > 0) {
    const i = Math.min(...n.map((l) => l.split)), r = n.filter((l) => l.split === i), a = t(r).zoom * Ql.keep;
    return [...r.filter((l) => l.zoom >= a)].sort(sc)[0];
  }
  const s = t(e);
  return [...e.filter((i) => i.zoom >= s.zoom / Ql.tie)].sort((i, r) => i.split - r.split || sc(i, r))[0] ?? s;
}
function t1(e, t, n) {
  const s = Hx(e, t), o = ms(e.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ht.height * n, t), i = [], r = (a, l) => {
    const c = qx(s, Kx(s, a, l), n);
    i.push({ layout: c, zoom: Fx(c.bounds.width, c.bounds.height, n, o), split: c.split, turns: c.turns, columns: c.columns });
  };
  for (const a of Jx(e.count))
    a <= 1 || (r(a, "blocks"), e.hasLanes && (r(a, "runs"), r(a, "whole")));
  return r(1, "column"), i;
}
function Ku(e, t, n) {
  return Qx(t1(e, t, n)).layout;
}
function e1(e, t) {
  const n = e.places.length - 2, s = Math.max(-1, Math.min(n, t)), o = Math.floor(s);
  return s - o < 1e-9 ? Ao(e, o) : new so(e.legs[o + 1] ?? []).at(s - o).point;
}
function Ao(e, t) {
  return e.places[Math.max(0, Math.min(e.places.length - 1, t + 1))] ?? { x: 0, y: 0 };
}
const n1 = [
  { name: "stage", line: !1, hideable: !1, patch: { status: hn, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], sn = "start", us = "end";
class fa {
  constructor(t) {
    this.scene = t, this.hasLanes = t.lanes !== void 0 && t.lanes.length > 0;
    let n = 0;
    const s = new Set((t.lanes ?? []).map((o) => o.id));
    (t.lanes ?? []).forEach((o, i) => {
      const r = !this.index.get(o.id);
      this.index.add({ id: o.id, type: "lane", order: n++, path: ["lanes", i], containers: [], ends: null, label: o.label, sublabel: null, hidden: !1, change: o.change ?? null, position: this.lanes.length, lane: null }), r && this.lanes.push(o.id);
    }), t.stages.forEach((o, i) => {
      const r = !this.index.get(o.id), a = o.lane !== void 0 && s.has(o.lane) ? o.lane : null;
      this.index.add({ id: o.id, type: "stage", order: n++, path: ["stages", i], containers: a === null ? [] : [a], ends: null, label: o.label, sublabel: o.sublabel ?? null, hidden: !1, change: o.change ?? null, position: this.stages.length, lane: a }), r && (this.positions.set(o.id, this.stages.length), this.stages.push(o.id));
    }), this.index.seal();
  }
  scene;
  index = new no(n1);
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
    return t === sn || t === us || this.positions.has(t);
  }
  position(t) {
    return t === sn ? -1 : t === us ? this.stages.length : this.positions.get(t) ?? -1;
  }
  laneOf(t) {
    return this.index.get(t)?.lane ?? null;
  }
  stagesOf(t) {
    return this.stages.filter((n) => this.laneOf(n) === t);
  }
  variants(t, n) {
    const s = this.index.get(t), o = /* @__PURE__ */ new Set(), i = n === "badge" ? null : s?.[n];
    typeof i == "string" && o.add(i);
    for (const r of this.scene.steps) {
      const a = r.set?.[t]?.[n];
      typeof a == "string" && o.add(a);
    }
    return [...o];
  }
  marked(t) {
    return this.index.get(t)?.change !== null || this.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
  }
  cursorPositions() {
    const t = [-1];
    let n = sn;
    for (const s of this.scene.steps)
      s.at !== void 0 && this.isPlace(s.at) && (n = s.at), t.push(this.position(n));
    return t;
  }
}
const Ju = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 };
function s1(e) {
  const t = 1 + (e - 1) * Ju.regularShare;
  return {
    width(n, s) {
      const o = Ws.width(n, s);
      return s.family === "mono" ? o : o * (s.weight >= 600 ? e : t);
    }
  };
}
const o1 = Ju.bold.map(s1), Ms = /* @__PURE__ */ new Map(), i1 = 64, Zi = { label: 16, sublabel: 18 };
function r1(e, t, n) {
  return {
    width: (e * $r + 2 * ht.pad) / ht.width * ge.width,
    height: (t * $r + 2 * ht.pad + n) / ht.height * ge.height
  };
}
function oc(e) {
  const t = e.stages.flatMap((n) => [...e.variants(n, "label"), ...e.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${kt(t)})` : "";
}
function a1(e) {
  const t = new fa(e), n = e.steps.flatMap((r) => r.title !== void 0 ? [r.title] : []), s = (r) => Math.max(r.width / ge.width, r.height / ge.height);
  let o = { width: 0, height: 0 };
  for (const r of o1) {
    const a = Ku(t, r, Mr), l = r1(a.bounds.width, a.bounds.height, ms(n, ht.width, r));
    s(l) > s(o) && (o = l);
  }
  const i = 'Steps whose "camera" names only a few stages still show those readable.';
  return t.hasLanes ? {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(Zi.label)} characters so that each stage stays one column wide${oc(t)}. ${i}`,
    lower: `Make the pipeline lower: keep labels to about ${String(Zi.label)} characters and sublabels to about ${String(Zi.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${i}`
  } : {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${oc(t)} and the item, or merge routine stages into one. ${i}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${i}`
  };
}
function l1(e) {
  const t = JSON.stringify(e), n = Ms.get(t);
  if (n) return n;
  const s = a1(e);
  if (Ms.size >= i1) {
    const o = Ms.keys().next().value;
    o !== void 0 && Ms.delete(o);
  }
  return Ms.set(t, s), s;
}
const os = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, ni = "token";
function c1(e, t, n) {
  return e >= n || t < e ? "ok" : t === e ? "active" : "idle";
}
function Qu(e) {
  return {
    initial: () => ({ at: sn, position: -1 }),
    lasting: (t, n, s) => {
      const o = n.at !== void 0 && e.isPlace(n.at) ? n.at : t.at, i = e.position(o);
      return e.stages.forEach((r, a) => {
        const l = s.get(r);
        l && (l.status = c1(i, a, e.count));
      }), o === t.at ? t : { at: o, position: i };
    },
    moment: () => null,
    nameable: (t, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = e.get(t)?.type ?? "stage";
      return {
        message: `${T(t)} is ${Wn(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${T(t)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (t) => {
      const { prev: n, cur: s } = t;
      if (n.lasting.at === s.lasting.at) return [];
      const o = s.lasting.at, i = o !== sn && o !== us && e.isStage(o) ? [o] : [];
      return [{ id: ni, kind: "token", targets: i, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: zt.main, arrives: i }], self: null } }];
    },
    carries: (t, n, s) => n === "status" && e.isStage(t) && s.prev.lasting.at !== s.cur.lasting.at ? ni : void 0
  };
}
function h1(e, t, n) {
  for (const r of e.index.duplicates)
    n.error([...r.path, "id"], `The id ${T(r.id)} is already used at ${nn(r.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  Ce(n, ["stages"], t.stages.length, os.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = t.lanes;
  s !== void 0 && Ce(n, ["lanes"], s.length, os.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), Ht(n, ["item"], t.item, os.item, "The item");
  const o = (s ?? []).map((r) => r.id), i = t.stages.map((r) => r.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((r, a) => me(n, ["lanes", a], r)), t.stages.forEach((r, a) => {
    const l = ["stages", a];
    if (me(n, l, r), (r.id === sn || r.id === us) && n.error([...l, "id"], `A stage may not have the id ${T(r.id)}: "at": ${T(r.id)} names the place ${r.id === sn ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${T(`${r.id}-${r.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((c) => c !== r.id && c.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`), r.lane === void 0) {
      s !== void 0 && s.length > 0 && n.error([...l, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${kt(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (s === void 0) {
      n.error([...l, "lane"], `No lane with id ${T(r.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${T(r.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(r.lane)) {
      if (i.includes(r.lane)) {
        n.error([...l, "lane"], `${T(r.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${kt(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      s.length > 0 && n.error([...l, "lane"], `No lane with id ${T(r.lane)}.`, ae(r.lane, o) ?? `Lanes: ${kt(o)}.`);
    }
  });
}
function u1(e, t, n) {
  const s = [sn, us, ...e.stages];
  t.steps.forEach((o, i) => {
    const r = o.at;
    if (r === void 0 || e.isPlace(r)) return;
    const a = ["steps", i, "at"], l = e.get(r), c = `"at" takes "start", "end" or the id of a stage: ${kt(e.stages.filter((h) => h !== sn && h !== us))}.`;
    if (r === "") {
      n.error(a, '"at" is empty.', c);
      return;
    }
    if (l?.type === "lane") {
      n.error(a, `${T(r)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${kt(e.stagesOf(r))}. ${c}`);
      return;
    }
    n.error(a, `No stage with id ${T(r)}.`, ae(r, s) ?? c);
  });
}
function d1(e, t, n) {
  const s = n.sink, o = new fa(t);
  h1(o, t, s), Ht(s, ["title"], t.title, J.sceneTitle, "The title"), Ht(s, ["summary"], t.summary, J.summary, "The summary"), eo(s, t.steps.length, n.inDeck), u1(o, t, s);
  const r = new Je(o.index, t.steps, Qu(o)).refs(s);
  t.steps.forEach((a, l) => r.checkCommon(l, a));
}
function Io(e) {
  return { from: e, to: e, travel: !1, fraction: 1, position: e, out: 0, in: 1 };
}
function f1(e, t, n, s, o) {
  const i = n.byId.get(ni);
  if (!i || e === t) return Io(t);
  const r = Qt(i, s);
  if (o === "reduced") return { from: e, to: t, travel: !1, fraction: r, position: t, out: 1 - r, in: r };
  if (t < e) return { from: e, to: t, travel: !1, fraction: r, position: t, out: 1 - vt(2 * r), in: vt(2 * r - 1) };
  if (r >= 1) return Io(t);
  if (r <= 0) return Io(e);
  const a = be(r);
  return { from: e, to: t, travel: !0, fraction: a, position: e + (t - e) * a, out: 0, in: 1 };
}
function p1(e, t, n, s) {
  if (s !== "full") return !1;
  const o = t.state(n);
  return o.pulse.length > 0 ? !0 : e.stages.some((i) => o.objects.get(i)?.status === "busy");
}
function g1(e, t, n) {
  return e === t ? vt(n - t) : e > t ? vt(n - (e - 1)) : null;
}
function m1(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = t.objectFrames(n, r, o, i, () => 1), h = a.lasting.position, u = l.lasting.position, d = o.byId.get(ni);
  if (d && i === "full" && u > h) {
    const f = h + (u - h) * be(Qt(d, r));
    e.stages.forEach((p, g) => {
      const m = c.get(p);
      if (!m || m.status.from === m.status.to || g > u || a.set.get(p)?.status !== l.set.get(p)?.status) return;
      const b = g1(g, h, f);
      b !== null && c.set(p, { ...m, status: { ...m.status, p: b } });
    });
  }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: p1(e, t, n, i),
    step: n,
    t: r,
    motion: i,
    objects: c,
    token: f1(h, u, o, r, i),
    busyPhase: wi(r, i)
  };
}
function ic(e, t, n, s, o) {
  const i = e.state(t), r = e.settled(t, n, s, o);
  return { common: r.common, step: t, t: 0, motion: s, objects: r.objects, token: Io(i.lasting.position), busyPhase: 0 };
}
function b1(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function td(e, t) {
  const s = e.get(t)?.type === "lane" ? e.scene.lanes?.find((i) => i.id === t) : e.scene.stages.find((i) => i.id === t), o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function v1(e, t, n, s) {
  const o = e.position(t), i = [], r = e.stages[o - 1], a = e.stages[o + 1];
  r !== void 0 && n.drawn.has(r) && i.push({ role: "after", id: r, label: n.label(r) }), a !== void 0 && n.drawn.has(a) && i.push({ role: "before", id: a, label: n.label(a) });
  const l = e.laneOf(t), c = [];
  l !== null && n.drawn.has(l) && (i.push({ role: "inside", id: l, label: n.label(l) }), c.push(`in lane ${T(n.label(l))}`));
  const h = [`It is stage ${String(o + 1)} of ${String(e.count)}.`];
  if (s.lasting.position === o) {
    const u = e.scene.item;
    h.push(u !== void 0 ? `The item ${T(u)} is at this stage now.` : "The item is at this stage now.");
  }
  return { type: "stage", noun: "Stage", ...td(e, t), where: c, told: ["inside"], relations: i, sentences: h };
}
function y1(e, t, n) {
  const s = e.stagesOf(t).filter((o) => n.drawn.has(o)).map((o) => ({ role: "contains", id: o, label: n.label(o) }));
  return { type: "lane", noun: "Lane", ...td(e, t), relations: s };
}
function w1(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => [...t.lanes.filter((s) => n.has(s)), ...t.stages.filter((s) => n.has(s))],
    label: (n, s) => b1(s, n),
    facts: (n, s) => {
      const o = s.state, i = t.get(n)?.type;
      return i === "stage" ? v1(t, n, s, o) : i === "lane" ? y1(t, n, s) : void 0;
    }
  };
}
function x1(e, t, n) {
  const s = e.state(Math.max(-1, Math.min(e.stepCount - 1, n.step))), o = [];
  for (const i of e.model.lanes)
    if (s.drawn.has(i))
      for (const r of t.lanes.get(i) ?? []) o.push({ id: i, form: "body", rect: r.rect, radius: ft.radius });
  for (const i of e.model.stages) {
    const r = t.stages.get(i);
    r && s.drawn.has(i) && o.push({ id: i, form: "body", rect: r, radius: Xt.radius });
  }
  return o;
}
const k1 = 9, Ve = { stage: 6, glyph: k1, label: 3 }, rc = { stage: 10, lane: 4 }, si = 9;
class $1 {
  constructor(t, n, s, o, i, r, a) {
    this.id = s, this.rect = o, this.box = i, this.env = r, this.body = Lt(0, 0, o.width, o.height, Xt.radius), this.root = S(t, "g", { class: "rv-pipe-stage", "data-id": s, transform: re(o.x, o.y) }, n), this.rings = new Ie(t, S(t, "g", {}, this.root)), this.fill = S(t, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = S(t, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: S(t, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const l = S(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Vt(t, l, "rv-label", C.label, r.measure));
    const c = S(t, "g", {}, this.root), h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Vt(t, c, h, i.subStyle, r.measure)), this.mark = new Oe(t, this.root, qe, (u, d) => ({ element: an(u, d), dots: [] })), this.status = new Oe(t, this.root, hn, (u, d) => d === "idle" ? null : oo(u, d)), this.badge = new un(t, this.root, r);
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
  lines(t, n) {
    if (t === null) return 0;
    const s = `${n ? "s" : "l"}:${t}`;
    let o = this.lineCache.get(s);
    return o === void 0 && (o = fe(t, n ? this.box.subStyle : C.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: n } = this.rect;
    return [this.status.cover((s) => s === "idle" ? null : Ut.status(s), t, n), this.mark.cover(Ut.mark, t, n), this.badge.cover(t, n)].filter((s) => s !== null);
  }
  draw(t, n) {
    const s = t.visible * de(t);
    if (this.shown = s, Z(this.root, s), s <= 0) return;
    const o = this.rect.width, i = this.rect.height, r = jt(t.status, "off"), a = jt(t.mark, "removed");
    Z(this.fill, 1 - r), Z(this.hatch, jt(t.status, "error")), Pt(t.mark).forEach(([f, p], g) => {
      const m = this.outlines[g];
      m && (m.mark !== f && (m.mark = f, A(m.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), Z(m.el, p));
    });
    const l = Bu(Math.max(1, this.lines(t.label.to, !1)), this.lines(t.sublabel.to, !0), this.box.subStyle), c = (i - l) / 2, h = o / 2, u = r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(r * 100)}%, var(--rv-text))` : null;
    Pt(t.label).forEach(([f, p], g) => {
      const m = this.labels[g];
      m && (m.set(f, { x: h, y: c, anchor: "middle", width: this.box.textWidth, line: C.label.line }), m.opacity(p), m.strike(a), m.fill(u));
    });
    const d = c + Math.max(1, this.lines(t.label.to, !1)) * C.label.line + Xt.subGap;
    Pt(t.sublabel).forEach(([f, p], g) => {
      const m = this.subs[g];
      m && (m.set(f, { x: h, y: d, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), m.opacity(p));
    }), this.status.draw(t.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(t.mark, { x: 0, y: i, scale: 1 }, 0), this.badge.draw(t.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (f) => ({ d: Lt(-f, -f, o + 2 * f, i + 2 * f, Xt.radius + f) }));
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = le(t, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - si - 1, width: n, height: 2 * si + 2 };
  }
  cornerRects() {
    const t = this.rect;
    return [
      { x: t.x - Ve.glyph, y: t.y - Ve.glyph, width: 2 * Ve.glyph, height: 2 * Ve.glyph },
      { x: t.x - Ve.glyph, y: t.y + t.height - Ve.glyph, width: 2 * Ve.glyph, height: 2 * Ve.glyph }
    ];
  }
}
let M1 = class {
  constructor(t, n, s, o, i, r) {
    this.id = s, this.list = o, this.titleWidth = i, this.root = S(t, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const l = new Ie(t, S(t, "g", {}, this.root)), c = a.rect, h = { x: c.x, y: c.y, width: c.width, height: c.height, rx: ft.radius };
      S(t, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const u = [0, 1].map(() => ({ el: S(t, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), d = [0, 1].map(() => new Vt(t, this.root, "rv-group-label", C.groupLabel, r.measure));
      return { part: a, outlines: u, labels: d, rings: l };
    }), this.mark = new Oe(t, this.root, qe, (a, l) => ({ element: an(a, l), dots: [] })), this.badge = new un(t, this.root, r);
  }
  id;
  list;
  root;
  parts;
  badge;
  mark;
  titleWidth;
  get first() {
    return this.list[0] ?? { rect: { x: 0, y: 0, width: 0, height: 0 }, title: ft.title };
  }
  titleRects() {
    return this.list.map((t) => ({ x: t.rect.x, y: t.rect.y, width: Math.min(t.rect.width, ft.labelPad + this.titleWidth + ft.markRoom), height: t.title }));
  }
  shown = 0;
  covers() {
    return this.shown <= 0 ? [] : [this.mark.cover(Ut.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t) {
    const n = t.visible * de(t);
    if (this.shown = n, Z(this.root, n), n <= 0) return;
    const s = jt(t.mark, "removed");
    for (const r of this.parts) {
      const a = r.part.rect;
      Pt(t.mark).forEach(([l, c], h) => {
        const u = r.outlines[h];
        u && (u.mark !== l && (u.mark = l, A(u.el, "class", `rv-group-frame rv-group-outline${l ? ` rv-m-${l}` : ""}`)), Z(u.el, c));
      }), Pt(t.label).forEach(([l, c], h) => {
        const u = r.labels[h];
        u && (u.set(l, { x: a.x + ft.labelPad, y: a.y + ft.titleTop, anchor: "start", width: ft.maxText, line: C.groupLabel.line }), u.opacity(c), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      }), r.rings.draw(t.pulses, (l) => ({ d: Lt(a.x - l, a.y - l, a.width + 2 * l, a.height + 2 * l, ft.radius + l) }));
    }
    const o = this.first.rect, i = o.y + ft.titleTop + C.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + ft.labelPad + this.titleWidth + ft.markGap, y: i, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: o.x + o.width - ft.badgeInset, y: i, scale: 1, align: "end" });
  }
  badgeRect(t, n) {
    if (t === null) return null;
    const s = le(t, { width: (r, a) => n.width(r, a) }), o = this.first.rect, i = o.y + ft.titleTop + C.groupLabel.line / 2;
    return { x: o.x + o.width - ft.badgeEnd - s, y: i - si - 1, width: s, height: 2 * si + 2 };
  }
};
function S1(e, t) {
  const n = e[0];
  if (!n) return "";
  let s = `M${$(n.x)} ${$(n.y)}`;
  for (let i = 1; i < e.length - 1; i++) {
    const r = e[i - 1], a = e[i], l = e[i + 1], c = Math.hypot(a.x - r.x, a.y - r.y), h = Math.hypot(l.x - a.x, l.y - a.y), u = Math.min(t, c / 2, h / 2), d = { x: a.x - (a.x - r.x) / (c || 1) * u, y: a.y - (a.y - r.y) / (c || 1) * u }, f = { x: a.x + (l.x - a.x) / (h || 1) * u, y: a.y + (l.y - a.y) / (h || 1) * u };
    s += `L${$(d.x)} ${$(d.y)}Q${$(a.x)} ${$(a.y)} ${$(f.x)} ${$(f.y)}`;
  }
  const o = e[e.length - 1];
  return s += `L${$(o.x)} ${$(o.y)}`, s;
}
class _1 {
  constructor(t, n, s) {
    this.connector = s, this.root = S(t, "g", { class: "rv-connector" }, n);
    const o = s.points, i = o[o.length - 1], r = o[o.length - 2] ?? i, a = Math.hypot(i.x - r.x, i.y - r.y) || 1, l = (i.x - r.x) / a, c = (i.y - r.y) / a, h = { x: i.x - l * Rt.back, y: i.y - c * Rt.back }, u = { x: h.x - l * Rt.length, y: h.y - c * Rt.length }, d = [...o.slice(0, -1), { x: u.x + l, y: u.y + c }];
    S(t, "path", { class: "rv-edge-line", d: S1(d, kr.radius) }, this.root);
    const f = -c * Rt.half, p = l * Rt.half;
    S(t, "path", { class: "rv-arrow", d: `M${$(h.x)} ${$(h.y)}L${$(u.x + f)} ${$(u.y + p)}L${$(u.x - f)} ${$(u.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(t, n) {
    const s = t ? de(t) : 1, o = n ? de(n) : 1;
    Z(this.root, Math.min(s, o));
  }
}
class ac {
  constructor(t, n, s) {
    this.token = s, this.root = S(t, "g", { class: "rv-token" }, n);
    const o = s.width, i = s.height, r = Lt(-o / 2, -i / 2, o, i, Math.min(i / 2, 10.5));
    S(t, "path", { class: "rv-token-halo", d: r }, this.root), S(t, "path", { class: "rv-token-shape", d: r }, this.root), s.lines.forEach((a, l) => {
      const c = S(t, "text", { class: "rv-token-text", "text-anchor": "middle", x: 0, y: -i / 2 + bt.padY + l * C.packet.line + C.packet.line / 2 + Tn(C.packet.size) }, this.root);
      c.textContent = a;
    }), Z(this.root, 0);
  }
  token;
  root;
  at = null;
  cover() {
    const t = this.at;
    if (!t) return null;
    const n = this.token.width / 2 + bt.halo, s = this.token.height / 2 + bt.halo;
    return { rect: { x: t.x - n, y: t.y - s, width: 2 * n, height: 2 * s }, radius: Math.min(s, 10.5 + bt.halo) };
  }
  place(t, n) {
    if (this.at = t && n > 0 ? t : null, !t || n <= 0) {
      Z(this.root, 0);
      return;
    }
    A(this.root, "transform", re(t.x, t.y)), Z(this.root, n);
  }
}
class O1 {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = ec(n.aspect), this.layout = Ku(t.model, n.measure, this.aspect), this.element = S(s, "g", { class: "rv-scene rv-pipeline" });
    const o = S(s, "defs", {}, this.element), i = `${n.idPrefix}-hatch`;
    this.pattern = S(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), S(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = S(s, "g", { class: "rv-world" }, this.element), this.content = S(s, "g", { class: "rv-content" }, this.world);
    const r = S(s, "g", {}, this.content), a = S(s, "g", {}, this.content), l = S(s, "g", {}, this.content), c = S(s, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const u = this.layout.lanes.get(h);
      u && u.length > 0 && this.lanes.set(h, new M1(s, r, h, u, this.layout.laneTitles.get(h)?.width ?? 0, n));
    }
    for (const h of this.layout.connectors) this.connectors.push(new _1(s, a, h));
    for (const h of this.model.stages) {
      const u = this.layout.stages.get(h), d = this.layout.boxes.get(h);
      u && d && this.stages.set(h, new $1(s, l, h, u, d, n, `url(#${i})`));
    }
    this.tokens = [new ac(s, c, this.layout.token), new ac(s, c, this.layout.token)];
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
    return ec(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  tokenRect(t) {
    const n = Ao(this.layout, t), s = this.layout.token;
    return { x: n.x - s.width / 2, y: n.y - s.height / 2, width: s.width, height: s.height };
  }
  rectOf(t) {
    const n = this.model.get(t);
    if (!n) return;
    if (n.type === "lane") {
      const o = this.layout.lanes.get(t);
      return o && o.length > 0 ? St(_e(o.map((i) => i.rect)), rc.lane) : void 0;
    }
    const s = this.layout.stages.get(t);
    return s ? St(_e([s, this.tokenRect(n.position)]), rc.stage) : void 0;
  }
  bounds(t, n) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const s = [];
    for (const o of t.ids) {
      const i = this.rectOf(o);
      i && s.push(i);
    }
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: _e(s), scale: 1 };
  }
  anchor(t) {
    const n = this.model.get(t);
    if (n)
      return n.type === "lane" ? this.lanes.get(t)?.titleRects()[0] : this.layout.stages.get(t);
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = [], i = [];
    for (const [a, l] of this.stages) {
      o.push(St(l.rect, Ve.stage));
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null);
      c && o.push(St(c, 2)), o.push(...l.cornerRects());
    }
    for (const [a, l] of this.lanes) {
      o.push(...l.titleRects());
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      c && o.push(St(c, 2));
    }
    for (const a of this.layout.connectors) i.push(a.points);
    o.push(St(this.tokenRect(s.lasting.position), Ve.label));
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  drawToken(t) {
    const [n, s] = this.tokens;
    if (t.travel) {
      n.place(e1(this.layout, t.position), 1), s.place(null, 0);
      return;
    }
    n.place(t.out > 0 ? Ao(this.layout, t.from) : null, t.out), s.place(Ao(this.layout, t.to), t.in);
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, A(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [s, o] of this.lanes) {
      const i = t.objects.get(s);
      i && o.draw(i);
    }
    for (const s of this.connectors) s.draw(t.objects.get(s.connector.from), t.objects.get(s.connector.to));
    for (const [s, o] of this.stages) {
      const i = t.objects.get(s);
      i && o.draw(i, t.busyPhase);
    }
    this.drawToken(t.token);
  }
  covers() {
    const t = [];
    for (const n of this.lanes.values()) t.push(...n.covers());
    for (const n of this.stages.values()) t.push(...n.covers());
    for (const n of this.tokens) {
      const s = n.cover();
      s && t.push(s);
    }
    return t;
  }
  shapes(t) {
    return x1(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class E1 {
  constructor(t) {
    this.scene = t, this.model = new fa(t), this.machine = new Je(this.model.index, t.steps, Qu(this.model)), this.selection = w1(this);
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
  frame(t, n, s, o) {
    return t < 0 ? ic(this.machine, -1, 0, o, !1) : m1(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return ic(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new O1(this, t);
  }
}
function Di(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function T1(e) {
  const t = {
    version: 1,
    template: "pipeline",
    title: e.title,
    stages: e.stages.map((n) => Di({ ...n })),
    steps: e.steps.map((n) => Di({ ...n }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), e.item !== void 0 && (t.item = e.item), e.lanes !== void 0 && (t.lanes = e.lanes.map((n) => Di({ ...n }))), t;
}
const z1 = Ct({
  id: Ft,
  label: ke,
  ...xe
}), R1 = Ct({
  id: Ft,
  label: ke,
  sublabel: Js.optional(),
  lane: Ft.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...xe
}), P1 = {
  item: ee().min(1).max(os.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: Ot(z1).max(os.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: Ot(R1).min(1).max(os.stages.hard).describe("The stages, in the order the item passes them")
}, A1 = {
  at: ee().optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, I1 = Qs("pipeline", P1, A1), C1 = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(bt.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(C.packet.size)}px; font-weight: ${String(C.packet.weight)}; }
`, j1 = to({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: I1,
  css: C1,
  normalise: T1,
  check: d1,
  size: (e) => l1(e),
  engine: (e) => new E1(e)
}), gt = {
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
}, yn = 13, _r = 16 / 9, lc = [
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
function L1(e) {
  let t = 0, n = lc.length - 1;
  for (; t <= n; ) {
    const s = t + n >> 1, o = lc[s];
    if (e < o[0]) n = s - 1;
    else if (e > o[1]) t = s + 1;
    else return !0;
  }
  return !1;
}
const N1 = /^[\p{Lu}\p{Nd}]$/u;
function is(e, t) {
  let n = 0;
  for (const s of e)
    L1(s.codePointAt(0) ?? 0) ? n += gt.wide : t === "mono" ? n += gt.mono : t === "semibold" ? n += N1.test(s) ? gt.semiboldTall : gt.semibold : n += gt.ui;
  return n;
}
function cn(e) {
  return e === null ? "null" : typeof e == "number" ? vi(e) : typeof e == "boolean" ? e ? "true" : "false" : e;
}
function Co(e) {
  return is(cn(e), "mono");
}
function Ze(e, t, n) {
  const s = [];
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.[n];
    typeof i == "string" && s.push(i);
  }
  return s;
}
function $o(e, t) {
  return Math.max(0, ...e.map((n) => is(n, t)));
}
function Z1(e) {
  return e <= 1 ? [[[0]]] : e === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function ed(e, t, n) {
  let s = 0, o = 0;
  return t.forEach((i, r) => {
    let a = 0, l = 0;
    i.forEach((c, h) => {
      const u = e[c];
      a += u.width + (h > 0 ? n : 0), l = Math.max(l, u.height);
    }), s = Math.max(s, a), o += l + (r > 0 ? n : 0);
  }), { width: s, height: o };
}
function D1(e, t, n) {
  const s = Math.sqrt(ht.width * ht.height * t), o = s / t;
  return Math.min((s - 2 * ht.pad) / Math.max(1e-6, e.width), (o - 2 * ht.pad - n * gt.titleLinePx) / Math.max(1e-6, e.height), yn * ht.maxScale);
}
function nd(e, t, n) {
  let s = null;
  for (const o of Z1(e.length)) {
    const i = D1(ed(e, o, gt.gap), t, n);
    (!s || i > s.px * (1 + gt.tie)) && (s = { lines: o, px: i });
  }
  return s?.lines ?? [[0]];
}
function sd(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const l of e.tables.values()) {
    const c = /* @__PURE__ */ new Map(), h = (m, b) => c.set(m, Math.max(c.get(m) ?? 0, b));
    for (const m of t) {
      for (const [b, x] of m.tables.get(l.id)?.values ?? []) {
        const w = e.get(b)?.column;
        w != null && h(w, Co(x));
      }
      for (const b of m.changes) {
        if (b.kind !== "update" || b.table !== l.id || !b.previous) continue;
        const x = e.get(b.target)?.column;
        x != null && h(x, Co(b.previous.value) + Co(b.value) + gt.pad);
      }
    }
    let u = !1;
    const d = /* @__PURE__ */ new Map();
    for (const m of l.columns) {
      const b = [...m.sublabel !== null ? [m.sublabel] : [], ...Ze(e, m.global, "sublabel")];
      b.length > 0 && (u = !0);
      const x = $o([m.label, ...Ze(e, m.global, "label")], "semibold");
      d.set(m.id, gt.pad + Math.max(x + gt.glyph, $o(b, "mono"), c.get(m.id) ?? 0));
    }
    const f = Ze(e, l.id, "badge"), p = $o([l.def.label, ...Ze(e, l.id, "label")], "semibold") + gt.glyph + (f.length > 0 ? $o(f, "ui") + gt.pad : 0), g = gt.bar + [...d.values()].reduce((m, b) => m + b, 0);
    n.set(l.id, {
      id: l.id,
      width: gt.tablePad + Math.max(p, g),
      height: gt.title + gt.header + (u ? gt.sub : 0) + gt.row * l.rows.length + gt.bottom,
      title: p,
      sub: u,
      columns: d
    });
  }
  const s = e.scene.steps.flatMap((l) => l.title !== void 0 ? [l.title] : []), o = s.length === 0 ? 0 : Math.max(...s.map((l) => [...l].length)) <= gt.titleChars ? gt.titleShort : gt.titleLong, i = [...n.values()], r = nd(i, _r, o), a = ed(i, r, gt.gap);
  return { tables: n, lines: r, width: a.width, height: a.height, titleRoom: o, pictureWidth: a.width + gt.pictureX, pictureHeight: a.height + gt.pictureY + o };
}
const F1 = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function Or(e, t) {
  return `${e}.${t}`;
}
function jo(e, t) {
  return `${e}#${t}`;
}
function xn(e, t, n) {
  return `${e}#${t}.${n}`;
}
class pa {
  constructor(t) {
    this.scene = t, t.tables.forEach((n, s) => {
      if (this.tables.has(n.id)) return;
      const o = { id: n.id, index: s, def: n, columns: [], rows: [], columnById: /* @__PURE__ */ new Map(), rowById: /* @__PURE__ */ new Map() };
      this.tables.set(n.id, o);
      const i = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
      n.columns.forEach((a, l) => {
        const c = ["tables", s, "columns", l], h = i.get(a.id);
        if (h) {
          this.columnDuplicates.push({ table: n.id, id: a.id, path: c, first: h });
          return;
        }
        i.set(a.id, c), this.addColumn(o, a, -1);
      }), n.rows.forEach((a, l) => {
        const c = ["tables", s, "rows", l], h = r.get(a.id);
        if (h) {
          this.rowDuplicates.push({ table: n.id, id: a.id, path: c, first: h });
          return;
        }
        r.set(a.id, c), this.addRow(o, a, -1);
      });
    }), t.steps.forEach((n, s) => {
      for (const o of n.apply ?? []) {
        const i = this.tables.get(o.table);
        i && (o.addColumn && !i.columnById.has(o.addColumn.id) && this.addColumn(i, o.addColumn, s), o.insert && !i.rowById.has(o.insert.id) && this.addRow(i, o.insert, s));
      }
    }), t.tables.forEach((n, s) => {
      const o = this.tables.get(n.id);
      if (this.index.add(this.object(n.id, "table", ["tables", s], { table: n.id, label: n.label, hidden: n.hidden ?? !1, change: n.change ?? null })), !(!o || o.index !== s)) {
        for (const i of o.columns)
          this.index.add(this.object(i.global, "column", ["tables", s, "columns"], { table: n.id, column: i.id, containers: [n.id], label: i.label, sublabel: i.sublabel, change: "change" in i.def ? i.def.change ?? null : null }));
        for (const i of o.rows)
          this.index.add(this.object(i.global, "row", ["tables", s, "rows"], { table: n.id, row: i.id, containers: [n.id], change: "change" in i.def ? i.def.change ?? null : null }));
        for (const i of o.rows)
          for (const r of o.columns)
            this.index.add(this.object(xn(n.id, i.id, r.id), "cell", ["tables", s, "rows"], { table: n.id, row: i.id, column: r.id, containers: [i.global, r.global] }));
      }
    }), this.index.seal();
  }
  scene;
  index = new no(F1);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(t, n, s) {
    const o = { id: n.id, global: Or(t.id, n.id), label: n.label, sublabel: n.sublabel ?? null, align: n.align, addedAt: s, def: n };
    t.columns.push(o), t.columnById.set(n.id, o);
  }
  addRow(t, n, s) {
    const o = { id: n.id, global: jo(t.id, n.id), insertedAt: s, cells: n.cells, def: n };
    t.rows.push(o), t.rowById.set(n.id, o);
  }
  object(t, n, s, o) {
    return { id: t, type: n, order: this.order++, path: s, containers: [], ends: null, label: null, sublabel: null, hidden: !1, change: null, row: null, column: null, ...o };
  }
  get(t) {
    return this.index.get(t);
  }
  createdAt(t) {
    const n = this.index.get(t);
    if (!n) return 1 / 0;
    const s = this.tables.get(n.table);
    if (!s) return 1 / 0;
    const o = n.column === null ? -1 : s.columnById.get(n.column)?.addedAt ?? 1 / 0, i = n.row === null ? -1 : s.rowById.get(n.row)?.insertedAt ?? 1 / 0;
    return Math.max(o, i);
  }
  tableIds() {
    return [...this.tables.keys()];
  }
}
const W1 = ["insert", "update", "delete", "addColumn", "removeColumn"];
function G1(e, t) {
  return e === t || typeof e == "number" && typeof t == "number" && Number.isNaN(e) && Number.isNaN(t);
}
function od(e) {
  const t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Set();
  for (const s of e.tables.values()) {
    const o = s.rows.filter((a) => a.insertedAt < 0), i = s.columns.filter((a) => a.addedAt < 0), r = /* @__PURE__ */ new Map();
    for (const a of i) n.add(a.global);
    for (const a of o) {
      n.add(a.global);
      for (const l of i) {
        const c = xn(s.id, a.id, l.id);
        n.add(c), Object.prototype.hasOwnProperty.call(a.cells, l.id) && r.set(c, a.cells[l.id]);
      }
    }
    t.set(s.id, { rows: o.map((a) => a.id), columns: i.map((a) => a.id), deleted: /* @__PURE__ */ new Map(), removed: /* @__PURE__ */ new Map(), values: r });
  }
  return { tables: t, exists: n, changes: [] };
}
const H1 = { error: () => {
}, warn: () => {
} };
function cc(e, t) {
  const n = e.lastIndexOf(t);
  return n > 0 ? e.slice(n + 1) : null;
}
class B1 {
  constructor(t, n, s, o, i = H1) {
    this.model = t, this.previous = n, this.step = s, this.objects = o, this.report = i;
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
    t.forEach((s, o) => this.entry(s, o));
    const n = new Map(this.previous.tables);
    for (const [s, o] of this.work) n.set(s, o);
    return { tables: n, exists: this.exists ?? this.previous.exists, changes: this.changes };
  }
  table(t) {
    let n = this.work.get(t);
    if (!n) {
      const s = this.previous.tables.get(t);
      n = { rows: [...s.rows], columns: [...s.columns], deleted: new Map(s.deleted), removed: new Map(s.removed), values: new Map(s.values) }, this.work.set(t, n);
    }
    return n;
  }
  add(t) {
    this.exists || (this.exists = new Set(this.previous.exists)), this.exists.add(t);
  }
  mark(t, n) {
    const s = this.objects?.get(t);
    s && (s.mark = n);
  }
  push(t) {
    this.changes.push({ ...t, order: this.order++ });
  }
  entry(t, n) {
    const s = ["apply", n], o = W1.filter((l) => t[l] !== void 0);
    if (o.length === 0) {
      this.report.error(s, 'This entry of "apply" names no change.', 'Give it exactly one of "insert", "update", "delete", "addColumn" and "removeColumn", next to "table".');
      return;
    }
    if (o.length > 1) {
      this.report.error([...s, o[1]], `An entry of "apply" makes one change, but this one has ${kt(o)}.`, "Split it into one entry for each change, in the order the work makes them.");
      return;
    }
    const i = o[0];
    let r = !0;
    t.cells !== void 0 && i !== "update" && (r = !1, this.report.error([...s, "cells"], i === "insert" ? 'The cells of a new row go inside "insert", not next to it.' : '"cells" belongs to an "update".', i === "insert" ? 'Write "insert": { "id": …, "cells": { … } }.' : 'Remove "cells" from this entry, or make the entry an "update".')), t.fill !== void 0 && i !== "addColumn" && (r = !1, this.report.error([...s, "fill"], '"fill" belongs to an "addColumn".', 'Remove "fill" from this entry; to change values of existing rows use "update".'));
    const a = this.resolveTable(t.table, [...s, "table"]);
    if (!(!a || !r))
      switch (i) {
        case "insert":
          this.insert(a, t, n);
          break;
        case "update":
          this.update(a, t, n);
          break;
        case "delete":
          this.remove(a, t.delete, n);
          break;
        case "addColumn":
          this.addColumn(a, t, n);
          break;
        case "removeColumn":
          this.removeColumn(a, t.removeColumn, n);
          break;
      }
  }
  resolveTable(t, n) {
    const s = this.model.tables.get(t);
    if (s) return s;
    const o = this.model.get(t), i = this.model.tableIds();
    o ? this.report.error(n, `${T(t)} is a ${o.type}, not a table.`, `"table" names the table the entry changes: ${kt(i)}. The row or column goes in the field of the change.`) : this.report.error(n, `No table with id ${T(t)}.`, ae(t, i) ?? `Tables of this scene: ${kt(i)}.`);
  }
  rowsList(t, n) {
    const s = n.rows.filter((o) => !n.deleted.has(o));
    return s.length > 0 ? `Rows of ${T(t.id)} here: ${kt(s)}.` : `${T(t.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(t, n, s, o, i) {
    if (!t.rowById.has(s)) {
      const r = cc(s, "#");
      return r !== null && t.rowById.has(r) ? (this.report.error(o, `${T(s)} is not a row id of ${T(t.id)}.`, `Write the row's own id, ${T(r)}: "${i}" names a row of the table given in "table".`), null) : (this.report.error(o, `No row ${T(s)} in ${T(t.id)}.`, ae(s, n.rows) ?? this.rowsList(t, n)), null);
    }
    if (!n.rows.includes(s)) {
      const r = t.rowById.get(s)?.insertedAt ?? 1 / 0;
      return r === this.step ? this.report.error(o, `The row ${T(s)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(o, `The row ${T(s)} does not exist yet: steps[${String(r)}] inserts it.`, `Change it from steps[${String(r + 1)}] on, or give its values in the insert.`), null;
    }
    return s;
  }
  resolveColumn(t, n, s, o, i) {
    if (!t.columnById.has(s)) {
      const a = cc(s, ".");
      return a !== null && t.columnById.has(a) && s.startsWith(`${t.id}.`) ? (this.report.error(o, `${T(s)} is not a column id of ${T(t.id)}.`, `Write the column's own id, ${T(a)}.`), null) : (this.report.error(o, `No column ${T(s)} in ${T(t.id)}.`, ae(s, n.columns) ?? `Columns of ${T(t.id)} here: ${kt(n.columns)}.`), null);
    }
    if (!n.columns.includes(s)) {
      const a = t.columnById.get(s)?.addedAt ?? 1 / 0;
      return a === this.step ? this.report.error(o, `The column ${T(s)} is added only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the addColumn first.') : this.report.error(o, `The column ${T(s)} does not exist yet: steps[${String(a)}] adds it.`, i === "value" ? 'Leave the cell out here, and give it its value with "fill" in the addColumn or with an "update" after it.' : `Remove it from steps[${String(a)}] on.`), null;
    }
    const r = n.removed.get(s);
    return r !== void 0 ? (i === "value" ? this.report.error(o, `The column ${T(s)} was removed at steps[${String(r)}], so its cells take no new values.`, 'Leave the cell out of "cells".') : this.report.error(o, r === this.step ? `The column ${T(s)} is already removed in this step.` : `The column ${T(s)} was already removed at steps[${String(r)}].`, "Remove this entry: a removed column stays in the picture, marked as removed."), null) : s;
  }
  insert(t, n, s) {
    const o = n.insert, i = this.table(t.id), r = ["apply", s, "insert"];
    if (i.rows.includes(o.id)) {
      const h = i.deleted.get(o.id), u = U1(o.id, t.rows.map((d) => d.id));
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
    const c = jo(t.id, o.id);
    i.rows.push(o.id), this.add(c);
    for (const h of i.columns) this.add(xn(t.id, o.id, h));
    for (const [h, u] of a) i.values.set(xn(t.id, o.id, h), u);
    this.inserted.set(c, s), this.mark(c, "added"), this.push({ kind: "insert", table: t.id, target: c, entry: s });
  }
  update(t, n, s) {
    const o = this.table(t.id), i = ["apply", s], r = this.resolveRow(t, o, n.update, [...i, "update"], "update");
    if (r === null) return;
    const a = jo(t.id, r), l = o.deleted.get(r);
    if (l !== void 0) {
      l === this.step ? this.report.error([...i, "update"], `The row ${T(r)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...i, "update"], `The row ${T(r)} was deleted at steps[${String(l)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(a)) {
      this.report.error([...i, "update"], `The row ${T(r)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (n.cells === void 0) {
      this.report.error([...i, "cells"], 'An "update" needs "cells": the new values by column id.', `Add "cells" with the columns that change, such as { "<column id>": <new value> }. Columns of ${T(t.id)} here: ${kt(o.columns)}.`);
      return;
    }
    const c = Object.keys(n.cells);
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
      const p = xn(t.id, r, f), g = this.updatedCells.get(p);
      if (g !== void 0) {
        this.report.error([...i, "cells", d], `The cell ${T(p)} is already updated by apply[${String(g)}] in this step.`, "A cell changes at most once per step: put the final value into one update, or move one of them to another step."), u = !1;
        continue;
      }
      h.push([f, p, n.cells[d]]);
    }
    if (u) {
      this.updatedRows.set(a, s);
      for (const [d, f, p] of h) {
        this.updatedCells.set(f, s);
        const g = o.values.has(f) ? o.values.get(f) : void 0;
        if (o.values.has(f) && G1(g, p)) {
          this.report.warn([...i, "cells", d], `The update gives ${T(f)} the value it already has, so it changes nothing.`, `Leave ${T(d)} out of "cells".`);
          continue;
        }
        const m = this.previous.tables.get(t.id)?.values, b = m?.has(f) ? { value: m.get(f) } : null;
        o.values.set(f, p), this.mark(f, "changed"), this.push({ kind: "update", table: t.id, target: f, entry: s, previous: b, value: p });
      }
    }
  }
  remove(t, n, s) {
    const o = this.table(t.id), i = ["apply", s, "delete"], r = this.resolveRow(t, o, n, i, "delete");
    if (r === null) return;
    const a = jo(t.id, r), l = o.deleted.get(r);
    if (l !== void 0) {
      this.report.error(i, l === this.step ? `The row ${T(r)} is already deleted in this step, by apply[${String(this.deletedNow.get(a) ?? 0)}].` : `The row ${T(r)} was already deleted at steps[${String(l)}].`, "Remove this entry: a deleted row stays in the picture, marked as removed.");
      return;
    }
    const c = this.updatedRows.get(a);
    if (c !== void 0) {
      this.report.error(i, `The row ${T(r)} is updated in this step, by apply[${String(c)}], so it cannot be deleted in the same step.`, "A row is not updated and deleted in the same step: delete it in a later step, or leave the update out.");
      return;
    }
    o.deleted.set(r, this.step), this.deletedNow.set(a, s), this.mark(a, "removed"), this.push({ kind: "delete", table: t.id, target: a, entry: s });
  }
  addColumn(t, n, s) {
    const o = n.addColumn, i = this.table(t.id), r = ["apply", s, "addColumn"];
    if (i.columns.includes(o.id)) {
      this.report.error([...r, "id"], `The column ${T(o.id)} already exists in ${T(t.id)}${i.removed.has(o.id) ? `: it was removed at steps[${String(i.removed.get(o.id))}] and stays in the picture` : ""}.`, "Give the new column an id the table does not use yet.");
      return;
    }
    const a = Or(t.id, o.id);
    i.columns.push(o.id), this.add(a);
    const l = n.fill !== void 0;
    for (const c of i.rows) {
      const h = xn(t.id, c, o.id);
      this.add(h), l && i.values.set(h, n.fill);
    }
    this.mark(a, "added"), this.push({ kind: "addColumn", table: t.id, target: a, entry: s });
  }
  removeColumn(t, n, s) {
    const o = this.table(t.id), i = this.resolveColumn(t, o, n, ["apply", s, "removeColumn"], "remove");
    if (i === null) return;
    const r = Or(t.id, i);
    o.removed.set(i, this.step), this.mark(r, "removed"), this.push({ kind: "removeColumn", table: t.id, target: r, entry: s });
  }
}
function U1(e, t) {
  const n = /^(.*?)(\d+)$/.exec(e), s = n ? n[1] : `${e}-`;
  let o = n ? Number(n[2]) + 1 : 2;
  for (; t.includes(`${s}${String(o)}`); ) o++;
  return `${s}${String(o)}`;
}
function ga(e, t, n, s, o, i) {
  return !n || n.length === 0 ? { tables: t.tables, exists: t.exists, changes: [] } : new B1(e, t, s, o, i).run(n);
}
const wt = {
  title: C.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
};
Math.min(wt.title.size, wt.column.size, wt.value.size);
const Ue = yn, q = {
  title: gt.title * Ue,
  header: gt.header * Ue,
  sub: gt.sub * Ue,
  row: gt.row * Ue,
  bottom: gt.bottom * Ue,
  gutter: (gt.pad + gt.bar) * Ue,
  right: gt.pad * Ue,
  padX: gt.pad / 2 * Ue,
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
  gapX: gt.gap * Ue,
  gapY: gt.gap * Ue
}, hc = 1.25;
function uc(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / _r) / Math.log(hc));
  return _r * hc ** Math.max(-8, Math.min(8, t));
}
function oi(e) {
  return e === null ? wt.nullValue : wt.value;
}
function ii(e, t) {
  const n = cn(e);
  return n === "" ? 0 : t.width(n, oi(e));
}
function Cs(e, t) {
  return Math.max(ii(e, t), Co(e) * yn);
}
function V1(e) {
  const t = [od(e)];
  return e.scene.steps.forEach((n, s) => t.push(ga(e, t[t.length - 1], n.apply, s, null))), t;
}
function id(e, t) {
  return e.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
}
function Y1(e, t, n) {
  return n.addedAt >= 0 || "change" in n.def && n.def.change !== void 0 || id(e, n.global) ? !0 : t.some((s) => s.changes.some((o) => o.kind === "removeColumn" && o.target === n.global));
}
function* X1(e, t) {
  const n = (s) => [cn(s), oi(s)];
  for (const s of e.tables.values()) {
    for (const o of t) {
      for (const [, i] of o.tables.get(s.id)?.values ?? []) yield n(i);
      for (const i of o.changes)
        i.kind !== "update" || i.table !== s.id || !i.previous || (yield n(i.previous.value), yield n(i.value));
    }
    for (const o of s.columns) {
      for (const i of [o.label, ...Ze(e, o.global, "label")]) yield [i, wt.column];
      for (const i of [...o.sublabel !== null ? [o.sublabel] : [], ...Ze(e, o.global, "sublabel")]) yield [i, wt.sub];
    }
    for (const o of [s.def.label, ...Ze(e, s.id, "label")]) yield [o, wt.title];
  }
}
function q1(e, t, n, s) {
  gs(n, X1(e, t));
  const o = [];
  for (const i of e.tables.values()) {
    const r = s.tables.get(i.id);
    if (!r) continue;
    const a = /* @__PURE__ */ new Map(), l = (R, O) => a.set(R, Math.max(a.get(R) ?? 0, O));
    for (const R of t) {
      for (const [O, P] of R.tables.get(i.id)?.values ?? []) {
        const I = e.get(O)?.column;
        I != null && l(I, Cs(P, n) + 2 * q.minPad);
      }
      for (const O of R.changes) {
        if (O.kind !== "update" || O.table !== i.id || !O.previous) continue;
        const P = e.get(O.target)?.column;
        if (P == null) continue;
        const I = Cs(O.previous.value, n), D = Cs(O.value, n);
        l(P, I + (I > 0 && D > 0 ? q.oldGap : 0) + D + 2 * q.minPad);
      }
    }
    const c = [], h = /* @__PURE__ */ new Map();
    let u = q.gutter;
    for (const R of i.columns) {
      const O = Y1(e, t, R);
      for (const L of [R.label, ...Ze(e, R.global, "label")]) l(R.id, q.padX + n.width(L, wt.column) + (O ? q.markGap + q.markSize : 0) + q.labelEnd);
      for (const L of [...R.sublabel !== null ? [R.sublabel] : [], ...Ze(e, R.global, "sublabel")]) l(R.id, n.width(L, wt.sub) + 2 * q.minPad);
      const P = (r.columns.get(R.id) ?? 0) * yn, I = Math.max(q.barMin, a.get(R.id) ?? 0);
      I > P + 0.01 && h.set(R.id, I - P);
      const D = Math.max(P, I);
      c.push({ id: R.id, global: R.global, x: u, width: D, align: R.align }), u += D;
    }
    const d = [i.def.label, ...Ze(e, i.id, "label")], f = Ze(e, i.id, "badge"), p = Math.max(0, ...d.map((R) => n.width(R, wt.title))), g = i.def.change !== void 0 || id(e, i.id), m = Math.max(0, ...f.map((R) => le(R, n))), b = q.titlePadX + p + (g ? q.markGap + q.markSize : 0) + (m > 0 ? q.badgeGap + m : 0) + q.titleRight, x = (gt.tablePad + r.title) * yn, w = Math.max(r.width * yn, u + q.right, b), v = q.title + (q.header - wt.column.line) / 2, y = v + wt.column.line, M = q.title + q.header + (r.sub ? q.sub : 0), E = i.rows.map((R, O) => ({ id: R.id, global: R.global, y: M + O * q.row })), _ = M + E.length * q.row + q.bottom;
    o.push({
      id: i.id,
      width: w,
      height: _,
      box: { id: i.id, width: w, height: _, titleNeed: b, sub: r.sub, marked: g, labelY: v, subY: y, rowsTop: M, columns: c, rows: E, estimate: { width: r.width * yn, height: r.height * yn }, over: { columns: h, title: Math.max(0, b - x) } }
    });
  }
  return o;
}
function K1(e, t) {
  const n = e.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  let s = 0, o = 0;
  return t.forEach((i, r) => {
    let a = 0, l = 0;
    i.forEach((c, h) => {
      const u = e[c];
      n[c] = { x: a, y: s, width: u.width, height: u.height }, a += u.width + (h < i.length - 1 ? q.gapX : 0), l = Math.max(l, u.height);
    }), o = Math.max(o, a), s += l + (r < t.length - 1 ? q.gapY : 0);
  }), { rects: n, width: o, height: s };
}
class J1 {
  constructor(t, n, s) {
    this.model = t, this.estimate = sd(t, n), this.sized = q1(t, n, s, this.estimate);
  }
  model;
  sized;
  estimate;
  choose(t) {
    const n = nd([...this.estimate.tables.values()], t, this.estimate.titleRoom);
    return { lines: n, key: JSON.stringify(n) };
  }
  layout(t) {
    const { lines: n, key: s } = this.choose(t), o = K1(this.sized, n), i = /* @__PURE__ */ new Map();
    return this.sized.forEach((r, a) => {
      const l = o.rects[a];
      i.set(r.id, { ...r.box, x: l.x, y: l.y });
    }), { tables: i, all: { x: 0, y: 0, width: o.width, height: o.height }, key: s, estimate: this.estimate };
  }
}
const Ss = /* @__PURE__ */ new Map(), Q1 = 64;
function tk(e) {
  const t = JSON.stringify(e), n = Ss.get(t);
  if (n) return n;
  const s = sk(e);
  if (Ss.size >= Q1) {
    const o = Ss.keys().next().value;
    o !== void 0 && Ss.delete(o);
  }
  return Ss.set(t, s), s;
}
function ek(e) {
  const t = /* @__PURE__ */ new Set(), n = (s) => t.add(cn(s));
  for (const s of e.tables) for (const o of s.rows) Object.values(o.cells).forEach(n);
  for (const s of e.steps)
    for (const o of s.apply ?? [])
      o.insert && Object.values(o.insert.cells).forEach(n), o.cells && Object.values(o.cells).forEach(n), o.fill !== void 0 && n(o.fill);
  return [...t].sort((s, o) => o.length - s.length || s.localeCompare(o)).slice(0, 3);
}
function nk(e) {
  const t = new pa(e);
  return sd(t, V1(t));
}
function sk(e) {
  const t = nk(e), n = ek(e), s = e.tables.length > 1;
  return {
    width: t.pictureWidth,
    height: t.pictureHeight,
    narrower: `Make the tables narrower: shorten the longest values${n.length > 0 ? ` (the longest: ${kt(n)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${s ? " Tables stand side by side: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${s ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`
  };
}
const Gn = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 }
}, ok = ["left", "right"], rd = Ks([ee().meta({ maxLength: J.valueText.hard }), kn(), Ke(), Fh()]), ma = Zs(ee().min(1), rd).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), ad = Ae(ok).optional().describe("left (default) or right, for numbers"), ld = Js.optional().describe("Type or constraint as the code declares it, drawn under the header"), ik = Ct({
  id: Ft,
  label: ke.describe("The real column name"),
  sublabel: ld,
  align: ad,
  ...xe
}), rk = Ct({
  id: Ft,
  cells: ma,
  ...xe
}), ak = Ct({
  id: Ft,
  label: ke.describe("The real table name"),
  hidden: Ke().optional(),
  columns: Ot(ik).max(Gn.columns.hard).meta({ minItems: 1 }),
  rows: Ot(rk).max(Gn.rows.hard),
  ...xe
}), cd = Ns().optional().meta({ not: {}, description: "Not allowed: the operation sets the mark" }), hd = {
  note: xe.note,
  ref: Ot(Vh).max(J.refEntries.hard).optional(),
  data: Yh.optional()
}, lk = Ct({
  id: Ft,
  cells: ma,
  ...hd,
  change: cd
}), ck = Ct({
  id: Ft,
  label: ke.describe("The real column name"),
  sublabel: ld,
  align: ad,
  ...hd,
  change: cd
}), hk = Ct({
  table: we.describe("Id of the table this entry changes"),
  insert: lk.optional().describe("A new row, appended after the last row and marked as added"),
  update: ee().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: ma.optional().describe('With "update": the new values by column id'),
  delete: ee().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: ck.optional().describe("A new column, appended after the last column and marked as added"),
  fill: rd.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: ee().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), uk = {
  tables: Ot(ak).min(1).max(Gn.tables.hard)
}, dk = {
  apply: Ot(hk).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, fk = Qs("table", uk, dk);
function dc(e, t, n) {
  const s = e.get(t)?.type;
  return s === void 0 || s === "table" || n.exists.has(t);
}
function ud(e, t) {
  const n = e.get(t), s = e.createdAt(t);
  if (!n || !Number.isFinite(s)) return "it does not exist at this step";
  const o = e.tables.get(n.table);
  return n.type === "row" ? `it does not exist yet: steps[${String(s)}] inserts it` : n.type === "column" ? `it does not exist yet: steps[${String(s)}] adds it` : (n.row === null ? -1 : o?.rowById.get(n.row)?.insertedAt ?? -1) === s ? `it does not exist yet: steps[${String(s)}] inserts its row` : `it does not exist yet: steps[${String(s)}] adds its column`;
}
function pk(e, t) {
  let n;
  for (const s of t.changes) s.target === e && (n = `${s.kind}:${e}`);
  return n;
}
function fc(e, t, n) {
  const s = e.get(t);
  if (!s) return;
  const o = (i, r) => n.changes.some((a) => a.kind === i && a.target === r) ? `${i}:${r ?? ""}` : void 0;
  if (s.type === "row") return o("insert", t);
  if (s.type === "column") return o("addColumn", t);
  if (s.type === "cell") return o("insert", s.containers[0]) ?? o("addColumn", s.containers[1]);
}
function dd(e) {
  return {
    initial: () => od(e),
    lasting: (t, n, s, o) => ga(e, t, n.apply, o, s),
    moment: (t, n) => {
      const s = /* @__PURE__ */ new Map();
      for (const o of n.lasting.changes)
        o.kind === "update" && s.set(o.target, { cell: o.target, previous: o.previous ?? null, value: o.value });
      return { updates: s };
    },
    gate: (t, n) => dc(e, t, n),
    gateReason: (t, n) => dc(e, t, n.lasting) ? void 0 : ud(e, t),
    gateHint: (t) => {
      const n = e.createdAt(t);
      return Number.isFinite(n) && n >= 0 ? `name it from steps[${String(n)}] on` : void 0;
    },
    seeds: (t) => t.cur.lasting.changes.map((n) => ({
      id: `${n.kind}:${n.target}`,
      kind: n.kind,
      targets: [n.target],
      stepOrder: n.order,
      sceneOrder: e.index.order(n.target),
      timing: { at: "t0", duration: zt.main }
    })),
    carries: (t, n, s) => n === "mark" ? pk(t, s.cur.lasting) : void 0
  };
}
function ba(e, t, n, s) {
  const o = cn(n), i = typeof n == "string" ? "" : " as text";
  o.length > J.valueText.hard ? e.error(t, `The value ${s} is ${String(o.length)} characters long${i}; the limit is ${String(J.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : o.length > J.valueText.recommended && e.warn(t, `The value ${s} is ${String(o.length)} characters long${i}; up to ${String(J.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function pc(e, t, n) {
  for (const [s, o] of Object.entries(n)) ba(e, [...t, s], o, `in ${T(s)}`);
}
function gc(e, t, n, s, o, i) {
  n > s.hard ? e.error(t, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, i) : n > s.recommended && e.warn(t, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`, i);
}
function gk(e, t, n) {
  for (const s of e.index.duplicates)
    n.error([...s.path, "id"], `The table id ${T(s.id)} is already used at ${nn(s.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const s of e.columnDuplicates)
    n.error([...s.path, "id"], `The column id ${T(s.id)} is already used in this table at ${nn(s.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const s of e.rowDuplicates)
    n.error([...s.path, "id"], `The row id ${T(s.id)} is already used in this table at ${nn(s.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  t.tables.length > Gn.tables.recommended && n.warn(["tables"], `${String(t.tables.length)} tables in one scene; up to ${String(Gn.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), t.tables.forEach((s, o) => {
    const i = ["tables", o];
    me(n, i, s), s.columns.forEach((c, h) => me(n, [...i, "columns", h], c));
    const r = e.tables.get(s.id), a = r?.index === o ? r : void 0, l = s.columns.map((c) => c.id);
    s.rows.forEach((c, h) => {
      const u = [...i, "rows", h];
      me(n, u, c);
      for (const [d, f] of Object.entries(c.cells)) {
        const p = [...u, "cells", d];
        if (ba(n, p, f, `in ${T(d)}`), l.includes(d)) continue;
        const g = a?.columnById.get(d);
        g && g.addedAt >= 0 ? n.error(p, `The column ${T(d)} is added only at steps[${String(g.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : n.error(p, `No column ${T(d)} in ${T(s.id)}.`, ae(d, l) ?? `Columns of ${T(s.id)}: ${kt(l)}.`);
      }
    }), a && mk(n, i, a);
  });
}
function mk(e, t, n) {
  const s = n.rows.some((i) => i.insertedAt >= 0), o = n.columns.some((i) => i.addedAt >= 0);
  gc(e, [...t, "rows"], n.rows.length, Gn.rows, `rows in ${T(n.id)}${s ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), gc(e, [...t, "columns"], n.columns.length, Gn.columns, `columns in ${T(n.id)}${o ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function bk(e, t) {
  return {
    error: (n, s, o) => e.error([...t, ...n], s, o),
    warn: (n, s, o) => e.warn([...t, ...n], s, o)
  };
}
function vk(e, t, n, s, o, i) {
  const r = ["steps", n];
  ga(e, s.lasting, t.apply, n, null, bk(i, r)), (t.apply ?? []).forEach((a, l) => {
    const c = [...r, "apply", l];
    a.insert && (me(i, [...c, "insert"], a.insert), pc(i, [...c, "insert", "cells"], a.insert.cells)), a.addColumn && me(i, [...c, "addColumn"], a.addColumn), a.cells && pc(i, [...c, "cells"], a.cells), a.fill !== void 0 && ba(i, [...c, "fill"], a.fill, 'of "fill"');
  });
  for (const a of ["set", "mark"])
    for (const l of Object.keys(t[a] ?? {})) {
      const c = e.get(l);
      if (!c || c.type === "table" || o.lasting.exists.has(l)) continue;
      const h = e.createdAt(l);
      i.error([...r, a, l], `${T(l)} does not exist at this step: ${ud(e, l)}.`, Number.isFinite(h) ? `Name it in "${a}" from steps[${String(h)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, l] of Object.entries(t.mark ?? {})) {
    const c = e.get(a);
    if (!c || l === "removed" || !o.lasting.exists.has(a)) continue;
    const h = o.lasting.tables.get(c.table);
    c.type === "row" && c.row !== null && h?.deleted.has(c.row) && i.error([...r, "mark", a], `${T(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), c.type === "column" && c.column !== null && h?.removed.has(c.column) && i.error([...r, "mark", a], `${T(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function yk(e, t) {
  e.tables.forEach((n, s) => {
    n.columns.length === 0 && t.error(["tables", s, "columns"], "A table has at least one column in its definition.", "Give the table the columns it has before the work; a column the work adds still comes with addColumn.");
  }), e.steps.forEach((n, s) => {
    (n.apply ?? []).forEach((o, i) => {
      o.insert?.change !== void 0 && t.error(["steps", s, "apply", i, "insert", "change"], 'An inserted row takes no "change": insert gives it the mark "added".', 'Remove "change" from the row in "insert".'), o.addColumn?.change !== void 0 && t.error(["steps", s, "apply", i, "addColumn", "change"], 'An added column takes no "change": addColumn gives it the mark "added".', 'Remove "change" from the column in "addColumn".');
    });
  });
}
function wk(e, t, n) {
  const s = n.sink;
  yk(e, s);
  const o = new pa(t);
  if (gk(o, t, s), Ht(s, ["title"], t.title, J.sceneTitle, "The title"), Ht(s, ["summary"], t.summary, J.summary, "The summary"), eo(s, t.steps.length, n.inDeck), s.errors.length > 0) return;
  const i = new Je(o.index, t.steps, dd(o)), r = i.refs(s);
  t.steps.forEach((a, l) => {
    r.checkCommon(l, a), vk(o, a, l, i.state(l - 1), i.state(l), s);
  });
}
function ri(e, t) {
  const n = e.lasting.tables.get(t.table)?.values;
  return n?.has(t.id) ? n.get(t.id) : void 0;
}
function ai(e, t) {
  const n = e.lasting.tables.get(t.table);
  return t.row !== null && n?.deleted.has(t.row) === !0 || t.column !== null && n?.removed.has(t.column) === !0;
}
function li(e, t) {
  if (ai(e, t)) return "removed";
  const n = e.objects.get(t.id)?.mark ?? null;
  if (n !== null) return n;
  const [s, o] = t.containers;
  return e.objects.get(s ?? "")?.mark ?? e.objects.get(o ?? "")?.mark ?? null;
}
function Lo(e) {
  return e === "removed" ? 1 : 0;
}
function xk(e, t, n, s, o, i) {
  if (!t) return 0;
  if (e) return 1;
  const r = Qt(n === void 0 ? void 0 : s.byId.get(n), o);
  return i === "reduced" ? r > 0 ? 1 : 0 : be(r);
}
function kk(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = (g) => Qt(g === void 0 ? void 0 : o.byId.get(g), r), h = t.objectFrames(n, r, o, i, (g) => c(fc(e, g, l.lasting))), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = Dn(r, i);
  for (const g of e.index.objects.values()) {
    if (g.type === "row" || g.type === "column") {
      const I = a.lasting.exists.has(g.id), D = l.lasting.exists.has(g.id);
      (g.type === "row" ? u : d).set(g.id, xk(I, D, fc(e, g.id, l.lasting), o, r, i));
      continue;
    }
    if (g.type !== "cell" || !l.lasting.exists.has(g.id)) continue;
    const m = ri(l, g), b = l.moment.updates.get(g.id), x = [];
    let w = 1;
    if (b) {
      const I = c(`update:${g.id}`);
      if (b.previous) {
        const D = vt(2 * I), L = vt(2 * I - 1);
        w = L, i === "reduced" ? (D < 1 && x.push({ value: b.previous.value, beside: m, place: 0, opacity: 1 - D, struck: 0, leaving: !1 }), L > 0 && x.push({ value: b.previous.value, beside: m, place: 1, opacity: L, struck: 1, leaving: !1 })) : x.push({ value: b.previous.value, beside: m, place: be(D), opacity: 1, struck: D, leaving: !1 });
      } else
        w = I;
    }
    const v = a.moment.updates.get(g.id);
    v?.previous && p > 0 && x.unshift({ value: v.previous.value, beside: ri(a, g), place: 1, opacity: p, struck: 1, leaving: !0 });
    const y = h.get(g.id), M = ai(a, g), E = ai(l, g), _ = li(a, g), R = li(l, g);
    let O = 1;
    if (M !== E) {
      const [I, D] = g.containers;
      O = c(l.lasting.changes.some((L) => L.kind === "delete" && L.target === I) ? `delete:${I ?? ""}` : `removeColumn:${D ?? ""}`);
    } else if (_ !== R) {
      const I = h.get(g.id)?.mark, D = h.get(g.containers[0] ?? "")?.mark, L = h.get(g.containers[1] ?? "")?.mark;
      O = I && I.from !== I.to ? I.p : D && D.from !== D.to ? D.p : L && L.from !== L.to ? L.p : 1;
    }
    const P = At(M ? 1 : 0, E ? 1 : 0, M !== E ? O : 1);
    f.set(g.id, {
      id: g.id,
      value: m,
      valueIn: w,
      olds: x,
      struck: _ === R ? Lo(R) : At(Lo(_), Lo(R), O),
      own: y?.mark ?? Te(null, null, 1),
      ownShare: 1 - P
    });
  }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: i === "full" && l.pulse.length > 0,
    step: n,
    t: r,
    motion: i,
    objects: h,
    rows: u,
    columns: d,
    cells: f
  };
}
function mc(e, t, n, s, o, i) {
  const r = t.state(n), a = t.settled(n, s, o, i), l = i ? Dn(s, o) : 0, c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  for (const d of e.index.objects.values()) {
    const f = r.lasting.exists.has(d.id);
    if (d.type === "row" ? c.set(d.id, f ? 1 : 0) : d.type === "column" && h.set(d.id, f ? 1 : 0), d.type !== "cell" || !f) continue;
    const p = r.moment.updates.get(d.id), g = r.objects.get(d.id)?.mark ?? null, m = ai(r, d);
    u.set(d.id, {
      id: d.id,
      value: ri(r, d),
      valueIn: 1,
      olds: p?.previous && l > 0 ? [{ value: p.previous.value, beside: ri(r, d), place: 1, opacity: l, struck: 1, leaving: !0 }] : [],
      struck: Lo(li(r, d)),
      own: Te(g, g, 1),
      ownShare: m ? 0 : 1
    });
  }
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, rows: c, columns: h, cells: u };
}
function fd(e, t) {
  return e.rows.filter((n) => t.lasting.exists.has(n.global));
}
function pd(e, t) {
  return e.columns.filter((n) => t.lasting.exists.has(n.global));
}
function $k(e, t, n) {
  return fd(e, t).findIndex((s) => s.id === n) + 1;
}
function Mk(e, t, n) {
  const s = e.get(t);
  if (!s) return t;
  const o = n.objects.get(t)?.label ?? null;
  if (s.type === "table" || s.type === "column") return o ?? t;
  const i = e.tables.get(s.table), r = n.objects.get(s.table)?.label ?? s.table;
  if (!i || s.row === null) return t;
  const a = `${r} row ${String($k(i, n, s.row))}`;
  if (s.type === "row") return a;
  const l = n.objects.get(`${s.table}.${s.column ?? ""}`)?.label ?? s.column ?? "";
  return `${a}, ${l}`;
}
function va(e, t) {
  const n = e.tables.get(t.table), s = t.type === "table" ? n?.def : t.type === "column" ? n?.columnById.get(t.column ?? "")?.def : t.type === "row" ? n?.rowById.get(t.row ?? "")?.def : void 0, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function gd(e, t, n) {
  const s = e.lasting.tables.get(t)?.values;
  return s?.has(n) ? { value: s.get(n) } : null;
}
function Sk(e, t, n, s) {
  const o = e.tables.get(t.id);
  if (!o) return;
  const i = pd(o, s), r = fd(o, s), a = s.lasting.tables.get(o.id), l = [
    ...i.filter((d) => n.drawn.has(d.global)).map((d) => ({ role: "contains", id: d.global, label: n.label(d.global) })),
    ...r.filter((d) => n.drawn.has(d.global)).map((d) => ({ role: "contains", id: d.global, label: n.label(d.global) }))
  ], c = [`It has ${In(i.length, "column")} and ${In(r.length, "row")} at this step.`];
  i.length > 0 && c.push(`Columns: ${i.map((d) => n.label(d.global)).join(", ")}.`);
  const h = r.filter((d) => a?.deleted.has(d.id)).length, u = i.filter((d) => a?.removed.has(d.id)).length;
  return h > 0 && c.push(`${In(h, "row")} of them ${h === 1 ? "is" : "are"} deleted and still drawn, marked as removed.`), u > 0 && c.push(`${In(u, "column")} of them ${u === 1 ? "is" : "are"} removed and still drawn, marked as removed.`), { type: "table", noun: "Table", ...va(e, t), told: ["contains"], relations: l, sentences: c };
}
function _k(e, t, n) {
  const s = t.table;
  return {
    type: "column",
    noun: "Column",
    ...va(e, t),
    where: [`in table ${T(n.label(s))}`],
    told: ["column-of"],
    relations: n.drawn.has(s) ? [{ role: "column-of", id: s, label: n.label(s) }] : []
  };
}
function Ok(e, t, n, s) {
  const o = e.tables.get(t.table);
  if (!o || t.row === null) return;
  const i = {}, r = [];
  for (const l of pd(o, s)) {
    const c = gd(s, o.id, xn(o.id, t.row, l.id));
    c && (i[l.id] = c.value, r.push(`${n.label(l.global)} = ${cn(c.value)}`));
  }
  const a = r.length > 0 ? [`Cells: ${r.join("; ")}.`] : ["All its cells are empty."];
  return {
    type: "row",
    noun: "Row",
    ...va(e, t),
    extra: { cells: i },
    where: [`in table ${T(n.label(t.table))}`],
    told: ["row-of"],
    relations: n.drawn.has(t.table) ? [{ role: "row-of", id: t.table, label: n.label(t.table) }] : [],
    sentences: a
  };
}
function Ek(e, t, n) {
  const [s, o] = e.containers;
  if (s === void 0 || o === void 0) return;
  const i = gd(n, e.table, e.id), r = n.moment.updates.get(e.id), a = {};
  i && (a.value = i.value);
  const l = [i ? `Value: ${cn(i.value)}.` : "It is empty: the row has no value in this column."];
  r?.previous ? (a.previous = r.previous.value, l.push(`Updated at this step from ${cn(r.previous.value)}; the old value is drawn struck through next to the new one.`)) : r && l.push("It got its first value at this step.");
  const c = [];
  return t.drawn.has(s) && c.push({ role: "cell-of", id: s, label: t.label(s) }), t.drawn.has(o) && c.push({ role: "cell-of", id: o, label: t.label(o) }), {
    type: "cell",
    noun: "Cell",
    extra: a,
    where: [`in row ${T(t.label(s))} and column ${T(t.label(o))} of table ${T(t.label(e.table))}`],
    told: ["cell-of"],
    mark: li(n, e),
    relations: c,
    sentences: l
  };
}
function Tk(e, t) {
  const n = [];
  for (const s of e.tables.values())
    if (t.has(s.id)) {
      n.push(s.id);
      for (const o of s.columns) t.has(o.global) && n.push(o.global);
      for (const o of s.rows) t.has(o.global) && n.push(o.global);
    }
  return n;
}
function zk(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => Tk(t, n),
    label: (n, s) => Mk(t, n, s),
    facts: (n, s) => {
      const o = t.get(n), i = s.state;
      switch (o?.type) {
        case "table":
          return Sk(t, o, s, i);
        case "column":
          return _k(t, o, s);
        case "row":
          return Ok(t, o, s, i);
        case "cell":
          return Ek(o, s, i);
        default:
          return;
      }
    }
  };
}
const vn = { inset: 2, radius: 4, glyphScale: 0.7, giveWay: 4 }, Rk = 6, Fi = xt.textAnchorRoom, Mo = 8;
function xi(e, t) {
  return new Oe(e, t, qe, (n, s) => ({ element: an(n, s), dots: [] }));
}
function ci(e) {
  return e > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(e * 100)}%, var(--rv-text))` : null;
}
function ki(e, t) {
  return t ? `${e} rv-m-${t}` : e;
}
class bc {
  constructor(t, n, s) {
    this.env = s, this.root = S(t, "g", {}, n), this.text = S(t, "text", { class: "rv-table-value rv-mono" }, this.root), this.strike = S(t, "line", { class: "rv-strike" }, this.root);
  }
  env;
  root;
  text;
  strike;
  value = void 0;
  shown = "";
  width = 0;
  draw(t, n, s, o, i, r) {
    if (t === void 0 || i <= 0) {
      Z(this.root, 0);
      return;
    }
    (!Object.is(t, this.value) || this.shown === "") && (this.value = t, this.shown = cn(t), this.text.textContent = this.shown, A(this.text, "class", t === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, oi(t))), A(this.text, "x", n), A(this.text, "y", s + Tn(oi(t).size)), A(this.text, "text-anchor", o), A(this.text, "style", t === null || ci(r) === null ? null : `fill: ${ci(r) ?? ""}`);
    const a = o === "start" ? n : n - this.width;
    A(this.strike, "x1", a - 1), A(this.strike, "x2", a + this.width + 1), A(this.strike, "y1", s + 0.5), A(this.strike, "y2", s + 0.5), Z(this.strike, this.width > 0 ? r : 0), Z(this.root, i);
  }
}
class Pk {
  constructor(t, n, s, o, i, r, a) {
    this.doc = t, this.id = o, this.rect = i, this.align = r, this.env = a, this.root = S(t, "g", { class: "rv-table-cell", "data-id": o }, n), this.ringRoot = S(t, "g", {}, s), this.rings = new Ie(t, this.ringRoot);
    const l = St(i, -2), c = Lt(l.x, l.y, l.width, l.height, vn.radius);
    this.outlines = [0, 1].map(() => ({ el: S(t, "path", { class: "rv-table-cellmark", d: c }, this.root), mark: void 0 })), this.oldLayer = S(t, "g", {}, this.root), this.value = new bc(t, this.root, a), this.glyph = xi(t, this.root);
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
    return this.align === "right" ? this.rect.x + this.rect.width - q.padX : this.rect.x + q.padX;
  }
  sideX(t) {
    const n = t > 0 ? t + q.oldGap : 0;
    return this.align === "right" ? this.alignedX() - n : this.alignedX() + n;
  }
  shown = 0;
  covers() {
    return [this.glyph.cover(Ut.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, n) {
    const s = t && n ? t.visible * de(t) : 0;
    if (this.shown = s, Z(this.root, s), Z(this.ringRoot, s), !t || !n || s <= 0) return;
    const o = this.align === "right" ? "end" : "start", i = this.rect.y + this.rect.height / 2, r = this.alignedX();
    this.value.draw(n.value, r, i, o, n.valueIn, n.struck);
    const a = (d) => d === void 0 ? 0 : Cs(d, this.env.measure), l = (d, f) => o === "end" ? [d - f, d] : [d, d + f], c = n.olds.map((d) => ({ piece: d, at: At(r, this.sideX(a(d.beside)), d.place), width: ii(d.value, this.env.measure) })), h = [
      { extent: l(r, n.value === void 0 ? 0 : ii(n.value, this.env.measure)), opacity: n.valueIn },
      ...c.filter((d) => !d.piece.leaving).map((d) => ({ extent: l(d.at, d.width), opacity: d.piece.opacity }))
    ];
    for (; this.olds.length < c.length; ) this.olds.push(new bc(this.doc, this.oldLayer, this.env));
    this.olds.forEach((d, f) => {
      const p = c[f];
      if (!p) {
        d.draw(void 0, 0, 0, o, 0, 0);
        return;
      }
      let g = p.piece.opacity;
      if (p.piece.leaving) {
        const m = l(p.at, p.width);
        for (const b of h) {
          if (b.opacity <= 0 || b.extent[1] <= b.extent[0]) continue;
          const x = Math.max(m[0] - b.extent[1], b.extent[0] - m[1], 0);
          g *= Math.max(0, 1 - vn.giveWay * b.opacity * (1 - Math.min(1, x / q.oldGap)));
        }
      }
      d.draw(p.piece.value, p.at, i, o, g, Math.max(p.piece.struck, n.struck));
    }), Pt(n.own).forEach(([d, f], p) => {
      const g = this.outlines[p];
      g && (g.mark !== d && (g.mark = d, A(g.el, "class", ki("rv-table-cellmark", d))), Z(g.el, d === null ? 0 : f * n.ownShare));
    }), this.glyph.draw(n.own, { x: this.rect.x + vn.inset, y: this.rect.y + this.rect.height - vn.inset, scale: vn.glyphScale }, 0), Z(this.glyph.group, n.ownShare);
    const u = St(this.rect, -2);
    this.rings.draw(t.pulses, (d) => ({ d: Lt(u.x - d, u.y - d, u.width + 2 * d, u.height + 2 * d, vn.radius + d) }));
  }
}
class Ak {
  constructor(t, n, s, o, i, r) {
    this.id = o, this.table = i, this.box = r, this.root = S(t, "g", { class: "rv-table-row", "data-id": o }, n), this.ringRoot = S(t, "g", {}, s), this.rings = new Ie(t, this.ringRoot);
    const a = i.x + q.gutter / 2, l = i.y + r.y;
    this.bars = [0, 1].map(() => ({ el: S(t, "line", { class: "rv-table-bar", x1: a, x2: a, y1: l + 1, y2: l + q.row - 1 }, this.root), mark: void 0 })), this.glyph = xi(t, this.root);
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
    return { x: this.table.x, y: this.table.y + this.box.y, width: t, height: q.row };
  }
  shown = 0;
  covers() {
    return [this.glyph.cover(Ut.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, n) {
    const s = t ? t.visible * de(t) : 0;
    if (this.shown = s, Z(this.root, s), Z(this.ringRoot, s), !t || s <= 0) return;
    Pt(t.mark).forEach(([i, r], a) => {
      const l = this.bars[a];
      l && (l.mark !== i && (l.mark = i, A(l.el, "class", ki("rv-table-bar", i))), Z(l.el, i === null ? 0 : r));
    }), this.glyph.draw(t.mark, { x: this.table.x + q.gutter / 2, y: this.table.y + this.box.y + q.row / 2, scale: 1 }, 0);
    const o = this.rect(n);
    this.rings.draw(t.pulses, (i) => ({ d: Lt(o.x - i, o.y - i, o.width + 2 * i, o.height + 2 * i, 4 + i) }));
  }
}
class Ik {
  constructor(t, n, s, o, i, r, a) {
    this.id = o, this.table = i, this.box = r, this.root = S(t, "g", { class: "rv-table-column", "data-id": o }, n), this.ringRoot = S(t, "g", {}, s), this.rings = new Ie(t, this.ringRoot);
    const l = i.y + q.title + q.barTop, c = i.x + r.x + 4, h = i.x + r.x + r.width - 4;
    this.bars = [0, 1].map(() => ({ el: S(t, "line", { class: "rv-table-bar", x1: c, x2: h, y1: l, y2: l }, this.root), mark: void 0 })), this.glyph = xi(t, this.root), this.labels = [0, 1].map(() => new Vt(t, this.root, "rv-table-col", wt.column, a.measure)), this.subs = [0, 1].map(() => new Vt(t, this.root, "rv-table-sub rv-mono", wt.sub, a.measure));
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
    const n = t + q.markGap + q.markSize / 2;
    return { x: this.box.align === "right" ? this.textX() - n : this.textX() + n, y: this.table.y + this.table.labelY + wt.column.line / 2 };
  }
  textX() {
    return this.box.align === "right" ? this.table.x + this.box.x + this.box.width - q.padX : this.table.x + this.box.x + q.padX;
  }
  rect(t) {
    return { x: this.table.x + this.box.x, y: this.table.y + q.title, width: this.box.width, height: t - (this.table.y + q.title) };
  }
  shown = 0;
  covers() {
    return [this.glyph.cover(Ut.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, n) {
    const s = t ? t.visible * de(t) : 0;
    if (this.shown = s, Z(this.root, s), Z(this.ringRoot, s), !t || s <= 0) return;
    const o = this.box.align === "right" ? "end" : "start", i = jt(t.mark, "removed");
    Pt(t.label).forEach(([a, l], c) => {
      const h = this.labels[c];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: o, width: 1e5, line: wt.column.line }), h.opacity(l), h.strike(i), h.fill(ci(i)), c === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    }), Pt(t.sublabel).forEach(([a, l], c) => {
      const h = this.subs[c];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: o, width: 1e5, line: wt.sub.line }), h.opacity(l), c === 1 && (this.subWidth = Math.max(0, ...h.lineWidths())));
    }), Pt(t.mark).forEach(([a, l], c) => {
      const h = this.bars[c];
      h && (h.mark !== a && (h.mark = a, A(h.el, "class", ki("rv-table-bar", a))), Z(h.el, a === null ? 0 : l));
    }), this.glyph.draw(t.mark, { ...this.glyphAt(this.labelWidth), scale: q.markScale }, 0);
    const r = this.rect(n);
    this.rings.draw(t.pulses, (a) => ({ d: Lt(r.x - a, r.y - a, r.width + 2 * a, r.height + 2 * a, 4 + a) }));
  }
}
class Ck {
  constructor(t, n, s, o, i) {
    this.id = s, this.box = o, this.back = S(t, "g", { class: "rv-table-frame", "data-id": s }, n), this.rings = new Ie(t, S(t, "g", {}, this.back)), this.fill = S(t, "path", { class: "rv-table-fill" }, this.back), this.titleBar = S(t, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = S(t, "line", { class: "rv-table-rule" }, this.back), this.headRule = S(t, "line", { class: "rv-table-headrule" }, this.back), this.rules = o.rows.slice(1).map(() => S(t, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = S(t, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: S(t, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new Vt(t, this.front, "rv-table-title", wt.title, i.measure)), this.glyph = xi(t, this.front), this.badge = new un(t, this.front, i);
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
  rect(t, n) {
    return { x: this.box.x, y: this.box.y, width: t, height: n };
  }
  titleRect() {
    return { x: this.box.x + q.titlePadX, y: this.box.y, width: Math.max(1, this.titleWidth), height: q.title };
  }
  shown = 0;
  covers() {
    return [this.glyph.cover(Ut.mark, 0, 0, this.shown), this.badge.cover(0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, n, s, o) {
    const i = t ? t.visible * de(t) : 0;
    if (this.shown = i, Z(this.back, i), Z(this.front, i), !t || i <= 0) return;
    const { x: r, y: a } = this.box, l = q.radius, c = Lt(r, a, n, s, l);
    A(this.fill, "d", c);
    const h = q.title;
    A(this.titleBar, "d", `M${$(r + l)} ${$(a)}H${$(r + n - l)}A${l} ${l} 0 0 1 ${$(r + n)} ${$(a + l)}V${$(a + h)}H${$(r)}V${$(a + l)}A${l} ${l} 0 0 1 ${$(r + l)} ${$(a)}Z`);
    for (const [d, f] of [[this.titleRule, a + h], [this.headRule, a + this.box.rowsTop]])
      A(d, "x1", r), A(d, "x2", r + n), A(d, "y1", f), A(d, "y2", f);
    this.rules.forEach((d, f) => {
      const p = this.box.rows[f + 1];
      p && (A(d, "x1", r + 1), A(d, "x2", r + n - 1), A(d, "y1", a + p.y), A(d, "y2", a + p.y), Z(d, o[f + 1] ?? 0));
    }), Pt(t.mark).forEach(([d, f], p) => {
      const g = this.outlines[p];
      g && (g.mark !== d && (g.mark = d, A(g.el, "class", ki("rv-outline", d))), A(g.el, "d", c), Z(g.el, f));
    });
    const u = jt(t.mark, "removed");
    Pt(t.label).forEach(([d, f], p) => {
      const g = this.labels[p];
      g && (g.set(d, { x: r + q.titlePadX, y: a + (h - wt.title.line) / 2, anchor: "start", width: 1e5, line: wt.title.line }), g.opacity(f), g.strike(u), g.fill(ci(u)), p === 1 && (this.titleWidth = Math.max(0, ...g.lineWidths())));
    }), this.glyph.draw(t.mark, { x: r + q.titlePadX + this.titleWidth + q.markGap + q.markSize / 2, y: a + h / 2, scale: q.markScale }, 0), this.badge.draw(t.badge, { x: r + n - q.badgeInset, y: a + h / 2, scale: 1, align: "end" }), this.rings.draw(t.pulses, (d) => ({ d: Lt(r - d, a - d, n + 2 * d, s + 2 * d, l + d) }));
  }
}
function Wi(e, t, n) {
  let s = q.gutter;
  for (const r of e.columns) s += r.width * n(r.global);
  s += q.right;
  const o = e.rows.map((r) => t(r.global)), i = e.rowsTop + o.reduce((r, a) => r + a * q.row, 0) + q.bottom;
  return { width: Math.max(e.titleNeed, s), height: i, shares: o };
}
class jk {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.sizes = new J1(t.model, t.states.map((i) => i.lasting), n.measure), this.layout = this.sizes.layout(uc(n.aspect)), this.element = S(s, "g", { class: "rv-scene rv-table-scene" });
    const o = S(s, "defs", {}, this.element);
    this.world = S(s, "g", { class: "rv-world" }, this.element), this.content = S(s, "g", { class: "rv-content" }, this.world);
    for (const [i, r] of this.layout.tables) {
      if (!this.model.tables.get(i)) continue;
      const l = new Ck(s, this.content, i, r, n), c = `${n.idPrefix}-table-${String(this.parts.size)}`, h = S(s, "clipPath", { id: c }, o), u = S(s, "path", {}, h), d = S(s, "g", { "clip-path": `url(#${c})` }, this.content), f = S(s, "g", {}, d), p = S(s, "g", {}, d), g = S(s, "g", {}, d), m = S(s, "g", {}, this.content);
      this.content.appendChild(l.front);
      const b = [];
      for (const x of r.rows)
        for (const w of r.columns)
          b.push(new Pk(s, f, m, `${x.global}.${w.id}`, { x: r.x + w.x, y: r.y + x.y, width: w.width, height: q.row }, w.align, n));
      this.parts.set(i, {
        box: r,
        frame: l,
        clip: u,
        columns: r.columns.map((x) => new Ik(s, g, m, x.global, r, x, n)),
        rows: r.rows.map((x) => new Ak(s, p, m, x.global, r, x)),
        cells: b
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
    return this.sizes.choose(uc(t)).key === this.layout.key;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  fullRect(t) {
    return { x: t.x, y: t.y, width: t.width, height: t.height };
  }
  partRect(t) {
    const n = this.model.get(t);
    if (!n) return;
    const s = this.parts.get(n.table);
    if (!s) return;
    const o = s.box, i = n.column === null ? void 0 : o.columns.find((a) => a.id === n.column), r = n.row === null ? void 0 : o.rows.find((a) => a.id === n.row);
    switch (n.type) {
      case "table":
        return this.fullRect(o);
      case "column":
        return i ? { x: o.x + i.x, y: o.y + q.title, width: i.width, height: o.height - q.title } : void 0;
      case "row":
        return r ? { x: o.x, y: o.y + r.y, width: o.width, height: q.row } : void 0;
      case "cell":
        return i && r ? { x: o.x + i.x, y: o.y + r.y, width: i.width, height: q.row } : void 0;
    }
  }
  bounds(t, n) {
    if (t.kind !== "ids") return { rect: this.layout.all, scale: 1 };
    const s = t.ids.map((o) => this.partRect(o)).filter((o) => o !== void 0);
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: St(_e(s), Rk), scale: 1 };
  }
  extentAt(t, n) {
    const s = (o) => n.lasting.exists.has(o) ? 1 : 0;
    return Wi(t, s, s);
  }
  titleWidthOf(t, n) {
    const s = n.objects.get(t)?.label ?? this.model.get(t)?.label ?? "";
    return this.env.measure.width(s, wt.title);
  }
  columnLabelRect(t, n, s, o) {
    const i = s.objects.get(t.id), r = o ? i?.sublabel ?? null : i?.label ?? null;
    if (r === null) return null;
    const a = this.env.measure.width(r, o ? wt.sub : wt.column);
    return { x: t.box.align === "right" ? t.textX() - a : t.textX(), y: n.y + (o ? n.subY : n.labelY), width: a, height: o ? wt.sub.line : wt.column.line };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    const o = this.parts.get(s.table);
    if (!o) return;
    const i = this.state(n.step);
    if (s.type === "table") return { x: o.box.x + q.titlePadX - Fi, y: o.box.y + 4, width: Math.max(1, this.titleWidthOf(t, i)) + 2 * Fi, height: q.title - 8 };
    if (s.type === "column") {
      const r = o.columns.find((l) => l.id === t), a = r ? this.columnLabelRect(r, o.box, i, !1) : null;
      return a ? St(a, Fi) : this.partRect(t);
    }
    if (s.type === "row") {
      const r = o.box.rows.find((a) => a.global === t);
      return r ? { x: o.box.x, y: o.box.y + r.y, width: this.extentAt(o.box, i).width, height: q.row } : void 0;
    }
    return this.partRect(t);
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = [], i = [], r = (l, c) => o.push({ x: l - Mo, y: c - Mo, width: 2 * Mo, height: 2 * Mo });
    for (const [l, c] of this.parts) {
      if (!s.drawn.has(l)) continue;
      const h = c.box, u = this.extentAt(h, s), d = s.objects.get(l), f = this.titleWidthOf(l, s);
      if (o.push({ x: h.x + q.titlePadX - 2, y: h.y + 6, width: f + 4, height: q.title - 12 }), d?.mark && r(h.x + q.titlePadX + f + q.markGap + q.markSize / 2, h.y + q.title / 2), d?.badge) {
        const w = le(d.badge, this.env.measure);
        o.push({ x: h.x + u.width - q.badgeInset + 8 - w, y: h.y + q.title / 2 - 10, width: w, height: 20 });
      }
      const p = h.x, g = h.y, m = p + u.width, b = g + u.height;
      i.push([
        { x: p, y: g },
        { x: m, y: g },
        { x: m, y: b },
        { x: p, y: b },
        { x: p, y: g }
      ]);
      const x = [g + q.title, g + h.rowsTop, ...h.rows.filter((w) => s.lasting.exists.has(w.global)).map((w) => g + w.y + q.row)];
      for (const w of x) w < b && i.push([{ x: p, y: w }, { x: m, y: w }]);
      for (const w of h.columns) s.lasting.exists.has(w.global) && i.push([{ x: p + w.x + w.width, y: g + q.title }, { x: p + w.x + w.width, y: b }]);
      for (const w of c.columns) {
        if (!s.drawn.has(w.id)) continue;
        for (const y of [!1, !0]) {
          const M = this.columnLabelRect(w, h, s, y);
          M && o.push(St(M, 2));
        }
        const v = this.columnLabelRect(w, h, s, !1);
        if (s.objects.get(w.id)?.mark) {
          const y = w.glyphAt(v?.width ?? 0);
          r(y.x, y.y);
        }
      }
      for (const w of c.rows)
        s.drawn.has(w.id) && s.objects.get(w.id)?.mark && r(h.x + q.gutter / 2, h.y + w.box.y + q.row / 2);
      for (const w of c.cells) {
        if (!s.drawn.has(w.id)) continue;
        const v = s.lasting.tables.get(l)?.values, y = v?.has(w.id) ? v.get(w.id) : void 0, M = y === void 0 ? 0 : Cs(y, this.env.measure), E = s.moment.updates.get(w.id), _ = E?.previous ? ii(E.previous.value, this.env.measure) : 0, R = M + (_ > 0 ? _ + (M > 0 ? q.oldGap : 0) : 0);
        if (R > 0) {
          const O = w.align === "right" ? w.alignedX() - R : w.alignedX();
          o.push({ x: O - 2, y: w.rect.y + w.rect.height / 2 - wt.value.line / 2, width: R + 4, height: wt.value.line });
        }
        s.objects.get(w.id)?.mark && r(w.rect.x + vn.inset, w.rect.y + w.rect.height - vn.inset);
      }
    }
    const a = { rects: o, lines: i };
    return this.obstacleCache.set(t, a), a;
  }
  draw(t, n) {
    for (const [s, o] of this.parts) {
      const i = o.box, r = Wi(i, (l) => t.rows.get(l) ?? 0, (l) => t.columns.get(l) ?? 0);
      o.frame.draw(t.objects.get(s), r.width, r.height, r.shares), A(o.clip, "d", Lt(i.x, i.y, r.width, r.height, q.radius));
      const a = i.y + r.height - q.bottom;
      for (const l of o.columns) l.draw(t.objects.get(l.id), a);
      for (const l of o.rows) l.draw(t.objects.get(l.id), r.width);
      for (const l of o.cells) l.draw(t.objects.get(l.id), t.cells.get(l.id));
    }
  }
  covers() {
    const t = [];
    for (const n of this.parts.values()) {
      t.push(...n.frame.covers());
      for (const s of [...n.columns, ...n.rows, ...n.cells]) t.push(...s.covers());
    }
    return t;
  }
  shapes(t) {
    const n = this.state(t.step), s = t.frame, o = [];
    for (const [i, r] of this.parts) {
      if (!n.drawn.has(i)) continue;
      const a = r.box, l = s ? Wi(a, (u) => s.rows.get(u) ?? 0, (u) => s.columns.get(u) ?? 0) : this.extentAt(a, n);
      o.push({ id: i, form: "body", rect: { x: a.x, y: a.y, width: l.width, height: l.height }, radius: q.radius });
      const c = a.y + q.title, h = a.y + l.height - q.bottom;
      for (const u of a.columns) n.drawn.has(u.global) && o.push({ id: u.global, form: "inset", rect: { x: a.x + u.x, y: c, width: u.width, height: Math.max(0, h - c) } });
      for (const u of a.rows) n.drawn.has(u.global) && o.push({ id: u.global, form: "inset", rect: { x: a.x, y: a.y + u.y, width: l.width, height: q.row } });
      for (const u of a.rows)
        for (const d of a.columns) {
          const f = xn(i, u.id, d.id);
          n.drawn.has(f) && o.push({ id: f, form: "inset", rect: { x: a.x + d.x, y: a.y + u.y, width: d.width, height: q.row } });
        }
    }
    return o;
  }
  destroy() {
    this.element.remove();
  }
}
class Lk {
  constructor(t) {
    this.scene = t, this.model = new pa(t), this.machine = new Je(this.model.index, t.steps, dd(this.model)), this.selection = zk(this);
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
  frame(t, n, s, o) {
    return t < 0 ? mc(this.model, this.machine, -1, 0, o, !1) : kk(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return mc(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new jk(this, t);
  }
}
function Hn(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function Nk(e) {
  return Hn({ ...e, align: e.align ?? "left" });
}
function Zk(e) {
  const { change: t, ...n } = e;
  return Hn({ ...n, align: e.align ?? "left" });
}
function Dk(e) {
  const { columns: t, rows: n, ...s } = e;
  return { ...Hn({ ...s }), columns: t.map(Nk), rows: n.map((o) => Hn({ ...o, cells: { ...o.cells } })) };
}
function Fk(e) {
  const { addColumn: t, insert: n, cells: s, ...o } = e, i = Hn({ ...o });
  if (n) {
    const { change: r, ...a } = n;
    i.insert = Hn({ ...a, cells: { ...a.cells } });
  }
  return s && (i.cells = { ...s }), t && (i.addColumn = Zk(t)), i;
}
function Wk(e) {
  const { apply: t, ...n } = e, s = Hn({ ...n });
  return t && (s.apply = t.map(Fk)), s;
}
function Gk(e) {
  const t = {
    version: 1,
    template: "table",
    title: e.title,
    tables: e.tables.map(Dk),
    steps: e.steps.map(Wk)
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const Hk = `
.rv-root .rv-table-fill { fill: var(--rv-surface); }
.rv-root .rv-table-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-table-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-table-headrule { stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-table-title { fill: var(--rv-text); font-size: ${String(wt.title.size)}px; font-weight: ${String(wt.title.weight)}; }
.rv-root .rv-table-col { fill: var(--rv-text); font-size: ${String(wt.column.size)}px; font-weight: ${String(wt.column.weight)}; }
.rv-root .rv-table-sub { fill: var(--rv-text-2); font-size: ${String(wt.sub.size)}px; font-weight: ${String(wt.sub.weight)}; }
.rv-root .rv-table-value { fill: var(--rv-text); font-size: ${String(wt.value.size)}px; font-weight: ${String(wt.value.weight)}; }
.rv-root .rv-table-value.rv-table-null { fill: var(--rv-text-3); font-style: italic; }
.rv-root .rv-table-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-table-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-cellmark { fill: none; stroke: none; stroke-width: 1.7; }
.rv-root .rv-table-cellmark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-cellmark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3; }
.rv-root .rv-table-cellmark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 4 3; }
`, Bk = to({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: fk,
  css: Hk,
  normalise: Gk,
  check: (e, t, n) => {
    wk(e, t, n);
  },
  size: (e) => tk(e),
  engine: (e) => new Lk(e)
});
function md(e, t = 0) {
  const n = e.map((i, r) => r).sort((i, r) => e[i].left - e[r].left || i - r), s = [], o = new Array(e.length).fill(0);
  for (const i of n) {
    const r = e[i];
    let a = 0;
    for (; a < s.length && s[a].some((l) => r.left < l.right + t && l.left < r.right + t); ) a++;
    a === s.length && s.push([]), s[a].push(r), o[i] = a;
  }
  return o;
}
function Hs(e) {
  return e.length === 0 ? 0 : Math.max(...e) + 1;
}
function Bs(e) {
  return [...e].length;
}
const Er = 10n;
function Us(e) {
  return Er ** BigInt(Math.max(0, e));
}
function ds(e) {
  const t = vi(e), n = t.startsWith("-"), s = n ? t.slice(1) : t, [o = "0", i = ""] = s.split("."), r = BigInt(`${o}${i}`);
  return { int: n ? -r : r, scale: i.length };
}
function vc(e) {
  return ds(e).scale;
}
function ya(e, t) {
  const n = Math.max(e.scale, t.scale);
  return [e.int * Us(n - e.scale), t.int * Us(n - t.scale), n];
}
function Uk(e, t) {
  const [n, s] = ya(e, t);
  return n < s ? -1 : n > s ? 1 : 0;
}
function Vk(e, t) {
  const [n, s, o] = ya(e, t);
  return { int: n - s, scale: o };
}
function Vs(e, t) {
  return { int: e.int * t, scale: e.scale };
}
function Yk(e, t) {
  const [n, s] = ya(e, t);
  if (s <= 0n) return 0n;
  const o = n / s;
  return o * s < n ? o + 1n : o;
}
function bd(e, t) {
  if (e.scale <= t) return e;
  const n = Us(e.scale - t), s = e.int < 0n, o = s ? -e.int : e.int;
  let i = o / n;
  return o % n * 2n >= n && (i += 1n), { int: s ? -i : i, scale: t };
}
function Ys(e, t) {
  let n = e.int, s = e.scale;
  for (; s > 0 && n % Er === 0n; )
    n /= Er, s--;
  t !== void 0 && t > s && (n *= Us(t - s), s = t);
  const o = n < 0n, i = (o ? -n : n).toString().padStart(s + 1, "0"), r = i.slice(0, i.length - s), a = s > 0 ? `.${i.slice(i.length - s)}` : "";
  return `${o ? "-" : ""}${r}${a}`;
}
function js(e) {
  return Number(Ys(e));
}
function Bt(e) {
  return vi(e);
}
function vd(e, t) {
  const n = ds(e), s = ds(t);
  return bd(Vk(s, n), Math.min(3, Math.max(n.scale, s.scale)));
}
function Xk(e, t) {
  return js(vd(e, t));
}
function _n(e, t, n) {
  return `${Ys(vd(e, t))} ${n}`;
}
function qk(e, t) {
  const n = 10 ** t, s = Math.floor(e * n + 0.5 + 1e-9);
  return Ys({ int: BigInt(s), scale: t });
}
function Kk(e) {
  if (e === void 0) return null;
  const t = /^(\d\d):(\d\d)$/.exec(e);
  return t ? Number(t[1]) * 60 + Number(t[2]) : null;
}
const Gi = 86400;
function yd(e) {
  return e === "h" ? 3600 : 60;
}
function wa(e, t) {
  const n = (e % Gi + Gi) % Gi, s = Math.floor(n / 3600), o = Math.floor(n % 3600 / 60), i = n % 60, r = (a) => String(a).padStart(2, "0");
  return t ? `${r(s)}:${r(o)}:${r(i)}` : `${r(s)}:${r(o)}`;
}
function wd(e, t, n) {
  const s = bd(Vs(t, BigInt(yd(n))), 0);
  return e * 60 + Number(s.int / Us(s.scale));
}
function Bn(e, t, n) {
  const s = wd(e, ds(t), n);
  return wa(s, s % 60 !== 0);
}
function Jk(e, t, n) {
  const s = e * 60 + Math.floor(t * yd(n) + 0.5 + 1e-9);
  return wa(s, s % 60 !== 0);
}
function Qk(e, t, n) {
  if (n !== null) {
    const i = e.map((a) => wd(n, a, t)), r = i.some((a) => a % 60 !== 0);
    return i.map((a) => wa(a, r));
  }
  const s = e.map((i) => {
    const r = Ys(i), a = r.indexOf(".");
    return a < 0 ? 0 : r.length - a - 1;
  }), o = Math.max(0, ...s);
  return e.map((i, r) => {
    const a = Ys(i, o);
    return r === e.length - 1 ? `${a} ${t}` : a;
  });
}
function Tr(e, t, n, s) {
  return s === null ? n !== null ? Bn(n, e, t) : `${Bt(e)} ${t}` : n !== null ? Jk(n, e, t) : `${qk(e, Math.max(vc(s[0]), vc(s[1])))} ${t}`;
}
const t$ = 8n, e$ = {
  min: { steps: [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720], base: 1440 },
  h: { steps: [0.25, 0.5, 1, 2, 3, 6, 12], base: 24 }
};
function yc(e, t) {
  return t >= 0 ? { int: BigInt(e) * 10n ** BigInt(t), scale: 0 } : { int: BigInt(e), scale: -t };
}
function xd(e, t) {
  return Uk(Vs(e, t$), t) >= 0;
}
function wc(e, t, n) {
  for (let s = n; s < n + 400; s++)
    for (const o of [1, 2, 5]) {
      const i = yc(o, s), r = t === 1n ? i : Vs(i, t);
      if (xd(r, e)) return r;
    }
  return yc(1, n + 400);
}
function n$(e, t) {
  if (t === "min" || t === "h") {
    const s = e$[t];
    for (const o of s.steps) {
      const i = ds(o);
      if (xd(i, e)) return i;
    }
    return wc(e, BigInt(s.base), 0);
  }
  const n = Math.floor(Math.log10(Math.max(Number.MIN_VALUE, js(e) / 8))) - 1;
  return wc(e, 1n, Number.isFinite(n) ? n : -30);
}
function s$(e, t, n) {
  const s = ds(e), o = n$(s, t), i = Yk(s, o), r = [];
  for (let l = 0n; l <= i; l++) r.push(Vs(o, l));
  const a = Vs(o, i);
  return { unit: t, max: e, step: js(o), end: js(a), ticks: r.map(js), labels: Qk(r, t, n) };
}
const o$ = ["idle", "busy", "ok", "error", "off"], i$ = ["idle", "ok", "error", "off"], r$ = [
  { name: "group", line: !1, hideable: !0, noun: "group", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "lane", line: !1, hideable: !1, noun: "lane", patch: { status: null, badge: !0, label: !0, sublabel: !0 } },
  { name: "span", line: !1, hideable: !0, noun: "span", patch: { status: o$, badge: !0, label: !0, sublabel: !1 } },
  { name: "event", line: !1, hideable: !0, noun: "event", patch: { status: i$, badge: !1, label: !0, sublabel: !1 } }
];
function a$(e, t) {
  return t === null ? null : e.end <= t ? "done" : e.start < t ? "running" : "pending";
}
function l$(e, t) {
  return t === null ? null : e <= t ? "done" : "pending";
}
class xa {
  constructor(t) {
    this.scene = t, this.unit = t.unit, this.clock = Kk(t.clock), this.groupIds = new Set(t.groups.map((o) => o.id)), this.laneIds = new Set(t.lanes.map((o) => o.id));
    let n = 0;
    const s = (o, i) => {
      const r = !this.index.get(o.id);
      this.index.add({ ends: null, sublabel: null, hidden: !1, change: null, ...o, order: n++ }), r && i.push(o.id);
    };
    t.groups.forEach((o, i) => s({ id: o.id, type: "group", path: ["groups", i], containers: [], label: o.label, hidden: o.hidden ?? !1, change: o.change ?? null, lane: null, group: null }, this.groups)), t.lanes.forEach((o, i) => {
      const r = o.group !== void 0 && this.groupIds.has(o.group) ? o.group : null;
      s({ id: o.id, type: "lane", path: ["lanes", i], containers: r === null ? [] : [r], label: o.label, sublabel: o.sublabel ?? null, change: o.change ?? null, lane: null, group: r }, this.lanes);
    }), t.spans.forEach((o, i) => {
      const r = this.laneIds.has(o.lane) ? o.lane : null;
      s({ id: o.id, type: "span", path: ["spans", i], containers: r === null ? [] : [r], label: o.label, hidden: o.hidden ?? !1, change: o.change ?? null, lane: r, group: null }, this.spans);
    }), t.events.forEach((o, i) => {
      const r = o.lane !== void 0 && this.laneIds.has(o.lane) ? o.lane : null;
      s({ id: o.id, type: "event", path: ["events", i], containers: r === null ? [] : [r], label: o.label, hidden: o.hidden ?? !1, change: o.change ?? null, lane: r, group: null }, this.events);
    }), this.index.seal(), this.lastings = this.foldTimes(), this.max = this.computeMax();
  }
  scene;
  index = new no(r$);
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
    const n = this.typeOf(t);
    return n === "span" || n === "event";
  }
  laneOf(t) {
    return this.index.get(t)?.lane ?? null;
  }
  groupOf(t) {
    return this.index.get(t)?.group ?? null;
  }
  lanesOf(t) {
    return this.lanes.filter((n) => this.groupOf(n) === t);
  }
  spansOf(t) {
    return this.spans.filter((n) => this.laneOf(n) === t);
  }
  eventsOf(t) {
    return this.events.filter((n) => this.laneOf(n) === t);
  }
  lasting(t) {
    const n = this.lastings[t + 1];
    if (!n) throw new RangeError(`No step ${String(t)} in this scene.`);
    return n;
  }
  get axis() {
    return this.axisCache || (this.axisCache = s$(this.max > 0 ? this.max : 1, this.unit, this.clock)), this.axisCache;
  }
  everNow() {
    return this.lastings.some((t) => t.now !== null) || this.scene.steps.some((t) => typeof t.now == "number");
  }
  variants(t, n) {
    const s = this.index.get(t), o = /* @__PURE__ */ new Set(), i = n === "badge" ? null : s?.[n];
    typeof i == "string" && o.add(i);
    for (const r of this.scene.steps) {
      const a = r.set?.[t]?.[n];
      typeof a == "string" && o.add(a);
    }
    return [...o];
  }
  longest(t, n) {
    let s = null;
    for (const o of this.variants(t, n)) (s === null || [...o].length > [...s].length) && (s = o);
    return s;
  }
  marked(t) {
    return this.index.get(t)?.change !== null || this.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
  }
  spanTimes(t) {
    const n = [];
    for (const s of this.lastings) {
      const o = s.spans.get(t);
      o && n.push(o);
    }
    return n;
  }
  eventTimes(t) {
    const n = [];
    for (const s of this.lastings) {
      const o = s.events.get(t);
      o !== void 0 && n.push(o);
    }
    return n;
  }
  arrivals(t, n) {
    const s = [];
    for (const [o, i] of n.spans) i.end === t && s.push(o);
    for (const [o, i] of n.events) i === t && s.push(o);
    return s;
  }
  foldTimes() {
    const t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
    for (const a of this.scene.spans)
      s.has(a.id) || this.index.get(a.id)?.type !== "span" || s.set(a.id, { start: a.start, end: a.end });
    for (const a of this.scene.events)
      o.has(a.id) || this.index.get(a.id)?.type !== "event" || o.set(a.id, a.time);
    for (const [a, l] of s) t.set(a, l);
    for (const [a, l] of o) n.set(a, l);
    let i = { spans: new Map(t), events: new Map(n), now: null, named: [] };
    const r = [i];
    for (const a of this.scene.steps) {
      const l = new Map(i.spans), c = new Map(i.events), h = [];
      for (const [d, f] of Object.entries(a.times ?? {})) {
        const p = this.typeOf(d);
        if (p === "span") {
          const g = l.get(d), m = s.get(d);
          if (!g || !m) continue;
          l.set(d, f === null ? m : { start: typeof f.start == "number" ? f.start : g.start, end: typeof f.end == "number" ? f.end : g.end }), h.push(d);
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
    for (const n of this.lastings) {
      for (const s of n.spans.values()) Number.isFinite(s.end) && (t = Math.max(t, s.end));
      for (const s of n.events.values()) Number.isFinite(s) && (t = Math.max(t, s));
      n.now !== null && (t = Math.max(t, n.now));
    }
    return t;
  }
}
const Et = {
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
function c$(e, t) {
  const n = e.longest(t, "label") ?? "";
  let s = "";
  for (const i of e.spanTimes(t)) {
    const r = _n(i.start, i.end, e.unit);
    Bs(r) > Bs(s) && (s = r);
  }
  const o = e.longest(t, "badge");
  return `${n}  ${s}${o !== null ? ` ${o}` : ""}`;
}
function xc(e, t, n) {
  const s = is(t, "ui") + Et.pad, o = e.map((i) => i / n * Et.axis);
  return { left: Math.min(...o) - s / 2, right: Math.max(...o) + s / 2 };
}
function h$(e, t) {
  return e.spanTimes(t).map((n) => (n.start + n.end) / 2);
}
function kc(e, t, n) {
  const s = [];
  if (t !== null) for (const o of e.spansOf(t)) s.push(xc(h$(e, o), c$(e, o), n));
  for (const o of e.eventsOf(t)) s.push(xc(e.eventTimes(o), e.longest(o, "label") ?? "", n));
  return Hs(md(s));
}
function u$(e) {
  let t = 0;
  for (const n of e.lanes) {
    const s = e.longest(n, "badge"), o = is(e.longest(n, "label") ?? "", "semibold") + (s !== null ? is(` ${s}`, "ui") : 0);
    t = Math.max(t, o, is(e.longest(n, "sublabel") ?? "", "ui"));
  }
  return t;
}
function d$(e) {
  const t = e.axis.end, n = u$(e) + Et.labelExtra, s = /* @__PURE__ */ new Map();
  let o = 0;
  for (const d of e.lanes) {
    const f = kc(e, d, t), p = Et.line * f + Et.bar + Et.pad;
    s.set(d, { lines: f, height: p }), o += p;
  }
  const i = kc(e, null, t), r = Et.line + (e.everNow() ? Et.tab : 0) + Et.line * i + (e.eventsOf(null).length > 0 ? Et.under : 0), a = Et.header * e.groups.length, l = Et.edges + n + Et.pad + Et.axis, c = Et.edges + r + o + a, h = e.scene.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), u = h.length === 0 ? 0 : Math.max(...h.map(Bs)) <= Et.titleChars ? Et.titleShort : Et.titleLong;
  return { labelColumn: n, lanes: s, globalLines: i, above: r, groups: a, width: l, height: c, titleRoom: u, pictureWidth: l + Et.pictureX, pictureHeight: c + Et.pictureY + u };
}
const _s = /* @__PURE__ */ new Map(), f$ = 64;
function p$(e) {
  const t = e.lanes.flatMap((n) => [...e.variants(n, "label"), ...e.variants(n, "sublabel")]).sort((n, s) => Bs(s) - Bs(n) || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${kt(t)})` : "";
}
function g$(e) {
  const t = new xa(e), n = d$(t), s = 'Steps whose "camera" names a few lanes still show those readable.';
  return {
    width: n.pictureWidth,
    height: n.pictureHeight,
    narrower: `Shorten the labels, sublabels and badges of the lanes${p$(t)}: the axis keeps its length, so the label column is what makes the picture wider. ${s}`,
    lower: `Use fewer lanes or groups, shorten the labels of spans and events, or put fewer spans in one lane. ${s}`
  };
}
function m$(e) {
  const t = JSON.stringify(e), n = _s.get(t);
  if (n) return n;
  const s = g$(e);
  if (_s.size >= f$) {
    const o = _s.keys().next().value;
    o !== void 0 && _s.delete(o);
  }
  return _s.set(t, s), s;
}
const se = {
  lanes: { recommended: 8, hard: 16 },
  groups: { recommended: 3, hard: 4 },
  spans: { recommended: 16, hard: 40 },
  spansPerLane: { recommended: 4, hard: 12 },
  events: { recommended: 6, hard: 16 },
  timesPerStep: { recommended: 6, hard: 40 },
  shortSpan: 100
}, b$ = ["ms", "s", "min", "h", "d"], kd = /^([01][0-9]|2[0-3]):[0-5][0-9]$/, zr = (e) => kn().meta({ minimum: 0 }).describe(e), v$ = Ct({
  id: Ft,
  label: ke,
  hidden: Ke().optional(),
  ...xe
}), y$ = Ct({
  id: Ft,
  label: ke.describe("Who does the work: a route, a worker, a job"),
  sublabel: Js.optional(),
  group: Ft.optional().describe('Id of the group whose frame holds this lane. The lanes of one group follow each other in "lanes"'),
  ...xe
}), w$ = Ct({
  id: Ft,
  label: ke.describe("Names the work. The duration is drawn after it by itself"),
  lane: Ft.describe("Id of the lane that holds this span"),
  start: zr("In the scene's unit, at least 0"),
  end: zr("In the scene's unit, greater than start"),
  hidden: Ke().optional(),
  ...xe
}), x$ = Ct({
  id: Ft,
  label: ke,
  time: zr("In the scene's unit, at least 0"),
  lane: Ft.optional().describe("Id of the lane the event is in. Without it the event belongs to the whole axis"),
  hidden: Ke().optional(),
  ...xe
}), k$ = Ct({
  start: kn().optional(),
  end: kn().optional(),
  time: kn().optional()
}).describe('For a span: "start", "end" or both. For an event: "time"'), $$ = {
  unit: Ae(b$).describe("Unit of every time in the scene"),
  clock: ee().meta({ pattern: kd.source }).optional().describe('"HH:MM", 24-hour: the time of day at time 0. Only with the unit "min" or "h"'),
  groups: Ot(v$).max(se.groups.hard).optional().describe('Frames around lanes, for example "Before" and "After"'),
  lanes: Ot(y$).min(1).max(se.lanes.hard).describe("Rows, top to bottom"),
  spans: Ot(w$).max(se.spans.hard).optional().describe("Stretches of work. Spans of one lane never overlap"),
  events: Ot(x$).max(se.events.hard).optional().describe("Moments")
}, M$ = {
  times: Zs(we, Ks([k$, Fh()])).meta({ maxProperties: se.timesPerStep.hard }).optional().describe("Move spans and events in time: id → new times, or null to return to the definition. A key left out keeps its value"),
  now: kn().meta({ minimum: 0 }).nullable().optional().describe("The time where the now line stands, or null for no now line")
}, S$ = Qs("timeline", $$, M$), _$ = ["time", "now", "now-off"], $d = "now", Md = "now-off", Rr = { forward: 1200, back: zt.main, fade: zt.main };
function Pr(e) {
  return `time:${e}`;
}
function O$(e, t) {
  return e !== null && e < t ? Rr.forward : Rr.back;
}
function Sd(e) {
  return {
    kinds: _$,
    initial: () => e.lasting(-1),
    lasting: (t, n, s, o) => e.lasting(o),
    moment: () => null,
    nameable: (t, n) => {
      if (!(n !== "show" && n !== "hide" || e.typeOf(t) !== "lane"))
        return { message: "Lanes cannot be hidden.", hint: `Hide the spans and events of ${T(t)}, or put the lane in a group and hide the group.` };
    },
    seeds: (t, n) => {
      const s = [];
      Object.keys(n.times ?? {}).filter((a) => e.isTimed(a)).forEach((a, l) => s.push({ id: Pr(a), kind: "time", targets: [a], stepOrder: l, sceneOrder: e.index.order(a), timing: { at: "t0", duration: zt.main } }));
      const i = t.prev.lasting.now, r = t.cur.lasting.now;
      if (r !== null && r !== i) {
        const a = i !== null ? e.arrivals(r, t.cur.lasting) : [];
        s.push({ id: $d, kind: "now", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: O$(i, r), arrives: a }], self: null } });
      }
      return r === null && i !== null && s.push({ id: Md, kind: "now-off", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: Rr.fade } }), s;
    }
  };
}
const E$ = 'The now line shows which spans are running. Use "busy", "ok", "error" or "off".', T$ = /^"([^"]+)" cannot be shown here: its lane "([^"]+)" is hidden at this step\.$/, Xs = `Times count from 0: "start", "end" and "time" are numbers of at least 0 in the scene's unit.`;
function _d(...e) {
  return e.filter((t) => t !== void 0 && t !== "").join(" ");
}
function hi(e) {
  return e.join(", ");
}
function Hi(e, t, n, s, o, i) {
  const r = o === "lane" ? t.lanes : t.groups;
  if (r.includes(s)) return;
  const a = Ds(o), l = t.get(s);
  if (r.length === 0) {
    e.error(n, `No ${o} with id ${T(s)}: the scene has no "${o}s".`, `Add a ${o} with the id ${T(s)} to "${o}s", or remove "${o}" from this ${i}.`);
    return;
  }
  if (l) {
    e.error(n, `${T(s)} is ${l.type === "event" ? "an" : "a"} ${l.type}, not a ${o}.`, `${a}s: ${hi(r)}.`);
    return;
  }
  e.error(n, `No ${o} with id ${T(s)}.`, _d(ae(s, r), `${a}s: ${hi(r)}.`));
}
function z$(e, t, n) {
  const s = t.lanes.flatMap((h, u) => h.group === n ? [u] : []), o = s[0], i = s[s.length - 1];
  if (o === void 0 || i === void 0 || i - o + 1 === s.length) return;
  const r = [];
  for (let h = o; h <= i; h++) {
    const u = t.lanes[h];
    if (!u) continue;
    const d = u.group === n, f = r[r.length - 1];
    f && f.inside === d ? f.ids.push(u.id) : r.push({ inside: d, ids: [u.id], start: h });
  }
  const a = r[0], l = r.find((h, u) => u > 0 && h.inside);
  if (!a || !l) return;
  const c = r.map((h) => kt(h.ids)).join(", then ");
  e.error(["lanes", l.start, "group"], `Lanes of group ${T(n)} are not listed together: ${c}.`, `Move ${T(l.ids[0] ?? "")} next to ${T(a.ids[a.ids.length - 1] ?? "")} in "lanes".`);
}
function R$(e, t, n) {
  for (const s of e.index.duplicates)
    n.error([...s.path, "id"], `The id ${T(s.id)} is already used at ${nn(s.first)}.`, "Ids are unique in the whole scene: groups, lanes, spans and events together. Rename one of the two.");
  Ce(n, ["lanes"], t.lanes.length, se.lanes, "lanes", "Merge lanes whose work the story does not tell apart, or split the picture into two scenes."), Ce(n, ["groups"], t.groups.length, se.groups, "groups", 'Use two groups, before and after, or move the same spans with "times" instead.'), Ce(n, ["spans"], t.spans.length, se.spans, "spans", "Merge short spans into one, or split the picture into two scenes."), Ce(n, ["events"], t.events.length, se.events, "events", "Keep the moments the story names."), t.groups.forEach((s, o) => me(n, ["groups", o], s)), t.lanes.forEach((s, o) => {
    me(n, ["lanes", o], s), s.group !== void 0 && Hi(n, e, ["lanes", o, "group"], s.group, "group", "lane");
    const i = t.spans.filter((r) => r.lane === s.id).length;
    i > se.spansPerLane.hard ? n.error(["lanes", o], `Lane ${T(s.id)} holds ${String(i)} spans; the limit is ${String(se.spansPerLane.hard)}.`, "Merge spans that follow each other into one, or move some into another lane.") : i > se.spansPerLane.recommended && n.warn(["lanes", o], `Lane ${T(s.id)} holds ${String(i)} spans; up to ${String(se.spansPerLane.recommended)} reads best.`, "Merge spans that follow each other into one, or move some into another lane.");
  }), t.spans.forEach((s, o) => {
    me(n, ["spans", o], s), Hi(n, e, ["spans", o, "lane"], s.lane, "lane", "span");
  }), t.events.forEach((s, o) => {
    me(n, ["events", o], s), s.lane !== void 0 && Hi(n, e, ["events", o, "lane"], s.lane, "lane", "event");
  });
  for (const s of e.groups) z$(n, t, s);
}
function P$(e, t) {
  const n = e.clock;
  if (n !== void 0) {
    if (!kd.test(n)) {
      t.error(["clock"], `"clock" must be a time of day written "HH:MM", from "00:00" to "23:59", not ${T(n)}.`, 'Write the time of day at time 0, for example "02:00", or leave "clock" out.');
      return;
    }
    e.unit !== "min" && e.unit !== "h" && t.error(["clock"], '"clock" needs the unit "min" or "h".', 'Write times in minutes or hours from the clock time, or leave "clock" out.');
  }
}
function So(e, t) {
  if (e.typeOf(t) === "event") {
    const s = e.scene.events.find((o) => o.id === t)?.time ?? 0;
    return `{ "time": ${Bt(s)} }`;
  }
  const n = e.scene.spans.find((s) => s.id === t);
  return `{ "start": ${Bt(n?.start ?? 0)}, "end": ${Bt(n?.end ?? 1)} }`;
}
function A$(e, t, n) {
  const s = [...e.spans, ...e.events];
  t.steps.forEach((o, i) => {
    const r = ["steps", i];
    typeof o.now == "number" && o.now < 0 && n.error([...r, "now"], '"now" must be a number of at least 0, or null.', `${Bt(o.now)} is before the start of the axis. ${Xs}`);
    const a = Object.entries(o.times ?? {});
    a.length > se.timesPerStep.hard ? n.error([...r, "times"], `"times" has ${String(a.length)} entries; the limit is ${String(se.timesPerStep.hard)}.`, "Move fewer spans and events in one step.") : a.length > se.timesPerStep.recommended && n.warn([...r, "times"], `"times" has ${String(a.length)} entries; up to ${String(se.timesPerStep.recommended)} reads best.`, "Move the spans of one change in one step and the rest in the next.");
    for (const [l, c] of a) {
      const h = [...r, "times", l], u = e.typeOf(l);
      if (u === void 0) {
        n.error(h, `No span or event with id ${T(l)}.`, _d(ae(l, s), s.length > 0 ? `Spans and events: ${hi(s)}.` : "The scene has no spans or events."));
        continue;
      }
      if (u === "lane" || u === "group") {
        const f = u === "lane" ? [...e.spansOf(l), ...e.eventsOf(l)] : e.lanesOf(l).flatMap((p) => [...e.spansOf(p), ...e.eventsOf(p)]);
        n.error(h, `"times" moves spans and events, and ${T(l)} is a ${u}.`, f.length > 0 ? `Name its spans and events one by one: ${hi(f)}.` : `The ${u} holds no spans or events to move.`);
        continue;
      }
      if (c === null) continue;
      const d = Object.keys(c);
      u === "event" && (c.start !== void 0 || c.end !== void 0) ? n.error(h, `"times.${l}" is an event; it takes "time" only.`, `Write ${So(e, l)}.`) : u === "span" && c.time !== void 0 ? n.error(h, `"times.${l}" is a span; it takes "start" and "end" only.`, `Write ${So(e, l)}, or leave out the one that stays.`) : d.length === 0 && n.error(h, `"times.${l}" is empty.`, u === "event" ? `Write ${So(e, l)}, or null to return the event to its definition.` : `Give the span a new "start", "end" or both, as in ${So(e, l)}, or write null to return it to its definition.`);
    }
  });
}
function I$(e, t) {
  return e.start < t.end && t.start < e.end;
}
function Ar(e) {
  return `${Bt(e.start)} to ${Bt(e.end)}`;
}
function C$(e, t) {
  const n = t.errors.length;
  return e.spans.forEach((s, o) => {
    s.start < 0 && t.error(["spans", o, "start"], `Span ${T(s.id)} starts at ${Bt(s.start)}, before 0.`, Xs), s.end <= s.start && t.error(["spans", o, "end"], s.end === s.start ? `Span ${T(s.id)} ends at ${Bt(s.end)}, where it starts.` : `Span ${T(s.id)} ends at ${Bt(s.end)}, before it starts at ${Bt(s.start)}.`, '"end" must be greater than "start". A moment with no length is an event.');
  }), e.events.forEach((s, o) => {
    s.time < 0 && t.error(["events", o, "time"], `Event ${T(s.id)} is at ${Bt(s.time)}, before 0.`, Xs);
  }), t.errors.length === n;
}
function j$(e, t, n) {
  const s = n.errors.length, o = e.lasting(t);
  for (const i of o.named) {
    const r = ["steps", t, "times", i], a = o.spans.get(i);
    if (a) {
      a.start < 0 && n.error(r, `"times" moves span ${T(i)} to start at ${Bt(a.start)}, before 0.`, Xs), a.end <= a.start && n.error(r, `"times" makes span ${T(i)} end at ${Bt(a.end)}, ${a.end === a.start ? "where it starts" : `before it starts at ${Bt(a.start)}`}.`, '"end" must be greater than "start". A key left out keeps its value from the step before.');
      continue;
    }
    const l = o.events.get(i);
    l !== void 0 && l < 0 && n.error(r, `"times" moves event ${T(i)} to ${Bt(l)}, before 0.`, Xs);
  }
  return n.errors.length === s;
}
function $c(e, t, n, s) {
  if (t < 0)
    return ["spans", Math.max(e.scene.spans.findIndex((r) => r.id === n), e.scene.spans.findIndex((r) => r.id === s))];
  const o = e.lasting(t).named;
  return ["steps", t, "times", o.includes(n) ? n : s];
}
function L$(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.lasting(-1).spans;
  for (let o = -1; o < e.scene.steps.length; o++) {
    const i = e.lasting(o);
    if (o >= 0 && i.named.length === 0 || o >= 0 && !j$(e, o, t)) continue;
    const r = o < 0 ? "" : ` at steps[${String(o)}]`;
    for (const a of e.lanes) {
      const l = e.get(a)?.label ?? a, c = e.spansOf(a);
      for (let h = 0; h < c.length; h++)
        for (let u = h + 1; u < c.length; u++) {
          const d = c[h], f = c[u];
          if (o >= 0 && !i.named.includes(d) && !i.named.includes(f)) continue;
          const p = i.spans.get(d), g = i.spans.get(f), m = s.get(d), b = s.get(f);
          if (!p || !g || !m || !b) continue;
          const x = `${d}\0${f}`;
          if (n.has(x)) continue;
          const [w, v] = m.start <= b.start ? [d, f] : [f, d], y = i.spans.get(w), M = i.spans.get(v);
          if (I$(p, g))
            n.add(x), t.error($c(e, o, f, d), `Spans ${T(w)} and ${T(v)} overlap in lane ${T(a)}${r}: ${Ar(y)} and ${Ar(M)}.`, `Put one of them in another lane, or change its times so that one ends before the other starts. Work that runs at the same time as other work in ${T(l)} goes into a lane of its own.`);
          else if (o >= 0 && y.start >= M.end) {
            n.add(x);
            const E = i.named.includes(w) ? w : v, _ = E === w ? v : w;
            t.error($c(e, o, E, _), `"times" moves span ${T(E)} past span ${T(_)} in lane ${T(a)}${r}.`, "Spans of one lane keep their order. Put one of them in another lane.");
          }
        }
    }
  }
}
function N$(e, t) {
  const n = e.axis.end / se.shortSpan, s = /* @__PURE__ */ new Set();
  for (let o = -1; o < e.scene.steps.length; o++) {
    const i = e.lasting(o);
    for (const [r, a] of i.spans) {
      if (s.has(r) || a.end - a.start >= n || o >= 0 && !i.named.includes(r)) continue;
      s.add(r);
      const l = e.scene.spans.findIndex((h) => h.id === r), c = o < 0 ? ["spans", l] : ["steps", o, "times", r];
      t.warn(c, `Span ${T(r)} is shorter than a hundredth of the axis${o < 0 ? "" : ` at steps[${String(o)}]`} and will be hard to see.`, "Draw a moment this short as an event, or use a smaller unit.");
    }
  }
}
function Z$(e, t) {
  e.scene.steps.forEach((n, s) => {
    const o = e.lasting(s - 1), i = e.lasting(s);
    for (const r of i.named) {
      const a = ["steps", s, "times", r], l = i.spans.get(r), c = o.spans.get(r);
      l && c && l.start === c.start && l.end === c.end && t.warn(a, `"times.${r}" changes nothing: span ${T(r)} already runs from ${Ar(l)} here.`, "Remove the entry, or give the span its new times.");
      const h = i.events.get(r);
      h !== void 0 && h === o.events.get(r) && t.warn(a, `"times.${r}" changes nothing: event ${T(r)} is already at ${Bt(h)} here.`, "Remove the entry, or give the event its new time.");
    }
  });
}
function D$(e, t) {
  const n = e.axis.end / se.shortSpan;
  e.scene.steps.forEach((s, o) => {
    const i = e.lasting(o - 1).now, r = e.lasting(o), a = r.now;
    if (i === null || a === null || i === a) return;
    const l = (c, h, u) => {
      const d = r.spans.get(u), f = r.events.get(u), p = d ? d.end : f;
      p === void 0 || p === a || Math.abs(p - a) > n || t.warn(c, `${T(h)} on ${T(u)} starts at once: its ${d ? "end" : "time"} is ${Bt(p)}, but the now line stops at ${Bt(a)}.`, "Write the same number in both to make the change wait for the line.");
    };
    for (const c of Object.keys(s.set ?? {})) l(["steps", o, "set", c], "set", c);
    for (const c of Object.keys(s.mark ?? {})) l(["steps", o, "mark", c], "mark", c);
    (s.pulse ?? []).forEach((c, h) => l(["steps", o, "pulse", h], "pulse", c));
  });
}
function F$(e, t, n) {
  if (!C$(t, n)) return;
  const s = n.errors.length;
  if (L$(e, n), e.max <= 0) {
    n.error([t.spans.length > 0 ? "spans" : t.events.length > 0 ? "events" : "lanes"], "Every time in the scene is 0.", "Give at least one span or event a time greater than 0.");
    return;
  }
  n.errors.length > s || (N$(e, n), Z$(e, n), D$(e, n));
}
function W$(e, t, n) {
  const s = n.sink, o = new xa(t), i = s.errors.length;
  R$(o, t, s), P$(t, s), A$(o, t, s), Ht(s, ["title"], t.title, J.sceneTitle, "The title"), Ht(s, ["summary"], t.summary, J.summary, "The summary"), eo(s, t.steps.length, n.inDeck), s.errors.length === i && F$(o, t, s);
  const a = new Je(o.index, t.steps, Sd(o)).refs(s), l = s.errors.length;
  t.steps.forEach((c, h) => a.checkCommon(h, c));
  for (const c of s.errors.slice(l)) {
    c.message === 'A span cannot have the status "active".' && (c.hint = E$);
    const h = T$.exec(c.message), u = h ? o.groupOf(h[2] ?? "") : null;
    if (!h || u === null) continue;
    const [, d = "", f = ""] = h;
    c.message = `${T(d)} cannot be shown here: its lane ${T(f)} is in the group ${T(u)}, which is hidden at this step.`, c.hint = `Show ${T(u)} in the same step or earlier, or show ${T(d)} at a later step. Lanes cannot be shown or hidden themselves.`;
  }
}
function G$(e, t) {
  return e.start === t.start && e.end === t.end;
}
function Ir(e, t, n, s) {
  return n >= 1 ? [{ value: t, opacity: 1 }] : n <= 0 ? [{ value: e, opacity: 1 }] : [
    { value: e, opacity: 1 - n },
    { value: t, opacity: n }
  ];
}
function H$(e, t, n, s, o) {
  const i = G$(t, n), r = Ir(_n(t.start, t.end, e.unit), _n(n.start, n.end, e.unit), s).map(({ value: c, opacity: h }) => ({ text: c, opacity: h })), a = r.length === 2 && r[0]?.text === r[1]?.text ? [{ text: r[1]?.text ?? "", opacity: 1 }] : r;
  if (i || s >= 1) return { copies: [{ ...n, opacity: 1 }], durations: a };
  if (o === "reduced") return { copies: Ir(t, n, s).map(({ value: c, opacity: h }) => ({ ...c, opacity: h })), durations: a };
  const l = be(s);
  return { copies: [{ start: At(t.start, n.start, l), end: At(t.end, n.end, l), opacity: 1 }], durations: a };
}
function B$(e, t, n, s) {
  return e === t || n >= 1 ? { copies: [{ time: t, opacity: 1 }] } : s === "reduced" ? { copies: Ir(e, t, n).map(({ value: o, opacity: i }) => ({ time: o, opacity: i })) } : { copies: [{ time: At(e, t, be(n)), opacity: 1 }] };
}
function U$(e, t, n, s, o, i) {
  const r = (c) => Tr(c, e.unit, e.clock, null);
  if (n === null) {
    if (t === null) return [];
    const c = Qt(s.byId.get(Md), o);
    return c >= 1 ? [] : [{ time: t, opacity: 1 - c, tab: r(t) }];
  }
  if (t === n) return [{ time: n, opacity: 1, tab: r(n) }];
  const a = Qt(s.byId.get($d), o);
  if (t === null) return a <= 0 ? [] : [{ time: n, opacity: a, tab: r(n) }];
  if (a >= 1) return [{ time: n, opacity: 1, tab: r(n) }];
  if (a <= 0) return [{ time: t, opacity: 1, tab: r(t) }];
  if (i === "reduced")
    return [
      { time: t, opacity: 1 - a, tab: r(t) },
      { time: n, opacity: a, tab: r(n) }
    ];
  const l = At(t, n, be(a));
  return [{ time: l, opacity: 1, tab: Tr(l, e.unit, e.clock, [t, n]) }];
}
function V$(e, t, n, s) {
  if (s !== "full") return !1;
  const o = t.state(n);
  return o.pulse.length > 0 ? !0 : e.spans.some((i) => o.drawn.has(i) && o.objects.get(i)?.status === "busy");
}
function Y$(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = e.lasting(n - 1), l = e.lasting(n), c = /* @__PURE__ */ new Map();
  for (const [u, d] of l.spans) {
    const f = a.spans.get(u) ?? d;
    c.set(u, H$(e, f, d, Qt(o.byId.get(Pr(u)), r), i));
  }
  const h = /* @__PURE__ */ new Map();
  for (const [u, d] of l.events) {
    const f = a.events.get(u) ?? d;
    h.set(u, B$(f, d, Qt(o.byId.get(Pr(u)), r), i));
  }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: V$(e, t, n, i),
    step: n,
    t: r,
    motion: i,
    objects: t.objectFrames(n, r, o, i, () => 1),
    spans: c,
    events: h,
    now: U$(e, a.now, l.now, o, r, i),
    busyPhase: wi(r, i)
  };
}
function Mc(e, t, n, s, o, i) {
  const r = e.lasting(n), a = t.settled(n, s, o, i), l = /* @__PURE__ */ new Map();
  for (const [u, d] of r.spans) l.set(u, { copies: [{ ...d, opacity: 1 }], durations: [{ text: _n(d.start, d.end, e.unit), opacity: 1 }] });
  const c = /* @__PURE__ */ new Map();
  for (const [u, d] of r.events) c.set(u, { copies: [{ time: d, opacity: 1 }] });
  const h = r.now === null ? [] : [{ time: r.now, opacity: 1, tab: Tr(r.now, e.unit, e.clock, null) }];
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, spans: l, events: c, now: h, busyPhase: 0 };
}
const Me = 13, Q = {
  lane: C.label,
  sub: C.sublabel,
  span: { size: 13, weight: 500, family: "sans", line: 17 },
  duration: { size: 12, weight: 400, family: "mono", line: 15 },
  tick: { size: 12, weight: 400, family: "mono", line: 15 },
  tab: { size: 12, weight: 600, family: "mono", line: 15 },
  group: C.groupLabel
}, B = {
  pad: Et.pad * Me,
  gap: Et.pad * Me,
  line: Et.line * Me,
  band: Et.bar * Me,
  lanePad: Et.pad / 2 * Me,
  header: Et.header * Me,
  tab: Et.tab * Me,
  tickRow: Et.line * Me,
  axis: Et.axis * Me,
  bar: 14,
  barMin: 4,
  diamond: 14,
  textGap: 8,
  sep: 8,
  glyph: 13.5,
  glyphGap: 4,
  badgeGap: 6,
  markX: 0.5 * Me,
  labelX: 1.4 * Me,
  labelEnd: 1 * Me,
  frameInset: 0.5 * Et.pad * Me,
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
}, fs = { pad: 0.6 * 13, frameInset: 0.3 * 13, markX: 7.5, x0: 22, textReach: 4 }, Sc = 16 / 9, _c = 1.25, X$ = 4;
function Cr(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Sc) / Math.log(_c));
  return Sc * _c ** Math.max(-8, Math.min(8, t));
}
function De(e, t) {
  return e.x0 + t / e.end * e.length;
}
function Od(e, t) {
  const n = e.label === null ? 0 : t.width(e.label, Q.span), s = t.width(e.duration, Q.duration), o = e.badge === null ? 0 : B.badgeGap + le(e.badge, t);
  return (e.marked ? B.glyph + B.glyphGap : 0) + n + B.sep + s + o;
}
function Ed(e, t, n) {
  const s = De(e, t);
  return { left: s, right: Math.max(De(e, n), s + B.barMin) };
}
function qs(e, t, n, s) {
  return Math.max(n, Math.min(s - t, e - t / 2));
}
function Zn(e, t, n) {
  return Math.max(0, ...e.map((s) => n.width(s, t)));
}
function q$(e, t) {
  const n = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map();
  for (const o of e.spans) {
    const i = e.spanTimes(o).map((c) => _n(c.start, c.end, e.unit)), r = e.variants(o, "badge"), a = e.variants(o, "label"), l = (e.marked(o) ? B.glyph + B.glyphGap : 0) + Zn(a, Q.span, t) + B.sep + Zn(i, Q.duration, t) + (r.length > 0 ? B.badgeGap + Math.max(...r.map((c) => le(c, t))) : 0);
    n.set(o, l);
  }
  for (const o of e.events) s.set(o, Zn(e.variants(o, "label"), Q.span, t));
  return { span: n, event: s };
}
function K$(e, t) {
  let n = 0;
  for (const s of e.lanes) {
    const o = Zn(e.variants(s, "label"), Q.lane, t), i = e.variants(s, "badge"), r = i.length > 0 ? B.badgeGap + Math.max(...i.map((a) => le(a, t))) : 0;
    n = Math.max(n, o + r, Zn(e.variants(s, "sublabel"), Q.sub, t));
  }
  return B.labelX + n + B.labelEnd;
}
function Td(e, t) {
  return e ? t ? { height: Math.max(B.tab, B.tabHeight + B.tabClear), lift: B.tabClear } : { height: B.tab, lift: B.tabLift } : { height: 0, lift: 0 };
}
function J$(e, t, n, s) {
  const o = e.model, i = [];
  if (o.typeOf(n) === "span")
    for (const l of o.spanTimes(n)) {
      const c = Ed(t, l.start, l.end);
      i.push((c.left + c.right) / 2);
    }
  else
    for (const l of o.eventTimes(n)) i.push(De(t, l));
  let r = 1 / 0, a = -1 / 0;
  for (const l of i) {
    const c = qs(l, s, t.textLeft, t.textRight);
    r = Math.min(r, c), a = Math.max(a, c + s);
  }
  return i.length > 0 ? { left: r, right: a } : { left: 0, right: 0 };
}
function Q$(e, t) {
  return [...t === null ? [] : e.model.spansOf(t), ...e.model.eventsOf(t)];
}
function ui(e, t, n) {
  const s = Q$(e, n), o = s.map((i) => J$(e, t, i, (e.model.typeOf(i) === "span" ? e.texts.span.get(i) : e.texts.event.get(i)) ?? 0));
  return { ids: s, extents: o, lines: md(o, B.textGap) };
}
function zd(e) {
  return e.portrait ? fs.x0 : B.pad + e.labelWidth + B.gap;
}
function Rd(e) {
  return e < B.axis - 0.5;
}
function Pd(e, t) {
  const n = e.portrait ? fs.pad : B.pad;
  return Math.max(n, (Rd(t) ? e.lastHalf : e.tickOverhang) + B.overhang);
}
function No(e, t) {
  const n = zd(e);
  return Math.max(n + t + Pd(e, t), e.portrait ? n + e.labelLine + fs.pad : 0);
}
function Ad(e, t) {
  const n = zd(e), s = e.portrait ? n - fs.textReach : n - B.gap / 2;
  return { x0: n, length: t, end: e.end, textLeft: s, textRight: n + t + Pd(e, t) - B.overhang };
}
function Id(e, t) {
  return B.lanePad * 2 + B.line * (t + (e.portrait ? 1 : 0)) + B.band;
}
function Bi(e, t) {
  const n = Ad(e, t);
  let s = 2 * B.pad + B.tickRow + Td(e.hasNow, e.model.eventsOf(null).length > 0).height + B.line * Hs(ui(e, n, null).lines) + e.under;
  for (const o of e.model.lanes) s += Id(e, Hs(ui(e, n, o).lines));
  return s + B.header * e.model.groups.length;
}
function tM(e, t) {
  const n = ms(e.model.scene.steps.flatMap((l) => l.title !== void 0 ? [l.title] : []), ht.height * t, e.measure), s = (ht.height * t - 2 * ht.pad) / Math.max(1, ht.height - 2 * ht.pad - n), o = (l) => No(e, l) / Bi(e, l), i = o(B.axis);
  if (i > s) {
    const l = ht.height * t - 2 * ht.pad, c = (m) => Math.min(l / No(e, m), l / s / Bi(e, m), ht.maxScale);
    let h = Math.min(B.axis, e.minLength), u = B.axis;
    if (o(h) < s)
      for (let m = 0; m < 24; m++) {
        const b = (h + u) / 2;
        o(b) < s ? h = b : u = b;
      }
    const d = o(h) >= s || Math.abs(o(h) - s) <= Math.abs(o(u) - s) ? h : u, f = c(d);
    if (f < ht.maxScale) return d;
    let p = d, g = B.axis;
    for (let m = 0; m < 24; m++) {
      const b = (p + g) / 2;
      c(b) >= f * 0.999 ? p = b : g = b;
    }
    return p;
  }
  let r = B.axis;
  const a = No(e, B.axis) - B.axis;
  if (i >= s) return r;
  for (let l = 0; l < 4; l++) r = Math.min(B.axis * X$, Math.max(B.axis, s * Bi(e, r) - a));
  return r;
}
function* eM(e) {
  for (const t of e.lanes) {
    for (const n of e.variants(t, "label")) yield [n, Q.lane];
    for (const n of e.variants(t, "sublabel")) yield [n, Q.sub];
  }
  for (const t of [...e.spans, ...e.events]) for (const n of e.variants(t, "label")) yield [n, Q.span];
  for (const t of e.spans) for (const n of e.spanTimes(t)) yield [_n(n.start, n.end, e.unit), Q.duration];
  for (const t of e.axis.labels) yield [t, Q.tick];
  for (const t of e.groups) for (const n of e.variants(t, "label")) yield [n, Q.group];
}
function nM(e, t) {
  let n = 0;
  for (const s of e.lanes) {
    const o = e.variants(s, "badge"), i = o.length > 0 ? B.badgeGap + Math.max(...o.map((a) => le(a, t))) : 0, r = Zn(e.variants(s, "sublabel"), Q.sub, t);
    n = Math.max(n, Zn(e.variants(s, "label"), Q.lane, t) + i + (r > 0 ? B.subGap + r : 0));
  }
  return n;
}
function jr(e, t, n) {
  return n && e.clock === null ? t.split(" ")[0] ?? "" : t;
}
function sM(e, t, n) {
  const s = e.axis, o = s.labels, i = o[o.length - 1] ?? "", r = jr(e, i, !0), a = o.map((c, h) => t.width(jr(e, c, h === o.length - 1), Q.tick)), l = Math.max(1, o.length - 1);
  return {
    model: e,
    measure: t,
    texts: q$(e, t),
    portrait: n,
    labelWidth: n ? 0 : K$(e, t),
    labelLine: n ? nM(e, t) : 0,
    lastHalf: t.width(r, Q.tick) / 2,
    tickOverhang: t.width(i, Q.tick) - t.width(r, Q.tick) / 2,
    minLength: Math.max(B.minAxis, l * (Math.max(0, ...a) + Me)),
    hasNow: e.everNow(),
    under: e.eventsOf(null).length > 0 ? B.under : 0,
    end: s.end
  };
}
function oM(e, t) {
  const n = e.model.axis, s = Rd(t.length);
  return n.ticks.map((o, i) => {
    const r = De(t, o), a = n.labels[i] ?? "";
    if (!(i === n.ticks.length - 1) || e.model.clock !== null) return { value: o, x: r, label: a, labelX: r, anchor: "middle" };
    const c = e.measure.width(jr(e.model, a, !0), Q.tick) / 2;
    return s ? { value: o, x: r, label: a, labelX: r + c, anchor: "end" } : { value: o, x: r, label: a, labelX: r - c, anchor: "start" };
  });
}
function iM(e, t, n, s = n < 1) {
  gs(t, eM(e));
  const o = sM(e, t, s), i = o.hasNow, r = tM(o, Cr(n)), a = Ad(o, r), l = No(o, r), c = s ? fs.frameInset : B.frameInset, h = l - c, u = /* @__PURE__ */ new Map(), d = ui(o, a, null), f = Hs(d.lines), p = B.pad + B.tickRow / 2, g = B.pad + B.tickRow + B.line * f, m = Td(i, d.ids.length > 0), b = g + m.height;
  d.ids.forEach((O, P) => {
    const I = d.lines[P] ?? 0;
    u.set(O, { id: O, lane: null, line: I, y: g - (I + 0.5) * B.line, width: o.texts.event.get(O) ?? 0, extent: d.extents[P] ?? { left: 0, right: 0 } });
  });
  const x = /* @__PURE__ */ new Map(), w = /* @__PURE__ */ new Map(), v = [], y = (O, P, I) => {
    if (P <= O) return;
    const D = v[v.length - 1];
    D && D.group === null && I === null && Math.abs(D.bottom - O) < 0.01 ? D.bottom = P : v.push({ top: O, bottom: P, group: I });
  };
  y(b, b + o.under, null);
  let M = b + o.under, E = null;
  const _ = (O) => {
    if (!E) return;
    const P = E.top + B.frameGap;
    w.set(E.id, { id: E.id, rect: { x: c, y: P, width: h - c, height: O - B.frameGap - P }, titleY: P + (B.header - B.frameGap) / 2 }), y(E.top, O, E.id), E = null;
  };
  for (const O of e.lanes) {
    const P = e.groupOf(O);
    E && E.id !== P && _(M), P !== null && !E && !w.has(P) && (E = { id: P, top: M }, M += B.header);
    const I = ui(o, a, O), D = Hs(I.lines), L = Id(o, D), nt = M + L - B.lanePad - B.band, it = nt + B.band / 2;
    I.ids.forEach((ut, Y) => {
      const K = I.lines[Y] ?? 0, _t = (e.typeOf(ut) === "span" ? o.texts.span.get(ut) : o.texts.event.get(ut)) ?? 0;
      u.set(ut, { id: ut, lane: O, line: K, y: nt - (K + 0.5) * B.line, width: _t, extent: I.extents[Y] ?? { left: 0, right: 0 } });
    });
    let at, rt;
    if (s)
      at = M + B.lanePad + B.line / 2, rt = at;
    else {
      const ut = e.variants(O, "sublabel").length > 0, Y = Q.lane.line + (ut ? Q.sub.line : 0), K = Math.max(M + 3, Math.min(M + L - 3 - Y, it - Q.lane.line / 2));
      at = K + Q.lane.line / 2, rt = K + Q.lane.line + Q.sub.line / 2;
    }
    const ot = P !== null ? 1 : 0;
    x.set(O, { id: O, group: P, top: M, height: L, lines: D, barY: it, bandTop: nt, labelY: at, subY: rt, row: { x: c + ot, y: M, width: h - c - 2 * ot, height: L } }), P === null && y(M, M + L, null), M += L;
  }
  _(M);
  for (const O of e.groups)
    w.has(O) || (w.set(O, { id: O, rect: { x: c, y: M + B.frameGap, width: h - c, height: B.header - 2 * B.frameGap }, titleY: M + B.header / 2 }), y(M, M + B.header, O), M += B.header);
  const R = Math.max(b, M);
  return {
    bounds: { x: 0, y: 0, width: l, height: R + B.pad },
    portrait: s,
    ...a,
    axisY: b,
    tickY: p,
    tabY: g,
    tabBottom: b - m.lift,
    hasNow: i,
    markX: s ? c + fs.markX : B.pad + B.markX,
    labelX: s ? a.x0 : B.pad + B.labelX,
    labelWidth: o.labelWidth,
    frameLeft: c,
    frameRight: h,
    bottom: R,
    groups: w,
    lanes: x,
    texts: u,
    ticks: oM(o, a),
    blocks: v
  };
}
function $i(e, t) {
  const n = e.scene, s = e.typeOf(t), o = s === "group" ? n.groups.find((r) => r.id === t) : s === "lane" ? n.lanes.find((r) => r.id === t) : s === "span" ? n.spans.find((r) => r.id === t) : n.events.find((r) => r.id === t), i = {};
  return o?.note !== void 0 && (i.note = o.note), o?.ref !== void 0 && (i.ref = o.ref), o?.data !== void 0 && (i.data = o.data), i;
}
function Oc(e, t) {
  return e.clock !== null ? Bn(e.clock, t, e.unit) : Bt(t);
}
function Ec(e, t) {
  const n = e.clock !== null ? "" : ` ${e.unit}`;
  return `from ${Oc(e, t.start)} to ${Oc(e, t.end)}${n}`;
}
function Cd(e, t) {
  return e.clock !== null ? Bn(e.clock, t, e.unit) : `${Bt(t)} ${e.unit}`;
}
function rM(e, t) {
  return e.clock !== null ? Bn(e.clock, t, e.unit) : `${Bt(t)} ${e.unit}`;
}
function aM(e, t) {
  return e.start < t.end && t.start < e.end;
}
function lM(e, t, n, s) {
  const o = s.lasting, i = o.spans.get(t);
  if (!i) return;
  const r = e.laneOf(t), a = [];
  r !== null && n.drawn.has(r) && a.push({ role: "inside", id: r, label: n.label(r) });
  const l = (r === null ? [] : e.spansOf(r)).filter((g) => g !== t && n.drawn.has(g));
  let c = null, h = null;
  for (const g of l) {
    const m = o.spans.get(g);
    m && (m.end <= i.start && (c === null || m.end > c.end) && (c = { id: g, end: m.end }), m.start >= i.end && (h === null || m.start < h.start) && (h = { id: g, start: m.start }));
  }
  c && a.push({ role: "after", id: c.id, label: n.label(c.id) }), h && a.push({ role: "before", id: h.id, label: n.label(h.id) });
  for (const g of e.spans) {
    const m = e.laneOf(g), b = o.spans.get(g);
    g === t || m === r || m === null || !b || !n.drawn.has(g) || !aM(i, b) || a.push({ role: "overlaps", id: g, label: n.label(g), viaLabel: n.label(m) });
  }
  const u = n.step >= 0 && o.named.includes(t) ? e.lasting(n.step - 1).spans.get(t) : void 0, d = { lane: r, start: i.start, end: i.end, duration: Xk(i.start, i.end) };
  u && (d.previous = { start: u.start, end: u.end }), d.unit = e.unit, e.clock !== null && (d.clock = { start: Bn(e.clock, i.start, e.unit), end: Bn(e.clock, i.end, e.unit) });
  const f = a$(i, o.now);
  d.progress = f;
  const p = [`${Ec(e, i).replace(/^f/, "F")}, ${_n(i.start, i.end, e.unit)} long.`];
  if (u && p.push(`Before this step: ${Ec(e, u)}.`), o.now !== null) {
    const g = f === "done" ? "Done" : f === "running" ? "Running" : "Not started";
    p.push(`${g} at the now line (${Cd(e, o.now)}).`);
  }
  return { type: "span", noun: "Span", ...$i(e, t), extra: d, relations: a, first: p };
}
function cM(e, t, n, s) {
  const o = s.lasting, i = o.events.get(t);
  if (i === void 0) return;
  const r = e.laneOf(t), a = [];
  r !== null && n.drawn.has(r) && a.push({ role: "inside", id: r, label: n.label(r) });
  for (const d of r === null ? e.spans : e.spansOf(r)) {
    const f = o.spans.get(d), p = e.laneOf(d);
    !f || !n.drawn.has(d) || p === null || f.start > i || i > f.end || a.push({ role: "during", id: d, label: n.label(d), viaLabel: n.label(p) });
  }
  const l = n.step >= 0 && o.named.includes(t) ? e.lasting(n.step - 1).events.get(t) : void 0, c = { lane: r, time: i };
  l !== void 0 && (c.previous = { time: l }), c.unit = e.unit, e.clock !== null && (c.clock = { time: Bn(e.clock, i, e.unit) });
  const h = l$(i, o.now);
  c.progress = h;
  const u = [`At ${rM(e, i)}.`];
  return o.now !== null && u.push(`${h === "done" ? "Happened by" : "Not yet at"} the now line (${Cd(e, o.now)}).`), { type: "event", noun: "Event", ...$i(e, t), extra: c, relations: a, first: u };
}
function hM(e, t, n) {
  const s = [], o = e.groupOf(t);
  o !== null && n.drawn.has(o) && s.push({ role: "inside", id: o, label: n.label(o) });
  for (const i of [...e.spansOf(t), ...e.eventsOf(t)]) n.drawn.has(i) && s.push({ role: "contains", id: i, label: n.label(i) });
  return { type: "lane", noun: "Lane", ...$i(e, t), relations: s };
}
function uM(e, t, n) {
  const s = e.lanesOf(t).filter((o) => n.drawn.has(o)).map((o) => ({ role: "contains", id: o, label: n.label(o) }));
  return { type: "group", noun: "Group", ...$i(e, t), relations: s };
}
function dM(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => [...t.groups, ...t.lanes, ...t.spans, ...t.events].filter((s) => n.has(s)),
    label: (n, s) => s.objects.get(n)?.label ?? n,
    facts: (n, s) => {
      const o = s.state;
      switch (t.typeOf(n)) {
        case "group":
          return uM(t, n, s);
        case "lane":
          return hM(t, n, s);
        case "span":
          return lM(t, n, s, o);
        case "event":
          return cM(t, n, s, o);
        default:
          return;
      }
    }
  };
}
function fM(e, t) {
  const n = e.engine, s = n.model, o = n.state(Math.max(-1, Math.min(n.stepCount - 1, t.step))), i = [];
  for (const r of s.groups) {
    const a = e.layout.groups.get(r);
    a && o.drawn.has(r) && i.push({ id: r, form: "body", rect: a.rect, radius: B.frameRadius });
  }
  for (const r of s.lanes) {
    const a = e.layout.lanes.get(r);
    a && o.drawn.has(r) && i.push({ id: r, form: "inset", rect: a.row });
  }
  for (const r of s.spans) {
    if (!o.drawn.has(r)) continue;
    const a = e.shapeOfSpan(r, t);
    a && i.push(a);
  }
  for (const r of s.events) {
    if (!o.drawn.has(r)) continue;
    const a = e.shapeOfEvent(r, t);
    a && i.push(a);
  }
  return i;
}
const Tc = 0.75, Ui = 0.9, pM = 8, Xn = 3, gM = 12;
function ka(e) {
  return e > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(e * 100)}%, var(--rv-text))` : null;
}
function jd(e, t) {
  return t ? `${e} rv-m-${t}` : e;
}
function Ld(e, t) {
  return new Oe(e, t, hn, (n, s) => s === "idle" ? null : oo(n, s));
}
function Mi(e, t) {
  return new Oe(e, t, qe, (n, s) => ({ element: an(n, s), dots: [] }));
}
function Vi(e, t, n) {
  return `M${$(e)} ${$(t - n)}L${$(e + n)} ${$(t)}L${$(e)} ${$(t + n)}L${$(e - n)} ${$(t)}Z`;
}
function Lr(e) {
  return e.p >= 0.5 ? e.to : e.from;
}
class $a {
  root;
  lines;
  constructor(t, n, s, o) {
    this.root = S(t, "g", {}, n), this.lines = o.map((i) => ({ el: S(t, "line", { class: s, y1: i.top, y2: i.bottom }, this.root), block: i }));
  }
  draw(t, n) {
    for (const { el: s, block: o } of this.lines)
      A(s, "x1", t), A(s, "x2", t), Z(s, n(o));
  }
}
function Ma(e, t, n, s) {
  Pt(t.mark).forEach(([o, i], r) => {
    const a = e[r];
    a && (a.mark !== o && (a.mark = o, A(a.el, "class", jd(s, o))), A(a.el, "d", n), Z(a.el, i));
  });
}
class mM {
  constructor(t, n, s, o, i, r) {
    this.id = o, this.box = i;
    const a = i.rect, l = Lt(a.x, a.y, a.width, a.height, B.frameRadius);
    this.back = S(t, "g", { class: "rv-tl-group", "data-id": o }, n), this.fill = S(t, "path", { class: "rv-group-frame rv-group-fill", d: l }, this.back), this.front = S(t, "g", { class: "rv-tl-group-front" }, s), this.rings = new Ie(t, S(t, "g", {}, this.front)), this.outlines = [0, 1].map(() => ({ el: S(t, "path", { class: "rv-group-frame rv-group-outline", d: l }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new Vt(t, this.front, "rv-group-label rv-tl-title", Q.group, r.measure)), this.mark = Mi(t, this.front), this.badge = new un(t, this.front, r);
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
    return { x: this.box.rect.x + B.titleX, y: this.box.titleY - Q.group.line / 2, width: Math.max(1, t), height: Q.group.line };
  }
  covers() {
    return this.shown <= 0 ? [] : [this.mark.cover(Ut.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t) {
    const n = t ? t.visible * de(t) : 0;
    if (this.shown = n, Z(this.back, t ? t.visible : 0), Z(this.front, n), !t || n <= 0) return;
    const s = this.box.rect;
    Z(this.fill, de(t)), Ma(this.outlines, t, Lt(s.x, s.y, s.width, s.height, B.frameRadius), "rv-group-frame rv-group-outline");
    const o = jt(t.mark, "removed");
    Pt(t.label).forEach(([i, r], a) => {
      const l = this.labels[a];
      l && (l.set(i, { x: s.x + B.titleX, y: this.box.titleY - Q.group.line / 2, anchor: "start", width: 1e5, line: Q.group.line }), l.opacity(r), l.strike(o), a === 1 && (this.titleWidth = Math.max(0, ...l.lineWidths())));
    }), this.mark.draw(t.mark, { x: s.x + B.titleX + this.titleWidth + B.glyphGap + B.glyph / 2, y: this.box.titleY, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: s.x + s.width - 18, y: this.box.titleY, scale: 1, align: "end" }), this.rings.draw(t.pulses, (i) => ({ d: Lt(s.x - i, s.y - i, s.width + 2 * i, s.height + 2 * i, B.frameRadius + i) }));
  }
}
class bM {
  constructor(t, n, s, o, i, r, a) {
    this.id = s, this.box = o, this.layout = i;
    const l = o.row;
    this.rule = r ? S(t, "line", { class: "rv-tl-rule", x1: l.x, x2: l.x + l.width, y1: o.top, y2: o.top }, n) : null, this.root = S(t, "g", { class: "rv-tl-lane", "data-id": s }, n), this.rings = new Ie(t, S(t, "g", {}, this.root));
    const c = i.markX;
    this.bars = [0, 1].map(() => ({ el: S(t, "line", { class: "rv-tl-markbar", x1: c, x2: c, y1: o.top + 3, y2: o.top + o.height - 3 }, this.root), mark: void 0 })), this.labels = [0, 1].map(() => new Vt(t, this.root, "rv-tl-lane-label", Q.lane, a.measure)), this.subs = [0, 1].map(() => new Vt(t, this.root, "rv-tl-lane-sub", Q.sub, a.measure)), this.mark = Mi(t, this.root), this.badge = new un(t, this.root, a), this.measure = a.measure;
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
    const t = this.layout.labelX, n = this.box.labelY - Q.lane.line / 2;
    return this.layout.portrait ? { x: t, y: n, width: Math.max(1, this.lineWidth), height: Q.lane.line } : { x: t, y: n, width: Math.max(1, this.labelWidth), height: this.box.subY + Q.sub.line / 2 - n };
  }
  covers() {
    return this.shown <= 0 ? [] : [this.mark.cover(Ut.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t) {
    const n = t ? t.visible * de(t) : 0;
    if (this.shown = n, Z(this.root, n), this.rule && Z(this.rule, t ? t.visible : 0), !t || n <= 0) return;
    const s = this.layout.labelX;
    Pt(t.mark).forEach(([h, u], d) => {
      const f = this.bars[d];
      f && (f.mark !== h && (f.mark = h, A(f.el, "class", jd("rv-tl-markbar", h))), Z(f.el, h === null ? 0 : u));
    });
    const o = jt(t.mark, "removed");
    Pt(t.label).forEach(([h, u], d) => {
      const f = this.labels[d];
      f && (f.set(h, { x: s, y: this.box.labelY - Q.lane.line / 2, anchor: "start", width: 1e5, line: Q.lane.line }), f.opacity(u), f.strike(o), f.fill(ka(o)), d === 1 && (this.labelWidth = Math.max(0, ...f.lineWidths())));
    });
    const i = Lr(t.badge), r = i === null ? 0 : B.badgeGap + le(i, this.measure), a = this.layout.portrait ? s + this.labelWidth + r + B.subGap : s;
    let l = 0;
    Pt(t.sublabel).forEach(([h, u], d) => {
      const f = this.subs[d];
      f && (f.set(h, { x: a, y: this.box.subY - Q.sub.line / 2, anchor: "start", width: 1e5, line: Q.sub.line }), f.opacity(u), d === 1 && (l = Math.max(0, ...f.lineWidths())));
    }), this.lineWidth = this.labelWidth + r + (l > 0 ? B.subGap + l : 0), this.mark.draw(t.mark, { x: this.layout.markX, y: this.box.labelY, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: s + this.labelWidth + B.badgeGap + Ye.overhang, y: this.box.labelY, scale: 1, align: "start" });
    const c = this.box.row;
    this.rings.draw(t.pulses, (h) => ({ d: Lt(c.x - h, c.y - h, c.width + 2 * h, c.height + 2 * h, 4 + h) }));
  }
}
class vM {
  root;
  clip;
  fill;
  pending;
  hatch;
  outlines;
  rings;
  constructor(t, n, s, o, i) {
    this.root = S(t, "g", { class: "rv-tl-bar" }, n);
    const r = S(t, "clipPath", { id: o }, s);
    this.clip = S(t, "path", {}, r), this.rings = new Ie(t, S(t, "g", {}, this.root)), this.fill = S(t, "path", { class: "rv-tl-light" }, this.root), this.pending = [0, 1].map(() => S(t, "rect", { class: "rv-tl-faint", "clip-path": `url(#${o})` }, this.root)), this.hatch = S(t, "path", { class: "rv-hatch-fill", fill: i }, this.root), this.outlines = [0, 1].map(() => ({ el: S(t, "path", { class: "rv-tl-outline" }, this.root), mark: void 0 }));
  }
  draw(t, n, s, o, i) {
    if (Z(this.root, i), i <= 0) return;
    const r = Lt(n.x, n.y, n.width, n.height, n.height / 2), a = jt(t.status, "off");
    A(this.clip, "d", r), A(this.fill, "d", r), Z(this.fill, 1 - a), this.pending.forEach((l, c) => {
      const h = o[c], u = n.x + n.width;
      if (!h || s.end <= h.time || a >= 1) {
        Z(l, 0);
        return;
      }
      const d = h.time <= s.start ? 0 : (h.time - s.start) / Math.max(1e-12, s.end - s.start), f = n.x + d * n.width;
      A(l, "x", f), A(l, "y", n.y - 1), A(l, "width", u - f + 1), A(l, "height", n.height + 2), Z(l, h.opacity * (1 - a));
    }), A(this.hatch, "d", r), Z(this.hatch, jt(t.status, "error")), Ma(this.outlines, t, r, "rv-tl-outline"), this.rings.draw(t.pulses, (l) => ({ d: Lt(n.x - l, n.y - l, n.width + 2 * l, n.height + 2 * l, n.height / 2 + l) }));
  }
}
class yM {
  constructor(t, n, s) {
    this.doc = t, this.env = s, this.root = S(t, "g", {}, n), this.labels = [0, 1].map(() => new Vt(t, this.root, "rv-tl-span-label rv-tl-halo", Q.span, s.measure)), this.mark = Mi(t, this.root), this.badge = new un(t, this.root, s), this.status = Ld(t, this.root);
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
    return [this.status.cover((t) => t === "idle" ? null : Ut.status(t)), this.mark.cover(Ut.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t, n, s, o, i, r, a) {
    Z(this.root, a);
    const l = this.env.measure, c = Lr(t.label), h = s.reduce((w, v) => v.opacity > w.opacity ? v : w, s[0] ?? { text: "", opacity: 0 }).text, u = Lr(t.badge), d = t.mark.to !== null || t.mark.from !== null && t.mark.p < 1, f = Od({ label: c, duration: h, badge: u, marked: d }, l), p = qs(n.x + n.width / 2, f, i.textLeft, i.textRight), g = o.y;
    let m = p;
    d ? (this.mark.draw(t.mark, { x: m + B.glyph / 2, y: g, scale: Ui }, 0), m += B.glyph + B.glyphGap) : this.mark.draw({ from: null, to: null, p: 1 }, { x: m, y: g, scale: Ui }, 0);
    const b = jt(t.status, "off"), x = jt(t.mark, "removed");
    for (Pt(t.label).forEach(([w, v], y) => {
      const M = this.labels[y];
      M && (M.set(w, { x: m, y: g - Q.span.line / 2, anchor: "start", width: 1e5, line: Q.span.line }), M.opacity(v), M.strike(x), M.fill(ka(Math.max(b, x))));
    }), m += (c === null ? 0 : l.width(c, Q.span)) + B.sep; this.durations.length < s.length; ) this.durations.push(S(this.doc, "text", { class: "rv-tl-duration rv-mono rv-tl-halo" }, this.root));
    return this.durations.forEach((w, v) => {
      const y = s[v];
      if (!y) {
        Z(w, 0);
        return;
      }
      aa(w, y.text), A(w, "x", m), A(w, "y", g + Tn(Q.duration.size)), Z(w, y.opacity);
    }), m += l.width(h, Q.duration), this.badge.draw(t.badge, { x: m + B.badgeGap + Ye.overhang, y: g, scale: 1, align: "start" }), this.status.draw(t.status, { x: n.x + n.width / 2, y: n.y + n.height / 2, scale: Ui }, r), { x: p, y: g - Q.span.line / 2, width: f, height: Q.span.line };
  }
}
class wM {
  constructor(t, n, s, o, i, r, a, l, c, h) {
    this.doc = t, this.defs = o, this.id = i, this.text = r, this.lane = a, this.layout = l, this.env = c, this.hatch = h, this.barRoot = S(t, "g", { class: "rv-tl-span", "data-id": i }, n), this.textRoot = S(t, "g", { class: a.group !== null ? "rv-tl-span-text rv-tl-in-group" : "rv-tl-span-text" }, s);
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
    const n = Ed(this.layout, t.start, t.end);
    return { x: n.left, y: this.lane.barY - B.bar / 2, width: n.right - n.left, height: B.bar };
  }
  textRect(t, n) {
    const s = this.barRect(t);
    return { x: qs(s.x + s.width / 2, n, this.layout.textLeft, this.layout.textRight), y: this.text.y - Q.span.line / 2, width: n, height: Q.span.line };
  }
  covers() {
    return this.shown <= 0 ? [] : this.texts.flatMap((t) => t.covers());
  }
  draw(t, n, s, o) {
    const i = t && n ? t.visible * de(t) : 0;
    if (this.shown = i, Z(this.barRoot, i), Z(this.textRoot, i), !(!t || !n || i <= 0)) {
      for (; this.bars.length < n.copies.length; ) this.bars.push(new vM(this.doc, this.barRoot, this.defs, `${this.env.idPrefix}-tlclip-${this.id}-${String(this.bars.length)}`, this.hatch));
      for (; this.texts.length < n.copies.length; ) this.texts.push(new yM(this.doc, this.textRoot, this.env));
      this.bars.forEach((r, a) => {
        const l = n.copies[a];
        if (!l) {
          r.draw(t, { x: 0, y: 0, width: 0, height: 0 }, { start: 0, end: 0 }, [], 0);
          return;
        }
        r.draw(t, this.barRect(l), l, s, l.opacity);
      }), this.texts.forEach((r, a) => {
        const l = n.copies[a];
        if (!l) {
          Z(r.root, 0);
          return;
        }
        r.draw(t, this.barRect(l), n.durations, this.text, this.layout, o, l.opacity);
      });
    }
  }
}
class xM {
  constructor(t, n, s, o, i, r, a, l, c, h) {
    this.doc = t, this.diamondLayer = s, this.textLayer = o, this.id = i, this.text = r, this.lane = a, this.layout = l, this.env = c, this.hatch = h, this.guideRoot = S(t, "g", { class: "rv-tl-event-guide" }, n), this.root = S(t, "g", { class: "rv-tl-event", "data-id": i }, this.diamondLayer), this.textRoot = S(t, "g", { class: a?.group ? "rv-tl-event-text rv-tl-in-group" : "rv-tl-event-text" }, this.textLayer);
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
    const n = B.diamond / 2;
    return { x: De(this.layout, t) - n, y: this.centreY() - n, width: B.diamond, height: B.diamond };
  }
  textRect(t, n) {
    return { x: qs(De(this.layout, t), n, this.layout.textLeft, this.layout.textRight), y: this.text.y - Q.span.line / 2, width: n, height: Q.span.line };
  }
  outline(t) {
    const n = this.box(t), s = B.diamond / 2;
    return { d: Vi(s, s, s), x: n.x, y: n.y, box: n };
  }
  covers() {
    return this.shown <= 0 ? [] : this.copies.flatMap((t) => [t.status.cover((n) => n === "idle" ? null : Ut.status(n)), t.mark.cover(Ut.mark)]).filter((t) => t !== null);
  }
  copy(t) {
    let n = this.copies[t];
    if (!n) {
      const s = S(this.doc, "g", {}, this.root), o = new Ie(this.doc, S(this.doc, "g", {}, s)), i = S(this.doc, "path", { class: "rv-tl-light" }, s), r = [0, 1].map(() => S(this.doc, "path", { class: "rv-tl-faint" }, s)), a = S(this.doc, "path", { class: "rv-hatch-fill", fill: this.hatch }, s), l = [0, 1].map(() => ({ el: S(this.doc, "path", { class: "rv-tl-outline" }, s), mark: void 0 }));
      n = { root: s, fill: i, pending: r, hatch: a, outlines: l, status: Ld(this.doc, s), mark: Mi(this.doc, s), rings: o }, this.copies[t] = n;
    }
    return n;
  }
  label(t) {
    let n = this.labels[t];
    if (!n) {
      const s = S(this.doc, "g", {}, this.textRoot);
      n = { root: s, blocks: [0, 1].map(() => new Vt(this.doc, s, "rv-tl-span-label rv-tl-halo", Q.span, this.env.measure)) }, this.labels[t] = n;
    }
    return n;
  }
  drawGuides(t, n) {
    if (this.lane === null) {
      for (; this.guides.length < t.length; ) this.guides.push(new $a(this.doc, this.guideRoot, "rv-tl-guide-line", this.layout.blocks));
      this.guides.forEach((s, o) => {
        const i = t[o];
        Z(s.root, i?.opacity ?? 0), i && i.opacity > 0 && s.draw(De(this.layout, i.time), n);
      });
    }
  }
  draw(t, n, s, o, i) {
    const r = t ? t.visible * de(t) : 0;
    this.shown = r;
    for (const f of [this.guideRoot, this.root, this.textRoot]) Z(f, r);
    if (!t || r <= 0) return;
    const a = this.centreY(), l = B.diamond / 2, c = jt(t.status, "off"), h = jt(t.mark, "removed"), u = Math.max(...[t.label.from, t.label.to].map((f) => f === null ? 0 : this.env.measure.width(f, Q.span))), d = Math.max(n.length, this.copies.length, this.labels.length);
    for (let f = 0; f < d; f++) {
      const p = n[f], g = this.copy(f), m = this.label(f);
      if (Z(g.root, p?.opacity ?? 0), Z(m.root, p?.opacity ?? 0), !p || p.opacity <= 0) continue;
      const b = De(this.layout, p.time), x = Vi(b, a, l);
      A(g.fill, "d", x), Z(g.fill, 1 - c), g.pending.forEach((v, y) => {
        const M = s[y], E = M !== void 0 && p.time > M.time;
        A(v, "d", x), Z(v, E && M ? M.opacity * (1 - c) : 0);
      }), A(g.hatch, "d", x), Z(g.hatch, jt(t.status, "error")), Ma(g.outlines, t, x, "rv-tl-outline"), g.status.draw(t.status, { x: b - l, y: a - l, scale: Tc }, o), g.mark.draw(t.mark, { x: b - l, y: a + l, scale: Tc }, 0), g.rings.draw(t.pulses, (v) => ({ d: Vi(b, a, l + v * Math.SQRT2) }));
      const w = qs(b, u, this.layout.textLeft, this.layout.textRight);
      Pt(t.label).forEach(([v, y], M) => {
        const E = m.blocks[M];
        E && (E.set(v, { x: w + u / 2, y: this.text.y - Q.span.line / 2, anchor: "middle", width: 1e5, line: Q.span.line }), E.opacity(y), E.strike(h), E.fill(ka(Math.max(c, h))));
      });
    }
    this.drawGuides(n, i);
  }
}
class kM {
  constructor(t, n, s, o) {
    this.doc = t, this.parent = n, this.layout = s, this.env = o;
  }
  doc;
  parent;
  layout;
  env;
  items = [];
  shownTabs = [];
  tabRect(t, n) {
    const s = this.layout, o = this.env.measure.width(n, Q.tab) + 2 * B.tabPadX, i = s.tabBottom - B.tabHeight;
    return { x: Math.max(s.frameLeft, Math.min(s.bounds.width - s.frameLeft - o, De(s, t) - o / 2)), y: i, width: o, height: B.tabHeight };
  }
  tabs() {
    return this.shownTabs;
  }
  draw(t, n) {
    for (; this.items.length < t.length; ) {
      const s = S(this.doc, "g", { class: "rv-tl-now" }, this.parent), o = new $a(this.doc, s, "rv-tl-now-line", [{ top: this.layout.tabBottom, bottom: this.layout.axisY, group: null }, ...this.layout.blocks]), i = S(this.doc, "rect", { class: "rv-tl-tab", rx: 4 }, s), r = S(this.doc, "text", { class: "rv-tl-tab-text rv-mono", "text-anchor": "middle" }, s);
      this.items.push({ root: s, column: o, tab: i, text: r });
    }
    this.shownTabs = [], this.items.forEach((s, o) => {
      const i = t[o];
      if (Z(s.root, i?.opacity ?? 0), !i || i.opacity <= 0) return;
      const r = De(this.layout, i.time), a = this.tabRect(i.time, i.tab);
      this.shownTabs.push(a), s.column.draw(r, n), A(s.tab, "x", a.x), A(s.tab, "y", a.y), A(s.tab, "width", a.width), A(s.tab, "height", a.height), aa(s.text, i.tab), A(s.text, "x", a.x + a.width / 2), A(s.text, "y", a.y + a.height / 2 + Tn(Q.tab.size));
    });
  }
}
class $M {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = Cr(n.aspect), this.portrait = n.aspect < 1, this.layout = iM(t.model, n.measure, this.aspect, this.portrait);
    const o = this.layout;
    this.element = S(s, "g", { class: "rv-scene rv-timeline" });
    const i = S(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = S(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, i), S(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern);
    const a = `url(#${r})`;
    this.world = S(s, "g", { class: "rv-world" }, this.element), this.content = S(s, "g", { class: "rv-content" }, this.world);
    const l = () => S(s, "g", {}, this.content), c = l(), h = l(), u = l(), d = l(), f = l(), p = l(), g = l(), m = l(), b = l(), x = l();
    this.tickGuides = o.ticks.map(() => new $a(s, u, "rv-tl-tick-guide", o.blocks)), S(s, "line", { class: "rv-tl-axis", x1: o.x0, x2: o.x0 + o.length, y1: o.axisY, y2: o.axisY }, u);
    for (const v of o.ticks) {
      S(s, "line", { class: "rv-tl-axis", x1: v.x, x2: v.x, y1: o.axisY - 4, y2: o.axisY }, u);
      const y = S(s, "text", { class: "rv-tl-tick rv-mono", x: v.labelX, y: o.tickY + Tn(Q.tick.size), "text-anchor": v.anchor }, x);
      y.textContent = v.label;
    }
    for (const v of this.model.groups) {
      const y = o.groups.get(v);
      y && this.groups.set(v, new mM(s, c, f, v, y, n));
    }
    let w = null;
    for (const v of this.model.lanes) {
      const y = o.lanes.get(v);
      if (!y) continue;
      const M = w !== null && Math.abs(w.top + w.height - y.top) < 0.5;
      this.lanes.set(v, new bM(s, h, v, y, o, M, n)), w = y;
    }
    for (const v of this.model.spans) {
      const y = o.texts.get(v), M = o.lanes.get(this.model.laneOf(v) ?? "");
      y && M && this.spans.set(v, new wM(s, p, b, i, v, y, M, o, n, a));
    }
    for (const v of this.model.events) {
      const y = o.texts.get(v), M = this.model.laneOf(v), E = M === null ? null : o.lanes.get(M) ?? null;
      y && this.events.set(v, new xM(s, d, m, b, v, y, E, o, n, a));
    }
    this.now = new kM(s, g, o, n);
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
    return Cr(t) === this.aspect && t < 1 === this.portrait;
  }
  stepOf(t) {
    return Math.min(this.engine.stepCount - 1, Math.max(-1, t));
  }
  spanRect(t, n) {
    const s = this.spans.get(t), o = this.model.lasting(this.stepOf(n)).spans.get(t);
    return s && o ? s.barRect(o) : void 0;
  }
  eventRect(t, n) {
    const s = this.events.get(t), o = this.model.lasting(this.stepOf(n)).events.get(t);
    return s && o !== void 0 ? s.box(o) : void 0;
  }
  spanTextRect(t, n) {
    const s = this.spans.get(t), o = this.engine.state(this.stepOf(n)), i = this.model.lasting(this.stepOf(n)).spans.get(t);
    if (!s || !i) return;
    const r = o.objects.get(t), a = Od({ label: r?.label ?? null, duration: _n(i.start, i.end, this.model.unit), badge: r?.badge ?? null, marked: (r?.mark ?? null) !== null }, this.env.measure);
    return s.textRect(i, a);
  }
  eventTextRect(t, n) {
    const s = this.events.get(t), o = this.model.lasting(this.stepOf(n)).events.get(t), i = this.engine.state(this.stepOf(n)).objects.get(t)?.label ?? null;
    if (!(!s || o === void 0 || i === null))
      return s.textRect(o, this.env.measure.width(i, Q.span));
  }
  placeOf(t) {
    if (this.placeCache.has(t)) return this.placeCache.get(t);
    const n = this.model.typeOf(t);
    let s;
    if (n === "group") s = this.layout.groups.get(t)?.rect;
    else if (n === "lane") s = this.layout.lanes.get(t)?.row;
    else if (n === "span" || n === "event") {
      const o = [];
      for (let i = -1; i < this.engine.stepCount; i++) {
        const r = n === "span" ? this.spanRect(t, i) : this.eventRect(t, i), a = n === "span" ? this.spanTextRect(t, i) : this.eventTextRect(t, i);
        r && o.push(r), a && o.push(a);
      }
      s = o.length > 0 ? _e(o) : void 0;
    }
    return this.placeCache.set(t, s), s;
  }
  bounds(t, n) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const s = t.ids.map((o) => this.placeOf(o)).filter((o) => o !== void 0);
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: St(_e(s), pM), scale: 1 };
  }
  anchor(t, n) {
    const s = this.model.typeOf(t);
    if (s === "group") return this.groups.get(t)?.titleRect();
    if (s === "lane") return this.lanes.get(t)?.labelRect();
    if (s === "span") return this.spanTextRect(t, n.step) ?? this.spanRect(t, n.step);
    if (s === "event") return this.eventRect(t, n.step);
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.engine.state(this.stepOf(t)), o = [], i = [], r = this.layout;
    o.push({ x: r.x0 - 30, y: r.tickY - Q.tick.line / 2, width: r.length + 60, height: Q.tick.line }), i.push([{ x: r.x0, y: r.axisY }, { x: r.x0 + r.length, y: r.axisY }]);
    for (const [c, h] of this.groups) s.drawn.has(c) && o.push(St(h.titleRect(this.env.measure.width(s.objects.get(c)?.label ?? "", Q.group)), Xn));
    for (const [c, h] of this.lanes) {
      if (!s.drawn.has(c)) continue;
      const u = s.objects.get(c), d = Math.max(this.env.measure.width(u?.label ?? "", Q.lane), u?.sublabel ? this.env.measure.width(u.sublabel, Q.sub) : 0), f = h.labelRect();
      o.push(St({ ...f, width: d + (u?.badge ? B.badgeGap + le(u.badge, this.env.measure) : 0) }, Xn));
    }
    for (const c of this.spans.keys()) {
      if (!s.drawn.has(c)) continue;
      const h = this.spanRect(c, t), u = this.spanTextRect(c, t);
      h && o.push(St(h, Xn)), u && o.push(St(u, Xn));
    }
    for (const c of this.events.keys()) {
      if (!s.drawn.has(c)) continue;
      const h = this.eventRect(c, t), u = this.eventTextRect(c, t);
      h && o.push(St(h, Xn + 4)), u && o.push(St(u, Xn));
    }
    const a = this.model.lasting(this.stepOf(t)).now;
    if (a !== null) {
      const c = De(r, a);
      o.push({ x: c - 30, y: r.tabY, width: 60, height: r.axisY - r.tabY }), i.push([{ x: c, y: r.axisY }, { x: c, y: r.bottom }]);
    }
    const l = { rects: o, lines: i };
    return this.obstacleCache.set(t, l), l;
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, A(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [o, i] of this.groups) i.draw(t.objects.get(o));
    for (const [o, i] of this.lanes) i.draw(t.objects.get(o));
    for (const [o, i] of this.spans) i.draw(t.objects.get(o), t.spans.get(o), t.now, t.busyPhase);
    const s = (o) => o.group === null ? 1 : t.objects.get(o.group)?.visible ?? 0;
    this.tickGuides.forEach((o, i) => o.draw(this.layout.ticks[i]?.x ?? 0, s));
    for (const [o, i] of this.events) i.draw(t.objects.get(o), t.events.get(o)?.copies ?? [], t.now, t.busyPhase, s);
    this.now.draw(t.now, s);
  }
  covers() {
    const t = [];
    for (const n of this.groups.values()) t.push(...n.covers());
    for (const n of this.lanes.values()) t.push(...n.covers());
    for (const n of this.spans.values()) t.push(...n.covers());
    for (const n of this.events.values()) t.push(...n.covers());
    for (const n of this.now.tabs()) t.push({ rect: n, radius: 4 });
    return t;
  }
  shapes(t) {
    return fM(this, t);
  }
  shapeOfSpan(t, n) {
    const s = this.spans.get(t);
    if (!s) return null;
    const o = n.frame?.spans.get(t)?.copies, i = o && o.length > 0 ? o.reduce((a, l) => l.opacity >= a.opacity ? l : a) : this.model.lasting(this.stepOf(n.step)).spans.get(t);
    if (!i) return null;
    const r = s.barRect(i);
    return r.width >= gM ? { id: t, form: "inset", rect: r } : { id: t, form: "body", rect: r, radius: r.height / 2 };
  }
  shapeOfEvent(t, n) {
    const s = this.events.get(t);
    if (!s) return null;
    const o = n.frame?.events.get(t)?.copies, i = o && o.length > 0 ? o.reduce((r, a) => a.opacity >= r.opacity ? a : r).time : this.model.lasting(this.stepOf(n.step)).events.get(t);
    return i === void 0 ? null : { id: t, form: "body", rect: s.box(i), radius: 0, outline: s.outline(i) };
  }
  destroy() {
    this.element.remove();
  }
}
class MM {
  constructor(t) {
    this.scene = t, this.model = new xa(t), this.machine = new Je(this.model.index, t.steps, Sd(this.model)), this.selection = dM(this);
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
  frame(t, n, s, o) {
    return t < 0 ? Mc(this.model, this.machine, -1, 0, o, !1) : Y$(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return Mc(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new $M(this, t);
  }
}
function es(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function SM(e) {
  const { times: t, ...n } = e, s = es({ ...n });
  if (t !== void 0) {
    const o = {};
    for (const [i, r] of Object.entries(t)) o[i] = r === null ? null : es({ ...r });
    s.times = o;
  }
  return s;
}
function _M(e) {
  const t = {
    version: 1,
    template: "timeline",
    title: e.title,
    unit: e.unit,
    groups: (e.groups ?? []).map((n) => es({ ...n })),
    lanes: e.lanes.map((n) => es({ ...n })),
    spans: (e.spans ?? []).map((n) => es({ ...n })),
    events: (e.events ?? []).map((n) => es({ ...n })),
    steps: e.steps.map(SM)
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), e.clock !== void 0 && (t.clock = e.clock), t;
}
const OM = "color-mix(in srgb, var(--rv-middle) 45%, var(--rv-paper))", EM = "color-mix(in srgb, var(--rv-middle) 12%, var(--rv-paper))", TM = `
.rv-root .rv-tl-group-front .rv-group-outline { fill: none; }
.rv-root .rv-tl-light { fill: ${OM}; }
.rv-root .rv-tl-faint { fill: ${EM}; }
.rv-root .rv-tl-outline { fill: none; stroke: var(--rv-text); stroke-width: 1.2; stroke-linejoin: round; }
.rv-root .rv-tl-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-tl-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 5 3; }
.rv-root .rv-tl-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 4 3; }
.rv-root .rv-tl-axis { stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-tl-tick { fill: var(--rv-text-2); font-size: ${String(Q.tick.size)}px; font-weight: ${String(Q.tick.weight)}; }
.rv-root .rv-tl-tick-guide { stroke: var(--rv-mid); stroke-opacity: 0.16; stroke-width: 1; }
.rv-root .rv-tl-rule { stroke: var(--rv-mid); stroke-opacity: 0.45; stroke-width: 0.8; }
.rv-root .rv-tl-guide-line { stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-tl-now-line { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-tl-tab { fill: var(--rv-accent-fill); }
.rv-root .rv-tl-tab-text { fill: var(--rv-on-accent); font-size: ${String(Q.tab.size)}px; font-weight: ${String(Q.tab.weight)}; }
.rv-root .rv-tl-lane-label { fill: var(--rv-text); font-size: ${String(Q.lane.size)}px; font-weight: ${String(Q.lane.weight)}; }
.rv-root .rv-tl-lane-sub { fill: var(--rv-text-2); font-size: ${String(Q.sub.size)}px; font-weight: ${String(Q.sub.weight)}; }
.rv-root .rv-tl-span-label { fill: var(--rv-text); font-size: ${String(Q.span.size)}px; font-weight: ${String(Q.span.weight)}; }
.rv-root .rv-tl-duration { fill: var(--rv-text-2); font-size: ${String(Q.duration.size)}px; font-weight: ${String(Q.duration.weight)}; }
.rv-root .rv-tl-halo, .rv-root .rv-tl-halo text { paint-order: stroke; stroke: var(--rv-bg); stroke-width: 3px; stroke-linejoin: round; }
.rv-root .rv-tl-in-group .rv-tl-halo, .rv-root .rv-tl-in-group .rv-tl-halo text { stroke: var(--rv-frame-fill); }
.rv-root .rv-tl-markbar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-tl-markbar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-tl-markbar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-tl-markbar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
`, zc = to({
  name: "timeline",
  summary: "When things happen and how long they take, as bars on one time axis with measured or scheduled times: requests in a waterfall, work done one after another against the same work in parallel, a build or a speed fix before and after, the waits between the retries of one call, from a log or a schedule, the jobs of a schedule; a now line shows what has finished by a given moment. Not for the order of calls when their length does not matter (sequence), stages without times (pipeline), totals compared as numbers (chart), or the statuses of one thing (states).",
  example: "timeline-parallel-requests.json",
  schema: S$,
  css: TM,
  normalise: _M,
  check: W$,
  size: (e) => m$(e),
  engine: (e) => new MM(e)
});
function zM(e, t) {
  if (typeof e != "object" || e === null || Array.isArray(e)) return e;
  const n = e.lanes;
  if (!Array.isArray(n)) return e;
  let s = !1;
  const o = n.map((i, r) => {
    if (typeof i != "object" || i === null || Array.isArray(i) || !Object.prototype.hasOwnProperty.call(i, "hidden")) return i;
    const { hidden: a, ...l } = i, c = typeof l.id == "string" ? l.id : String(r);
    return t(r, c), s = !0, l;
  });
  return s ? { ...e, lanes: o } : e;
}
const RM = {
  ...zc,
  validate(e, t) {
    const n = t.sink.errors.length, s = zM(e, (i, r) => t.sink.error(["lanes", i, "hidden"], `Lane ${JSON.stringify(r)} has "hidden".`, "Lanes cannot be hidden. Put the lane in a group and hide the group.")), o = zc.validate(s, t);
    return t.sink.errors.length > n ? void 0 : o;
  }
}, PM = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: I0,
  pipeline: j1,
  sequence: Zx,
  table: Bk,
  timeline: RM
}, Symbol.toStringTag, { value: "Module" })), di = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function Rc(e) {
  const t = di.indexOf(e);
  return t < 0 ? di.length : t;
}
const io = new Map(
  Object.values(PM).sort((e, t) => Rc(e.name) - Rc(t.name) || (e.name < t.name ? -1 : e.name > t.name ? 1 : 0)).map((e) => [e.name, e])
), qn = "http://www.w3.org/2000/svg";
class AM {
  constructor(t) {
    this.scene = t;
  }
  scene;
  kinds = Wr();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(t) {
    const n = this.scene.steps[t];
    if (!n) throw new RangeError(`No step ${String(t)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: zt.short } }] : [];
  }
  base(t) {
    const n = { kind: "all" };
    return { common: { titles: t, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: Te(this.scene.title, this.scene.title, 1) };
  }
  frame(t, n, s, o) {
    if (t < 0) return this.base([]);
    const i = [], r = t > 0 ? this.scene.steps[t - 1]?.title : void 0, a = Dn(n, o);
    r !== void 0 && a > 0 && i.push({ key: `title:${String(t - 1)}`, step: t - 1, text: r, opacity: a });
    const l = this.scene.steps[t]?.title, c = Qt(s.byId.get("title"), n);
    return l !== void 0 && c > 0 && i.push({ key: `title:${String(t)}`, step: t, text: l, opacity: c }), this.base(i);
  }
  leaving(t, n, s) {
    const o = this.scene.steps[t]?.title, i = Dn(n, s);
    return this.base(o !== void 0 && i > 0 ? [{ key: `title:${String(t)}`, step: t, text: o, opacity: i }] : []);
  }
  createView(t) {
    return new IM(this.scene, t);
  }
}
const Kn = { x: 0, y: 0, width: 420, height: 160 };
class IM {
  element;
  world;
  content;
  constructor(t, n) {
    const s = n.document;
    this.element = s.createElementNS(qn, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(qn, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(qn, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(qn, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(Kn.width)), o.setAttribute("height", String(Kn.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const i = s.createElementNS(qn, "text");
    i.setAttribute("x", String(Kn.width / 2)), i.setAttribute("y", "70"), i.setAttribute("class", "rv-placeholder-title"), i.textContent = t.title, this.content.appendChild(i);
    const r = s.createElementNS(qn, "text");
    r.setAttribute("x", String(Kn.width / 2)), r.setAttribute("y", "100"), r.setAttribute("class", "rv-placeholder-note"), r.textContent = `The ${t.template} template is not available in this build.`, this.content.appendChild(r);
  }
  bounds() {
    return { rect: { ...Kn }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...Kn }], lines: [] };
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
const CM = { drawn: io, named: di };
function Nd(e) {
  return ty(e, CM);
}
function jM(e) {
  const t = io.get(e.template);
  return t ? t.engine(e) : new AM(e);
}
function Sa(e) {
  return new ey(e, jM);
}
function Zd(e) {
  const t = Nd(e);
  if (!t.ok) throw new Fr(t.issues, t.warnings);
  return Sa(t.value);
}
function Z2(e) {
  const t = Zd(e);
  return t.flat.map((n) => t.stepInfo(n.index));
}
const LM = `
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
  font-family: ${dr};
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
.rv-root text { font-family: ${dr}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${ru}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${C.frameTitle.size}px; font-weight: ${C.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${C.stubName.size}px; font-weight: ${C.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${C.label.size}px; font-weight: ${C.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${C.sublabel.size}px; font-weight: ${C.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${C.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${C.groupLabel.size}px; font-weight: ${C.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${C.edgeLabel.size}px; font-weight: ${C.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${C.badge.size}px; font-weight: ${C.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${C.title.size}px; font-weight: ${C.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${C.callout.size}px; font-weight: ${C.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function NM(e) {
  return LM.replace(/PREFIX/g, e);
}
const Dd = {
  maxScale: ht.maxScale,
  pad: ht.pad
};
function Fd(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function ns(e, t) {
  const n = e.rect, s = Math.max(1, t.width - 2 * t.pad), o = Math.max(1, t.height - t.top - 2 * t.pad), i = s / Math.max(1, n.width), r = o / Math.max(1, n.height), a = Dd.maxScale / Math.max(1e-6, e.scale), l = Math.max(1e-4, Math.min(i, r, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: l };
}
function Wd(e, t, n, s) {
  if (n <= 0) return e;
  if (n >= 1) return t;
  const o = Fd(s), i = Math.exp(Math.log(e.zoom) * (1 - n) + Math.log(t.zoom) * n), r = t.zoom / e.zoom;
  if (Math.abs(1 - r) < 1e-3)
    return { cx: e.cx + (t.cx - e.cx) * n, cy: e.cy + (t.cy - e.cy) * n, zoom: i };
  const a = o.x + t.zoom * (e.cx - t.cx) / (1 - r), l = o.y + t.zoom * (e.cy - t.cy) / (1 - r), c = (a - o.x) / e.zoom + e.cx, h = (l - o.y) / e.zoom + e.cy;
  return { cx: c - (a - o.x) / i, cy: h - (l - o.y) / i, zoom: i };
}
function ss(e, t) {
  const n = Fd(t);
  return { x: n.x - e.cx * e.zoom, y: n.y - e.cy * e.zoom, scale: e.zoom };
}
function An(e, t, n, s) {
  const o = ss(e, t);
  return { x: o.x + n * o.scale, y: o.y + s * o.scale };
}
const Yt = {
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
class ZM {
  constructor(t, n, s) {
    this.doc = t, this.measure = s, this.root = S(t, "g", { class: "rv-hud" }, n), this.noteLayer = S(t, "g", {}, this.root), this.titleLayer = S(t, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(t, n) {
    const s = /* @__PURE__ */ new Set(), o = Mu(n);
    for (const i of t) {
      s.add(i.key);
      let r = this.titles.get(i.key);
      if (!r) {
        const a = S(this.doc, "g", {}, this.titleLayer), l = S(this.doc, "rect", { class: "rv-title-rule", x: xt.titleX, y: xt.titleY + 2, width: 3, rx: 1.5 }, a);
        r = { root: a, rule: l, text: new Vt(this.doc, a, "rv-title-text", C.title, this.measure) }, this.titles.set(i.key, r);
      }
      r.text.set(i.text, { x: xt.titleX + 13, y: xt.titleY, anchor: "start", width: o, line: C.title.line }), A(r.rule, "height", Math.max(1, r.text.lineCount()) * C.title.line - 4), Z(r.root, i.opacity);
    }
    for (const [i, r] of this.titles)
      s.has(i) || (r.root.remove(), this.titles.delete(i));
  }
  noteSize(t, n = xt.noteMax) {
    const s = fe(t, C.callout, n, this.measure);
    let o = 0;
    for (const i of s) o = Math.max(o, this.measure.width(i, C.callout));
    return { width: Math.ceil(o) + 2 * xt.notePadX, height: s.length * C.callout.line + 2 * xt.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(t, n, s, o, i, r = [], a) {
    const l = Yt.bigShare * i.width * i.height, c = r.filter((d) => d.width * d.height <= l);
    let h = null;
    return (a ? [xt.noteMax] : [xt.noteMax, ...Yt.narrower.filter((d) => d < xt.noteMax)]).forEach((d, f) => {
      if (h && h.score < Yt.cover) return;
      const p = this.placeWrapped(t, d, n, s, o, i, c, a), g = p.score + f * Yt.narrowCost;
      (!h || g < h.score) && (h = { score: g, placement: p.placement });
    }), h?.placement ?? { dx: 0, dy: 0, ...this.noteSize(t), wrap: xt.noteMax };
  }
  placeWrapped(t, n, s, o, i, r, a, l) {
    const c = l ?? this.noteSize(t, n), h = c.width, u = c.height, d = s.x + s.width / 2, f = s.y + s.height / 2, p = (E) => Math.max(r.x, Math.min(r.x + r.width - h, E)), g = (E) => Math.max(r.y, Math.min(r.y + r.height - u, E)), m = [];
    for (const E of Yt.rings) {
      const _ = xt.noteGap + E;
      for (const R of Yt.angles) {
        const O = Math.cos(R * Math.PI / 180), P = -Math.sin(R * Math.PI / 180), I = Math.min(
          Math.abs(O) > 1e-6 ? (s.width / 2 + _ + h / 2) / Math.abs(O) : 1 / 0,
          Math.abs(P) > 1e-6 ? (s.height / 2 + _ + u / 2) / Math.abs(P) : 1 / 0
        );
        m.push([p(d + O * I - h / 2), g(f + P * I - u / 2)]);
      }
    }
    const b = Math.min(Yt.grid, Math.max(Yt.gridMin, Math.round(Math.min(r.width, r.height) / Yt.gridCells)));
    for (let E = r.y; E <= r.y + r.height - u; E += b)
      for (let _ = r.x; _ <= r.x + r.width - h; _ += b) m.push([_, E]);
    const x = (E) => Vn(E, s) >= 0.5 * Math.min(E.width * E.height, s.width * s.height), w = o.rects.filter((E) => !x(E)), v = [];
    for (const E of o.lines)
      for (let _ = 0; _ + 1 < E.length; _++) {
        const R = E[_], O = E[_ + 1];
        v.push([R.x, R.y, O.x, O.y]);
      }
    let y = m[0] ?? [d, f], M = 1 / 0;
    return m.forEach(([E, _], R) => {
      const O = { x: E, y: _, width: h, height: u }, P = Math.max(E, Math.min(d, E + h)), I = Math.max(_, Math.min(f, _ + u)), D = Math.max(s.x, Math.min(P, s.x + s.width)), L = Math.max(s.y, Math.min(I, s.y + s.height));
      let nt = R * Yt.order + Math.hypot(P - D, I - L) * Yt.length;
      Vn(O, s) > 0 && (nt += Yt.forbid);
      for (const rt of a) (Vn(O, rt) > 0 || Vn(rt, s) === 0 && ys(P, I, D, L, rt)) && (nt += Yt.forbid);
      for (const rt of i) {
        if (nt >= M) return;
        Vn(O, rt.bubble) > 0 && (nt += Yt.forbid), ys(P, I, D, L, rt.bubble) && (nt += Yt.forbid);
        const [ot, ut, Y, K] = rt.leader;
        ys(ot, ut, Y, K, O) && (nt += Yt.forbid);
      }
      let it = 0, at = 0;
      for (const rt of w) {
        if (nt >= M) return;
        const ot = Vn(O, rt);
        ot > 0 && (it += ot, at++), ys(P, I, D, L, rt) && (nt += Yt.leaderText);
      }
      it > 0 && (nt += Yt.cover + at * Yt.object + it * Yt.area);
      for (const [rt, ot, ut, Y] of v) {
        if (nt >= M) return;
        ys(rt, ot, ut, Y, O) && (nt += Yt.line);
      }
      nt < M && (M = nt, y = [E, _]);
    }), { score: M, placement: { dx: y[0] - d, dy: y[1] - f, width: h, height: u, wrap: n } };
  }
  leader(t, n) {
    const s = t.x + t.width / 2, o = t.y + t.height / 2, i = s + n.dx, r = o + n.dy, a = Math.max(i, Math.min(s, i + n.width)), l = Math.max(r, Math.min(o, r + n.height)), c = Math.max(t.x, Math.min(a, t.x + t.width)), h = Math.max(t.y, Math.min(l, t.y + t.height));
    return [a, l, c, h];
  }
  drawNote(t, n, s) {
    let o = this.notes.get(t.key);
    if (!o) {
      const f = S(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [x, w] of this.notes) Pc(x, t.key) > 0 && (p === null || Pc(x, this.keyOf(p)) < 0) && (p = w.root);
      this.noteLayer.insertBefore(f, p);
      const g = S(this.doc, "line", { class: "rv-note-leader" }, f), m = S(this.doc, "circle", { class: "rv-note-dot", r: xt.noteDot }, f), b = S(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: b, leader: g, dot: m, text: new Vt(this.doc, f, "rv-note-text", C.callout, this.measure), size: null, value: "" }, this.notes.set(t.key, o);
    }
    const i = n.x + n.width / 2, r = n.y + n.height / 2, a = i + s.dx, l = r + s.dy;
    A(o.box, "x", a), A(o.box, "y", l), A(o.box, "width", s.width), A(o.box, "height", s.height), o.text.set(t.text, { x: a + xt.notePadX, y: l + xt.notePadY, anchor: "start", width: s.wrap + 1, line: C.callout.line });
    const c = Math.max(a, Math.min(i, a + s.width)), h = Math.max(l, Math.min(r, l + s.height)), u = Math.max(n.x, Math.min(c, n.x + n.width)), d = Math.max(n.y, Math.min(h, n.y + n.height));
    return A(o.leader, "x1", c), A(o.leader, "y1", h), A(o.leader, "x2", u), A(o.leader, "y2", d), A(o.dot, "cx", u), A(o.dot, "cy", d), Z(o.root, t.opacity), { x: a, y: l, width: s.width, height: s.height };
  }
  keyOf(t) {
    for (const [n, s] of this.notes) if (s.root === t) return n;
    return "";
  }
  retainNotes(t) {
    for (const [n, s] of this.notes)
      t.has(n) || (s.root.remove(), this.notes.delete(n));
  }
  clear() {
    this.drawTitles([], 0), this.retainNotes(/* @__PURE__ */ new Set());
  }
}
function Pc(e, t) {
  const n = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const i = n[o], r = s[o];
    if (i !== r)
      return i === void 0 ? -1 : r === void 0 ? 1 : typeof i == "number" && typeof r == "number" ? i - r : String(i) < String(r) ? -1 : 1;
  }
  return 0;
}
const $t = {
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
}, pe = 1e5, DM = `
.rv-root .rv-sign path { fill: none; }
.rv-root .rv-sign-select { stroke: var(--rv-accent-line); stroke-width: 1.8; }
.rv-root .rv-sign-bracket { stroke: var(--rv-accent-line); stroke-width: 3; stroke-linecap: square; stroke-linejoin: miter; }
.rv-root .rv-sign-hover { stroke: var(--rv-mid); stroke-width: 1.6; }
.rv-root .rv-sign-focus { stroke: var(--rv-ring); stroke-width: 2.2; stroke-dasharray: 0.01 4.6; stroke-linecap: round; }
.rv-root .rv-sign-point { stroke: var(--rv-accent-line); stroke-opacity: 0.38; stroke-width: ${String($t.pointWidth)}; }
.rv-root .rv-sign-line { stroke-linecap: butt; stroke-linejoin: round; }
.rv-root .rv-sign-inset.rv-sign-select, .rv-root .rv-sign-inset.rv-sign-hover { stroke-width: 1.4; }
.rv-root .rv-sign-inset.rv-sign-bracket { stroke-width: 2.2; }
.rv-root .rv-sign-inset.rv-sign-focus { stroke-width: 1.8; stroke-dasharray: 0.01 3.6; }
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
.rv-root .rv-tip-title { fill: var(--rv-text); font-size: ${String(C.callout.size)}px; font-weight: 600; }
.rv-root .rv-tip-text { fill: var(--rv-text-2); font-size: ${String(C.callout.size)}px; font-weight: ${String(C.callout.weight)}; }
.rv-root .rv-point-box { fill: var(--rv-accent-fill); }
.rv-root .rv-point-text { fill: var(--rv-on-accent); font-size: ${String(C.callout.size)}px; font-weight: ${String(C.callout.weight)}; }
.rv-root .rv-point-leader { stroke: var(--rv-accent-fill); stroke-width: 1.4; }
`, FM = "M0 0L0 15.5L4 11.8L7.1 18.4L9.8 17.2L6.8 10.7L12 10.6Z";
function on(e, t) {
  const n = t({ x: e.x, y: e.y }), s = t({ x: e.x + e.width, y: e.y + e.height });
  return { x: Math.min(n.x, s.x), y: Math.min(n.y, s.y), width: Math.abs(s.x - n.x), height: Math.abs(s.y - n.y) };
}
function Ac(e, t) {
  if (e.form !== "line") return on(e.rect, t);
  let n = 1 / 0, s = 1 / 0, o = -1 / 0, i = -1 / 0;
  const r = (a) => {
    n = Math.min(n, a.x), s = Math.min(s, a.y), o = Math.max(o, a.x), i = Math.max(i, a.y);
  };
  for (const a of e.points) r(t(a));
  for (const a of e.areas) {
    const l = on(a, t);
    r(l), r({ x: l.x + l.width, y: l.y + l.height });
  }
  return { x: n, y: s, width: Math.max(0, o - n), height: Math.max(0, i - s) };
}
function Zo(e, t) {
  return { x: e.x - t, y: e.y - t, width: Math.max(0, e.width + 2 * t), height: Math.max(0, e.height + 2 * t) };
}
function WM(e) {
  return e.map((t, n) => `${n === 0 ? "M" : "L"}${$(t.x)} ${$(t.y)}`).join("");
}
function Ic(e, t) {
  const n = Math.min(t, e.width / 3, e.height / 3), s = e.x, o = e.y, i = e.x + e.width, r = e.y + e.height;
  return [
    `M${$(s)} ${$(o + n)}V${$(o)}H${$(s + n)}`,
    `M${$(i - n)} ${$(o)}H${$(i)}V${$(o + n)}`,
    `M${$(i)} ${$(r - n)}V${$(r)}H${$(i - n)}`,
    `M${$(s + n)} ${$(r)}H${$(s)}V${$(r - n)}`
  ].join("");
}
function Cc(e, t, n) {
  const s = t.x - e.x, o = t.y - e.y, i = Math.hypot(s, o) || 1, r = -o / i, a = s / i;
  return `M${$(e.x + r * n)} ${$(e.y + a * n)}L${$(e.x - r * n)} ${$(e.y - a * n)}`;
}
function GM(e) {
  let t = 0;
  for (let s = 1; s < e.length; s++) t += Math.hypot(e[s].x - e[s - 1].x, e[s].y - e[s - 1].y);
  let n = 0;
  for (let s = 1; s < e.length; s++) {
    const o = e[s - 1], i = e[s], r = Math.hypot(i.x - o.x, i.y - o.y);
    if (n + r >= t / 2 && r > 0) {
      const a = (t / 2 - n) / r;
      return { at: { x: o.x + (i.x - o.x) * a, y: o.y + (i.y - o.y) * a }, normal: { x: -(i.y - o.y) / r, y: (i.x - o.x) / r } };
    }
    n += r;
  }
  return { at: e[0] ?? { x: 0, y: 0 }, normal: { x: 0, y: -1 } };
}
const HM = {
  point: { offset: $t.point, width: $t.width.point, dotted: !1 },
  focus: { offset: $t.focus, width: $t.width.focus, dotted: !0 },
  hover: { offset: $t.select, width: $t.width.hover, dotted: !1 },
  select: { offset: $t.select, width: $t.width.select, dotted: !1 }
};
function BM(e, t, n) {
  const s = Math.max(1e-6, n);
  return { outer: (2 * e + t) / s, inner: Math.max(0, 2 * e - t) / s };
}
class UM {
  root;
  line;
  cut;
  constructor(t, n, s, o, i) {
    const r = S(t, "mask", { id: o, maskUnits: "userSpaceOnUse", x: -pe, y: -pe, width: 2 * pe, height: 2 * pe }, s);
    S(t, "rect", { x: -pe, y: -pe, width: 2 * pe, height: 2 * pe, fill: "white" }, r), this.cut = S(t, "path", { class: "rv-band-cut" }, r), this.root = S(t, "g", { mask: `url(#${o})` }, n), this.line = S(t, "path", { class: `rv-band rv-sign-${i}` }, this.root), Z(this.root, 0);
  }
  draw(t, n, s, o) {
    if (Z(this.root, t ? 1 : 0), !t) return;
    const i = HM[n], r = BM(i.offset, i.width, o);
    A(this.line, "d", s), A(this.cut, "d", s);
    const a = i.dotted ? `${$($t.dot.length / o)} ${$($t.dot.gap / o)}` : "none";
    A(this.line, "style", `stroke-width: ${$(r.outer)}px; stroke-dasharray: ${a}; stroke-linecap: butt`), A(this.cut, "style", `stroke-width: ${$(r.inner)}px`);
  }
}
function VM(e, t) {
  const n = t({ x: e.x, y: e.y }), s = t({ x: e.x + 1, y: e.y }), o = Math.hypot(s.x - n.x, s.y - n.y);
  return { transform: `${re(n.x, n.y)} scale(${$(o)})`, scale: o, box: on(e.box, t) };
}
function YM(e, t) {
  const n = on(e.rect, t), s = n.width / Math.max(1e-6, e.rect.width);
  return { rect: Zo(n, $t.coverGap), radius: e.radius * s + $t.coverGap };
}
class jc {
  constructor(t, n, s) {
    this.doc = t, this.id = s, this.root = S(t, "g", { class: "rv-signs" }, n), this.defs = S(t, "defs", {}, this.root), this.coverMask = S(t, "mask", { id: `${this.id}-covers`, maskUnits: "userSpaceOnUse", x: -pe, y: -pe, width: 2 * pe, height: 2 * pe }, this.defs), S(t, "rect", { x: -pe, y: -pe, width: 2 * pe, height: 2 * pe, fill: "white" }, this.coverMask), this.shapesRoot = S(t, "g", { class: "rv-sign-shapes" }, this.root), this.backRoot = S(t, "g", { class: "rv-back" }, this.root), S(this.doc, "circle", { class: "rv-back-box", r: $t.back.radius }, this.backRoot), S(this.doc, "path", { class: "rv-back-glyph", d: "M2 -5L-3 0L2 5" }, this.backRoot), Z(this.backRoot, 0);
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
    let n = this.views[t];
    if (!n) {
      const s = S(this.doc, "g", { class: "rv-sign" }, this.shapesRoot), o = S(this.doc, "g", { class: "rv-sign-outline" }, s), i = (r) => new UM(this.doc, o, this.defs, `${this.id}-${String(t)}-${r}`, r);
      n = {
        root: s,
        outline: o,
        bands: { point: i("point"), focus: i("focus"), hover: i("hover"), select: i("select") },
        point: S(this.doc, "path", {}, s),
        focus: S(this.doc, "path", {}, s),
        hover: S(this.doc, "path", {}, s),
        select: S(this.doc, "path", {}, s),
        bracket: S(this.doc, "path", {}, s),
        pointer: S(this.doc, "path", { class: "rv-sign-pointer", d: FM }, s)
      }, this.views[t] = n;
    }
    return n;
  }
  drawCovers(t, n) {
    let s = 0;
    for (const o of t) {
      if (o.rect.width <= 0 || o.rect.height <= 0) continue;
      const { rect: i, radius: r } = YM(o, n);
      let a = this.coverPaths[s];
      a || (a = S(this.doc, "path", { fill: "black" }, this.coverMask), this.coverPaths[s] = a), A(a, "d", Lt(i.x, i.y, i.width, i.height, r)), A(a, "visibility", null), s++;
    }
    for (let o = s; o < this.coverPaths.length; o++) A(this.coverPaths[o], "visibility", "hidden");
    A(this.shapesRoot, "mask", s > 0 ? `url(#${this.id}-covers)` : null);
  }
  draw(t, n, s = []) {
    this.drawCovers(t.some((i) => i.opacity > 0 && (i.selected || i.hovered || i.focused || i.pointed)) ? s : [], n);
    let o = 0;
    for (const i of t)
      i.opacity <= 0 || !(i.selected || i.hovered || i.focused || i.pointed) || i.shapes.forEach((r, a) => {
        const l = this.view(o++);
        Z(l.root, i.opacity), this.drawShape(l, r, i, n, a === 0);
      });
    for (let i = o; i < this.views.length; i++) {
      const r = this.views[i];
      r && Z(r.root, 0);
    }
  }
  drawShape(t, n, s, o, i) {
    const r = (w, v, y, M) => {
      Z(w, v ? 1 : 0), v && (A(w, "class", y), A(w, "d", M));
    }, a = s.hovered && !s.selected;
    if (n.form === "line") {
      for (const P of Object.values(t.bands)) P.draw(!1, "select", "", 1);
      const w = n.points.map(o), v = WM(w);
      r(t.point, s.pointed, "rv-sign-line rv-sign-point", v), r(t.focus, s.focused, "rv-sign-line rv-sign-focus", v), r(t.hover, a, "rv-sign-line rv-sign-hover", v), r(t.select, s.selected, "rv-sign-line rv-sign-select", v);
      const y = w[0], M = w[w.length - 1], E = y && M && w.length > 1 ? `${Cc(y, w[1], $t.lineBracket)}${Cc(M, w[w.length - 2], $t.lineBracket)}` : "";
      r(t.bracket, s.selected && E !== "", "rv-sign-ends", E);
      const _ = GM(w), R = { x: _.at.x + _.normal.x * 4, y: _.at.y + _.normal.y * 4 }, O = Math.atan2(_.normal.y, _.normal.x) * 180 / Math.PI - 45;
      this.pointer(t, s.pointed && i, R, O);
      return;
    }
    const l = n.form === "inset", c = n.form === "body" && n.outline ? VM(n.outline, o) : null;
    A(t.outline, "transform", c?.transform ?? null);
    for (const w of ["point", "focus", "hover", "select"]) {
      const v = c !== null && (w === "point" ? s.pointed : w === "focus" ? s.focused : w === "hover" ? a : s.selected);
      t.bands[w].draw(v, w, v && n.form === "body" && n.outline ? n.outline.d : "", c?.scale ?? 1);
    }
    if (c) {
      for (const y of [t.point, t.focus, t.hover, t.select]) Z(y, 0);
      const w = c.box;
      r(t.bracket, s.selected, "rv-sign-bracket", Ic(Zo(on(n.rect, o), $t.select), $t.bracket));
      const v = $t.point + $t.pointWidth / 2 + 1;
      this.pointer(t, s.pointed && i, { x: w.x - v * 0.72, y: w.y - v * 0.72 }, 180);
      return;
    }
    const h = on(n.rect, o), u = h.width / Math.max(1e-6, n.rect.width), d = n.form === "body" ? n.radius * u : 2, f = (w) => {
      const v = Zo(h, w);
      return Lt(v.x, v.y, v.width, v.height, Math.max(0, d + w));
    }, p = l ? $t.inset : { select: $t.select, focus: $t.focus, point: $t.point }, g = l ? -u : 1, m = l ? "rv-sign-inset " : "";
    r(t.point, s.pointed, `${m}rv-sign-point`, f(g * p.point)), r(t.focus, s.focused, `${m}rv-sign-focus`, f(g * p.focus)), r(t.hover, a, `${m}rv-sign-hover`, f(g * p.select)), r(t.select, s.selected, `${m}rv-sign-select`, f(g * p.select)), r(t.bracket, s.selected, `${m}rv-sign-bracket`, Ic(Zo(h, g * p.select), l ? $t.inset.bracket : $t.bracket));
    const b = l ? $t.pointerGap : $t.point + $t.pointWidth / 2 + 1, x = { x: h.x - b * 0.72, y: h.y - b * 0.72 };
    this.pointer(t, s.pointed && i, x, 180);
  }
  pointer(t, n, s, o) {
    Z(t.pointer, n ? 1 : 0), n && A(t.pointer, "transform", `${re(s.x, s.y)} rotate(${$(o)})`);
  }
  drawBack(t, n) {
    Z(this.backRoot, t ? 1 : 0), t && (A(this.backRoot, "transform", re(t.x, t.y)), A(this.backRoot, "class", n ? "rv-back rv-hot" : "rv-back"));
  }
  static backCentre(t) {
    return { x: t.x - $t.back.radius - $t.back.gap, y: t.y };
  }
}
class XM {
  rect;
  constructor(t, n) {
    this.rect = S(t, "rect", { class: "rv-marquee" }, n), Z(this.rect, 0);
  }
  draw(t) {
    Z(this.rect, t ? 1 : 0), t && (A(this.rect, "x", t.x), A(this.rect, "y", t.y), A(this.rect, "width", t.width), A(this.rect, "height", t.height));
  }
}
class Lc {
  root;
  leader;
  box;
  title;
  body;
  key = "";
  size = { width: 0, height: 0 };
  constructor(t, n, s, o) {
    this.root = S(t, "g", { class: o === "note" ? "rv-tip" : "rv-point-tip" }, n), this.leader = S(t, "line", { class: "rv-point-leader" }, this.root), this.box = S(t, "rect", { class: o === "note" ? "rv-tip-box" : "rv-point-box", rx: 8 }, this.root), this.title = o === "note" ? new Vt(t, this.root, "rv-tip-title", { ...C.callout, weight: 600 }, s) : null, this.body = new Vt(t, this.root, o === "note" ? "rv-tip-text" : "rv-point-text", C.callout, s), Z(this.root, 0);
  }
  layout(t, n) {
    return { x: t + xt.notePadX, y: n + xt.notePadY, anchor: "start", width: xt.noteMax + 1, line: C.callout.line };
  }
  measureText(t, n) {
    const s = `${t ?? ""}\0${n}`;
    if (s === this.key) return this.size;
    this.title?.set(t, this.layout(0, 0)), this.body.set(n, this.layout(0, 0));
    const o = [...this.title?.lineWidths() ?? [], ...this.body.lineWidths()], i = (this.title?.lineCount() ?? 0) + this.body.lineCount();
    return this.key = s, this.size = { width: Math.ceil(Math.max(0, ...o)) + 2 * xt.notePadX, height: i * C.callout.line + 2 * xt.notePadY }, this.size;
  }
  draw(t, n, s, o = null) {
    if (Z(this.root, n !== null && s ? 1 : 0), n === null || !s) return;
    const i = this.measureText(t, n);
    A(this.box, "x", s.x), A(this.box, "y", s.y), A(this.box, "width", i.width), A(this.box, "height", i.height), Z(this.leader, o ? 1 : 0), o && (A(this.leader, "x1", o[0]), A(this.leader, "y1", o[1]), A(this.leader, "x2", o[2]), A(this.leader, "y2", o[3]));
    const r = this.title?.lineCount() ?? 0;
    this.title?.set(t, this.layout(s.x, s.y)), this.body.set(n, { ...this.layout(s.x, s.y), y: s.y + xt.notePadY + r * C.callout.line });
  }
}
const Rn = {
  double: 400,
  near: 6,
  drag: 4,
  wheelGap: 300,
  wheelRate: 15e-4,
  pinchRate: 0.01,
  lineHeight: 16
};
class qM {
  constructor(t, n, s) {
    this.root = t, this.viewer = n, this.now = s, t.tabIndex = 0, t.style.touchAction = "none", t.style.outline = "none", this.listen(t, "pointerdown", (o) => this.down(o)), this.listen(t, "pointermove", (o) => this.moveTo(o)), this.listen(t, "pointerup", (o) => this.up(o)), this.listen(t, "pointercancel", (o) => this.cancel(o)), this.listen(t, "pointerleave", (o) => {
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
  listen(t, n, s, o) {
    t.addEventListener(n, s, o), this.cleanups.push(() => t.removeEventListener(n, s, o));
  }
  local(t) {
    const n = this.root.getBoundingClientRect();
    return { x: t.clientX - n.left, y: t.clientY - n.top };
  }
  down(t) {
    if (t.pointerType === "mouse" && t.button !== 0) return;
    const n = this.local(t);
    this.pointers.set(t.pointerId, n);
    try {
      this.root.setPointerCapture(t.pointerId);
    } catch {
      this.mouseDown = !0;
    }
    if (this.mouseDown = !0, this.root.ownerDocument.activeElement !== this.root && this.root.focus({ preventScroll: !0 }), this.pointers.size === 2) {
      this.press = null, this.viewer.showMarquee(null), this.pinch = this.pinchOf(), this.viewer.finish(this.viewer.begin(), "zoom");
      return;
    }
    this.pointers.size > 2 || (this.press = { pointer: t.pointerId, x0: n.x, y0: n.y, x: n.x, y: n.y, shift: t.shiftKey, mode: "press", before: this.viewer.begin() });
  }
  pinchOf() {
    const [t, n] = [...this.pointers.values()];
    return !t || !n ? null : { distance: Math.max(1, Math.hypot(n.x - t.x, n.y - t.y)), x: (t.x + n.x) / 2, y: (t.y + n.y) / 2 };
  }
  moveTo(t) {
    const n = this.local(t);
    if (this.pointers.has(t.pointerId) && this.pointers.set(t.pointerId, n), this.pinch) {
      const o = this.pinchOf();
      if (!o) return;
      this.viewer.panBy(o.x - this.pinch.x, o.y - this.pinch.y), this.viewer.zoomAt(o.x, o.y, o.distance / this.pinch.distance), this.pinch = o, t.preventDefault();
      return;
    }
    const s = this.press;
    if (!s || s.pointer !== t.pointerId) {
      if (t.pointerType !== "touch" && !this.mouseDown) {
        const o = this.viewer.hit(n.x, n.y);
        this.viewer.hoverAt(o), this.root.style.cursor = o?.kind === "object" && this.viewer.isOpenable(o.id) ? "zoom-in" : o ? "pointer" : "";
      }
      return;
    }
    s.mode === "press" && Math.hypot(n.x - s.x0, n.y - s.y0) > Rn.drag && (s.mode = s.shift ? "rect" : "pan", this.viewer.hoverAt(null), s.mode === "pan" && (this.recent = null, this.root.style.cursor = "grabbing", this.viewer.finish(s.before, "pan"))), s.mode === "pan" && this.viewer.panBy(n.x - s.x, n.y - s.y), s.mode === "rect" && this.viewer.showMarquee(this.marquee(s, n)), s.x = n.x, s.y = n.y, t.preventDefault();
  }
  marquee(t, n) {
    return { x: Math.min(t.x0, n.x), y: Math.min(t.y0, n.y), width: Math.abs(n.x - t.x0), height: Math.abs(n.y - t.y0) };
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
    const n = this.press, s = this.local(t);
    if (this.release(t), !n || n.pointer !== t.pointerId || (this.press = null, this.root.style.cursor = "", n.mode === "pan")) return;
    if (n.mode === "rect") {
      this.viewer.showMarquee(null), this.recent = null, this.viewer.addAll(this.viewer.enclosed(this.marquee(n, s))), this.viewer.finish(n.before, "select");
      return;
    }
    const o = this.viewer.hit(s.x, s.y);
    this.click(o?.kind === "back" ? "back" : o?.kind === "object" ? o.id : null, n.shift, s.x, s.y);
  }
  cancel(t) {
    this.release(t), this.press?.pointer === t.pointerId && (this.press = null, this.viewer.showMarquee(null));
  }
  nearRecent(t, n, s) {
    const o = this.recent;
    return this.recent = null, !o || n === null || s === null || t - o.time > Rn.double ? null : Math.hypot(n - o.x, s - o.y) <= Rn.near ? o : null;
  }
  click(t, n, s, o) {
    const i = this.now(), r = this.nearRecent(i, s, o);
    if (r?.kind === "entered") return;
    const a = this.viewer.begin();
    if (t === "back" || r?.kind === "empty" && t === null && !n && this.viewer.canGoBack()) {
      this.viewer.goBack(), this.viewer.finish(a, "open");
      return;
    }
    if (t !== null) {
      if (!n && this.viewer.isOpenable(t)) {
        this.viewer.clickObject(t, !1), this.viewer.openInView(t), this.viewer.finish(a, "open"), s !== null && o !== null && (this.recent = { time: i, x: s, y: o, kind: "entered" });
        return;
      }
      this.viewer.clickObject(t, n), this.viewer.finish(a, "select");
      return;
    }
    if (n) {
      this.viewer.finish(a, "select");
      return;
    }
    const l = this.viewer.canGoBack();
    this.viewer.clear(), this.viewer.finish(a, "select"), l && s !== null && o !== null && (this.recent = { time: i, x: s, y: o, kind: "empty" });
  }
  wheel(t) {
    t.preventDefault();
    const n = this.local(t), s = t.deltaMode === 1 ? Rn.lineHeight : t.deltaMode === 2 ? 400 : 1, o = t.deltaY * s;
    if (o === 0) return;
    const i = this.now();
    i - this.lastWheel > Rn.wheelGap && (this.recent = null, this.viewer.finish(this.viewer.begin(), "zoom")), this.lastWheel = i, this.viewer.zoomAt(n.x, n.y, Math.exp(-o * (t.ctrlKey ? Rn.pinchRate : Rn.wheelRate)));
  }
  key(t) {
    if (!(t.altKey || t.ctrlKey || t.metaKey))
      switch (t.key) {
        case "Tab":
          this.viewer.tab(t.shiftKey) && t.preventDefault();
          return;
        case "Enter":
        case " ": {
          const n = this.viewer.focused();
          if (n === null || (t.preventDefault(), t.repeat)) return;
          this.click(n, t.shiftKey, null, null);
          return;
        }
        case "Escape": {
          this.recent = null, this.press = null, this.viewer.showMarquee(null);
          const n = this.viewer.begin();
          this.viewer.clear(), this.viewer.finish(n, "select"), t.preventDefault();
          return;
        }
        case "Backspace": {
          if (!this.viewer.canGoBack()) return;
          t.preventDefault(), this.recent = null;
          const n = this.viewer.begin();
          this.viewer.goBack(), this.viewer.finish(n, "open");
          return;
        }
        default:
          return;
      }
  }
  focused(t) {
    let n = !1;
    try {
      n = this.root.matches(":focus-visible");
    } catch {
      n = !1;
    }
    if (!n || this.mouseDown) return;
    const s = t.relatedTarget, o = s instanceof Node && (this.root.compareDocumentPosition(s) & 4) !== 0;
    this.viewer.focusEdge(o);
  }
  destroy() {
    for (const t of this.cleanups.splice(0)) t();
    this.root.removeAttribute("tabindex");
  }
}
function KM(e, t) {
  return t === null ? [] : [...e.drill?.holders(t) ?? [], t];
}
function fi(e, t, n, s) {
  const o = t.drill, i = s !== void 0 && o ? s : o?.open(n.step) ?? null, r = s !== void 0 && o ? o.drawn(n.step, s) : t.state(n.step).drawn;
  return { scene: e, source: t, ...n, drawn: r, openPath: KM(t, i), picture: t.picture?.() ?? e.template };
}
function Gd(e, t) {
  const n = e.items.find((s) => s.id === t);
  return n ? { id: t, label: n.label, type: n.type, text: e.text, payload: e } : null;
}
function Nc(e, t) {
  if (!e.drawn.has(t)) return null;
  const n = Vd(e, [t]);
  return n ? Gd(n, t) : null;
}
function Nr(e, t, n) {
  const s = e.drill;
  if (!s) return;
  const o = s.holders(n), i = o[o.length - 1] ?? null;
  return s.drawn(t, i).has(n) ? i : void 0;
}
function JM(e, t, n, s) {
  const o = fi(e, t, n);
  if (o.drawn.has(s)) return Nc(o, s);
  const i = Nr(t, n.step, s);
  return i === void 0 ? null : Nc(fi(e, t, n, i), s);
}
function Hd(e, t) {
  for (let n = t; n >= 0; n--) {
    const s = e.steps[n]?.part;
    if (s !== void 0) return s;
  }
  return null;
}
function Bd(e, t) {
  const n = new Set(e), s = t.filter((o) => n.has(o));
  for (const o of n) s.includes(o) || s.push(o);
  return s;
}
function QM(e, t, n) {
  if (t.length === 0) return null;
  const s = new Set(e), o = t.filter((i) => !s.has(i));
  return Bd(o.length > 0 ? o : t, n)[0] ?? null;
}
function t2(e, t) {
  if (e.length !== t.length) return !1;
  const n = new Set(e);
  return t.every((s) => n.has(s));
}
function Ud(e, t) {
  const n = e.source;
  return { step: e.step, state: n.state(e.step, t), drawn: e.drawn, openPath: e.openPath, label: (s) => n.label(s, n.state(e.step, s)) };
}
function e2(e, t) {
  const n = Ud(e, t), s = e.source.facts(t, n), o = n.state.objects.get(t);
  if (!s || !o) return;
  const i = { id: t, type: s.type };
  s.kind !== void 0 && (i.kind = s.kind), i.label = n.label(t), o.sublabel !== null && (i.sublabel = o.sublabel), s.note !== void 0 && (i.note = s.note), s.ref && s.ref.length > 0 && (i.ref = s.ref.map((r) => ({ ...r }))), s.data && Object.keys(s.data).length > 0 && (i.data = { ...s.data });
  for (const [r, a] of Object.entries(s.extra ?? {})) i[r] = a;
  return i.state = {
    status: o.status,
    badge: o.badge,
    mark: s.mark !== void 0 ? s.mark : o.mark,
    emphasis: n.state.emphasis.get(t) ?? "normal",
    packets: (s.packets ?? []).map((r) => ({ ...r })),
    callouts: n.state.callouts.filter((r) => r.at === t).map((r) => r.text)
  }, i.relations = s.relations.map((r) => ({ ...r })), { item: i, facts: s };
}
function Vd(e, t) {
  if (t.length === 0) return null;
  const n = Bd(t, e.source.order(e.drawn)).flatMap((i) => {
    const r = e2(e, i);
    return r ? [r] : [];
  });
  if (n.length === 0) return null;
  const s = e.step >= 0 ? e.scene.steps[e.step] : void 0, o = {
    sceneId: e.scene.id ?? null,
    sceneTitle: e.scene.title,
    template: e.scene.template,
    index: e.index,
    step: e.step,
    stepCount: e.scene.steps.length,
    part: e.step >= 0 ? Hd(e.scene, e.step) : null,
    stepTitle: s?.title ?? null,
    say: s?.say ?? null,
    openPath: [...e.openPath],
    items: n.map((i) => i.item),
    text: ""
  };
  return o.text = h2(o, n.map((i) => i.facts), e), o;
}
const n2 = {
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
function s2(e) {
  const t = n2[e];
  if (t) return t;
  const n = e.replace(/-/g, " ");
  return `${n[0]?.toUpperCase() ?? ""}${n.slice(1)}`;
}
function Os(e) {
  return /[.!?…]["”')]?$/.test(e) ? e : `${e}.`;
}
function o2(e) {
  return e === null ? "null" : typeof e == "number" ? vi(e) : String(e);
}
function i2(e) {
  const t = e.line !== void 0 ? `${e.file}:${String(e.line)}` : e.file;
  return e.symbol !== void 0 ? `${t} (${e.symbol})` : t;
}
function r2(e) {
  return e.label !== null ? `packet ${T(e.label)} (${e.tone})` : `packet (${e.tone})`;
}
function a2(e, t) {
  const n = [`${t.noun} ${T(e.label)} (id ${e.id})`];
  return e.sublabel !== void 0 && n.push(T(e.sublabel)), n.push(...t.where ?? []), n.join(", ");
}
function l2(e) {
  const t = [], n = e.state;
  return n.status !== "idle" && t.push(`Status: ${n.status}.`), n.badge !== null && t.push(`Badge: ${T(n.badge)}.`), n.mark !== null && t.push(`Marked as ${n.mark}.`), n.emphasis === "focused" && t.push("In focus."), n.emphasis === "dimmed" && t.push("Dimmed, out of focus."), t;
}
function c2(e, t, n) {
  const s = [[`${String(n)}. ${Os(a2(e, t))}`, ...l2(e), ...(t.first ?? []).map(Os)].join(" ")], o = (a) => s.push(`   ${a}`);
  e.note !== void 0 && o(`Note: ${Os(e.note)}`), e.ref && o(`Code: ${e.ref.map(i2).join("; ")}.`), e.data && o(`Facts: ${Object.entries(e.data).map(([a, l]) => `${a} = ${o2(l)}`).join("; ")}.`);
  for (const a of t.sentences ?? []) o(Os(a));
  const i = new Set(t.told ?? []), r = /* @__PURE__ */ new Map();
  for (const a of e.relations) {
    if (i.has(a.role)) continue;
    const l = a.viaLabel ? `${a.label} (${a.viaLabel})` : a.label;
    r.set(a.role, [...r.get(a.role) ?? [], l]);
  }
  for (const [a, l] of r) o(`${s2(a)}: ${l.join(", ")}.`);
  e.state.packets.length > 0 && o(`Moving here now: ${e.state.packets.map(r2).join(", ")}.`);
  for (const a of e.state.callouts) o(`Callout: ${T(a)}.`);
  for (const a of t.after ?? []) o(Os(a));
  return s;
}
function h2(e, t, n) {
  const s = (r) => n.source.label(r, n.source.state(n.step, r)), o = [`in the picture ${T(e.sceneTitle)} (${n.picture})`];
  n.sceneCount > 1 && o.push(`scene ${String(n.sceneNumber)} of ${String(n.sceneCount)}`), e.step < 0 ? o.push("before the first step") : (o.push(`at step ${String(e.step + 1)} of ${String(e.stepCount)}`), e.part !== null && o.push(`chapter ${T(e.part)}`));
  const i = [`The viewer selected ${In(e.items.length, "object")} ${o.join(", ")}.`];
  return e.openPath.length > 0 && i.push(`The picture is opened to show what is inside ${e.openPath.map((r) => T(s(r))).join(" › ")}.`), e.stepTitle !== null && i.push(`Title at this step: ${T(e.stepTitle)}.`), e.items.forEach((r, a) => {
    const l = t[a];
    l && i.push(...c2(r, l, a + 1));
  }), e.say !== null && i.push(`Narration at this step: ${T(e.say)}`), i.join(`
`);
}
function u2(e) {
  return e === null ? "null" : JSON.stringify(e);
}
function d2(e, t, n) {
  const s = [`in the picture ${T(e.scene.title)} (${e.picture})`];
  if (e.sceneCount > 1 && s.push(`scene ${String(e.sceneNumber)} of ${String(e.sceneCount)}`), e.step < 0) s.push("before the first step");
  else {
    s.push(`at step ${String(e.step + 1)} of ${String(e.scene.steps.length)}`);
    const r = Hd(e.scene, e.step);
    r !== null && s.push(`chapter ${T(r)}`);
  }
  return `${`The viewer is looking inside ${t.map((r) => T(r.label)).join(" › ")} ${s.join(", ")}.`} ${n ? "The viewer opened it." : "The show opened it at this step."}`;
}
function f2(e, t, n, s) {
  const o = t?.drill;
  if (!t || !o) return null;
  const i = fi(e, t, n, s);
  if (i.openPath.length === 0) return null;
  const r = i.openPath.map((l) => ({ id: l, label: t.label(l, t.state(i.step, l)) })), a = s !== void 0 && s !== o.open(i.step);
  return { sceneId: e.id ?? null, step: i.step, openPath: r, byViewer: a, text: d2(i, r, a) };
}
function Zc(e) {
  return e === null ? "null" : JSON.stringify(e);
}
const Es = 400, p2 = 800, Dc = 400, g2 = 0.5, Fc = 80;
function m2(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function b2(e, t, n, s) {
  const o = ss(e, t);
  return { x: (n - o.x) / o.scale, y: (s - o.y) / o.scale };
}
function v2(e, t) {
  let n = 1 / 0;
  for (let s = 1; s < t.length; s++) {
    const o = t[s - 1], i = t[s], r = i.x - o.x, a = i.y - o.y, l = r * r + a * a, c = l > 0 ? Math.max(0, Math.min(1, ((e.x - o.x) * r + (e.y - o.y) * a) / l)) : 0;
    n = Math.min(n, Math.hypot(e.x - (o.x + r * c), e.y - (o.y + a * c)));
  }
  return n;
}
function Wc(e, t) {
  return e.x >= t.x && e.x <= t.x + t.width && e.y >= t.y && e.y <= t.y + t.height;
}
function y2(e, t) {
  return t.x >= e.x && t.y >= e.y && t.x + t.width <= e.x + e.width && t.y + t.height <= e.y + e.height;
}
class w2 {
  constructor(t, n, s, o, i, r, a, l, c, h, u = "rv") {
    this.program = t, this.step = n, this.now = s, this.motion = o, this.hooks = i, this.interactive = r, this.doc = a, this.signParent = l, this.idPrefix = u, this.marquee = new XM(a, c), this.noteTip = new Lc(a, c, h, "note"), this.pointTip = new Lc(a, c, h, "point"), this.placed = Zc(this.openPlace());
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
    const { entry: n, local: s } = this.where(), o = n.engine.selection;
    return o ? fi(n.scene, o, { index: this.step(), step: s, sceneNumber: n.index + 1, sceneCount: this.program.scenes.length }, t) : null;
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
    return t ? Vd(t, this.selection) : null;
  }
  selected() {
    return this.selection;
  }
  openPlace() {
    const { entry: t, local: n } = this.where(), s = this.pointOpened ? this.pointOpened.before : this.open;
    return f2(t.scene, t.engine.selection, { index: this.step(), step: n, sceneNumber: t.index + 1, sceneCount: this.program.scenes.length }, s);
  }
  sync() {
    const t = this.payload(), n = u2(t);
    n !== this.emitted && (this.emitted = n, this.hooks.emitSelect(t));
    const s = this.openPlace(), o = Zc(s);
    o !== this.placed && (this.placed = o, this.hooks.emitPlace(s));
  }
  openKey() {
    return JSON.stringify(this.scope()?.openPath ?? []);
  }
  prune() {
    this.last && (this.last.shapes = null);
    const t = this.drawnIds();
    this.selection = this.selection.filter((n) => t.has(n)), this.hover && !t.has(this.hover.id) && (this.hover = null), this.focus !== null && !t.has(this.focus) && (this.focus = null);
  }
  known(t) {
    if (typeof t != "string") return !1;
    const n = this.scope();
    return n !== null && n.source.state(n.step, t).objects.has(t);
  }
  resolve(t, n) {
    const s = { applied: [], skipped: [] };
    for (const o of t)
      this.known(o) ? n.has(o) ? s.applied.includes(o) || s.applied.push(o) : s.skipped.push({ id: o, reason: "hidden" }) : s.skipped.push({ id: String(o), reason: "unknown" });
    return s;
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
      this.open = void 0, this.beginOpening(t, this.effectiveOpen(), Es), this.prune(), this.sync();
    }
    this.move && this.moveCamera({ kind: "step" }), this.hooks.invalidate();
  }
  progress(t) {
    return this.motion() === "reduced" ? 1 : t.start === null ? t.offset : Math.min(1, t.offset + (this.now() - t.start) / t.duration);
  }
  beginOpening(t, n, s = p2) {
    const o = this.openMove, i = o && t !== n && o.from === n ? Math.max(0, 1 - this.progress(o)) : 0;
    return this.openMove = { from: t, start: null, offset: i, duration: s }, this.endHover(), (1 - i) * s;
  }
  setOpen(t, n) {
    const s = this.effectiveOpen();
    this.open = t;
    const o = s !== t ? this.beginOpening(s, t) : Es;
    this.prune(), this.sync(), this.moveCamera(n, o);
  }
  moveCamera(t, n = Es) {
    const s = this.last?.camera ?? null;
    if (!s) {
      this.move = t.kind === "step" ? null : { from: { cx: 0, cy: 0, zoom: 1 }, to: t, start: null, duration: 0 }, this.hooks.invalidate();
      return;
    }
    this.move = { from: s, to: t, start: null, duration: this.motion() === "reduced" ? 0 : n }, this.hooks.invalidate();
  }
  steering() {
    return this.move !== null;
  }
  opening() {
    if (!this.source()?.drill || this.open === void 0 && !this.openMove) return null;
    const t = this.effectiveOpen();
    let n = 1, s = t;
    return this.openMove && (this.openMove.start === null && (this.openMove.start = this.now()), n = this.progress(this.openMove), s = this.openMove.from, n >= 1 && (this.openMove = null)), { from: s, to: t, p: n };
  }
  frame(t, n, s, o, i) {
    const r = this.opening(), a = t.engine.selection?.drill;
    return r && a ? a.frame(n, s, o, i, r) : t.engine.frame(n, s, o, i);
  }
  camera(t, n, s, o) {
    const i = this.move;
    if (!i) return t;
    i.start === null && (i.start = this.now());
    const r = i.to.kind === "view" ? i.to.view : i.to.kind === "region" ? ns(n.bounds(i.to.region, s), o) : t, a = i.duration > 0 ? Math.min(1, (this.now() - i.start) / i.duration) : 1;
    return a >= 1 ? (i.to.kind === "step" ? this.move = null : (i.from = r, i.duration = 0), r) : Wd(i.from, r, be(a), o);
  }
  busy() {
    const t = this.now();
    return this.openMove || this.move && this.move.duration > 0 ? !0 : this.hover !== null && t - this.hover.since < Dc + 20;
  }
  shapes() {
    const t = this.last;
    if (!t) return [];
    if (!t.shapes) {
      const n = this.drawnIds();
      t.shapes = (t.view.shapes?.(t.at) ?? []).filter((s) => n.has(s.id));
    }
    return t.shapes;
  }
  toScreen() {
    const t = this.last;
    return t ? (n) => An(t.camera, t.viewport, n.x, n.y) : null;
  }
  spotOf(t) {
    const n = this.toScreen();
    if (!n) return null;
    const s = (o) => {
      const i = this.hit(o.x, o.y);
      return i?.kind === "object" && i.id === t;
    };
    for (const o of this.shapes()) {
      if (o.id !== t) continue;
      if (o.form === "line") {
        const a = o.points.map(n), l = a[Math.floor(a.length / 2)];
        if (l && s(l)) return l;
        continue;
      }
      const i = on(o.rect, n), r = { x: i.x + i.width / 2, y: i.y + i.height / 2 };
      if (s(r)) return r;
      for (let a = i.y + 2; a < i.y + i.height; a += 4) for (let l = i.x + 2; l < i.x + i.width; l += 4) if (s({ x: l, y: a })) return { x: l, y: a };
    }
    return null;
  }
  backSpot() {
    return this.backCentre();
  }
  backCentre() {
    const t = this.last, n = this.toScreen();
    if (!this.interactive || !t || !n || !t.view.back) return null;
    const s = t.view.back(t.at);
    return s ? jc.backCentre(n(s)) : null;
  }
  hit(t, n) {
    const s = this.backCentre();
    if (s && Math.hypot(t - s.x, n - s.y) <= $t.hit.back) return { kind: "back" };
    const o = this.toScreen();
    if (!o) return null;
    const i = { x: t, y: n }, r = this.shapes();
    for (let a = r.length - 1; a >= 0; a--) {
      const l = r[a];
      if (l.form === "line") {
        if (v2(i, l.points.map(o)) <= $t.hit.line || l.areas.some((u) => Wc(i, on(u, o)))) return { kind: "object", id: l.id };
        continue;
      }
      const c = on(l.rect, o), h = l.form === "body" ? $t.hit.body : 0;
      if (Wc(i, { x: c.x - h, y: c.y - h, width: c.width + 2 * h, height: c.height + 2 * h })) return { kind: "object", id: l.id };
    }
    return null;
  }
  enclosed(t) {
    const n = this.toScreen();
    if (!n) return [];
    const s = /* @__PURE__ */ new Map();
    for (const r of this.shapes()) s.set(r.id, (s.get(r.id) ?? !0) && y2(t, Ac(r, n)));
    const o = [...s].filter(([, r]) => r).map(([r]) => r);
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
  finish(t, n) {
    this.hooks.emitInteract(n);
    const s = this.pathMoved;
    this.pathMoved = !1;
    const o = this.selection;
    if (t2(t, o) && !s || o.length === 0 || !this.onSelect) return;
    const i = this.payload(), r = QM(t, o, this.tabOrder()), a = i && r !== null ? Gd(i, r) : null;
    if (a)
      try {
        this.onSelect(a);
      } catch (l) {
        this.hooks.emitError(l instanceof Error ? l : new Error(String(l)));
      }
  }
  clickObject(t, n) {
    n ? this.selection.includes(t) ? this.selection = this.selection.filter((s) => s !== t) : this.selection = [...this.selection, t] : this.selection = [t], this.sync(), this.hooks.invalidate();
  }
  addAll(t) {
    this.selection = [...this.selection, ...t.filter((n) => !this.selection.includes(n))], this.sync(), this.hooks.invalidate();
  }
  clear() {
    this.selection = [], this.sync(), this.hooks.invalidate();
  }
  openInView(t) {
    const n = this.openKey();
    this.pointOpened = null, this.setOpen(t, { kind: "region", region: { kind: "open", id: t } }), this.openKey() !== n && (this.pathMoved = !0);
  }
  goBack() {
    const t = this.effectiveOpen(), n = this.source()?.drill;
    if (t === null || !n) return !1;
    const s = n.holders(t), o = s[s.length - 1] ?? null, i = this.openKey();
    return this.pointOpened = null, this.setOpen(o, o !== null ? { kind: "region", region: { kind: "open", id: o } } : { kind: "step" }), this.openKey() !== i && (this.pathMoved = !0), !0;
  }
  hoverAt(t) {
    const n = t?.kind === "object" ? t.id : null, s = t?.kind === "back";
    s !== this.backHot && (this.backHot = s, this.hooks.invalidate()), (this.hover?.id ?? null) !== n && (this.hover = n === null ? null : { id: n, since: this.now() }, this.hooks.invalidate());
  }
  tab(t) {
    const n = this.tabOrder(), s = this.focus === null ? -1 : n.indexOf(this.focus), o = t ? s < 0 ? n.length - 1 : s - 1 : s + 1;
    return this.hooks.invalidate(), o < 0 || o >= n.length ? (this.focus = null, !1) : (this.focus = n[o] ?? null, this.focusShown = !0, !0);
  }
  focusEdge(t) {
    const n = this.tabOrder();
    this.focus = (t ? n[n.length - 1] : n[0]) ?? null, this.focusShown = !0, this.hooks.invalidate();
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
    const n = t.view.bounds({ kind: "all" }, t.at);
    return { min: ns(n, t.viewport).zoom * g2, max: ht.maxScale / Math.max(1e-6, n.scale), rect: n.rect, viewport: t.viewport };
  }
  place(t) {
    if (!Number.isFinite(t.cx) || !Number.isFinite(t.cy) || !Number.isFinite(t.zoom) || t.zoom <= 0) return;
    const n = this.limits();
    let s = t;
    if (n) {
      const o = Math.max(n.min, Math.min(n.max, t.zoom)), i = n.rect, r = Math.max(0, n.viewport.width / 2 - Fc) / o, a = Math.max(0, (n.viewport.height - n.viewport.top) / 2 - Fc) / o, l = (c, h, u) => Math.max(h, Math.min(u, c));
      s = { zoom: o, cx: l(t.cx, i.x - r, i.x + i.width + r), cy: l(t.cy, i.y - a, i.y + i.height + a) };
    }
    this.move = { from: s, to: { kind: "view", view: s }, start: this.now(), duration: 0 }, this.hooks.invalidate();
  }
  panBy(t, n) {
    const s = this.current();
    s && this.place({ cx: s.cx - t / s.zoom, cy: s.cy - n / s.zoom, zoom: s.zoom });
  }
  zoomAt(t, n, s) {
    const o = this.current(), i = this.last;
    if (!o || !i) return;
    const r = this.limits(), a = r ? Math.max(r.min, Math.min(r.max, o.zoom * s)) : o.zoom * s, l = b2(o, i.viewport, t, n), c = m2(i.viewport);
    this.place({ cx: l.x - (t - c.x) / a, cy: l.y - (n - c.y) / a, zoom: a });
  }
  select(t) {
    const n = this.resolve(t, this.drawnIds());
    return this.selection = n.applied, this.sync(), this.hooks.invalidate(), n;
  }
  point(t, n) {
    const s = this.source()?.drill;
    let o = this.drawnIds();
    if (s) {
      const r = this.where().local, a = this.scope()?.openPath ?? [];
      for (const l of t) {
        if (!this.known(l) || o.has(l)) continue;
        const c = Nr(this.source(), r, l);
        if (c == null || !a.every((u) => s.holders(l).includes(u))) continue;
        this.pointOpened || (this.pointOpened = { before: this.open });
        const h = this.pointOpened;
        this.setOpen(c, { kind: "step" }), this.pointOpened = h, o = this.drawnIds();
        break;
      }
    }
    const i = this.resolve(t, o);
    return this.pointPlace = null, this.pointing = i.applied.length > 0 ? { ids: i.applied, text: typeof n.text == "string" && n.text !== "" ? n.text : null } : null, n.zoom === !0 && i.applied.length > 0 && this.moveCamera({ kind: "region", region: { kind: "ids", ids: i.applied } }), this.hooks.invalidate(), i;
  }
  openFromCode(t) {
    if (t === null) {
      const o = this.open !== void 0 || this.pointOpened !== null || this.pointing !== null, i = this.effectiveOpen();
      this.pointing = null, this.pointOpened = null, this.pointPlace = null, this.open = void 0;
      const r = i !== this.effectiveOpen() ? this.beginOpening(i, this.effectiveOpen()) : Es;
      return this.prune(), this.sync(), (o || this.move) && this.moveCamera({ kind: "step" }, r), { applied: [], skipped: [] };
    }
    if (!this.known(t)) return { applied: [], skipped: [{ id: String(t), reason: "unknown" }] };
    const n = this.source(), s = n?.drill;
    return !n || !s?.openable(t) ? { applied: [], skipped: [{ id: t, reason: "no-inside" }] } : Nr(n, this.where().local, t) === void 0 ? { applied: [], skipped: [{ id: t, reason: "hidden" }] } : (this.pointing = null, this.pointOpened = null, this.pointPlace = null, this.selection = [t], this.setOpen(t, { kind: "region", region: { kind: "open", id: t } }), { applied: [t], skipped: [] });
  }
  clearPoint() {
    if (!this.pointing && !this.pointOpened) return;
    this.pointing = null;
    const t = this.pointOpened;
    this.pointOpened = null;
    let n = Es;
    if (t) {
      const s = this.effectiveOpen();
      this.open = t.before, s !== this.effectiveOpen() && (n = this.beginOpening(s, this.effectiveOpen())), this.prune(), this.sync();
    }
    this.moveCamera({ kind: "step" }, n);
  }
  fit(t) {
    if (t === void 0)
      return this.move && this.moveCamera({ kind: "step" }), { applied: [], skipped: [] };
    const n = this.resolve(t, this.drawnIds());
    return n.applied.length > 0 && this.moveCamera({ kind: "region", region: { kind: "ids", ids: n.applied } }), n;
  }
  noteOf(t) {
    const n = this.scope();
    if (!n) return null;
    const s = Ud(n, t), o = n.source.facts(t, s);
    return o?.note !== void 0 ? { title: s.label(t), text: o.note } : null;
  }
  draw(t, n, s, o, i) {
    this.last = { view: t, at: n, camera: s, viewport: o, shapes: null }, this.signsView !== t && (this.signs?.root.remove(), this.signs = new jc(this.doc, this.signParent, `${this.idPrefix}s-sign`), this.signsView = t);
    const r = (L) => An(s, o, L.x, L.y), a = /* @__PURE__ */ new Set([...this.selection, ...this.pointing?.ids ?? []]);
    this.hover && a.add(this.hover.id);
    const l = this.focusShown ? this.focus : null;
    l !== null && a.add(l);
    const c = /* @__PURE__ */ new Map();
    if (a.size > 0)
      for (const L of this.shapes()) a.has(L.id) && c.set(L.id, [...c.get(L.id) ?? [], L]);
    const h = n.frame?.objects, u = [...c].map(([L, nt]) => ({
      shapes: nt,
      selected: this.selection.includes(L),
      hovered: this.hover?.id === L,
      focused: l === L,
      pointed: this.pointing?.ids.includes(L) === !0,
      opacity: h?.get(L)?.visible ?? 1
    }));
    this.signs?.draw(u, r, u.length > 0 ? t.covers?.() ?? [] : []), this.signs?.drawBack(this.backCentre(), this.backHot), this.marquee.draw(this.marqueeRect);
    const d = { x: 8, y: 8, width: o.width - 16, height: o.height - 16 }, f = (L) => {
      const nt = c.get(L);
      if (!nt || nt.length === 0) return null;
      const it = nt.map((ot) => Ac(ot, r)), at = Math.min(...it.map((ot) => ot.x)), rt = Math.min(...it.map((ot) => ot.y));
      return { x: at, y: rt, width: Math.max(...it.map((ot) => ot.x + ot.width)) - at, height: Math.max(...it.map((ot) => ot.y + ot.height)) - rt };
    }, p = this.hover, g = p && this.now() - p.since >= Dc ? this.noteOf(p.id) : null, m = p && g ? f(p.id) : null;
    if (!p || !g || !m)
      this.notePlace = null, this.noteTip.draw(null, null, null);
    else {
      const L = this.noteTip.measureText(g.title, g.text), nt = [p.id, g.title, g.text, o.width, o.height, n.step, Math.round(s.cx), Math.round(s.cy), Math.round(s.zoom * 200)].join("|");
      (!this.notePlace || this.notePlace.key !== nt && i) && (this.notePlace = { key: nt, place: this.hooks.placeNote(`${g.title}
${g.text}`, m, t, n, s, o, L) });
      const it = this.notePlace.place, at = m.x + m.width / 2, rt = m.y + m.height / 2, ot = Math.max(d.x, Math.min(d.x + d.width - L.width, at + it.dx)), ut = Math.max(d.y, Math.min(d.y + d.height - L.height, rt + it.dy));
      this.noteTip.draw(g.title, g.text, { x: ot, y: ut });
    }
    const b = this.pointing?.ids[0], x = this.pointing?.text ?? null, w = b !== void 0 && x !== null ? f(b) : null;
    if (!w || x === null || b === void 0) {
      this.pointPlace = null, this.pointTip.draw(null, null, null);
      return;
    }
    const v = [b, x, o.width, o.height, n.step, Math.round(s.cx), Math.round(s.cy), Math.round(s.zoom * 200)].join("|");
    (!this.pointPlace || this.pointPlace.key !== v && i) && (this.pointPlace = { key: v, place: this.hooks.placeNote(x, w, t, n, s, o) });
    const y = this.pointPlace.place, M = w.x + w.width / 2, E = w.y + w.height / 2, _ = M + y.dx, R = E + y.dy, O = Math.max(_, Math.min(M, _ + y.width)), P = Math.max(R, Math.min(E, R + y.height)), I = Math.max(w.x, Math.min(O, w.x + w.width)), D = Math.max(w.y, Math.min(P, w.y + w.height));
    this.pointTip.draw(null, x, { x: _, y: R }, [O, P, I, D]);
  }
  destroy() {
    this.signs?.root.remove(), this.signs = null, this.onSelect = null;
  }
}
function Yd(e) {
  const t = e.defaultView;
  return {
    now: () => t?.performance ? t.performance.now() : Date.now(),
    requestFrame: (n) => t ? t.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      t ? t.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: Qy(e),
    observeSize: (n, s) => {
      const o = () => {
        const r = n.getBoundingClientRect();
        s(r.width, r.height);
      }, i = t?.ResizeObserver;
      if (i) {
        const r = new i((a) => {
          const l = a[a.length - 1];
          l && s(l.contentRect.width, l.contentRect.height);
        });
        return r.observe(n), o(), () => r.disconnect();
      }
      return o(), t?.addEventListener("resize", o), () => t?.removeEventListener("resize", o);
    },
    media: (n) => {
      const s = t?.matchMedia?.(n);
      return s ? {
        matches: () => s.matches,
        subscribe: (o) => (s.addEventListener("change", o), () => s.removeEventListener("change", o))
      } : null;
    }
  };
}
const x2 = ["light", "dark", "auto"], k2 = ["full", "reduced", "auto"], Gc = ["step", "error", "select", "place", "interact"], Hc = Xc([]);
let $2 = 0;
const M2 = 16 / 9;
class Si {
  constructor(t, n, s, o, i) {
    this.host = t, this.program = i ?? Zd(s);
    const r = o.step ?? 0;
    if (!Number.isInteger(r) || r < -1 || r >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(r)}.`);
    this.themeSetting = Bc(o.theme ?? "auto"), this.motionSetting = Uc(o.motion ?? "auto"), this.current = r, this.ready = new Promise((d) => {
      this.resolveReady = d;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++$2)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const l = a.createElement("style");
    l.textContent = [NM(this.prefix), DM, ...[...io.values()].map((d) => d.css)].join(`
`), this.root.appendChild(l), this.svg = a.createElementNS(Yo, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.measure = nw(a, t.measure, ew(a, n)), this.root.appendChild(this.measure.element), this.stage = S(a, "g", { class: "rv-stage" }, this.svg), this.hud = new ZM(a, this.svg, this.measure);
    const c = S(a, "g", { class: "rv-viewer" });
    this.hud.root.insertBefore(c, this.hud.root.firstChild);
    const h = S(a, "g", { class: "rv-viewer-hud" }, this.hud.root), u = o.interactive ?? !0;
    this.viewer = new w2(
      this.program,
      () => this.current,
      () => t.now(),
      () => this.motion,
      {
        placeNote: (d, f, p, g, m, b, x) => this.placeNote(d, f, p, g, m, b, x),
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
    ), this.input = u ? new qM(this.root, this.viewer, () => t.now()) : null, this.themeWatch = t.media("(prefers-color-scheme: dark)"), this.motionWatch = t.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion), n.appendChild(this.root), this.cleanups.push(t.observeSize(n, (d, f) => this.resize(d, f)));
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
  timeline = Hc;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : M2;
  }
  createView(t) {
    const n = this.root.ownerDocument, s = this.views.get(t.index), o = t.engine.createView({ document: n, measure: this.measure, idPrefix: `${this.prefix}s${String(t.index)}`, aspect: this.aspect() });
    A(o.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(o.element), s.view.destroy()) : this.stage.appendChild(o.element), this.views.set(t.index, { view: o, scene: t, snapshot: null }), this.placements.clear();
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
        const n = this.timeline.runEnd;
        this.timeline = this.program.timeline(this.current, this.activeRetiming, t), this.t >= n && (this.t = this.timeline.runEnd + (this.t - n));
      }
      this.invalidate();
    }
  }
  enterStep(t, n) {
    this.runWithin = null, this.current = t, this.activeRetiming = new Map(this.retimings.get(t) ?? []), this.timeline = t >= 0 ? this.program.timeline(t, this.activeRetiming, this.motion) : Hc, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
  }
  refreshRetiming() {
    const t = this.retimings.get(this.current) ?? /* @__PURE__ */ new Map();
    t.size === this.activeRetiming.size && [...t].every(([s, o]) => this.activeRetiming.get(s) === o) || this.current < 0 || (this.activeRetiming = new Map(t), this.timeline = this.program.timeline(this.current, this.activeRetiming, this.motion));
  }
  emit(t, n) {
    const s = this.listeners.get(t);
    if (!s || s.size === 0) {
      t === "error" && console.error(n);
      return;
    }
    for (const o of [...s])
      try {
        o(n);
      } catch (i) {
        t !== "error" ? this.emit("error", i instanceof Error ? i : new Error(String(i))) : console.error(i);
      }
  }
  settle(t) {
    const n = this.pending;
    this.pending = null, n?.resolve({ completed: t });
  }
  checkStep(t) {
    if (typeof t != "number" || !Number.isInteger(t) || t < -1 || t >= this.program.length)
      throw new RangeError(`Step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(t)}.`);
  }
  emitStep(t) {
    const n = this.program.sceneOf(t);
    this.emit("step", { index: t, sceneId: n.scene.id ?? null, step: t >= 0 ? this.program.at(t).step : -1 });
  }
  setStep(t, n = {}) {
    if (this.guard(), this.checkStep(t), t === this.current)
      return this.viewer.returnToStep(), Promise.resolve({ completed: !0 });
    const s = t >= 0 && (n.animate ?? t === this.current + 1), o = this.sceneChanges(t);
    this.settle(!1), this.viewer.discard(), this.enterStep(t, s), this.running = !0;
    const i = new Promise((r) => {
      this.pending = { resolve: r, kind: s ? "run" : "draw" };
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
  seek(t, n) {
    if (this.guard(), this.checkStep(t), typeof n != "number" || !Number.isFinite(n) || n < 0) throw new RangeError(`The time must be a finite number of at least 0; got ${String(n)}.`);
    const s = t !== this.current, o = s && this.sceneChanges(t);
    this.runWithin = null, this.settle(!1), s && this.viewer.discard(), s ? this.enterStep(t, !0) : this.refreshRetiming(), this.t = t >= 0 ? n : 0, this.running = !1, this.lastTime = null, s && this.emitStep(t), s && this.viewer.afterStep(o), this.drawNow();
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
  retime(t, n) {
    if (this.guard(), typeof t != "number" || !Number.isInteger(t) || t < 0 || t >= this.program.length) throw new RangeError(`Step must be an integer from 0 to ${String(this.program.length - 1)}; got ${String(t)}.`);
    if (typeof n != "object" || n === null) throw new RangeError("Times must be an object that maps action ids to starts.");
    const s = new Set(this.program.timeline(t).actions.map((i) => i.id));
    for (const [i, r] of Object.entries(n)) {
      if (!s.has(i)) throw new RangeError(`Step ${String(t)} has no action ${JSON.stringify(i)}.`);
      if (r !== null && (typeof r != "number" || !Number.isFinite(r) || r < 0)) throw new RangeError(`The start of ${JSON.stringify(i)} must be a finite number of at least 0, or null; got ${String(r)}.`);
    }
    const o = new Map(this.retimings.get(t) ?? []);
    for (const [i, r] of Object.entries(n))
      r === null ? o.delete(i) : o.set(i, r);
    o.size === 0 ? this.retimings.delete(t) : this.retimings.set(t, o), this.stepsCache = null;
  }
  setTheme(t) {
    this.guard(), this.themeSetting = Bc(t), this.applyTheme();
  }
  setMotion(t) {
    this.guard(), this.motionSetting = Uc(t), this.applyMotion();
  }
  select(t) {
    return this.guard(), this.viewer.select(Yi(t));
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
  point(t, n = {}) {
    if (this.guard(), typeof n != "object" || n === null) throw new TypeError("The options of point must be an object: { text?: string, zoom?: boolean }.");
    return this.viewer.point(Yi(t), n);
  }
  clearPoint() {
    this.guard(), this.viewer.clearPoint();
  }
  fit(t) {
    return this.guard(), this.viewer.fit(t === void 0 ? void 0 : Yi(t));
  }
  setSelectHandler(t) {
    this.viewer.onSelect = t;
  }
  on(t, n) {
    if (this.guard(), !Gc.includes(t)) throw new RangeError(`Unknown event ${JSON.stringify(t)}. Events: ${Gc.join(", ")}.`);
    if (typeof n != "function") throw new TypeError("The handler must be a function.");
    let s = this.listeners.get(t);
    return s || (s = /* @__PURE__ */ new Set(), this.listeners.set(t, s)), s.add(n), () => {
      s.delete(n);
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
  resize(t, n) {
    if (this.destroyed) return;
    const s = this.hasSize(), o = Math.max(0, t), i = Math.max(0, n);
    if (!(s && o === this.width && i === this.height)) {
      if (this.width = o, this.height = i, this.svg.setAttribute("viewBox", `0 0 ${String(Math.max(1, this.width))} ${String(Math.max(1, this.height))}`), this.placements.clear(), this.titleInsets.clear(), s && !this.hasSize() && this.settle(!0), this.hasSize()) {
        let r = !1;
        for (const a of [...this.views.values()])
          a.view.fits(this.aspect()) || (this.createView(a.scene), r = !0);
        r && this.viewer.relayout();
      }
      !s && this.hasSize() && this.running && this.t < this.timeline.runEnd && (this.t = this.timeline.runEnd), this.invalidate();
    }
  }
  invalidate() {
    this.destroyed || this.frameHandle || !this.hasSize() || (this.frameHandle = this.host.requestFrame((t) => this.tick(t)));
  }
  tick(t) {
    if (this.frameHandle = 0, this.destroyed) return;
    this.running && this.lastTime !== null && this.advance(Math.max(0, t - this.lastTime)), this.lastTime = this.running ? t : null;
    const n = this.drawNow(), s = this.pending;
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), (this.running && (this.t < Math.max(this.timeline.runEnd, of(this.motion)) || n) || this.viewer.busy()) && this.invalidate();
  }
  advance(t) {
    let n = t;
    const s = this.timeline.runEnd;
    if (this.runWithin !== null && this.t < s) {
      const o = Math.max(this.rate, s / this.runWithin), i = (s - this.t) / o;
      if (n <= i) {
        this.t += n * o;
        return;
      }
      this.t = s, n -= i;
    }
    this.t += n * this.rate;
  }
  clock() {
    return this.t;
  }
  goTo(t, n, s) {
    const o = this.current;
    this.setStep(t, { animate: n }), this.current === t && t !== o && s !== null && (this.runWithin = s);
  }
  viewport(t) {
    let n = this.titleInsets.get(t.index);
    return n === void 0 && (n = ms(t.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.measure), this.titleInsets.set(t.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(t.index) ?? 0, pad: Dd.pad };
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
    const t = this.current, n = this.program.sceneOf(t), s = this.views.get(n.index);
    if (!s) return !1;
    const o = t >= 0 ? this.program.at(t).step : -1, i = this.viewer.frame(n, o, this.t, this.timeline, this.motion), r = this.viewport(n), a = this.cameraFor(s.view, i, o, r), l = { step: o, frame: i }, c = this.viewer.camera(a.view, s.view, l, r), h = this.viewer.steering(), u = h ? 1 : i.common.camera.fade, d = this.timeline.byId.get("scene"), f = t > 0 && d !== void 0 && this.t < d.start + d.duration, p = f ? Qt(d, this.t) : 1, g = [...i.common.titles], m = [], b = f ? this.program.sceneOf(t - 1) : null;
    for (const [y, M] of this.views)
      y !== n.index && y !== b?.index && A(M.view.element, "visibility", "hidden");
    if (b && b.index !== n.index) {
      const y = this.views.get(b.index);
      if (y) {
        const M = this.program.at(t - 1).step, E = b.engine.leaving(M, this.t, this.motion), _ = this.viewport(b), R = ns(y.view.bounds(E.common.camera.to, { step: M, frame: E }), _);
        this.place(y, R, 1, _), A(y.view.element, "visibility", null), Z(y.view.element, 1 - p), y.view.draw(E, { zoom: R.zoom, fromZoom: R.zoom, toZoom: R.zoom, p: 1 }), g.push(...E.common.titles.map((O) => ({ ...O, opacity: O.opacity * (1 - p) })));
        for (const O of E.common.callouts) m.push({ frame: { ...O, opacity: O.opacity * (1 - p) }, placed: y, at: { step: M, frame: E }, camera: R, target: R, viewport: _ });
      }
    }
    const x = i.common.camera.p, w = !h && this.running && !f && i.common.camera.fade >= 1 && x > 0 && x < 1, v = h ? c : w ? a.from : a.view;
    this.place(s, v, u, r), this.composite(w ? { from: a.from, view: a.view, viewport: r } : null), A(s.view.element, "visibility", null), Z(s.view.element, p), s.view.draw(i, h ? { zoom: c.zoom, fromZoom: c.zoom, toZoom: c.zoom, p: 1 } : { zoom: v.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p: x }), this.crossFade(s, a.from, u, r), this.hud.drawTitles(g, this.width);
    for (const y of i.common.callouts) {
      const M = y.step === o ? a.to : a.from;
      m.push({ frame: y, placed: s, at: l, camera: c, target: M, viewport: r });
    }
    return this.drawNotes(m), this.viewer.draw(s.view, l, c, r, h ? !this.viewer.busy() : x >= 1), i.loops === !0;
  }
  cameraFor(t, n, s, o) {
    const i = n.common.camera, r = ns(t.bounds(i.from, { step: s - 1, frame: n }), o), a = ns(t.bounds(i.to, { step: s, frame: n }), o);
    return { view: Wd(r, a, i.p, o), from: r, to: a };
  }
  place(t, n, s, o) {
    const i = ss(n, o);
    A(t.view.world, "transform", re(i.x, i.y, i.scale)), Z(t.view.world, Math.min(1, Math.max(0, s))), s >= 1 && t.snapshot && (t.snapshot.remove(), t.snapshot = null);
  }
  // While the camera moves in playback, the scene stays drawn at the camera the move starts from and the
  // svg is moved as a whole by a CSS transform on its own compositing layer, so the browser only composites
  // the move instead of painting the picture again in every frame. The HUD inside the svg gets the inverse
  // transform, so titles and callouts stay where they are on screen. When the move ends, or the visual is
  // paused or sought, the scene is drawn at the real camera and the layer is dropped, so the picture is
  // rasterised sharp again.
  composite(t) {
    let n = "", s = null;
    if (t) {
      const o = ss(t.from, t.viewport), i = ss(t.view, t.viewport), r = i.scale / o.scale, a = i.x - r * o.x, l = i.y - r * o.y;
      n = `translate(${$(a)}px, ${$(l)}px) scale(${String(Math.round(r * 1e6) / 1e6)})`, s = re(-a / r, -l / r, 1 / r);
    }
    A(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(t, n, s, o) {
    if (s >= 1) return;
    const i = t.view.content.cloneNode(!0), r = ss(n, o), a = S(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: re(r.x, r.y, r.scale) });
    Z(a, 1 - s), a.appendChild(i), t.snapshot ? t.snapshot.replaceWith(a) : t.view.element.insertBefore(a, t.view.world), t.snapshot = a;
  }
  placementsFor(t, n, s, o, i) {
    const r = `${String(t.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}|${i?.key ?? ""}`, a = this.placements.get(r);
    if (a) return a;
    const l = /* @__PURE__ */ new Map();
    this.placements.set(r, l);
    const c = n >= 0 ? t.scene.scene.steps[n] : void 0, h = c?.callout ?? [];
    if (h.length === 0) return l;
    const u = t.view, d = { step: n, frame: i?.frame ?? null }, f = i ? ns(u.bounds({ kind: "all" }, d), o) : s, p = (v) => {
      const y = An(f, o, v.x, v.y);
      return { x: y.x, y: y.y, width: v.width * f.zoom, height: v.height * f.zoom };
    }, g = u.obstacles(n, d), m = {
      rects: g.rects.map(p),
      lines: g.lines.map((v) => v.map((y) => An(f, o, y.x, y.y)))
    };
    (this.titleInsets.get(t.scene.index) ?? 0) > 0 && m.rects.push({ x: 0, y: 0, width: Math.min(this.width, xt.titleMax + 40), height: xt.titleY + 44 });
    const b = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, x = [], w = (c?.focus ?? []).flatMap((v) => {
      const y = u.anchor(v, d);
      return y ? [p(y)] : [];
    });
    return h.forEach((v, y) => {
      const M = u.anchor(v.at, d);
      if (!M) return;
      const E = p(M), _ = this.hud.place(v.text, E, m, x, b, w);
      x.push({ bubble: { x: E.x + E.width / 2 + _.dx, y: E.y + E.height / 2 + _.dy, width: _.width, height: _.height }, leader: this.hud.leader(E, _) }), l.set(`callout:${String(n)}:${String(y)}`, _);
    }), l;
  }
  screenObstacles(t, n, s, o, i) {
    const r = t.obstacles(n.step, n), a = {
      rects: r.rects.map((l) => {
        const c = An(s, o, l.x, l.y);
        return { x: c.x, y: c.y, width: l.width * s.zoom, height: l.height * s.zoom };
      }),
      lines: r.lines.map((l) => l.map((c) => An(s, o, c.x, c.y)))
    };
    return (this.titleInsets.get(i) ?? 0) > 0 && a.rects.push({ x: 0, y: 0, width: Math.min(this.width, xt.titleMax + 40), height: xt.titleY + 44 }), a;
  }
  placeNote(t, n, s, o, i, r, a) {
    const l = this.program.sceneOf(this.current).index, c = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 };
    return this.hud.place(t, n, this.screenObstacles(s, o, i, r, l), [], c, [], a);
  }
  drawNotes(t) {
    const n = /* @__PURE__ */ new Set();
    for (const s of t) {
      const o = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport, s.frame.view).get(s.frame.key), i = s.placed.view.anchor(s.frame.at, s.frame.view ? { step: s.at.step, frame: s.frame.view.frame } : s.at);
      if (!o || !i) continue;
      const r = An(s.camera, s.viewport, i.x, i.y);
      this.hud.drawNote(s.frame, { x: r.x, y: r.y, width: i.width * s.camera.zoom, height: i.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function Yi(e) {
  if (!Array.isArray(e)) throw new TypeError("Give the ids as an array of strings.");
  return e;
}
function Bc(e) {
  if (!x2.includes(e)) throw new RangeError(`Unknown theme ${JSON.stringify(e)}. Use "light", "dark" or "auto".`);
  return e;
}
function Uc(e) {
  if (!k2.includes(e)) throw new RangeError(`Unknown motion ${JSON.stringify(e)}. Use "full", "reduced" or "auto".`);
  return e;
}
function S2(e, t) {
  if (!(e instanceof Si)) throw new TypeError("onSelect needs a visual made by this library.");
  e.setSelectHandler(t);
}
function _2(e, t, n, s) {
  if (!(e instanceof Si)) throw new TypeError("goTo needs a visual made by this library.");
  e.goTo(t, n, s);
}
function O2(e, t, n, s = {}) {
  return new Si(e, t, n, s, Sa(n));
}
function E2(e, t, n, s = {}) {
  return new Si(e, t, n, s);
}
function D2(e, t, n = {}) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return E2(Yd(e.ownerDocument), e, t, n);
}
function Zr(e, t) {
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
  const n = e;
  if (t.has(n)) return !1;
  t.add(n);
  let s = !0;
  if (Array.isArray(n))
    for (let o = 0; o < n.length && s; o++) s = o in n && Zr(n[o], t);
  else {
    const o = Object.getPrototypeOf(n);
    if (o !== Object.prototype && o !== null) s = !1;
    else for (const i of Object.keys(n)) if (!Zr(n[i], t)) {
      s = !1;
      break;
    }
  }
  return t.delete(n), s;
}
function T2(e) {
  return Zr(e, /* @__PURE__ */ new Set()) ? JSON.stringify(e) : null;
}
const z2 = 900;
function Xi(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
function qi() {
  return [...io.keys()];
}
function R2(e) {
  const t = [];
  if (!Xi(e)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = e.template;
  if (typeof n != "string")
    t.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${kt(qi())}.` });
  else if (!io.has(n)) {
    const s = di.includes(n), o = s ? void 0 : ae(n, qi());
    t.push({
      path: "template",
      message: s ? `The template ${T(n)} is not drawn by this build of the library.` : `Unknown template ${T(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${kt(qi())}.`
    });
  }
  if (!Xi(e.data)) t.push({ path: "data", message: e.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in e.data && t.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(e.steps) || t.push({ path: "steps", message: e.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(e))
    I2.has(s) || t.push({ path: nn([s]), message: `A visual has no field ${T(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${T(s)} into "data" if it belongs to the scene, or remove it.` });
  return Xi(e.data) && "scenes" in e.data && t.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), t;
}
function P2(e) {
  return { version: 1, ...e.data, template: e.template, steps: e.steps };
}
const A2 = /* @__PURE__ */ new Set(["template", "steps"]), I2 = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function C2(e) {
  if (e === "") return "";
  const t = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(e), n = t?.[1] ?? "", s = t?.[2] ?? "";
  return A2.has(n) ? e : n === "" ? `data${e}` : `data.${n}${s}`;
}
function Ki(e) {
  return e.map((t) => ({ ...t, path: C2(t.path) }));
}
const Vc = /* @__PURE__ */ new WeakMap();
function Yc(e) {
  const t = e.warnings.map((n) => ({ ...n }));
  return e.ok ? { ok: !0, value: structuredClone(e.value), warnings: t } : { ok: !1, issues: e.issues.map((n) => ({ ...n })), warnings: t };
}
function Xd(e) {
  if (typeof e != "object" || e === null) return Ji(e);
  const t = T2(e);
  if (t === null) return Ji(e);
  const n = Vc.get(e);
  if (n && n.key === t) return Yc(n.result);
  const s = Ji(e);
  let o;
  try {
    o = Yc(s);
  } catch {
    return s;
  }
  return Vc.set(e, { key: t, result: o }), s;
}
function Ji(e) {
  const t = R2(e);
  if (t.length > 0) return { ok: !1, issues: t, warnings: [] };
  const n = Nd(P2(e));
  return n.ok ? { ok: !0, value: n.value, warnings: Ki(n.warnings) } : { ok: !1, issues: Ki(n.issues), warnings: Ki(n.warnings) };
}
function j2(e, t, n, s) {
  const o = Xd(n);
  if (!o.ok) throw new Fr(o.issues, o.warnings);
  const i = s.theme, r = O2(e, t, o.value, { theme: i, step: -1 }), a = s.onSelect;
  typeof a == "function" && S2(r, (c) => a(c));
  const l = s.fullLength === !0 ? null : z2;
  return {
    viz: r,
    goTo(c, h) {
      _2(r, c, h.animate, l);
    },
    destroy() {
      r.destroy();
    }
  };
}
function F2(e, t, n) {
  const s = Xd(e);
  if (!s.ok) throw new Fr(s.issues, s.warnings);
  const o = Sa(s.value), i = n ?? o.length - 1;
  if (typeof i != "number" || !Number.isInteger(i) || i < -1 || i >= o.length)
    throw new RangeError(`Step must be an integer from -1 to ${String(o.length - 1)}; got ${String(i)}.`);
  if (typeof t != "string") return null;
  const r = o.sceneOf(i), a = r.engine.selection;
  if (!a) return null;
  const l = i >= 0 ? o.at(i).step : -1;
  return JM(r.scene, a, { index: i, step: l, sceneNumber: r.index + 1, sceneCount: o.scenes.length }, t);
}
function W2(e, t, n) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return j2(Yd(e.ownerDocument), e, t, n);
}
export {
  Fr as VizValidationError,
  D2 as createViz,
  F2 as describeElement,
  Z2 as listSteps,
  W2 as mount,
  Nd as validateScene,
  Xd as validateVisual
};
